const CACHE = "ko4wsg-v1-8-1";
const PAGES = ["./", "./index.html", "./manifest.webmanifest"];
self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    const results = await Promise.allSettled(PAGES.map(async (asset) => {
      const url = new URL(asset, self.registration.scope);
      const res = await fetch(new Request(url.href, { cache: "reload" }));
      if (!res.ok) throw new Error("HTTP " + res.status);
      await cache.put(url.href, res);
    }));
    if (!results.some((r) => r.status === "fulfilled")) throw new Error("Precache failed");
  })());
  self.skipWaiting();
});
self.addEventListener("activate", (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  if (url.origin !== location.origin) return;
  if (event.request.mode === "navigate" || url.pathname === "/" || url.pathname.endsWith(".html")) {
    event.respondWith(fetch(event.request).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(event.request, copy)); }
      return res;
    }).catch(() => caches.match(event.request).then((c) => c || caches.match(new URL("./index.html", self.registration.scope).href))));
    return;
  }
  event.respondWith(caches.match(event.request).then((c) => c || fetch(event.request)));
});
