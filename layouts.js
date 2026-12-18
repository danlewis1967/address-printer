/* Layouts: ready-made label designs (gift tag, name label, warning, parcel sender ...).
   Each one draws a list of "ops" (text, picture, box, line, triangle) in the same way as an address label,
   so the preview and the PDF both use it. Sizes are in millimetres. */
/* Measuring helpers. The app hands over its own copies as soon as it loads (LAYSET below),
   so there is only one version of each in use; the ones here are a fallback. */
let PT=0.3528;
let lines=t=>String(t||'').split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
let LAY_M=null;
let mw=function(str,size,font,st){if(!LAY_M)LAY_M=new window.jspdf.jsPDF({unit:'mm'});LAY_M.setFont(font,st);LAY_M.setFontSize(size);return LAY_M.getTextWidth(str)};
let wrap=function(t,lim,size,font,st){const out=[];let l='';
 for(let w of String(t).split(/\s+/)){
  while(mw(w,size,font,st)>lim&&w.length>1){
   let c=1;while(c<w.length&&mw(w.slice(0,c+1),size,font,st)<=lim)c++;
   if(l){out.push(l);l=''}out.push(w.slice(0,c));w=w.slice(c)}
  const n=l?l+' '+w:w;if(l&&mw(n,size,font,st)>lim){out.push(l);l=w}else l=n}
 if(l)out.push(l);return out};
function LAYSET(h){PT=h.PT;lines=h.lines;mw=h.mw;wrap=h.wrap}
const LAY_COLS=[['red','Red','#c8201a'],['blue','Blue','#1d4fa8'],['green','Green','#1e7a3c'],['orange','Orange','#d9680f'],['purple','Purple','#6b2fa0'],['black','Black','#111111']];
const layCol=k=>(LAY_COLS.find(c=>c[0]===k)||LAY_COLS[0])[2];
const LAY_PHRASES=['FRAGILE','THIS WAY UP','HANDLE WITH CARE','KEEP DRY','DO NOT BEND','PERISHABLE','CONTAINS GLASS'];

