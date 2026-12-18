"use strict";

{
const PT=0.3528, $=id=>document.getElementById(id);
const LOG=[];
function showErr(m){LOG.push(new Date().toLocaleString('en-GB')+'  '+m);$('err').hidden=false;if(window.Sync)Sync.report(m,'');}
window.addEventListener('error',e=>{if(/ResizeObserver loop/.test(e.message||''))return;showErr((e.message||'Error')+' (line '+(e.lineno||'?')+')')});
window.addEventListener('unhandledrejection',e=>showErr('Promise: '+((e.reason&&(e.reason.message||e.reason.code))||e.reason)));
$('ver').textContent='Version '+(window.APP_VERSION||'?');
$('errX').onclick=()=>{$('err').hidden=true};
$('errCopy').onclick=async()=>{try{await navigator.clipboard.writeText(LOG.join('\n'));$('errMsg').textContent='Copied. It was also sent to Dan automatically.'}catch(e){$('errMsg').textContent=LOG.join(' | ')}};

const FMTS=[
 {id:'L7160',n:'Avery L7160 / J8160 — 21 per sheet',c:3,r:7,w:63.5,h:38.1,t:15.15,s:7.25,hp:66.04,vp:38.1},
 {id:'L7159',n:'Avery L7159 — 24 per sheet',c:3,r:8,w:63.5,h:33.9,t:12.9,s:6.45,hp:66.04,vp:33.9},
 {id:'L7161',n:'Avery L7161 — 18 per sheet',c:3,r:6,w:63.5,h:46.6,t:8.8,s:7.25,hp:66.04,vp:46.6},
 {id:'L7162',n:'Avery L7162 / J8162 — 16 per sheet',c:2,r:8,w:99.1,h:33.9,t:12.9,s:4.65,hp:101.6,vp:33.9},
 {id:'L7163',n:'Avery L7163 / J8163 — 14 per sheet',c:2,r:7,w:99.1,h:38.1,t:15.15,s:4.65,hp:101.6,vp:38.1},
 {id:'L7173',n:'Avery L7173 — 10 per sheet',c:2,r:5,w:99.1,h:57,t:6,s:4.65,hp:101.6,vp:57},
 {id:'L7165',n:'Avery L7165 / J8165 — 8 per sheet',c:2,r:4,w:99.1,h:67.7,t:13.1,s:4.65,hp:101.6,vp:67.7},
 {id:'L7166',n:'Avery L7166 — 6 per sheet',c:2,r:3,w:99.1,h:93.1,t:8.8,s:4.65,hp:101.6,vp:93.1},
 {id:'L7169',n:'Avery L7169 / J8169 — 4 per sheet',c:2,r:2,w:99.1,h:139,t:9.5,s:4.65,hp:101.6,vp:139},
 {id:'L7168',n:'Avery L7168 — 2 per sheet',c:1,r:2,w:199.6,h:143.5,t:5,s:5.2,hp:0,vp:143.5},
 {id:'L7167',n:'Avery L7167 — 1 per sheet',c:1,r:1,w:199.6,h:289.1,t:4,s:5.2,hp:0,vp:0},
 {id:'A4P',n:'Whole page — A4 upright',page:1,pw:210,ph:297,m:20},
 {id:'A4L',n:'Whole page — A4 sideways',page:1,pw:297,ph:210,m:20},
 {id:'DL',n:'Envelope — DL (220 × 110 mm)',page:1,pw:220,ph:110,m:8},
 {id:'C5',n:'Envelope — C5 (229 × 162 mm)',page:1,pw:229,ph:162,m:10}];
const fmtOf=id=>FMTS.find(f=>f.id===id)||FMTS[0];
const geo=f=>f.page?{pw:f.pw,ph:f.ph,cols:1,rows:1,w:f.pw-2*f.m,h:f.ph-2*f.m,t:f.m,s:f.m,hp:0,vp:0}:{pw:210,ph:297,cols:f.c,rows:f.r,w:f.w,h:f.h,t:f.t,s:f.s,hp:f.hp,vp:f.vp};
const PC=/^[A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2}$/i;
/* The ready-made layouts live in layouts.js. If that file did not load, these stay empty
   and the app carries on as a plain address printer instead of stopping altogether. */
const LAYS=(typeof TPL==='object'&&TPL)||{},LAYORD=(typeof TPL_ORDER!=='undefined'&&TPL_ORDER)||[];
const LAYCOLS=(typeof LAY_COLS!=='undefined'&&LAY_COLS)||[],LAYPH=(typeof LAY_PHRASES!=='undefined'&&LAY_PHRASES)||[];
const isTpl=it=>!!(it&&it.lay&&it.lay!=='addr'&&LAYS[it.lay]);
/* What was last put on the sheet. After Add to sheet, things that are carried over on purpose
   (the picture, your return address, FRAGILE and so on) are still in the boxes; they are not a
   new label, so Print must not add them again. Only what you type or choose counts as new. */
let addedSig=null;
const sigOf=it=>JSON.stringify([it.lay||'addr',it.text||'',it.cap||'',it.capOn?1:0,(it.picOn&&it.pic)||'',it.picOn?!!it.picMir:0,it.fl||{}]);
const isNewLabel=()=>sigOf(cur)!==addedSig;
const hasContent=it=>isTpl(it)?tplHas(it):(lines(it.text).length>0||!!(it.picOn&&it.pic));
const lines=t=>String(t||'').split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
const norm=s=>String(s).toLowerCase().replace(/[\s,]/g,'');
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const lsGet=k=>{try{return JSON.parse(localStorage.getItem(k))}catch(e){return null}};
const lsSet=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));return true}catch(e){return false}};

let set=Object.assign({fmt:'L7160',start:0,used:{},outline:false,nx:0,ny:0,ret:'',retOn:false,font:'helvetica',align:'left'},lsGet('ap-set')||{});
if(!set.used||typeof set.used!=='object'||Array.isArray(set.used))set.used={};
if(set.start>0&&!set.used[set.fmt]){set.used[set.fmt]=Array.from({length:set.start},(_,i)=>i)}
set.start=0;
let book=lsGet('ap-book')||[];
let queue=[],editing=-1,lastSize=0;
const blank=()=>({text:'',ret:set.ret,retOn:set.retOn,font:set.font,align:set.align,tScale:1,pic:null,pw:0,ph:0,picOn:false,picMir:false,side:'left',v:'centre',pScale:1,rot:0,copies:1,cap:'',capOn:false,lay:'addr',fl:{}});
let cur=blank();
/* The sheet you are building is kept on this device, so locking the phone or closing the app
   does not lose it. Saved when a label is added or removed and when the app goes to the background. */
let sheetWarned=false;
function saveSheet(){
  const ok=lsSet('ap-sheet',{t:Date.now(),queue,cur,sig:addedSig});
  if(!ok&&!sheetWarned&&(queue.length||hasContent(cur))){sheetWarned=true;
    status('This sheet is too big to save on this device, so print it before you close the app.')}
}
function loadSheet(){
  const s=lsGet('ap-sheet');
  if(!s||!s.t||Date.now()-s.t>7*864e5)return 0;
  if(Array.isArray(s.queue))queue=s.queue;
  if(s.cur&&typeof s.cur==='object'){cur=Object.assign(blank(),s.cur);addedSig=s.sig||null}
  return queue.reduce((n,q)=>n+(q.copies||1),0);
}

/* ---------- storage: this device, synced to your account ---------- */
const newUid=()=>[...crypto.getRandomValues(new Uint8Array(12))].map(x=>x.toString(16).padStart(2,'0')).join('');
book=book.map(b=>b.uid?b:{uid:newUid(),t:b.t});
const SYNCED=['ret','retOn','font','align','fmt','nx','ny','outline'];   // the start label stays per device
const sortBook=()=>book.sort((a,b)=>a.t.localeCompare(b.t,'en-GB',{sensitivity:'base'}));
function saveSet(){lsSet('ap-set',set);Sync.schedule();}
function saveBook(){lsSet('ap-book',book);Sync.schedule();}
function whereNote(){const on=Sync.signedIn();$('where').textContent=on?'Your address book syncs between your devices.':'Your address book is saved on this device. To keep it the same on other devices, tap Sync at the top.';$('acctBtn').textContent=on?'Account':'Sync';if(!on)$('acctBtn').classList.remove('on');}
Sync.init({
  records:()=>book.filter(b=>!isDemo(b)).map(b=>({type:'addr',uid:b.uid,data:JSON.stringify({t:b.t})})).concat([{type:'settings',uid:'settings',data:JSON.stringify(Object.fromEntries(SYNCED.map(k=>[k,set[k]])))}]),
  apply(rows){
    let b=false,st=false;
    for(const r of rows){
      if(r.type==='addr'){const i=book.findIndex(x=>x.uid===r.uid);
        if(r.deleted){if(i>=0){book.splice(i,1);b=true}}
        else{let d;try{d=JSON.parse(r.data)}catch(e){continue}if(typeof d.t!=='string')continue;if(i>=0)book[i].t=d.t;else book.push({uid:r.uid,t:d.t});b=true}}
      else if(r.type==='settings'&&!r.deleted){let d;try{d=JSON.parse(r.data)}catch(e){continue}
        for(const k of SYNCED)if(k in d)set[k]=d[k];
        if(editing<0&&!lines(cur.text).length){cur.ret=set.ret;cur.retOn=set.retOn;cur.font=set.font;cur.align=set.align}st=true}
    }
    if(b){sortBook();lsSet('ap-book',book);renderBook()}
    if(st){lsSet('ap-set',set);syncForm();renderSheet()}
  },
  clearLocal(){book=[];queue=[];editing=-1;set.ret='';set.retOn=false;cur=blank();addedSig=null;lsSet('ap-sheet',{t:Date.now(),queue:[],cur});lsSet('ap-book',book);lsSet('ap-set',set);syncForm();renderBook();renderSheet();$('gate').hidden=true;whereNote()},
  lock(msg){showGate('signin',msg)}
});

