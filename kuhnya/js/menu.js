/* Меню и карточка блюда */
(() => {
  const def = { kitchen: 'all', q: '', group: null, color: 'all', sort: 'имя', dir: 1 };
  const st = () => { const s = K.st.menu = { ...def, ...(K.st.menu || {}) }; s.color ||= 'all'; s.sel ||= new Set(); return s; };
  const wide = matchMedia('(min-width:1024px)');
  wide.addEventListener('change', () => { if (K.cur.sec) K.route(true); });
  K.isWide = () => wide.matches;

  const inKitchen = () => { const s = st(); return K.store.all('blyudo').filter(b => s.kitchen === 'all' || b.кухня === s.kitchen); };
  const found = () => {
    const s = st();
    return inKitchen().filter(b => (!s.group || b.группа === s.group) && (s.color === 'all' || b.цвет === s.color) && (!s.q || K.match(`${b.имя} ${b.группа} ${(b.не_хватает || []).join(' ')}`, s.q)));
  };
  const changed = b => b.печать?.изменилось;
  const kits = () => { const has = [...new Set(K.store.all('blyudo').map(b => b.кухня))]; return Object.keys(K.KUH).filter(k => has.includes(k)); };

  const tiles = () => {
    const s = st(), g = {};
    inKitchen().forEach(b => { const x = g[b.группа] ||= { n: 0, ok: 0 }; x.n++; if (b.цвет === 'zelyonyi') x.ok++; });
    return Object.entries(g).sort((a, b) => b[1].n - a[1].n).map(([t, x]) => `<button type="button" class="tile" data-act="menu-group" data-v="${K.esc(t)}" aria-pressed="${s.group === t}">${K.ring(x.ok, x.n, { big: x.ok === x.n ? K.ic('check') : ' ' })}<span><b>${K.esc(t)}</b><small class="nw">готово ${x.ok} из ${x.n}</small></span></button>`).join('');
  };

  const cb = b => `<label class="cb"><input type="checkbox" data-input="menu-check" value="${K.esc(b.id)}" ${st().sel.has(b.id) ? 'checked' : ''} aria-label="Отметить: ${K.esc(b.имя)}"></label>`;
  const costly = b => b.дорогое ? '<span class="tag hot" title="Продукты занимают слишком большую часть цены">₽ дорогое</span>' : '';
  const reprint = b => changed(b) ? '<span class="tag warm">изменилось после печати</span>' : '';

  const cards = rows => `<div class="dishes">${rows.map(b => `<article class="dish" data-row="${K.esc(b.id)}">${cb(b)}<a href="#/menu/${K.esc(b.id)}">
      <b class="nm">${K.esc(b.имя)}</b><span class="meta">${K.chip(b.цвет)}${st().kitchen === 'all' ? `<span class="mut">${K.esc(K.KUH[b.кухня] || b.кухня)}</span>` : ''}${costly(b)}${reprint(b)}</span>
      <span class="trio"><span><small>цена</small>${K.rub(b.цена)}</span><span><small>себестоимость</small>${K.rub(b.себестоимость)}</span><span><small>продукты</small>${K.pct(K.dish.share(b))}</span></span></a></article>`).join('')}</div>`;

  const cols = {
    цвет: b => ['zelyonyi', 'zhyoltyi', 'krasnyi', 'seryi'].indexOf(b.цвет), имя: b => b.имя, группа: b => b.группа, кухня: b => K.KUH[b.кухня] || b.кухня,
    цена: b => b.цена, себ: b => b.себестоимость, ост: K.dish.left, доля: K.dish.share, печать: b => b.печать?.когда,
  };
  const table = rows => {
    const s = st(), all = rows.length && rows.every(b => s.sel.has(b.id)), h = (k, t, c) => K.th('menu-sort', s, k, t, c);
    return `<div class="tw"><table class="tbl"><thead><tr><th class="cbx"><label class="cb"><input type="checkbox" data-input="menu-all" ${all ? 'checked' : ''} aria-label="Отметить все в списке"></label></th>
      ${h('имя', 'Блюдо')}${h('цвет', 'Калькуляция')}${h('группа', 'Группа', 'w3')}${s.kitchen === 'all' ? h('кухня', 'Кухня', 'w3') : ''}${h('цена', 'Цена', 'r')}${h('себ', 'Себестоимость', 'r w1')}${h('ост', 'Остаётся', 'r w2')}${h('доля', 'Доля продуктов', 'r w1')}${h('печать', 'Печать', 'w4')}</tr></thead>
      <tbody>${rows.map(b => `<tr data-row="${K.esc(b.id)}"><td class="cbx">${cb(b)}</td><td class="nm"><a href="#/menu/${K.esc(b.id)}">${K.esc(b.имя)}</a></td><td>${K.chip(b.цвет)}</td><td class="w3">${K.esc(b.группа)}</td>${s.kitchen === 'all' ? `<td class="w3">${K.esc(K.KUH[b.кухня] || b.кухня)}</td>` : ''}<td class="r">${K.rub(b.цена)}</td><td class="r w1">${K.rub(b.себестоимость)}</td><td class="r w2">${K.rub(K.dish.left(b))}</td><td class="r w1">${K.pct(K.dish.share(b))}${b.дорогое ? ' <span class="tag hot" title="Продукты занимают слишком большую часть цены">₽</span>' : ''}</td><td class="w4">${b.печать?.когда ? K.day(b.печать.когда) + (changed(b) ? ' <span class="tag warm">изменилось</span>' : '') : '<span class="mut">—</span>'}</td></tr>`).join('')}</tbody></table></div>`;
  };

  const list = () => {
    const s = st(), rows = K.sorter(found(), cols[s.sort] || cols.имя, s.dir);
    const flat = K.isWide() || s.group || s.q || s.color !== 'all';
    if (!flat) return '';
    const head = K.isWide() ? '' : `<div class="crumb">${s.group ? `<button type="button" class="btn ghost" data-act="menu-group" data-v="">${K.ic('back')} Все группы</button>` : ''}<span>${s.group ? `<b>${K.esc(s.group)}</b> · ` : ''}${K.count(rows.length, K.BL)}</span></div>`;
    if (!rows.length) return head + K.empty('Ничего не нашлось', 'Попробуйте другое слово или снимите фильтр.');
    return head + (K.isWide() ? table(rows) : cards(rows));
  };

  const sets = () => {
    const s = st(), base = inKitchen(), red = base.filter(b => b.цвет === 'krasnyi').length, ch = base.filter(changed).length;
    const b = (v, t) => `<button type="button" data-act="menu-set" data-v="${v}">${K.ic('print')}${t}</button>`;
    return (red ? b('red', `все красные · ${red}`) : '') + (ch ? b('changed', `изменилось после печати · ${ch}`) : '') + (s.group ? b('group', `вся группа «${K.esc(s.group)}»`) : '');
  };

  /* блюда двух кухонь — два файла */
  const files = j => (Array.isArray(j.ссылки) && j.ссылки.length ? j.ссылки : [j.ссылка]).map(u => typeof u === 'string' ? u : u?.ссылка).filter(u => /^https?:\/\//.test(u || ''));
  const jobs = () => {
    const j = [...K.store.all('pechat')].sort((a, b) => a.id < b.id ? -1 : 1).at(-1); if (!j) return '';
    return `<p class="job">${K.ic('print')}<span>Последняя печать: ${K.count((j.блюда || []).length, K.BL)} · ${{ готово: 'готово', ошибка: 'не вышло' + (j.почему ? ': ' + K.esc(j.почему) : '') }[j.статус] || 'готовится'}</span>${files(j).map((u, i, a) => `<a class="lnk" href="${K.esc(u)}" target="_blank" rel="noopener">Открыть файл${a.length > 1 ? ' ' + (i + 1) : ''}</a>`).join('')}</p>`;
  };

  const refresh = () => {
    K.paint('#m-list', list()); K.paint('#m-sets', sets());
    K.$$('#m-tiles .tile').forEach(t => t.setAttribute('aria-pressed', t.dataset.v === st().group));
    const phoneHide = !K.isWide() && (st().group || st().q || st().color !== 'all'); K.$('#m-tiles').hidden = !!phoneHide;
    K.dock();
  };

  K.acts['menu-kitchen'] = el => { const s = st(); s.kitchen = el.dataset.v; if (s.group && !inKitchen().some(b => b.группа === s.group)) s.group = null; K.route(true); };
  K.acts['menu-group'] = el => { const s = st(), v = el.dataset.v; s.group = !v || s.group === v ? null : v; if (!v) { s.q = ''; s.color = 'all'; K.route(true); } else { refresh(); if (!K.isWide()) scrollTo(0, 0); } };
  K.acts['menu-tiles'] = el => { st().allTiles = true; K.$('#m-tiles').classList.add('all'); el.remove(); };
  K.acts['menu-sort'] = el => { K.toggleSort(st(), el.dataset.v, ['имя', 'группа', 'кухня', 'цвет'].includes(el.dataset.v) ? 1 : -1); K.paint('#m-list', list()); };
  K.acts['menu-set'] = el => {
    const s = st(), f = { red: b => b.цвет === 'krasnyi', changed, group: b => b.группа === s.group }[el.dataset.v];
    inKitchen().filter(f).forEach(b => s.sel.add(b.id)); K.paint('#m-list', list()); K.dock();
  };
  K.acts['menu-clear'] = () => { st().sel.clear(); K.paint('#m-list', list()); K.dock(); };
  K.inputs['menu-q'] = el => { st().q = el.value; refresh(); };
  K.inputs['menu-color'] = el => { st().color = el.value; refresh(); };
  K.inputs['menu-check'] = el => { const s = st(); el.checked ? s.sel.add(el.value) : s.sel.delete(el.value); K.dock(); };
  K.inputs['menu-all'] = el => { const s = st(); found().forEach(b => el.checked ? s.sel.add(b.id) : s.sel.delete(b.id)); K.paint('#m-list', list()); K.dock(); };

  /* печать: файл себе — сразу; живому человеку — только после подтверждения */
  let toPrint = [];
  const who = () => (K.store.get('svodka')?.печать_куда || []).filter(x => x.код && x.подпись);
  const head = t => `<div class="dlg-h"><h2>${t}</h2><button type="button" class="ib" data-act="dlg-close" aria-label="Закрыть">${K.ic('x')}</button></div>`;
  const askPrint = ids => {
    toPrint = ids;
    const names = ids.map(i => K.store.get(i)?.имя).filter(Boolean);
    K.dialog(`${head('Напечатать ' + K.count(ids.length, K.BL))}<p class="mut">${K.esc(names.slice(0, 5).join(', '))}${names.length > 5 ? ` и ещё ${names.length - 5}` : ''}</p>
      <button type="button" class="btn" data-act="print-file">${K.ic('print')} Файл — открою сам</button>${who().map((x, i) => `<button type="button" class="btn ghost" data-act="print-who" data-v="${i}">${K.esc(x.подпись)}…</button>`).join('')}`);
  };
  const printed = (id, own) => {
    const j = K.store.get(id), box = K.$('#dlg').open && K.$(`#pr-wait[data-v="${id}"]`), ok = j?.статус === 'готово', bad = j?.статус === 'ошибка', f = j ? files(j) : [];
    const say = bad ? `Не вышло${j.почему ? ': ' + j.почему : ''}` : !ok ? 'Ещё готовится. Загляните в «Меню» чуть позже и нажмите «Обновить»' : own ? 'Файл готов' : 'Отправлено на печать';
    K.soft();
    if (box) { K.$('#dlg h2').textContent = ok ? 'Файл готов' : bad ? 'Не вышло' : 'Ещё готовится'; box.innerHTML = f.length ? f.map((u, i) => `<a class="btn" href="${K.esc(u)}" target="_blank" rel="noopener">${K.ic('print')} Открыть файл${f.length > 1 ? ' ' + (i + 1) : ''}</a>`).join('') : `<p>${K.esc(say)}.</p>`; }
    else K.toast(say + (own && ok ? ' — ссылка в «Меню»' : ''));
  };
  const send = async (el, to) => {
    el.disabled = true;
    try {
      const { id } = await K.store.create('pechat', { блюда: toPrint, куда: to, статус: 'ждёт', ссылка: null }), own = to === 'файл';
      st().sel.clear(); K.route(true);
      if (own) K.dialog(`${head('Готовлю файл')}<div id="pr-wait" data-v="${K.esc(id)}" aria-live="polite"><p class="wait">${K.ic('refresh')}<span>Обычно 10–15 секунд. Окно можно закрыть — файл появится в «Меню».</span></p></div>`);
      else { K.closeDialog(); K.toast('Просьба о печати ушла'); }
      K.store.follow(() => (K.store.get(id)?.статус || 'ждёт') !== 'ждёт', [13, 10, 25], () => printed(id, own));
    } catch (e) { el.disabled = false; K.toast('Не отправилось: ' + K.why(e)); }
  };
  K.acts['print-sel'] = () => askPrint([...st().sel]);
  K.acts['print-one'] = el => askPrint([el.dataset.v]);
  K.acts['print-file'] = el => send(el, 'файл');
  K.acts['print-who'] = el => { const x = who()[+el.dataset.v]; K.dialog(`${head('Отправить сообщение?')}<p>${K.esc(x.подпись)}: ${K.count(toPrint.length, K.BL)} на печать. Сообщение придёт человеку сразу.</p><button type="button" class="btn" data-act="print-send" data-v="${el.dataset.v}">Да, отправить</button><button type="button" class="btn ghost" data-act="dlg-close">Не отправлять</button>`); };
  K.acts['print-send'] = el => send(el, who()[+el.dataset.v].код);

  /* «если цена будет…» — только посчитать, ничего не сохраняется */
  const whatIf = (b, p) => {
    const left = p - b.себестоимость, was = K.dish.left(b), m = K.dish.money(b.id)[0], d = K.has(was) ? Math.round((left - was) * 10) / 10 : null;
    return `<div class="wi"><div><small>цена</small><b>${K.rub(p)}</b></div><div><small>останется с порции</small><b>${K.rub(left)}</b>${d ? `<i class="${d > 0 ? 'plus' : 'minus'}">${K.signRub(d)}</i>` : ''}</div><div><small>доля продуктов</small><b>${K.pct(b.себестоимость / p)}</b></div></div>
      ${d && m?.продано ? `<p class="mut">Если продажи не изменятся: ${K.signRub(d * m.продано)} за ${K.span(m.с, m.по)}.</p>` : ''}`;
  };
  K.inputs['menu-price'] = el => { const b = K.store.get(el.dataset.id); K.$('#whatif').innerHTML = whatIf(b, +el.value); };

  const detail = b => {
    const left = K.dish.left(b), share = K.dish.share(b), parts = (b.состав || []), priced = parts.filter(x => x.сумма > 0).sort((a, c) => c.сумма - a.сумма);
    const top = priced.slice(0, priced.length > 7 ? 6 : 7).slice(0, 6), rest = priced.slice(top.length), money = K.dish.money(b.id);
    const slices = top.map(x => ({ t: x.имя, v: x.сумма })); if (rest.length) slices.push({ t: 'Остальное', v: rest.reduce((s, x) => s + x.сумма, 0), rest: true });
    const color = x => { const i = top.indexOf(x); return i >= 0 ? 's' + (i + 1) : rest.includes(x) ? 'sx' : ''; };
    const table = [...priced, ...parts.filter(x => !(x.сумма > 0))];
    const lo = K.has(b.себестоимость) ? Math.max(5, Math.floor(b.себестоимость / 5) * 5) : 0, hi = Math.ceil(Math.max((b.цена || 0) * 1.6, b.себестоимость * 2.5) / 5) * 5;
    const start = b.цена || Math.round(b.себестоимость * 3 / 5) * 5;
    const part = b.цвет === 'krasnyi' && K.has(b.себестоимость); // посчитано не всё: цены или заготовки не хватает
    return `<div class="card"><h2 class="d-name">${K.esc(b.имя)}</h2><p class="mut">${K.esc(K.KUH[b.кухня] || b.кухня)} · ${K.esc(b.группа)}</p>
        <p class="tags">${K.chip(b.цвет)}${costly(b)}${b.вид ? `<span class="tag">${K.esc(b.вид)}</span>` : ''}${reprint(b)}</p><p class="mut sm">${K.COL[b.цвет]?.full || ''}${b.печать?.когда ? ` · напечатано ${K.day(b.печать.когда)}` : ''}${b.повар?.кто ? ` · проверил ${K.esc(K.store.get(b.повар.кто)?.имя || b.повар.кто)}${b.повар.когда ? ' ' + K.day(b.повар.когда) : ''}` : ''}</p>
        <div class="facts"><div><small>Цена</small><b>${K.rub(b.цена)}</b></div><div><small>Себестоимость${part ? ', не вся' : ''}</small><b>${K.rub(b.себестоимость, 1)}</b></div><div><small>Остаётся с порции</small><b>${K.rub(left)}</b></div><div><small>Доля продуктов</small><b>${K.pct(share)}</b></div></div>
        <button type="button" class="btn full" data-act="print-one" data-v="${K.esc(b.id)}">${K.ic('print')} Напечатать</button></div>
      ${b.проверить ? `<div class="card miss warm"><h3>Этой себестоимости пока верить нельзя</h3><p>${K.esc(K.cap(b.проверить))}.</p></div>` : ''}
      ${(b.не_хватает || []).length ? `<div class="card miss"><h3>Чего не хватает</h3><ul>${b.не_хватает.map(x => `<li>${K.esc(x)}</li>`).join('')}</ul></div>` : ''}
      ${(b.вопросы || []).length ? `<div class="card"><h3>Спросить у повара</h3><ul class="dotl">${b.вопросы.map(x => `<li>${K.esc(x)}</li>`).join('')}</ul></div>` : ''}
      ${parts.length ? `<div class="card"><h3>Состав порции</h3>${K.plate ? K.plate.button(b) : ''}${priced.length ? K.donut(slices, `<b>${K.rub(priced.reduce((s, x) => s + x.сумма, 0))}</b>${K.has(b.себестоимость) ? 'в порции' : 'пока известно'}`) : ''}
        <table class="mini"><thead><tr><th>Продукт</th><th class="r">Брутто</th><th class="r">Нетто</th><th class="r">Сумма</th></tr></thead><tbody>${table.map(x => `<tr><td><i class="sw ${color(x)}"></i>${x.продукт && K.store.get(x.продукт) ? `<a class="lnk" href="#/produkty/${K.esc(x.продукт)}">${K.esc(x.имя)}</a>` : K.esc(x.имя)}${x.заготовка ? '<small class="mut zg">заготовка</small>' : ''}</td><td class="r">${K.has(x.брутто) ? `${K.num(x.брутто, 1)} ${K.esc(x.ед || '')}` : '—'}</td><td class="r">${K.has(x.нетто) ? K.num(x.нетто, 1) : '—'}</td><td class="r">${K.has(x.сумма) ? K.rub(x.сумма, 1) : '<span class="nd">нет цены</span>'}</td></tr>`).join('')}</tbody></table></div>` : `<div class="card"><h3>Состав порции</h3><p class="mut">${b.вид ? `Состава здесь нет: ${K.esc(b.вид)}.` : 'Калькуляции пока нет, поэтому нет и состава.'}</p></div>`}
      ${K.has(b.себестоимость) && !b.проверить ? `<div class="card"><h3>Если цена будет…</h3>${part ? '<p class="mut sm">Посчитаны не все продукты — на деле останется меньше.</p>' : ''}<div id="whatif">${whatIf(b, start)}</div><input class="range" type="range" min="${lo}" max="${hi}" step="5" value="${start}" data-input="menu-price" data-id="${K.esc(b.id)}" aria-label="Новая цена"><p class="mut sm">Просто прикинуть: ничего не сохраняется.</p></div>` : ''}
      ${money.length ? `<div class="card"><h3>Продажи</h3>${money.map(m => `<p class="mut sm">${K.span(m.с, m.по)}${K.has(m.в_месяц) ? ` · примерно ${K.num(m.в_месяц)} в месяц` : ''}${m.под_заказ ? ' · под заказ' : ''}</p><div class="facts three"><div><small>Продано</small><b>${K.has(m.продано) ? K.num(m.продано) : K.ND}</b></div><div><small>Выручка</small><b>${K.rub(m.выручка)}</b></div><div><small>Прибыль</small><b>${K.rub(m.прибыль)}</b></div></div>`).join('')}</div>` : ''}`;
  };

  K.section({
    id: 'menu', title: 'Меню', icon: 'list', kinds: ['blyudo'], tab: true, group: 'Кухня', detailTitle: 'Блюдо', detail,
    render() {
      const s = st(), ks = kits();
      return `<div class="stack"><div class="bar">${ks.length > 1 ? K.seg('menu-kitchen', [['all', 'Все'], ...ks.map(k => [k, K.KUH[k]])], s.kitchen) : ''}${K.searchBox('menu-q', s.q, 'Найти блюдо')}${K.select('menu-color', [['all', 'все'], ...Object.entries(K.COL).map(([k, v]) => [k, v.t])], s.color, 'Показать')}</div>
        <div class="tiles ${s.allTiles ? 'all' : ''}" id="m-tiles">${tiles()}</div>${new Set(inKitchen().map(b => b.группа)).size > 12 && !s.allTiles ? '<button type="button" class="more-l tl-more" data-act="menu-tiles">Показать все группы</button>' : ''}<div class="chips sets" id="m-sets">${sets()}</div>${jobs()}<div id="m-list">${list()}</div></div>`;
    },
    after() { K.$('#m-tiles').hidden = !K.isWide() && !!(st().group || st().q || st().color !== 'all'); },
    dock() { const n = st().sel.size; return n ? `<button type="button" class="btn" data-act="print-sel">${K.ic('print')} Напечатать ${K.count(n, K.BL)}</button><button type="button" class="btn quiet" data-act="menu-clear">Снять</button>` : ''; },
  });
})();
