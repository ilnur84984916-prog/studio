/* История действий: какие экраны открывали, что нажимали и искали, где ошиблось и сколько ждали. Нужна, чтобы видеть, где сайт неудобен.
   PIN и тексты ответов сюда не попадают. Одна запись на посещение; уходит пачкой — когда сайт свернули или накопилось. */
(() => {
  const KEY = 'kuhnya.istoriya', PACK = 40, MAX = 300, IDLE = 30 * 60e3, SHORT = 48;
  let s = null, busy = false, off = false;
  const on = () => !off && K.store.source?.log, disk = () => K.store.disk();
  const cut = t => String(t ?? '').replace(/\s+/g, ' ').trim().slice(0, SHORT);
  const read = () => { try { return JSON.parse(disk().getItem(KEY)) || []; } catch (e) { return []; } };
  /* неотправленное ждёт в браузере до следующего открытия */
  const keep = () => { try { const w = read().filter(x => x.id !== s?.id && x.me === K.store.source.me).slice(-4); if (s && s.sent < s.data.шаги.length) w.push({ id: s.id, me: K.store.source.me, data: s.data }); w.length ? disk().setItem(KEY, JSON.stringify(w)) : disk().removeItem(KEY); } catch (e) { /* не поместилось */ } };

  const browser = () => { const u = navigator.userAgent, b = /(YaBrowser|Edg|SamsungBrowser|Firefox|Chrome|Version)\/(\d+)/.exec(u), o = /Android [\d.]+|iPhone OS [\d_]+|Windows|Mac OS|Linux/.exec(u); return `${b ? b[1] + ' ' + b[2] : 'другой'} · ${o ? o[0] : ''}`; };
  const begin = () => {
    const d = new Date();
    s = { id: `i_${K.iso(d).replace(/-/g, '')}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`, t0: Date.now(), last: Date.now(), sent: 0,
      data: { с: d.toISOString(), по: d.toISOString(), версия: K.VER, экран: `${innerWidth}×${innerHeight}`, приложение: K.isApp(), тема: K.dark() ? 'тёмная' : 'светлая', браузер: browser(), шаги: [] } };
  };
  /* шаг: [секунда от начала, что сделал, над чем, ещё] */
  K.log = (what, about = '', more = '') => {
    if (!on()) return;
    if (!s || Date.now() - s.last > IDLE || s.data.шаги.length >= MAX) { if (s) send(); begin(); }
    s.last = Date.now(); s.data.по = new Date().toISOString();
    const step = [Math.round((s.last - s.t0) / 1000), what, cut(about)]; if (more !== '') step.push(cut(more));
    s.data.шаги.push(step); keep();
    if (s.data.шаги.length - s.sent >= PACK) send();
  };

  const send = async leaving => {
    if (!on() || !s || busy || s.sent >= s.data.шаги.length) return;
    const me = s, n = me.data.шаги.length, src = K.store.source; busy = true;
    try { await src.log(me.id, me.data, leaving); me.sent = Math.max(me.sent, n); if (K.store.source === src) keep(); } catch (e) { if (e.code === 'prava' || e.code === 'full' || e.code === 'pin') off = true; } finally { busy = false; }
  };
  /* с прошлого раза могло остаться неотправленное; под тем же номером запись не задвоится */
  const rest = async () => {
    for (const x of read()) {
      if (x.id === s?.id || x.me !== K.store.source?.me) continue;
      try { await K.store.source.log(x.id, x.data); disk().setItem(KEY, JSON.stringify(read().filter(q => q.id !== x.id))); } catch (e) { return; }
    }
  };
  K.logStart = () => { off = false; if (on()) setTimeout(() => on() && rest(), 6000); setTimeout(() => send(), 20e3); }; // через 20 с — первая отметка: видно, какая версия открыта, даже если приложение сразу смахнули
  K.logEnd = () => { K.log('вышел'); send(true); s = null; try { disk().removeItem(KEY); } catch (e) { /* нечего */ } };

  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') { K.log('свернул'); send(true); } else if (s) K.log('вернулся'); });
  addEventListener('pagehide', () => send(true));

  document.addEventListener('click', e => {
    const t = e.target; if (!(t instanceof Element) || t.closest('#login') || t.closest('input,select,textarea,label')) return;
    const el = t.closest('a,button,summary,[data-row]');
    /* «мимо» — нажатие там, где ничего не происходит: человек ждал, что нажмётся */
    if (el) K.log('нажал', el.dataset.n || el.getAttribute('aria-label') || el.querySelector('b,.nm')?.textContent || el.textContent, el.dataset.act || el.getAttribute('href') || el.dataset.row || '');
    else if (!t.closest('.plate') && !String(getSelection())) K.log('мимо', t.closest('h1,h2,h3,b,p,span,td,i,svg')?.textContent || '', (t.closest('[class]')?.getAttribute('class') || t.tagName));
  }, true);
  document.addEventListener('change', e => { const t = e.target; if (t.matches?.('select[data-input], input[type=range][data-input], input[type=checkbox][data-input]')) K.log('выбрал', t.closest('label')?.querySelector('span')?.textContent || t.getAttribute('aria-label') || t.dataset.input, t.type === 'checkbox' ? (t.checked ? 'да' : 'нет') : t.selectedOptions?.[0]?.textContent ?? t.value); });
  let wait; document.addEventListener('input', e => { const t = e.target; if (t.type !== 'search') return; clearTimeout(wait); wait = setTimeout(() => t.value.trim() && K.log('ищет', t.value, K.has(K.found) ? 'нашлось ' + K.found : ''), 1200); });
  const bad = t => { K.log('ошибка', String(t).slice(0, 48), String(t).slice(48, 96)); setTimeout(send, 2000); };
  addEventListener('error', e => { if (e.message) bad(`${e.message} ${(e.filename || '').split('/').pop()}:${e.lineno || ''}`); });
  addEventListener('unhandledrejection', e => bad(e.reason?.message || e.reason));
})();