/* ---------- measuring and layout (shared by preview and PDF) ---------- */
let M=null;
function mw(str,size,font,st){if(!M)M=new window.jspdf.jsPDF({unit:'mm'});M.setFont(font,st);M.setFontSize(size);return M.getTextWidth(str);}
function wrap(t,lim,size,font,st){const out=[];let l='';
 for(let w of String(t).split(/\s+/)){
  while(mw(w,size,font,st)>lim&&w.length>1){            // one word too long for the line: break it
   let c=1;while(c<w.length&&mw(w.slice(0,c+1),size,font,st)<=lim)c++;
   if(l){out.push(l);l=''}out.push(w.slice(0,c));w=w.slice(c)}
  const n=l?l+' '+w:w;if(l&&mw(n,size,font,st)>lim){out.push(l);l=w}else l=n}
 if(l)out.push(l);return out;}
/* the layouts use these same helpers, so there is only one copy to keep right */
if(typeof LAYSET==='function')LAYSET({PT,lines,mw,wrap});
function fit(L,r,it,W,cap=48){const ind=it.align==='left'?0.05*W:0,aw=r.x1-r.x0-ind;if(aw<=1||r.h<=1)return 0;let s=Math.min(cap,r.h/(L.length*1.2*PT));for(const l of L){const w=mw(l,10,it.font,PC.test(l)?'bold':'normal');if(w>0)s=Math.min(s,10*aw/w)}return s;}
function layout0(it,W,H){
  if(isTpl(it))return tplLayout(it,W,H);
 const ops=[],m=Math.min(W,H),p=Math.max(1.5,Math.min(4,0.06*m)),IW=W-2*p,IH=H-2*p,g=Math.max(1,0.03*m);
 let rh=0,rw=0;
 const rt=it.retOn?lines(it.ret).join(', '):'';
 if(rt){const lim=IW*0.9;let rs=0,rl=[];for(let s=7;s>=5;s-=0.5){if(mw(rt,s,it.font,'italic')<=lim){rs=s;rl=[rt];break}}
  if(!rs){rs=5;rl=wrap(rt,lim,5,it.font,'italic')}
  const lh=rs*1.15*PT;rh=rl.length*lh;rw=Math.max(...rl.map(l=>mw(l,rs,it.font,'italic')));
  rl.forEach((l,i)=>ops.push({k:'t',s:l,x:p+IW,y:p+IH-(rl.length-1-i)*lh-0.22*rs*PT,z:rs,f:it.font,st:'italic',a:'right'}));}
 let pw=0,sPMax=1;
 if(it.picOn&&it.pic&&it.pw&&it.side==='centre'&&it.capOn&&lines(it.cap).length){
  // picture with its own centred caption underneath: picture shrinks for extra lines, then text shrinks if the picture would drop below a third of the label height
  const ar=it.pw/it.ph,bx={x:p,w:IW,h:rh?IH-rh-g:IH},minH=Math.min(H/3,bx.h);
  const paras=lines(it.cap),f=it.font;
  let base=Math.max(7,Math.min(36,0.16*H/(1.2*PT)));
  const sizeFor=ts=>{let size=base*ts,L=[],lh=0,capH=0;
   for(;;){
    L=paras.flatMap(t=>wrap(t,bx.w,size,f,'normal'));lh=size*1.2*PT;capH=L.length*lh;
    const wide=Math.max(...L.map(l=>mw(l,size,f,'normal')))>bx.w+0.01;
    if(!wide&&bx.h-capH-g>=minH)break;
    if(size<=3)break;size=Math.max(3,size*0.95);
   }
   return{size,L,lh,capH,shrunk:size<base*ts-1e-6};};
   {const s1=sizeFor(1);if(s1.shrunk)base=s1.size}   // 100% means the biggest text that fits, so Smaller works at once
  // the text may grow past 100% until it no longer fits the print area
  let tMax=1;for(let s=1.1;s<=6;s=Math.round((s+0.1)*10)/10){if(!sizeFor(s).shrunk)tMax=s;else break}
  const {size,L,lh,capH}=sizeFor(Math.min(it.tScale,tMax));
  const availH=Math.max(1,bx.h-capH-g),w0=Math.min(bx.w,availH*ar),h0=w0/ar,pMax=Math.max(1,Math.min(bx.w/w0,availH/h0)),w=w0*Math.min(it.pScale,pMax),h=w/ar,tot=h+g+capH;
  const top=it.v==='top'?p:it.v==='bottom'?p+bx.h-tot:p+(bx.h-tot)/2;
  ops.push({k:'i',src:it.pic,x:bx.x+(bx.w-w)/2,y:top,w,h,fx:!!it.picMir});
  L.forEach((l,i)=>ops.push({k:'t',s:l,x:bx.x+bx.w/2,y:top+h+g+i*lh+0.88*size*PT,z:size,f,st:'normal',a:'center'}));
  return{ops,size,tMax,pMax,hidden:lines(it.text).length>0};
 }
 if(it.picOn&&it.pic&&it.pw&&it.side==='centre'){
  const ar=it.pw/it.ph,fit=(bw,bh)=>{const w=Math.min(bw,bh*ar);return{w,h:w/ar}};
  // above the return address across the full width, or full height beside it: whichever gives the bigger picture
  const boxes=[{x:p,w:IW,h:rh?IH-rh-g:IH}];if(rh)boxes.push({x:p,w:IW-rw-g,h:IH});
  let best=null;for(const bx of boxes){if(bx.w<=0||bx.h<=0)continue;const s=fit(bx.w,bx.h);if(!best||s.w>best.s.w)best={bx,s}}
  let pMax=1;
  if(best){const b=best.bx;pMax=Math.max(1,Math.min(IW/best.s.w,IH/best.s.h));const ps=Math.min(it.pScale,pMax),w=best.s.w*ps,h=best.s.h*ps,bh=Math.max(b.h,h);
   ops.push({k:'i',src:it.pic,x:Math.max(p,Math.min(p+IW-w,b.x+(b.w-w)/2)),y:it.v==='top'?p:it.v==='bottom'?p+bh-h:p+(bh-h)/2,w,h,fx:!!it.picMir});}
  return{ops,size:0,tMax:1,pMax,hidden:lines(it.text).length>0};
 }
 if(it.picOn&&it.pic&&it.pw){const ar=it.pw/it.ph,maxH=(it.side==='right'&&rh)?IH-rh-g:IH;let w=Math.min(0.4*IW,maxH*ar),h=w/ar;sPMax=Math.max(1,Math.min(IW/w,IH/h));const ps=Math.min(it.pScale,sPMax);w*=ps;h*=ps;pw=w;const mh=Math.max(maxH,h);
  ops.push({k:'i',src:it.pic,x:it.side==='left'?p:p+IW-w,y:it.v==='top'?p:it.v==='bottom'?p+mh-h:p+(mh-h)/2,w,h,fx:!!it.picMir});}
 const L=lines(it.text);if(!L.length)return{ops,size:0,tMax:1,pMax:sPMax};
 let x0=p,x1=p+IW;if(pw){if(it.side==='left')x0+=pw+g;else x1-=pw+g}
 const regs=[{x0,x1,y:p,h:rh?IH-rh-g:IH}];if(rh)regs.push({x0,x1:Math.min(x1,p+IW-rw-g),y:p,h:IH});
 let best=null;for(const r of regs){const s=fit(L,r,it,W);if(!best||s>best.s)best=Object.assign({s},r)}
 const sFull=fit(L,{x0:p,x1:p+IW,y:p,h:IH},it,W,300),tMax=best.s>0?Math.min(8,Math.max(1,sFull/best.s)):1;
 const size=Math.max(3,best.s*Math.min(it.tScale,tMax)),lh=size*1.2*PT,a=it.align==='centre'?'center':it.align;
 const wmax=Math.max(...L.map(l=>mw(l,size,it.font,PC.test(l)?'bold':'normal'))),th=L.length*lh;
 const top=Math.max(p,Math.min(best.y+Math.max(0,(best.h-th)/2),p+IH-th));
 let x=a==='left'?best.x0+0.05*W:a==='center'?(best.x0+best.x1)/2:best.x1;
 if(a==='left')x=Math.max(p,Math.min(x,p+IW-wmax));else if(a==='center')x=Math.max(p+wmax/2,Math.min(x,p+IW-wmax/2));else x=Math.min(p+IW,Math.max(x,p+wmax));
 L.forEach((l,i)=>ops.push({k:'t',s:l,x,y:top+i*lh+0.88*size*PT,z:size,f:it.font,st:PC.test(l)?'bold':'normal',a}));
 return{ops,size,tMax,pMax:sPMax};
}
/* turn the whole label (picture and words) a quarter turn: 90 = clockwise, 270 = anticlockwise. Laid out as a sideways label, then turned. */
function layout(it,W,H){
 const rot=it.rot===90||it.rot===270?it.rot:0;
 if(!rot)return layout0(it,W,H);
 // turned label with a picture: picture on top, the address underneath, both upright once the label is turned
 const stack=!isTpl(it)&&it.picOn&&it.pic&&it.pw&&lines(it.text).length&&!(it.side==='centre'&&it.capOn&&lines(it.cap).length);
 const r=layout0(stack?Object.assign({},it,{side:'centre',capOn:true,cap:it.text,text:''}):it,H,W);
 const mp=(x,y)=>rot===90?[W-y,x]:[y,H-x];
 const ops=r.ops.map(o=>{
  const tr=((o.r||0)+rot)%360;
  if(o.k==='i')return rot===90?Object.assign({},o,{x:W-o.y-o.h,y:o.x,w:o.h,h:o.w,r:tr}):Object.assign({},o,{x:o.y,y:H-o.x-o.w,w:o.h,h:o.w,r:tr});
  if(o.k==='r')return rot===90?Object.assign({},o,{x:W-o.y-o.h,y:o.x,w:o.h,h:o.w}):Object.assign({},o,{x:o.y,y:H-o.x-o.w,w:o.h,h:o.w});
  if(o.k==='tri')return Object.assign({},o,{pts:o.pts.map(q=>mp(q[0],q[1]))});
  if(o.k==='l'){const a1=mp(o.x1,o.y1),a2=mp(o.x2,o.y2);return Object.assign({},o,{x1:a1[0],y1:a1[1],x2:a2[0],y2:a2[1]})}
  const q=mp(o.x,o.y);return Object.assign({},o,{x:q[0],y:q[1],r:tr});});
 return Object.assign({},r,{ops});
}

