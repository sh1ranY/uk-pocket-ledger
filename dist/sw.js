const CACHE='uk-pocket-ledger-shell-v2',OCR_CACHE='uk-pocket-ledger-ocr-v1';
const ASSETS=['./','./index.html','./style.css','./app.mjs','./core.mjs','./ocr.mjs','./manifest.webmanifest','./icon-192.png','./icon-512.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(ASSETS).then(()=>self.skipWaiting())));});
self.addEventListener('activate',e=>{e.waitUntil(Promise.all([caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('uk-pocket-ledger-shell-')&&k!==CACHE).map(k=>caches.delete(k)))),self.clients.claim()]));});
self.addEventListener('fetch',event=>{
 const url=new URL(event.request.url);if(['localhost','127.0.0.1','[::1]'].includes(url.hostname))return;if(event.request.method!=='GET'||url.origin!==self.location.origin)return;
 const root=new URL('./',self.location.href).pathname;if(!url.pathname.startsWith(root))return;
 const relative=url.pathname.slice(root.length),vendor=relative.startsWith('vendor/');
 if(!vendor&&!ASSETS.some(a=>a.slice(2)===relative)&&event.request.mode!=='navigate')return;
 event.respondWith((async()=>{const cache=await caches.open(vendor?OCR_CACHE:CACHE);const hit=await cache.match(event.request);if(hit)return hit;try{const response=await fetch(event.request);if(response.ok&&!response.redirected){await cache.put(event.request,response.clone());}return response;}catch(e){if(event.request.mode==='navigate')return await cache.match(new URL('./',self.location.href).href)||Response.error();throw e;}})());
});
