// Always tries the network first, so a new version of the site shows up straight away.
// The saved copy is only used when the phone is offline.
const CACHE = "pryzm-2";
const FILES = ["/", "/css/style.css", "/js/app.js", "/js/dom.js", "/js/fan.js", "/js/hello.js", "/js/money.js", "/js/opening.js", "/js/prism.js", "/js/ray.js", "/js/sky.js", "/js/store.js", "/js/story.js", "/js/ui.js", "/fonts/anek-latin.woff2", "/fonts/anek-rupee.woff2", "/icons/icon.svg", "/img/clouds.webp", "/icons/icon-192.png", "/manifest.webmanifest"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin || !(FILES.includes(url.pathname) || e.request.mode === "navigate")) return;
  e.respondWith(
    fetch(e.request).then((res) => {
      if (res.ok && FILES.includes(url.pathname)) {
        const copy = res.clone();
        e.waitUntil(caches.open(CACHE).then((c) => c.put(url.pathname, copy)));
      }
      return res;
    }).catch(() => caches.match(e.request.mode === "navigate" ? "/" : url.pathname).then((hit) => hit || Response.error())),
  );
});
