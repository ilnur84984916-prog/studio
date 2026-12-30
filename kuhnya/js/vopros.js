/* Подсказка «?»: значок рядом с местом, по нему — «Что это» и «Что делать». Тексты — в podskazki.js.
   Компьютер — рядом с местом (навели на 0,3 с или нажали), телефон — листом снизу. Открыта всегда одна.
   Закрывают нажатие мимо, Esc, прокрутка и уход с экрана. */
(() => {
  const KEY = 'kuhnya.podsk', root = document.documentElement, has = k => { const t = K.PODSK[k]; return !!(t && t.что && t.делать); };
  try { if (localStorage.getItem(KEY) === '0') root.dataset.podsk = '0'; } catch (e) { /* останутся включёнными */ }
  const on = () => root.dataset.podsk !== '0';

  /* «10–15 минут» не рвётся на две строки */
  K.tx = s => K.txt(s).replace(/\d+–\d+ [а-я]+/g, m => `<span class="nw">${m}</span>`);
  /* значок; со словом (word) нажимается и само слово — так в узких столбцах зона нажатия больше */
  K.vp = (k, word = '') => has(k) ? `<button type="button" class="vp${word ? ' vp-w' : ''}" data-act="vopros" data-v="${k}" aria-label="${word ? word + ': что' : 'Что'} это: ${K.esc(K.PODSK[k].имя)}">${word}<i aria-hidden="true">?</i></button>` : word;
  /* наведение на само слово, без значка: там, где одинаковых мест на экране много */
  K.vh = k => has(k) ? ` data-vh="${k}"` : '';

  let at = null, pin = false, timer = 0, quiet = null, pad = null, watch = null, hush = false;
  const box = () => { let e = K.$('#vop'); if (!e) { e = document.createElement('div'); e.id = 'vop'; e.className = 'vop'; e.hidden = true; e.setAttribute('role', 'note'); e.setAttribute('aria-live', 'polite'); document.body.append(e); } return e; };
  const sheet = () => matchMedia('(max-width: 639px), (max-height: 499px) and (pointer: coarse)').matches;
  const close = () => { clearTimeout(timer); if (!at) return; at.removeAttribute('aria-expanded'); at = null; pin = false; quiet = null; box().hidden = true; if (pad) { pad.style.paddingBottom = ''; pad = null; } const w = watch; watch = null; w?.destroy(); };

  /* место, которое нельзя закрыть: то, о чём подсказка */
  const place = el => { const a = el.closest('[data-pa]') || el, r = a.getBoundingClientRect(); return { a, l: r.left, t: r.top, r: r.right, b: r.bottom, col: a.dataset.pa === 'col' }; };
  const near = (el, e) => {
    const p = place(el), d = (K.$('i', el) || el).getBoundingClientRect(), dot = d.left + d.width / 2, w = e.offsetWidth, h = e.offsetHeight, W = innerWidth, H = innerHeight, m = 8, x = Math.min(Math.max(p.l + (p.r - p.l) / 2 - w / 2, m), W - w - m), y = Math.min(Math.max(p.t, m), H - h - m);
    const tries = [[x, p.t - h - m, 'up'], ...(p.col ? [] : [[x, p.b + m, 'down']]), [p.l - w - m, y, 'left'], [p.r + m, y, 'right']];
    const [X, Y, side] = tries.find(([a, b]) => a >= m && b >= m && a + w <= W - m && b + h <= H - m) || [x, y, 'none'];
    e.style.left = Math.round(X) + 'px'; e.style.top = Math.round(Y) + 'px'; e.dataset.side = side; e.style.setProperty('--x', Math.round(Math.min(Math.max(dot - X, 20), w - 20)) + 'px');
  };
  /* лист снизу не должен лечь на то место, о котором говорит: приподнимаем экран */
  const lift = (el, e) => {
    const p = place(el), over = p.b + 14 - (innerHeight - e.offsetHeight); if (over <= 0) return;
    const s = el.closest('#detail') || K.scroller(), y = Math.min(s.scrollTop + over, s.scrollTop + p.t - 64), room = s.scrollHeight - s.clientHeight;
    if (y > room) { pad = s === document.scrollingElement ? document.body : s; pad.style.paddingBottom = innerHeight + 'px'; } // короткая карточка: на время подсказки есть куда подвинуться
    quiet = y; s.scrollTop = y; quiet = s.scrollTop;
  };
  const open = (el, k, fixed, again) => {
    if (!has(k) || !on()) return; close(); const t = K.PODSK[k], e = box(), low = sheet();
    e.innerHTML = `<div class="vop-h"><b>${K.esc(t.имя)}</b>${low ? `<button type="button" class="ib" data-act="vopros-x" aria-label="Закрыть подсказку">${K.ic('x')}</button></div><p><small>Что это</small>` : '<small>Что это</small></div><p>'}${K.tx(t.что)}</p><p class="vop-d"><small>Что делать</small>${K.tx(t.делать)}</p>`;
    e.className = 'vop' + (low ? ' low' : ''); e.style.left = e.style.top = ''; e.style.animation = again ? 'none' : ''; e.hidden = false; at = el; pin = fixed; if (el.matches('.vp')) el.setAttribute('aria-expanded', 'true');
    if (low) { lift(el, e); try { watch = window.CloseWatcher ? new CloseWatcher() : null; if (watch) watch.onclose = close; } catch (x) { watch = null; } } else near(el, e); // «назад» на телефоне закрывает лист, а не карточку
    K.$('#tip')?.classList.remove('on');
  };
  K.acts.vopros = el => { clearTimeout(timer); if (at === el && pin) return close(); if (at === el) { pin = true; return; } open(el, el.dataset.v, true); };
  K.acts['vopros-x'] = close;

  /* мышь: подождать 0,3 с; ушли и с места, и с подсказки — убрать */
  const spot = t => t?.closest?.('.vp, [data-vh]');
  document.addEventListener('pointerover', e => {
    if (e.pointerType !== 'mouse' || pin) return; const el = spot(e.target); clearTimeout(timer);
    if (el && el !== at) timer = setTimeout(() => el.isConnected && open(el, key(el), false), 300);
    else if (at && !el && !e.target.closest?.('#vop')) timer = setTimeout(close, 180);
  });
  document.addEventListener('pointerleave', () => { clearTimeout(timer); if (at && !pin) close(); });
  /* мимо: на телефоне это нажатие только закрывает лист и ничего под ним не открывает */
  document.addEventListener('click', e => { if (!at || e.target.closest?.('#vop, .vp')) return; const low = box().classList.contains('low'); close(); if (low) { e.preventDefault(); e.stopPropagation(); } }, true);
  document.addEventListener('keydown', e => { if (e.key !== 'Escape' || !at) return; e.stopPropagation(); if (!watch) close(); }, true);
  /* прокрутка: поехало само место или человек крутит колесо, ведёт пальцем. Сдвиг соседнего окна от перерисовки — не в счёт */
  for (const ev of ['wheel', 'touchmove']) document.addEventListener(ev, e => { if (at && !e.target.closest?.('#vop')) close(); }, { passive: true });
  document.addEventListener('scroll', e => { if (hush || !e.target.contains(at)) return; clearTimeout(timer); const s = e.target === document ? document.scrollingElement : e.target; if (quiet !== null && Math.abs(s.scrollTop - quiet) < 2) return; close(); }, { passive: true, capture: true });
  addEventListener('resize', close); addEventListener('hashchange', close);
  /* пришли свежие данные и экран перерисовался — подсказка остаётся на том же месте */
  const spots = () => K.$$('.vp, [data-vh]'), key = el => el.dataset.v || el.dataset.vh, route = K.route;
  K.route = f => {
    const w = at && { n: spots().indexOf(at), k: key(at), pin, sec: K.cur.sec, id: K.cur.id }; close(); route(f);
    if (w && w.sec === K.cur.sec && w.id === K.cur.id) { const el = spots()[w.n]; if (el && key(el) === w.k) { open(el, w.k, w.pin, true); hush = true; requestAnimationFrame(() => { hush = false; if (at === el && !sheet()) near(el, box()); }); } }
  };

  /* меню человека: спрятать или вернуть значки; выбор помнит это устройство */
  K.podskBtn = cls => K.store.has('lyudi', 'zamech') ? `<button type="button" class="${cls}" data-act="podsk" title="${on() ? 'Скрыть' : 'Показать'} подсказки">${K.ic('q')}<span>${on() ? 'Скрыть' : 'Показать'} подсказки</span></button>` : '';
  K.acts.podsk = () => { close(); const hide = on(); if (hide) root.dataset.podsk = '0'; else delete root.dataset.podsk; try { hide ? localStorage.setItem(KEY, '0') : localStorage.removeItem(KEY); } catch (e) { /* не запомнили */ } K.closeDialog(); K.nav(); K.toast(hide ? 'Подсказки спрятаны' : 'Подсказки включены'); };
})();
