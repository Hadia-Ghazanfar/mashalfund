// Mash'al Fund Manager — service worker: offline shell + cache-first for
// static assets, network-first for /api/ (fund data must never go stale).
const CACHE = 'mashal-funds-v3';
const SHELL = ['/', '/index.html', '/styles.css', '/app.js', '/logo.png', '/manifest.webmanifest', '/icon-192.png', '/icon-512.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  if (url.pathname.startsWith('/api/')) {
    // Fund data: network first, fall back to cache only if offline.
    e.respondWith(fetch(e.request).catch(() => caches.match(e.request)));
    return;
  }
  // Code (html/js/css): network first so updates land immediately,
  // cache only as offline fallback. Images: cache first.
  if (/\.(?:html|js|css|webmanifest)$/.test(url.pathname) || url.pathname === '/') {
    e.respondWith(fetch(e.request).then((res) => {
      const copy = res.clone();
      caches.open(CACHE).then((c) => c.put(e.request, copy));
      return res;
    }).catch(() => caches.match(e.request).then((hit) => hit || caches.match('/index.html'))));
    return;
  }
  e.respondWith(
    caches.match(e.request).then((hit) => hit || fetch(e.request).then((res) => {
      const copy = res.clone();
      caches.open(CACHE).then((c) => c.put(e.request, copy));
      return res;
    }).catch(() => caches.match('/index.html')))
  );
});
