/* «У них»: одно блюдо соседа — фото, вес, цена за 100 г, состав. Карточка одна на «Соседей» и «Идеи», порядок частей разный.
   Чего кафе не написало, того и здесь нет: «вес не указан», «состав не указан». Фото лежит у самого кафе: сайт его только показывает и у себя не хранит. */
(() => {
  const FRESH = 30, S = K.smysl, NB = '\u00a0';
  const cafe = c => K.store.get(c.сосед) || {}, pts = c => (c.цены || []).filter(p => p && p[0] && K.has(p[1])), last = c => pts(c).at(-1) || null;
  const http = u => /^https?:\/\//.test(u || '') ? u : '';
  let src = null, box = {}; const memo = (k, f) => { if (src !== K.store.idx) { src = K.store.idx; box = {}; } return k in box ? box[k] : box[k] = f(); };

  /* ---------- вес: «250 г», «120/10 г» — сумма, «1 кг», «300 мл»; «6 шт» и «33 см» весом не считаем ---------- */
  const parse = t => {
    const m = /^(\d+(?:[.,]\d+)?(?: ?[/+] ?\d+(?:[.,]\d+)?)*) ?(кг|гр?|мл|л)\.?$/i.exec(String(t || '').replace(/\s+/g, ' ').trim()); if (!m) return null;
    const e = m[2].toLowerCase(), big = e === 'кг' || e === 'л', g = m[1].split(/[/+]/).reduce((a, x) => a + parseFloat(x.replace(',', '.')), 0) * (big ? 1000 : 1);
    return g > 0 ? { g: Math.round(g), u: /л$/.test(e) ? 'мл' : 'г', big } : null;
  };
  /* у соседей числа бывают слеплены («350420 г») или не в тех единицах («0,2 мл») — по такому не считаем */
  const odd = c => { const w = parse(c.вес), p = last(c)?.[1]; return !!w && (w.g < 10 || w.g > (w.big ? 10000 : 3000) || (!w.big && w.g > 1000 && p / w.g < .6)); };
  const ves = c => { const w = parse(c.вес); return w && !odd(c) ? w : null; };
  const weight = c => !c.вес || odd(c) ? '' : K.esc(String(c.вес).trim().replace(/\s*(кг|гр?|мл|л|шт|см)\.?$/i, (_, e) => NB + (/^гр?$/i.test(e) ? 'г' : e.toLowerCase())));
  /* пиццы разного размера за 100 г не сравнить, поэтому у них этого числа нет */
  const pizza = c => S.kind(c.у_них, c.раздел)?.sec === 'pic', p100 = c => { const w = ves(c), p = last(c); return w && p && !pizza(c) ? p[1] / w.g * 100 : null; };
  const per = (v, u) => `${K.rub(v, v < 10 ? 1 : 0)} за 100${NB}${u}`;
  const each = c => { const v = p100(c); return v === null ? '' : per(v, ves(c).u); };
  /* вес и цена за 100 г одной строкой; full — сказать и о том, чего нет */
  const fit = (c, full) => [weight(c) || (full ? odd(c) ? 'вес у них записан странно' : 'вес не указан' : ''), each(c)].filter(Boolean).join(' · ');

  /* ---------- порция изменилась: [[дата, было, стало]]. Цена за 100 г могла вырасти, хотя в меню она прежняя ---------- */
  const change = c => {
    const v = (c.веса || []).filter(x => x && x[0] && x[1] && x[2]).at(-1); if (!v) return null; const [d, was, now] = v, a = parse(was), b = parse(now), p = pts(c); let up = null;
    if (a && b && a.u === b.u && p.length) { const old = p.filter(x => x[0] < d).at(-1) || p[0], cur = p.filter(x => x[0] <= d).at(-1) || p[0]; up = cur[1] / b.g / (old[1] / a.g) - 1; }
    return { d, was, now, less: !!a && !!b && b.g < a.g, up, u: b?.u || 'г' };
  };
  const pct = d => `${K.num(Math.round(Math.abs(d) * 100))}${NB}%`;
  const changed = c => { const x = change(c); return x ? `<small class="un-w">порция была ${K.txt(x.was)}, стала ${K.txt(x.now)} · с ${K.day(x.d)}${x.up !== null && Math.abs(x.up) >= .01 ? ` · за 100${NB}${x.u} ${x.up > 0 ? 'дороже' : 'дешевле'} на ${pct(x.up)}` : ''}</small>` : ''; };

  /* ---------- «новое»: появилось позже, чем мы впервые прочитали это кафе, и не старше месяца ---------- */
  const begun = () => memo('begun', () => { const m = {}; K.store.all('sosed_cena').forEach(c => { const d = pts(c)[0]?.[0]; if (d && (!m[c.сосед] || d < m[c.сосед])) m[c.сосед] = d; }); return m; });
  const fresh = c => { const d = pts(c)[0]?.[0]; return d && !c.нет_с && d > begun()[c.сосед] && K.daysAgo(d) <= FRESH ? d : null; };
  const since = d => `${d.slice(8, 10)}.${d.slice(5, 7)}`, mark = c => { const d = fresh(c); return d ? `<span class="tag ok">новое с ${since(d)}</span>` : ''; };

  /* ---------- фото ---------- */
  const dead = new Set(), shared = () => memo('shared', () => { const m = {}; K.store.all('sosed_cena').forEach(c => { if (c.фото) m[c.фото] = (m[c.фото] || 0) + 1; }); return m; });
  /* одна картинка на много блюд — это заглушка сайта, а не еда */
  const pic = c => { const u = c.фото || ''; return /^https:\/\//.test(u) && !dead.has(u) && !(shared()[u] > 3) && !/default|placeholder|no-?(photo|image)|logo/i.test(u.split('?')[0]) ? u : ''; };
  /* сначала — лёгкий размер, если сервер умеет, и недостающее окончание файла; потом адрес как есть */
  const tries = u => { const l = [], t = /^https:\/\/static\.tildacdn\.com\/(.+)\/([^/]+)$/.exec(u); if (t) l.push(`https://thb.tildacdn.com/${t[1]}/-/resize/600x/${t[2]}`); if (!/\.[a-z]{3,4}$/i.test(u.split('?')[0])) l.push(u + '.webp', u + '.jpg'); return [...l, u]; };
  const small = u => +(/-(\d+)x\d+\.[a-z]{3,4}$/i.exec(u)?.[1] || 999) < 260;
  const photo = (c, now) => { const u = pic(c); return !u ? '' : `<figure class="un-p${small(u) ? ' mini' : ''}"><span><img alt="${K.esc(c.у_них)}" loading="${now ? 'eager' : 'lazy'}" decoding="async" referrerpolicy="no-referrer" data-foto="${K.esc(u)}" data-n="0" src="${K.esc(tries(u)[0])}"></span><figcaption>Фото: ${K.esc(cafe(c).имя || 'кафе')}</figcaption></figure>`; };
  document.addEventListener('error', e => {
    const i = e.target; if (!i.dataset?.foto) return; const u = i.dataset.foto, l = tries(u), n = +i.dataset.n + 1; if (n < l.length) { i.dataset.n = n; i.src = l[n]; return; }
    if (navigator.onLine) dead.add(u); i.closest('.un-p')?.remove(); // без связи фото вернётся само, когда связь будет
  }, true);
  document.addEventListener('load', e => { if (e.target.dataset?.foto) e.target.classList.add('on'); }, true);

  /* ---------- части карточки ---------- */
  const about = c => `<div class="un-a"><h3>Состав и подача</h3>${c.состав ? `<p>${K.txt(c.состав)}</p>` : '<p class="mut">Состав не указан.</p>'}</div>`;
  const foot = c => {
    const s = cafe(c), p = last(c), u = http(c.ссылка) || http(s.источник), shop = K.sections.find(x => x.id === 'sosedi'), day = c.видели || s.смотрели;
    return `<div class="un-f">${u ? `<a class="btn ghost" href="${K.esc(u)}" target="_blank" rel="noopener">Открыть у них</a>` : ''}${s.id && K.open(shop) ? `<a class="lnk" href="#/sosedi/${K.esc(s.id)}">Всё меню кафе</a>` : ''}
      <small>${[c.нет_с ? `убрали из меню ${K.day(c.нет_с)}` : day && `смотрели ${K.day(day)}`, s.меню_от && s.меню_от !== day && `меню от ${K.day(s.меню_от)}`, s.доставка ? 'доставка' : 'зал', p[2] === 'отзыв' && 'цена из отзыва, примерно', s.адрес && K.esc(s.адрес)].filter(Boolean).join(' · ')}</small></div>`;
  };
  const chart = c => { const p = pts(c); return p.length < 2 ? '' : `<div class="un-h"><h3>Как менялась цена</h3>${K.chart('un-' + c.id, w => K.line(w, p.map(([x, y, from]) => ({ x, y, tip: `${K.day(x)}: ${K.num(y)} ₽${from ? ' · из отзыва, примерно' : ''}` })), { h: 150 }))}</div>`; };
  /* o.head — название и метки, o.top — вывод о цене («Соседи»), o.mid — что закупаем, цена и вес («Идеи»). Чьё первым — решает раздел */
  const card = (c, o) => o.top ? `<div class="card un">${o.head}${o.top}${photo(c, true)}${about(c)}${foot(c)}${chart(c)}</div>` : `<div class="card un">${photo(c, true)}${o.head}${about(c)}${o.mid}${foot(c)}${chart(c)}</div>`;

  /* ---------- наше и их рядом ---------- */
  const near = d => Math.abs(d) < .02, side = d => near(d) ? 'берём столько же' : `${d < 0 ? 'дешевле' : 'дороже'} на ${pct(d)}`;
  const both = (d, h, more, where = 'у них') => { const a = side(d), b = side(h), dir = !near(d) && !near(h) && d < 0 === h < 0; return Math.abs(d - h) < .1 && dir ? `Мы ${a} за порцию, за 100${NB}г — почти так же, на ${pct(h)}.` : `За порцию мы ${a}, ${dir ? '' : 'а '}за 100${NB}г — ${dir ? b.replace(/^\S+ /, '') : near(h) ? 'столько же' : b}${more === null ? '' : `: ${where} порция ${more ? 'больше' : 'меньше'}`}.`; };
  const pair = (c, b) => {
    const R = K.rynok, a = S.measure(b.имя, ''), m = S.measure(c.у_них, c.вес), p = R.price(b), q = last(c)[1], w = R.ours(b), v = ves(c), pie = pizza(c), no100 = v && w ? `у нас ${w.u === 'мл' ? 'объём' : 'вес'}, у них ${v.u === 'мл' ? 'объём' : 'вес'}` : v ? 'у нашего блюда вес не записан' : odd(c) ? 'вес у них записан странно' : 'у них вес не указан';
    const d = a.u === m.u ? p / a.n / (q / m.n) - 1 : null, h = w && v && w.u === v.u && !pie ? p / w.g / (q / v.g) - 1 : null, no = R.base(b)?.rows.find(x => x.c.id === c.id)?.no, unit = { шт: 'штуку', кг: 'килограмм' };
    const say = d !== null && h !== null ? both(d, h, v.g > w.g).replace(/100\u00a0г/g, `100${NB}${v.u}`) : h !== null ? `За 100${NB}${v.u} мы ${side(h)}.` : d !== null ? `За ${unit[a.u] || 'порцию'} мы ${side(d)}. ${a.u ? '' : pie ? `Пиццы бывают разного размера, поэтому за 100${NB}г не сравниваю.` : `За 100${NB}г не сравнить: ${no100}.`}` : `Сравнить нельзя: ${a.u ? `у нас цена за ${unit[a.u]}` : 'у нас цена за порцию'}, ${m.u ? `у них — за ${unit[m.u]}` : 'у них — за порцию'}.`;
    const col = (t, price, wt, v100, cls) => `<div class="${cls}"><small>${t}</small><b>${K.rub(price)}</b><span>${wt}</span>${v100 ? `<span>${v100}</span>` : ''}</div>`;
    return `<div class="un-2">${col('у нас', p, w ? `${K.num(w.g)}${NB}${w.u}` : 'вес не записан', w && !pie ? per(p / w.g * 100, w.u) : '', 'us')}${col(K.esc(cafe(c).имя || 'у них'), q, weight(c) || (odd(c) ? 'вес у них записан странно' : 'вес не указан'), each(c), '')}</div><p>${say.trim()}</p>${no ? `<p class="mut sm">В рынок эта цена не идёт: ${no}.</p>` : ''}`;
  };

  K.unih = { cafe, last, pts, ves, parse, odd, weight, p100, per, each, fit, change, changed, fresh, since, mark, pic, small, photo, card, pair, both, pct };
})();
