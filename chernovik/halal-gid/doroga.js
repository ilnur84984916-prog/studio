/* Раздел «В дорогу» (Сафар): маршрут и точки вдоль него */
const Doroga = (() => {
const { $, toast } = App, { esc, store } = Karta, M = Marshrut;
const cfg = Object.assign({ fwd: 100, side: 5, fuel: 150, geo: true, only: false }, store.get('safar_cfg', {}));
cfg.cats = Object.assign({ cafe: true, fuel: true, mosque: true }, cfg.cats); cfg.nets = Object.assign({ luk: true, tat: true, ros: true, other: true }, cfg.nets);
const save = () => store.set('safar_cfg', cfg);
let visited = store.get('safar_visited', {}), routes = store.get('safar_routes', []), T = null, busy = false, via = [];
const pick = { from: null, to: null }; // найденные точки для текста в полях
const step = (t, err) => { $('step').hidden = !t; $('step').textContent = t || ''; $('step').classList.toggle('err', !!err); };
const inKm = x => x < 1 ? 'совсем рядом' : `через ${Math.round(x)} км`;

/* ---------- настройки ---------- */
const NETS = { luk: 'Лукойл', tat: 'Татнефть', ros: 'Роснефть', other: 'Остальные' }, CATS = { cafe: '🍽 Кафе', fuel: '⛽ Заправки', mosque: '🕌 Мечети' };
function controls() {
  $('cats').innerHTML = Object.entries(CATS).map(([k, t]) => `<button class="chip${cfg.cats[k] ? ' on' : ''}" data-c="${k}" aria-pressed="${cfg.cats[k]}">${t}</button>`).join('') + `<button class="chip${cfg.only ? ' on' : ''}" data-c="only" aria-pressed="${cfg.only}">✔ Только халяль</button>`;
  $('nets').innerHTML = Object.entries(NETS).map(([k, t]) => `<button class="chip${cfg.nets[k] ? ' on' : ''}" data-n="${k}" aria-pressed="${cfg.nets[k]}">${t}</button>`).join('');
  for (const k of ['fwd', 'side', 'fuel']) { $(k).value = cfg[k]; $(k + 'V').textContent = cfg[k] + ' км'; }
  $('sum').textContent = `вперёд ${cfg.fwd} · вбок ${cfg.side} · запас ${cfg.fuel} км`;
  $('geo').setAttribute('aria-pressed', cfg.geo); $('from').disabled = cfg.geo; $('from').placeholder = cfg.geo ? 'Моё место' : 'Город или адрес';
}
for (const k of ['fwd', 'side', 'fuel']) {
  $(k).oninput = () => { cfg[k] = +$(k).value; $(k + 'V').textContent = cfg[k] + ' км'; $('sum').textContent = `вперёд ${cfg.fwd} · вбок ${cfg.side} · запас ${cfg.fuel} км`; };
  $(k).onchange = () => { save(); if (!T) return; if (k === 'fuel') render(); else search(); };
}
$('cats').onclick = e => { const b = e.target.closest('.chip'); if (!b) return; const k = b.dataset.c; if (k === 'only') cfg.only = !cfg.only; else cfg.cats[k] = !cfg.cats[k]; save(); controls(); if (!T) return; if (k !== 'only' && cfg.cats[k] && !T.cats[k]) search(); else render(); };
$('nets').onclick = e => { const b = e.target.closest('.chip'); if (!b) return; cfg.nets[b.dataset.n] = !cfg.nets[b.dataset.n]; save(); controls(); if (T) render(); };
$('geo').onclick = () => { cfg.geo = !cfg.geo; save(); controls(); if (!cfg.geo) $('from').focus(); };

/* ---------- поля: город, координаты или ссылка ---------- */
const at = c => `${c[0].toFixed(4)}, ${c[1].toFixed(4)}`;
function put(side, p) { $(side).value = p.name; pick[side] = { ...p, text: p.name }; if (side === 'from') { cfg.geo = false; save(); controls(); } }
/* true — ссылка разобрана, false — это не ссылка, строка — почему не вышло */
function link(text, side) {
  const r = M.parse(text); if (!r) return false; if (r.bad) return r.bad;
  if (r.short) {
    const rest = text.replace(r.short, '').split('\n').map(x => x.trim()).filter(Boolean).pop();
    if (rest && rest.length > 3) { $(side).value = rest; pick[side] = null; toast('Взял адрес из текста: ' + rest); return true; }
    return 'Короткую ссылку страница прочитать не может. Откройте её в браузере, дождитесь карты и скопируйте длинный адрес из строки сверху — или просто напишите город.';
  }
  const one = (s, v, n) => { if (typeof v === 'string') { $(s).value = v; pick[s] = null; if (s === 'from') { cfg.geo = false; save(); controls(); } } else put(s, { name: n || 'Точка ' + at(v), info: 'из ссылки', c: v }); };
  via = (r.via || []).filter(Array.isArray); one(r.route ? 'to' : side, r.to, r.name); if (r.route && r.from) one('from', r.from);
  if (r.route) toast(via.length ? `Маршрут из ссылки, промежуточных точек: ${via.length}` : 'Маршрут из ссылки вставлен'); return true;
}
for (const s of ['from', 'to']) {
  $(s).oninput = () => { pick[s] = null; if (s === 'to') via = []; $('found').hidden = true; const r = link($(s).value, s); if (typeof r === 'string') step(r, true); else if (r) step(''); };
  $(s).onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); if (s === 'from') $('to').focus(); else { $('to').blur(); build(); } } };
}
$('paste').onclick = async () => {
  let t = ''; try { t = await navigator.clipboard.readText(); } catch (e) { $('to').focus(); return toast('Нажмите на поле и выберите «Вставить»'); }
  if (!t.trim()) return toast('Буфер пуст: сначала скопируйте ссылку'); const r = link(t, 'to');
  if (typeof r === 'string') return step(r, true); step(''); if (!r) { $('to').value = t.trim().slice(0, 120); pick.to = null; via = []; }
};
async function find(side) {
  const text = $(side).value.trim(); if (pick[side] && pick[side].text === text) return pick[side];
  let l; try { l = await M.geocode(text, side === 'to' && pick.from ? pick.from.c : null); } catch (e) { throw new Error(navigator.onLine ? 'Поиск адреса не отвечает. Попробуйте через минуту' : 'Нет интернета — адрес не найти'); }
  if (!l.length) throw new Error(`Не нашёл «${text}». Проверьте название или добавьте область`);
  return pick[side] = { ...l[0], text, alts: l };
}
function showFound() {
  const row = (s, t) => { const p = pick[s]; return p && (s === 'to' || !cfg.geo) ? `<div>${t}: <b>${esc(p.name)}</b>${p.info ? ', ' + esc(p.info) : ''}${p.alts && p.alts.length > 1 ? ` · <button data-alt="${s}">не то?</button>` : ''}</div><div class="alts" id="alt-${s}" hidden></div>` : ''; };
  $('found').innerHTML = row('from', 'Откуда') + row('to', 'Куда'); $('found').hidden = !$('found').innerHTML;
}
$('found').onclick = e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.alt) { const s = b.dataset.alt, el = $('alt-' + s); el.innerHTML = pick[s].alts.map((a, i) => `<button data-s="${s}" data-i="${i}">${esc(a.name)}${a.info ? ', ' + esc(a.info) : ''}</button>`).join(''); el.hidden = !el.hidden; return; }
  const s = b.dataset.s, p = pick[s]; pick[s] = { ...p.alts[b.dataset.i], text: p.text, alts: p.alts }; build();
};

