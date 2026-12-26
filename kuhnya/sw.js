/* Чтобы приложение открывалось и без связи. Хранит только файлы самого сайта; данные кухни и PIN сюда не попадают.
   Страницы и код — сначала из сети (новая версия видна сразу), без связи — сохранённые. Шрифт и картинки — сразу сохранённые. */
const NAME = 'kuhnya-2', WAIT = 5000;
const SHELL = ['./', 'style.css', 'screens.css', 'manifest.json', 'font/golos-cyrillic.woff2', 'font/golos-latin.woff2', 'img/app/192.png',
  ...['ui', 'nastroyki', 'charts', 'store', 'razdely', 'app', 'home', 'plate', 'menu', 'products', 'zakupki', 'profit', 'progress', 'people', 'vhod', 'istoriya', 'start'].map(n => `js/${n}.js`)];

self.addEventListener('install', e => e.waitUntil(caches.open(NAME).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())));
/* на том же адресе живут и другие сайты студии — чужие запасы не трогаем */
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('kuhnya-') && n !== NAME).map(n => caches.delete(n)))).then(() => self.clients.claim())));

const save = (req, res) => { if (res.ok && res.type === 'basic') { const copy = res.clone(); caches.open(NAME).then(c => c.put(req, copy)).catch(() => {}); } return res; };
self.addEventListener('fetch', e => {
  const q = e.request, u = new URL(q.url);
  if (q.method !== 'GET' || u.origin !== location.origin) return; // хранилище и чужие адреса — мимо
  if (u.pathname.endsWith('/version.json')) return; // номер версии — всегда из сети
  const kept = () => caches.open(NAME).then(c => c.match(q.mode === 'navigate' ? './' : q, { ignoreSearch: true }));
  if (/\/(font|img)\//.test(u.pathname)) { e.respondWith(kept().then(r => r || fetch(q).then(n => save(q, n)))); return; }
  e.respondWith((async () => {
    const net = fetch(q.mode === 'navigate' ? q : new Request(q, { cache: 'no-cache' })).then(r => save(q.mode === 'navigate' ? './' : q, r));
    net.catch(() => {});
    const slow = new Promise(ok => setTimeout(ok, WAIT));
    const r = await Promise.race([net.catch(() => null), slow]);
    return r || await kept() || net;
  })());
});