/* ---------- preview ---------- */
const CF={helvetica:'Helvetica, Arial, sans-serif',times:'"Times New Roman", Times, serif',courier:'"Courier New", Courier, monospace'};
const imgs={};
function img(src){if(!imgs[src]){const i=new Image();i.onload=()=>{render();if(!$('pvw').hidden)preview()};i.src=src;imgs[src]=i}return imgs[src];}
function drawOps(c,ops,k,ox,oy){for(const o of ops){
 if(o.k==='i'){const i=img(o.src);if(i.complete&&i.naturalWidth){
  if(o.r){c.save();c.translate((ox+o.x+o.w/2)*k,(oy+o.y+o.h/2)*k);c.rotate(o.r*Math.PI/180);if(o.fx)c.scale(-1,1);
   if(o.r%180===90)c.drawImage(i,-o.h/2*k,-o.w/2*k,o.h*k,o.w*k);else c.drawImage(i,-o.w/2*k,-o.h/2*k,o.w*k,o.h*k);c.restore()}
  else if(o.fx){c.save();c.translate((ox+o.x+o.w/2)*k,(oy+o.y+o.h/2)*k);c.scale(-1,1);c.drawImage(i,-o.w/2*k,-o.h/2*k,o.w*k,o.h*k);c.restore()}
  else c.drawImage(i,(ox+o.x)*k,(oy+o.y)*k,o.w*k,o.h*k)}}
 else if(o.k==='r'){c.save();c.setLineDash(o.dash?[2*k,1.5*k]:[]);if(o.fill){c.fillStyle=o.c;c.fillRect((ox+o.x)*k,(oy+o.y)*k,o.w*k,o.h*k)}else{c.strokeStyle=o.c;c.lineWidth=(o.lw||0.4)*k;c.strokeRect((ox+o.x)*k,(oy+o.y)*k,o.w*k,o.h*k)}c.restore()}
 else if(o.k==='tri'){c.fillStyle=o.c;c.beginPath();o.pts.forEach((q,n)=>n?c.lineTo((ox+q[0])*k,(oy+q[1])*k):c.moveTo((ox+q[0])*k,(oy+q[1])*k));c.closePath();c.fill()}
 else if(o.k==='l'){c.save();c.setLineDash(o.dash?[2*k,1.5*k]:[]);c.strokeStyle=o.c;c.lineWidth=(o.lw||0.3)*k;c.beginPath();c.moveTo((ox+o.x1)*k,(oy+o.y1)*k);c.lineTo((ox+o.x2)*k,(oy+o.y2)*k);c.stroke();c.restore()}
 else{c.fillStyle=o.c||'#111';c.textAlign=o.a;c.textBaseline='alphabetic';c.font=(o.st==='italic'?'italic ':'')+(o.st==='bold'?'700 ':'')+(o.z*PT*k)+'px '+CF[o.f];
  if(o.r){c.save();c.translate((ox+o.x)*k,(oy+o.y)*k);c.rotate(o.r*Math.PI/180);c.fillText(o.s,0,0);c.restore()}else c.fillText(o.s,(ox+o.x)*k,(oy+o.y)*k)}}}
function render(){
 const G=geo(fmtOf(set.fmt)),cv=$('cv'),box=cv.parentElement,cw=box.clientWidth||300,mh=Math.max(160,window.innerHeight*(document.documentElement.dataset.device==='desktop'?0.62:0.38));
 const k=Math.min(cw/G.w,mh/G.h),dpr=window.devicePixelRatio||1;
 cv.style.width=G.w*k+'px';cv.style.height=G.h*k+'px';cv.width=Math.round(G.w*k*dpr);cv.height=Math.round(G.h*k*dpr);
 const c=cv.getContext('2d');c.setTransform(dpr,0,0,dpr,0,0);c.fillStyle='#fff';c.fillRect(0,0,G.w*k,G.h*k);
 const r=layout(cur,G.w,G.h);lastSize=r.size;LT=r.tMax||1;LP=r.pMax||1;
 drawOps(c,r.ops,k,0,0);
 if(!r.ops.length){c.fillStyle='#9aa3b5';c.textAlign='center';c.font=Math.max(11,Math.min(16,G.h*k/8))+'px Atkinson Hyperlegible, sans-serif';c.fillText('Your label appears here',G.w*k/2,G.h*k/2)}
 $('tInfo').textContent=r.hidden?'Address hidden while the picture is centred':r.size?r.size.toFixed(1)+' pt'+(cur.tScale>=LT-0.001?' (biggest that fits the print area)':''):'';
 $('pInfo').textContent=cur.pic?Math.round(Math.min(cur.pScale,LP)*100)+'%'+(cur.pScale>=LP-0.001?' (biggest that fits the print area)':''):'No picture chosen';
 const qn=queue.reduce((a,q)=>a+q.copies,0);$('qn').textContent=qn?'('+qn+')':'';
 $('rotInfo').textContent=cur.rot===90?'Turned clockwise':cur.rot===270?'Turned anticlockwise':'Not turned';
 $('add').textContent=editing>=0?'Update label':'Add to sheet';
 const capAvail=cur.side==='centre'&&!!cur.pic&&cur.picOn,capEff=capAvail&&!!cur.capOn;
 $('capBox').hidden=!capAvail;$('capF').hidden=!capEff;$('capNote').hidden=!capEff;
 for(const b of $('align').querySelectorAll('button'))b.disabled=capEff;
 $('alignNote').hidden=!capEff;
}
function status(m){$('status').textContent=m;}
{let lastW=-1,raf=0;
 // redraw only when the box width really changes, and after the browser has finished measuring (stops the resize loop)
 new ResizeObserver(()=>{const w=$('cv').parentElement.clientWidth;if(w===lastW)return;lastW=w;cancelAnimationFrame(raf);raf=requestAnimationFrame(render)}).observe($('cv').parentElement);}

/* ---------- form wiring ---------- */
function seg(id,get,setv){const el=$(id);el.onclick=e=>{const b=e.target.closest('button');if(!b)return;setv(b.dataset.v);paintSeg(id,get());render()};}
function paintSeg(id,v){for(const b of $(id).querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.v===v));}
function syncForm(){
 $('addr').value=cur.text;$('ret').value=cur.ret;$('retOn').checked=cur.retOn;$('font').value=cur.font;$('picOn').checked=cur.picOn;$('picMir').checked=!!cur.picMir;$('capOn').checked=!!cur.capOn;$('cap').value=cur.cap||'';
 paintSeg('align',cur.align);paintSeg('side',cur.side);paintSeg('vpos',cur.v);layUI();$('copies').value=cur.copies||1;
 $('fmt').value=set.fmt;$('nx').value=set.nx;$('ny').value=set.ny;$('outline').checked=set.outline;
}
for(const t of document.querySelectorAll('.tabs button'))t.onclick=()=>{for(const b of document.querySelectorAll('.tabs button')){const on=b===t;b.setAttribute('aria-selected',String(on));$('t-'+b.dataset.t).hidden=!on}};
$('addr').oninput=e=>{const grew=e.target.value.length>cur.text.length;cur.text=e.target.value;
 if(grew&&cur.side==='centre'&&cur.picOn&&cur.pic&&!cur.capOn){cur.side='right';paintSeg('side','right');status('Picture moved to the right to make room for the address.')}
 render()};
