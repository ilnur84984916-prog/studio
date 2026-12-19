'use strict';
// Работа без интернета: оболочка сайта, шрифт, азан и картинки — из кэша. Записи чтеца (everyayah) — только из сети.
// VERSION и FILES подставляет сборка/конфиг.py при каждой сборке.
const VERSION = '20261219123634';
const FILES = ["./", "css/games.css?v=20261219123634", "css/lesson.css?v=20261219123634", "css/lesson2.css?v=20261219123634", "css/scene.css?v=20261219123634", "css/transcription.css", "icons/icon-192.png", "icons/icon-512.png", "index.html", "js/art.js?v=20261219123634", "js/asr.js?v=20261219123634", "js/check-parts.js", "js/coach.js?v=20261219123634", "js/config.js?v=20261219123634", "js/content.js?v=20261219123634", "js/games.js?v=20261219123634", "js/journal.js?v=20261219123634", "js/landscape.js?v=20261219123634", "js/lesson-art.js?v=20261219123634", "js/lesson.js?v=20261219123634", "js/media.js?v=20261219123634", "js/new-surah.js?v=20261219123634", "js/parent.js?v=20261219123634", "js/progress.js?v=20261219123634", "js/pwa.js?v=20261219123634", "js/scene.js?v=20261219123634", "js/sync.js?v=20261219123634", "js/transcription-sheet.js", "js/turn.js?v=20261219123634", "js/video.js?v=20261219123634", "manifest.webmanifest", "аудио/азан/1.mp3", "аудио/азан/2.mp3", "аудио/азан/3.mp3", "аудио/азан/4.mp3", "аудио/азан/5.mp3", "аудио/азан/6.mp3", "аудио/азан/7.mp3", "видео/знакомство.mp4", "видео/подарок.mp4", "видео/сура_сдана.mp4", "проверка_частей.html", "транскрипция.html", "шрифты/AmiriQuran-Regular.ttf", "шрифты/OFL.txt"];
const CACHE = 'moya-mechet-' + VERSION;

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('moya-mechet-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// Аудио просит части файла (Range) — отдаём 206 из целого файла в кэше, иначе перемотка не работает.
async function ranged(request, response) {
  const range = request.headers.get('range');
  if (!range || !response) return response;
  const m = /bytes=(\d*)-(\d*)/.exec(range);
  if (!m) return response;
  const blob = await response.blob(), size = blob.size;
  const start = m[1] ? Number(m[1]) : Math.max(0, size - Number(m[2]));
  const end = m[2] && m[1] ? Math.min(Number(m[2]), size - 1) : size - 1;
  return new Response(blob.slice(start, end + 1), {status:206, statusText:'Partial Content', headers:{
    'Content-Type': response.headers.get('Content-Type') || 'audio/mpeg',
    'Content-Range': `bytes ${start}-${end}/${size}`, 'Content-Length': String(end - start + 1), 'Accept-Ranges': 'bytes'}});
}

self.addEventListener('fetch', event => {
  const req = event.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;   // хранилище и everyayah — мимо кэша
  if (req.mode === 'navigate') {
    // Страницы — сначала сеть (чтобы обновления приходили сразу), без сети — из кэша.
    event.respondWith(fetch(req).catch(() => caches.match(req, {ignoreSearch:true})
      .then(r => r || caches.match(new URL('index.html', self.registration.scope).href))));
    return;
  }
  event.respondWith((async () => {
    const plain = new Request(url.href);                                       // без Range — целый файл
    const cached = await caches.match(plain) || await caches.match(plain, {ignoreSearch:true});
    if (cached) return ranged(req, cached.clone());
    try {
      const fresh = await fetch(plain);
      if (fresh.ok) { const c = await caches.open(CACHE); c.put(plain, fresh.clone()); }
      return ranged(req, fresh);
    } catch (e) {
      return new Response('', {status:504});
    }
  })());
});
