// Собрано сайт/живой/приложение.js, руками не править
const СТР = 'sady-str-b7352b44b6', ФОТО = 'sady-foto', СРАЗУ = ["./","iftar/","foto/logo.png","shrift/g-05e4bfb7c3.woff2","shrift/g-274165b10a.woff2","shrift/g-f65f3404cc.woff2","shrift/onest-cyrillic.woff2","shrift/onest-latin-ext.woff2","shrift/onest-latin.woff2"], запас = new Set();
const НЕТ = `<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Нет связи</title><body style="margin:0;min-height:100vh;display:grid;place-content:center;gap:14px;padding:24px;box-sizing:border-box;text-align:center;font:400 18px/1.45 system-ui;background:#faf8f1;color:#22271f"><h1 style="font-size:28px;margin:0">Нет связи</h1><p style="margin:0">Эта страница ещё не сохранена в телефоне. Можно позвонить: примем заказ голосом.</p><p style="margin:0"><a href="tel:+78432402980" style="display:inline-block;padding:15px 24px;border-radius:14px;background:#216348;color:#fff;text-decoration:none;font-weight:600">8 (843) 240-29-80</a></p><p style="margin:0"><a href="" style="color:#216348">Попробовать ещё раз</a> или <a href="${self.registration.scope}" style="color:#216348">открыть меню</a></p></body></html>`;
self.addEventListener('install', (e) => { self.skipWaiting(); e.waitUntil(caches.open(СТР).then((к) => Promise.all(СРАЗУ.map((а) => fetch(а, { cache: 'reload' }).then((о) => (о.ok && !о.redirected ? к.put(а, о) : null)).catch(() => null))))); });
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((и) => Promise.all(и.filter((к) => к.startsWith('sady-') && к !== СТР && к !== ФОТО).map((к) => caches.delete(к)))).then(() => self.clients.claim())));
self.addEventListener('message', (e) => { if (e.data === 'otkuda' && e.source && запас.delete(e.source.id)) e.source.postMessage('iz-zapasa'); });
self.addEventListener('fetch', (e) => { const з = e.request, у = new URL(з.url); if (з.method !== 'GET' || !у.href.startsWith(self.registration.scope)) return;
  if (з.mode === 'navigate') e.respondWith(страница(e, у.origin + у.pathname)); else if (/\.(webp|png|svg|woff2)$/.test(у.pathname)) e.respondWith(фото(e)); });
async function страница(e, ключ) {
  const к = await caches.open(СТР), сеть = fetch(e.request).then(async (о) => { if (о.ok && о.type === 'basic' && !о.redirected) await к.put(ключ, о.clone()); return о; }), тихо = сеть.catch(() => null);
  e.waitUntil(тихо); const есть = await к.match(ключ);
  const о = await (есть ? Promise.race([тихо, new Promise((г) => setTimeout(г, 5000, null))]) : тихо);
  if (о && (о.status < 500 || !есть)) return о;
  if (есть) { запас.add(e.resultingClientId); return есть; }
  return new Response(НЕТ, { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
}
async function фото(e) {
  const есть = await caches.match(e.request, { ignoreSearch: true }), свежее = async () => { const о = await fetch(e.request); if (о.ok && о.type === 'basic') { const к = await caches.open(ФОТО); await к.put(e.request, о.clone()); const в = await к.keys(); await Promise.all(в.slice(0, Math.max(0, в.length - 250)).map((с) => к.delete(с))); } return о; };
  if (есть) { e.waitUntil(свежее().catch(() => null)); return есть; } return свежее();
}