/* New label: empty box, cursor at the start, ready to type */
$('newLabel').onclick=()=>{
  editing=-1;addedSig=null;cur.text='';cur.cap='';$('cap').value='';cur.tScale=1;cur.copies=1;$('copies').value=1;$('addr').value='';layClear();layUI();
  document.querySelector('.tabs [data-t=addr]').click();
  render();renderSheet();
  const on=isTpl(cur),box=on?$('layForm').querySelector('input,textarea'):$('addr');
  if(box){box.focus();try{box.setSelectionRange(0,0)}catch(e){}box.scrollIntoView({block:'center',behavior:'smooth'})}
  status(on?'Ready for a new '+LAYS[cur.lay].n.toLowerCase()+'. Change the Layout box above if you want a different one.':'Ready for a new label. Type the name and address.');
};
$('copies').oninput=e=>{const v=Math.max(1,Math.min(99,parseInt(e.target.value)||1));cur.copies=v;if(String(v)!==e.target.value)e.target.value=v};
$('clearLabel').onclick=()=>{
 editing=-1;addedSig=null;cur=blank();
 syncForm();render();renderSheet();
 status('Label cleared.');
};
$('ret').oninput=e=>{cur.ret=e.target.value;render()};
$('retOn').onchange=e=>{cur.retOn=e.target.checked;render()};
$('saveRet').onclick=()=>{set.ret=cur.ret;set.retOn=cur.retOn;saveSet();status('Return address kept for new labels.')};
$('font').onchange=e=>{cur.font=set.font=e.target.value;saveSet();render()};
seg('align',()=>cur.align,v=>{cur.align=set.align=v;saveSet()});
seg('side',()=>cur.side,v=>{const was=cur.side;cur.side=v;const txt=lines(cur.text).length>0;
 if(v==='centre'){
  if(!cur.pic)status('Centre makes a picture-only label. Choose a picture first.');
  else if(!cur.picOn){cur.picOn=true;$('picOn').checked=true}
  if(cur.pic)status(txt?'Picture centred. The address is hidden on this label, not deleted. Choose Left or Right, or type, to bring it back.':'Picture centred and as big as the label allows.');
 }else if(was==='centre'&&txt)status('The address is back on the label.');
});
seg('vpos',()=>cur.v,v=>cur.v=v);
let LT=1,LP=1;
const up=(v,mx)=>v<1?Math.min(1,Math.round((v+0.1)*10)/10):Math.min(mx,Math.round(v*1.15*100)/100),down=(v,lo)=>v>1?Math.max(1,Math.round(v/1.15*100)/100):Math.max(lo,Math.round((v-0.1)*10)/10);
$('tS').onclick=()=>{cur.tScale=down(Math.min(cur.tScale,LT),0.3);render()};
$('tB').onclick=()=>{if(cur.tScale>=LT-0.001)status('That is already the biggest the print area allows.');cur.tScale=up(Math.min(cur.tScale,LT),LT);render()};
$('pS').onclick=()=>{cur.pScale=down(Math.min(cur.pScale,LP),0.1);render()};
$('pB').onclick=()=>{if(cur.pScale>=LP-0.001)status('That is already the biggest the print area allows.');cur.pScale=up(Math.min(cur.pScale,LP),LP);render()};
$('rotB').onclick=()=>{cur.rot=cur.rot===0||!cur.rot?90:cur.rot===90?270:0;render();status(cur.rot?'Label turned a quarter turn. Tap again to turn the other way, then back to normal.':'Label back to normal.')};
$('capOn').onchange=e=>{cur.capOn=e.target.checked;render();if(cur.capOn){status('Type the text for under the picture.');$('cap').focus()}};
$('cap').oninput=e=>{cur.cap=e.target.value;render()};
$('picOn').onchange=e=>{cur.picOn=e.target.checked;if(cur.picOn&&!cur.pic)status('Now tap Choose picture.');render()};
$('picMir').onchange=e=>{cur.picMir=e.target.checked;render();status(cur.picMir?'Picture mirrored (flipped left-right).':'Picture back to normal.')};

/* ---------- Max Mode: one big full-screen desktop workspace ---------- */
function setMaxLayout(v){
 document.documentElement.dataset.maxlayout=v;lsSet('ap-maxlay',v);
 for(const b of $('maxLay').querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.v===v));
}
function enterMax(){
 for(const id of['t-addr','t-text','t-pic','t-sheet'])$(id).hidden=false;
 document.documentElement.dataset.maxmode='on';
 $('maxBar').hidden=false;
 setMaxLayout(lsGet('ap-maxlay')||'a');
 const el=document.documentElement,rq=el.requestFullscreen||el.webkitRequestFullscreen;
 if(rq)rq.call(el).catch(()=>{});
 status('Max Mode. Everything is shown at once — pick a layout above, or Exit Max Mode to go back.');
}
function exitMax(){
 delete document.documentElement.dataset.maxmode;
 $('maxBar').hidden=true;
 const sel=document.querySelector('.tabs [aria-selected=true]');if(sel)sel.click();
 if(document.fullscreenElement||document.webkitFullscreenElement){
  (document.exitFullscreen||document.webkitExitFullscreen).call(document).catch(()=>{});}
 status('Back to the normal view.');
}
$('maxBtn').onclick=enterMax;
$('maxExit').onclick=exitMax;
document.addEventListener('fullscreenchange',()=>{if(!document.fullscreenElement&&document.documentElement.dataset.maxmode==='on')exitMax()});
document.addEventListener('webkitfullscreenchange',()=>{if(!document.webkitFullscreenElement&&document.documentElement.dataset.maxmode==='on')exitMax()});
for(const b of $('maxLay').querySelectorAll('button'))b.onclick=()=>setMaxLayout(b.dataset.v);
$('picFile').onchange=e=>{const f=e.target.files&&e.target.files[0];if(!f)return;const rd=new FileReader();
 rd.onload=()=>{const i=new Image();i.onload=()=>{const sc=Math.min(1,1000/Math.max(i.width,i.height)),w=Math.round(i.width*sc),h=Math.round(i.height*sc),c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,w,h);x.drawImage(i,0,0,w,h);
  cur.pic=c.toDataURL('image/jpeg',0.85);cur.pw=w;cur.ph=h;cur.picOn=true;cur.pScale=1;$('picOn').checked=true;render();status('Picture added.')};
  i.onerror=()=>status('That picture could not be opened. Try a JPEG or PNG.');i.src=rd.result};rd.readAsDataURL(f);e.target.value=''};
$('fmt').onchange=e=>{set.fmt=e.target.value;saveSet();renderSheet();render()};
$('nx').onchange=e=>{set.nx=parseFloat(e.target.value)||0;saveSet()};
$('ny').onchange=e=>{set.ny=parseFloat(e.target.value)||0;saveSet()};
$('outline').onchange=e=>{set.outline=e.target.checked;saveSet()};
$('fmt').innerHTML=FMTS.map(f=>'<option value="'+f.id+'">'+esc(f.n)+'</option>').join('');

/* ---------- layouts (gift tag, name label, warning ...) ---------- */
if(!LAYORD.length)$('lay').parentElement.hidden=true;   // no layouts available: hide the picker
$('lay').innerHTML='<option value="addr">Address label (normal)</option>'+LAYORD.map(k=>'<option value="'+k+'">'+esc(LAYS[k].n)+(LAYS[k].pic?'':' (no picture)')+'</option>').join('');
const noText=()=>isTpl(cur)?'Fill in the label first.':'Type an address first.';
function layClear(){const s=LAYS[cur.lay];if(!s)return;cur.fl=cur.fl||{};for(const f of s.f){if(!f.keep)cur.fl[f.k]='';else if(cur.fl[f.k]===undefined&&f.def!==undefined)cur.fl[f.k]=f.def}}
function layUI(){
 const on=isTpl(cur),s=on?LAYS[cur.lay]:null,box=$('layForm');
 $('lay').value=cur.lay||'addr';$('addrBox').hidden=on;box.hidden=!on;
 if(!on){box.innerHTML='';return}
 cur.fl=cur.fl||{};
 const val=f=>cur.fl[f.k]!==undefined?cur.fl[f.k]:(f.def||'');
 let h='<div class="layf">';
 if(s.note)h+='<p class="note">'+esc(s.note)+'</p>';
 h+='<p class="note">'+(s.pic?'You can add a picture on the Picture tab.':'This layout has no picture.')+' Use Turn label 90° under the preview if you want it sideways.</p>';
 for(const f of s.f){
  h+='<label class="f">'+esc(f.l)+(f.area?'<textarea data-k="'+f.k+'" autocomplete="off" placeholder="'+esc(f.ph||'')+'">'+esc(val(f))+'</textarea>':'<input type="text" data-k="'+f.k+'" autocomplete="off" '+(f.list?'list="lay-ph" ':'')+'placeholder="'+esc(f.ph||'')+'" value="'+esc(val(f))+'">')+'</label>';
  if(f.today)h+='<div class="row"><button class="btn" type="button" data-today="'+f.k+'">Put in today\'s date</button></div>';
  if(f.book)h+='<label class="f">Or pick from your address book<select data-book="'+f.k+'"><option value="">Choose…</option>'+book.map((b,i)=>'<option value="'+i+'">'+esc(lines(b.t)[0]||'')+(lines(b.t)[1]?' · '+esc(lines(b.t)[1]):'')+'</option>').join('')+'</select></label>';
  if(f.ret)h+='<div class="row"><button class="btn" type="button" data-ret="'+f.k+'">Use my saved return address</button></div>';
 }
 if(s.colour)h+='<label class="f">Colour<select data-col="1">'+LAYCOLS.map(c=>'<option value="'+c[0]+'"'+((cur.fl.col||s.col)===c[0]?' selected':'')+'>'+c[1]+'</option>').join('')+'</select></label>';
 h+='<datalist id="lay-ph">'+LAYPH.map(p=>'<option value="'+esc(p)+'"></option>').join('')+'</datalist></div>';
 box.innerHTML=h;
}
$('lay').onchange=e=>{cur.lay=e.target.value;
 if(isTpl(cur)){cur.fl=cur.fl||{};for(const f of LAYS[cur.lay].f){if(cur.fl[f.k]===undefined&&f.def!==undefined)cur.fl[f.k]=f.def;
   if(f.ret&&!cur.fl[f.k]){const r=lines(set.ret||cur.ret).join('\n');if(r)cur.fl[f.k]=r}}
  status(LAYS[cur.lay].n+': fill in the boxes. The preview updates as you type.')}
 else status('Back to a normal address label.');
 layUI();render()};
$('layForm').addEventListener('input',e=>{const t=e.target;if(t.dataset&&t.dataset.k){cur.fl[t.dataset.k]=t.value;render()}});
$('layForm').addEventListener('change',e=>{const t=e.target;
 if(t.dataset.col){cur.fl.col=t.value;render()}
 else if(t.dataset.book!==undefined&&t.value!==''){const b=book[+t.value];if(b){cur.fl[t.dataset.book]=b.t;layUI();render()}}});
$('layForm').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
 if(b.dataset.today){cur.fl[b.dataset.today]=new Date().toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'});layUI();render()}
 else if(b.dataset.ret){cur.fl[b.dataset.ret]=lines(set.ret||cur.ret).join('\n');layUI();render()}});

