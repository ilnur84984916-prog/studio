/* Меню и карточка блюда */
(() => {
  const def = { kitchen: 'all', q: '', sect: null, group: null, color: 'all', sort: 'имя', dir: 1 };
  const st = () => { const s = K.st.menu = { ...def, ...(K.st.menu || {}) }; s.color ||= 'all'; s.sel ||= new Set(); return s; };
  let drawn = null;
  const wide = matchMedia('(min-width:1024px)');
  wide.addEventListener('change', () => { if (K.cur.sec) K.route(true); });
  K.isWide = () => wide.matches;

  const inKitchen = () => { const s = st(); return K.store.all('blyudo').filter(b => s.kitchen === 'all' || b.кухня === s.kitchen); };
  const fits = b => st().color === 'all' || b.цвет === st().color;
  const title = id => K.SECT.find(x => x.id === id)?.t || '';
  const named = (b, q) => K.match(`${b.имя} ${b.группа} ${title(b.раздел)} ${(b.не_хватает || []).join(' ')}`, q);
  /* поиск идёт по всему меню, а не внутри открытого раздела: иначе «рыба» в салатах ничего не находит */
  const found = () => { const s = st(); return inKitchen().filter(b => fits(b) && (s.q ? named(b, s.q) : (!s.sect || b.раздел === s.sect) && (!s.group || b.группа === s.group))); };
  const inside = () => { const s = st(); return s.q.trim().length < 3 ? [] : inKitchen().filter(b => fits(b) && !named(b, s.q) && (b.состав || []).some(x => K.match(`${x.имя} ${K.store.get(x.продукт)?.группа || ''}`, s.q))); };
  const changed = b => b.печать?.изменилось;
  const kits = () => { const has = [...new Set(K.store.all('blyudo').map(b => b.кухня))]; return Object.keys(K.KUH).filter(k => has.includes(k)); };

  const tiles = () => {
    const s = st(), g = {};
    inKitchen().forEach(b => { const x = g[b.раздел] ||= { n: 0, ok: 0 }; x.n++; if (b.цвет === 'zelyonyi') x.ok++; });
    return K.SECT.filter(({ id }) => g[id]).map(({ id, t }) => { const x = g[id]; return `<button type="button" class="tile" data-act="menu-sect" data-v="${id}" aria-pressed="${!s.q && s.sect === id}"><img src="img/menu/${id}.webp" alt="" width="56" height="56" loading="lazy" decoding="async" onerror="this.remove()"><span><b>${t}</b><small class="nw">готово ${x.ok} из ${x.n}</small><i class="pb"><i style="width:${x.ok / x.n * 100}%"></i></i></span></button>`; }).join('');
  };
  /* группы внутри раздела: «Вторые блюда» → из птицы, из рыбы… */
  const inSect = () => { const g = {}; if (st().sect) inKitchen().filter(b => b.раздел === st().sect).forEach(b => { const x = g[b.группа] ||= { n: 0, k: new Set() }; x.n++; x.k.add(b.кухня); }); return Object.entries(g).sort((a, b) => b[1].n - a[1].n); };
  const short = g => { const x = inSect().find(([t]) => t === g); return K.grpShort(g, x ? [...x[1].k] : []); };
  const groups = () => {
    const s = st(), g = inSect(); if (s.q || g.length < 2) return '';
    const b = (v, t, n) => `<button type="button" data-act="menu-group" data-v="${K.esc(v)}" aria-pressed="${(s.group || '') === v}">${t} <small>${n}</small></button>`;
    return b('', 'Все', g.reduce((a, x) => a + x[1].n, 0)) + g.map(([t, x]) => b(t, K.esc(short(t)), x.n)).join('');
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
  const table = (rows, also = []) => {
    const s = st(), all = rows.length && rows.every(b => s.sel.has(b.id)), h = (k, t, c) => K.th('menu-sort', s, k, t, c);
    return `<div class="tw"><table class="tbl"><thead><tr><th class="cbx"><label class="cb"><input type="checkbox" data-input="menu-all" ${all ? 'checked' : ''} aria-label="Отметить все в списке"></label></th>
      ${h('имя', 'Блюдо')}${h('цвет', 'Калькуляция')}${h('группа', 'Группа', 'w3')}${s.kitchen === 'all' ? h('кухня', 'Кухня', 'w3') : ''}${h('цена', 'Цена', 'r')}${h('себ', 'Себестоимость', 'r w1')}${h('ост', 'Остаётся', 'r w2')}${h('доля', 'Доля продуктов', 'r w1')}${h('печать', 'Печать', 'w4')}</tr></thead>
      <tbody>${[...rows, ...(also.length ? [null] : []), ...also].map(b => !b ? `<tr class="sub"><td colspan="10">${rows.length ? 'Ещё есть в составе' : 'В названиях нет, но есть в составе'} · ${also.length}</td></tr>` : `<tr data-row="${K.esc(b.id)}"><td class="cbx">${cb(b)}</td><td class="nm"><a href="#/menu/${K.esc(b.id)}">${K.esc(b.имя)}</a></td><td>${K.chip(b.цвет)}</td><td class="w3">${K.esc(b.группа)}</td>${s.kitchen === 'all' ? `<td class="w3">${K.esc(K.KUH[b.кухня] || b.кухня)}</td>` : ''}<td class="r">${K.rub(b.цена)}</td><td class="r w1">${K.rub(b.себестоимость)}</td><td class="r w2">${K.rub(K.dish.left(b))}</td><td class="r w1">${K.pct(K.dish.share(b))}${b.дорогое ? ' <span class="tag hot" title="Продукты занимают слишком большую часть цены">₽</span>' : ''}</td><td class="w4">${b.печать?.когда ? K.day(b.печать.когда) + (changed(b) ? ' <span class="tag warm">изменилось</span>' : '') : '<span class="mut">—</span>'}</td></tr>`).join('')}</tbody></table></div>`;
  };

  const flat = () => { const s = st(); return K.isWide() || s.sect || s.q || s.color !== 'all'; };
  /* строка над списком на телефоне: где я и как вернуться */
  const crumb = () => {
    const s = st(); if (K.isWide() || !flat()) return '';
    const n = found().length + (s.q ? inside().length : 0), back = (act, t) => `<button type="button" class="btn ghost" data-act="${act}">${K.ic('back')} ${t}</button>`;
    return s.q ? back('menu-reset', 'Всё меню') + `<span>нашлось <b>${K.count(n, K.BL)}</b></span>` : s.sect ? back('menu-up', 'Разделы') + `<span><b>${title(s.sect)}</b><br>${K.count(n, K.BL)}</span><button type="button" class="ib pr-all" data-act="menu-set" data-v="group" aria-label="Отметить всё из этого списка для печати">${K.ic('print')}</button>` : back('menu-reset', 'Всё меню') + `<span><b>${K.COL[s.color]?.t || ''}</b> · ${K.count(n, K.BL)}</span>`;
  };
  /* длинный список на телефоне разбит подзаголовками */
  const split = rows => {
    const s = st(), key = b => s.sect ? short(b.группа) : title(b.раздел), g = {}; if (s.q || s.group) return cards(rows);
    rows.forEach(b => (g[key(b)] ||= []).push(b)); const e = Object.entries(g), at = s.sect ? inSect().map(([t]) => short(t)) : K.SECT.map(x => x.t);
    return e.length < 2 ? cards(rows) : e.sort((a, b) => at.indexOf(a[0]) - at.indexOf(b[0])).map(([t, l]) => `<h2 class="sub-h">${K.esc(t)} <small>${l.length}</small></h2>${cards(l)}`).join('');
  };
  const list = () => {
    if (!flat()) return '';
    const s = st(), by = l => K.sorter(l, cols[s.sort] || cols.имя, s.dir), rows = by(found()), also = s.q ? by(inside()) : [];
    K.found = rows.length + also.length;
    if (!K.found) return K.empty('Ничего не нашлось', s.color !== 'all' ? 'Попробуйте другое слово или снимите отбор «Показать».' : 'Попробуйте другое слово.');
    return K.isWide() ? table(rows, also) : (rows.length ? split(rows) : '') + (also.length ? `<h2 class="sub-h">${rows.length ? 'Ещё есть в составе' : 'В названиях нет, но есть в составе'} <small>${also.length}</small></h2>${cards(also)}` : '');
  };

  const sets = () => {
    const s = st(), base = inKitchen(), red = base.filter(b => b.цвет === 'krasnyi').length, ch = base.filter(changed).length;
    const b = (v, t) => `<button type="button" data-act="menu-set" data-v="${v}">${K.ic('print')}${t}</button>`;
    if (!K.isWide() && (s.sect || s.q)) return ''; // на телефоне внутри раздела для этого есть кнопка в строке раздела
    const h = (red ? b('red', `все красные · ${red}`) : '') + (ch ? b('changed', `изменилось после печати · ${ch}`) : '') + (s.q ? '' : s.group ? b('group', `вся группа «${K.esc(s.group)}»`) : s.sect ? b('group', `весь раздел «${title(s.sect)}»`) : '');
    return h && `<span class="mut">Отметить для печати:</span>${h}`;
  };

  /* блюда двух кухонь — два файла */
  const files = j => (Array.isArray(j.ссылки) && j.ссылки.length ? j.ссылки : [j.ссылка]).map(u => typeof u === 'string' ? { u } : { u: u?.ссылка, k: K.KUH[u?.кухня] }).filter(x => /^https?:\/\//.test(x.u || ''));
  /* подпись кнопки: кухня — если она записана; нет — номер, а рядом сказано, чьи это файлы */
  const fileName = (x, i, a) => x.k ? `Открыть «${K.esc(x.k)}»` : `Открыть файл${a.length > 1 ? ' ' + (i + 1) : ''}`;
  const whose = (j, f) => { const k = [...new Set((j.блюда || []).map(i => K.store.get(i)?.кухня).filter(Boolean))].map(x => K.KUH[x] || x); return f.length > 1 && f.some(x => !x.k) && k.length > 1 ? `отдельно ${k.map(x => `«${K.esc(x)}»`).join(' и ')}` : ''; };
  const jobs = () => {
    const j = [...K.store.all('pechat')].sort((a, b) => a.id < b.id ? -1 : 1).at(-1); if (!j) return ''; const f = files(j), w = whose(j, f);
    return `<p class="job">${K.ic('print')}<span>Последняя печать: ${K.count((j.блюда || []).length, K.BL)} · ${{ готово: 'готово', ошибка: 'не вышло' + (j.почему ? ': ' + K.esc(j.почему) : '') }[j.статус] || 'готовится'}${w ? ', ' + w : ''}</span>${f.map((x, i, a) => `<a class="lnk" href="${K.esc(x.u)}" target="_blank" rel="noopener">${fileName(x, i, a)}</a>`).join('')}</p>`;
  };

  const refresh = () => {
    K.paint('#m-head', crumb()); K.paint('#m-groups', groups()); K.paint('#m-list', list()); K.paint('#m-sets', sets());
    K.$$('#m-tiles .tile').forEach(t => t.setAttribute('aria-pressed', !st().q && t.dataset.v === st().sect));
    K.$('#m-tiles').hidden = !K.isWide() && !!flat(); K.$('#m-jobs').hidden = !K.isWide() && !!flat();
    K.dock();
  };
  const reset = () => { const s = st(); s.q = ''; s.color = 'all'; s.sect = s.group = null; };
  const open = v => { const h = '#/menu' + (v ? '/r-' + v : ''); if (location.hash === h) { st().sect = v || null; K.route(true); } else location.hash = h; };
  /* открыть меню сразу с отбором — с главной и из «Прогресса» */
  K.toMenu = o => { const s = st(); reset(); s.kitchen = 'all'; Object.assign(s, o); if (s.group) s.sect = K.sectOf({ группа: s.group }).id; K.go('menu', s.sect && 'r-' + s.sect); };

  K.acts['menu-kitchen'] = el => {
    const s = st(), has = k => inKitchen().some(b => b[k[0]] === k[1]); s.kitchen = el.dataset.v;
    if (s.group && !has(['группа', s.group])) s.group = null;
    s.sect && !has(['раздел', s.sect]) ? open(null) : K.route(true);
  };
  K.acts['menu-sect'] = el => { const s = st(), v = el.dataset.v, again = !s.q && s.sect === v; s.q = ''; s.group = null; open(again ? null : v); };
  K.acts['menu-group'] = el => { st().group = el.dataset.v || null; refresh(); };
  K.acts['menu-up'] = () => K.back('#/menu');
  K.acts['menu-reset'] = () => { reset(); open(null); };
  K.acts['menu-sort'] = el => { K.toggleSort(st(), el.dataset.v, ['имя', 'группа', 'кухня', 'цвет'].includes(el.dataset.v) ? 1 : -1); K.paint('#m-list', list()); };
  K.acts['menu-set'] = el => {
    const s = st(), f = { red: b => b.цвет === 'krasnyi', changed, group: b => s.group ? b.группа === s.group : b.раздел === s.sect }[el.dataset.v];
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
    if (box) { K.$('#dlg h2').textContent = ok ? 'Файл готов' : bad ? 'Не вышло' : 'Ещё готовится'; const w = j ? whose(j, f) : ''; box.innerHTML = f.length ? (w ? `<p class="mut">Файлов ${f.length}: ${w}.</p>` : '') + f.map((x, i, a) => `<a class="btn" href="${K.esc(x.u)}" target="_blank" rel="noopener">${K.ic('print')} ${fileName(x, i, a)}</a>`).join('') : `<p>${K.esc(say)}.</p>`; }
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
      ${d && m?.продано ? `<p class="mut">Если продажи не изменятся: ${K.signRub(d * m.продано)} за ${K.perName(m.с, m.по)}.</p>` : ''}`;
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
    return `<div class="card">${K.plate.hero(b)}<h2 class="d-name">${K.esc(b.имя)}</h2><p class="mut">${K.esc(K.KUH[b.кухня] || b.кухня)} · ${K.esc(b.группа)}</p>
        <p class="tags">${K.chip(b.цвет)}${costly(b)}${b.вид ? `<span class="tag">${K.esc(b.вид)}</span>` : ''}${reprint(b)}</p><p class="mut sm">${K.COL[b.цвет]?.full || ''}${b.печать?.когда ? ` · напечатано ${K.day(b.печать.когда)}` : ''}${b.повар?.кто ? ` · проверил ${K.esc(K.store.get(b.повар.кто)?.имя || b.повар.кто)}${b.повар.когда ? ' ' + K.day(b.повар.когда) : ''}` : ''}</p>
        <div class="facts"><div><small>Цена${b.цена_за ? `, ${K.perName(...b.цена_за)}` : ''}</small><b>${K.rub(b.цена)}</b></div><div><small>Себестоимость${part ? ', не вся' : ''}</small><b>${K.rub(b.себестоимость, 1)}</b></div><div><small>Остаётся с порции</small><b>${K.rub(left)}</b></div><div><small>Доля продуктов</small><b>${K.pct(share)}</b></div></div>
        <button type="button" class="btn full" data-act="print-one" data-v="${K.esc(b.id)}">${K.ic('print')} Напечатать</button></div>
      ${K.rynok.card(b)}${b.проверить ? `<div class="card miss warm"><h3>Этой себестоимости пока верить нельзя</h3><p>${K.esc(K.cap(b.проверить))}.</p></div>` : ''}
      ${(b.не_хватает || []).length ? `<div class="card miss"><h3>Чего не хватает</h3><ul>${b.не_хватает.map(x => `<li>${K.esc(x)}</li>`).join('')}</ul></div>` : ''}
      ${(b.вопросы || []).length ? `<div class="card"><h3>Спросить у повара</h3><ul class="dotl">${b.вопросы.map(x => `<li>${K.esc(x)}</li>`).join('')}</ul></div>` : ''}
      ${parts.length ? `<div class="card"><h3>Состав порции</h3>${K.plate ? K.plate.button(b) : ''}${priced.length ? K.donut(slices, `<b>${K.rub(priced.reduce((s, x) => s + x.сумма, 0))}</b>${K.has(b.себестоимость) ? 'в порции' : 'пока известно'}`) : ''}
        <table class="mini"><thead><tr><th>Продукт</th><th class="r">Брутто</th><th class="r">Нетто</th><th class="r">Сумма</th></tr></thead><tbody>${table.map(x => `<tr><td><i class="sw ${color(x)}"></i>${x.продукт && K.store.get(x.продукт) ? `<a class="lnk" href="#/produkty/${K.esc(x.продукт)}">${K.esc(x.имя)}</a>` : K.esc(x.имя)}${x.заготовка ? '<small class="mut zg">заготовка</small>' : ''}</td><td class="r">${K.has(x.брутто) ? `${K.num(x.брутто, 1)} ${K.esc(x.ед || '')}` : '—'}</td><td class="r">${K.has(x.нетто) ? K.num(x.нетто, 1) : '—'}</td><td class="r">${K.has(x.сумма) ? K.rub(x.сумма, 1) : '<span class="nd">нет цены</span>'}</td></tr>`).join('')}</tbody></table></div>` : `<div class="card"><h3>Состав порции</h3><p class="mut">${b.вид ? `Состава здесь нет: ${K.esc(b.вид)}.` : 'Калькуляции пока нет, поэтому нет и состава.'}</p></div>`}
      ${K.has(b.себестоимость) && !b.проверить ? `<div class="card"><h3>Если цена будет…</h3>${part ? '<p class="mut sm">Посчитаны не все продукты — на деле останется меньше.</p>' : ''}<div id="whatif">${whatIf(b, start)}</div><input class="range" type="range" min="${lo}" max="${hi}" step="5" value="${start}" data-input="menu-price" data-id="${K.esc(b.id)}" aria-label="Новая цена"><p class="mut sm">Просто прикинуть: ничего не сохраняется.</p></div>` : ''}
      ${K.priceLog(b.id)}${money.length ? `<div class="card"><h3>Продажи</h3>${money.map(m => `<p class="mut sm">${K.cap(K.perName(m.с, m.по))}${K.has(m.в_месяц) ? ` · примерно ${K.num(m.в_месяц)} в месяц` : ''}${m.под_заказ ? ' · под заказ' : ''}</p><div class="facts three"><div><small>Продано</small><b>${K.has(m.продано) ? K.num(m.продано) : K.ND}</b></div><div><small>Выручка</small><b>${K.rub(m.выручка)}</b></div><div><small>Прибыль</small><b>${K.rub(m.прибыль)}</b></div></div>`).join('')}</div>` : ''}`;
  };

  K.section({
    id: 'menu', title: 'Меню', icon: 'list', kinds: ['blyudo'], tab: true, group: 'Кухня', detailTitle: 'Блюдо', detail,
    render() {
      const s = st(), ks = kits(); drawn = s.sect;
      return `<div class="stack"><div class="bar m-bar">${ks.length > 1 ? K.seg('menu-kitchen', [['all', 'Все'], ...ks.map(k => [k, K.KUH[k]])], s.kitchen) : ''}${K.searchBox('menu-q', s.q, 'Найти блюдо')}${K.select('menu-color', [['all', 'все блюда'], ...Object.entries(K.COL).map(([k, v]) => [k, v.t])], s.color, 'Показать')}</div>
        <div class="tiles" id="m-tiles">${tiles()}</div><div class="crumb" id="m-head">${crumb()}</div><div class="chips grp" id="m-groups">${groups()}</div><div class="chips sets" id="m-sets">${sets()}</div><div id="m-jobs">${jobs()}</div><div id="m-list">${list()}</div></div>`;
    },
    after() { K.$('#m-tiles').hidden = K.$('#m-jobs').hidden = !K.isWide() && !!flat(); },
    /* адрес: #/menu — разделы, #/menu/r-supy — раздел, #/menu/b_12 — карточка поверх списка. true — список надо перерисовать */
    enter(id) {
      const s = st(), here = K.cur.sec?.id === 'menu';
      if (id && !id.startsWith('r-')) { const b = K.store.get(id); if (!here && b && !found().includes(b)) { reset(); s.kitchen = 'all'; } return false; }
      const v = id ? id.slice(2) : null; if (v === s.sect && (!here || v === drawn)) return false;
      s.sect = v; if (here) s.q = ''; if (!v || !inKitchen().some(b => b.раздел === v && b.группа === s.group)) s.group = null;
      return here;
    },
    path: () => 'menu' + (st().sect ? '/r-' + st().sect : ''), reset,
    dock() { const n = st().sel.size; return n ? `<button type="button" class="btn" data-act="print-sel">${K.ic('print')} Напечатать ${K.count(n, K.BL)}</button><button type="button" class="btn quiet" data-act="menu-clear">Снять</button>` : ''; },
  });
})();