/* ---------- частые маршруты ---------- */
const same = (a, b) => (!a && !b) || (a && b && M.km(a.c, b.c) < 2);
function remember(from, to) {
  const o = routes.find(r => same(r.from, from) && same(r.to, to)), s = p => p && { name: p.name, info: p.info || '', c: p.c };
  routes = routes.filter(r => r !== o); routes.unshift({ from: s(from), to: s(to), via, pin: !!(o && o.pin) }); routes.sort((a, b) => b.pin - a.pin); routes = routes.slice(0, 8); store.set('safar_routes', routes); showRoutes();
}
const title = r => `${r.from ? r.from.name : 'От меня'} → ${r.to.name}`;
function showRoutes() { $('routes').hidden = !routes.length; $('routes').innerHTML = routes.map((r, i) => `<button class="chip" data-r="${i}">${r.pin ? '★ ' : ''}${esc(title(r))}</button>`).join(''); }
function run(i) { const r = routes[i]; if (!r) return; put('to', r.to); via = r.via || []; if (r.from) put('from', r.from); else { cfg.geo = true; save(); controls(); } build(); }
$('routes').onclick = e => { const b = e.target.closest('[data-r]'); if (b) run(+b.dataset.r); };
/* закрепить и убрать — в «Избранном» */
function pinRoute(i) { routes[i].pin = !routes[i].pin; routes.sort((a, b) => b.pin - a.pin); store.set('safar_routes', routes); showRoutes(); }
function dropRoute(i) { routes.splice(i, 1); store.set('safar_routes', routes); showRoutes(); }

