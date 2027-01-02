/* Каркас: разделы, адреса (#/раздел/карточка), меню слева и снизу, карточка справа.
   Новый раздел (шаги 2–4) = свой файл с K.section({...}); в меню он появится сам, когда в данных есть его записи. */
K.section = s => K.sections.push(s);
K.open = s => (!s.kinds || K.store.has(...s.kinds)) && (!s.when || s.when());
K.first = () => { const on = K.sections.filter(K.open); return on.find(s => s.start?.()) || on[0] || K.sections[0]; }; // у кого нет блюд, тот начинает со своего раздела
/* карты тяжёлые, поэтому сами грузятся только тем, у кого нет ни блюд, ни людей: для них это главный экран */
K.needKarta = () => K.store.has('blyudo', 'lyudi') ? null : K.extra.need('karta');
K.cur = { sec: null, id: null };

/* адрес экрана. Ссылка из Мастерской бывает в обёртке «#zam=ключ~адрес»: снимает её скрипт замечаний, но он грузится после нас, а на уже открытом сайте не снимает —
   читаем адрес сквозь неё. Сам ключ никуда не берём: ни в адреса экранов, ни в историю действий */
K.addr = () => { const m = /^#zam=[A-Za-z0-9]{20,64}(?:~(.*))?$/.exec(location.hash); if (!m) return location.hash; try { const h = decodeURIComponent(m[1] || ''); return h[0] === '#' ? h : ''; } catch (e) { return ''; } };

/* у каждого экрана в истории браузера свой номер и «откуда пришли»: по нему кнопка «назад» и стрелка в карточке возвращают ровно туда */
K.step = { n: -1, h: null };
K.track = () => {
  const old = K.step, st = history.state; K.went = st && st.k && st.n < old.n ? 'back' : '';
  if (st && st.k) { if (st.n !== old.n) K.log?.(old.h !== null && st.n < old.n ? 'назад' : 'экран', K.addr() || '#/'); K.step = st; return; }
  /* list — на каком шаге был сам список: из карточки, открытой с другой карточки, крестик возвращает сразу к нему */
  const h = K.addr() || '#/', [, a, i] = h.split('/'), [, b, j] = (old.h || '').split('/');
  K.step = { k: 1, n: old.n + 1, from: old.h, h, list: i && a === b ? j ? old.list : old.n : undefined, kab: K.kab?.mark() };
  try { history.replaceState(K.step, ''); } catch (e) { /* без номера — просто откроем список */ }
  K.log?.('экран', K.step.h, K.store.get(decodeURIComponent(K.step.h.split('/')[2] || ''))?.имя || '');
};
K.back = to => { K.step.from === to || (K.step.from && matchMedia('(max-width:639px)').matches) ? history.back() : location.hash = to; };

/* «куда» из дел на сегодня → адрес экрана */
K.link = to => {
  /* приходит номер записи («b_12»); замечания и обслуживание открываем списком — там счёт сразу по всем */
  const r = K.store.get(to); if (r) to = r.kind + (['zamech', 'obsluzh'].includes(r.kind) ? '' : '/' + r.id);
  const [k, id] = String(to || '').split('/');
  const s = { blyudo: 'menu', produkt: 'produkty', korzina: 'podorozhalo', nedelya: 'progress', chelovek: 'komanda', delo: 'komanda', obsluzh: 'obsluzh', zamech: 'zamech', dengi: 'pribyl' }[k] || k;
  if (!K.sections.some(x => x.id === s && K.open(x))) return null;
  return '#/' + s + (id && K.store.get(id) ? '/' + id : '');
};
K.go = (sec, id) => { location.hash = '#/' + sec + (id ? '/' + encodeURIComponent(id) : ''); };

K.parseHash = () => {
  const [sec, id] = K.addr().replace(/^#\/?/, '').split('/');
  const s = K.sections.find(x => x.id === sec && K.open(x)) || K.first();
  return { sec: s, id: s.id === sec && id ? decodeURIComponent(id) : null };
};

K.route = force => {
  if (K.kab?.door()) return; // по адресу просят чужой кабинет — экран покажет он
  const { sec, id } = K.parseHash(), moved = sec.enter?.(id);
  K.track();
  if (force || moved || K.cur.sec !== sec) {
    const same = K.cur.sec === sec && !moved, box = K.scroller(), y = same ? box.scrollTop : 0;
    K.cur = { sec, id: null };
    K.nav(); K.top(); K.note();
    K.$('#view').className = 'view v-' + sec.id;
    K.$('#view').innerHTML = sec.render();
    sec.after?.(); K.drawCharts(K.$('#view'));
    box.scrollTop = y;
  }
  K.big(!!sec.big?.());
  K.showDetail(sec, id);
  K.dock();
};
/* страница на весь экран — карта на кухню: без меню сайта, и экран не гаснет, пока она открыта. Браузер так не умеет — просто погаснет как обычно */
(() => {
  let want = false, lock = null, asking = false;
  const hold = async () => {
    if (!want || lock || asking || document.hidden || !navigator.wakeLock) return; asking = true;
    try { const l = await navigator.wakeLock.request('screen'); if (want) { lock = l; l.addEventListener('release', () => { if (lock === l) lock = null; }); } else l.release(); } catch (e) { /* не дали — не страшно */ } finally { asking = false; }
  };
  K.big = on => { document.body.classList.toggle('kk-on', on); want = on; if (on) hold(); else if (lock) { lock.release().catch(() => {}); lock = null; } };
  document.addEventListener('visibilitychange', hold);
})();

/* напечатать кусок, а не весь экран */
K.printOut = html => {
  let e = K.$('#print'); if (!e) { e = document.createElement('div'); e.id = 'print'; document.body.append(e); }
  e.innerHTML = html; document.body.classList.add('printing'); addEventListener('afterprint', () => { document.body.classList.remove('printing'); e.innerHTML = ''; }, { once: true }); window.print();
};

/* показать новое, не сбивая человека: пока он в поле ввода — экран не трогаем */
K.soft = () => {
  if (!K.cur.sec || document.activeElement?.matches('#view input:not([type=checkbox]), #view select, #detail input, #detail select, #detail textarea')) return;
  const b = K.$('#detail'), y = b.scrollTop; K.route(true); b.scrollTop = y;
};
K.scroller = () => matchMedia('(min-width:1024px)').matches ? K.$('#main') : document.scrollingElement;

/* перерисовать так, чтобы нажатая кнопка осталась под пальцем, а раскрытые списки — раскрытыми */
K.stay = el => {
  const q = `#view [data-act="${el.dataset.act}"][data-v="${CSS.escape(el.dataset.v)}"]`, y = el.getBoundingClientRect().top, open = K.$$('#view details[data-k][open]').map(d => d.dataset.k);
  K.route(true);
  K.$$('#view details[data-k]').forEach(d => { if (open.includes(d.dataset.k)) d.open = true; });
  const n = K.$(q); if (n) { K.scroller().scrollTop += n.getBoundingClientRect().top - y; n.focus({ preventScroll: true }); }
};

/* перерисовать только часть экрана: поиск и список не теряют место */
K.paint = (sel, html) => { const e = K.$(sel); if (e) { e.innerHTML = html; K.drawCharts(e); K.mark(); } };
K.mark = () => K.$$('[data-row]').forEach(r => r.classList.toggle('on', r.dataset.row === K.cur.id));

const spot = {}; let shown = ''; // где остановились в карточке: вернулись «назад» — на то же место
K.showDetail = (sec, id) => {
  const box = K.$('#detail'), was = !box.hidden, rec = id && sec.detail ? sec.find ? sec.find(id) : K.store.get(id) : null;
  const key = `${sec.id}/${id}`, sheet = !!rec && !!sec.sheet; if (was && shown && shown !== key) spot[shown] = box.scrollTop; shown = rec ? key : '';
  K.cur.id = rec ? id : null;
  document.body.classList.toggle('with-detail', !!rec); document.body.classList.toggle('with-sheet', sheet); box.classList.toggle('sheet', sheet); if (!was) box.classList.toggle('rise', sheet);
  box.hidden = !rec; K.$('#scrim').hidden = !rec;
  if (rec) {
    box.innerHTML = `<div class="d-head">${sheet && K.step.n - K.step.list > 1 ? `<button type="button" class="ib d-back" data-act="back-detail" aria-label="Назад, к прошлой карточке">${K.ic('back')}</button>` : ''}<button type="button" class="ib d-x" data-act="close-detail" aria-label="Закрыть карточку"><span class="only-phone">${K.ic('back')}</span><span class="not-phone">${K.ic('x')}</span></button><b>${K.esc(sec.detailTitle || sec.title)}</b></div><div class="d-body">${sec.detail(rec)}</div>`;
    sec.afterDetail?.(rec); K.drawCharts(box); box.scrollTop = K.went === 'back' ? spot[key] || 0 : 0;
    if (!was) K.$('.d-x', box).focus({ preventScroll: true });
  } else box.innerHTML = '';
  K.mark();
};
K.acts['close-detail'] = () => { const s = K.step; if (K.cur.sec.sheet && s.list < s.n) history.go(s.list - s.n); else K.back('#/' + (K.cur.sec.path?.() || K.cur.sec.id)); };
K.acts['back-detail'] = () => history.back();
K.redrawDetail = () => { const s = K.cur.sec, r = K.cur.id && (s.find ? s.find(K.cur.id) : K.store.get(K.cur.id)); if (r) { const b = K.$('#detail'), y = b.scrollTop; K.showDetail(K.cur.sec, K.cur.id); b.scrollTop = y; } };

const item = (s, cur) => `<a href="#/${s.id}" data-nav="${s.id}" ${s === cur ? 'aria-current="page"' : ''}>${K.ic(s.icon)}<span>${s.short || s.title}</span>${s.badge?.() ? `<em>${s.badge()}</em>` : ''}</a>`;
K.nav = () => {
  const list = K.sections.filter(K.open), on = list.filter(s => !s.foot), foot = list.filter(s => s.foot), cur = K.cur.sec, tabs = on.filter(s => s.tab), more = list.filter(s => !s.tab), home = K.first();
  const groups = [...new Set(on.map(s => s.group || ''))];
  K.$('#side').innerHTML = `<a class="brand" href="#/${home.id}"><svg class="logo" viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="12"/><path d="M16 4a12 12 0 0 1 12 12"/></svg><span>Платформа<br>кухни</span></a>`
    + groups.map(g => `<div class="ng">${g ? `<small>${g}</small>` : ''}${on.filter(s => (s.group || '') === g).map(s => item(s, cur)).join('')}</div>`).join('')
    + `<div class="side-end${on.length > 8 ? ' many' : ''}">${foot.map(s => item(s, cur)).join('')}<button type="button" class="nb" data-act="theme" title="${K.dark() ? 'Светлая' : 'Тёмная'} тема">${K.ic(K.dark() ? 'sun' : 'moon')}<span>${K.dark() ? 'Светлая' : 'Тёмная'}</span></button><button type="button" class="nb" data-act="calm" aria-pressed="${document.documentElement.dataset.calm === '1'}">${K.ic('calm')}<span>Меньше движения</span></button>${on.length > 8 ? '' : K.podskBtn('nb')}${K.installBtn('nb')}${K.exitBtn('nb')}${K.verBtn('nb')}</div>`;
  K.$('#bottom').innerHTML = tabs.map(s => item(s, cur)).join('')
    + `<button type="button" data-act="more" ${more.includes(cur) ? 'aria-current="page"' : ''}>${K.ic('dots')}<span>Ещё</span></button>`; // выход, тема и установка — только там, поэтому кнопка есть у всех
};
K.acts.more = () => {
  const more = K.sections.filter(s => K.open(s) && !s.tab);
  K.dialog(`<div class="dlg-h"><h2>Ещё</h2><button type="button" class="ib" data-act="dlg-close" aria-label="Закрыть">${K.ic('x')}</button></div>
    <div class="more">${more.map(s => item(s, K.cur.sec)).join('')}${K.kab.btn('')}<button type="button" data-act="theme">${K.ic(K.dark() ? 'sun' : 'moon')}<span>${K.dark() ? 'Светлая тема' : 'Тёмная тема'}</span></button><button type="button" data-act="calm" aria-pressed="${document.documentElement.dataset.calm === '1'}">${K.ic('calm')}<span>Меньше движения</span></button>${K.podskBtn('')}${K.installBtn('')}${K.exitBtn('')}${K.verBtn('')}</div>`);
};

K.top = () => {
  const s = K.cur.sec, up = K.store.get('svodka')?.обновлено;
  K.$('#top').innerHTML = `<div><h1>${s.head ? s.head() : s.title}</h1><p>${[up && !s.foot && `Данные от ${K.stamp(up)}`, s === K.first() && `версия ${K.VER}`].filter(Boolean).join(' · ')}${K.store.source?.demo ? ' <span class="demo">числа придуманные</span>' : ''}</p></div>
    <div class="top-b">${K.kab.btn('btn ghost kab-b')}${s.foot ? '' : K.pomBtn()}<button type="button" class="btn ghost" data-act="refresh" aria-label="Обновить">${K.ic('refresh')}<span class="wide">Обновить</span></button></div>`;
  document.title = s.title + ' — Платформа кухни';
};
K.note = () => {
  const s = K.store;
  K.$('#note').innerHTML = s.offline && s.recs.length ? `<div class="note">${K.ic('clock')}<span>Нет связи. Показываю последние данные${s.at ? ' — от ' + K.stamp(s.at) : ''}.</span></div>` : K.verNote();
  if (s.recs.length && K.cur.sec === K.sections[0] && s.has('blyudo')) K.$('#note').innerHTML += K.menuOld() + K.podyom.note();
};
K.acts.refresh = async el => {
  el.classList.add('spin'); const end = await K.store.refresh();
  if (end === 'vyshli') return;
  if (end === 'pin') { K.logout('Этот код больше не действует. Введите новый.'); return; }
  await K.needKarta(); await K.cur.sec?.again?.();
  K.route(true);
  K.toast(K.store.offline ? 'Нет связи — показаны последние данные' : 'Обновлено'); K.verCheck(true);
};

K.dark = () => { const t = document.documentElement.dataset.theme; return t ? t === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches; };
K.acts.theme = () => {
  const t = K.dark() ? 'light' : 'dark'; document.documentElement.dataset.theme = t;
  try { localStorage.setItem('kuhnya.tema', t); } catch (e) { /* не запомнили */ }
  K.closeDialog(); K.nav(); K.themeColor();
};
K.acts.calm = () => {
  const r = document.documentElement, on = r.dataset.calm !== '1';
  if (on) r.dataset.calm = '1'; else delete r.dataset.calm;
  try { on ? localStorage.setItem('kuhnya.pokoi', '1') : localStorage.removeItem('kuhnya.pokoi'); } catch (e) { /* не запомнили */ }
  K.closeDialog(); K.nav(); K.redrawDetail(); K.toast(on ? 'Движение выключено' : 'Движение включено');
};
K.themeColor = () => K.$('meta[name=theme-color]').setAttribute('content', getComputedStyle(document.body).backgroundColor);

/* нижняя полоса действий (печать); раздел сам решает, что в ней */
K.dock = () => { const h = K.cur.sec?.dock?.() || ''; const d = K.$('#dock'); d.innerHTML = h; d.hidden = !h; document.body.classList.toggle('with-dock', !!h); };

document.addEventListener('click', e => {
  /* раздел из меню открывается с начала, без прежнего поиска и отбора */
  const nav = e.target.closest('[data-nav]');
  if (nav) { const s = K.sections.find(x => x.id === nav.dataset.nav); s.reset?.(); if (s === K.cur.sec && location.hash === nav.getAttribute('href')) { K.route(true); K.scroller().scrollTop = 0; } }
  const a = e.target.closest('[data-act]');
  if (a) { const f = K.acts[a.dataset.act]; if (f) { f(a, e); return; } }
  if (e.target.closest('dialog a')) K.closeDialog();
  if (e.target.id === 'dlg') K.closeDialog();
  const r = e.target.closest('[data-row]');
  if (r && !e.target.closest('a,button,input,label') && !String(getSelection())) K.go(K.cur.sec.id, r.dataset.row);
});
document.addEventListener('input', e => { const f = K.inputs[e.target.dataset?.input]; if (f) f(e.target); });
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && !K.$('#dlg').open && K.cur.id) K.acts['close-detail']();
});
addEventListener('hashchange', () => { if (K.store.recs.length || K.extra.has('karta')) K.route(); });
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { if (K.cur.sec) K.nav(); K.themeColor(); });