function layCtx(it,W,H,spec){
 const m=Math.min(W,H),p=Math.max(1.5,Math.min(4,0.06*m)),v={};
 for(const f of spec.f)v[f.k]=it.fl&&it.fl[f.k]!==undefined?String(it.fl[f.k]).trim():(f.def||'');
 return{it,W,H,ops:[],v,spec,f:it.font||'helvetica',k:Math.min(1,it.tScale||1),p,
  col:layCol((it.fl&&it.fl.col)||spec.col||'red'),size:0,pMax:1,
  A:{x:p,y:p,w:W-2*p,h:H-2*p,g:Math.max(1,0.03*m),wide:W/H>1.15}};
}
/* one line of text, as big as fits the box (never bigger than o.max) */
function layLine(C,s,b,o={}){
 if(!s||b.w<=0.5||b.h<=0.5)return 0;const st=o.st||'normal',a=o.a||'center';
 let z=o.z||Math.min(o.max||300,10*b.w/(mw(s,10,C.f,st)||1),b.h/(1.2*PT));
 z=Math.max(2,z*(o.z?1:C.k));
 const x=a==='left'?b.x:a==='right'?b.x+b.w:b.x+b.w/2,top=b.y+(b.h-1.2*z*PT)/2;
 C.ops.push({k:'t',s,x,y:top+0.88*z*PT,z,f:C.f,st,a,c:o.c});return z;
}
/* several lines, wrapped and shrunk until they fit the box. o.first='bold' makes the first line bold. */
function layBlock(C,paras,b,o={}){
 if(!paras.length||b.w<=0.5||b.h<=0.5)return 0;
 const a=o.a||'center',base=o.st||'normal',stOf=i=>o.first&&i===0?o.first:base;
 const wrapAll=z=>paras.flatMap((t,i)=>wrap(t,b.w,z,C.f,stOf(i)).map(s=>({s,st:stOf(i)})));
 let z=Math.min(o.max||300,b.h/(1.2*PT)),L;
 for(;;){L=wrapAll(z);const wide=L.some(l=>mw(l.s,z,C.f,l.st)>b.w+0.01);if((!wide&&L.length*1.2*z*PT<=b.h+0.01)||z<=2.5)break;z*=0.95}
 z=Math.max(2.5,z*C.k);if(C.k<1)L=wrapAll(z);
 const lh=1.2*z*PT,th=L.length*lh,top=o.v==='top'?b.y:b.y+Math.max(0,(b.h-th)/2),x=a==='left'?b.x:a==='right'?b.x+b.w:b.x+b.w/2;
 L.forEach((l,i)=>C.ops.push({k:'t',s:l.s,x,y:top+i*lh+0.88*z*PT,z,f:C.f,st:l.st,a,c:o.c}));return z;
}
/* "To:" in small grey, then the name in bold, on one line */
function layKvSize(C,lab,val,b){const u=(mw(lab,10,C.f,'normal')*0.6+mw(val,10,C.f,'bold'))/10+0.5*PT;return Math.min(300,b.w/u,b.h/(1.2*PT))}
function layKv(C,lab,val,b,z){
 const top=b.y+(b.h-1.2*z*PT)/2,y=top+0.88*z*PT,lw=mw(lab,10,C.f,'normal')*0.6/10*z+0.5*PT*z;
 C.ops.push({k:'t',s:lab,x:b.x,y,z:0.6*z,f:C.f,st:'normal',a:'left',c:'#666666'});
 C.ops.push({k:'t',s:val,x:b.x+lw,y,z,f:C.f,st:'bold',a:'left'});
}
/* the picture takes a share of the label (left on a wide label, top on a tall one); returns the box left for text */
function layPic(C,use,fw,ft,forceTall){
 const A=C.A,it=C.it;
 if(!(use&&it.picOn&&it.pic&&it.pw))return{x:A.x,y:A.y,w:A.w,h:A.h};
 const wide=forceTall?false:A.wide,f0=wide?fw:ft;C.pMax=Math.max(1,0.8/f0);
 const fr=f0*Math.min(it.pScale||1,C.pMax);let pb,tb;
 if(wide){const w=A.w*fr;pb={x:A.x,y:A.y,w,h:A.h};tb={x:A.x+w+A.g,y:A.y,w:A.w-w-A.g,h:A.h}}
 else{const h=A.h*fr;pb={x:A.x,y:A.y,w:A.w,h};tb={x:A.x,y:A.y+h+A.g,w:A.w,h:A.h-h-A.g}}
 const ar=it.pw/it.ph,w=Math.min(pb.w,pb.h*ar),h=w/ar;
 C.ops.push({k:'i',src:it.pic,x:pb.x+(pb.w-w)/2,y:pb.y+(pb.h-h)/2,w,h,fx:!!it.picMir});return tb;
}
const layRect=(C,x,y,w,h,c,o={})=>C.ops.push(Object.assign({k:'r',x,y,w,h,c},o));
const layText=(v)=>lines(v);

