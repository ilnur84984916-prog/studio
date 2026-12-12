// Офлайн-оболочка: сначала сеть, без сети — из кэша. Данные идут мимо кэша (другой адрес).
const CACHE = 'podarki-2026.12.12-1355';
const SHELL = ['./', 'index.html', 'style.css?v=2026.12.12-1355', 'app.js?v=2026.12.12-1355', 'config.js?v=2026.12.12-1355', 'manifest.webmanifest', 'version.json',
  'img/icon-180.png', 'img/icon-192.png', 'img/header-right.webp', 'img/gingerbread.webp', 'img/gift-sweets.webp'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(SHELL.map(u => c.add(u).catch(() => null)))));
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))));
  self.clients.claim();
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith(
    fetch(req, { cache: 'no-cache' }).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match(req).then(r => r || caches.match('index.html')))
  );
});
