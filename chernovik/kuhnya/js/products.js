/* Продукты и «Подорожало» */
(() => {
  const st = () => K.st.prod ||= { q: '', group: 'use', sort: 'имя', dir: 1 };
  const last = p => (p.месяцы || []).at(-1), prev = p => (p.месяцы || []).at(-2), first = p => (p.месяцы || [])[0];
  const price = p => last(p)?.[1] ?? p.накладные?.[0]?.[1] ?? null;
  const ch = (a, b) => a && b && a[1] ? b[1] / a[1] - 1 : null;
  /* «за месяц» — только когда месяцы идут подряд; иначе это разница за всё время */
  const mNo = m => { const [y, n] = m.split('-').map(Number); return y * 12 + n; }, near = p => prev(p) && mNo(last(p)[0]) - mNo(prev(p)[0]) === 1;
  const chM = p => near(p) ? ch(prev(p), last(p)) : null, chAll = p => (p.месяцы || []).length > 2 || (prev(p) && !near(p)) ? ch(first(p), last(p)) : null;
  const old = p => last(p) && last(p)[0] !== K.iso(K.now()).slice(0, 7) ? K.month(last(p)[0]) : '';
  const per = p => `${K.rub(price(p), 1)}${K.has(price(p)) && p.ед ? `<span class="mut"> / ${K.esc(p.ед)}</span>` : ''}`;

  const cols = { имя: p => p.имя, группа: p => p.группа, цена: price, мес: chM, всё: chAll, блюд: p => (p.блюда || []).length };
  const list = () => {
    const s = st(), rows = K.sorter(K.store.all('produkt').filter(p => s.q ? K.match(`${p.имя} ${p.группа}`, s.q) : s.group === 'all' || (s.group === 'use' ? (p.блюда || []).length : p.группа === s.group)), cols[s.sort], s.dir);
    K.found = rows.length; if (!rows.length) return K.empty('Ничего не нашлось', 'Попробуйте другое слово.');
    if (!K.isWide()) return `<p class="mut sm pn">${K.count(rows.length, ['продукт', 'продукта', 'продуктов'])}${s.q ? ' по всему списку' : s.group === 'use' ? ' в блюдах' : ''}</p><div class="card rows">${rows.map(p => `<a class="row" data-row="${K.esc(p.id)}" href="#/produkty/${K.esc(p.id)}">${K.pic(p)}<span><b>${K.esc(p.имя)}</b><small>${K.esc(p.группа || '')} · ${(p.блюда || []).length ? K.count(p.блюда.length, K.BL) : 'не в блюдах'}</small></span><span class="r"><b>${per(p)}</b><small>${K.has(chM(p)) ? K.delta(chM(p)) : old(p) ? `цена: ${old(p)}` : 'за месяц нет данных'}</small></span></a>`).join('')}</div>`;
    const h = (k, t, c) => K.th('prod-sort', s, k, t, c);
    return `<div class="tw"><table class="tbl"><thead><tr>${h('имя', 'Продукт')}${h('группа', 'Группа', 'w2')}${h('цена', 'Цена', 'r')}${h('мес', 'За месяц', 'r')}${h('всё', 'За всё время', 'r w1')}${h('блюд', 'В блюдах', 'r w1')}</tr></thead><tbody>${rows.map(p => `<tr data-row="${K.esc(p.id)}"><td class="nm"><a class="wp" href="#/produkty/${K.esc(p.id)}">${K.pic(p)}<span>${K.esc(p.имя)}</span></a></td><td class="w2">${K.esc(p.группа || '')}</td><td class="r">${per(p)}${old(p) ? `<small class="mut zg">${old(p)}</small>` : ''}</td><td class="r">${K.has(chM(p)) ? K.delta(chM(p)) : '<span class="mut">—</span>'}</td><td class="r w1">${K.has(chAll(p)) ? K.delta(chAll(p)) : '<span class="mut">—</span>'}</td><td class="r w1">${(p.блюда || []).length}</td></tr>`).join('')}</tbody></table></div>`;
  };
  K.inputs['prod-q'] = el => { st().q = el.value; K.paint('#p-list', list()); };
  K.inputs['prod-group'] = el => { st().group = el.value; K.paint('#p-list', list()); };
  K.acts['prod-sort'] = el => { K.toggleSort(st(), el.dataset.v, ['имя', 'группа'].includes(el.dataset.v) ? 1 : -1); K.paint('#p-list', list()); };

  const fold = (a, n = 8) => a.length <= n + 2 ? a.join('') : `${a.slice(0, n).join('')}<details><summary>Ещё ${K.count(a.length - n, K.BL)}</summary>${a.slice(n).join('')}</details>`;
  const detail = p => {
    const inv = [...(p.накладные || [])].filter(x => K.has(x[1])).sort((a, b) => a[0] < b[0] ? -1 : 1), mon = p.месяцы || [], unit = ` ₽${p.ед ? ' / ' + p.ед : ''}`;
    const byInv = inv.length > 1, pts = byInv ? inv.map(([d, y, q, s]) => ({ x: d, y, tip: `${K.day(d)}: ${K.num(y, 1)}${unit}${s ? ' · ' + s : ''}${K.has(q) ? ` · ${K.num(q, 1)} ${p.ед || ''}` : ''}` })) : mon.map(([m, y]) => ({ x: m + '-15', y, tip: `${K.month(m, true)}: ${K.num(y, 1)}${unit}` }));
    const sup = {}; inv.forEach(([d, y, , s]) => { if (!s) return; const x = sup[s] ||= { n: 0 }; x.n++; x.d = d; x.y = y; });
    /* «дешевле» — только среди свежих цен: старая накладная поставщика ни о чём не говорит */
    const live = Object.values(sup).filter(x => K.parse(inv.at(-1)[0]) - K.parse(x.d) < 60 * 864e5), min = live.length > 1 ? Math.min(...live.map(x => x.y)) : null, dishes = (p.блюда || []).map(i => K.store.get(i)).filter(Boolean);
    return `<div class="card"><div class="d-pic">${K.pic(p)}<div><h2 class="d-name">${K.esc(p.имя)}</h2><p class="mut">${K.esc(p.группа || '')}</p></div></div>
        <div class="facts three"><div><small>Цена${old(p) ? ', ' + old(p) : ''}</small><b>${per(p)}</b></div><div><small>За месяц</small><b>${K.has(chM(p)) ? K.delta(chM(p)) : K.ND}</b></div><div><small>За всё время</small><b>${K.has(chAll(p)) ? K.delta(chAll(p)) : K.ND}</b></div></div></div>
      <div class="card"><h3>${byInv ? 'Цена по накладным' : 'Цена по месяцам'}</h3>${pts.length > 1 ? K.chart('price', w => K.line(w, pts)) : `<p class="mut">${pts.length ? `Цена известна только один раз: ${pts[0].tip}. Линии пока нет.` : 'Накладных пока нет.'}</p>`}
        ${inv.length ? `<details><summary>Все накладные · ${inv.length}</summary><table class="mini"><tbody>${[...inv].reverse().map(([d, y, q, s]) => `<tr><td>${K.day(d)}</td><td>${K.esc(s || '—')}</td><td class="r">${K.has(q) ? `${K.num(q, 1)} ${K.esc(p.ед || '')}` : '—'}</td><td class="r">${K.rub(y, 1)}</td></tr>`).join('')}</tbody></table></details>` : ''}</div>
      ${K.buysCard(p)}
      ${Object.keys(sup).length ? `<div class="card"><h3>Поставщики</h3><table class="mini"><tbody>${Object.entries(sup).sort((a, b) => a[1].y - b[1].y).map(([t, x]) => `<tr><td>${K.esc(t)}<small class="mut"> · ${K.count(x.n, ['накладная', 'накладные', 'накладных'])}</small></td><td class="r mut">${K.day(x.d)}</td><td class="r"><b>${K.rub(x.y, 1)}</b>${live.includes(x) && x.y === min ? ' <span class="tag ok">дешевле</span>' : ''}</td></tr>`).join('')}</tbody></table></div>` : ''}
      <div class="card"><h3>В каких блюдах</h3>${dishes.length ? `<div class="rows in">${fold(dishes.map(b => { const x = (b.состав || []).find(y => y.продукт === p.id); return `<a class="row" href="#/menu/${K.esc(b.id)}"><span><b>${K.esc(b.имя)}</b><small>${K.esc(K.KUH[b.кухня] || b.кухня)}</small></span><span class="r"><b>${x && K.has(x.сумма) ? K.rub(x.сумма, 1) : ''}</b><small>${x && K.has(x.сумма) ? 'в порции' : 'в заготовке'}</small></span></a>`; }))}</div>` : '<p class="mut">Пока ни в одной калькуляции.</p>'}</div>`;
  };

  K.section({
    id: 'produkty', title: 'Продукты', icon: 'box', kinds: ['produkt'], tab: true, group: 'Кухня', detailTitle: 'Продукт', detail, reset() { const s = st(); s.q = ''; s.group = 'use'; },
    render() {
      const s = st(), g = [...new Set(K.store.all('produkt').map(p => p.группа).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'ru'));
      return `<div class="stack"><div class="bar">${K.searchBox('prod-q', s.q, 'Найти продукт')}${K.select('prod-group', [['use', 'всё, что в блюдах'], ['all', 'все подряд'], ...g.map(x => [x, x])], s.group, 'Показать')}</div><div id="p-list">${list()}</div></div>`;
    },
  });

  /* ---------- На сколько подорожало ---------- */
  const gs = () => K.st.grow ||= { group: null, sort: 'рост', dir: -1 };
  const rowsOf = a => (a || []).map(x => typeof x === 'string' ? { продукт: x } : x).map(x => { const p = K.store.get(x.продукт); return { ...x, имя: x.имя || p?.имя || 'Без названия', группа: p?.группа || '', ед: p?.ед, рост: K.has(x.было) && x.было && K.has(x.стало) ? x.стало / x.было - 1 : null, есть: !!p }; });
  const goods = (rows, sortable) => {
    const s = gs(), h = (k, t, c) => sortable ? K.th('grow-sort', s, k, t, c) : `<th class="${c || ''}">${t}</th>`;
    return `<div class="tw"><table class="tbl g"><thead><tr>${h('имя', 'Товар')}${h('было', 'Было', 'r')}${h('стало', 'Стало', 'r')}${h('рост', 'Рост', 'r')}</tr></thead><tbody>${rows.map(x => `<tr><td class="nm">${x.есть ? `<a class="wp" href="#/produkty/${K.esc(x.продукт)}">${K.pic(K.store.get(x.продукт))}<span>${K.esc(x.имя)}</span></a>` : K.esc(x.имя)}${x.почему ? `<small class="mut zg">${K.esc(x.почему)}</small>` : ''}</td><td class="r">${K.has(x.было) ? K.rub(x.было, 1) : '—'}</td><td class="r">${K.has(x.стало) ? K.rub(x.стало, 1) : '—'}</td><td class="r">${K.has(x.рост) ? K.delta(x.рост) : '—'}</td></tr>`).join('')}</tbody></table></div>`;
  };
  const list2 = () => {
    const s = gs(), k = K.pair.cur, rows = K.sorter(rowsOf(k.изменилось).filter(x => !s.group || x.группа === s.group), x => x[s.sort], s.dir);
    return `<h2>Было → стало ${s.group ? `<button type="button" class="tag ok x" data-act="grow-group" data-v="${K.esc(s.group)}">${K.esc(s.group)} ✕</button>` : `<small>${K.count(rows.length, ['товар', 'товара', 'товаров'])}</small>`}</h2>${rows.length ? goods(rows, true) : '<p class="mut">В этой группе цены не изменились.</p>'}`;
  };
  K.acts['grow-sort'] = el => { K.toggleSort(gs(), el.dataset.v, el.dataset.v === 'имя' ? 1 : -1); K.paint('#g-list', list2()); };
  K.acts['grow-group'] = el => { const s = gs(); s.group = s.group === el.dataset.v ? null : el.dataset.v; K.route(true); };

  const months = k => {
    const next = m => { const [y, n] = m.split('-').map(Number); return n === 12 ? `${y + 1}-01` : `${y}-${String(n + 1).padStart(2, '0')}`; };
    const pairs = K.pair.all().filter(x => next(x.с) === x.по && x.по <= k.по).sort((a, b) => a.с < b.с ? -1 : 1);
    const inside = pairs.filter(x => x.с >= k.с), take = inside.length >= 3 ? inside : pairs.slice(-6);
    if (!take.length) return [];
    const out = []; for (let m = take[0].по; m <= k.по && out.length < 24; m = next(m)) { const x = take.find(q => q.по === m); out.push({ m, y: x?.рост ?? null }); }
    return out;
  };

  K.section({
    id: 'podorozhalo', title: 'Подорожало', icon: 'trend', kinds: ['korzina'], group: 'Кухня', head: () => 'На сколько подорожало',
    render() {
      const k = K.pair.cur, s = gs(); if (!k) return K.empty('Расчёта пока нет', 'Он появится, когда придут накладные хотя бы за два месяца.');
      const g = Object.entries(k.группы || {}).filter(([, v]) => K.has(v)).sort((a, b) => b[1] - a[1]), m = months(k), doubt = rowsOf(k.сомнение);
      if (s.group && !(k.группы || {})[s.group] && k.группы?.[s.group] !== 0) s.group = null;
      return `<div class="two"><div class="stack"><section class="card">${K.pair.picker()}<div class="hero">${K.signPct(k.рост)}</div>
          <p class="mut">Продукты: ${K.month(k.с)} → ${K.month(k.по)}. ${K.has(k.товаров) ? `Сравнили ${K.count(k.товаров, ['товар', 'товара', 'товаров'])}` : ''}${K.has(k.покрытие) ? `, это ${K.pct(k.покрытие)} закупки` : ''}.</p>
          ${k.замена_месяца ? `<p class="mut sm">Для ${K.count(k.замена_месяца, ['товара', 'товаров', 'товаров'])} начальная цена взята из следующего месяца: в первом их не покупали.</p>` : ''}${K.open(K.sections.find(x => x.id === 'zakupki')) ? '<p class="to"><a class="lnk" href="#/zakupki">Сколько и на какую сумму брали по месяцам</a></p>' : ''}</section>
        ${g.length ? `<section class="card"><h2>По группам</h2>${K.hbars(g.map(([t, v]) => ({ t, key: t, v, val: K.signPct(v), on: s.group === t, tip: `${t}: ${K.signPct(v)}` })), { act: 'grow-group' })}</section>` : ''}
        ${m.length ? `<section class="card"><h2>По месяцам <small>каждый к предыдущему</small></h2>${K.chart('months', w => K.columns(w, m.map(x => ({ t: K.month3(x.m), y: x.y, tip: `${K.month(x.m, true)}: ${K.has(x.y) ? K.signPct(x.y) + ' к прошлому месяцу' : 'нет данных'}` }))))}</section>` : ''}</div>
        <div class="stack"><section class="card" id="g-list">${list2()}</section>
        ${doubt.length ? `<section class="card"><h2>Проверить <small>${K.count(doubt.length, ['товар', 'товара', 'товаров'])}</small></h2><p class="mut">Сравнение ненадёжно: накладных мало или товар другой. В большое число эти товары не входят.</p>${goods(doubt)}</section>` : ''}</div></div>`;
    },
  });
})();
