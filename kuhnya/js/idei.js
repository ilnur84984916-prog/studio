/* Идеи: блюда соседей, которых у нас нет (sosed_cena без пары в blyudo), и новинки, которые хозяин взял в работу (ideya).
   Блюда собраны по смыслу (js/smysl.js), сеть с несколькими точками — одно кафе. Чужие описания только показываем. */
(() => {
  const ID = 'idei', OLD = 61, PAGE = 36, KAFE = ['кафе', 'кафе', 'кафе'];
  const STAT = [['predlozheno', 'Предложено'], ['sprosili', 'Спросили на кухне'], ['probuem', 'Пробуем'], ['prinyato', 'Приняли в меню'], ['otkaz', 'Отказались']], stat = v => STAT.find(s => s[0] === v)?.[1] || v || '';
  const PRICE = [['all', 'Любая'], ['0-200', 'до 200 ₽'], ['200-400', '200–400 ₽'], ['400-700', '400–700 ₽'], ['700-', 'от 700 ₽']];
  const def = { tab: 'net', sec: 'all', kafe: 'all', price: 'all', q: '', n: PAGE }, st = () => K.st.idei ||= { ...def, by: {}, gr: {} };
  const cafe = c => K.store.get(c.сосед) || {}, last = c => (c.цены || []).filter(p => p && p[0] && K.has(p[1])).at(-1) || null, price = c => last(c)[1];
  const stale = c => { const d = cafe(c).меню_от; return !!d && K.daysAgo(d) > OLD; }, fair = c => !stale(c) && last(c)[2] !== 'отзыв', dear = c => K.smysl.aside(cafe(c)), own = c => !!K.KUH[cafe(c).для];
  const http = u => /^https?:\/\//.test(u || '') ? u : '';
  const plain = s => String(s ?? '').toLowerCase().replace(/ё/g, 'е').split(/[^a-zа-я0-9]+/).filter(Boolean);
  const { range } = K.smysl;

  /* сеть: имя одной точки начинается с имени другой: «Имя» и «Имя, второй зал» */
  let src = null, box = {};
  const memo = (k, f) => { if (src !== K.store.idx) { src = K.store.idx; box = {}; } return k in box ? box[k] : box[k] = f(); };
  const nets = K.nets = () => memo('nets', () => { const all = K.store.all('sosed').map(s => ({ s, w: plain(s.имя) })), m = {}; all.forEach(x => { const root = all.filter(y => y.w.length && y.w.every((w, i) => x.w[i] === w)).sort((a, b) => a.w.length - b.w.length)[0] || x; m[x.s.id] = { id: root.w.join('-') || x.s.id, t: root.s.имя || 'Кафе' }; }); return m; });
  const net = c => nets()[c.сосед] || { id: c.сосед || '?', t: 'Кафе' };

  /* граммы у соседей бывают слеплены из двух чисел («350420 г») — такое не показываем */
  const gram = c => K.smysl.grams(c.вес), wrong = c => { const g = gram(c); return g !== null && (g > 3000 || (g > 1000 && price(c) / g < .6)); };
  const weight = c => !c.вес || wrong(c) ? '' : K.txt(String(c.вес).trim().replace(/(\d)\s*(гр?|шт|мл|см)\.?$/i, (_, a, b) => `${a} ${b.toLowerCase() === 'гр' ? 'г' : b}`)).replace(' ', '\u00a0');

  const OURS = ['sal', 'vyp', 'sup', 'des'], kit = b => Object.keys(K.KUH).indexOf(b.кухня);
  const ours = () => memo('ours', () => { const m = {}; K.store.all('blyudo').forEach(b => { const k = K.smysl.kind(b.имя, b.группа); if (k) (m[k.key] ||= []).push({ b, sec: k.sec }); }); return m; });
  const dessert = s => s === 'des' ? 'vyp' : s;
  const ideas = () => memo('ideas', () => {
    const g = {}, mine = ours();
    const all = K.store.all('sosed_cena').filter(c => !c.нет_с && last(c)).map(c => ({ c, k: K.smysl.of(c) })), own = K.smysl.brand(all, c => net(c).id);
    all.forEach(x => { const { c } = x, k = own(x); if (k) (g[k.key] ||= { ...k, l: [] }).l.push(c), g[k.key].sec === 'pro' && (g[k.key].sec = k.sec); });
    return Object.values(g).map(x => {
      const set = K.smysl.isSet(x); // набор совпадает с нами только целиком, а не блюдом внутри
      const near = (mine[x.key] || []).filter(o => o.sec === x.sec || !OURS.includes(o.sec) || !OURS.includes(x.sec) || dessert(o.sec) === dessert(x.sec)).map(o => o.b), usual = x.l.filter(c => !dear(c)), pool = usual.length ? usual : x.l, tied = pool.filter(c => (c.наши || []).length);
      const have = near.length ? near : !set && tied.length * 2 >= pool.length ? [...new Set(tied.flatMap(c => c.наши))].map(i => K.store.get(i)).filter(b => b?.kind === 'blyudo') : [];
      /* цены — по свежим меню обычных кафе; дорогие — только если больше блюда ни у кого нет. Целый пирог рядом с кусками в диапазон не идёт */
      const ok = pool.filter(fair), use = ok.length ? ok : pool, cut = use.filter(c => wrong(c) || !K.smysl.isWhole(x.sec, c.вес)), rows = cut.length ? cut : use, p = rows.map(price), w = rows.map(c => wrong(c) ? null : gram(c)).filter(K.has), n = new Map([...pool, ...x.l].map(c => [net(c).id, net(c).t]));
      let t = x.name || K.smysl.label(x.l.map(c => c.у_них)); if (x.sec === 'sal' && !x.name && !/\s|салат/i.test(t)) t = `Салат «${t}»`;
      return { id: x.key, t, sec: x.sec, l: x.l, only: !usual.length, usual: new Set(pool.map(c => net(c).id)).size, have: have.sort((a, b) => kit(a) - kit(b)), nets: [...n], lo: Math.min(...p), hi: Math.max(...p), mid: p.reduce((a, b) => a + b, 0) / p.length, old: ok.length ? '' : use.every(c => last(c)[2] === 'отзыв') ? 'по отзывам' : 'меню старое', ...compare((ok.length ? ok : pool).filter(c => !dear(c)), have, x.sec), w: w.length ? [Math.min(...w), Math.max(...w)] : null };
    }).sort((a, b) => b.nets.length - a.nets.length || rank(a) - rank(b) || b.l.length - a.l.length || a.t.localeCompare(b.t, 'ru'));
  });
  /* то же правило, что в «Соседях»: vs — наша цена с кафе (или ашхана со столовыми), ash — ашхана отдельно, когда блюдо есть в обеих кухнях */
  const compare = (l, have, sec) => {
    if (!have.length) return { vs: null, ash: null }; const m = K.smysl.mates(l, have, own, c => net(c).id), vs = (r, h) => K.smysl.versus(r.map(c => ({ price: price(c), name: c.у_них, weight: c.вес, sec })), h), a = m.two ? vs(m.can, m.ash) : null;
    return { vs: vs(m.used, m.mine), ash: a && a.p && a.m !== null ? a : null };
  };
  const rank = x => ({ nab: 1, nap: 2 }[x.sec] || 0); // при равном числе кафе сначала блюда, потом наборы и напитки
  const grams = x => !x.w ? '' : x.w[0] === x.w[1] ? `${K.num(x.w[0])}\u00a0г` : `${K.num(x.w[0])}–${K.num(x.w[1])}\u00a0г`;

  /* новинки: одна идея — одна запись, номер зависит только от названия, поэтому и со второго телефона не задвоится */
  const news = () => K.store.all('ideya').filter(r => r.что === 'vvesti');
  const taken = x => news().find(r => r.блюдо === x.t) || news().find(r => r.откуда === 'sosed' && (r.примеры || []).some(i => x.l.some(c => c.id === i)));
  const code = s => { let a = 5381, b = 52711; for (const c of s) { const n = c.charCodeAt(0); a = (a * 33 ^ n) >>> 0; b = (b * 31 + n) >>> 0; } return 'i_' + a.toString(36) + b.toString(36); };
  const busy = new Set();
  const show = () => { const s = st(); K.paint('#id-list', body()); K.$$('#view .seg [data-act="id-tab"]').forEach(b => { const n = tabs().find(t => t[0] === b.dataset.v); if (n) b.innerHTML = n[1]; b.setAttribute('aria-pressed', b.dataset.v === s.tab); }); K.redrawDetail(); };
  K.acts['id-new'] = async el => {
    const x = ideas().find(i => i.id === el.dataset.v); if (!x || busy.has(x.id)) return;
    if (taken(x)) { K.toast('Уже в новинках'); show(); return; }
    busy.add(x.id); el.disabled = true; el.textContent = 'Записываю…';
    try {
      const l = [...x.l].sort((a, b) => fair(b) - fair(a) || price(a) - price(b)), one = [...new Map(l.map(c => [net(c).id, c])).values()];
      await K.store.put('ideya', [{ id: code(x.id), data: { что: 'vvesti', откуда: 'sosed', блюдо: x.t, примеры: [...new Set([...one, ...l].map(c => c.id))].slice(0, 12), цена_от: x.lo, цена_до: x.hi, статус: 'predlozheno' } }]);
      K.toast(`«${x.t}» — в новинках`);
    } catch (e) { K.toast('Не записалось: ' + K.why(e)); }
    busy.delete(x.id); show(); K.nav();
  };
  K.inputs['id-stat'] = async el => {
    const r = K.store.get(el.dataset.v); if (!r || busy.has(r.id)) return; const { id, kind, ...data } = r, v = el.value; busy.add(id); el.disabled = true;
    try { await K.store.put('ideya', [{ id, data: { ...data, статус: v } }]); K.toast(`${r.блюдо}: ${stat(v).toLowerCase()}`); } catch (e) { K.toast('Не записалось: ' + K.why(e)); }
    busy.delete(id); show();
  };
  const picker = r => `<label class="sel id-st"><span>Статус</span><select data-input="id-stat" data-v="${K.esc(r.id)}" aria-label="Статус: ${K.esc(r.блюдо)}">${STAT.map(([v, t]) => `<option value="${v}" ${v === r.статус ? 'selected' : ''}>${t}</option>`).join('')}</select></label>`;
  const add = (x, cls = '') => { const r = taken(x); return r ? '' : `<button type="button" class="btn ${cls}" data-act="id-new" data-v="${K.esc(x.id)}" ${busy.has(x.id) ? 'disabled' : ''}>${busy.has(x.id) ? 'Записываю…' : K.ic('idea') + ' В новинки'}</button>`; };

  /* отбор */
  const inPrice = (x, v) => { if (v === 'all') return true; const [a, b] = v.split('-').map(Number); return x.mid >= a && (!b || x.mid < b); };
  const pool = () => ideas().filter(x => st().tab === 'est' ? x.have.length : !x.have.length);
  const found = () => { const s = st(); return pool().filter(x => (s.sec === 'all' || x.sec === s.sec) && (s.kafe === 'all' || x.nets.some(n => n[0] === s.kafe)) && inPrice(x, s.price) && (!s.q || K.match(`${x.t} ${x.l.map(c => `${c.у_них} ${c.состав || ''}`).join(' ')}`, s.q))); };
  const who = x => x.nets.map(n => n[1]).join(', ');

  const card = x => { const r = taken(x), url = `#/${ID}/${encodeURIComponent(x.id)}`, w = grams(x); return `<article class="card idc" data-row="${K.esc(x.id)}"><a class="idn" href="${url}"><b>${K.esc(x.t)}</b></a><p class="mut sm">${x.nets.length > 1 ? `<b class="idk">${K.count(x.nets.length, KAFE)}:</b> ` : ''}${K.esc(who(x))}</p>
      <p class="idp"><b>${range(x.lo, x.hi)}</b>${x.lo !== x.hi ? `<span>в среднем ${K.rub(x.mid)}</span>` : ''}${w ? `<span>${w}</span>` : ''}${x.old ? `<span class="tag warm">${x.old}</span>` : ''}${x.only ? '<span class="tag">дорогое кафе</span>' : ''}</p>
      <div class="idb">${r ? `<span class="tag ok">${K.esc(stat(r.статус))}</span>` : add(x, 'ghost')}<a class="lnk" href="${url}">Подробнее</a></div></article>`; };
  /* сравнение с нашей ценой */
  const verdict = x => x.old ? '' : K.smysl.verdict(x.vs);
  const line = x => { const v = x.vs, per = v.u ? `за ${v.u}` : ''; return `<a class="so cat" data-row="${K.esc(x.id)}" href="#/${ID}/${encodeURIComponent(x.id)}"><span>${K.esc(x.t)}</span><span class="r"><b>${v.p ? range(...v.p) : '—'}</b><small>${K.esc([v.k.join(', '), per].filter(Boolean).join(' · '))}</small></span><span class="r"><b>${v.m !== null ? K.rub(v.m) : '—'}</b>${v.m === null ? `<small>${x.only ? 'только в дорогом кафе' : per ? `не ${per}` : 'нет цены'}</small>` : v.t.length > 1 && v.lo !== v.hi ? `<small>${range(v.lo, v.hi)}</small>` : ''}</span><span class="so-v">${verdict(x)}<small>${x.old ? x.old + ' · ' : ''}${K.count(x.usual, KAFE)}</small></span></a>`; };

  const more = l => l.length > st().n ? `<button type="button" class="btn ghost full" data-act="id-more">Показать ещё ${Math.min(PAGE, l.length - st().n)} из ${K.num(l.length - st().n)}</button>` : '';
  const none = () => { const s = st(), f = s.sec !== 'all' || s.kafe !== 'all' || s.price !== 'all' || s.q; return f ? K.empty('Ничего не нашлось', 'Измените поиск или отбор.') + `<button type="button" class="btn ghost full" data-act="id-clear">Сбросить отбор</button>` : !K.store.has('sosed_cena') ? K.empty('Меню соседей ещё не прочитаны', 'Блюда появятся здесь сами, как только придут их цены.') : K.empty(s.tab === 'est' ? 'Общих блюд пока не нашлось' : 'Всё, что есть у соседей, есть и у нас'); };
  const body = () => {
    const s = st(); if (s.tab === 'nov') return novinki();
    const l = found(); if (!l.length) return none();
    if (s.tab === 'est') return `<section class="card"><div class="sos"><div class="so-h"><span></span><span class="r">у нас</span><span class="r">у соседей</span></div>${l.slice(0, s.n).map(line).join('')}</div><p class="mut sm">«У соседей» — средняя цена. Штуку сравниваю только со штукой, наборы не считаю. Порции разные: вес — в карточке.${l.some(x => x.l.some(dear)) ? ' Дорогие кафе в среднюю не идут.' : ''}</p></section>${more(l)}`;
    return `<div class="grid">${l.slice(0, s.n).map(card).join('')}</div>${more(l)}`;
  };
  const novinki = () => {
    const all = ideas(), l = [...news()].sort((a, b) => STAT.findIndex(s => s[0] === a.статус) - STAT.findIndex(s => s[0] === b.статус) || String(a.блюдо).localeCompare(b.блюдо, 'ru'));
    if (!l.length) return K.empty('Новинок пока нет', 'Откройте блюдо и нажмите «В новинки» — оно появится здесь.');
    return `<section class="card"><div class="rows in">${l.map(r => { const x = all.find(i => taken(i)?.id === r.id); return `<div class="row idr ${r.статус === 'otkaz' ? 'dim' : ''}"><span><b>${x ? `<a href="#/${ID}/${encodeURIComponent(x.id)}">${K.esc(r.блюдо)}</a>` : K.esc(r.блюдо)}</b><small>${K.has(r.цена_от) ? `у соседей ${range(r.цена_от, K.has(r.цена_до) ? r.цена_до : r.цена_от)}` : 'цен соседей нет'}</small></span>${picker(r)}</div>`; }).join('')}</div></section>`;
  };
  const tabs = () => { const a = ideas(), n = a.filter(x => !x.have.length).length, k = news().length; return [['net', `Нет у нас <small>${n}</small>`], ['est', `Есть и у нас <small>${a.length - n}</small>`], ['nov', `В новинках${k ? ` <small>${k}</small>` : ''}`]]; };
  const filters = () => {
    const s = st(), l = pool(), sec = K.smysl.SEC.filter(([k]) => l.some(x => x.sec === k)), kf = [...new Map(l.flatMap(x => x.nets))].sort((a, b) => a[1].localeCompare(b[1], 'ru'));
    if (s.sec !== 'all' && !sec.some(x => x[0] === s.sec)) s.sec = 'all'; if (s.kafe !== 'all' && !kf.some(x => x[0] === s.kafe)) s.kafe = 'all';
    return `<div class="id-f">${K.searchBox('id-q', s.q, 'Блюдо или продукт')}${K.select('id-sec', [['all', 'Все'], ...sec], s.sec, 'Раздел')}${K.select('id-kafe', [['all', 'Все'], ...kf], s.kafe, 'Кафе')}${K.select('id-price', PRICE, s.price, 'Цена')}</div>`;
  };
  K.acts['id-tab'] = el => { const s = st(); s.tab = el.dataset.v; s.n = PAGE; if (K.cur.id) K.go(ID); K.route(true); };
  K.acts['id-more'] = () => { st().n += PAGE; K.paint('#id-list', body()); };
  K.acts['id-clear'] = () => { const s = st(); Object.assign(s, { sec: 'all', kafe: 'all', price: 'all', q: '', n: PAGE }); K.route(true); };
  for (const k of ['q', 'sec', 'kafe', 'price']) K.inputs['id-' + k] = el => { const s = st(); s[k] = el.value; s.n = PAGE; K.paint('#id-list', body()); };

  /* черновая себестоимость: продукты — из описания соседа, цены — наши. Граммов никто не пишет, поэтому рубли — только по вписанным */
  const foods = x => x.l.filter(c => c.состав).map(c => ({ c, f: K.smysl.food(c.состав) })).sort((a, b) => b.f.found.length - a.f.found.length || fair(b.c) - fair(a.c));
  const unit = p => p.ед === 'шт' ? { t: 'шт', k: 1 } : p.ед === 'л' ? { t: 'мл', k: 1000 } : { t: 'г', k: 1000 };
  const paid = p => (p.месяцы || []).filter(m => K.has(m?.[1])).at(-1)?.[1] ?? (p.накладные || []).find(n => K.has(n?.[1]))?.[1] ?? null;
  const total = (x, f) => {
    const g = st().gr[x.id] || {}, on = f.found.filter(p => g[p.id] > 0 && K.has(paid(p))), sum = on.reduce((a, p) => a + paid(p) * g[p.id] / unit(p).k, 0); if (!on.length) return 'Граммы соседи не пишут, поэтому число не считаю. Впишите свои — посчитаю.';
    const out = f.found.length - on.length + f.none.length; return `<b>Примерно ${K.rub(sum, sum < 20 ? 1 : 0)}</b> за вписанное${out ? `, ещё ${K.count(out, ['продукт', 'продукта', 'продуктов'])} не посчитано` : ''}. Без потерь при чистке и готовке.`;
  };
  const cost = x => {
    const all = foods(x); if (!all.length) return `<div class="card"><h3>Черновая себестоимость</h3><p class="mut">Состав соседи не написали — считать не из чего.</p></div>`;
    const cur = all.find(o => o.c.id === st().by[x.id]) || all[0], { found: f, none: no } = cur.f, g = st().gr[x.id] || {}, name = c => `${net(c).t} — ${c.у_них}`;
    return `<div class="card idq"><h3>Черновая себестоимость <small>примерно</small></h3>${all.length > 1 ? K.select('id-by', all.map(o => [o.c.id, name(o.c)]), cur.c.id, 'По составу').replace('<select', `<select data-id="${K.esc(x.id)}"`) : `<p class="mut sm">По составу: ${K.esc(name(cur.c))}</p>`}
      ${f.length ? `<div class="rows in">${f.map(p => { const u = unit(p), v = paid(p); return `<label class="row"><span><b>${K.esc(p.имя)}</b><small>${K.has(v) ? `${K.rub(v, v < 100 ? 1 : 0)} за ${K.esc(p.ед)}` : 'цены в базе нет'}</small></span><span class="idg"><input type="number" inputmode="decimal" min="0" step="any" data-input="id-g" data-id="${K.esc(x.id)}" data-p="${K.esc(p.id)}" value="${g[p.id] || ''}" ${K.has(v) ? '' : 'disabled'} aria-label="${K.esc(p.имя)}, ${u.t}"> ${u.t}</span></label>`; }).join('')}</div>` : '<p class="mut">Из этого состава в нашей базе ничего не нашлось.</p>'}
      ${no.length ? `<p class="sm"><b>Нет в нашей базе:</b> ${no.map(K.esc).join(', ')}.</p>` : ''}${f.length ? `<p class="ids" id="id-sum">${total(x, cur.f)}</p>` : ''}<p class="mut sm">Продукты подобраны по словам из описания — сверьте с кухней.</p></div>`;
  };
  K.inputs['id-by'] = el => { st().by[el.dataset.id] = el.value; el.blur(); K.redrawDetail(); };
  K.inputs['id-g'] = el => { const g = st().gr[el.dataset.id] ||= {}; g[el.dataset.p] = parseFloat(String(el.value).replace(',', '.')) || 0; const x = ideas().find(i => i.id === el.dataset.id), all = x ? foods(x) : []; const cur = all.find(o => o.c.id === st().by[x.id]) || all[0], e = K.$('#id-sum'); if (cur && e) e.innerHTML = total(x, cur.f); };

  const row = (c, many) => { const s = cafe(c), w = weight(c), note = [many && s.адрес, stale(c) && `меню от ${K.day(s.меню_от)}`, last(c)[2] === 'отзыв' && 'из отзыва, примерно', dear(c) && 'дорогое кафе — в среднюю не идёт'].filter(Boolean).map(K.esc).join(' · '), u = http(c.ссылка) || http(s.источник);
    return `<div class="idx ${fair(c) ? '' : 'dim'}"><div class="idh"><b>${K.esc(c.у_них)}</b><b class="r">${K.rub(price(c))}</b></div>${w || note || wrong(c) ? `<small>${[w, wrong(c) && 'вес у них с ошибкой', note].filter(Boolean).join(' · ')}</small>` : ''}${c.состав ? `<p>${K.txt(c.состав)}</p>` : ''}${u ? `<a class="lnk" href="${K.esc(u)}" target="_blank" rel="noopener">Открыть у них</a>` : ''}</div>`; };
  const block = (x, [id, t]) => { const l = x.l.filter(c => net(c).id === id).sort((a, b) => fair(b) - fair(a) || price(a) - price(b)), many = new Set(l.map(c => c.сосед)).size > 1, name = many ? t : cafe(l[0]).имя || t, top = l.slice(0, 4), rest = l.slice(4); return `<div class="card idv"><h3>${K.esc(name)}</h3>${top.map(c => row(c, many)).join('')}${rest.length ? `<details><summary>Ещё ${K.num(rest.length)}</summary>${rest.map(c => row(c, many)).join('')}</details>` : ''}</div>`; };
  const secName = k => K.smysl.SEC.find(s => s[0] === k)?.[1] || '';

  K.section({
    id: ID, title: 'Идеи', icon: 'idea', kinds: ['sosed_cena', 'ideya'], group: 'Кухня', head: () => 'Идеи для меню', detailTitle: 'Идея',
    all: ideas, find: id => ideas().find(x => x.id === id) || null, reset() { K.st.idei = { ...def, by: st().by, gr: st().gr }; },
    render() { const s = st(); return `<div class="stack"><div class="bar">${K.seg('id-tab', tabs(), s.tab)}${s.tab === 'nov' ? '' : filters()}</div><div id="id-list" class="stack">${body()}</div></div>`; },
    detail(x) {
      const r = taken(x), w = grams(x), kits = [...new Set(x.have.map(b => b.кухня))];
      return `<div class="card"><h2 class="d-name">${K.esc(x.t)}</h2><p class="tags"><span class="tag">${K.esc(secName(x.sec))}</span><span class="tag">${K.count(x.nets.length, KAFE)}</span>${x.old ? `<span class="tag warm">${x.old === 'меню старое' ? 'цены по старому меню' : 'цены из отзывов, примерно'}</span>` : ''}${r ? `<span class="tag ok">${K.esc(stat(r.статус))}</span>` : ''}${x.only ? '<span class="tag">только в дорогом кафе</span>' : ''}</p>
          <div class="facts ${w ? 'idf' : ''}"><div><small>цена у соседей</small><b>${range(x.lo, x.hi)}</b></div><div><small>средняя</small><b>${K.rub(x.mid)}</b></div>${w ? `<div><small>выход</small><b>${w}</b></div>` : ''}</div>
          ${x.have.length ? `<h3 class="idm">У нас ${kits.length === 1 ? `— ${K.esc(K.KUH[kits[0]] || '')}` : ''}</h3><div class="rows in">${x.have.map(b => `<a class="row" href="#/menu/${K.esc(b.id)}"><span><b>${K.esc(b.имя)}</b>${kits.length > 1 ? `<small>${K.esc(K.KUH[b.кухня] || '')}</small>` : ''}</span><b>${K.rub(b.цена)}</b></a>`).join('')}</div>${verdict(x) ? `<p class="tags">${verdict(x)}</p>` : ''}${x.ash ? `<p class="mut sm">«Сады» — рядом с кафе: в среднем ${K.rub(x.vs.m)}. Ашхана — рядом со столовыми: ${K.rub(x.ash.m)}.</p>` : ''}` : r ? picker(r) : add(x, 'full')}</div>
        <p class="mut sm idw">Описания и фото соседей — только посмотреть. В своё меню их не переносите: текст и снимки нужны свои.</p>
        ${x.nets.map(n => block(x, n)).join('')}${x.have.length ? '' : cost(x)}`;
    },
  });
})();