/* ---------- маршрут ---------- */
async function build() {
  if (busy) return; if (!$('to').value.trim()) { step('Напишите, куда едем', true); return $('to').focus(); }
  if (!cfg.geo && !$('from').value.trim()) { step('Напишите, откуда едем, или нажмите «От меня»', true); return $('from').focus(); }
  busy = true; $('go').disabled = true; stopDrive();
  try {
    let from = null, a;
    if (cfg.geo) { step('Определяю, где вы…'); a = await Karta.geo(); if (!a) throw new Error('Не вижу, где вы. Включите геолокацию и разрешите её странице — или выключите «От меня» и напишите город'); pick.from = null; }
    else { step('Ищу адрес…'); from = await find('from'); a = from.c; }
    step('Ищу адрес…'); const to = await find('to'); showFound(); step('Строю маршрут…');
    let r; try { r = await M.route([a, ...via, to.c]); } catch (e) { throw new Error(navigator.onLine ? 'Дорогу построить не вышло: между точками нет проезда или серверы заняты. Проверьте точки и попробуйте ещё раз' : 'Нет интернета — маршрут не построить'); }
    T = { from: from && { name: from.name, c: from.c }, start: a, to: { name: to.name, c: to.c }, km: r.km, min: r.min, line: M.measure(M.simplify(r.pts, .03), r.km), cur: 0, end: 0, list: [], cats: {}, t: Date.now() };
    remember(from, to); $('res').hidden = false; draw(); busy = false; await search();
  } catch (e) { step(e.message, true); } finally { busy = false; $('go').disabled = false; }
}
let ticket = 0;
async function search(next) {
  if (!T) return; const id = ++ticket, R = T, start = next ? R.end : R.cur, end = Math.min(R.km, (next ? R.end : R.cur) + cfg.fwd), old = next ? R.list : [];
  if (!Object.values(cfg.cats).some(Boolean)) { step('Включите кафе, заправки или мечети', true); return render(); }
  const cats = { ...(next ? R.cats : cfg.cats) }, join = l => { const s = new Set(old.map(p => p.id)); return [...old, ...l.filter(p => !s.has(p.id))].sort((x, y) => x.along - y.along); };
  step(`Ищу кафе, заправки и мечети: ${Math.round(start)}–${Math.round(end)} км пути…`); $('part').hidden = true;
  try {
    const r = await M.along(R.line, { start, end, side: cfg.side, cats }, l => { if (id !== ticket) return; R.list = join(l); R.end = end; R.cats = cats; render(); });
    if (id !== ticket) return; R.list = join(r.list); R.end = end; R.cats = cats; step('');
    if (r.fail) part(`Часть дороги не загрузилась (${r.fail} из ${r.parts}): список неполный.`);
    try { store.set('safar_last', R); } catch (e) { } render();
  } catch (e) { if (id !== ticket) return; step(''); render(); part(navigator.onLine ? 'Маршрут есть, а точки не загрузились: сервер карт занят.' : 'Нет интернета: точки не загрузились.', next); }
}
function part(t, next) { $('part').innerHTML = `${esc(t)}<br><button>Повторить</button>`; $('part').hidden = false; $('part').querySelector('button').onclick = () => search(next); }

