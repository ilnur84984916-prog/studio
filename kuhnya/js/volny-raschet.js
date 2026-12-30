/* «Подъём цен», расчёты. Все числа приходят из хранилища: plan_cen — блюда волн, cel_cen — цель, hod_cen — наши цены по месяцам,
   sosed_cena — соседи. Эти записи ведёт сценарий, сайт их только читает. Сайт пишет одно: решение хозяина — cena со статусом chernovik. */
(() => {
  const DAY = 864e5, OLD = 61, LAG = .1, STAND = 90, GROUP = 15, REST = 14, FAR = 2.5, KIT = { sady: 'Кафе', ashhana: 'Ашхана' };
  let src = null, box = {}; const memo = (k, f) => { if (src !== K.store.idx) { src = K.store.idx; box = {}; } return k in box ? box[k] : box[k] = f(); };
  const sum = l => l.reduce((a, b) => a + b, 0), mid = l => { const s = [...l].sort((a, b) => a - b), n = s.length >> 1; return !s.length ? null : s.length % 2 ? s[n] : (s[n - 1] + s[n]) / 2; };
  const today = () => K.iso(K.now()), plus = n => K.iso(new Date(+K.parse(today()) + n * DAY + 36e5)), up5 = v => Math.ceil(v / 5) * 5;

  /* ---------- решения: сразу на экран и в память устройства, в хранилище — следом. Не ушло — уйдёт при следующем нажатии или открытии ---------- */
  let pend = null, who = null, busy = null, err = '';
  const key = () => `kuhnya.dannye.${who}.resheniya`;
  const wait = () => { const me = K.store.source?.me || ''; if (who !== me || !pend) { who = me; err = ''; try { pend = JSON.parse(K.store.disk().getItem(key())) || {}; } catch (e) { pend = {}; } } return pend; };
  const keep = () => { try { Object.keys(pend).length ? K.store.disk().setItem(key(), JSON.stringify(pend)) : K.store.disk().removeItem(key()); } catch (e) { /* помним до закрытия страницы */ } };
  const flush = () => busy ||= (async () => {
    const me = K.store.source?.me; err = ''; K.volny.say?.();
    try {
      while (Object.keys(wait()).length) {
        const l = Object.entries(pend).slice(0, 100).map(([id, data]) => [id, data, JSON.stringify(data)]);
        await K.store.put('cena', l.map(([id, data]) => ({ id, data }))); if (K.store.source?.me !== me) return;
        l.forEach(([id, , s]) => { if (JSON.stringify(pend[id]) === s) delete pend[id]; }); keep();
      }
    } catch (e) { if (K.store.source?.me === me) err = K.why(e); } finally { busy = null; K.volny.say?.(); }
  })();
  const put = l => { wait(); l.forEach(([id, d]) => { pend[id] = d; }); keep(); return flush(); };
  const state = () => ({ n: Object.keys(wait()).length, busy: !!busy, err });
  const strip = ({ id, kind, ...d }) => d, saved = id => wait()[id] || (K.store.get(id)?.kind === 'cena' ? strip(K.store.get(id)) : null);

  /* ---------- блюда ---------- */
  const grams = s => { const m = /(?:^|[^\d,.])(\d{2,4})\s*(?:гр|г)\.?(?![а-яё])/i.exec(String(s || '')), l = /(?:^|\s)(\d[.,]\d+)\s*(?:л\.?)?$/i.exec(String(s || '').trim()); return m ? +m[1] : l && +l[1].replace(',', '.') > 0 ? Math.round(+l[1].replace(',', '.') * 1000) : null; };
  const sheet = () => memo('sheet', () => Object.fromEntries(K.store.all('prays').flatMap(p => (p.разделы || []).flatMap(r => (r.строки || []).map(x => [x.ид, x])))));
  const sect = (kit, t) => K.sectOf({ раздел: K.grp(kit, t) }).id;
  const make = o => { const b = K.store.get(o.блюдо); return { ...o, key: String(o.код ?? o.блюдо), имя: K.cap(b?.имя || o.имя), sec: b?.kind === 'blyudo' ? b.раздел : sect(o.кухня, o.раздел), вес: grams(sheet()[o.блюдо]?.вес) || grams(o.имя) }; };
  const by = l => l.sort((a, b) => (b.даст ?? -1) - (a.даст ?? -1) || a.имя.localeCompare(b.имя, 'ru'));

  /* волны: «волна 2» кафе и «меню № 2» — разное, поэтому у кафе рядом месяц, когда её составили */
  const waves = () => memo('waves', () => {
    const g = {}; K.store.all('plan_cen').forEach(p => (g[p.волна] ||= []).push(p)); const when = K.store.all('volny_plan')[0]?.когда;
    return Object.entries(g).map(([id, l]) => ({ id, кухня: l[0].кухня, номер: l[0].номер, title: `${KIT[l[0].кухня] || l[0].кухня} · волна ${l[0].номер}${l[0].кухня === 'sady' ? ` (${when ? K.month(when.slice(0, 7)) : 'август'})` : ''}`, list: by(l.map(make)) })).sort((a, b) => Object.keys(KIT).indexOf(a.кухня) - Object.keys(KIT).indexOf(b.кухня) || a.номер - b.номер);
  });

  /* ---------- соседи ---------- */
  const pts = c => (c.цены || []).filter(p => p && p[0] && K.has(p[1])), last = c => pts(c).at(-1), cafe = c => K.store.get(c.сосед) || {};
  /* одно кафе — один голос, сколько бы строк у него ни было */
  const vote = (l, f) => { const n = {}; l.forEach(r => (n[r.net] ||= []).push(f(r))); return Object.values(n).map(mid); };
  const near = d => memo('near' + d.кухня + d.key, () => {
    const S = K.smysl, me = S.measure(d.имя, ''), own = S.kind(d.имя, ''), piece = d.sec === 'vypechka';
    const rows = !d.блюдо ? [] : K.store.all('sosed_cena').filter(c => (c.наши || []).includes(d.блюдо) && last(c) && [undefined, null, '', d.кухня].includes(cafe(c).для)).map(c => {
      const s = cafe(c), [day, price, from] = last(c), m = S.measure(c.у_них, c.вес), raw = S.kind(c.у_них, c.раздел, c.состав), g0 = S.grams(c.вес), junk = g0 !== null && (g0 > 3000 || (g0 > 1000 && price / g0 < .6)), g = junk ? null : g0;
      /* порция к порции, штука к штуке; остальное показываем, но в середину не берём */
      let eq = price, why = '';
      if (c.нет_с) why = `нет в меню с ${K.day(c.нет_с)}`; else if (s.меню_от && K.daysAgo(s.меню_от) > OLD) why = `меню старое, от ${K.day(s.меню_от)}`; else if (from === 'отзыв') why = 'цена из отзыва, примерно';
      else if (S.isSet(raw) || /(^|\s)бокс/i.test(c.у_них)) why = 'это набор'; else if (/сыр(ой|ая|ое|ые)(?![а-яё])|полуфабрикат|(^|\s)п[\\/]?ф(\s|$)/i.test(c.у_них)) why = 'полуфабрикат'; else if (raw && own && raw.sec === 'gar' && own.sec === 'gor') why = 'с гарниром'; else if (raw && own && raw.sec !== own.sec && (raw.sec === 'sup' || (raw.sec !== 'pro' && own.sec !== 'pro'))) why = 'другое блюдо';
      else if (S.isWhole(raw?.sec || '', c.вес) || (m.u === 'кг' && me.u !== 'кг')) why = 'целиком или за килограмм'; else if (/мини/i.test(d.имя) !== /мини/i.test(c.у_них)) why = 'размер другой'; else if (d.вес && g && (g / d.вес > 2 || g / d.вес < .5)) why = 'порция совсем другая'; else if (m.u === 'кг') eq = price / m.n * me.n;
      else if (me.u === 'шт') { if (m.u === 'шт') eq = price / m.n * me.n; else if (me.n < 2 && !piece) why = 'у них порция, у нас штука'; } else if (m.u === 'шт') { if (piece) eq = price / m.n; else if (m.n === 1) why = 'у них за штуку'; }
      return { c, кафе: s.имя || 'Кафе', net: K.nets()[c.сосед]?.id || c.сосед, имя: c.у_них, price, eq, day, g, вес: junk ? '' : c.вес || '', why, свой: !!s.для, доставка: !!s.доставка, видели: s.смотрели || c.видели || day, ссылка: c.ссылка };
    });
    /* столовых две и больше — ашхану сравниваем с ними, остальные кафе видно, но в середину они не идут */
    const can = new Set(rows.filter(r => !r.why && r.свой).map(r => r.net)).size > 1; if (can) rows.forEach(r => { if (!r.why && !r.свой) r.why = 'кафе, не столовая'; }); rows.sort((a, b) => !!a.why - !!b.why || a.price - b.price);
    /* одно кафе — один голос, сколько бы строк у него ни было */
    const vote = (l, f) => { const n = {}; l.forEach(r => (n[r.net] ||= []).push(f(r))); return Object.values(n).map(mid); };
    const ok = rows.filter(r => !r.why), v = vote(ok, r => r.eq), h = d.вес ? vote(ok.filter(r => r.g), r => r.price / r.g * 100) : [];
    return { rows, ok, can, mid: mid(v), cafes: v.length, sto: h.length > 1 ? mid(h) : null };
  });
  /* наша история — по месяцам кассы, соседей — по дням. Середина соседей считается по одним и тем же кафе: новое кафе в списке — это не подорожание */
  const past = d => memo('past' + d.кухня + d.key, () => {
    const h = K.store.get('h_' + d.код), ours = (h?.цены || []).map(([m, p]) => ({ x: `${m}-01`, y: p })); if (!ours.length && K.has(d.сейчас) && d.стоит_с) ours.push({ x: `${d.стоит_с}-01`, y: d.сейчас });
    const first = K.store.all('sosed_cena').map(c => pts(c)[0]?.[0]).filter(Boolean).sort()[0] || null, l = near(d).ok.map(r => ({ net: r.net, p: pts(r.c), k: r.eq / r.price })), start = l.map(r => r.p[0][0]).sort()[0];
    const same = l.filter(r => K.parse(r.p[0][0]) - K.parse(start) <= 7 * DAY), days = [...new Set(same.flatMap(r => r.p.map(x => x[0])))].sort(), at = (r, day) => (r.p.filter(x => x[0] <= day).at(-1) || r.p[0])[1] * r.k;
    const moved = new Set(same.filter(r => new Set(r.p.map(x => x[1])).size > 1).map(r => r.net)).size, line = !moved ? [] : days.map(x => ({ x, y: mid(vote(same, r => at(r, x))) })).filter((p, i, a) => !i || p.y !== a[i - 1].y);
    const was = line.length ? (ours.filter(p => p.x <= line[0].x).at(-1) || ours[0])?.y : null;
    return { ours, line, first, moved, of: new Set(same.map(r => r.net)).size, them: line.length ? line.at(-1).y / line[0].y - 1 : null, us: K.has(was) && ours.length ? ours.at(-1).y / was - 1 : null };
  });
  const months = m => { const a = K.parse(m + '-01'), b = K.now(); return (b.getFullYear() - a.getFullYear()) * 12 + b.getMonth() - a.getMonth(); };

  /* ---------- «Отстаём от соседей»: раз в месяц новый список, по каждой кухне свой. Блюда волн разбираются в волнах ---------- */
  const sales = () => memo('sales', () => {
    const o = { by: {}, top: {} }, at = {};
    for (const m of K.store.all('dengi')) { if (!m.с || !m.по || m.с.slice(0, 7) !== m.по.slice(0, 7) || !K.has(m.продано)) continue; const b = m.блюдо || m.id.replace(/^d_([^_]+).*$/, 'b_$1'), k = K.store.get(b)?.кухня; if (!k) continue; if (!o.by[b] || o.by[b].по < m.по) o.by[b] = { по: m.по, n: m.продано }; if (!at[k] || at[k] < m.по) at[k] = m.по; }
    Object.keys(at).forEach(k => { o.top[k] = Object.entries(o.by).filter(([b, x]) => x.по === at[k] && K.store.get(b).кухня === k).sort((a, b) => b[1].n - a[1].n).slice(0, 10).map(x => x[0]); }); return o;
  });
  /* красной и неполной карте в деньгах не верим — так же считает и сценарий волн */
  const shaky = b => b?.цвет === 'krasnyi' || !!b?.проверить;
  const PRE = k => `otstaem_${k}_`;
  const lag = k => memo('lag' + k, () => {
    const taken = new Set(K.store.all('plan_cen').filter(p => !p.поднято).map(p => p.блюдо)), m = today().slice(0, 7);
    const far = [], list = K.store.all('blyudo').filter(b => b.кухня === k && !taken.has(b.id) && !/(^|\s)\d\/\d/.test(b.имя)).map(b => {
      const h = K.store.get('h_' + b.id.slice(2)), p = h?.цены?.at(-1), end = p && new Date(+p[0].slice(0, 4), +p[0].slice(5, 7), 0); if (!p || (h.цены.length > 1 && K.daysAgo(K.iso(end)) < STAND) || !(p[1] > 0)) return null;
      const d = make({ блюдо: b.id, код: +b.id.slice(2) || b.id.slice(2), кухня: k, раздел: b.группа, имя: b.имя, сейчас: p[1], стоит_с: p[0], раньше_не_знаем: h.цены.length === 1, цена_на: h.видели, себестоимость: shaky(b) ? null : b.себестоимость ?? null, порций: sales().by[b.id]?.n ?? null, отстаём: true }), n = near(d);
      if (n.cafes < 2 || p[1] >= n.mid * (1 - LAG) || (d.вес && n.sto && p[1] / d.вес * 100 >= n.sto * (1 - LAG))) return null; if (n.mid > p[1] * FAR) { far.push(d.имя); return null; } const cap = Math.max(up5(p[1] + 1), Math.floor(n.mid / 5) * 5);
      return { ...d, план: Math.min(cap, up5(p[1] * 1.05)), смелее: Math.min(cap, up5(p[1] * 1.1)) };
    }).filter(Boolean); list.forEach(d => { d.даст = d.порций === null ? null : (d.план - d.сейчас) * d.порций; });
    return { id: PRE(k) + m, кухня: k, lag: true, title: `${KIT[k]} · отстаём, ${K.month(m)}`, list: by(list), far };
  });
  const lags = () => Object.keys(KIT).filter(k => K.store.all('blyudo').some(b => b.кухня === k)).map(lag), group = id => [...waves(), ...lags()].find(g => g.id === id) || null;

  /* ---------- решение и что оно даст ---------- */
  const rid = (g, d) => `cena_${g.id}_${d.key}`;
  const rec = (g, d) => { const r = saved(rid(g, d)); if (r || !g.lag) return r; const old = K.store.all('cena').filter(x => String(x.волна).startsWith(PRE(g.кухня)) && String(x.код) === d.key).sort((a, b) => a.волна < b.волна ? 1 : -1)[0]; return old && ((old.решение === 'позже' && old.до > today()) || (old.решение === 'поднять' && old.утверждено)) ? strip(old) : null; };
  /* raised — уже поднято, ok — в утверждённом списке, up / no / later — решено, null — ждёт решения (в том числе отложенное, чей день пришёл) */
  const what = (g, d) => { const r = rec(g, d); return d.поднято || (r?.решение === 'поднять' && K.has(d.сейчас) && d.сейчас >= r.цена) ? 'raised' : !r ? null : r.решение === 'поднять' ? r.утверждено ? 'ok' : 'up' : r.решение === 'не надо' ? 'no' : r.решение === 'позже' && r.до > today() ? 'later' : null; };
  const gain = (d, p) => { const c = d.себестоимость, x = p - d.сейчас; return { x, pct: d.сейчас ? x / d.сейчас : null, month: K.has(d.порций) ? x * d.порций : null, was: K.has(c) ? d.сейчас - c : null, now: K.has(c) ? p - c : null, room: K.has(c) && x > 0 && d.сейчас > c ? x / (p - c) : null }; };
  const data = (g, d, o) => ({ блюдо: d.блюдо, код: d.код, волна: g.id, сейчас: d.сейчас, цена: null, решение: '', до: null, статус: 'chernovik', когда: new Date().toISOString(), ...o });
  const decide = (g, d, решение, цена, до = null) => put([[rid(g, d), data(g, d, { решение, цена, до })]]);
  const split = g => { const o = { raised: [], ok: [], up: [], no: [], later: [], left: [] }; g.list.forEach(d => o[what(g, d) || 'left'].push(d)); return o; };
  /* касса уже подняла — считаем от цены, какой она была в день решения */
  const cost = (g, l) => { const m = l.map(d => { const r = rec(g, d), b = r && K.has(r.сейчас) && what(g, d) === 'raised' ? { ...d, сейчас: r.сейчас } : d; return gain(b, r?.цена ?? b.сейчас).month; }); return { sum: sum(m.filter(K.has)), blank: m.filter(x => !K.has(x)).length }; };
  /* на полосе — всё выбранное по кухне: и в волнах, и в «отстаём». Поднятое блюдо из «отстаём» уходит, поэтому там считаем по самим решениям —
     этого месяца и утверждённым, что приняты позже месяца, по которому посчитана цель */
  const chosen = k => {
    const from = K.store.get('cel')?.кухни?.[k]?.месяц || '', pre = `cena_${PRE(k)}`, now = pre + today().slice(0, 7), ids = new Set([...K.store.all('cena').map(x => x.id), ...Object.keys(wait())].filter(id => id.startsWith(pre)));
    return sum(waves().filter(g => g.кухня === k).map(g => { const s = split(g); return cost(g, [...s.up, ...s.ok, ...s.raised]).sum; })) + sum([...ids].map(id => [id, saved(id)]).filter(([id, r]) => r?.решение === 'поднять' && (id.startsWith(now) || (r.утверждено && r.утверждено.slice(0, 7) > from))).map(([, r]) => (r.цена - r.сейчас) * (sales().by[r.блюдо]?.n || 0)));
  };
  const next = (g, from) => { const l = g.list, i = l.findIndex(d => d.key === from); return [...l.slice(i + 1), ...l.slice(0, i + 1)].find(d => what(g, d) === null && d.key !== from) || null; };

  /* обед ашханы: суп, горячее, гарнир и салат гость берёт вместе, поэтому считаем по всем её спискам сразу */
  const COURSE = { supy: 'суп', vtorye: 'горячее', shashlyk: 'горячее', garniry: 'гарнир', salaty: 'салат' };
  const lunch = k => {
    if (k !== 'ashhana') return null; const c = {}; [...waves(), ...lags()].filter(g => g.кухня === k).forEach(g => { const s = split(g); [...s.up, ...s.ok].forEach(d => { const t = COURSE[d.sec]; if (t) (c[t] ||= []).push({ x: rec(g, d).цена - d.сейчас, n: d.порций || 1 }); }); });
    const l = [...new Set(Object.values(COURSE))].filter(t => c[t]).map(t => ({ t, x: Math.round(sum(c[t].map(a => a.x * a.n)) / sum(c[t].map(a => a.n))) })); return l.length > 1 ? { l, sum: sum(l.map(a => a.x)) } : null;
  };
  const top = (k, l) => l.filter(d => (sales().top[k] || []).includes(d.блюдо)).length;
  const signed = g => split(g).ok.map(d => rec(g, d).утверждено).filter(Boolean).sort().at(-1) || null;
  const menuNo = () => Math.max(0, ...K.store.all('volna').map(w => w.номер || 0)) + 1;
  const approve = g => { const s = split(g), t = new Date().toISOString(), n = g.кухня === 'sady' ? menuNo() : null; return put(s.up.map(d => [rid(g, d), { ...data(g, d, rec(g, d)), сейчас: d.сейчас, утверждено: t, меню: n }])); };
  const reopen = g => put(split(g).ok.map(d => { const { утверждено, меню, ...r } = rec(g, d); return [rid(g, d), { ...r, волна: g.id }]; }));
  /* больше 15 за раз: самые денежные остаются, остальные ждут две недели со своей ценой */
  const trim = g => put(by([...split(g).up].map(d => ({ ...d, даст: gain(d, rec(g, d).цена).month }))).slice(GROUP).map(d => [rid(g, d), data(g, d, { решение: 'позже', цена: rec(g, d).цена, до: plus(REST) })]));

  K.volny = { KIT, shaky, GROUP, REST, waves, lags, group, near, past, months, gain, rec, what, split, cost, chosen, next, decide, lunch, top, isTop: d => top(d.кухня, [d]) > 0, signed, menuNo, approve, reopen, trim, plus, today, state, flush, say: null, cel: () => K.store.get('cel') };
})();
