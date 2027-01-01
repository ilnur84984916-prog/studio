/* Раздел «Места»: 93 места Аджарии */
const Mesta = (() => {
const { $, toast } = App, { esc, km, dist, store } = Karta;
const TABS = { eat: ['🍽', 'Поесть'], sweet: ['☕', 'Кофе'], shop: ['🛒', 'Купить'], mkt: ['🏬', 'ТЦ, рынки'], walk: ['🌊', 'Гулять'], nat: ['🌿', 'Природа'] };
const st = { tab: 'eat', grp: 'Все', q: '', open: false, hal: false, near: false, me: null };
let fav = new Set(store.get('gid_fav', []));
P.forEach((p, i) => { p.i = i; p.score = p.r ? (p.r * (p.cnt || 20) + 4.3 * 60) / ((p.cnt || 20) + 60) : 0; });

/* ---------- поиск: понимает русское написание латинских названий и опечатки ---------- */
const CYR = { а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'e', ж: 'j', з: 'z', и: 'i', й: 'i', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'h', ц: 's', ч: 'ch', ш: 'sh', щ: 'sh', ъ: '', ы: 'i', ь: '', э: 'e', ю: 'iu', я: 'ia' };
const norm = s => s.toLowerCase().replace(/ı/g, 'i').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[а-яё]/g, c => CYR[c] ?? c)
  .replace(/kh/g, 'h').replace(/dzh|dj/g, 'j').replace(/y/g, 'i').replace(/w/g, 'v').replace(/c(?!h)/g, 'k').replace(/[^a-z0-9]+/g, ' ').replace(/([a-z])\1/g, '$1').trim();
P.forEach(p => { p.key = norm([p.n, p.aka, p.c, p.grp, p.adr, TABS[p.t][1], p.rev.join(' ')].filter(Boolean).join(' ')); p.words = norm([p.n, p.aka, p.c].filter(Boolean).join(' ')).split(' '); });
function lev(a, b, max) { if (Math.abs(a.length - b.length) > max) return 9; let r = [...Array(b.length + 1).keys()]; for (let i = 1; i <= a.length; i++) { const n = [i]; for (let j = 1; j <= b.length; j++) n[j] = Math.min(r[j] + 1, n[j - 1] + 1, r[j - 1] + (a[i - 1] !== b[j - 1])); r = n; } return r[b.length]; }
/* 3 — в названии, 2 — в описании, 1 — похоже с опечаткой, 0 — нет */
function hit(p, q) {
  let worst = 3;
  for (const w of norm(q).split(' ')) {
    if (!w) continue;
    const s = p.words.some(x => x.startsWith(w)) ? 3 : (' ' + p.key).includes(' ' + w) ? 2 : w.length >= 5 && p.words.some(x => lev(w, x, 2) <= (w.length >= 7 ? 2 : 1)) ? 1 : 0;
    if (!s) return 0; worst = Math.min(worst, s);
  }
  return worst;
}

/* ---------- карта ---------- */
let map = null, layer = null; // создаётся, когда раздел впервые открыт: в скрытом разделе карта не знает своего размера
function initMap() {
map = Karta.make('map', [41.72, 41.75], 10);
layer = L.markerClusterGroup({ maxClusterRadius: 46, showCoverageOnHover: false, disableClusteringAtZoom: 17, spiderfyOnMaxZoom: false,
  iconCreateFunction: c => L.divIcon({ className: '', html: `<div class="clu">${c.getChildCount()}</div>`, iconSize: [42, 42] }) }).addTo(map);
}
let meMark; const marks = {};
const gUrl = p => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(p.n + ' Georgia')}&query_place_id=${p.pid}`;
const gone = p => st.me ? km(st.me[0], st.me[1], p.lat, p.lon) : null;
const halal = p => p.hal ? `<span class="b ${p.hal}">${p.hal === 'y' ? '✔ халяль' : '⚠ уточняйте халяль'}</span>` : '';
const nature = p => p.t === 'nat' || p.t === 'walk';
function hours(p) { const s = nature(p) && /круглосуточ/.test(p.hrs) ? { s: '', txt: '' } : Chasy.state(p.hrs); return `<div class="hours ${s.s}">🕐 ${s.txt ? `<b>${s.txt}</b> · ` : ''}${esc(p.hrs)}</div>`; }
const isOpen = p => /^(open|soon)$/.test(Chasy.state(p.hrs).s);
const navBtn = (p, cls) => { const u = Karta.nav(p.lat, p.lon); return `<a class="${cls}" href="${esc(u)}" ${u.startsWith('http') ? 'target="_blank" rel="noopener"' : ''}>🧭 Навигатор</a>`; };
function pin(p) {
  const [c, f] = p.hal === 'y' ? ['#157A51', '#fff'] : p.hal === 'q' ? ['#F0A93C', '#06242B'] : ['#0B3A44', '#F6EEDD'];
  return L.divIcon({ className: '', iconSize: [0, 0], html: `<div class="pin" style="--c:${c};--f:${f}">${p.em}${p.top ? ' ✶' : ''}${p.r ? ' ' + p.r.toFixed(1) : ''}</div>` });
}

/* ---------- вкладки и фильтры ---------- */
function bar() {
  $('tabs').innerHTML = Object.entries(TABS).map(([k, [e, t]]) => `<button class="tab${k === st.tab && !st.q ? ' on' : ''}" data-t="${k}"><i>${e}</i>${t}</button>`).join('');
  const F = [['near', '📍 Рядом'], ['open', '🟢 Открыто'], ['hal', '✔ Халяль']];
  $('flt').innerHTML = F.map(([k, t]) => `<button class="chip${st[k] ? ' on' : ''}" data-f="${k}" aria-pressed="${st[k]}">${t}</button>`).join('');
  const g = st.q ? [] : ['Все', ...new Set(P.filter(p => p.t === st.tab).map(p => p.grp))];
  $('chips').hidden = !g.length; $('chips').innerHTML = g.map(c => `<button class="chip${c === st.grp ? ' on' : ''}" data-g="${esc(c)}">${esc(c)}</button>`).join('');
}
$('tabs').onclick = e => { const b = e.target.closest('.tab'); if (!b) return; Object.assign(st, { tab: b.dataset.t, grp: 'Все', q: '' }); $('q').value = ''; if (scrollY > topY()) scrollTo(0, topY()); render(); };
$('chips').onclick = e => { const b = e.target.closest('.chip'); if (b) { st.grp = b.dataset.g; render(); } };
$('flt').onclick = async e => {
  const b = e.target.closest('.chip'); if (!b) return; const k = b.dataset.f;
  if (k === 'near' && !st.near) {
    toast('Определяю, где вы…'); const g = await Karta.geo();
    if (!g) return toast('Не вижу, где вы. Включите геолокацию и разрешите её этой странице');
    st.me = g; if (meMark) meMark.remove();
    meMark = L.marker(g, { icon: L.divIcon({ className: '', html: '<div class="me"></div>', iconSize: [20, 20] }), interactive: false }).addTo(map);
    const n = Math.min(...P.map(gone)); toast(n > 100 ? `До ближайшего места ${dist(n)} — показываю по расстоянию` : 'Ближайшие — сверху');
  }
  st[k] = !st[k]; render();
};
let qt; $('q').oninput = () => { clearTimeout(qt); qt = setTimeout(() => { st.q = $('q').value.trim(); render(); }, 160); };
$('q').onkeydown = e => { if (e.key === 'Enter') $('q').blur(); };
$('qx').onclick = () => { $('q').value = ''; st.q = ''; render(); };

/* ---------- список ---------- */
function pick() {
  let l = P.filter(p => st.q ? true : p.t === st.tab && (st.grp === 'Все' || p.grp === st.grp));
  if (st.q) { l.forEach(p => p.h = hit(p, st.q)); const m = Math.max(0, ...l.map(p => p.h)); l = l.filter(p => m > 1 ? p.h > 1 : p.h); }
  if (st.open) l = l.filter(isOpen);
  if (st.hal) l = l.filter(p => p.hal === 'y');
  return l.sort((a, b) => (st.q && b.h - a.h) || (st.near && gone(a) - gone(b)) || b.score - a.score);
}
const topY = () => document.querySelector('#v-mesta .hero').offsetHeight;
const ending = n => n % 10 === 1 && n % 100 !== 11 ? 'место' : [2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100) ? 'места' : 'мест';
function render(fit = true) {
  bar(); $('qx').hidden = !st.q;
  const l = pick(), g = $('grid');
  $('countLine').textContent = `${st.q ? `Поиск «${st.q}»` : TABS[st.tab][1]}: ${l.length} ${ending(l.length)} · ${st.near ? 'ближайшие сверху' : st.q ? 'точнее — выше' : 'лучшие сверху'}`;
  const m = new Date().getMonth(), win = m >= 10 || m <= 3;
  $('tip').hidden = !(win && !st.q && ['nat', 'walk'].includes(st.tab));
  $('tip').textContent = '❄ Часы и дороги описаны по лету. Зимой в горах проезд может быть закрыт, а парки и фонтаны работают иначе — уточните перед выездом.';
  g.innerHTML = l.length ? l.map(card).join('') : `<div class="empty"><b>Ничего не нашлось</b>Попробуйте другое слово или снимите фильтры.<br><button class="btn nav" data-reset>Показать всё</button></div>`;
  if (!map) return; layer.clearLayers();
  l.forEach(p => { marks[p.i] = L.marker([p.lat, p.lon], { icon: pin(p), title: p.n }).bindPopup(() => pop(p), { maxWidth: 270 }); });
  layer.addLayers(l.map(p => marks[p.i]));
  if (fit && l.length) { const near = st.near && st.me && gone(l[0]) < 60 ? [st.me, ...l.slice(0, 5).map(p => [p.lat, p.lon])] : l.map(p => [p.lat, p.lon]); map.fitBounds(near, { padding: [34, 34], maxZoom: 15, animate: false }); }
}
const heart = p => `<button class="fav${fav.has(p.pid) ? ' on' : ''}" data-a="fav" aria-label="В избранное" aria-pressed="${fav.has(p.pid)}">${fav.has(p.pid) ? '♥' : '♡'}</button>`;
const rate = p => p.r ? `<span class="rate">★ ${p.r.toFixed(1)}</span>` : '';
const far = p => { const d = gone(p); return d !== null ? `<span class="b far">📍 ${dist(d)}</span>` : ''; };
const price = p => { const m = App.menuOf(p.pid), t = p.pr || (m && m.r ? `блюдо ${m.r}` : ''); return t ? `<div class="pr">💰 ${esc(t)}</div>` : ''; };
function card(p) {
  return `<article class="card" data-i="${p.i}">
    <div class="ctop"><span class="ico${p.top ? ' star' : ''}">${p.em}</span>
      <div class="ct"><button class="name" data-a="map">${esc(p.n)}</button><div class="cuis">${esc(p.c)}${p.top ? ' · ✶ выбор гостей' : ''}</div></div>${heart(p)}</div>
    <div class="tags">${rate(p)}<span class="votes">${p.cnt ? p.cnt.toLocaleString('ru') + ' отз.' : p.r ? '' : 'нет оценок'}</span>${halal(p)}${far(p)}</div>
    ${hours(p)}${price(p)}<div class="meta">${esc(p.adr)}</div>${p.warn ? `<div class="warn">${esc(p.warn)}</div>` : ''}
    <div class="btns">${navBtn(p, 'btn nav')}<button class="btn" data-a="more">${App.menuOf(p.pid) ? 'Меню, отзывы' : 'Подробнее'}</button>${p.ph ? `<a class="btn" href="tel:${p.ph.replace(/\s/g, '')}" aria-label="Позвонить">📞</a>` : `<button class="btn" data-a="share" aria-label="Поделиться">↗</button>`}</div>
  </article>`;
}
const pop = p => `<div class="pname">${p.em} ${esc(p.n)}</div>${esc(p.c)}${p.r ? ` · ★ ${p.r.toFixed(1)}` : ''}${p.hal ? `<br>${halal(p)}` : ''}${hours(p)}<div class="pbtns">${navBtn(p, '')}<button data-more="${p.i}">Подробнее</button></div>`;
$('grid').onclick = e => {
  if (e.target.closest('[data-reset]')) { Object.assign(st, { q: '', open: false, hal: false, grp: 'Все' }); $('q').value = ''; return render(); }
  const a = e.target.closest('[data-a]'), c = e.target.closest('.card'); if (!a || !c) return; const p = P[c.dataset.i];
  ({ fav: () => flip(p, a), map: () => show(p), more: () => openSheet(p), share: () => share(p) })[a.dataset.a]();
};
document.addEventListener('click', e => { const b = e.target.closest('[data-more]'); if (b) openSheet(P[b.dataset.more]); });
function flip(p, b) {
  const on = !fav.has(p.pid); on ? fav.add(p.pid) : fav.delete(p.pid); store.set('gid_fav', [...fav]);
  toast(on ? '♥ В избранном' : 'Убрал из избранного');
  document.querySelectorAll(`[data-i="${p.i}"] .fav`).forEach(x => { x.classList.toggle('on', on); x.textContent = on ? '♥' : '♡'; x.setAttribute('aria-pressed', on); });
  if (b && b.dataset.sheet) b.textContent = on ? '♥ В избранном' : '♡ В избранное';
}
function show(p) { const m = marks[p.i]; scrollTo({ top: topY(), behavior: 'smooth' }); map.setView([p.lat, p.lon], 17, { animate: false }); map.panBy([0, -70], { animate: false }); setTimeout(() => m.openPopup(), 60); }
const share = p => Karta.share(p.n, `${p.em} ${p.n} — ${p.adr}${p.hal === 'y' ? ' · халяль' : p.hal === 'q' ? ' · халяль уточняйте' : ''}`, location.origin + App.base + '#' + p.pid, toast);

/* ---------- окно места ---------- */
function openSheet(p) {
  App.sheet(`<div class="shead"><h3>${p.em} ${esc(p.n)}</h3><button class="close" data-x aria-label="Закрыть">✕</button></div>
    <div class="cuis">${esc(p.c)}${p.top ? ' · ✶ выбор гостей' : ''}</div>
    <div class="tags">${rate(p)}${p.cnt ? `<span class="votes">${p.cnt.toLocaleString('ru')} отзывов в Google</span>` : ''}${halal(p)}${far(p)}</div>
    ${hours(p)}${price(p)}<div class="meta">${esc(p.adr)}</div>${p.warn ? `<div class="warn">${esc(p.warn)}</div>` : ''}
    ${App.menu(p.pid)}
    <h4>Что пишут в отзывах</h4>${p.rev.map(r => `<div class="review">${esc(r)}</div>`).join('')}
    <div class="sbtns">${navBtn(p, 'btn nav')}<button class="btn" data-map>🗺 На карте</button>
      <a class="btn" href="${esc(gUrl(p))}" target="_blank" rel="noopener">Google: отзывы, фото</a><a class="btn" href="${esc(Karta.org(p.n.replace(/\s*\(.*?\)/g, ''), p.lat, p.lon))}" target="_blank" rel="noopener">Яндекс: отзывы, фото</a>
      ${p.ph ? `<a class="btn wide" href="tel:${p.ph.replace(/\s/g, '')}">📞 ${esc(p.ph)}</a>` : ''}
      <button class="btn" data-sheet="1">${fav.has(p.pid) ? '♥ В избранном' : '♡ В избранное'}</button><button class="btn" data-share>↗ Поделиться</button></div>`, s => {
    s.querySelector('[data-sheet]').onclick = e => flip(p, e.target); s.querySelector('[data-share]').onclick = () => share(p);
    s.querySelector('[data-map]').onclick = () => App.close(() => App.go('mesta', () => reveal(p)));
  });
}
/* показать на карте место, даже если сейчас открыта другая вкладка или включён фильтр */
function reveal(p) { if (!pick().includes(p)) { Object.assign(st, { tab: p.t, grp: 'Все', q: '', open: false, hal: false }); $('q').value = ''; render(false); } show(p); }

/* ---------- запуск ---------- */
App.bigMap($('mapwrap'), () => map);
App.enter.mesta = () => { if (!map) { initMap(); render(); } else map.invalidateSize(); };
App.place = pid => { const p = P.find(x => x.pid === pid); if (p) App.go('mesta', () => { reveal(p); openSheet(p); }); };
setInterval(() => { if (!document.hidden && !App.sheetOpen() && App.view() === 'mesta' && st.open) render(false); }, 300000);
return { favs: () => P.filter(p => fav.has(p.pid)).sort((a, b) => st.me ? gone(a) - gone(b) : b.score - a.score), open: openSheet, flip, heart, rate, halal, far, state: p => nature(p) ? '' : Chasy.state(p.hrs).txt };
})();
