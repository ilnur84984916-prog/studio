// Оболочка и расчёт — целиком в памяти телефона (работает без сети); плитки карты, что уже видели, — тоже, до 700 штук.
const В = 'namaz-87782d69e1', К = 'namaz-karta-1';
const СВОИ = ["./", "app.js", "dumrt.js", "golos-400.woff2", "golos-600.woff2", "goroda.js", "ikonka-192.png", "ikonka-512.png", "index.html", "kazan-den.webp", "kazan-noch.webp", "kyibla.webmanifest", "magnit.js", "maplibre-gl.css", "maplibre-gl.js", "namaz.js", "nebo-den.webp", "nebo-noch.webp", "nebo-utro.webp", "nebo-vecher.webp", "stil.css", "tz.js"];
const КАРТА = /(^|\.)basemaps\.cartocdn\.com$|^tile\.openstreetmap\.org$|^tiles\.basemaps\.cartocdn\.com$/;
self.addEventListener('install', (e) => e.waitUntil(caches.open(В).then((c) => c.addAll(СВОИ.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x.startsWith('namaz-') && x !== В && x !== К).map((x) => caches.delete(x)))).then(() => self.clients.claim())));
async function плитка(з) {
  const c = await caches.open(К), есть = await c.match(з.url);
  if (есть) return есть;
  const о = await fetch(з);
  if (о.ok || о.type === 'opaque') { c.put(з.url, о.clone()).then(async () => { const k = await c.keys(); if (k.length > 700) for (const x of k.slice(0, k.length - 650)) await c.delete(x); }).catch(() => {}); }
  return о;
}
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const u = new URL(e.request.url);
  if (КАРТА.test(u.hostname)) return e.respondWith(плитка(e.request));
  if (u.origin !== location.origin || u.pathname.endsWith('/version.json')) return;      // номер версии — всегда из сети
  e.respondWith((async () => { const c = await caches.open(В), есть = await c.match(e.request, { ignoreSearch: true }); return есть || (e.request.mode === 'navigate' && await c.match('index.html')) || fetch(e.request); })());
});
