// Offline cache. Stale-while-revalidate: instant loads, updates picked up on next launch.
const CACHE = "keepersdesk-v12-md";
const ASSETS = [
  "./",
  "index.html",
  "css/app.css",
  "js/md.js",
  "js/app.js",
  "content/manifest.json",
  "content/system/brindlewood-bay.md",
  "content/setting/brindlewood-bay.md",
  "content/setting/locations.md",
  "content/setting/townsfolk.md",
  "content/mysteries/dad-overboard/mystery.md",
  "content/mysteries/dad-overboard/locations.md",
  "content/mysteries/dad-overboard/cast.md",
  "content/mysteries/dad-overboard/clues.md",
  "content/mysteries/dad-overboard/threats.md",
  "content/mysteries/dad-overboard/solutions.md",
  "img/brindlewood-bay-map.webp",
  "manifest.webmanifest",
  "icons/icon.svg",
  "icons/icon-180.png",
  "icons/icon-192.png",
  "icons/icon-512.png",
];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("keepersdesk-") && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  const url = new URL(e.request.url);
  if (url.origin !== location.origin) return;
  e.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const hit = await cache.match(e.request, { ignoreSearch: true });
      const net = fetch(e.request).then((res) => { if (res.ok) cache.put(e.request, res.clone()); return res; }).catch(() => hit);
      return await (hit || net);
    })
  );
});
