/* «Собрать набор»: ифтар, банкет, обед для организации. Считает nabor-raschet.js (функции нб…), здесь только экран.
   Сохраняется состав и цена (запись nabor), суммы — никогда: закупочные цены меняются каждую неделю, при открытии всё считается заново. */
(() => {
  const ID = 'nabor', NEW = 'novyi', GUESTS = [10, 50, 100], SHARES = [.3, .33, .36], GROW = .03, GS = ['гость', 'гостя', 'гостей'];
  const st = () => K.st.nabor ||= { id: null, d: null, q: '', sect: '', buy: false, all: false };
  const kits = () => { const h = new Set(K.store.all('blyudo').map(b => b.кухня)); return Object.keys(K.KUH).filter(k => h.has(k)); };
  const rec = () => ({ ...K.store.idx, ...K.extra.of('zagotovka').idx });
  const saved = () => K.sorter(K.store.all('nabor'), x => x.дата || '', -1);
  const names = (l, n = 3) => l.slice(0, n).map(x => `«${K.esc(x)}»`).join(', ') + (l.length > n ? ` и ещё ${l.length - n}` : '');
  const guests = d => Math.max(0, Math.min(1e5, Math.round(+d.гостей || 0)));

  /* ---------- черновик: живёт на устройстве, пока не сохранили ---------- */
  const KEY = () => `kuhnya.dannye.${K.store.source?.me || ''}.nabor`;
  const empty = () => ({ имя: '', кухня: kits()[0], гостей: 50, цена: null, доля: SHARES[1], блюда: [], заметка: '' });
  const from = r => ({ имя: r.имя || '', кухня: r.кухня || kits()[0], гостей: r.гостей ?? 50, цена: r.цена ?? null, доля: K.has(r.цена) ? null : SHARES[1], блюда: (r.блюда || []).map(x => ({ ...x })), заметка: r.заметка || '' });
  const read = () => { try { return JSON.parse(K.store.disk().getItem(KEY())); } catch (e) { return null; } };
  const keep = v => { try { v ? K.store.disk().setItem(KEY(), JSON.stringify(v)) : K.store.disk().removeItem(KEY()); } catch (e) { /* не поместилось */ } };
  const body = d => JSON.stringify([d.имя.trim(), d.кухня, guests(d), price(d), d.блюда, d.заметка.trim()]);
  const source = () => { const s = st(), r = s.id && s.id !== NEW && K.store.get(s.id); return r?.kind === 'nabor' ? r : null; };
  const changed = () => { const s = st(), r = source(); return !!s.d && (r ? body(s.d) !== body(from(r)) : s.d.блюда.length > 0 || !!s.d.имя.trim()); };
  const take = id => { const s = st(), k = read(), r = K.store.get(id); s.id = id; s.all = false; s.d = k?.id === id ? k.d : id !== NEW && r?.kind === 'nabor' ? from(r) : empty(); };
  const touch = () => { const s = st(); keep(changed() ? { id: s.id, d: s.d } : null); };

  /* ---------- расчёт ---------- */
  const sum = d => нбНабор(rec(), d.блюда);
  const price = d => d.доля ? нбЦена(sum(d).продукты, d.доля) : d.цена > 0 ? +d.цена : null;
  /* почему цене пока нельзя верить: чего нет — словами и поимённо */
  const doubts = n => {
    const by = t => [...new Set(n.предупреждения.filter(x => x.что === t).map(x => x.имя))], own = n.строки.filter(x => x.своя && x.продукты === null).map(x => x.имя), low = [], said = new Set([...by('нет карты'), ...by('неполная'), ...by('нет')]), ask = by('проверить').filter(x => !said.has(x));
    if (by('нет карты').length) low.push(`у ${names(by('нет карты'))} нет карты`); if (by('неполная').length) low.push(`у ${names(by('неполная'))} карта неполная`); if (own.length) low.push(`у ${names(own)} нет цены`); if (by('нет').length) low.push(`${names(by('нет'))} больше нет в кассе`);
    return [low.length ? `Цена занижена: ${low.join('; ')}.` : '', ask.length ? `Осталось уточнить: ${names(ask)}.` : ''].filter(Boolean).join(' ');
  };

  /* ---------- блюда набора ---------- */
  const portions = n => n === .5 ? '½ порции' : `${K.num(n, 1)} ${Number.isInteger(n) ? K.plural(n, ['порция', 'порции', 'порций']) : 'порции'}`;
  const step = (x, i) => { const n = +x.порций > 0 ? +x.порций : 1, b = (v, t, on) => `<button type="button" data-act="ns-n" data-v="${i}:${v}" ${on ? 'aria-pressed="true"' : ''} aria-label="${typeof v === 'number' ? portions(v) : v === '-' ? 'меньше' : 'больше'}">${t}</button>`;
    return `<span class="ns-st" role="group" aria-label="Порций на гостя">${b('-', K.ic('minus'))}${b(.5, '½', n === .5)}${b(1, '1', n === 1)}${b(2, '2', n === 2)}${b('+', K.ic('plus'))}</span>`; };
  const rows = () => {
    const d = st().d, n = sum(d); if (!d.блюда.length) return `<p class="mut ns-0">Пока пусто. Нажмите «Добавить» — откроется меню «${K.KUH[d.кухня] || ''}».</p>`;
    let at = 0; return d.блюда.map((x, i) => {
      const b = x.блюдо && K.store.get(x.блюдо), gone = x.блюдо && !b, l = gone ? null : n.строки[at++], w = x.блюдо ? n.предупреждения.filter(p => p.блюдо === x.блюдо && p.что !== 'повар') : [], many = +x.порций > 0 ? +x.порций : 1;
      return `<div class="ns-r"><div class="ns-t"><b>${K.esc(b?.имя || x.имя || 'Без названия')}</b><small>${gone ? 'нет в кассе' : `${portions(many)} на гостя · ${l.продукты === null ? (l.своя ? 'цены нет' : 'продукты не посчитаны') : `продуктов ${K.rub(l.продукты, l.продукты < 10 ? 1 : 0)}`}${b && b.кухня !== d.кухня ? ` · ${K.KUH[b.кухня] || ''}` : ''}${l.своя ? ' · своё' : ''}`}</small></div>
        <button type="button" class="ib ns-x" data-act="ns-del" data-v="${i}" aria-label="Убрать: ${K.esc(b?.имя || x.имя)}">${K.ic('x')}</button>${gone ? '' : step(x, i)}
        ${w.length ? `<p class="ns-w">${[...new Set(w.map(p => p.текст))].map(t => `<span>${K.txt(t)}</span>`).join('')}${b ? `<a class="lnk" href="#/menu/${K.esc(b.id)}">Открыть карточку</a>` : ''}</p>` : ''}</div>`;
    }).join('');
  };

  /* ---------- цена ---------- */
  const money = () => {
    const d = st().d, n = sum(d), p = price(d), g = guests(d), r = p && нбИтог(n, p, g), eq = n.полный ? '' : '≈ ', doubt = doubts(n), cook = [...new Set(n.предупреждения.filter(x => x.что === 'повар').map(x => x.блюдо))].length;
    if (!d.блюда.length) return `<h2>Цена набора</h2><p class="mut">Добавьте блюда — цена посчитается сама.</p>`;
    const hi = Math.max(50, Math.ceil(Math.max(n.продукты / .2, n.по_меню * 1.2, p || 0) / 10) * 10), lo = Math.min(hi - 10, Math.max(10, Math.floor(n.продукты / 10) * 10), p || 1e9);
    return `<h2>Цена набора <small>с гостя</small></h2>${doubt ? `<p class="ns-w">${doubt}</p>` : ''}
      <p class="ns-p ${n.полный ? '' : 'dim'}" id="ns-big">${p ? eq + K.rub(p) : 'цены пока нет'}</p>
      ${n.продукты > 0 ? `<div class="ns-sh" role="group" aria-label="Доля продуктов в цене">${SHARES.map(s => `<button type="button" data-act="ns-share" data-v="${s}" aria-pressed="${d.доля === s}">продуктов ${K.pct(s)}<b>${K.rub(нбЦена(n.продукты, s))}</b></button>`).join('')}</div>` : ''}
      <div class="ns-own"><input class="range" type="range" min="${lo}" max="${hi}" step="10" value="${p || lo}" data-input="ns-slide" aria-label="Своя цена ползунком"><label><span>своя цена</span><input type="number" inputmode="numeric" min="0" step="10" value="${p || ''}" data-input="ns-price" aria-label="Своя цена, рублей с гостя"> ₽</label></div>
      <div id="ns-sum">${lines(n, r, g, eq)}</div>${cook ? `<p class="mut sm">Веса ещё не проверил повар: ${K.count(cook, K.BL)}.</p>` : ''}`;
  };
  const lines = (n, r, g, eq) => `<dl class="ns-l"><div><dt>Продукты</dt><dd>${eq}${K.rub(n.продукты)} <small>с гостя${r ? ` · ${K.pct(r.доля)} цены` : ''}</small></dd></div>
      ${r ? `<div class="ns-main"><dt>Остаётся</dt><dd>${eq}${K.rub(r.остаётся)} <small>с гостя</small>${g ? `<span>${eq}${K.rub(r.остаётся_всего)} <small>со всех ${K.count(g, ['гостя', 'гостей', 'гостей'])}</small></span>` : '<span><small>укажите, сколько гостей</small></span>'}</dd></div>` : ''}
      ${n.по_меню > 0 ? `<div><dt>По меню это стоило бы</dt><dd>${K.rub(n.по_меню)}${r && r.к_меню !== null ? ` <small>${Math.abs(r.к_меню) < .005 ? 'набор стоит столько же' : `набор ${r.к_меню > 0 ? 'дешевле' : 'дороже'} на ${K.pct(Math.abs(r.к_меню))}`}</small>` : ''}</dd></div>` : ''}</dl>
      ${r ? '<p class="mut sm">Остаётся — до зарплаты, аренды и налогов.</p>' : ''}`;

  /* ---------- у соседей: наша цена на той же полоске ---------- */
  const near = () => {
    const d = st().d, p = d.блюда.length ? price(d) : null, all = (K.ift?.all() || []).map(x => x.r).filter(r => ['человека', 'сет'].includes(K.ift.za(r))); if (!all.length) return '';
    const l = K.sorter(all.filter(r => K.has(r.цена_от)), K.ift.mid, 1), no = all.filter(r => !K.has(r.цена_от)), at = p ? l.filter(r => K.ift.mid(r) < p).length : 0;
    const whole = st().all || l.length < 8, a = whole ? 0 : Math.max(0, Math.min(at - 3, l.length - 6)), b = whole ? l.length : a + 6;
    const top = Math.max(p || 0, ...l.slice(a, b).map(r => r.цена_до ?? r.цена_от)) || 1, x = v => (v / top * 100).toFixed(1) + '%', line = p ? `<u style="left:${x(p)}"></u>` : '';
    const row = r => `<details class="ns-n ${K.ift.past(r) ? 'old' : ''}" data-k="nn-${K.esc(r.id)}"><summary><span><b>${K.esc(r.кафе)}</b><small>${r.год} год · ${K.ift.za(r) === 'сет' ? 'за сет' : 'с человека'}</small></span><b class="ns-v">${K.ift.range(r)}</b><span class="ns-b"><i style="left:min(${x(r.цена_от)}, 100% - 10px);width:${x((r.цена_до ?? r.цена_от) - r.цена_от)}"></i>${line}</span></summary>
      <div><p>${r.входит ? `<span class="mut">Входит:</span> ${K.txt(r.входит)}` : '<span class="mut">Что входит — не писали.</span>'}</p>${r.условия ? `<p><span class="mut">Условия:</span> ${K.txt(r.условия)}</p>` : ''}<div class="ifb">${K.ift.links([r])}${K.ift.source(r)}</div></div></details>`;
    const me = `<div class="ns-n me"><span><b>Наш набор</b><small>с гостя</small></span><b class="ns-v">${K.rub(p)}</b><span class="ns-b"><i style="left:0;width:${p ? x(p) : 0}"></i></span></div>`;
    const list = l.map(row);
    if (p) list.splice(at, 0, me);
    return `<section class="card"><h2>Ифтар у соседей</h2><p class="mut sm">Прошлые годы — бледнее, это не сегодняшние цены.${p ? ' Черта — наша цена.' : ''}</p><div class="ns-ns">${list.slice(a, b + (p ? 1 : 0)).join('')}</div>
      ${whole ? '' : `<button type="button" class="btn quiet ns-more" data-act="ns-all">Показать все ${l.length}</button>`}${no.length ? `<p class="mut sm">Цену не пишут: ${K.esc(no.map(r => r.кафе).join(', '))}.</p>` : ''}</section>`;
  };

  /* ---------- закупка ---------- */
  const qty = t => `${K.num(t.кол, 1)}\u00a0${t.ед === 'порция' ? K.plural(t.кол, ['порция', 'порции', 'порций']) : t.ед}`;
  const buy = () => {
    const s = st(), d = s.d, g = guests(d), x = K.extra.of('zagotovka'); if (!d.блюда.length) return '';
    if (!g) return '<section class="card"><h2>Закупка</h2><p class="mut">Укажите, сколько гостей, — здесь появится список продуктов.</p></section>';
    if (!x.recs.length) return `<section class="card"><h2>Закупка</h2><p class="mut">${x.fresh ? 'Рецептов заготовок в хранилище пока нет.' : x.offline ? 'Нет связи — рецепты не загрузились. Нажмите «Обновить», когда появится интернет.' : 'Загружаю рецепты…'}</p></section>`;
    const z = нбЗакупка(rec(), d.блюда, g), all = z.строки.reduce((a, t) => a + (t.сумма || 0), 0), no = z.строки.filter(t => t.сумма === null).length, grp = {}; z.строки.forEach(t => (grp[t.группа] ||= []).push(t));
    return `<details class="card fin ns-buy" data-k="buy" ${s.buy ? 'open' : ''}><summary><span>Закупка на ${K.count(g, ['гостя', 'гостей', 'гостей'])} <small>${K.count(z.строки.length, ['позиция', 'позиции', 'позиций'])} · ${K.rub(all)}</small></span></summary>
      <div class="ns-do"><button type="button" class="btn ghost" data-act="ns-copy">${K.ic('copy')} Скопировать</button><button type="button" class="btn ghost" data-act="ns-print">${K.ic('print')} Напечатать</button></div>
      ${z.без_карты.length ? `<p class="ns-w">Без карты, в списке их нет: ${names(z.без_карты, 6)}.</p>` : ''}${no ? `<p class="mut sm">Нет цены у ${K.count(no, ['позиции', 'позиций', 'позиций'])} — в сумму не вошли.</p>` : ''}
      ${Object.entries(grp).map(([t, l]) => `<h3>${K.esc(t)}</h3>${l.map((r, i) => r.блюда.length ? `<details class="ns-g" data-k="g-${K.esc(t)}-${i}"><summary><span>${K.esc(K.cap(r.имя))}</span><b>${qty(r)}</b><i>${r.сумма === null ? 'нет цены' : K.rub(r.сумма)}</i></summary><p>В блюдах: ${K.esc(r.блюда.join(', '))}</p></details>` : `<div class="ns-g"><span>${K.esc(K.cap(r.имя))}</span><b>${qty(r)}</b><i>${r.сумма === null ? 'нет цены' : K.rub(r.сумма)}</i></div>`).join('')}`).join('')}</details>`;
  };
  const shop = () => { const d = st().d, z = нбЗакупка(rec(), d.блюда, guests(d)), grp = {}; z.строки.forEach(t => (grp[t.группа] ||= []).push(t)); return { t: `${d.имя.trim() || 'Набор'} — закупка на ${K.count(guests(d), ['гостя', 'гостей', 'гостей'])}`, grp: Object.entries(grp), no: z.без_карты }; };
  K.acts['ns-copy'] = async () => { const x = shop(); await K.clip([x.t, ...x.grp.map(([t, l]) => `${t}:\n${l.map(r => `${K.cap(r.имя)} — ${qty(r)}`).join('\n')}`), x.no.length ? `Посчитать отдельно (нет карты): ${x.no.join(', ')}` : ''].filter(Boolean).join('\n\n').replace(/\u00a0/g, ' ')); K.toast('Список скопирован — можно вставить в WhatsApp'); };
  K.acts['ns-print'] = () => { const x = shop(); K.printOut(`<h1>${K.esc(x.t)}</h1><div class="pr-c">${x.grp.map(([t, l]) => `<section><h2>${K.esc(t)}</h2><table>${l.map(r => `<tr><td class="q"></td><td>${K.esc(K.cap(r.имя))}</td><td class="r">${qty(r)}</td></tr>`).join('')}</table></section>`).join('')}</div>${x.no.length ? `<p>Посчитать отдельно, нет карты: ${K.esc(x.no.join(', '))}</p>` : ''}`); };

  /* ---------- перерисовка по частям: поле, в котором печатают, не теряет место ---------- */
  const paint = (...skip) => {
    const open = K.$$('#view details[data-k][open]').map(e => e.dataset.k), y = K.scroller().scrollTop;
    for (const [q, f] of [['#ns-rows', rows], ['#ns-price', money], ['#ns-near', near], ['#ns-buy', buy]]) if (!skip.includes(q)) K.paint(q, f());
    K.$$('#view details[data-k]').forEach(e => { if (e.dataset.k !== 'buy' && open.includes(e.dataset.k)) e.open = true; }); K.scroller().scrollTop = y;
    const t = K.$('[data-act=ns-twin]'); if (t) t.disabled = !st().d.блюда.length;
    touch(); K.dock();
  };
  const onPrice = v => { const s = st(), d = s.d, n = sum(d); d.доля = null; d.цена = +v > 0 ? Math.round(+v) : null; const p = price(d), r = p && нбИтог(n, p, guests(d)), eq = n.полный ? '' : '≈ '; K.$('#ns-big').innerHTML = p ? eq + K.rub(p) : 'цены пока нет'; K.$('#ns-sum').innerHTML = lines(n, r, guests(d), eq); K.$$('.ns-sh button').forEach(b => b.setAttribute('aria-pressed', 'false')); paint('#ns-rows', '#ns-price', '#ns-buy'); };
  K.inputs['ns-slide'] = el => { K.$('[data-input=ns-price]').value = el.value; onPrice(el.value); };
  K.inputs['ns-price'] = el => { const r = K.$('[data-input=ns-slide]'); if (+el.value > +r.max) r.max = Math.ceil(el.value / 10) * 10; r.value = el.value; onPrice(el.value); };
  K.inputs['ns-name'] = el => { st().d.имя = el.value; touch(); K.dock(); };
  K.inputs['ns-note'] = el => { st().d.заметка = el.value; touch(); K.dock(); };
  K.inputs['ns-guests'] = el => { st().d.гостей = el.value; K.$$('[data-act=ns-g]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.v === guests(st().d))); paint('#ns-rows'); };
  K.acts['ns-g'] = el => { st().d.гостей = +el.dataset.v; K.$('[data-input=ns-guests]').value = el.dataset.v; K.$$('[data-act=ns-g]').forEach(b => b.setAttribute('aria-pressed', b === el)); paint('#ns-rows'); };
  K.acts['ns-kit'] = el => { const s = st(); s.d.кухня = el.dataset.v; s.sect = ''; K.stay(el); touch(); };
  K.acts['ns-share'] = el => { const d = st().d; d.доля = +el.dataset.v; d.цена = null; paint('#ns-rows', '#ns-buy'); K.$(`[data-act=ns-share][data-v="${el.dataset.v}"]`)?.focus({ preventScroll: true }); };
  K.acts['ns-n'] = el => { const [i, v] = el.dataset.v.split(':'), x = st().d.блюда[i], n = +x.порций > 0 ? +x.порций : 1; x.порций = v === '+' ? Math.min(99, n < 2 ? n + .5 : Math.floor(n) + 1) : v === '-' ? Math.max(.5, n <= 2 ? n - .5 : Math.ceil(n) - 1) : +v; paint(); K.$(`[data-act=ns-n][data-v="${el.dataset.v}"]`)?.focus({ preventScroll: true }); };
  K.acts['ns-del'] = el => { st().d.блюда.splice(+el.dataset.v, 1); paint(); };
  K.acts['ns-all'] = () => { st().all = true; paint('#ns-rows', '#ns-price', '#ns-buy'); };
  document.addEventListener('toggle', e => { if (e.target.dataset?.k === 'buy' && e.target.closest('#ns-buy')) st().buy = e.target.open; }, true);

  /* ---------- добавить из меню ---------- */
  const head = t => `<div class="dlg-h"><h2>${t}</h2><button type="button" class="ib" data-act="dlg-close" aria-label="Закрыть">${K.ic('x')}</button></div>`;
  const menu = () => K.store.all('blyudo').filter(b => b.кухня === st().d.кухня);
  const found = () => {
    const s = st(), l = K.sorter(menu().filter(b => s.q.trim() ? K.match(`${b.имя} ${b.группа}`, s.q) : !s.sect || b.раздел === s.sect), b => b.имя, 1), on = new Set(s.d.блюда.map(x => x.блюдо)), max = 60; if (!l.length) return '<p class="mut ns-0">Ничего не нашлось. Чего нет в меню, добавьте кнопкой «Своё».</p>';
    return l.slice(0, max).map(b => `<button type="button" class="ns-f" data-act="ns-pick" data-v="${K.esc(b.id)}" aria-pressed="${on.has(b.id)}"><span><b>${K.esc(b.имя)}</b><small>${K.has(b.цена) ? `в меню ${K.rub(b.цена)}` : 'цены в меню нет'} · ${K.has(b.себестоимость) && b.цвет !== 'seryi' ? `продуктов ${K.rub(b.себестоимость)}` : 'карты нет'}</small></span><i>${on.has(b.id) ? K.ic('check') : K.ic('plus')}</i></button>`).join('') + (l.length > max ? `<p class="mut sm">Показаны первые ${max} — уточните поиск или группу.</p>` : '');
  };
  const chips = () => { const h = new Set(menu().map(b => b.раздел)), s = st(), b = (v, t) => `<button type="button" data-act="ns-sect" data-v="${v}" aria-pressed="${!s.q && s.sect === v}">${t}</button>`; return b('', 'Всё') + K.SECT.filter(x => h.has(x.id)).map(x => b(x.id, x.t)).join(''); };
  const done = () => { const n = st().d.блюда.length; return n ? `Готово · в наборе ${K.count(n, ['строка', 'строки', 'строк'])}` : 'Готово'; };
  K.acts['ns-add'] = () => { const s = st(); s.q = ''; s.sect = ''; K.dialog(`${head(`Меню «${K.KUH[s.d.кухня] || ''}»`)}<div class="ns-dl">${K.searchBox('ns-q', '', 'Найти блюдо')}<div class="chips ns-ch" id="ns-ch">${chips()}</div><div class="ns-fl" id="ns-fl">${found()}</div><button type="button" class="btn" data-act="dlg-close" id="ns-ok">${done()}</button></div>`); };
  K.inputs['ns-q'] = el => { st().q = el.value; K.paint('#ns-ch', chips()); K.paint('#ns-fl', found()); };
  K.acts['ns-sect'] = el => { const s = st(); s.sect = el.dataset.v; s.q = ''; K.$('[data-input=ns-q]').value = ''; K.$$('#ns-ch button').forEach(b => b.setAttribute('aria-pressed', b === el)); K.paint('#ns-fl', found()); K.$('#ns-fl').scrollTop = 0; };
  K.acts['ns-pick'] = el => { const d = st().d, id = el.dataset.v, i = d.блюда.findIndex(x => x.блюдо === id), on = i < 0; on ? d.блюда.push({ блюдо: id, имя: K.store.get(id).имя, порций: 1 }) : d.блюда.splice(i, 1); el.setAttribute('aria-pressed', on); K.$('i', el).innerHTML = K.ic(on ? 'check' : 'plus'); K.$('#ns-ok').textContent = done(); paint(); };
  K.acts['ns-own'] = () => { K.dialog(`${head('Своё')}<p class="mut">Чего нет в меню: финики, вода, аренда посуды.</p><label class="fld">Название<input type="text" id="ns-o1" maxlength="60" autocomplete="off"></label><label class="fld">Рублей на гостя<input type="text" inputmode="decimal" id="ns-o2" maxlength="8" autocomplete="off" placeholder="можно оставить пустым"></label><button type="button" class="btn" data-act="ns-own-ok">Добавить</button>`); };
  K.acts['ns-own-ok'] = () => { const t = K.$('#ns-o1').value.trim(), v = K.$('#ns-o2').value.trim().replace(',', '.'); if (!t) { K.toast('Впишите название'); K.$('#ns-o1').focus(); return; } if (v && !(+v >= 0)) { K.toast('Цена — числом'); K.$('#ns-o2').focus(); return; } st().d.блюда.push({ имя: K.cap(t), ...(v ? { цена: +v } : {}), порций: 1 }); K.closeDialog(); paint(); };

  /* ---------- сохранить, скопировать, удалить ---------- */
  const save = async el => {
    const s = st(), d = s.d, t = d.имя.trim(); if (!t) { K.toast('Впишите название набора'); K.$('[data-input=ns-name]').focus(); return; }
    const p = price(d), data = { имя: t, кухня: d.кухня, гостей: guests(d), цена: p, блюда: d.блюда, заметка: d.заметка.trim(), продукты_были: sum(d).продукты, дата: K.iso(K.now()) }; el.disabled = true;
    try {
      const id = source() ? (await K.store.put('nabor', [{ id: s.id, data }]), s.id) : (await K.store.create('nabor', data)).id; keep(null); s.d = null; s.id = null; K.toast('Набор сохранён');
      if (location.hash === `#/${ID}/${id}`) K.route(true); else location.replace(`#/${ID}/${encodeURIComponent(id)}`);
    } catch (e) { el.disabled = false; K.toast('Не сохранилось: ' + K.why(e)); }
  };
  K.acts['ns-save'] = save;
  K.acts['ns-twin'] = () => { const s = st(), d = { ...s.d, имя: `${s.d.имя.trim() || 'Набор'} — копия`, блюда: s.d.блюда.map(x => ({ ...x })) }; keep({ id: NEW, d }); s.d = null; s.id = null; K.go(ID, NEW); K.toast('Это копия — поправьте и сохраните'); };
  K.acts['ns-kill'] = () => { const r = source(); K.dialog(`${head(r ? 'Удалить набор?' : 'Очистить набор?')}<p>${r ? `«${K.esc(r.имя)}» удалится насовсем.` : 'Всё, что набрано здесь, сотрётся.'}</p><button type="button" class="btn" data-act="ns-kill-ok">${r ? 'Удалить' : 'Очистить'}</button><button type="button" class="btn ghost" data-act="dlg-close">Оставить</button>`); };
  K.acts['ns-kill-ok'] = async el => { const r = source(), s = st(); el.disabled = true; try { if (r) await K.store.remove('nabor', r.id); keep(null); s.d = null; s.id = null; K.closeDialog(); K.toast(r ? 'Набор удалён' : 'Очищено'); if (location.hash === `#/${ID}`) K.route(true); else location.replace(`#/${ID}`); } catch (e) { el.disabled = false; K.toast('Не удалилось: ' + K.why(e)); } };
  K.acts['ns-undo'] = () => { const s = st(); keep(null); take(s.id); K.route(true); K.toast('Вернули, как было сохранено'); };
  K.acts['ns-new'] = () => { const k = read(); if (k?.id === NEW) keep(null); const s = st(); s.d = null; s.id = null; K.go(ID, NEW); };

  /* ---------- экраны ---------- */
  const grown = () => {
    const r = source(); if (!r || !(r.продукты_были > 0)) return ''; const now = нбНабор(rec(), r.блюда).продукты, x = now / r.продукты_были - 1; if (Math.abs(x) <= GROW) return '';
    return `<div class="note">${K.ic('trend')}<span>Продукты для этого набора ${x > 0 ? 'подорожали' : 'подешевели'} на ${K.pct(Math.abs(x))}: ${r.дата ? `${K.day(r.дата)} было` : 'было'} ${K.rub(r.продукты_были)} с гостя, сейчас ${K.rub(now)}.${K.has(r.цена) ? ' Цена набора осталась прежней.' : ''}</span></div>`;
  };
  const build = () => {
    const s = st(), d = s.d, ks = kits(), r = source();
    return `${saved().length ? `<div class="crumb ns-c"><a class="btn ghost" href="#/${ID}">${K.ic('back')} Все наборы</a></div>` : ''}${grown()}<div class="ns">
      <section class="card ns-top"><label class="fld">Название<input type="text" value="${K.esc(d.имя)}" data-input="ns-name" maxlength="80" placeholder="Например, «Ифтар ${K.now().getFullYear() + (K.now().getMonth() > 3 ? 1 : 0)}»" autocomplete="off"></label>
        <div class="fld"><span id="ns-gl">Сколько гостей</span><div class="ns-gs"><div class="seg" role="group" aria-labelledby="ns-gl">${GUESTS.map(g => `<button type="button" data-act="ns-g" data-v="${g}" aria-pressed="${guests(d) === g}">${g}</button>`).join('')}</div><input type="number" inputmode="numeric" min="0" max="100000" value="${guests(d)}" data-input="ns-guests" aria-label="Своё число гостей"></div></div>
        ${ks.length > 1 ? `<div class="fld"><span>Кухня</span>${K.seg('ns-kit', ks.map(k => [k, K.KUH[k]]), d.кухня)}</div>` : ''}</section>
      <section class="card ns-d"><h2>Блюда набора</h2><div id="ns-rows">${rows()}</div><div class="ns-do"><button type="button" class="btn" data-act="ns-add">${K.ic('plus')} Добавить</button><button type="button" class="btn ghost" data-act="ns-own">${K.ic('plus')} Своё</button></div></section>
      <div class="ns-side"><section class="card" id="ns-price">${money()}</section><div id="ns-near">${near()}</div></div>
      <div id="ns-buy">${buy()}</div>
      <section class="card ns-end"><label class="fld">Заметка<textarea rows="2" data-input="ns-note" maxlength="600" placeholder="Кому, когда, что обещали">${K.esc(d.заметка)}</textarea></label><div class="ns-do"><button type="button" class="btn ghost" data-act="ns-twin" ${d.блюда.length ? '' : 'disabled'}>${K.ic('copy')} Скопировать набор</button><button type="button" class="btn quiet" data-act="ns-kill">${r ? 'Удалить' : 'Очистить'}</button></div></section></div>`;
  };
  const card = r => { const n = нбНабор(rec(), r.блюда), i = r.цена > 0 && нбИтог(n, r.цена, r.гостей), d = read(); return `<a class="card ns-card" href="#/${ID}/${encodeURIComponent(r.id)}"><b>${K.esc(r.имя)}</b><span class="mut">${[K.KUH[r.кухня], K.count(r.гостей || 0, GS), K.count((r.блюда || []).length, ['строка', 'строки', 'строк'])].filter(Boolean).join(' · ')}</span><span class="ns-cp ${n.полный ? '' : 'dim'}">${K.has(r.цена) ? `${n.полный ? '' : '≈ '}${K.rub(r.цена)}` : 'без цены'}</span>${i ? `<span class="mut">продуктов ${K.pct(i.доля)} · остаётся ${K.rub(i.остаётся)} с гостя</span>` : ''}${d?.id === r.id ? '<span class="tag warm">есть несохранённые правки</span>' : ''}</a>`; };
  const shelf = () => { const l = saved(), k = read(); return `<div class="stack"><div class="ns-do"><button type="button" class="btn" data-act="ns-new">${K.ic('plus')} Новый набор</button></div>${k?.id === NEW ? `<div class="note">${K.ic('note')}<span>Есть несохранённый набор${k.d.имя ? ` «${K.esc(k.d.имя)}»` : ''}.</span><a class="btn quiet" href="#/${ID}/${NEW}">Продолжить</a></div>` : ''}<div class="grid">${l.map(card).join('')}</div></div>`; };

  let shown; // какой набор сейчас на экране: другой адрес — рисуем заново
  K.section({
    id: ID, title: 'Собрать набор', icon: 'calc', kinds: ['blyudo'], group: 'Кухня',
    enter(id) { const v = id || (saved().length ? null : NEW), s = st(), gone = v && v !== NEW && K.store.get(v)?.kind !== 'nabor', to = gone ? null : v; if (to && (s.id !== to || !s.d)) take(to); if (!to) { s.id = null; s.d = null; } if (gone && K.store.recs.length) K.toast('Этого набора больше нет'); const other = shown !== to || K.cur.sec?.id !== ID; shown = to; return other; },
    render: () => st().d ? build() : shelf(),
    after() { K.extra.need('zagotovka').then(() => { if (K.cur.sec?.id === ID && st().d && K.$('#ns-buy')) K.paint('#ns-buy', buy()); }); },
    again: () => K.extra.need('zagotovka', true),
    dock: () => { if (!st().d || !changed()) return ''; const p = st().d.блюда.length ? price(st().d) : null, r = source(); return `<span class="ns-dk">${p ? `<b>${sum(st().d).полный ? '' : '≈ '}${K.rub(p)}</b> с гостя` : 'не сохранено'}</span>${r ? '<button type="button" class="btn quiet" data-act="ns-undo">Вернуть</button>' : ''}<button type="button" class="btn" data-act="ns-save">Сохранить</button>`; },
  });
})();
