/* Оболочка приложения: три вида, разделы и меню, окно места, карта на весь экран, кнопка «Назад», всплывающая строка */
const App = (() => {
  const $ = id => document.getElementById(id), VIEWS = ['put', 'karta', 'gorod', 'nochleg', 'mesta', 'doroga', 'izbrannoe'], enter = {}, pos = {};
  const base = location.pathname, sp = new URLSearchParams(location.search), shared = [sp.get('title'), sp.get('text'), sp.get('url')].filter(Boolean).join('\n');

  /* ---------- вид: 1 «Дорога», 2 «Карта», 3 «Плитки» ---------- */
  const LOOKS = { 1: 'Дорога', 2: 'Карта', 3: 'Плитки' }, BG = { 1: '#F3E9D6', 2: '#0B2A33', 3: '#F3FAF9' };
  let look = +sp.get('vid') || 0; try { if (LOOKS[look]) localStorage.setItem('hg_look', look); else look = +localStorage.getItem('hg_look') || 1; } catch (e) { } if (!LOOKS[look]) look = 1;
  document.documentElement.dataset.look = look; document.querySelector('meta[name=theme-color]').content = BG[look];
  const HOME = look === 2 ? 'karta' : 'put';

  /* значки: Material Icons (Apache 2.0), мечеть — своя */
  const IC = {
    eat: 'M11 9H9V2H7v7H5V2H3v7c0 2.12 1.66 3.84 3.75 3.97V22h2.5v-9.03C11.34 12.84 13 11.12 13 9V2h-2v7zm5-3v8h2.5v8H21V2c-2.76 0-5 2.24-5 4z',
    bed: 'M7 13c1.66 0 3-1.34 3-3S8.66 7 7 7s-3 1.34-3 3 1.34 3 3 3zm12-6h-8v7H3V5H1v15h2v-3h18v3h2v-9c0-2.21-1.79-4-4-4z',
    fuel: 'M19.77 7.23l.01-.01-3.72-3.72L15 4.56l2.11 2.11c-.94.36-1.61 1.26-1.61 2.33 0 1.38 1.12 2.5 2.5 2.5.36 0 .69-.08 1-.21v7.21c0 .55-.45 1-1 1s-1-.45-1-1V14c0-1.1-.9-2-2-2h-1V5c0-1.1-.9-2-2-2H6c-1.1 0-2 .9-2 2v16h10v-7.5h1.5v5c0 1.38 1.12 2.5 2.5 2.5s2.5-1.12 2.5-2.5V9c0-.69-.28-1.32-.73-1.77zM12 10H6V5h6v5zm6 0c-.55 0-1-.45-1-1s.45-1 1-1 1 .45 1 1-.45 1-1 1z',
    mosque: 'M13 2.5c-.4 1.9-5 3.6-5 7 0 .9.3 1.6.7 2.2h8.6c.4-.6.7-1.3.7-2.2 0-3.400-4.600-5.100-5-7zM4 4.500C3.300 5.400 2.500 6.100 2.500 7.200V21H5.500V7.200C5.500 6.100 4.700 5.400 4 4.500zM7 13v8h4v-3.200c0-1.200.9-2.100 2-2.100s2 .9 2 2.100V21h6.500v-8H7z',
    basket: 'M17.21 9l-4.38-6.56c-.19-.28-.51-.42-.83-.42-.32 0-.64.14-.83.43L6.79 9H2c-.55 0-1 .45-1 1 0 .09.01.18.04.27l2.54 9.27c.23.84 1 1.46 1.92 1.46h13c.92 0 1.69-.62 1.93-1.46l2.54-9.27L23 10c0-.55-.45-1-1-1h-4.79zM9 9l3-4.4L15 9H9zm3 8c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2z',
    home: 'M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z', land: 'M14 6l-3.75 5 2.85 3.8-1.6 1.2C9.81 13.75 7 10 7 10l-6 8h22L14 6z',
    map: 'M20.5 3l-.16.03L15 5.1 9 3 3.36 4.9c-.21.07-.36.25-.36.48V20.5c0 .28.22.5.5.5l.16-.03L9 18.9l6 2.1 5.64-1.9c.21-.07.36-.25.36-.48V3.5c0-.28-.22-.5-.5-.5zM15 19l-6-2.11V5l6 2.11V19z',
    pin: 'M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z',
    car: 'M18.92 6.01C18.72 5.42 18.16 5 17.5 5h-11c-.66 0-1.21.42-1.42 1.01L3 12v8c0 .55.45 1 1 1h1c.55 0 1-.45 1-1v-1h12v1c0 .55.45 1 1 1h1c.55 0 1-.45 1-1v-8l-2.08-5.99zM6.5 16c-.83 0-1.5-.67-1.5-1.5S5.67 13 6.5 13s1.5.67 1.5 1.5S7.33 16 6.5 16zm11 0c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-.67 1.5-1.5 1.5zM5 11l1.5-4.5h11L19 11H5z',
    heart: 'M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z',
    route: 'M19 15.18V7c0-2.21-1.79-4-4-4s-4 1.79-4 4v10c0 1.100-.9 2-2 2s-2-.9-2-2V8.820C8.160 8.400 9 7.300 9 6c0-1.660-1.340-3-3-3S3 4.340 3 6c0 1.300.840 2.400 2 2.820V17c0 2.210 1.790 4 4 4s4-1.790 4-4V7c0-1.100.9-2 2-2s2 .9 2 2v8.180A2.996 2.996 0 0 0 18 21a2.996 2.996 0 0 0 1-5.820z',
    nav: 'M21 3L3 10.53v.98l6.84 2.65L12.48 21h.98L21 3z', back: 'M20 11H7.830l5.590-5.590L12 4l-8 8 8 8 1.410-1.410L7.830 13H20v-2z', ext: 'M19 19H5V5h7V3H5c-1.11 0-2 .9-2 2v14c0 1.100.890 2 2 2h14c1.100 0 2-.9 2-2v-7h-2v7zM14 3v2h3.590l-9.830 9.830 1.410 1.410L19 6.410V10h2V3h-7z',
    wallet: 'M21 18v1c0 1.100-.9 2-2 2H5c-1.110 0-2-.9-2-2V5c0-1.100.890-2 2-2h14c1.100 0 2 .9 2 2v1h-9c-1.110 0-2 .9-2 2v8c0 1.100.890 2 2 2h9zm-9-2h10V8H12v8zm4-2.500c-.830 0-1.500-.670-1.500-1.500s.670-1.500 1.500-1.500 1.500.670 1.500 1.500-.670 1.500-1.500 1.500z',
    geo: 'M12 8c-2.210 0-4 1.790-4 4s1.790 4 4 4 4-1.790 4-4-1.790-4-4-4zm8.940 3c-.460-4.170-3.770-7.480-7.940-7.940V1h-2v2.060C6.830 3.520 3.520 6.830 3.060 11H1v2h2.060c.460 4.170 3.770 7.480 7.940 7.940V23h2v-2.060c4.170-.460 7.480-3.770 7.940-7.940H23v-2h-2.060zM12 19c-3.870 0-7-3.130-7-7s3.130-7 7-7 7 3.130 7 7-3.130 7-7 7z',
    big: 'M7 14H5v5h5v-2H7v-3zm-2-4h2V7h3V5H5v5zm12 7h-3v2h5v-5h-2v3zM14 5v2h3v3h2V5h-5z', x: 'M19 6.410L17.590 5 12 10.590 6.410 5 5 6.410 10.590 12 5 17.590 6.410 19 12 13.410 17.590 19 19 17.590 13.410 12z',
  };
  const icon = n => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${IC[n]}"/></svg>`;
  document.querySelectorAll('[data-ic]').forEach(e => e.insertAdjacentHTML('afterbegin', icon(e.dataset.ic)));
  const DOCK = { 1: [['put', 'route', 'Маршрут'], ['gorod', 'pin', 'Места'], ['nochleg', 'bed', 'Ночлег'], ['izbrannoe', 'heart', 'Избранное']], 2: [], 3: [['put', 'home', 'Главная'], ['karta', 'map', 'Карта'], ['izbrannoe', 'heart', 'Избранное']] }[look];
  $('dock').innerHTML = DOCK.map(([v, i, t]) => `<button data-v="${v}">${icon(i)}${t}</button>`).join(''); $('dock').style.setProperty('--n', DOCK.length || 1); $('dock').hidden = !DOCK.length;
  /* под каким пунктом меню живёт раздел, которого в меню нет */
  const UNDER = { mesta: look === 1 ? 'gorod' : 'put', gorod: 'put', nochleg: 'put', doroga: 'put', karta: 'put' };
  document.querySelectorAll('.looks').forEach(e => { e.innerHTML = '<span>Вид</span>' + Object.entries(LOOKS).map(([k, t]) => `<button data-look="${k}" aria-pressed="${+k === look}">${t}</button>`).join(''); });
  document.addEventListener('click', e => { const b = e.target.closest('[data-look]'); if (b && b.tagName === 'BUTTON' && +b.dataset.look !== look) { try { localStorage.setItem('hg_look', b.dataset.look); } catch (x) { } location.replace(base + '?vid=' + b.dataset.look); } const g = e.target.closest('[data-goto]'); if (g) go(g.dataset.goto); if (e.target.closest('[data-home]')) go(HOME); });

  let cur = null, after = null, big = null, tt;
  const toast = t => { const e = $('toast'); e.textContent = t; e.classList.add('show'); clearTimeout(tt); tt = setTimeout(() => e.classList.remove('show'), 3600); };
  const isOpen = () => $('overlay').classList.contains('open');

  /* ---------- разделы ---------- */
  function apply(v) {
    if (cur) pos[cur] = scrollY; cur = v; document.body.dataset.view = v;
    VIEWS.forEach(x => { $('v-' + x).hidden = x !== v; }); const d = DOCK.some(x => x[0] === v) ? v : UNDER[v];
    document.querySelectorAll('#dock button').forEach(b => b.dataset.v === d ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
    scrollTo(0, pos[v] || 0); if (enter[v]) enter[v]();
  }
  const url = v => v === HOME ? base : '#' + v;
  /* в истории не больше двух записей: главный экран снизу, другой раздел сверху — «Назад» ведёт на главный, потом закрывает приложение */
  function go(v, then) {
    if (v !== cur) { history[history.state && history.state.d ? 'replaceState' : 'pushState']({ v, d: 1 }, '', url(v)); apply(v); }
    else if (!then) scrollTo({ top: 0, behavior: 'smooth' });
    if (then) then();
  }
  $('dock').onclick = e => { const b = e.target.closest('button'); if (b) go(b.dataset.v); };

  /* ---------- окно места ---------- */
  function sheet(html, bind) {
    $('sheet').innerHTML = html; $('sheet').onclick = null; $('sheet').scrollTop = 0; if (bind) bind($('sheet')); if (isOpen()) return;
    history.pushState({ ...history.state, s: 1 }, ''); $('overlay').classList.add('open'); document.body.style.overflow = 'hidden';
  }
  const close = then => { after = then || null; history.back(); };
  $('overlay').onclick = e => { if (e.target.id === 'overlay' || e.target.closest('[data-x]')) close(); };

  /* ---------- меню кафе с ценами (menu.js): главное — сразу, остальное — по нажатию ---------- */
  const TOP = { 'Супы': 2, 'Горячее': 2, 'Плов и рис': 1, 'Мангал и кебабы': 2, 'Шаурма и донер': 2, 'Пиде и лепёшки': 1, 'Салаты и закуски': 1 };
  const menuOf = id => typeof MENU === 'undefined' ? null : MENU[id] || null, dishes = m => m.m.reduce((s, x) => s + x[1].length, 0);
  function menu(id) {
    const m = menuOf(id); if (!m) return ''; const e = Karta.esc, all = dishes(m), line = x => `<div><span>${e(x[0])}</span><b>${e(x[1])} ${m.c}</b></div>`;
    const ital = m.m[0][0] === 'Паста', top = m.m.flatMap(([k, l]) => l.slice(0, k === 'Паста' ? (ital ? 4 : 0) : k === 'Пицца' ? (ital ? 3 : 1) : TOP[k] || 0)), d = new Date(m.d).toLocaleDateString('ru', { day: 'numeric', month: 'long', year: 'numeric' });
    return `<h4>Меню <small>${e(m.s)}, ${d}</small></h4><div class="menu top">${top.map(line).join('')}</div>
      ${all > top.length ? `<details class="full"><summary>Показать всё: ${all} ${App.plural(all, 'блюдо', 'блюда', 'блюд')}</summary>${m.m.map(([k, l]) => `<h5>${e(k)}</h5><div class="menu">${l.map(line).join('')}</div>`).join('')}</details>` : ''}
      <p class="meta small">${m.n ? e(m.n) + ' ' : ''}${/доставк/.test(m.s) ? 'Это цены доставки, в зале могут отличаться. ' : ''}${m.h ? `Часы на Wolt: ${e(m.h)}. ` : ''}${m.a ? 'В меню есть алкоголь. ' : ''}<a href="${e(m.u)}" target="_blank" rel="noopener">Открыть источник</a></p>`;
  }
  const plural = (n, a, b, c) => n % 10 === 1 && n % 100 !== 11 ? a : n % 10 > 1 && n % 10 < 5 && (n % 100 < 11 || n % 100 > 14) ? b : c;

  /* ---------- карта на весь экран ---------- */
  function setBig(b, on) { b.wrap.classList.toggle('big', on); const x = b.wrap.querySelector('.mapbtn'); x.innerHTML = icon(on ? 'x' : 'big'); x.setAttribute('aria-label', on ? 'Свернуть карту' : 'Развернуть карту'); big = on ? b : null; b.map().invalidateSize(); }
  function bigMap(wrap, map) { const b = { wrap, map }, x = wrap.querySelector('.mapbtn'); x.innerHTML = icon('big'); x.onclick = () => { if (big) return history.back(); history.pushState({ ...history.state, m: 1 }, ''); setBig(b, true); }; }

  /* ---------- «Назад» ---------- */
  addEventListener('popstate', () => {
    const s = history.state; let done = false;
    if (!s) { const h = location.hash.slice(1); history.replaceState({ v: cur, d: 1 }, '', url(cur)); if (VIEWS.includes(h)) go(h); else if (h && api.place) api.place(h); return; }
    if (isOpen() && !s.s) { $('overlay').classList.remove('open'); document.body.style.overflow = ''; done = true; if (cur === 'izbrannoe') enter.izbrannoe(); }
    if (big && !s.m) { setBig(big, false); done = true; }
    if (s.v !== cur) { apply(s.v); done = true; }
    const f = after; after = null; if (f) return f();
    if (!done) history.back(); // пустая запись — не заставляем нажимать «Назад» дважды
  });
  addEventListener('keydown', e => { if (e.key === 'Escape' && (isOpen() || big)) history.back(); });

  function start() {
    const s = history.state, h = location.hash.slice(1); let v = shared ? 'doroga' : VIEWS.includes(h) ? h : HOME;
    if (s && 'd' in s) history.replaceState({ v, d: s.d }, '', url(v));
    else { history.replaceState({ v: HOME, d: 0 }, '', base); if (v !== HOME) history.pushState({ v, d: 1 }, '', '#' + v); }
    Karta.install([...document.querySelectorAll('.inst')]); apply(v); if (v === HOME && h && !VIEWS.includes(h) && api.place) api.place(h);
  }
  const api = { $, menu, menuOf, plural, toast, go, sheet, close, bigMap, enter, start, shared, base, look, icon, HOME, view: () => cur, sheetOpen: isOpen, place: null };
  return api;
})();