/* ---------- dialog ---------- */
function ask(msg,btns){return new Promise(res=>{$('dlgMsg').textContent=msg;$('dlgBtns').innerHTML=btns.map((b,i)=>'<button class="btn'+(i===0?' pri':'')+'" data-i="'+i+'">'+esc(b)+'</button>').join('');$('dlg').hidden=false;
 $('dlgBtns').onclick=e=>{const b=e.target.closest('button');if(!b)return;$('dlg').hidden=true;res(btns[+b.dataset.i])}})}

/* ---------- address book ---------- */
const pcOf=t=>norm(lines(t).find(l=>PC.test(l))||'');
function renderBook(){
 const q=norm($('q').value);const rows=book.map((b,i)=>({b,i})).filter(r=>!q||norm(r.b.t).includes(q));
 $('book').innerHTML=rows.length?rows.map(({b,i})=>{const L=lines(b.t);return '<li><button class="pick" data-i="'+i+'"><b>'+esc(L[0]||'')+(isDemo(b)?' <span class="smp">Sample</span>':'')+'</b><small>'+esc(L.slice(1).join(', '))+'</small></button><button class="del" data-i="'+i+'" aria-label="Delete">Delete</button></li>'}).join('')
  :'<li class="note">'+(book.length?'No matches.':'No saved addresses yet. Type one above and tap Save to address book.')+'</li>';
 demoPaint();
}
$('q').oninput=renderBook;
$('book').onclick=e=>{const b=e.target.closest('button');if(!b)return;const i=+b.dataset.i;
 if(b.classList.contains('pick')){const t=book[i].t;
  if(isTpl(cur)){const s=LAYS[cur.lay],f=s.f.find(x=>x.book)||s.f.find(x=>x.name);
   if(!f){status('The '+s.n+' layout has no box for an address. Set Layout to "Address label (normal)" first.');return}
   cur.fl=cur.fl||{};cur.fl[f.k]=f.name?lines(t)[0]||'':t;layUI();render();
   status((f.name?'Name':'Address')+' put into "'+f.l+'".');window.scrollTo({top:0,behavior:'smooth'});return}
  cur.text=t;$('addr').value=cur.text;render();status('Address loaded.');window.scrollTo({top:0,behavior:'smooth'})}
 else if(b.classList.contains('sure')){book.splice(i,1);saveBook();renderBook();status('Deleted.')}
 else{b.classList.add('sure');b.textContent='Sure?';setTimeout(()=>{if(b.isConnected){b.classList.remove('sure');b.textContent='Delete'}},3000)}};
$('saveAddr').onclick=async()=>{const t=lines(cur.text).join('\n');
 if(!t){status(isTpl(cur)?'Set Layout to "Address label (normal)" to save an address, or use "Add several contacts" below.':'Type an address first.');return}
 if(book.some(b=>norm(b.t)===norm(t))){status('That address is already in your address book.');return}
 const name=norm(lines(t)[0]),pc=pcOf(t);const j=book.findIndex(b=>norm(lines(b.t)[0])===name&&pc&&pcOf(b.t)===pc);
 if(j>=0){const a=await ask(lines(t)[0]+' at this postcode is already saved with a different address. What would you like to do?',['Replace it','Keep both','Cancel']);if(a==='Cancel')return;if(a==='Replace it')book.splice(j,1)}
 book.push({uid:newUid(),t});sortBook();saveBook();renderBook();status('Saved to address book.')};

/* ---------- sheet and queue ---------- */
const clone=o=>JSON.parse(JSON.stringify(o));
function renderSheet(){
 saveSheet();
 const f=fmtOf(set.fmt),G=geo(f),per=G.cols*G.rows;$('gridWrap').hidden=!!f.page;
 const n=queue.length?queue.reduce((a,q)=>a+q.copies,0):1;
 const used=new Set(set.used[f.id]||[]),PL=plan(false),planned=new Set(PL.pages[0].map(x=>x.slot)),freeN=per-used.size;
 $('grid').style.gridTemplateColumns='repeat('+G.cols+',minmax(0,1fr))';
 $('grid').innerHTML=Array.from({length:per},(_,i)=>{const u=used.has(i),pl=!u&&planned.has(i)&&PL.fresh===false;
  return '<button data-i="'+i+'" style="aspect-ratio:'+(G.w/G.h).toFixed(3)+'" class="'+(u?'used':pl?'use':'')+'" aria-pressed="'+u+'" aria-label="Label '+(i+1)+': '+(u?'used. Tap to mark free':'free. Tap to mark used')+'">'+(u?'&#10005;':(i+1))+'</button>'}).join('');
 $('sheetInfo').textContent=freeN>0?freeN+' of '+per+' labels free on this sheet.':'No labels free. The next print starts on a fresh sheet.';
 $('queue').innerHTML=queue.length?queue.map((q,i)=>{const tp=isTpl(q),L=tp?tplLines(q):lines(q.text);return '<li><button class="pick'+(i===editing?' ed':'')+'" data-i="'+i+'"><b>'+esc(tp?(L[0]||'(blank)'):q.side==='centre'&&q.picOn&&q.pic&&q.capOn&&lines(q.cap).length?lines(q.cap)[0]:L[0]&&!(q.side==='centre'&&q.picOn&&q.pic)?L[0]:(q.picOn&&q.pic?'Picture only':'(blank)'))+'</b><small>'+(tp?esc(LAYS[q.lay].n)+(L.length>1?' · ':''):'')+esc(L.slice(1).join(', '))+(q.picOn&&q.pic?' · picture':'')+(q.retOn?' · return address':'')+'</small></button><span class="qty"><button data-m="-1" data-i="'+i+'" aria-label="Fewer copies">−</button><span>'+q.copies+'</span><button data-m="1" data-i="'+i+'" aria-label="More copies">+</button></span><button class="del" data-i="'+i+'">Remove</button></li>'}).join('')
  :'<li class="note">Nothing added yet. Print prints the label in the preview. Use Add to sheet to print several different labels together.</li>';
 render();
}
function usedSet(){return new Set(set.used[set.fmt]||[])}
function saveUsed(u){set.used[set.fmt]=[...u].sort((a,b)=>a-b);saveSet();renderSheet()}
$('grid').onclick=e=>{const b=e.target.closest('button');if(!b)return;const u=usedSet(),i=+b.dataset.i;u.has(i)?u.delete(i):u.add(i);saveUsed(u)};
$('skipLbl').onclick=()=>{const G=geo(fmtOf(set.fmt)),per=G.cols*G.rows,u=usedSet();let k=0;while(k<per&&u.has(k))k++;if(k>=per){status('No free labels left on this sheet.');return}u.add(k);saveUsed(u);status('Label '+(k+1)+' skipped. The next free label is used first.')};
$('newSheet').onclick=()=>{saveUsed(new Set());status('New sheet: every label is free.')};
$('queue').onclick=e=>{const b=e.target.closest('button');if(!b)return;const i=+b.dataset.i;
 if(b.dataset.m){queue[i].copies=Math.max(1,Math.min(99,queue[i].copies+(+b.dataset.m)));if(i===editing)cur.copies=queue[i].copies;renderSheet();return}
 if(b.classList.contains('del')){queue.splice(i,1);if(editing===i){editing=-1}else if(editing>i)editing--;renderSheet();return}
 editing=i;addedSig=null;cur=clone(queue[i]);syncForm();renderSheet();status('Editing this label. Change it, then tap Update label.');window.scrollTo({top:0,behavior:'smooth'})};
$('clearQ').onclick=async()=>{if(!queue.length){status('No added labels to remove.');return}if(await ask('Remove all added labels?',['Remove all','Cancel'])==='Remove all'){queue=[];editing=-1;renderSheet();status('All added labels removed.')}};
/* Fill sheet: add enough copies of the label you're working on to use up every free label left on the sheet */
$('fillSheet').onclick=()=>{
 if(!hasContent(cur)){status(noText());return}
 const f=fmtOf(set.fmt),G=geo(f),per=G.cols*G.rows,freeN=per-usedSet().size;
 const already=queue.reduce((a,q,i)=>a+(i===editing?0:q.copies),0),remain=Math.max(0,freeN-already);
 if(remain<=0){status('This sheet is already full from the labels already added. Try Remove all labels or New sheet first.');return}
 cur.copies=remain;$('copies').value=remain;
 addCurrent();
 status('This label will fill the rest of the sheet: '+remain+' cop'+(remain===1?'y':'ies')+'.');
};
function addCurrent(){
 if(!hasContent(cur)){status(noText());return false}
 if(editing>=0){queue[editing]=clone(cur);editing=-1;status('Label updated.')}else{queue.push(clone(cur));status('Added. Type the next address, or tap Print.')}
 cur.text='';cur.cap='';$('cap').value='';$('addr').value='';cur.tScale=1;cur.copies=1;$('copies').value=1;layClear();layUI();addedSig=sigOf(cur);renderSheet();return true}
$('add').onclick=addCurrent;
$('lastQ').onclick=()=>{if(!queue.length){status('No added labels to remove.');return}queue.pop();if(editing>=queue.length)editing=-1;renderSheet();status('Last label removed.')};
/* Print: with just one label so far, offer to add another first so the next one goes on the next label */
async function printFlow(){
 const curHas=hasContent(cur)&&isNewLabel(),labels=queue.length+(curHas&&editing<0?1:0);
 if(labels===1&&editing<0){
  const a=await ask('Print this label now, or add another label first? Added labels print one after another, in the next free positions on the sheet.',['Print now','Add another label','Cancel']);
  if(a==='Cancel')return;
  if(a==='Add another label'){if(curHas&&!addCurrent())return;document.querySelector('.tabs [data-t=addr]').click();render();const box=$('addr');box.focus();box.scrollIntoView({block:'center',behavior:'smooth'});status('Label added. Type the next one, then tap Print.');return}
  return makePdf(false);
 }
 if(queue.length&&curHas)addCurrent();
 return makePdf(false);
}

