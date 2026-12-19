/* Keeps a copy of the app on the device so it opens with no signal.
   To release a new version, change VERSION here and in version.js. */
const VERSION='1.13.1-alpha',CACHE='address-printer-'+VERSION;
const FILES=['./','index.html','app.js','layouts.js','sync.js','version.js','lib/jspdf.umd.min.js','manifest.webmanifest','icons/icon-192.png','icons/icon-512.png','icons/apple-touch-icon.png','designed-by-claude.js','designed-by-claude.css','label-printer.css','fonts/atkinson-hyperlegible-latin-400-normal.woff2','fonts/atkinson-hyperlegible-latin-700-normal.woff2'];
/* Cloudflare redirects /index.html to /. A browser will not show a saved copy that came via a redirect, so make a plain one. */
const plain=r=>r&&r.redirected?new Response(r.body,{status:r.status,statusText:r.statusText,headers:r.headers}):r;
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting()));});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('address-printer-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));});
self.addEventListener('fetch',e=>{
  const r=e.request;if(r.method!=='GET'||new URL(r.url).origin!==location.origin||r.url.includes('/library/index.json'))return;   // the sync service is never cached
  e.respondWith(caches.match(r,{ignoreSearch:true}).then(hit=>plain(hit)||fetch(r)));
});
