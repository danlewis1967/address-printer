// Address Printer sync service. Same method as GazSafe: email + password accounts, one invite key
// per person, each device keeps a token, and records carry a number (seq) so devices fetch only
// what changed. Address data lives in DB (its own database). Invite keys are read from KEYS
// (the gazsafe-beta database), so they are made on the same Invite Keys page. No secrets in this file.
const APP='address-printer', TYPES=['addr','settings'];
const now=()=>new Date().toISOString();
const daysAgo=n=>new Date(Date.now()-n*864e5).toISOString();
const hex=b=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('');
const sha=async t=>hex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(t)));
const rand=()=>hex(crypto.getRandomValues(new Uint8Array(24)));
const cut=(v,n)=>String(v==null?'':v).slice(0,n);
class Stop extends Error{constructor(status,msg){super(msg);this.status=status;}}

export default{async fetch(req,env,ctx){
  const origin=req.headers.get('Origin')||'';
  const ok=(env.ALLOW_ORIGIN||'').split(',').map(s=>s.trim()).includes(origin);
  const head={'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Vary':'Origin'};
  if(ok)Object.assign(head,{'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Headers':'Content-Type, Authorization','Access-Control-Allow-Methods':'GET, POST, OPTIONS','Access-Control-Max-Age':'86400'});
  if(req.method==='OPTIONS')return new Response(null,{status:204,headers:head});
  const send=(o,status=200)=>new Response(JSON.stringify(o),{status,headers:head});
  const path=new URL(req.url).pathname;
  try{
    if(path==='/health')return send({ok:true,service:'address-printer-sync'});
    if(req.method!=='POST')throw new Stop(404,'Not found');
    const text=await req.text();if(text.length>2_000_000)throw new Stop(413,'Too much in one go');
    let body;try{body=JSON.parse(text||'{}');}catch(e){throw new Stop(400,'Bad request');}
    const route=ROUTES[path];if(!route)throw new Stop(404,'Not found');
    return send(await route({req,env,body}));
  }catch(e){
    if(e instanceof Stop)return send({error:e.message},e.status);
    console.log(e.stack||e.message);
    ctx.waitUntil(addLog(env,null,'server-error',e.message,path).catch(()=>{}));
    return send({error:'The sync service had a problem. It will try again.'},500);
  }
}};

const q=(env,sql,...a)=>env.DB.prepare(sql).bind(...a);
const k=(env,sql,...a)=>env.KEYS.prepare(sql).bind(...a);
const addLog=(env,account,kind,message,detail,version,platform)=>q(env,'INSERT INTO logs(at,account,kind,message,detail,version,platform) VALUES(?,?,?,?,?,?,?)',now(),account,cut(kind,30),cut(message,600),cut(detail,6000),cut(version,20),cut(platform,200)).run();
async function limit(env,key,max,mins){
  const t=Date.now(),r=await q(env,'INSERT INTO tries(k,n,since) VALUES(?1,1,?2) ON CONFLICT(k) DO UPDATE SET n=CASE WHEN ?2-since>?3 THEN 1 ELSE n+1 END, since=CASE WHEN ?2-since>?3 THEN ?2 ELSE since END RETURNING n',key,t,mins*60000).first();
  if(r.n>max)throw new Stop(429,'Too many tries. Please wait a while and try again.');
}
const ip=req=>req.headers.get('CF-Connecting-IP')||'?';
const cleanEmail=e=>cut(e,200).trim().toLowerCase();
const cleanKey=c=>cut(c,60).trim().toUpperCase().replace(/\s+/g,'');
const goodPass=p=>/^[0-9a-f]{64}$/.test(p||'');

async function auth(req,env){
  const m=/^Bearer ([0-9a-f]{48})$/.exec(req.headers.get('Authorization')||'');
  const d=m&&await q(env,'SELECT d.token_hash,d.account,a.salt,a.pass_hash,a.email,a.invite FROM devices d JOIN accounts a ON a.id=d.account WHERE d.token_hash=?',await sha(m[1])).first();
  if(!d)throw new Stop(401,'Please sign in again');
  return d;
}
async function addDevice(env,account,b){
  const token=rand();
  await q(env,'INSERT INTO devices(token_hash,account,label,created,last_seen,version) VALUES(?,?,?,?,?,?)',await sha(token),account,cut(b.label,80),now(),now(),cut(b.version,20)).run();
  return{token};
}

/* ---------- invite keys (kept in the gazsafe-beta database) ---------- */
async function keyState(env,code){
  const r=await k(env,'SELECT claimed,revoked FROM keys WHERE code=? AND app=?',code,APP).first();
  return !r?'unknown':r.revoked?'off':r.claimed?'used':'new';
}
const KEY_SAYS={unknown:'That invite key is not right.',off:'That invite key has been switched off.',used:'That invite key has already been used. Each key is for one person.'};
// one statement, so two people can never take the same key
async function claimKey(env,code){
  const got=await k(env,'UPDATE keys SET claimed=?,last_seen=? WHERE code=? AND app=? AND claimed IS NULL AND revoked=0 RETURNING code',now(),now(),code,APP).first();
  if(!got){const s=await keyState(env,code);throw new Stop(403,KEY_SAYS[s]||KEY_SAYS.unknown);}
}
const keyOn=async(env,code)=>!!await k(env,'SELECT 1 FROM keys WHERE code=? AND app=? AND revoked=0',code,APP).first();

