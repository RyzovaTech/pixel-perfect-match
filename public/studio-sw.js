/* Only the public offline notice is cached. Never cache app HTML, APIs, credentials, or artifacts. */
const CACHE='ryzova-studio-offline-v1';
const OFFLINE='/studio-offline.html';
self.addEventListener('install',event=>{
 event.waitUntil(caches.open(CACHE).then(cache=>cache.add(new Request(OFFLINE,{cache:'reload',credentials:'omit'}))));
});
self.addEventListener('activate',event=>{
 event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('ryzova-studio-offline-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));
});
self.addEventListener('fetch',event=>{
 const request=event.request;
 const url=new URL(request.url);
 if(request.method!=='GET'||url.origin!==self.location.origin||request.mode!=='navigate'||(url.pathname==='/seller'||url.pathname.startsWith('/seller/'))||url.pathname.startsWith('/api/')||url.pathname.startsWith('/_server')||url.pathname.includes('/download')||url.pathname.includes('/preview'))return;
 event.respondWith(fetch(request).catch(async()=>{const cached=await caches.match(OFFLINE,{cacheName:CACHE});return cached||new Response('Studio is offline. Reconnect to continue.',{status:503,headers:{'Content-Type':'text/plain','Cache-Control':'no-store'}});}));
});
