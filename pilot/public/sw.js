// Aim Pilot service worker: the app shell works offline. Grading still needs the network; the app
// saves answers as pending until it can grade them. Not registered inside Claude artifact frames.
const CACHE = "aim-pilot-v1";
self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(["./", "./index.html", "./assets/app.js", "./assets/index.css", "./manifest.webmanifest", "./icon.svg"]).catch(() => undefined)));
  self.skipWaiting();
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return;
  // Network first, so a new release shows up; the cache when offline.
  e.respondWith(fetch(e.request).then(r => {
    const copy = r.clone();
    caches.open(CACHE).then(c => c.put(e.request, copy)).catch(() => undefined);
    return r;
  }).catch(() => caches.match(e.request).then(r => r || caches.match("./index.html"))));
});