const TPL={
 gift:{n:'Gift tag',pic:1,colour:1,col:'red',f:[
  {k:'to',l:'To',ph:'Grandma',name:1},{k:'from',l:'From',ph:'Dan and Sue'},{k:'msg',l:'Message (optional)',ph:'Merry Christmas!',area:1}],
  draw(C){const{v,p}=C;
   layRect(C,p/2,p/2,C.W-p,C.H-p,C.col,{lw:Math.max(0.3,p*0.12),dash:1});
   const T=layPic(C,1,0.36,0.38),rows=[];if(v.to)rows.push(['To:',v.to]);if(v.from)rows.push(['From:',v.from]);
   const msg=layText(v.msg),mh=msg.length?T.h*0.42:0,rh=(T.h-mh)/Math.max(1,rows.length);
   if(rows.length){const z=Math.min(...rows.map(r=>layKvSize(C,r[0],r[1],{w:T.w,h:rh})))*C.k;C.size=z;
    rows.forEach((r,i)=>layKv(C,r[0],r[1],{x:T.x,y:T.y+i*rh,w:T.w,h:rh},z))}
   if(msg.length)layBlock(C,msg,{x:T.x,y:T.y+T.h-mh,w:T.w,h:mh},{st:'italic',a:'left',max:C.size||300});}},
 name:{n:'Name label',pic:1,f:[{k:'name',l:'Name',ph:'Sydney',name:1}],
  draw(C){const T=layPic(C,1,0.36,0.40);C.size=layLine(C,C.v.name,T,{st:'bold'})}},
 badge:{n:'Name badge',pic:0,colour:1,col:'red',f:[
  {k:'bhead',l:'Top word',def:'HELLO',keep:1},{k:'bsub',l:'Small words',def:'my name is',keep:1},{k:'name',l:'Name',ph:'Sue',name:1}],
  draw(C){const{v,p,A}=C,bh=C.H*0.38;layRect(C,0,0,C.W,bh,C.col,{fill:1});
   const hb={x:p,y:p*0.5,w:C.W-2*p,h:bh*0.58},sb={x:p,y:p*0.5+bh*0.58,w:C.W-2*p,h:bh*0.34};
   const hz=layLine(C,v.bhead,hb,{st:'bold',c:'#ffffff'});layLine(C,v.bsub,sb,{c:'#ffffff',max:hz*0.6||300});
   C.size=layLine(C,v.name,{x:A.x,y:bh+p*0.5,w:A.w,h:C.H-bh-p*1.5},{st:'bold'})}},
 warning:{n:'WARNING sign',pic:1,colour:1,col:'red',f:[
  {k:'whead',l:'Heading',def:'WARNING',keep:1},{k:'msg',l:'Message',ph:'Hot surface. Do not touch.',area:1}],
  draw(C){const{v,p}=C,m=Math.min(C.W,C.H),lw=Math.max(0.8,0.07*m);
   layRect(C,lw/2,lw/2,C.W-lw,C.H-lw,C.col,{lw});
   const q=lw+p*0.6;C.A=Object.assign({},C.A,{x:q,y:q,w:C.W-2*q,h:C.H-2*q});
   const T=layPic(C,1,0.28,0.30),msg=layText(v.msg),hh=msg.length?T.h*0.44:T.h,hb={x:T.x,y:T.y,w:T.w,h:hh};
   const stack=hb.w<hb.h*2.2;   // narrow label: triangle on top, heading underneath
   const ti=stack?Math.min(hb.h*0.5,hb.w*0.5):Math.min(hb.h,hb.w*0.3);
   const tx=stack?hb.x+(hb.w-ti)/2:hb.x,ty=stack?hb.y:hb.y+(hb.h-ti*0.9)/2;
   C.ops.push({k:'tri',pts:[[tx+ti/2,ty],[tx,ty+ti*0.9],[tx+ti,ty+ti*0.9]],c:C.col});
   C.ops.push({k:'t',s:'!',x:tx+ti/2,y:ty+ti*0.82,z:0.5*ti/PT,f:C.f,st:'bold',a:'center',c:'#ffffff'});
   const wb=stack?{x:hb.x,y:hb.y+ti,w:hb.w,h:hb.h-ti}:{x:hb.x+ti*1.15,y:hb.y,w:hb.w-ti*1.15,h:hb.h};
   C.size=layLine(C,v.whead,wb,{st:'bold',c:C.col});
   if(msg.length)layBlock(C,msg,{x:T.x,y:T.y+hh+C.A.g,w:T.w,h:T.h-hh-C.A.g},{st:'bold',max:C.size||300})}},
 message:{n:'Message card',pic:1,f:[{k:'msg',l:'Message',ph:'Happy Christmas to the best Nan ever!',area:1}],
  draw(C){const T=layPic(C,1,0.30,0.34);C.size=layBlock(C,layText(C.v.msg),T,{st:'bold'})}},
 jar:{n:'Jar or pantry label',pic:1,f:[
  {k:'item',l:'Item',ph:'Plum chutney'},{k:'made',l:'Made on (optional)',ph:'18 Dec 2026',today:1},{k:'useby',l:'Use by (optional)',ph:'Dec 2027'}],
  draw(C){const{v}=C,T=layPic(C,1,0.36,0.40),sub=[];if(v.made)sub.push('Made: '+v.made);if(v.useby)sub.push('Use by: '+v.useby);
   const ih=sub.length?T.h*0.5:T.h;C.size=layLine(C,v.item,{x:T.x,y:T.y,w:T.w,h:ih},{st:'bold',a:'left'});
   if(sub.length){const sh=(T.h-ih)/sub.length,mx=(C.size||300)*0.55;sub.forEach((s,i)=>layLine(C,s,{x:T.x,y:T.y+ih+i*sh,w:T.w,h:sh},{a:'left',c:'#444444',max:mx}))}}},
 parcel:{n:'Parcel marker',pic:1,colour:1,col:'black',f:[
  {k:'big',l:'Big words',def:'FRAGILE',list:1,keep:1},{k:'small',l:'Small words (optional)',def:'THIS WAY UP · HANDLE WITH CARE',list:1,keep:1}],
  draw(C){const{v}=C,T=layPic(C,1,0.46,0.46,true),sh=v.small?T.h*0.36:0;
   C.size=layLine(C,v.big,{x:T.x,y:T.y,w:T.w,h:T.h-sh},{st:'bold',c:C.col});
   if(sh)layLine(C,v.small,{x:T.x,y:T.y+T.h-sh,w:T.w,h:sh},{st:'bold',c:'#444444',max:(C.size||300)*0.5})}},
 place:{n:'Place card (folds in half)',pic:1,f:[{k:'name',l:'Guest name',ph:'Aunt Rose',name:1}],
  draw(C){const{W,H}=C,C2=layCtx(C.it,W,H/2,C.spec);C2.k=C.k;
   const T=layPic(C2,1,0.30,0.40);C.size=layLine(C2,C2.v.name,T,{st:'bold'});C.pMax=C2.pMax;
   for(const o of C2.ops){
    if(o.k==='i'){C.ops.push(Object.assign({},o,{x:W-o.x-o.w,y:H/2-o.y-o.h,r:180}));C.ops.push(Object.assign({},o,{y:o.y+H/2}))}
    else{C.ops.push(Object.assign({},o,{x:W-o.x,y:H/2-o.y,r:180}));C.ops.push(Object.assign({},o,{y:o.y+H/2}))}}
   C.ops.push({k:'l',x1:0,y1:H/2,x2:W,y2:H/2,lw:0.25,c:'#999999',dash:1})}},
 box:{n:'Box or storage label',pic:1,colour:1,col:'black',f:[
  {k:'room',l:'Top line (optional)',ph:'ROOM: KITCHEN'},{k:'main',l:'Contents',ph:'Baking tins',area:1}],
  draw(C){const{v,p}=C,m=Math.min(C.W,C.H),lw=Math.max(0.6,0.045*m);
   layRect(C,lw/2,lw/2,C.W-lw,C.H-lw,C.col,{lw});
   let top=lw;if(v.room){const bh=C.H*(C.A.wide?0.30:0.18);layRect(C,0,0,C.W,bh,C.col,{fill:1});
    layLine(C,v.room.toUpperCase(),{x:p,y:p*0.4,w:C.W-2*p,h:bh-p*0.8},{st:'bold',c:'#ffffff',max:60});top=bh}
   const q=p*0.7;C.A=Object.assign({},C.A,{x:lw+q,y:top+q,w:C.W-2*(lw+q),h:C.H-top-lw-2*q});
   const T=layPic(C,1,0.34,0.40);C.size=layBlock(C,layText(v.main),T,{st:'bold'})}},
 price:{n:'Sale or price tag',pic:0,colour:1,col:'red',f:[
  {k:'pitem',l:'Item',ph:'Handmade scarf'},{k:'pdetail',l:'Details (optional)',ph:'Wool, one size'},{k:'price',l:'Price',ph:'£8'}],
  draw(C){const{v,p}=C,bw=Math.max(3,C.W*0.05);layRect(C,0,0,bw,C.H,C.col,{fill:1});
   const x=bw+p,w=C.W-x-p,pw=w*0.4,tx={x,y:p,w:w-pw-p,h:C.H-2*p};
   const ih=v.pdetail?tx.h*0.62:tx.h;C.size=layLine(C,v.pitem,{x:tx.x,y:tx.y,w:tx.w,h:ih},{st:'bold',a:'left'});
   if(v.pdetail)layLine(C,v.pdetail,{x:tx.x,y:tx.y+ih,w:tx.w,h:tx.h-ih},{a:'left',c:'#555555',max:(C.size||300)*0.6});
   layLine(C,v.price,{x:x+w-pw,y:p,w:pw,h:C.H-2*p},{st:'bold',c:C.col,a:'right'})}},
 sender:{n:'Parcel sender (small FROM label)',pic:1,colour:1,col:'black',need:['sender'],f:[
  {k:'sender',l:'Sender (your address)',ph:'Your name, house, street, town, postcode',area:1,keep:1,ret:1,book:1}],
  draw(C){const{v,p}=C,m=Math.min(C.W,C.H),lw=Math.max(0.5,0.035*m);
   layRect(C,lw/2,lw/2,C.W-lw,C.H-lw,C.col,{lw});
   const T=layPic(C,1,0.26,0.30);   // picture, if any, takes a share first; the rest lays out as before
   const th=Math.min(T.h*0.22,T.w*0.14),z=th/(1.2*PT)*0.8,tw=mw('FROM',z,C.f,'bold')+th*0.8;
   layRect(C,T.x,T.y,tw,th,C.col,{fill:1});
   C.ops.push({k:'t',s:'FROM',x:T.x+th*0.4,y:T.y+(th-1.2*z*PT)/2+0.88*z*PT,z,f:C.f,st:'bold',a:'left',c:'#ffffff'});
   const L=layText(v.sender);C.size=layBlock(C,L,{x:T.x,y:T.y+th+C.A.g,w:T.w,h:T.h-th-C.A.g},{a:'left',first:'bold'})}},
 sendto:{n:'Parcel sender and recipient (big label)',pic:0,colour:1,col:'black',need:['to'],f:[
  {k:'sender',l:'From (your address)',ph:'Your name, house, street, town, postcode',area:1,keep:1,ret:1},
  {k:'to',l:'To',ph:'Name, house, street, town, postcode',area:1,book:1},
  {k:'strip',l:'Bottom strip (optional)',def:'',list:1,keep:1}],
  note:'Best on big labels: 4, 2 or 1 per sheet, a whole page or an envelope.',
  draw(C){const{v,p,A}=C,m=Math.min(C.W,C.H),lw=Math.max(0.5,0.03*m);
   layRect(C,lw/2,lw/2,C.W-lw,C.H-lw,C.col,{lw});
   const hh=Math.min(A.h*0.17,A.w*0.12),sh=v.strip?Math.min(A.h*0.15,A.w*0.12):0;
   const th=hh*0.8,z=th/(1.2*PT)*0.8,tw=mw('FROM',z,C.f,'bold')+th*0.8,ty=A.y+(hh-th)/2;
   layRect(C,A.x,ty,tw,th,C.col,{fill:1});
   C.ops.push({k:'t',s:'FROM',x:A.x+th*0.4,y:ty+(th-1.2*z*PT)/2+0.88*z*PT,z,f:C.f,st:'bold',a:'left',c:'#ffffff'});
   layLine(C,layText(v.sender).join(', '),{x:A.x+tw+A.g,y:A.y,w:A.w-tw-A.g,h:hh},{a:'left',max:z*1.15});
   C.ops.push({k:'l',x1:A.x,y1:A.y+hh+A.g/2,x2:A.x+A.w,y2:A.y+hh+A.g/2,lw:0.25,c:'#999999',dash:1});
   const my=A.y+hh+A.g,mh=A.h-hh-A.g-(sh?sh+A.g:0),lz=Math.min(mh*0.16,A.h*0.09)/(1.2*PT);
   C.ops.push({k:'t',s:'TO',x:A.x,y:my+0.88*lz*PT,z:lz,f:C.f,st:'bold',a:'left',c:'#666666'});
   const lh=1.25*lz*PT;C.size=layBlock(C,layText(v.to),{x:A.x,y:my+lh,w:A.w,h:mh-lh},{a:'left',first:'bold'});
   if(sh){layRect(C,A.x,A.y+A.h-sh,A.w,sh,C.col,{fill:1});layLine(C,v.strip,{x:A.x+p,y:A.y+A.h-sh,w:A.w-2*p,h:sh},{st:'bold',c:'#ffffff',max:60})}}}
};
const TPL_ORDER=['gift','name','badge','warning','message','jar','parcel','place','box','price','sender','sendto'];
/* the value of one box, falling back to the ready-made wording the layout starts with */
function tplVal(s,it,k){const f=s.f.find(x=>x.k===k)||{},v=(it.fl||{})[k];return String(v!==undefined?v:(f.def||'')).trim()}
function tplHas(it){const s=TPL[it.lay];if(!s)return false;
 let need=s.need||s.f.filter(f=>!f.keep).map(f=>f.k);
 if(!need.length)need=s.f.map(f=>f.k);   // every box comes ready-filled (Parcel marker), so any of them counts
 return need.some(k=>tplVal(s,it,k))||!!(s.pic&&it.picOn&&it.pic)}
function tplLines(it){const s=TPL[it.lay];if(!s)return[];
 let f=s.f.filter(x=>!x.keep||(s.need&&s.need.includes(x.k)));if(!f.length)f=s.f;
 return f.map(x=>lines(tplVal(s,it,x.k)).join(', ')).filter(Boolean)}
function tplLayout(it,W,H){
 const spec=TPL[it.lay],C=layCtx(it,W,H,spec);spec.draw(C);
 return{ops:C.ops,size:C.size||0,tMax:1,pMax:C.pMax||1,hidden:false};
}
