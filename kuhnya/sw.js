/* Чтобы приложение открывалось и без связи. Хранит только файлы самого сайта; данные кухни и PIN сюда не попадают.
   Страницы и код — сначала из сети (новая версия видна сразу), без связи — сохранённые. Шрифт и картинки — сразу сохранённые.
   Сеть не успела отдать страницу — весь запуск идёт из запаса, чтобы не смешать две версии; новую докачает js/versiya.js. */
const NAME = 'kuhnya-3', WAIT = 5000;
let whole = 0; // до этого времени отдаём только сохранённое
const SHELL = ['./', 'style.css', 'screens.css', 'manifest.json', 'font/golos-cyrillic.woff2', 'font/golos-latin.woff2', 'img/app/192.png',
  ...['ui', 'nastroyki', 'charts', 'store', 'razdely', 'app', 'podskazki', 'vopros', 'home', 'rost', 'risunki', 'plate', 'menu', 'products', 'zakupki', 'profit', 'pechmenu', 'vitrina', 'podyom', 'ceny', 'volny-raschet', 'volny', 'smysl', 'idei', 'u-nih', 'rynok', 'sosedi', 'iftar', 'nabor-raschet', 'nabor', 'karta', 'progress', 'lyudi', 'roli', 'people', 'vhod', 'provedi', 'pomoshch', 'kabinet', 'istoriya', 'versiya', 'zastavka', 'start'].map(n => `js/${n}.js`)];

const fill = () => caches.open(NAME).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' }))));
self.addEventListener('install', e => e.waitUntil(fill().then(() => self.skipWaiting())));
/* страница нашла новую версию и просит скачать её целиком */
self.addEventListener('message', e => { if (e.data?.delo === 'obnovit') e.waitUntil(fill().then(() => true, () => false).then(ok => e.ports[0]?.postMessage({ ok }))); });
/* на том же адресе живут и другие сайты студии — чужие запасы не трогаем */
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('kuhnya-') && n !== NAME).map(n => caches.delete(n)))).then(() => self.clients.claim())));

const save = (req, res) => { if (res.ok && res.type === 'basic') { const copy = res.clone(); caches.open(NAME).then(c => c.put(req, copy)).catch(() => {}); } return res; };
self.addEventListener('fetch', e => {
  const q = e.request, u = new URL(q.url);
  if (q.method !== 'GET' || u.origin !== location.origin) return; // хранилище и чужие адреса — мимо
  if (u.pathname.endsWith('/version.json') || u.search.startsWith('?proverka')) return; // номер версии — всегда из сети
  const kept = () => caches.open(NAME).then(c => c.match(q.mode === 'navigate' ? './' : q, { ignoreSearch: true }));
  if (/\/(font|img)\//.test(u.pathname)) { e.respondWith(kept().then(r => r || fetch(q).then(n => save(q, n)))); return; }
  e.respondWith((async () => {
    const page = q.mode === 'navigate', key = page ? './' : q;
    if (!page && Date.now() < whole) { const k = await kept(); if (k) return k; }
    const net = fetch(page ? u.href : new Request(q, { cache: 'no-cache' }), page ? { cache: 'no-cache' } : undefined); net.catch(() => {});
    const r = await Promise.race([net.catch(() => null), new Promise(ok => setTimeout(ok, page ? WAIT : WAIT * 4))]);
    if (r) { if (page) whole = 0; return save(key, r); }
    const k = await kept(); if (!k) return net;
    if (page) whole = Date.now() + 6e4;
    return k;
  })());
});