/* ---------- PDF ---------- */
/* plan: which label goes in which slot on which page (used by Preview and Print) */
function plan(test){
 const f=fmtOf(set.fmt),G=geo(f),per=G.cols*G.rows;
 const items=test?[]:(queue.length?queue:[cur]).flatMap(it=>Array(Math.max(1,it.copies|0)).fill(it));
 const all=Array.from({length:per},(_,k)=>k);
 let baseUsed=f.page?[]:(set.used[f.id]||[]).filter(k=>k<per),free=all.filter(k=>!baseUsed.includes(k)),fresh=false;
 if(!free.length){free=all;baseUsed=[];fresh=true}
 const pages=[[]];let slots=free,k=0;
 for(const it of items){if(k>=slots.length){pages.push([]);slots=all;k=0}pages[pages.length-1].push({slot:slots[k],it});k++}
 return{f,G,per,items,pages,baseUsed,fresh,pos:s=>({x:G.s+(s%G.cols)*G.hp+set.nx,y:G.t+Math.floor(s/G.cols)*G.vp+set.ny})};
}
function preview(){
 const P=plan(false),{G}=P;
 if(!P.items.some(hasContent)){status(noText());return}
 const pg=$('pages');pg.innerHTML='';
 const cssW=Math.min(document.documentElement.dataset.device==='desktop'?560:680,window.innerWidth-28),k=cssW/G.pw,dpr=window.devicePixelRatio||1;
 P.pages.forEach((page,n)=>{
  const fig=document.createElement('figure'),cv=document.createElement('canvas'),cap=document.createElement('figcaption');
  cv.style.width=cssW+'px';cv.style.height=G.ph*k+'px';cv.width=Math.round(cssW*dpr);cv.height=Math.round(G.ph*k*dpr);
  const c=cv.getContext('2d');c.setTransform(dpr,0,0,dpr,0,0);c.fillStyle='#fff';c.fillRect(0,0,cssW,G.ph*k);
  if(P.per>1){c.strokeStyle='#c9ced8';c.lineWidth=1;c.setLineDash([4,3]);for(let s=0;s<P.per;s++){const p=P.pos(s);c.strokeRect(p.x*k,p.y*k,G.w*k,G.h*k)}c.setLineDash([])}
  for(const {slot,it} of page){const p=P.pos(slot);if(set.outline){c.strokeStyle='#999';c.strokeRect(p.x*k,p.y*k,G.w*k,G.h*k)}drawOps(c,layout(it,G.w,G.h).ops,k,p.x,p.y)}
  cap.textContent='Page '+(n+1)+' of '+P.pages.length+' · '+page.length+' label'+(page.length===1?'':'s');
  fig.append(cv,cap);pg.append(fig);
 });
 $('pvT').textContent='Preview · '+P.items.length+' label'+(P.items.length===1?'':'s');
 $('pvw').hidden=false;$('pvw').scrollTop=0;
}
$('prev').onclick=preview;
$('pvX').onclick=()=>{$('pvw').hidden=true};
$('pvP').onclick=()=>{$('pvw').hidden=true;printFlow()};

/* turns and/or mirrors a picture's pixels for the PDF (the preview does this live on the canvas) */
const rotMem={};
function rotSrc(src,r,fx){const key=r+'|'+(fx?1:0)+'|'+src;
 const ks=Object.keys(rotMem);if(ks.length>12&&!rotMem[key])delete rotMem[ks[0]];
 return rotMem[key]||(rotMem[key]=new Promise((ok,no)=>{const i=new Image();i.onerror=no;i.onload=()=>{const c=document.createElement('canvas');const q=r%180===90;c.width=q?i.naturalHeight:i.naturalWidth;c.height=q?i.naturalWidth:i.naturalHeight;const x=c.getContext('2d');x.translate(c.width/2,c.height/2);x.rotate(r*Math.PI/180);if(fx)x.scale(-1,1);x.drawImage(i,-i.naturalWidth/2,-i.naturalHeight/2);ok(c.toDataURL('image/png'))};i.src=src}))}
/* draws one op (text, picture, box, line, triangle) into the PDF */
const hexRgb=h=>{const n=parseInt(String(h||'#111111').slice(1),16);return[n>>16&255,n>>8&255,n&255]};
async function pdfOp(doc,op,p){
 if(op.k==='i'){const s=(op.r||op.fx)?await rotSrc(op.src,op.r||0,op.fx):op.src;doc.addImage(s,/^data:image\/png/.test(s)?'PNG':'JPEG',p.x+op.x,p.y+op.y,op.w,op.h);return}
 if(op.k==='r'){const c=hexRgb(op.c);if(op.dash)doc.setLineDashPattern([2,1.5],0);
  if(op.fill){doc.setFillColor(...c);doc.rect(p.x+op.x,p.y+op.y,op.w,op.h,'F')}else{doc.setDrawColor(...c);doc.setLineWidth(op.lw||0.4);doc.rect(p.x+op.x,p.y+op.y,op.w,op.h,'S')}
  doc.setLineDashPattern([],0);return}
 if(op.k==='tri'){doc.setFillColor(...hexRgb(op.c));const q=op.pts;doc.triangle(p.x+q[0][0],p.y+q[0][1],p.x+q[1][0],p.y+q[1][1],p.x+q[2][0],p.y+q[2][1],'F');return}
 if(op.k==='l'){if(op.dash)doc.setLineDashPattern([2,1.5],0);doc.setDrawColor(...hexRgb(op.c));doc.setLineWidth(op.lw||0.3);doc.line(p.x+op.x1,p.y+op.y1,p.x+op.x2,p.y+op.y2);doc.setLineDashPattern([],0);return}
 doc.setFont(op.f,op.st);doc.setFontSize(op.z);doc.setTextColor(...hexRgb(op.c||'#000000'));
 if(op.r){ // turned text: line it up from its left end ourselves, so every viewer agrees
  const w=doc.getTextWidth(op.s),sh=op.a==='center'?w/2:op.a==='right'?w:0,rad=op.r*Math.PI/180;
  doc.text(op.s,p.x+op.x-sh*Math.cos(rad),p.y+op.y-sh*Math.sin(rad),{angle:(360-op.r)%360})}
 else doc.text(op.s,p.x+op.x,p.y+op.y,{align:op.a});
}
async function makePdf(test){
 const P=plan(test),{f,G,per}=P,o=G.pw>G.ph?'l':'p';
 if(!test&&!P.items.some(hasContent)){status(noText());return}
 status('Making the PDF…');
 const doc=new window.jspdf.jsPDF({unit:'mm',format:[G.pw,G.ph],orientation:o});
 if(test){doc.setDrawColor(120);doc.setLineWidth(0.2);for(let s=0;s<per;s++){const p=P.pos(s);doc.rect(p.x,p.y,G.w,G.h)}}
 for(const [n,page] of P.pages.entries()){
  if(n>0)doc.addPage([G.pw,G.ph],o);
  for(const {slot,it} of page){
   const p=P.pos(slot);
   if(set.outline){doc.setDrawColor(170);doc.setLineWidth(0.1);doc.rect(p.x,p.y,G.w,G.h)}
   for(const op of layout(it,G.w,G.h).ops){
    await pdfOp(doc,op,p)}
  }
 }
 const name=test?'Label test page.pdf':'Address labels.pdf',blob=doc.output('blob');
 const done=()=>{if(!test&&!f.page){const last=P.pages[P.pages.length-1].map(x=>x.slot);set.used[f.id]=[...new Set((P.pages.length===1?P.baseUsed:[]).concat(last))].sort((a,b)=>a-b);saveSet();renderSheet()}};
 const file=new File([blob],name,{type:'application/pdf'});
 if(document.documentElement.dataset.device==='desktop'){
  // computer: open the normal print window (choose printer, A4, scale 100%) instead of the Share panel
  const url=URL.createObjectURL(blob),fr=document.createElement('iframe');
  fr.style.cssText='position:fixed;right:0;bottom:0;width:0;height:0;border:0';
  let fell=false;const fallback=()=>{if(fell)return;fell=true;const a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();status('PDF saved. Open it and print.')};
  fr.onload=()=>{try{fr.contentWindow.focus();fr.contentWindow.print();done();status(test?'Print window opened. Use plain paper for the test page.':'Print window opened.')}catch(e){fallback()}};
  fr.src=url;document.body.append(fr);
  setTimeout(()=>{fr.remove();URL.revokeObjectURL(url)},300000);
 }else if(navigator.canShare&&navigator.canShare({files:[file]})){
  try{await navigator.share({files:[file],title:name});done();status(test?'Test page sent. Print it on plain paper.':'Sent to print.')}
  catch(e){status(e&&e.name==='AbortError'?'Cancelled.':'Could not open the share sheet ('+(e&&e.message||'error')+').')}
 }else{
  const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),60000);done();status('PDF saved. Open it and print.');
 }
}
/* Escape closes whatever is open, topmost first (Cancel, if the box offers it) */
document.addEventListener('keydown',e=>{
  if(e.key!=='Escape')return;
  if(!$('dlg').hidden){const bs=[...$('dlgBtns').querySelectorAll('button')];
    (bs.find(b=>/^cancel$/i.test(b.textContent.trim()))||bs[bs.length-1]||{click(){}}).click();e.preventDefault();return}
  for(const [panel,shut] of [['pw','pwX'],['imp','impX'],['adm','admX'],['lib','libX'],['pvw','pvX'],['err','errX']])
    if(!$(panel).hidden){$(shut).click();e.preventDefault();return}
});
document.addEventListener('visibilitychange',()=>{if(document.hidden)saveSheet()});
window.addEventListener('pagehide',saveSheet);
$('pdf').onclick=printFlow;
$('test').onclick=()=>makePdf(true);

