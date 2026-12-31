/* Соседи: цены других кафе (sosed, sosed_cena). Приходят раз в неделю сами; сайт ничего не вписывает и не придумывает.
   «По блюдам» — цена в рынке: строка блюда — линейка, карточка — лесенка. Что считать рынком и какой вывод — js/rynok.js */
(() => {
  const ID = 'sosedi', OLD = 61, LIM = .75, KAFE = ['кафе', 'кафе', 'кафе'], R = K.rynok;
  const st = () => K.st.sos ||= { tab: 'vid', kit: null, f: null };
  const cafes = () => K.store.all('sosed'), costs = () => K.store.all('sosed_cena');
  const pts = c => (c.цены || []).filter(p => p && p[0] && K.has(p[1])), last = c => pts(c).at(-1) || null, menu = c => pts(c).filter(p => p[2] !== 'отзыв');
  const cafe = c => K.store.get(c.сосед) || {}, stale = s => (!!s.меню_от && K.daysAgo(s.меню_от) > OLD) || /меню стар/i.test(s.почему || '');
  const live = c => !c.нет_с && !!last(c), http = u => /^https?:\/\//.test(u || '') ? u : '';
  const step = c => { const m = menu(c); return m.length > 1 ? { a: m.at(-2)[1], b: m.at(-1)[1], d: m.at(-1)[0] } : null; };
  const moved = c => { const s = step(c); return s && s.a !== s.b ? `<small>было ${K.rub(s.a)}, с ${K.day(s.d)}</small>` : ''; };
  const chart = c => { const p = pts(c); return p.length < 2 ? '' : K.chart('sos-' + c.id, w => K.line(w, p.map(([x, y, src]) => ({ x, y, tip: `${K.day(x)}: ${K.num(y)} ₽${src ? ' · из отзыва, примерно' : ''}` })), { h: 150 })); };
  /* одна цена в карточке кафе; менялась — раскрывается история */
  const line = c => {
    const s = cafe(c), p = last(c), grey = stale(s) || c.нет_с, note = [c.нет_с ? `нет в меню с ${K.day(c.нет_с)}` : '', p[2] === 'отзыв' ? 'из отзыва, примерно' : '', s.доставка ? 'цена доставки' : ''].filter(Boolean).join(' · ');
    const a = `<span><b>${K.esc(c.у_них)}</b><small>${c.вес ? K.esc(c.вес) : ''}</small>${note ? `<small>${note}</small>` : ''}</span><span class="r"><b>${K.rub(p[1])}</b>${moved(c)}</span>`;
    return pts(c).length > 1 ? `<details class="sd ${grey ? 'dim' : ''}"><summary class="row">${a}</summary>${chart(c)}</details>` : `<div class="row ${grey ? 'dim' : ''}">${a}</div>`;
  };

  /* ---------- вывод: всегда значок и слово, цвет только помогает ---------- */
  const SAY = { up: ['можно поднять', 'похоже, можно'], hot: ['дороже рынка', 'похоже, дорого'], in: ['в рынке', 'похоже, в рынке'], mix: ['порции разные'], few: ['мало данных'] };
  const SIGN = { up: '<path d="M12 4.5 21.500 20h-19z"/>', hot: '<path d="M12 19.500 2.500 4h19z"/>', in: '<circle cx="12" cy="12" r="6.500"/>', mix: '<path class="ln" d="M12 4v16M7.500 20h9M4.500 7h15M4.500 7 2 14h5zM19.500 7 17 14h5z"/>', few: '<path class="ln" d="M8 9.200a4 4 0 1 1 5.800 3.500c-1.300.7-1.800 1.400-1.800 2.800M12 19.500h.01"/>' };
  const sign = k => `<svg class="rk-i" viewBox="0 0 24 24" aria-hidden="true">${SIGN[k]}</svg>`;
  const word = r => `<span class="rk-v ${r.k}${r.soft ? ' soft' : ''}">${sign(r.k)}${SAY[r.k][+r.soft] || SAY[r.k][0]}</span>`;
  const name = r => K.esc(K.cap(r.b.имя)), url = id => `#/${ID}/${K.esc(id)}`, per = r => r.u ? ` за ${r.u}` : '';
  /* проценты и рубли: ровно половину — к нулю, как в расчёте */
  const pct = d => `${d > 0 ? '+' : ''}${K.num(Math.sign(d) * R.round(Math.abs(d) * 100) || 0)}\u00a0%`, rub = v => K.rub(R.round(v)), firm = r => ['up', 'hot', 'in'].includes(r.k);

  /* линейка: шкала у всех одна, посередине рынок, края — на 75 % дешевле и дороже */
  const at = d => 50 + Math.max(-LIM, Math.min(LIM, d)) / LIM * 50;
  const ruler = r => { if (!r.n) return ''; const q = v => at(v / r.mid - 1); return `<span class="rk-r" aria-hidden="true">${r.n > 2 ? `<i class="b" style="left:${q(r.lo).toFixed(1)}%;right:${(100 - q(r.hi)).toFixed(1)}%"></i>` : ''}<i class="m"></i>${r.nets.map(x => `<i class="d" style="left:${q(x.p).toFixed(1)}%"></i>`).join('')}<i class="u" style="left:${q(r.mine).toFixed(1)}%"></i></span>`; };
  const place = r => !firm(r) ? r.n ? K.count(r.n, KAFE) : '' : !r.low ? r.nets.some(x => x.p === r.mine) ? `дешевле нас нет, всего ${K.num(r.n)}` : `дешевле всех ${K.num(r.n)}` : r.low === r.n ? `дороже всех ${K.num(r.n)}` : `дешевле нас ${K.num(r.low)} из ${K.num(r.n)}`;
  const sums = r => `<span class="rk-s"><span>у нас <b>${rub(r.mine)}</b>${per(r)} · ${r.n ? `у них ${rub(r.mid)}` : 'сравнить не с чем'}${firm(r) ? ` · <b>${pct(r.d)}</b>` : ''}</span><span>${place(r)}</span>${r.stol ? `<span class="rk-t">${R.stol(r.stol, r.u)}</span>` : ''}</span>`;
  const row = r => `<a class="rk ${r.k}" data-row="${K.esc(r.id)}" href="${url(r.id)}"><span class="rk-h"><b>${name(r)}</b>${word(r)}</span>${ruler(r)}${sums(r)}</a>`;

  /* «С чего начать»: план цен приходит только хозяину, у остальных этой карточки нет */
  const start = kit => { const l = R.start(kit); return !l.length ? '' : `<section class="rk-go"><h2>С чего начать</h2><div>${l.map(({ r, x }) => `<a href="${url(r.id)}"><b>${name(r)}</b><em>≈ ${K.signRub(Math.round(x.даст / 100) * 100)}</em><span>${K.num(r.p)} → ${K.rub(x.план)}</span><small>в месяц</small></a>`).join('')}</div><p>Дешевле рынка и ещё не подняты по плану. Прибавка — если продажи не упадут.</p></section>`; };

  const byVid = () => {
    const s = st(), ks = R.kits(); if (!ks.length) {
      const all = cafes(), seen = all.filter(x => x.смотрели), no = seen.filter(x => x.почему).length, n = K.count(all.length, KAFE);
      return K.empty('Цен для сравнения пока нет', !seen.length ? `Нашли ${n}, их меню ещё не прочитаны. Цены появятся здесь сами.` : no ? `${no === all.length ? `Нашли ${n}, но меню с ценами не увидели ни у одного` : `Меню с ценами не увидели у ${K.num(no)} из ${K.num(all.length)} кафе`}. Почему — на вкладке «По кафе». Появятся цены — блюда встанут сюда сами.` : 'Когда меню соседей прочитаются, блюда появятся здесь сами.');
    }
    if (!ks.includes(s.kit)) s.kit = ks[0]; const l = R.list(s.kit), g = k => l.filter(r => r.k === k); if (s.f && !g(s.f).length) s.f = null;
    const main = s.f ? g(s.f) : l.filter(firm), ax = '<div class="rk-ax" aria-hidden="true"><span>← мы дешевле</span><span>рынок</span><span>мы дороже →</span></div>', rows = x => `<div class="rk-l">${x.map(row).join('')}</div>`;
    const fold = (k, t) => { const x = g(k); return s.f || !x.length ? '' : `<details class="rk-d" data-k="${k}" ${main.length ? '' : 'open'}><summary>${sign(k)}<span>${K.cap(SAY[k][0])} <b>${K.num(x.length)}</b><small>${t}</small></span></summary>${rows(x)}</details>`; };
    return `${ks.length > 1 ? `<div class="bar">${K.seg('so-kit', ks.map(k => [k, K.KUH[k]]), s.kit)}</div>` : ''}${start(s.kit)}
      <div class="chips rk-f ${s.f ? 'has' : ''}" role="group" aria-label="Показать">${Object.keys(SAY).filter(k => g(k).length).map(k => `<button type="button" class="rk-v ${k}" data-act="so-f" data-v="${k}" aria-pressed="${s.f === k}">${sign(k)}${SAY[k][0]} <b>${K.num(g(k).length)}</b></button>`).join('')}</div>
      <section class="card rk-c">${main.length ? `<div class="rk-a">${ax}${ax}</div>${rows(main)}` : ''}${fold('mix', 'мы дешевле вдвое и больше — скорее всего, порция другая')}${fold('few', 'одно-два кафе: для вывода мало')}
      <p class="rk-g"><span><i class="d"></i>одно кафе</span><span><i class="b"></i>обычная цена</span><span><i class="u"></i>мы</span></p></section>
      <p class="mut sm">Рынок — середина цен по кафе, сеть считаю за одно кафе. «Можно поднять» и «дороже рынка» — от 20 % в сторону. «Похоже» — кафе всего три-четыре. Наборы, доставка, меню старше двух месяцев и дорогие кафе в счёт не идут.${s.kit === 'ashhana' ? ' Столовые — в счёте вместе со всеми, их цены ещё и отдельной строкой.' : ''} По этому же рынку считает «Подъём цен».</p>`;
  };

  /* ---------- лесенка: кафе от дешёвого к дорогому и мы среди них ---------- */
  const gram = c => { const g = K.smysl.grams(c.вес); return g !== null && (g > 3000 || (g > 1000 && last(c)[1] / g < .6)) ? null : g; }; // граммы бывают слеплены из двух чисел
  const ves = (r, c) => { const g = gram(c); return g !== null ? `${r.g && Math.abs(g / r.g - 1) > R.NEAR ? 'другой вес: ' : ''}${K.num(g)}\u00a0г` : c.вес && !/^\d+\s*гр?\.?$/i.test(c.вес.trim()) ? K.esc(c.вес) : 'вес не указан'; };
  const mark = s => K.KUH[s.для] ? 'столовая' : '';
  const item = (r, x, many) => { const { c } = x, s = cafe(c), site = http(c.ссылка) || http(s.источник); return `<div class="ld-in"><p><span><b>${K.esc(c.у_них)}</b><small>${[ves(r, c), many && s.адрес && K.esc(s.адрес), s.меню_от && `меню от ${K.day(s.меню_от)}`].filter(Boolean).join(' · ')}</small></span><span class="r"><b>${K.rub(last(c)[1])}</b>${moved(c)}</span></p><p>${site ? `<a class="lnk" href="${K.esc(site)}" target="_blank" rel="noopener">Открыть у них</a>` : ''}<a class="lnk" href="${url(c.сосед)}">Всё меню кафе</a></p></div>`; };
  const bar = (p, top) => `<span class="ld-b"><i style="width:${(p / top * 100).toFixed(1)}%"></i></span><b class="ld-p">${rub(p)}</b>`;
  const net = (r, x, top) => { const w = [...new Set(x.l.map(a => ves(r, a.c)))]; return `<details class="ld-d"><summary class="ld"><span class="ld-n">${K.esc(x.t)}<small>${[x.can && 'столовая', w.length === 1 ? w[0] : `по ${K.num(x.l.length)} ценам`].filter(Boolean).join(' · ')}</small></span>${bar(x.p, top)}</summary>${x.l.map(a => item(r, a, x.l.length > 1)).join('')}</details>`; };
  const food = r => {
    const { b } = r; if (r.share === null) return b.проверить ? 'Сколько в цене продуктов — пока не знаем: карта похожа на неполную.' : 'Сколько в цене продуктов — не знаем: калькуляции нет.';
    return `Продукты — ${r.part ? 'не меньше ' : ''}<b>${K.pct(r.share)}</b> цены${r.part ? ', посчитаны не все' : ''}.${r.heavy && ['in', 'hot'].includes(r.k) ? ' Смотреть закупку и рецепт: ценой это не лечится.' : ''}`;
  };
  const month = m => `${K.dayLong(m + '-01').slice(2)}${m.slice(0, 4) !== String(K.now().getFullYear()) ? ` ${m.slice(0, 4)}` : ''}`;
  const talk = r => {
    const d = R.round(Math.abs(r.d || 0) * 100), l = [], x = R.plan(r.id), go = x && K.volny?.waves().flatMap(g => g.list.map(d => ({ g, d }))).find(a => a.d.блюдо === r.id);
    if (!r.n) l.push('Сравнить не с чем: свежих цен за то же самое нет.'); else l.push(`Обычно берут <b>${rub(r.mid)}</b>${per(r)}${firm(r) ? d ? `, мы ${r.d < 0 ? 'дешевле' : 'дороже'} на ${d}\u00a0%` : ' — столько же, сколько мы' : ''}.${r.soft ? ` Кафе всего ${K.num(r.n)}, поэтому вывод примерный.` : ''}`);
    if (r.stol) l.push(`${K.cap(R.stol(r.stol, r.u))}${r.stol.n > 1 ? ` (их ${K.num(r.stol.n)})` : ''}.`);
    if (r.k === 'mix') l.push('Мы дешевле вдвое и больше: скорее всего, порция другая. Совета не даю — сначала сравните вес.'); if (r.k === 'few' && r.n) l.push(`${r.n === 1 ? 'Это одно кафе' : 'Это два кафе'} — для вывода мало.`);
    l.push(food(r)); if (r.since) l.push(`Цена стоит с ${month(r.since.m)}${r.since.first ? ' или дольше' : ''}.`);
    if (x) l.push(`По плану <b>${K.rub(x.план)}</b>${x.даст > 0 ? `: <b class="ld-g">≈ ${K.signRub(Math.round(x.даст / 100) * 100)} в месяц</b>, если продажи не упадут` : ''}.`);
    return `<div class="ld-t">${l.map(t => `<p>${t}</p>`).join('')}</div>${go ? `<a class="btn full" href="#/volny/${encodeURIComponent(go.g.id + '~' + go.d.key)}">Открыть в «Подъёме цен»</a>` : ''}`;
  };
  const ladder = r => {
    const top = Math.max(r.mine, ...r.nets.map(x => x.p)), l = [...r.nets.map(x => ({ p: x.p, h: net(r, x, top) })), { p: r.mine, us: 1, h: `<div class="ld us"><span class="ld-n"><b>Мы</b>${r.g ? `<small>${K.num(r.g)}\u00a0г</small>` : ''}</span>${bar(r.mine, top)}</div>` }].sort((a, b) => a.p - b.p || !!b.us - !!a.us);
    return `<div class="card rk-k ${r.k}"><h2 class="d-name">${name(r)}</h2><p class="tags">${word(r)}<span class="mut">${K.esc(K.KUH[r.b.кухня] || '')}${r.u ? ` · считаю за ${r.u}` : ''}</span></p><div class="ld-l">${l.map(x => x.h).join('')}</div>${talk(r)}</div>
      ${r.dost ? `<div class="card ld-dos"><h3>В доставке <small>${K.count(r.dost.n, KAFE)}</small></h3><div class="rows in">${r.dost.l.map(({ c }) => `<a class="row" href="${url(c.сосед)}"><span><b>${K.esc(cafe(c).имя || 'Кафе')}</b><small>${[K.esc(c.у_них), ves(r, c)].join(' · ')}</small></span><span class="r"><b>${K.rub(last(c)[1])}</b>${moved(c)}</span></a>`).join('')}</div><p class="mut sm">В рынок не идёт: цены доставки смотрим отдельно от цен зала.</p></div>` : ''}
      ${r.out.length ? `<div class="card"><details class="ld-o"><summary>Не в счёт <small>${K.num(r.out.length)}</small></summary><div class="rows in">${r.out.map(({ c, no }) => `<div class="row dim"><span><b>${K.esc(cafe(c).имя || 'Кафе')}</b><small>${[K.esc(c.у_них), ves(r, c)].join(' · ')}</small><small>${no}</small></span><span class="r"><b>${K.rub(last(c)[1])}</b></span></div>`).join('')}</div></details></div>` : ''}
      ${K.link(r.id) ? `<p><a class="lnk" href="${K.link(r.id)}">Карточка блюда</a></p>` : ''}`;
  };
  /* та же строка — в карточке блюда: ведёт на лесенку */
  R.card = b => { const s = K.sections.find(x => x.id === ID), r = K.open(s) && R.of(b); return r ? `<a class="card z rk ${r.k}" href="${url(r.id)}"><span class="rk-h"><b>Цена в рынке</b>${word(r)}</span>${ruler(r)}${sums(r)}<span class="lnk">Все кафе лесенкой</span></a>` : ''; };

  const marks = s => `${K.smysl.aside(s) ? '<span class="tag">дорогое кафе — для идей</span>' : s.для ? `<span class="tag">столовая, для ${s.для === 'ashhana' ? 'Ашханы' : '«Садов»'}</span>` : ''}${s.доставка ? '<span class="tag">цены доставки</span>' : ''}`;
  const PART = ['Кафе', 'Столовые', 'Доставка', 'Дорогие — для идей', 'Цен пока нет'], part = s => s.почему ? 4 : s.доставка ? 2 : K.smysl.aside(s) ? 3 : K.KUH[s.для] ? 1 : 0;
  const byCafe = () => PART.map((t, i) => [t, cafes().filter(s => part(s) === i)]).filter(x => x[1].length).map(([t, l]) => `<section class="so-p"><h2>${t} <small>${K.num(l.length)}</small></h2>${grid(l)}</section>`).join('');
  const grid = l => `<div class="grid">${[...l].sort((a, b) => String(a.имя).localeCompare(b.имя, 'ru')).map(s => { const n = costs().filter(c => c.сосед === s.id && live(c)).length; return `<a class="card z ${stale(s) || s.почему ? 'dim' : ''}" data-row="${K.esc(s.id)}" href="#/${ID}/${K.esc(s.id)}"><b>${K.esc(s.имя)}</b><p>${K.esc(s.адрес || '')}</p><span class="meta">${s.почему ? `<span class="tag">${K.esc(s.почему)}</span>` : `<span class="tag">${K.count(n || s.позиций || 0, ['цена', 'цены', 'цен'])}</span>${s.меню_от ? `<span class="tag ${stale(s) ? 'warm' : ''}">меню от ${K.day(s.меню_от)}</span>` : ''}`}${marks(s)}</span></a>`; }).join('')}</div>`;
  /* сравнивать можно со второго сбора: точка появляется, только когда цена изменилась */
  const rises = () => costs().map(c => ({ c, s: step(c) })).filter(x => x.s && x.s.b > x.s.a && !x.c.нет_с).sort((a, b) => a.s.d < b.s.d ? 1 : a.s.d > b.s.d ? -1 : b.s.b / b.s.a - a.s.b / a.s.a);
  const byRise = () => `<section class="card"><div class="rows in cols">${rises().map(({ c, s }) => `<a class="row" href="#/${ID}/${K.esc(c.сосед)}"><span><b>${K.esc(c.у_них)}</b><small>${K.esc(cafe(c).имя || '')}${c.вес ? ' · ' + K.esc(c.вес) : ''} · ${K.day(s.d)}</small></span><span class="r"><b>${K.num(s.a)} → ${K.rub(s.b)}</b><small>${K.signPct(s.b / s.a - 1, 0)}</small></span></a>`).join('')}</div></section>`;

  K.acts['so-tab'] = el => { const s = st(); s.tab = el.dataset.v; if (K.cur.id) K.go(ID); K.route(true); };
  K.acts['so-kit'] = el => { const s = st(); s.kit = el.dataset.v; s.f = null; if (K.cur.id) K.go(ID); K.route(true); };
  K.acts['so-f'] = el => { const s = st(); s.f = s.f === el.dataset.v ? null : el.dataset.v; K.stay(el); };
  document.addEventListener('toggle', e => { if (e.target.matches?.('details.sd') && e.target.open) K.drawCharts(e.target); }, true);

  K.section({
    id: ID, title: 'Соседи', icon: 'shop', kinds: ['sosed'], group: 'Кухня', head: () => 'Цены соседей', get detailTitle() { return K.store.get(K.cur.id)?.kind === 'blyudo' ? 'Цена в рынке' : 'Кафе'; },
    find: id => { const r = K.store.get(id); return r?.kind === 'sosed' || (r?.kind === 'blyudo' && R.of(r)) ? r : null; }, reset() { const s = st(); s.f = null; },
    /* пришли на лесенку из карточки блюда — под ней список той же кухни */
    enter(id) { const b = id && K.store.get(id), s = st(); if (b?.kind !== 'blyudo' || (s.tab === 'vid' && s.kit === b.кухня)) return false; s.tab = 'vid'; s.kit = b.кухня; s.f = null; return K.cur.sec?.id === ID; },
    render() {
      const s = st(), up = rises().length, tabs = [['vid', 'По блюдам'], ['kafe', `По кафе <small>${cafes().length}</small>`], ...(up ? [['rost', `Кто поднял <small>${up}</small>`]] : [])]; if (!tabs.some(t => t[0] === s.tab)) s.tab = 'vid';
      const seen = cafes().map(x => x.смотрели).filter(Boolean).sort().at(-1);
      return `<div class="stack"><div class="bar">${K.seg('so-tab', tabs, s.tab)}${seen ? `<span class="mut so-s">Смотрели ${K.day(seen)}, дальше — раз в неделю.</span>` : ''}</div>${{ vid: byVid, kafe: byCafe, rost: byRise }[s.tab]()}</div>`;
    },
    detail(s) {
      if (s.kind === 'blyudo') return ladder(R.of(s));
      const g = {}; costs().filter(c => c.сосед === s.id && last(c)).forEach(c => (g[c.раздел || 'Меню'] ||= []).push(c));
      return `<div class="card"><h2 class="d-name">${K.esc(s.имя)}</h2><p class="mut">${K.esc(s.адрес || '')}</p><p class="tags">${s.меню_от ? `<span class="tag ${stale(s) ? 'warm' : ''}">меню от ${K.day(s.меню_от)}${stale(s) ? ' — старое, в сравнение не идёт' : ''}</span>` : ''}${s.смотрели ? `<span class="tag">смотрели ${K.day(s.смотрели)}</span>` : ''}${marks(s)}</p>${s.доставка ? '<p class="mut sm">Цены со страницы доставки: обычно выше, чем в зале.</p>' : ''}${K.smysl.aside(s) ? '<p class="mut sm">Здесь всё заметно дороже, чем у остальных. С нашими ценами не сравниваем, в среднюю не берём — блюда смотрите в «Идеях».</p>' : ''}
          ${s.почему ? `<p>${K.esc(K.cap(s.почему))}. Поэтому цен здесь нет.</p>` : ''}${http(s.источник) ? `<p><a class="lnk" href="${K.esc(s.источник)}" target="_blank" rel="noopener">Открыть, где смотрели</a></p>` : ''}</div>
        ${Object.entries(g).map(([t, l]) => `<div class="card"><h3>${K.esc(t)}</h3><div class="rows in">${l.map(line).join('')}</div></div>`).join('')}`;
    },
  });
})();