/* ---------- карта ---------- */
let map, line, layer, me; const marks = {};
function draw() {
  if (!map) {
    map = Karta.make('rmap', T.line[0].c, 8);
    layer = L.markerClusterGroup({ maxClusterRadius: 38, showCoverageOnHover: false, disableClusteringAtZoom: 15, spiderfyOnMaxZoom: false, iconCreateFunction: c => L.divIcon({ className: '', html: `<div class="clu">${c.getChildCount()}</div>`, iconSize: [38, 38] }) }).addTo(map);
  }
  if (line) line.remove(); const p = T.line.map(x => x.c);
  line = L.layerGroup([L.polyline(p, { color: '#fff', weight: 9, opacity: .9 }), L.polyline(p, { color: '#1F6FD6', weight: 5 })]).addTo(map); map.invalidateSize(); map.fitBounds(L.latLngBounds(p), { padding: [24, 24], animate: false });
}
/* ---------- лента ---------- */
const EMO = { cafe: '🍽', fuel: '⛽', mosque: '🕌', hotel: '🛏', shop: '🛒' }, NL = { luk: 'Лукойл', tat: 'Татнефть', ros: 'Роснефть', gaz: 'Газпром', other: 'другая сеть' };
const open = new Set();
const vis = p => cfg.cats[p.cat] && p.along >= T.cur - .5 && (p.cat !== 'fuel' || cfg.nets[p.net in cfg.nets ? p.net : 'other']) && !(cfg.only && p.cat === 'cafe' && p.hal !== 'y');
const nav = p => { const u = Karta.nav(p.lat, p.lon); return `href="${esc(u)}"${u.startsWith('http') ? ' target="_blank" rel="noopener"' : ''}`; };
const badge = p => p.cat === 'cafe' ? `<span class="b ${p.hal}">${p.hal === 'y' ? '✔ халяль ' + (p.src || '') : '⚠ уточняйте халяль'}</span>` : p.cat === 'fuel' ? `<span class="b ${p.net}">${NL[p.net]}</span>` : p.cat === 'hotel' ? (p.hal === 'y' ? '<span class="b y">✔ халяль-кухня</span>' : '<span class="b">гостиница</span>') : p.cat === 'shop' ? '<span class="b y">✔ халяль-магазин</span>' : '<span class="b">мечеть</span>';
function render() {
  if (!T) return; const l = T.list.filter(vis), left = T.km - T.cur, h = Math.floor(T.min / 60), m = Math.round(T.min % 60);
  $('ttl').textContent = `${T.from ? T.from.name : 'От меня'} → ${T.to.name}`; const old = Date.now() - T.t > 12 * 3600e3;
  $('inf').textContent = `${Math.round(T.km)} км, около ${h ? h + ' ч ' : ''}${m} мин без пробок${T.cur > 1 ? ` · осталось ${Math.round(left)} км` : ''}${old ? ' · поиск от ' + new Date(T.t).toLocaleDateString('ru', { day: 'numeric', month: 'long' }) : ''}`;
  const u = Karta.nav(...T.to.c); $('navAll').href = u; if (u.startsWith('http')) { $('navAll').target = '_blank'; $('navAll').rel = 'noopener'; }
  const n = c => l.filter(p => p.cat === c).length, y = l.filter(p => p.hal === 'y').length;
  $('cnt').textContent = l.length ? `Ближайшие ${Math.round(T.end - T.cur)} км: кафе ${n('cafe')}${n('cafe') ? ` (халяль заявлен у ${y})` : ''}, заправок ${n('fuel')}, мечетей ${n('mosque')}` : '';
  /* по 10 км: из каждого вида показываем до 3 лучших, остальное — по кнопке */
  const g = new Map(); l.forEach(p => { const k = Math.floor(p.along / 10); g.has(k) || g.set(k, []); g.get(k).push(p); });
  $('spine').innerHTML = l.length ? [...g].map(([k, a]) => {
    const top = open.has(k) ? a : a.filter(p => a.filter(q => q.cat === p.cat).sort((x, z) => rank(x) - rank(z)).indexOf(p) < 3), rest = a.length - top.length;
    return top.map(card).join('') + (rest ? `<button class="btn wide rest" data-open="${k}">Ещё ${rest} на этом участке (${k * 10}–${k * 10 + 10} км)</button>` : '');
  }).join('') : $('step').hidden ? '<div class="empty"><b>На этом участке ничего не нашлось</b>Увеличьте «вперёд» или «в сторону» в настройках, снимите фильтры или ищите дальше по дороге.</div>' : '';
  $('more').hidden = !(T.end && T.end < T.km - 1); $('more').textContent = `Искать дальше: ещё ${Math.round(Math.min(cfg.fwd, T.km - T.end))} км`;
  fuelBox(); if (!map) return; layer.clearLayers(); layer.addLayers(l.map(p => marks[p.id] = L.marker([p.lat, p.lon], { title: p.name, icon: L.divIcon({ className: '', iconSize: [0, 0], html: `<div class="pin" style="--c:${p.cat === 'mosque' ? '#0B3A44' : p.hal === 'y' ? '#157A51' : p.hal === 'q' ? '#F0A93C' : '#30474D'};--f:${p.hal === 'q' ? '#06242B' : '#fff'}">${EMO[p.cat]}</div>` }) }).bindPopup(() => `<b>${esc(p.name)}</b><br>${badge(p)}<br>${p.hours ? '🕐 ' + esc(p.hours) + '<br>' : ''}<div class="pbtns"><a ${nav(p)}>🧭 Навигатор</a></div>`)));
}
const rank = p => (p.hal === 'y' ? 0 : p.cat === 'fuel' && !['luk', 'tat', 'ros'].includes(p.net) ? 50 : p.hal === 'q' ? 50 : 0) + p.side;
/* сохранённые точки храним целиком: они нужны и без маршрута, и без интернета */
let fav = store.get('safar_fav', []); const isFav = p => fav.some(x => x.id === p.id);
const heart = p => `<button class="fav${isFav(p) ? ' on' : ''}" data-a="fav" aria-label="В избранное" aria-pressed="${isFav(p)}">${isFav(p) ? '♥' : '♡'}</button>`;
function flip(p) {
  const on = !isFav(p); if (on) { const { id, cat, name, lat, lon, addr, phone, hours, net, hal, src } = p; fav.unshift({ id, cat, name, lat, lon, addr, phone, hours, net, hal, src }); } else fav = fav.filter(x => x.id !== p.id);
  store.set('safar_fav', fav); toast(on ? '♥ В избранном' : 'Убрал из избранного');
  document.querySelectorAll(`[data-id="${p.id}"] .fav`).forEach(x => { x.classList.toggle('on', on); x.textContent = on ? '♥' : '♡'; x.setAttribute('aria-pressed', on); }); return on;
}
const share = p => Karta.share(p.name, `${EMO[p.cat]} ${p.name}${p.addr ? ' — ' + p.addr : ''}`, `https://yandex.ru/maps/?pt=${p.lon},${p.lat}&z=17`, toast);
const rev = p => `target="_blank" rel="noopener" href="${esc(Karta.org(p.name.replace(' без названия', ''), p.lat, p.lon))}"`, tel = p => 'tel:' + esc(p.phone.replace(/[^+\d]/g, ''));
function card(p) {
  const on = !!visited[p.id];
  return `<div class="stop" data-id="${esc(p.id)}"><div class="kmc">${Math.max(0, Math.round(p.along - T.cur))}<small>км</small></div><div class="card"><div class="ctop"><div class="nm">${EMO[p.cat]} ${esc(p.name)}</div><button class="fav was${on ? ' on' : ''}" data-a="was" aria-label="Были тут" aria-pressed="${on}">${on ? '★' : '☆'}</button>${heart(p)}</div>
    <div class="tags">${badge(p)}${on ? '<span class="b">★ были тут</span>' : ''}</div><div class="meta">${p.side < .15 ? 'у самой дороги' : `в сторону ${Karta.dist(p.side)}`}${p.addr ? ' · ' + esc(p.addr) : ''}${p.hours ? '<br>🕐 ' + esc(p.hours) : ''}</div>
    <div class="btns" style="--n:${p.phone ? 2 : 1}"><a class="btn nav" ${nav(p)}>🧭 Навигатор</a><a class="btn" ${rev(p)}>Отзывы</a>${p.phone ? `<a class="btn" href="${tel(p)}" aria-label="Позвонить">📞</a>` : ''}<button class="btn" data-a="share" aria-label="Поделиться">↗</button></div></div></div>`;
}
/* окно сохранённой точки — открывается из «Избранного» */
function openPoint(p) {
  const full = Put.find(p.id); if (full) return Put.open(full); // место из нашей базы: там чек, меню и отзывы
  App.sheet(`<div class="shead"><h3>${EMO[p.cat]} ${esc(p.name)}</h3><button class="close" data-x aria-label="Закрыть">✕</button></div>
    <div class="tags">${badge(p)}${visited[p.id] ? '<span class="b">★ были тут</span>' : ''}</div>${p.hours ? `<div class="hours">🕐 ${esc(p.hours)}</div>` : ''}${p.addr ? `<div class="meta">${esc(p.addr)}</div>` : ''}
    <div class="sbtns"><a class="btn nav wide" ${nav(p)}>🧭 Навигатор</a><a class="btn wide" ${rev(p)}>Яндекс: отзывы, фото</a>${p.phone ? `<a class="btn wide" href="${tel(p)}">📞 ${esc(p.phone)}</a>` : ''}
      <button class="btn" data-f>${isFav(p) ? '♥ В избранном' : '♡ В избранное'}</button><button class="btn" data-share>↗ Поделиться</button></div>`, s => {
    s.querySelector('[data-f]').onclick = e => { e.target.textContent = flip(p) ? '♥ В избранном' : '♡ В избранное'; }; s.querySelector('[data-share]').onclick = () => share(p);
  });
}
$('spine').onclick = e => {
  const o = e.target.closest('[data-open]'); if (o) { open.add(+o.dataset.open); return render(); }
  const b = e.target.closest('[data-a]'); if (!b) return; const p = T.list.find(x => x.id === b.closest('.stop').dataset.id);
  if (b.dataset.a === 'share') return share(p); if (b.dataset.a === 'fav') return flip(p);
  if (visited[p.id]) delete visited[p.id]; else visited[p.id] = 1; store.set('safar_visited', visited); toast(visited[p.id] ? '★ Отметил: были тут' : 'Отметку снял'); render();
};
function fuelBox() {
  const b = $('fuelbox'); b.hidden = !(cfg.cats.fuel && T.cats.fuel && T.end > T.cur); if (b.hidden) return;
  let mine = ['luk', 'tat', 'ros'].filter(k => cfg.nets[k]); const any = !mine.length; if (any) mine = Object.keys(NL);
  const f = M.fuel(T.list, T.cur, T.end, cfg.fuel, mine), w = any ? '' : 'ваша ', nm = p => p.name === NL[p.net] || p.net === 'other' ? p.name : `${p.name} (${NL[p.net]})`; b.className = 'fuelbox ' + f.s;
  b.textContent = f.s === 'red' ? `⛽ Внимание: ближайшие ${f.km} км ${any ? 'заправок' : 'ваших заправок'} на карте нет.${f.near ? ` Другая — ${f.near.name}, ${inKm(f.at)}.` : ' Заправьтесь заранее.'}`
    : f.s === 'last' ? `⛽ На запасе ${cfg.fuel} км последняя ${w}заправка — ${nm(f.p)}, ${inKm(f.at)}. ${f.next ? `Следующая — через ${f.next} км, до неё не хватит.` : 'Дальше на найденном участке их нет.'}` : `⛽ Ближайшая ${w}заправка — ${nm(f.p)}, ${inKm(f.at)}.`;
}
$('more').onclick = () => search(true);
$('go').onclick = build;