{const n=loadSheet();syncForm();renderBook();renderSheet();whereNote();
 if(n)status('Your sheet from last time is still here: '+n+' label'+(n===1?'':'s')+'. Tap Remove all labels to start again.');}
/* -- the rest is in the part below -- */

/* ---------- optional free account, only for syncing between devices ---------- */
let gMode='signup';
function showGate(mode,msg){
  gMode=mode;const up=mode==='signup';
  $('gTitle').textContent=up?'Sync between your devices':'Sign in to Label Printer';
  $('gIntro').textContent=up?'Make a free account and your address book stays the same on all your devices. You do not need one to print. You need a signal for this, once.':'Sign in with the email and password you chose. You need a signal for this, once.';
  $('gPass2Wrap').hidden=!up;$('gAgreeWrap').hidden=!up;$('gAgree').checked=false;
  $('gPass').autocomplete=up?'new-password':'current-password';
  $('gGo').textContent=up?'Create account':'Sign in';
  $('gSwap').textContent=up?'I already have an account':'I need to create an account';
  $('gErr').textContent=msg||'';$('gGo').disabled=false;
  $('gate').hidden=false;
}
$('gSwap').onclick=()=>showGate(gMode==='signup'?'signin':'signup');
$('gForm').onsubmit=async e=>{
  e.preventDefault();const up=gMode==='signup',email=$('gEmail').value.trim(),pass=$('gPass').value,err=$('gErr');
  if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)){err.textContent='Please check the email address.';return}
  if(up&&pass.length<8){err.textContent='Please use at least 8 characters for the password.';return}
  if(up&&pass!==$('gPass2').value){err.textContent='The two passwords are different.';return}
  if(up&&!$('gAgree').checked){err.textContent='Please tick the box to show you understand that a forgotten password can\'t be reset.';return}
  if(!pass){err.textContent='Please type your password.';return}
  err.textContent='';$('gGo').disabled=true;$('gGo').textContent='Please wait…';
  try{
    if(up)await Sync.register(email,pass);else await Sync.login(email,pass);
    $('gate').hidden=true;$('gPass').value=$('gPass2').value='';whereNote();status(up?'Account made. Welcome!':'Signed in. Your address book is syncing.');
  }catch(x){err.textContent=x.status?x.message:'Cannot reach the sync service. Check your signal and try again.';$('gGo').disabled=false;$('gGo').textContent=up?'Create account':'Sign in'}
};
$('gClose').onclick=()=>{$('gate').hidden=true};

/* ---------- account panel ---------- */
const acctBtn=$('acctBtn');
Sync.onStatus(t=>{$('aSync').textContent=t||'';acctBtn.classList.toggle('on',/^Synced/.test(t||''));acctBtn.textContent=/Syncing/.test(t||'')?'Syncing…':Sync.signedIn()?'Account':'Sync'});
acctBtn.onclick=()=>{if(!Sync.signedIn()){eraseDemo(true);showGate('signup');return}$('aEmail').textContent=Sync.email();const l=Sync.lastSync();if(!$('aSync').textContent&&l)$('aSync').textContent='Last synced '+new Date(l).toLocaleString('en-GB');$('acct').hidden=false};
$('aClose').onclick=()=>{$('acct').hidden=true};
$('aNow').onclick=()=>Sync.now();
$('aOut').onclick=async()=>{$('acct').hidden=true;if(await ask('Sign out? Your addresses stay safe online and come back when you sign in again. This device\'s copy is removed.',['Sign out','Cancel'])!=='Sign out')return;
  await Sync.now();await Sync.signOut();status('Signed out.')};
$('aDel').onclick=()=>{$('acct').hidden=true;$('pwMsg').textContent='This deletes your account and every address saved online, for good. Type your password to confirm.';$('pwIn').value='';$('pw').hidden=false;$('pwIn').focus()};
$('pwX').onclick=()=>{$('pw').hidden=true};
$('pwForm').onsubmit=async e=>{e.preventDefault();$('pwGo').disabled=true;
  try{await Sync.deleteAccount($('pwIn').value);$('pw').hidden=true;status('Account deleted.')}
  catch(x){$('pwMsg').textContent=x.status?x.message:'Cannot reach the sync service. Try again with a signal.'}finally{$('pwGo').disabled=false}};

/* ---------- export / import (a backup file, one address per paragraph) ---------- */
$('expBtn').onclick=async()=>{
  const real=book.filter(b=>!isDemo(b));
  if(!real.length){status('Your address book is empty (sample addresses are not exported).');return}
  const txt=real.map(b=>lines(b.t).join('\r\n')).join('\r\n\r\n')+'\r\n',name='Address book.txt',file=new File([txt],name,{type:'text/plain'});
  if(navigator.canShare&&navigator.canShare({files:[file]})){try{await navigator.share({files:[file],title:name});status('Address book exported.')}catch(e){if(e.name!=='AbortError')status('Could not export ('+e.message+').')}}
  else{const u=URL.createObjectURL(file),a=document.createElement('a');a.href=u;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),60000);status('Address book saved as a file.')}
};
$('impBtn').onclick=()=>{$('impText').value='';$('imp').hidden=false};
$('impX').onclick=()=>{$('imp').hidden=true};
$('impFile').onchange=e=>{const f=e.target.files&&e.target.files[0];if(!f)return;f.text().then(t=>{$('impText').value=t});e.target.value=''};
$('impGo').onclick=()=>{
  const parts=$('impText').value.replace(/\r/g,'').split(/\n\s*\n/).map(p=>lines(p).join('\n')).filter(Boolean);
  const have=new Set(book.map(b=>norm(b.t)));let n=0;
  for(const t of parts){const k=norm(t);if(have.has(k))continue;have.add(k);book.push({uid:newUid(),t});n++}
  sortBook();saveBook();renderBook();$('imp').hidden=true;
  status(n?'Imported '+n+' address'+(n===1?'':'es')+'.':'Nothing new to import.');
};


/* ---------- add several contacts, one after another ---------- */
const ADM=['admName','admL1','admL2','admTown','admCounty','admPc','admCountry'];
let admAdded=[];
function admInfo(t){$('admInfo').textContent=t}
function admList(){$('admDone').innerHTML=admAdded.slice(-8).map(x=>'<li>'+esc(x.name)+'</li>').join('');$('admUndo').disabled=!admAdded.length}
function admClear(){ADM.forEach(id=>$(id).value='');$('admName').focus()}
$('admBtn').onclick=()=>{admAdded=[];admClear();admInfo('');admList();$('adm').hidden=false;document.body.style.overflow='hidden';setTimeout(()=>$('admName').focus(),50)};
$('admX').onclick=()=>{$('adm').hidden=true;document.body.style.overflow='';if(admAdded.length)status('Added '+admAdded.length+' contact'+(admAdded.length===1?'':'s')+' to your address book.')};
$('admPc').addEventListener('blur',()=>{$('admPc').value=$('admPc').value.trim().toUpperCase().replace(/^([A-Z]{1,2}\d[A-Z\d]?)\s*(\d[A-Z]{2})$/,'$1 $2')});
$('admForm').addEventListener('keydown',e=>{
  if(e.key!=='Enter'||!e.target.matches('input'))return;
  const i=ADM.indexOf(e.target.id);if(i<0)return;
  e.preventDefault();
  if(i<ADM.length-1)$(ADM[i+1]).focus();else $('admForm').requestSubmit();
});
$('admForm').onsubmit=async e=>{
  e.preventDefault();
  $('admPc').value=$('admPc').value.trim().toUpperCase().replace(/^([A-Z]{1,2}\d[A-Z\d]?)\s*(\d[A-Z]{2})$/,'$1 $2');
  const v=ADM.map(id=>$(id).value.trim());
  if(!v[0]){admInfo('Type a name first.');$('admName').focus();return}
  if(!v[1]){admInfo('Type the first line of the address.');$('admL1').focus();return}
  const t=lines(v.join('\n')).join('\n'),name=lines(t)[0];
  if(book.some(b=>norm(b.t)===norm(t))){admInfo(name+' is already in your address book, so nothing was added.');return}
  const pc=pcOf(t),j=book.findIndex(b=>norm(lines(b.t)[0])===norm(name)&&pc&&pcOf(b.t)===pc);
  if(j>=0){const a=await ask(name+' at this postcode is already saved with a different address. What would you like to do?',['Replace it','Keep both','Cancel']);if(a==='Cancel')return;if(a==='Replace it')book.splice(j,1)}
  const uid=newUid();book.push({uid,t});sortBook();saveBook();renderBook();
  admAdded.push({uid,name});admList();admClear();
  admInfo('Saved '+name+'. '+admAdded.length+' added so far. Next contact:');
};
$('admUndo').onclick=()=>{const x=admAdded.pop();if(!x)return;const i=book.findIndex(b=>b.uid===x.uid);if(i>=0){book.splice(i,1);saveBook();renderBook()}admList();admInfo('Removed '+x.name+'.')};

