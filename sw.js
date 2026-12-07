/* Offline cache. Bump VERSION on every release so phones pick up the new files. */
const VERSION = 'sr-v1.2.1';
const SHELL = ['./', 'index.html', 'style.css', 'skins.css', 'engine.js', 'app.js',
  'fonts/atkinson.woff2', 'fonts/instrument.woff2', 'fonts/cormorant.woff2', 'fonts/cormorant-italic.woff2',
  'fonts/caslon.woff2', 'fonts/caslon-italic.woff2',
  'texts/library.js', 'manifest.webmanifest', 'icon.svg', 'icon-180.png', 'icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// Network first, so a reload always shows the latest version; the cache is the offline fallback.
// Texts are cached the first time they are opened.
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(e.request, copy)); }
    return res;
  }).catch(() => caches.match(e.request).then(hit => hit || Response.error())));
});
