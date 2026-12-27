const V='tajer-v3',F='https://www.gstatic.com/firebasejs/12.0.0/firebase-';
const A=['./','index.html','app.js','lib.js','html5-qrcode.min.js','manifest.json','icon-192.png','icon-512.png',F+'app.js',F+'auth.js',F+'firestore.js'];
self.oninstall=e=>e.waitUntil(caches.open(V).then(c=>c.addAll(A)).then(()=>skipWaiting()));
self.onactivate=e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('tajer-')&&x!==V).map(x=>caches.delete(x)))).then(()=>clients.claim()));
self.onfetch=e=>{const u=e.request.url;if(e.request.method!=='GET'||!(u.startsWith(location.origin)||u.startsWith(F)))return;
 if(u.includes('/ocr/'))return e.respondWith(caches.match(e.request).then(m=>m||fetch(e.request).then(r=>{if(r.ok){const c=r.clone();caches.open(V).then(x=>x.put(e.request,c))}return r})));
 e.respondWith(fetch(e.request).then(r=>{if(r.ok){const c=r.clone();caches.open(V).then(x=>x.put(e.request,c))}return r}).catch(()=>caches.match(e.request,{ignoreSearch:true})))};
