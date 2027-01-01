/* Работа без интернета: страницы — сначала из сети (чтобы приходили обновления), библиотеки и шрифты — из памяти телефона,
   карта — те кусочки, что уже смотрели (до 600). */
const V = 'halal-3', MAPS = 'karta-1';
const SHELL = ['./', 'index.html', 'app.css', 'app.js', 'gid.js', 'doroga.js', 'izbrannoe.js', 'put.js', 'goroda.js', 'menu.js', 'marshrut.js', 'karta.js', 'chasy.js', 'mesta.js', 'manifest.json', 'icons/icon-192.png', 'fonts/gid.css', 'lib/leaflet.js', 'lib/leaflet.css', 'lib/cluster.js', 'lib/cluster.css',
  'lib/maplibre-gl.js', 'lib/maplibre-gl.css', 'lib/leaflet-maplibre-gl.js', 'fonts/Manrope-cyrillic.woff2', 'fonts/Manrope-latin.woff2', 'fonts/Manrope-latin-ext.woff2'];
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => Promise.all(SHELL.map(u => c.add(u).catch(() => { }))))); self.skipWaiting(); });
self.addEventListener('activate', e => e.waitUntil((async () => { for (const k of await caches.keys()) if (/^(halal|gid|karta|safar)-/.test(k) && k !== V && k !== MAPS) await caches.delete(k); await clients.claim(); })()));
const put = async (name, req, res) => { if (res && res.ok) { const c = await caches.open(name); await c.put(req, res.clone()); } return res; };
let n = 0;
async function trim() { if (++n % 40) return; const c = await caches.open(MAPS), k = await c.keys(); for (const r of k.slice(0, Math.max(0, k.length - 600))) await c.delete(r); }
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url); if (r.method !== 'GET') return;
  if (u.hostname === 'tile.openstreetmap.org' || u.hostname === 'tiles.openfreemap.org') {
    if (!/\.(pbf|png)$/.test(u.pathname)) { e.respondWith(fetch(r).then(x => put(MAPS, r, x)).catch(async () => (await caches.match(r)) || Response.error())); return; } // описание карты — всегда свежее
    e.respondWith((async () => { const c = await caches.match(r); if (c) return c; const res = await fetch(r); if (res.ok) { await put(MAPS, r, res); trim(); } return res; })()); return;
  }
  if (u.origin !== location.origin || /version\.json$/.test(u.pathname)) return;
  if (/\/(lib|fonts|icons)\//.test(u.pathname)) { e.respondWith(caches.match(r).then(c => c || fetch(r).then(x => put(V, r, x)))); return; }
  e.respondWith((async () => {
    const old = () => caches.match(r, { ignoreSearch: true });
    try { return await put(V, r, await fetch(r, { cache: 'no-cache', signal: AbortSignal.timeout(6000) }) /* GitHub разрешает держать файлы 10 минут — сверяемся всегда, чтобы не смешать старое с новым */); } catch (x) { return (await old()) || Response.error(); }
  })());
});