/* ---------- «Я в пути»: пока страница открыта, считает от вас и сама ищет дальше ---------- */
let watch = null, lock = null, off = 0, said = new Set(), lastCur = -9, last = null;
function stopDrive() { if (watch !== null) navigator.geolocation.clearWatch(watch); watch = null; if (lock) lock.release().catch(() => { }); lock = null; $('drive').setAttribute('aria-pressed', false); $('drive').textContent = '🚗 Я в пути'; }
async function awake() { try { lock = await navigator.wakeLock.request('screen'); } catch (e) { } }
$('drive').onclick = () => {
  if (watch !== null) { stopDrive(); return toast('Слежение выключено'); }
  if (!navigator.geolocation) return toast('Телефон не даёт геолокацию'); off = 0; lastCur = -9; $('drive').setAttribute('aria-pressed', true); $('drive').textContent = '⏹ Остановить';
  toast('Считаю километры от вас. Держите приложение открытым'); awake();
  watch = navigator.geolocation.watchPosition(g => moved([g.coords.latitude, g.coords.longitude]), e => { if (e.code === 1) { stopDrive(); toast('Геолокация запрещена — разрешите её этой странице'); } }, { enableHighAccuracy: true, maximumAge: 5000 });
};
document.addEventListener('visibilitychange', () => { if (!document.hidden && watch !== null) awake(); });
function moved(c) {
  if (!me) me = L.marker(c, { icon: L.divIcon({ className: '', html: '<div class="me"></div>', iconSize: [20, 20] }), interactive: false }).addTo(map); me.setLatLng(c);
  const r = M.project(T.line, c, Math.max(0, T.cur - 5));
  if (r.side > 3) { if (++off === 3) { step('Вы далеко от маршрута. Чтобы построить его от вас, включите «От меня» и нажмите «Построить маршрут».', true); } return; }
  if (off >= 3) step(''); off = 0; T.cur = r.along;
  const p = T.list.find(p => vis(p) && p.along > T.cur && p.along - T.cur < 5 && !said.has(p.id) && (p.hal === 'y' || (p.cat === 'fuel' && ['luk', 'tat', 'ros'].includes(p.net))));
  if (p) { said.add(p.id); toast(`${p.along - T.cur < 1 ? 'Совсем рядом' : `Через ${Math.round(p.along - T.cur)} км`} — ${p.name}`); if (navigator.vibrate) navigator.vibrate(200); }
  if (Math.abs(T.cur - lastCur) > .7) { lastCur = T.cur; render(); last = c; if (App.view() === 'doroga') map.setView(c, Math.max(map.getZoom(), 11), { animate: false }); }
  if ($('step').hidden && $('part').hidden && T.end < T.km - 1 && T.end - T.cur < cfg.fwd / 2) search(true);
}