/* ---------- try it with sample addresses first ---------- */
function isDemo(b){return !!(b&&typeof b.uid==='string'&&b.uid.indexOf('demo-')===0)}
function demoPaint(){
  const box=$('demo');if(!box)return;
  const has=book.some(isDemo),offer=!has&&!book.length&&!Sync.signedIn()&&!lsGet('ap-demo-no');
  box.hidden=!(has||offer);if(box.hidden)return;
  box.innerHTML=has
   ?'<b>You are looking at sample addresses</b><p>The ones marked “Sample” are made up. Have a go: tap one, look at the preview, add it to the Sheet and print a test page. When you have seen enough, erase them and add your own. Anything you add yourself is kept.</p><div class="row"><button class="btn" id="demoErase" type="button">Erase the sample addresses</button></div>'
   :'<b>New here? Try it with sample addresses first</b><p>Load five made-up addresses and see how the labels are laid out, using the preview and a test print, before you put any of your own details in. It is the quickest way to find out if Label Printer suits you before you add it to your Home Screen. One tap erases the samples again, and nothing is sent anywhere.</p><div class="row"><button class="btn" id="demoTry" type="button">Try with sample addresses</button><button class="btn" id="demoNo" type="button">No thanks</button></div>';
}
function eraseDemo(quiet){
  if(!book.some(isDemo))return;
  book=book.filter(b=>!isDemo(b));queue=[];lsSet('ap-book',book);
  if(!quiet){cur=blank();$('addr').value='';render()}
  renderBook();if(!quiet)status('Sample addresses erased. Your address book is ready for your own.');
}
document.addEventListener('click',e=>{
  const b=e.target.closest&&e.target.closest('#demoTry,#demoNo,#demoErase');if(!b)return;
  if(b.id==='demoNo'){lsSet('ap-demo-no',1);demoPaint();return}
  if(b.id==='demoErase'){eraseDemo(false);return}
  const S=['Mrs Joan Sample\n12 Example Road\nBrightwell\nAB1 2CD','Mr and Mrs Test\n3 Demo Close\nOakfield\nCD3 4EF','The Example Family\nFlat 4, Sample House\n27 Practice Lane\nGH5 6IJ','Ms Ann Demo\n8 Pretend Gardens\nRiverton\nKL7 8MN','Demo Garden Centre\nUnit 2, Trial Park\nMeadowby\nOP9 1QR'];
  S.forEach((t,i)=>book.push({uid:'demo-'+i,t}));sortBook();lsSet('ap-book',book);renderBook();
  status('Sample addresses loaded. Tap one to see its label.');
});

/* ---------- picture library: free pictures, online or saved on the device ---------- */
const LIB=(location.hostname==='localhost'&&new URLSearchParams(location.search).get('lib'))||new URL('library/',location.href).href;
const LC='label-lib-v1';let LI=null,libPick=null,libCat=null;
async function libIndex(){
  if(LI)return LI;
  try{const r=await fetch(LIB+'index.json',{cache:'no-cache'});if(!r.ok)throw new Error('HTTP '+r.status);
    try{(await caches.open(LC)).put(LIB+'index.json',r.clone())}catch(e){}LI=await r.json()}
  catch(e){const h=await (await caches.open(LC)).match(LIB+'index.json');if(!h)throw e;LI=await h.json()}
  return LI;}
async function libBlob(path){
  try{const h=await (await caches.open(LC)).match(LIB+path);if(h)return await h.blob()}catch(e){}
  const r=await fetch(LIB+path);if(!r.ok)throw new Error('HTTP '+r.status);return await r.blob();}
function saveBlob(blob,name){const u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),30000)}
function libInfo(m){$('libInfo').textContent=m}
function libSaved(){const s=lsGet('ap-liboff')||[];return s.length?'Saved on this device: '+s.map(id=>{for(const c of LI.collections)for(const p of c.packs)if(c.id+'/'+p.id===id)return p.title;return id}).join(', ')+'.':'Nothing saved on this device yet.'}
/* collections currently shown: every one, or just the chosen category */
function libCols(){return libCat?LI.collections.filter(c=>c.id===libCat):LI.collections}
/* every [collectionId, pack] pair currently shown, for saving/zipping */
function libPacksShown(){const out=[];for(const c of libCols())for(const p of c.packs)out.push([c.id,p]);return out}
function libFilterUI(){
  const f=$('libFilter');
  f.innerHTML='<button type="button" class="pill" data-cat="">All ('+LI.collections.reduce((n,c)=>n+c.packs.reduce((m,p)=>m+p.count,0),0)+')</button>'+
    LI.collections.map(c=>'<button type="button" class="pill" data-cat="'+c.id+'">'+esc(c.title)+' ('+c.packs.reduce((m,p)=>m+p.count,0)+')</button>').join('');
  for(const b of f.children)b.setAttribute('aria-pressed',(b.dataset.cat||null)===libCat?'true':'false');
  f.onclick=e=>{const b=e.target.closest('button');if(!b)return;libCat=b.dataset.cat||null;for(const x of f.children)x.setAttribute('aria-pressed',(x.dataset.cat||null)===libCat?'true':'false');libGrid()};
}
function libGrid(){
  const g=$('libGrid');g.innerHTML='';libPick=null;$('libUse').disabled=$('libDl').disabled=true;$('libSel').textContent='Tap a picture to choose it.';
  $('libZipC').textContent='Download '+(libCat?'this category':'everything')+' (ZIP)';
  $('libOffC').textContent='Save '+(libCat?'this category':'all pictures')+' on this device';
  for(const c of libCols())for(const p of c.packs){
    const h=document.createElement('h3');h.textContent=libCat?p.title:(c.title+' — '+p.title);g.appendChild(h);
    for(const im of p.images){const b=document.createElement('button');b.type='button';b.setAttribute('aria-pressed','false');b.setAttribute('aria-label',im.id);
      const t=new Image();t.loading='lazy';t.alt='';t.src=LIB+im.thumb;t.onerror=async()=>{t.onerror=null;try{t.src=URL.createObjectURL(await libBlob(im.thumb))}catch(e){}};b.appendChild(t);
      b.onclick=()=>{for(const x of g.children)if(x.tagName==='BUTTON')x.setAttribute('aria-pressed','false');b.setAttribute('aria-pressed','true');libPick=im;$('libUse').disabled=$('libDl').disabled=false;$('libSel').textContent='Chosen: '+im.id};g.appendChild(b)}}}
async function libOpen(){
  $('lib').hidden=false;libInfo('Loading the library…');
  try{await libIndex();libCat=null;libFilterUI();libGrid();libInfo(libSaved());}
  catch(e){libInfo('The library needs internet the first time you open it. Nothing is saved on this device yet.')}}
$('libBtn').onclick=libOpen;$('libX').onclick=()=>{$('lib').hidden=true};
$('libUse').onclick=async()=>{if(!libPick)return;
  try{const bl=await libBlob(libPick.file),u=URL.createObjectURL(bl),i=new Image();
    await new Promise((ok,no)=>{i.onload=ok;i.onerror=no;i.src=u});
    const sc=Math.min(1,1000/Math.max(i.naturalWidth,i.naturalHeight)),w=Math.round(i.naturalWidth*sc),h=Math.round(i.naturalHeight*sc),c=document.createElement('canvas');c.width=w;c.height=h;c.getContext('2d').drawImage(i,0,0,w,h);URL.revokeObjectURL(u);
    cur.pic=c.toDataURL('image/png');cur.pw=w;cur.ph=h;cur.picOn=true;cur.pScale=1;$('picOn').checked=true;$('lib').hidden=true;render();status('Picture added from the library.')}
  catch(e){libInfo('That picture could not be loaded. Check your internet, or save the pack on this device first.')}};
$('libDl').onclick=async()=>{if(!libPick)return;try{saveBlob(await libBlob(libPick.file),libPick.id+'.webp');libInfo('Downloading '+libPick.id+'.webp')}catch(e){libInfo('Could not download. Check your internet.')}};
async function libZip(path,name){libInfo('Downloading '+name+'… ZIP files need internet.');try{const r=await fetch(LIB+path);if(!r.ok)throw 0;saveBlob(await r.blob(),name);return true}catch(e){libInfo('Could not download the ZIP. Check your internet.');return false}}
$('libZipC').onclick=async()=>{
  const cols=libCols();
  for(const c of cols){if(!(await libZip(c.zip,c.zip.split('/').pop())))return}
  libInfo((cols.length>1?'Downloaded '+cols.length+' ZIP files. ':'Downloaded. ')+'Open them from your Downloads.');};
async function libSave(items){
  const files=[];for(const [cid,p] of items)for(const im of p.images)files.push(im.file,im.thumb);
  let done=0,bad=0;const c=await caches.open(LC);try{navigator.storage&&navigator.storage.persist&&navigator.storage.persist()}catch(e){}
  const q=files.slice();
  await Promise.all(Array.from({length:6},async()=>{for(let f;(f=q.shift());){try{if(!(await c.match(LIB+f))){const r=await fetch(LIB+f);if(!r.ok)throw 0;await c.put(LIB+f,r)}}catch(e){bad++}libInfo('Saving… '+(++done)+' of '+files.length)}}));
  if(bad){libInfo('Some pictures could not be saved ('+bad+'). Check your internet and try again.');return}
  const s=new Set(lsGet('ap-liboff')||[]);for(const [cid,p] of items)s.add(cid+'/'+p.id);lsSet('ap-liboff',[...s]);
  libInfo('Saved '+items.length+' pack'+(items.length>1?'s':'')+' ('+files.length/2+' pictures). They now work with no internet. '+libSaved());}
$('libOffC').onclick=()=>libSave(libPacksShown()).catch(()=>libInfo('Could not save. The device may be out of space.'));
$('libOffX').onclick=async()=>{await caches.delete(LC);lsSet('ap-liboff',[]);try{const r=await fetch(LIB+'index.json');if(r.ok)(await caches.open(LC)).put(LIB+'index.json',r)}catch(e){}libInfo('Saved pictures removed. '+libSaved())};

/* ---------- works offline: the service worker keeps a copy of the app ---------- */
if('serviceWorker' in navigator&&location.protocol!=='file:'){
  const had=!!navigator.serviceWorker.controller;let reloaded=false;
  navigator.serviceWorker.register('sw.js',{updateViaCache:'none'}).catch(()=>{});
  // a new version was installed: reload once, unless something is being typed or added
  navigator.serviceWorker.addEventListener('controllerchange',()=>{if(!had||reloaded)return;reloaded=true;
    if(!lines(cur.text).length&&!queue.length)location.reload();else status('A new version is ready. It will load next time you open the app.');});
}
}
