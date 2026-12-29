const CACHE_NAME = "ko4wsg-clean-v1";
self.addEventListener("install", (e) => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE_NAME).then((c) => c.addAll(["/", "/index.html"]).catch(() => {})));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))).then(() => clients.claim()));
});
self.addEventListener("fetch", (e) => {
  if (e.request.mode === "navigate") { e.respondWith(fetch(e.request).catch(() => caches.match("/index.html"))); return; }
  e.respondWith(caches.match(e.request).then((r) => r || fetch(e.request)));
});