$('deepBtn').onclick = async () => {
  const c = $('deepCity').value.trim(); if (!c) return toast('Введите город');
  const q = `Составь полный список халяль-кафе и ресторанов в городе ${c}, донер и шаурма тоже подходят. Изучи не только карты, но и соцсети заведений, местные гиды и отзывы. Для каждого места: название, адрес, кухня, рейтинг и число отзывов с источником, режим работы, телефон, ссылка на Яндекс Карты и где именно написано, что это халяль. Если подтверждения нет — так и напиши. В конце — топ-3 для семьи с детьми.`;
  try { await navigator.clipboard.writeText(q); toast('Запрос скопирован — отправьте его Claude'); } catch (e) { prompt('Скопируйте запрос:', q); }
};

/* ---------- запуск ---------- */
controls(); showRoutes(); App.bigMap($('rmapwrap'), () => map);
const saved = App.shared ? null : store.get('safar_last', null); if (saved && saved.line && saved.list) { T = saved; $('res').hidden = false; render(); }
App.enter.doroga = () => { if (!T) return; if (!map) { draw(); render(); } else { map.invalidateSize(); if (watch !== null && last) map.setView(last, map.getZoom(), { animate: false }); } };
if (App.shared) { const r = link(App.shared, 'to'); if (typeof r === 'string') step(r, true); else if (!r) $('to').value = App.shared.split('\n').pop().slice(0, 120); }
return { routes: () => routes, title, run, pinRoute, dropRoute, favs: () => fav, open: openPoint, flip, heart, isFav, badge, EMO };
})();
