"use strict";
/* Accounts and sync between your own devices. Same method as GazSafe:
   the app keeps everything on this device and works with no signal; when there is a signal
   it sends what changed and fetches what other devices changed. Each record carries a number
   (seq) from the server, so only new changes are fetched. */
window.Sync=(function(){
  const SERVICE=/^(localhost|127\.0\.0\.1)$/.test(location.hostname)?'http://localhost:8787':'https://address-printer-sync.pulse-shift.workers.dev';
  const ls={get:k=>{try{return localStorage.getItem('ap-'+k)}catch(e){return null}},set:(k,v)=>{try{localStorage.setItem('ap-'+k,v)}catch(e){}},del:k=>{try{localStorage.removeItem('ap-'+k)}catch(e){}}};
  let hooks=null,busy=false,again=false,timer=null,text='';
  const listeners=[];
  const label=()=>{const u=navigator.userAgent;return/iPhone/.test(u)?'iPhone':/iPad/.test(u)?'iPad':/Android/.test(u)?'Android':/Mac/.test(u)?'Mac':/Windows/.test(u)?'Windows PC':'Computer';};
  const signedIn=()=>!!ls.get('token');
  function status(t){text=t;listeners.forEach(f=>f(t));}

  async function api(path,body){
    const h={'Content-Type':'application/json'},t=ls.get('token');if(t)h.Authorization='Bearer '+t;
    const r=await fetch(SERVICE+path,{method:'POST',headers:h,body:JSON.stringify(body||{})});
    const d=await r.json().catch(()=>({}));
    if(!r.ok){const x=new Error(d.error||'The sync service had a problem');x.status=r.status;throw x;}
    return d;
  }
  /* the password is scrambled on this device before it is sent */
  async function derive(email,password){
    const enc=new TextEncoder(),key=await crypto.subtle.importKey('raw',enc.encode(password),'PBKDF2',false,['deriveBits']);
    const bits=await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:enc.encode('address-printer|'+email.trim().toLowerCase()),iterations:200000},key,256);
    return[...new Uint8Array(bits)].map(x=>x.toString(16).padStart(2,'0')).join('');
  }
  /* ---------- end-to-end encryption ----------
     Addresses and settings are locked on this device with a key made from the password,
     using AES-GCM (the standard used by banks and messaging apps). Only the locked version is
     sent, so the sync service, and anyone who can look inside it, sees only scrambled data.
     The key is made with a different recipe from the sign-in check, so the server cannot make it. */
  const b64=u=>{let s='';for(const c of new Uint8Array(u))s+=String.fromCharCode(c);return btoa(s);};
  const unb64=t=>Uint8Array.from(atob(t),c=>c.charCodeAt(0));
  let KEY=null;
  async function makeKey(email,password){
    const enc=new TextEncoder(),base=await crypto.subtle.importKey('raw',enc.encode(password),'PBKDF2',false,['deriveKey']);
    return crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt:enc.encode('address-printer-lock|'+email.trim().toLowerCase()),iterations:310000},base,{name:'AES-GCM',length:256},true,['encrypt','decrypt']);
  }
  async function keepKey(k){KEY=k;ls.set('key',b64(await crypto.subtle.exportKey('raw',k)));}
  async function key(){
    if(KEY)return KEY;const raw=ls.get('key');if(!raw)return null;
    KEY=await crypto.subtle.importKey('raw',unb64(raw),{name:'AES-GCM'},false,['encrypt','decrypt']);return KEY;
  }
  async function lockText(text){
    const iv=crypto.getRandomValues(new Uint8Array(12)),ct=await crypto.subtle.encrypt({name:'AES-GCM',iv},await key(),new TextEncoder().encode(text));
    return JSON.stringify({v:1,iv:b64(iv),ct:b64(ct)});
  }
  async function unlockText(text){
    const o=JSON.parse(text);if(!o||o.v!==1)throw new Error('not locked');
    return new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:unb64(o.iv)},await key(),unb64(o.ct)));
  }
  const forget=()=>{['token','email','since','map','lastSync','key'].forEach(ls.del);KEY=null;};

  const getMap=()=>{try{return JSON.parse(ls.get('map'))||{}}catch(e){return{}}};
  const setMap=m=>ls.set('map',JSON.stringify(m));

  async function start(res,email,k){await keepKey(k);ls.set('token',res.token);ls.set('email',email.trim().toLowerCase());ls.set('since','0');setMap({});schedule(0);}
  async function register(email,password){
    const k=await makeKey(email,password);
    const res=await api('/register',{email,pass:await derive(email,password),label:label(),version:window.APP_VERSION});
    await start(res,email,k);
  }
  async function login(email,password){
    const k=await makeKey(email,password);
    const res=await api('/login',{email,pass:await derive(email,password),label:label(),version:window.APP_VERSION});
    await start(res,email,k);
  }
  /* sign out: the addresses are kept online, so this device's copy is cleared */
  async function signOut(){
    try{await api('/signout',{});}catch(e){}
    forget();
    hooks.clearLocal();status('');
  }
  async function deleteAccount(password){
    await api('/delete-account',{pass:await derive(ls.get('email')||'',password)});
    forget();
    hooks.clearLocal();status('');
  }

  function schedule(ms){if(!signedIn())return;clearTimeout(timer);timer=setTimeout(now,ms==null?2500:ms);}

  /* one round: send changes, then fetch other devices' changes */
  async function now(){
    if(!signedIn())return;
    if(busy){again=true;return;}
    busy=true;status('Syncing…');
    try{
      let more=true,rounds=0;
      while(more&&rounds++<20){
        const map=getMap(),changes=[],sent={};
        const local=hooks.records(); // [{type,uid,data}] for everything that should exist
        const here=new Set();
        for(const r of local){
          const k=r.type+'|'+r.uid;here.add(k);
          const m=map[k];
          if(!m||m.data!==r.data){changes.push({type:r.type,uid:r.uid,base:m?m.seq:null,data:r.data});sent[k]=r.data;}
        }
        for(const k of Object.keys(map))if(!here.has(k)){const[type,uid]=k.split('|');changes.push({type,uid,base:map[k].seq,deleted:true});sent[k]=null;}
        if(!await key())throw Object.assign(new Error('Please sign in again to lock your addresses.'),{status:401});
        const batch=changes.slice(0,50);
        for(const c of batch)if(!c.deleted)c.data=await lockText(c.data);
        const out=await api('/sync',{since:Number(ls.get('since'))||0,changes:batch,version:window.APP_VERSION,label:label()});
        for(const s of out.saved){const k=s.type+'|'+s.uid;if(sent[k]===null)delete map[k];else map[k]={seq:s.seq,data:sent[k]};}
        const pulled=[];
        let unreadable=0;
        for(const r of out.records){
          const k=r.type+'|'+r.uid;
          if(r.deleted){delete map[k];pulled.push(r);continue;}
          let plain;try{plain=await unlockText(r.data);}catch(e){unreadable++;continue;}
          map[k]={seq:r.seq,data:plain};
          pulled.push({seq:r.seq,type:r.type,uid:r.uid,deleted:0,data:plain});
        }
        if(unreadable)report('Could not unlock '+unreadable+' record(s)','');
        setMap(map);ls.set('since',String(out.since));
        if(pulled.length)hooks.apply(pulled);
        more=out.more||changes.length>50||out.refused.length>0;
      }
      ls.set('lastSync',new Date().toISOString());
      status('Synced '+new Date().toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'}));
    }catch(e){
      if(e.status===401){forget();status('Signed out');hooks.lock(e.message&&/lock/.test(e.message)?e.message:'Please sign in again.');}
      else if(!e.status)status(navigator.onLine===false?'Offline – will sync later':'Can\'t reach sync – will try later');
      else status(e.message);
    }finally{
      busy=false;
      if(again){again=false;schedule(500);}
    }
  }
  function init(h){
    hooks=h;
    window.addEventListener('online',()=>schedule(500));
    document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')schedule(500);});
    setInterval(()=>{if(document.visibilityState==='visible')schedule(0);},60000);
    schedule(300);
  }
  function report(message,detail){
    try{fetch(SERVICE+'/log',{method:'POST',headers:Object.assign({'Content-Type':'application/json'},ls.get('token')?{Authorization:'Bearer '+ls.get('token')}:{}),body:JSON.stringify({message,detail,version:window.APP_VERSION,label:label()})}).catch(()=>{});}catch(e){}
  }
  return{init,register,login,signOut,deleteAccount,schedule,now,signedIn,report,
    email:()=>ls.get('email')||'',lastSync:()=>ls.get('lastSync'),
    onStatus:f=>{listeners.push(f);f(text);}};
})();
