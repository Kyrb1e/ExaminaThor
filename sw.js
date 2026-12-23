// Service worker ExaminaThor: ambil dari jaringan dulu, pakai simpanan bila offline.
const CACHE="examinathor-v2";
const FILES=["./","index.html","style.css","data.js","lang.js","app.js","manifest.webmanifest","icon.svg","icon-192.png"];

self.addEventListener("install",e=>{
  // satu file yang tidak ada tidak menggagalkan pemasangan
  e.waitUntil(caches.open(CACHE).then(c=>Promise.allSettled(FILES.map(f=>c.add(f)))).then(()=>self.skipWaiting()));
});
self.addEventListener("activate",e=>{
  e.waitUntil(caches.keys()
    .then(ks=>Promise.all(ks.filter(k=>k.startsWith("examinathor")&&k!==CACHE).map(k=>caches.delete(k))))
    .then(()=>self.clients.claim()));
});
self.addEventListener("fetch",e=>{
  const req=e.request;
  if(req.method!=="GET"||new URL(req.url).origin!==location.origin)return;
  e.respondWith(
    fetch(req).then(res=>{
      if(res.ok){const copy=res.clone();caches.open(CACHE).then(c=>c.put(req,copy))}
      return res;
    }).catch(()=>caches.match(req,{ignoreSearch:true}).then(r=>r||Response.error()))
  );
});
