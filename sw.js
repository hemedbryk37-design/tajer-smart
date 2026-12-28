const V='tajer-v11',F='https://www.gstatic.com/firebasejs/12.0.0/firebase-';
const A=['./','index.html','app.js','lib.js','reports.js','pro.js','units.js','claims.js','extra.js','html5-qrcode.min.js','manifest.json','icon-192.png','icon-512.png',
...['arabic-400','arabic-700','latin-400','latin-700'].map(x=>`fonts/cairo-${x}-normal.woff2`),
...['tesseract.min.js','worker.min.js','tesseract-core-lstm.wasm.js','tesseract-core-simd-lstm.wasm.js','eng.traineddata.gz','ara.traineddata.gz'].map(x=>'ocr/'+x),
F+'app.js',F+'auth.js',F+'firestore.js'];
self.oninstall=e=>e.waitUntil(caches.open(V).then(c=>c.addAll(A.map(u=>new Request(u,{cache:'reload'})))));
self.onmessage=e=>{if(e.data==='skip')skipWaiting()};
self.onactivate=e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==V).map(x=>caches.delete(x)))).then(()=>clients.claim()));
self.onfetch=e=>{const u=e.request.url;if(e.request.method!=='GET'||!(u.startsWith(location.origin)||u.startsWith(F)))return;
 e.respondWith(caches.match(e.request,{ignoreSearch:true}).then(m=>m||fetch(e.request)))};