const ROUTES={
  async '/register'({req,env,body}){
    await limit(env,'reg:'+ip(req),10,60);
    const email=cleanEmail(body.email),code=cleanKey(body.invite);
    if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email))throw new Stop(400,'Please check the email address');
    if(!goodPass(body.pass))throw new Stop(400,'Please choose a password');
    if(!code)throw new Stop(400,'Please type your invite key');
    if(await q(env,'SELECT 1 FROM accounts WHERE email=?',email).first())throw new Stop(409,'That email already has an account. Choose "I already have an account".');
    await claimKey(env,code);
    const salt=rand();
    const a=await q(env,'INSERT INTO accounts(email,salt,pass_hash,created,invite) VALUES(?,?,?,?,?) RETURNING id',email,salt,await sha(salt+body.pass),now(),code).first();
    await addLog(env,a.id,'registered','New account','',body.version,body.label);
    return{...await addDevice(env,a.id,body),access:true};
  },
  async '/login'({req,env,body}){
    const email=cleanEmail(body.email);
    await limit(env,'in:'+email,10,15);await limit(env,'inip:'+ip(req),30,15);
    const a=await q(env,'SELECT id,salt,pass_hash,invite FROM accounts WHERE email=?',email).first();
    if(!a||!goodPass(body.pass)||await sha(a.salt+body.pass)!==a.pass_hash)throw new Stop(403,'The email or password is not right');
    if(!await keyOn(env,a.invite))throw new Stop(402,'Your invite key has been switched off.');
    return{...await addDevice(env,a.id,body),access:true};
  },
  async '/password'({req,env,body}){
    const d=await auth(req,env);
    if(!goodPass(body.old)||await sha(d.salt+body.old)!==d.pass_hash)throw new Stop(403,'The current password is not right');
    if(!goodPass(body.pass))throw new Stop(400,'Please choose a new password');
    await q(env,'UPDATE accounts SET pass_hash=? WHERE id=?',await sha(d.salt+body.pass),d.account).run();
    return{ok:true};
  },
  async '/signout'({req,env}){const d=await auth(req,env);await q(env,'DELETE FROM devices WHERE token_hash=?',d.token_hash).run();return{ok:true};},
  async '/delete-account'({req,env,body}){
    const d=await auth(req,env);
    if(!goodPass(body.pass)||await sha(d.salt+body.pass)!==d.pass_hash)throw new Stop(403,'The password is not right');
    await env.DB.batch(['records','history','devices','logs'].map(t=>q(env,'DELETE FROM '+t+' WHERE account=?',d.account)).concat(q(env,'DELETE FROM accounts WHERE id=?',d.account)));
    return{ok:true};
  },
  // push this device's changes, then pull other devices' changes
  async '/sync'({req,env,body}){
    const d=await auth(req,env);
    if(!await keyOn(env,d.invite))throw new Stop(402,'Your invite key has been switched off.');
    const out={saved:[],refused:[],records:[],since:Number(body.since)||0,more:false};
    for(const c of (Array.isArray(body.changes)?body.changes:[]).slice(0,50)){
      if(!TYPES.includes(c.type)||typeof c.uid!=='string'||!c.uid||c.uid.length>60)continue;
      const data=c.deleted?null:String(c.data||'');
      if(data&&data.length>100_000)throw new Stop(413,'One item is too large to sync');
      const old=await q(env,'SELECT seq,deleted,data FROM records WHERE account=? AND type=? AND uid=?',d.account,c.type,c.uid).first();
      if(old&&old.seq!==c.base){out.refused.push({type:c.type,uid:c.uid});continue;}
      if(old&&!old.deleted){ // keep earlier copies for 90 days: every deletion, otherwise one a day
        const last=c.deleted?null:await q(env,'SELECT saved FROM history WHERE account=? AND type=? AND uid=? ORDER BY id DESC LIMIT 1',d.account,c.type,c.uid).first();
        if(!last||last.saved.slice(0,10)!==now().slice(0,10)){
          await q(env,'INSERT INTO history(account,type,uid,data,saved) VALUES(?,?,?,?,?)',d.account,c.type,c.uid,old.data,now()).run();
          await q(env,'DELETE FROM history WHERE account=? AND saved<?',d.account,daysAgo(90)).run();
        }
      }
      const r=await q(env,'INSERT OR REPLACE INTO records(account,type,uid,deleted,data,device,at) VALUES(?,?,?,?,?,?,?) RETURNING seq',d.account,c.type,c.uid,c.deleted?1:0,data,d.token_hash,now()).first();
      out.saved.push({type:c.type,uid:c.uid,seq:r.seq});
    }
    const rows=(await q(env,'SELECT seq,type,uid,deleted,data FROM records WHERE account=? AND seq>? ORDER BY seq LIMIT 500',d.account,out.since).all()).results;
    for(const r of rows){out.since=r.seq;out.records.push(r);}
    out.more=rows.length===500;
    await q(env,'UPDATE devices SET last_seen=?,version=? WHERE token_hash=?',now(),cut(body.version,20),d.token_hash).run();
    return out;
  },
  // crash reports from the app (no addresses are sent)
  async '/log'({req,env,body}){
    await limit(env,'log:'+ip(req),30,60);
    let account=null;try{account=(await auth(req,env)).account;}catch(e){}
    await addLog(env,account,'app-error',body.message,body.detail,body.version,body.label);
    return{ok:true};
  }
};
