/* Проход по шагам: затемнение с окошком и карточка рядом — что это и что нажать. Тексты — K.SHAGI и K.POM в podskazki.js,
   места на экране и приглашения — pomoshch.js. Здесь — сам показ и проход по «Замечаниям»: он один сам начинается при первом
   входе сотрудника, у которого есть что поправить. Пока идут шаги, сайт под затемнением не нажимается: ничего случайно не отправится. */
(() => {
  const KEY = 'kuhnya.provedi', me = () => K.store.source?.me || '';
  const seen = () => { if (K.store.source?.view) return true; try { return (localStorage.getItem(KEY) || '').includes(`|${me()}|`); } catch (e) { return true; } }; // память закрыта — не показываем каждый раз заново
  const mark = () => { try { if (!seen()) localStorage.setItem(KEY, (localStorage.getItem(KEY) || '|') + me() + '|'); } catch (e) { /* не запомнили */ } };
  const vis = s => K.$$(s).find(e => e.getClientRects().length && e.getBoundingClientRect().width && (!e.checkVisibility || e.checkVisibility({ contentVisibilityAuto: true })));
  const open = id => K.sections.some(s => s.id === id && K.open(s)), my = () => K.store.all('zamech').filter(K.fix.wait);

  /* «Замечания»: чей текст и на что показать. Ничего не ждёт — один спокойный шаг */
  const notes = () => {
    const l = my(), fix = K.store.has('blyudo') ? [] : l.filter(z => !(z.выбор || []).length), pick = !fix.length, pf = fix.some(K.fix.buh), tab = () => vis('#side [data-nav=zamech]') || vis('#bottom [data-nav=zamech]'), t = k => K.SHAGI[k];
    const first = { el: () => tab() || vis('#bottom [data-act=more]'), more: !tab() };
    if (!l.length) return [{ t: t('pusto'), ...first }];
    return [
      { t: t(pick ? 'gde_reshenie' : 'gde'), ...first },
      { t: t(pick ? 'kartochka_reshenie' : pf ? 'kartochka' : 'kartochka_kuhnya'), el: () => vis('#view article.z') },
      { t: t(pick ? 'otvet' : pf ? 'ispravila' : 'ispravila_kuhnya'), el: () => (vis('#view [data-act=z-done]') || vis('#view article.z .ans > *'))?.closest('.ans') },
      { t: t(pick ? 'potom_reshenie' : 'potom'), way: !pick },
      { t: t(document.documentElement.dataset.podsk === '0' ? 'eshchyo' : K.store.has('lyudi') ? 'znak' : 'znak_kuhnya'), el: () => vis('#view h2 .vp')?.parentElement || vis('#top [data-act=pom]'), line: true },
    ];
  };

  let d = null, steps = [], n = 0, what = '', top = 0, wait = 0;
  const on = () => !!d?.open;
  const end = all => { if (what === 'zamech') mark(); K.pom?.done(what, all); if (on()) d.close(); };
  const card = () => {
    const s = steps[n], t = s.t, last = n === steps.length - 1, menu = vis('#bottom [data-act=more]') ? 'в «Ещё»' : 'в меню слева';
    d.innerHTML = `<i class="pv-s" aria-hidden="true"></i><div class="pv-c"><p class="pv-n"><span>Шаг ${n + 1} из ${steps.length}</span><span class="pv-d" aria-hidden="true">${steps.map((_, i) => `<i class="${i === n ? 'on' : ''}"></i>`).join('')}</span></p><h2>${t.имя}</h2><p>${K.tx((s.more ? 'Они в «Ещё». ' : '') + t.что.replace('{меню}', menu).replace('{помощь}', K.pom.word()))}</p>${s.way ? K.fix.path({ статус: 'visit' }) : ''}<div class="pv-b">${last ? '' : '<button type="button" class="btn quiet" data-act="pv-end">Пропустить</button>'}${n ? `<button type="button" class="btn ghost pv-p" data-act="pv-prev" aria-label="Назад">${K.ic('back')}</button>` : ''}<button type="button" class="btn" data-act="${last ? 'pv-ok' : 'pv-next'}">${last ? 'Понятно' : 'Дальше'}</button></div></div>`;
    d.setAttribute('aria-label', `${t.имя}, шаг ${n + 1} из ${steps.length}`);
  };
  /* поставить окошко света на место и карточку рядом с ним, не поверх. Место выше экрана — светим его верх */
  const place = () => {
    if (!on()) return; const s = steps[n], e = s.el?.(), spot = K.$('.pv-s', d), c = K.$('.pv-c', d), W = innerWidth, H = innerHeight, m = 10, p = 6, set = (el, o) => Object.assign(el.style, Object.fromEntries(Object.entries(o).map(([k, v]) => [k, Math.round(v) + 'px'])));
    c.style.visibility = 'visible'; if (!c.contains(document.activeElement)) K.$('.pv-b .btn:last-child', c).focus({ preventScroll: true });
    const l = [e].flat().filter(Boolean); if (!l.length) { set(spot, { left: W / 2, top: H / 2, width: 0, height: 0 }); spot.classList.add('no'); return set(c, { left: (W - c.offsetWidth) / 2, top: Math.max(m, (H - c.offsetHeight) / 2) }); }
    /* несколько мест рядом — одно окошко на все; заголовок шире своих слов: светим только слова */
    const box = () => { const q = l.map(x => { if (!s.line) return x.getBoundingClientRect(); const g = document.createRange(); g.selectNodeContents(x); return g.getBoundingClientRect(); }); return { left: Math.min(...q.map(r => r.left)), top: Math.min(...q.map(r => r.top)), right: Math.max(...q.map(r => r.right)), bottom: Math.max(...q.map(r => r.bottom)) }; };
    spot.classList.remove('no'); const w = c.offsetWidth, h = c.offsetHeight;
    if (l[0].closest('#view, #top')) { const r = box(); K.scroller().scrollTop += r.top - Math.max(14, Math.min(150, (H - (r.bottom - r.top) - h) / 2)) - (K.$('#kab')?.offsetHeight || 0); } else l[0].scrollIntoView({ block: 'nearest' });
    const r = box(), L = Math.max(2, r.left - p), T = Math.max(2, r.top - p), R = Math.min(W - 2, r.right + p); let B = Math.min(H - 2, r.bottom + p);
    const x = Math.min(Math.max((L + R) / 2 - w / 2, m), W - w - m), y = Math.min(Math.max(T, m), H - h - m), fits = ([a, b]) => a >= m - 1 && b >= m - 1 && a + w <= W - m + 1 && b + h <= H - m + 1;
    let at = [[x, B + m], [x, T - h - m], [R + m, y], [L - w - m, y]].find(fits);
    if (!at) { B = Math.max(T + 40, H - h - 2 * m); at = [x, H - h - m]; }
    set(spot, { left: L, top: T, width: R - L, height: B - T }); set(c, { left: at[0], top: at[1] });
  };
  const show = i => { n = i; card(); if (what === 'zamech' && n && K.cur.sec?.id !== 'zamech') { K.go('zamech'); return; } place(); }; // после перехода место найдёт перерисовка экрана
  const begin = list => {
    steps = list; clearTimeout(wait); K.closeDialog(); K.pom?.hide();
    if (!d) { d = document.createElement('dialog'); d.id = 'prov'; d.className = 'pv'; d.addEventListener('cancel', () => { if (what === 'zamech') mark(); K.pom?.done(what, false); }); d.addEventListener('close', () => { document.body.classList.remove('pv-on'); if (what !== 'zamech') K.scroller().scrollTop = top; }); document.body.append(d); }
    top = K.scroller().scrollTop; document.body.classList.add('pv-on'); d.showModal(); show(0); return true; // короткой странице на время шагов есть куда подвинуться
  };
  const plan = key => key === 'zamech' ? open('zamech') ? notes() : [] : K.pom.plan(key);
  /* раздел мог только открыться, а его записи ещё в пути: немного подождать */
  const start = key => {
    if (on()) return false; what = key; clearTimeout(wait);
    if (key === 'zamech') { const l = plan(key); if (!l.length) return false; if (K.cur.id) K.go(K.cur.sec.id); return begin(l); }
    if (K.cur.id) K.go(K.cur.sec.id);
    const until = Date.now() + 4000, full = Math.min(2, Object.keys(K.POM[key]?.шаги || {}).length), look = () => { if (what !== key || on()) return; const l = K.pom.key() === key ? plan(key) : []; if (l.length >= full || (l.length && Date.now() > until)) return begin(l); if (Date.now() < until) wait = setTimeout(look, 120); else K.toast('Здесь пока пусто — показывать нечего'); };
    K.closeDialog(); look(); return true;
  };
  K.acts['pv-next'] = () => show(n + 1); K.acts['pv-prev'] = () => show(n - 1); K.acts['pv-end'] = () => end(false);
  K.acts['pv-ok'] = () => { const z = what, first = !K.pom.any(); end(true); if (first && z !== 'zamech' && z !== 'glavnaya') K.toast(`Показать ещё раз — ${K.pom.word()} вверху`); };
  K.prov = { start, on, plan, seen, vis };

  /* первый вход: дождаться, пока уйдёт заставка и человек ещё ничего не открыл. Хозяину сам не показывается */
  let timer = 0, src = null, came = 0;
  const auto = () => {
    clearTimeout(timer); if (src !== K.store.source) { src = K.store.source; came = Date.now(); } if (on()) return;
    timer = setTimeout(() => {
      if (K.$('.zst, #login') || document.hidden) return auto();
      const busy = K.cur.id || K.$('#dlg').open || document.activeElement?.matches('input, textarea, select');
      if (!busy && !seen() && !K.store.has('blyudo') && open('zamech') && my().length && Date.now() - came < 12e4) start('zamech'); else if (!busy) K.pom?.invite();
    }, 500);
  };
  const route = K.route; K.route = f => { route(f); K.pom?.moved(); if (on()) { if (what !== 'zamech' && K.pom.key() !== what) return d.close(); place(); requestAnimationFrame(place); } else auto(); };
  addEventListener('resize', place); const out = K.logout; K.logout = m => { clearTimeout(wait); if (on()) d.close(); K.pom?.hide(); return out(m); };
})();
