/* «Цена в рынке», расчёт: где стоит цена нашего блюда среди соседей. Рынок — середина (медиана) по кафе, сеть с несколькими точками — один голос.
   Наша цена — последняя цена меню (hod_cen); у кого она не приходит — средняя из blyudo. Ни цен, ни названий кафе здесь нет: всё из хранилища.
   Правило одно на весь сайт: «Подъём цен» берёт рынок отсюда же (base), поэтому числа совпадают. */
(() => {
  const OLD = 61, FAR = .2, HALF = .5, HEAVY = .4, SURE = 5, SOME = 3, NEAR = .15, DOST = 'цена доставки';
  /* full — блюда с себестоимостью открыты. Кому нет, тому хватает цены меню (hod_cen) и названия из карты: ни доли, ни прибыли там нет */
  const full = () => K.store.has('blyudo'), cards = () => K.extra.of('karta').idx;
  let src = null, kar = null, box = {}; const memo = (k, f) => { const x = full() ? null : cards(); if (src !== K.store.idx || kar !== x) { src = K.store.idx; kar = x; box = {}; } return k in box ? box[k] : box[k] = f(); };
  /* часть упорядоченного списка: 0,5 — середина, 0,25 и 0,75 — края обычной цены */
  const at = (l, q) => { const s = [...l].sort((a, b) => a - b), i = (s.length - 1) * q, n = Math.floor(i); return s[n] + ((s[n + 1] ?? s[n]) - s[n]) * (i - n); };
  /* рубли без копеек; ровно половину — вниз, чтобы рынок не казался выше, чем он есть */
  const round = v => Math.ceil(v - .5);
  const last = c => (c.цены || []).filter(p => p && p[0] && K.has(p[1])).at(-1) || null, cafe = c => K.store.get(c.сосед) || {}, net = c => K.nets()[c.сосед] || { id: c.сосед, t: 'Кафе' };

  const hod = b => (K.store.get('h_' + b.id.replace(/^b_/, ''))?.цены || []).filter(p => p && p[0] && p[1] > 0), price = b => hod(b).at(-1)?.[1] ?? b.цена;
  const since = b => { const h = hod(b); return h.length ? { m: h.at(-1)[0], first: h.length === 1 } : null; };
  const tied = () => memo('tied', () => { const m = {}; K.store.all('sosed_cena').forEach(c => { if (c.вид && !c.нет_с && last(c)) (c.наши || []).forEach(i => (m[i] ||= []).push(c)); }); return m; });
  /* это не то же самое блюдо: набор, сырое на развес, торт целиком, бульон вместо пирожка, мини вместо обычного */
  const mini = t => /мини/i.test(t), SEMI = /сыр(ой|ая|ое|ые)(?![а-яё])|полуфабрикат|(^|\s)п[\\/]?ф(\s|$)/i;
  const other = (c, o, own) => { const S = K.smysl, k = S.kind(c.у_них, c.раздел, c.состав); return (S.isSet(k) && !S.isSet(own)) || /(^|\s)бокс/i.test(c.у_них) ? k?.sec === 'det' ? 'детская порция' : 'это набор' : SEMI.test(c.у_них) ? 'полуфабрикат' : S.isWhole(k?.sec || '', c.вес) ? 'целиком, не порция' : k?.fam && own?.fam && k.key !== own.key ? 'другое блюдо' : mini(c.у_них) !== mini(o.имя) ? mini(o.имя) ? 'у нас мини, у них обычное' : 'у них мини' : ''; };
  /* почему цена не идёт в рынок; пусто — идёт */
  const why = (c, o, own) => { const s = cafe(c); return K.smysl.aside(s) ? full() ? 'дорогое кафе — для идей' : 'дорогое кафе' : K.KUH[s.для] && s.для !== o.кухня ? 'столовая — сравниваем только с Ашханой' : s.меню_от && K.daysAgo(s.меню_от) > OLD ? `меню старое, от ${K.day(s.меню_от)}` : last(c)[2] === 'отзыв' ? 'цена из отзыва, примерно' : other(c, o, own); };
  const portion = b => K.smysl.grams(K.store.all('menyu').find(m => m.блюдо === b.id)?.вес) || +(/(\d{2,4})\s*гр?(?![а-яё])/i.exec(b.имя)?.[1] || 0) || null;

  /* вес нашего блюда: из записи цены или меню, иначе — если он стоит в самом названии. «0,5» в названии напитка — литры */
  const ours = b => { const P = K.unih.parse, h = K.store.get('h_' + b.id.replace(/^b_/, ''))?.вес, m = K.store.all('menyu').find(x => x.блюдо === b.id)?.вес, t = b.имя, g = /(\d+(?:[.,]\d+)?) ?(кг|гр?|мл|л)(?![а-яё])/i.exec(t), d = !g && /напиток|морс|компот|чай|лимонад|сок(?![а-яё])/i.test(t) && /(^|\s)([01][.,]\d+)$/.exec(t.trim()); return P(h) || P(m) || (g ? P(`${g[1]} ${g[2]}`) : d ? P(d[2] + ' л') : null); };
  /* рынок за 100 г: только кафе с весом, граммы с граммами. Меньше трёх — не вывод. Пиццу не считаем: она разного размера.
     p — разница за порцию среди этих же кафе: иначе в «порции разные» попала бы разница между самими кафе. g — их обычный вес */
  const by100 = (b, m) => { const w = ours(b), l = !w || K.smysl.kind(b.имя, b.группа)?.sec === 'pic' ? [] : m.nets.map(x => x.l.filter(r => K.unih.ves(r.c)?.u === w.u)).filter(x => x.length), mid = f => at(l.map(x => at(x.map(f), .5)), .5); if (l.length < SOME) return { w, h: null }; const v = mid(r => K.unih.p100(r.c)); return { w, h: { n: l.length, mid: v, d: price(b) / w.g * 100 / v - 1, p: price(b) / m.me.n / mid(r => r.p) - 1, g: mid(r => K.unih.ves(r.c).g) } }; };
  /* рынок для блюда: кто в счёте, середина, отдельно — столовые и доставка. Нашей цены здесь ещё нет */
  const base = o => memo('base' + o.id, () => {
    const S = K.smysl, me = S.measure(o.имя, ''), own = S.kind(o.имя, ''), all = tied()[o.id] || []; if (!all.length) return null;
    /* доставка — то же блюдо, но цена другая: в рынок не идёт, показываем отдельно */
    const rows = all.map(c => { const m = S.measure(c.у_них, c.вес), not = why(c, o, own) || (me.u !== m.u ? m.u === 'кг' ? 'у них цена за килограмм' : m.u === 'шт' ? 'у них цена за штуку' : `у нас за ${me.u}, у них порция` : ''), dost = !not && !!cafe(c).доставка; return { c, no: dost ? DOST : not, dost, p: not ? last(c)[1] : last(c)[1] / m.n, net: net(c) }; });
    const g = {}; rows.filter(r => !r.no).forEach(r => (g[r.net.id] ||= []).push(r));
    const nets = Object.entries(g).map(([id, l]) => ({ id, l: l.sort((a, b) => a.p - b.p), p: at(l.map(r => r.p), .5), t: new Set(l.map(r => r.c.сосед)).size > 1 ? l[0].net.t : cafe(l[0].c).имя || 'Кафе', can: l.every(r => !!K.KUH[cafe(r.c).для]) })).sort((a, b) => a.p - b.p || a.t.localeCompare(b.t, 'ru'));
    const n = nets.length, v = nets.map(x => x.p), can = o.кухня === 'ashhana' ? nets.filter(x => x.can).map(x => x.p) : [], del = rows.filter(r => r.dost), dn = {}; del.forEach(r => (dn[r.net.id] ||= []).push(r.p));
    return { me, rows, nets, n, v, mid: n ? at(v, .5) : null, stol: can.length ? { n: can.length, lo: can[0], hi: can.at(-1) } : null, dost: del.length ? { n: Object.keys(dn).length, lo: Math.min(...del.map(r => r.p)), hi: Math.max(...del.map(r => r.p)), l: del.sort((a, b) => a.p - b.p) } : null };
  });
  /* up — можно поднять, hot — дороже рынка, in — в рынке, mix — порции разные, few — мало данных. soft — кафе всего 3–4, поэтому «похоже» */
  const of = b => memo('of' + b.id, () => {
    const p = price(b), m = p > 0 ? base(b) : null; if (!m) return null;
    const { me, rows, nets, n, v, mid } = m, mine = p / me.n, d = n ? mine / mid - 1 : null, share = !b.проверить && b.себестоимость > 0 ? b.себестоимость / p : null; // красная карта посчитана не вся: доля на деле ещё больше
    const e = 1e-9, k = !n ? 'few' : d <= -HALF + e ? 'mix' : n < SOME ? 'few' : d <= -FAR + e ? 'up' : d >= FAR - e ? 'hot' : 'in'; // e — хвост деления: ровно 20 % — уже вывод
    return { b, id: b.id, p, mine, u: me.u, nets, n, mid, lo: n ? at(v, .25) : null, hi: n ? at(v, .75) : null, d, k, soft: n >= SOME && n < SURE && k !== 'mix', low: v.filter(x => x < mine).length, share, part: b.цвет === 'krasnyi', heavy: share !== null && share >= HEAVY, stol: m.stol, dost: m.dost, out: rows.filter(r => r.no && !r.dost).sort((a, b) => a.p - b.p), g: portion(b), since: since(b), ...by100(b, m) };
  });
  const ORDER = ['up', 'hot', 'in', 'mix', 'few'];
  /* внутри «можно поднять» сначала твёрдые выводы, среди них — где продукты съедают 40 % цены и больше; дальше — кто дальше от рынка */
  const list = kit => memo('list' + kit, () => dishes().filter(b => b.кухня === kit).map(of).filter(Boolean).sort((a, b) => ORDER.indexOf(a.k) - ORDER.indexOf(b.k) || a.soft - b.soft || (a.k === 'up' && b.heavy - a.heavy) || (a.k === 'few' ? b.n - a.n : a.k === 'hot' ? b.d - a.d : a.d - b.d) || a.b.имя.localeCompare(b.b.имя, 'ru')));
  /* без названия сравнивать нельзя: по нему видно, порция это, штука или четверть. Такие блюда только считаем */
  const bare = () => memo('bare', () => { const l = [], no = []; K.store.all('hod_cen').forEach(h => { const id = h.блюдо || h.id.replace(/^h_/, 'b_'), kb = id.replace(/^b_/, 'kb_'), k = cards()[kb], t = h.имя || k?.имя; t ? l.push({ id, имя: K.cap(t), кухня: h.кухня, группа: K.grp(h.кухня, h.группа || k?.группа || ''), цена: price({ id }), карта: k ? kb : null }) : tied()[id] && no.push(h.кухня); }); return { l, no }; });
  const dishes = () => full() ? K.store.all('blyudo') : bare().l, noname = kit => full() ? 0 : bare().no.filter(k => k === kit).length;
  const kits = () => Object.keys(K.KUH).filter(k => list(k).length);
  const plan = id => K.store.all('plan_cen').find(x => x.блюдо === id && !x.поднято) || null;
  /* «С чего начать»: вывод твёрдый, блюдо есть в плане, ещё не поднято, и хозяин по нему ещё не решил; сколько даст — считает сценарий */
  const open = id => { const a = K.volny?.waves().flatMap(g => g.list.map(d => ({ g, d }))).find(a => a.d.блюдо === id); return !a || K.volny.what(a.g, a.d) === null; };
  const start = kit => list(kit).filter(r => r.k === 'up' && !r.soft && open(r.id)).map(r => ({ r, x: plan(r.id) })).filter(a => a.x && a.x.даст > 0 && a.x.план > a.r.p).sort((a, b) => b.x.даст - a.x.даст).slice(0, 5);

  /* для Ашханы — почём у столовых, у всех — почём в доставке; пусто — таких нет. Середина двух кафе — ничья цена, поэтому «от и до» */
  const span = (x, u = '') => `${K.smysl.range(round(x.lo), round(x.hi))}${u ? ` за ${u}` : ''}`, stol = (x, u) => x ? `${x.n === 1 ? 'столовая берёт' : 'столовые берут'} ${span(x, u)}` : '', dost = (x, u) => x ? `в доставке ${span(x, u)}` : '';

  K.rynok = { own: full, dishes, price, ours, noname, of, base, stol, dost, list, kits, plan, start, round, cafe, last, NEAR };
})();
