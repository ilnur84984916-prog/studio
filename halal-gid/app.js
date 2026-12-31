/* Оболочка приложения: три раздела с меню внизу, окно места, карта на весь экран, кнопка «Назад», всплывающая строка */
const App = (() => {
  const $ = id => document.getElementById(id), VIEWS = ['mesta', 'doroga', 'izbrannoe'], enter = {}, pos = {};
  const base = location.pathname, sp = new URLSearchParams(location.search), shared = [sp.get('title'), sp.get('text'), sp.get('url')].filter(Boolean).join('\n');
  let cur = null, after = null, big = null, tt;
  const toast = t => { const e = $('toast'); e.textContent = t; e.classList.add('show'); clearTimeout(tt); tt = setTimeout(() => e.classList.remove('show'), 3600); };
  const isOpen = () => $('overlay').classList.contains('open');

  /* ---------- разделы ---------- */
  function apply(v) {
    if (cur) pos[cur] = scrollY; cur = v;
    VIEWS.forEach(x => { $('v-' + x).hidden = x !== v; });
    document.querySelectorAll('#dock button').forEach(b => b.dataset.v === v ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
    scrollTo(0, pos[v] || 0); if (enter[v]) enter[v]();
  }
  /* в истории не больше двух записей: «Места» снизу, другой раздел сверху — «Назад» ведёт в «Места», потом закрывает приложение */
  function go(v, then) {
    if (v !== cur) { history[history.state && history.state.d ? 'replaceState' : 'pushState']({ v, d: 1 }, '', v === 'mesta' ? base : '#' + v); apply(v); }
    else if (!then) scrollTo({ top: 0, behavior: 'smooth' });
    if (then) then();
  }
  $('dock').onclick = e => { const b = e.target.closest('button'); if (b) go(b.dataset.v); };

  /* ---------- окно места ---------- */
  function sheet(html, bind) {
    $('sheet').innerHTML = html; $('sheet').scrollTop = 0; if (bind) bind($('sheet')); if (isOpen()) return;
    history.pushState({ ...history.state, s: 1 }, ''); $('overlay').classList.add('open'); document.body.style.overflow = 'hidden';
  }
  const close = then => { after = then || null; history.back(); };
  $('overlay').onclick = e => { if (e.target.id === 'overlay' || e.target.closest('[data-x]')) close(); };

  /* ---------- карта на весь экран ---------- */
  function setBig(b, on) { b.wrap.classList.toggle('big', on); const x = b.wrap.querySelector('.mapbtn'); x.textContent = on ? '✕' : '⤢'; x.setAttribute('aria-label', on ? 'Свернуть карту' : 'Развернуть карту'); big = on ? b : null; b.map().invalidateSize(); }
  function bigMap(wrap, map) { const b = { wrap, map }; wrap.querySelector('.mapbtn').onclick = () => { if (big) return history.back(); history.pushState({ ...history.state, m: 1 }, ''); setBig(b, true); }; }

  /* ---------- «Назад» ---------- */
  addEventListener('popstate', () => {
    const s = history.state; let done = false;
    if (!s) { const h = location.hash.slice(1); history.replaceState({ v: cur, d: 1 }, '', cur === 'mesta' ? base : '#' + cur); if (VIEWS.includes(h)) go(h); else if (h && api.place) api.place(h); return; }
    if (isOpen() && !s.s) { $('overlay').classList.remove('open'); document.body.style.overflow = ''; done = true; if (cur === 'izbrannoe') enter.izbrannoe(); }
    if (big && !s.m) { setBig(big, false); done = true; }
    if (s.v !== cur) { apply(s.v); done = true; }
    const f = after; after = null; if (f) return f();
    if (!done) history.back(); // пустая запись — не заставляем нажимать «Назад» дважды
  });
  addEventListener('keydown', e => { if (e.key === 'Escape' && (isOpen() || big)) history.back(); });

  function start() {
    const s = history.state, h = location.hash.slice(1); let v = shared ? 'doroga' : VIEWS.includes(h) ? h : 'mesta';
    if (s && 'd' in s) history.replaceState({ v, d: s.d }, '', v === 'mesta' ? base : '#' + v);
    else { history.replaceState({ v: 'mesta', d: 0 }, '', base); if (v !== 'mesta') history.pushState({ v, d: 1 }, '', '#' + v); }
    Karta.install($('install')); apply(v); if (v === 'mesta' && h && api.place) api.place(h);
  }
  const api = { $, toast, go, sheet, close, bigMap, enter, start, shared, base, view: () => cur, sheetOpen: isOpen, place: null };
  return api;
})();
