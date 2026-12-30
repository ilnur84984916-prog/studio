/* «Цена в рынке», расчёт: где стоит цена нашего блюда среди соседей. Рынок — середина (медиана) по кафе, сеть с несколькими точками — один голос.
   Наша цена — последняя цена меню (hod_cen); у кого она не приходит — средняя из blyudo. Ни цен, ни названий кафе здесь нет: всё из хранилища. */
(() => {
  const OLD = 61, FAR = .2, HALF = .5, HEAVY = .4, SURE = 5, SOME = 3, NEAR = .15;
  let src = null, box = {}; const memo = (k, f) => { if (src !== K.store.idx) { src = K.store.idx; box = {}; } return k in box ? box[k] : box[k] = f(); };
  /* часть упорядоченного списка: 0,5 — середина, 0,25 и 0,75 — края обычной цены */
  const at = (l, q) => { const s = [...l].sort((a, b) => a - b), i = (s.length - 1) * q, n = Math.floor(i); return s[n] + ((s[n + 1] ?? s[n]) - s[n]) * (i - n); };
  /* рубли без копеек; ровно половину — вниз, чтобы рынок не казался выше, чем он есть */
  const round = v => Math.ceil(v - .5);
  const last = c => (c.цены || []).filter(p => p && p[0] && K.has(p[1])).at(-1) || null, cafe = c => K.store.get(c.сосед) || {}, net = c => K.nets()[c.сосед] || { id: c.сосед, t: 'Кафе' };

  const hod = b => (K.store.get('h_' + b.id.replace(/^b_/, ''))?.цены || []).filter(p => p && p[0] && p[1] > 0), price = b => hod(b).at(-1)?.[1] ?? b.цена;
  const since = b => { const h = hod(b); return h.length ? { m: h.at(-1)[0], first: h.length === 1 } : null; };
  const tied = () => memo('tied', () => { const m = {}; K.store.all('sosed_cena').forEach(c => { if (c.вид && !c.нет_с && last(c)) (c.наши || []).forEach(i => (m[i] ||= []).push(c)); }); return m; });
  /* почему цена не идёт в рынок; пусто — идёт */
  const why = (c, b) => { const s = cafe(c); return K.smysl.aside(s) ? 'дорогое кафе — для идей' : K.KUH[s.для] && s.для !== b.кухня ? 'столовая — сравниваем только с Ашханой' : s.доставка ? 'цена доставки' : s.меню_от && K.daysAgo(s.меню_от) > OLD ? `меню старое, от ${K.day(s.меню_от)}` : last(c)[2] === 'отзыв' ? 'цена из отзыва, примерно' : ''; };
  const portion = b => K.smysl.grams(K.store.all('menyu').find(m => m.блюдо === b.id)?.вес) || +(/(\d{2,4})\s*гр?(?![а-яё])/i.exec(b.имя)?.[1] || 0) || null;

  /* up — можно поднять, hot — дороже рынка, in — в рынке, mix — порции разные, few — мало данных. soft — кафе всего 3–4, поэтому «похоже» */
  const of = b => memo('of' + b.id, () => {
    const S = K.smysl, p = price(b), me = S.measure(b.имя, ''), all = tied()[b.id] || []; if (!all.length || !(p > 0)) return null;
    const rows = all.map(c => { const m = S.measure(c.у_них, c.вес), no = why(c, b) || (me.u !== m.u ? m.u === 'кг' ? 'у них цена за килограмм' : m.u === 'шт' ? 'у них цена за штуку' : `у нас за ${me.u}, у них порция` : ''); return { c, no, p: no ? last(c)[1] : last(c)[1] / m.n, net: net(c) }; });
    const g = {}; rows.filter(r => !r.no).forEach(r => (g[r.net.id] ||= []).push(r));
    const nets = Object.entries(g).map(([id, l]) => ({ id, l: l.sort((a, b) => a.p - b.p), p: at(l.map(r => r.p), .5), t: new Set(l.map(r => r.c.сосед)).size > 1 ? l[0].net.t : cafe(l[0].c).имя || 'Кафе', can: l.every(r => !!K.KUH[cafe(r.c).для]) })).sort((a, b) => a.p - b.p || a.t.localeCompare(b.t, 'ru'));
    const mine = p / me.n, n = nets.length, v = nets.map(x => x.p), mid = n ? at(v, .5) : null, d = n ? mine / mid - 1 : null, share = !b.проверить && b.себестоимость > 0 ? b.себестоимость / p : null; // красная карта посчитана не вся: доля на деле ещё больше
    const e = 1e-9, k = !n ? 'few' : d <= -HALF + e ? 'mix' : n < SOME ? 'few' : d <= -FAR + e ? 'up' : d >= FAR - e ? 'hot' : 'in'; // e — хвост деления: ровно 20 % — уже вывод
    return { b, id: b.id, p, mine, u: me.u, nets, n, mid, lo: n ? at(v, .25) : null, hi: n ? at(v, .75) : null, d, k, soft: n >= SOME && n < SURE && k !== 'mix', low: v.filter(x => x < mine).length, share, part: b.цвет === 'krasnyi', heavy: share !== null && share >= HEAVY, out: rows.filter(r => r.no).sort((a, b) => a.p - b.p), g: portion(b), since: since(b) };
  });
  const ORDER = ['up', 'hot', 'in', 'mix', 'few'];
  /* внутри «можно поднять» сначала твёрдые выводы, среди них — где продукты съедают 40 % цены и больше; дальше — кто дальше от рынка */
  const list = kit => memo('list' + kit, () => K.store.all('blyudo').filter(b => b.кухня === kit).map(of).filter(Boolean).sort((a, b) => ORDER.indexOf(a.k) - ORDER.indexOf(b.k) || a.soft - b.soft || (a.k === 'up' && b.heavy - a.heavy) || (a.k === 'few' ? b.n - a.n : a.k === 'hot' ? b.d - a.d : a.d - b.d) || a.b.имя.localeCompare(b.b.имя, 'ru')));
  const kits = () => Object.keys(K.KUH).filter(k => list(k).length);
  const plan = id => K.store.all('plan_cen').find(x => x.блюдо === id && !x.поднято) || null;
  /* «С чего начать»: вывод твёрдый, блюдо есть в плане, ещё не поднято, и хозяин по нему ещё не решил; сколько даст — считает сценарий */
  const open = id => { const a = K.volny?.waves().flatMap(g => g.list.map(d => ({ g, d }))).find(a => a.d.блюдо === id); return !a || K.volny.what(a.g, a.d) === null; };
  const start = kit => list(kit).filter(r => r.k === 'up' && !r.soft && open(r.id)).map(r => ({ r, x: plan(r.id) })).filter(a => a.x && a.x.даст > 0 && a.x.план > a.r.p).sort((a, b) => b.x.даст - a.x.даст).slice(0, 5);

  K.rynok = { of, list, kits, plan, start, round, cafe, last, NEAR };
})();
