/* «Подъём цен»: цель на полосе, незаконченные волны, решение по каждому блюду, история цены рядом с соседями, итог волны.
   Адрес: #/volny · #/volny/<волна>~<код> · #/volny/<волна>~<код>~h — история · #/volny/<волна>~itog. Расчёты и запись решений — volny-raschet.js. */
(() => {
  const ID = 'volny', V = K.volny, st = () => K.st.vn ||= { at: '', p: null }, STEP = 5, KAFE = ['кафе', 'кафе', 'кафе'], STOL = ['столовая', 'столовые', 'столовых'], POR = ['порция', 'порции', 'порций'], MON = ['месяц', 'месяца', 'месяцев'];
  const url = (...a) => `#/${ID}${a.length ? '/' + encodeURIComponent(a.join('~')) : ''}`, link = (g, d) => url(g.id, d.key);
  const cur = () => { const [sec, id] = location.hash.replace(/^#\/?/, '').split('/'); if (sec !== ID || !id) return {}; const [gid, key, tail] = decodeURIComponent(id).split('~'), g = V.group(gid); if (!g) return {}; if (key === 'itog') return { g, page: 'itog' }; const d = g.list.find(x => x.key === key); return d ? { g, d, page: tail === 'h' ? 'past' : 'dish' } : { g, page: 'itog' }; };
  const tys = (n, sign) => { const v = Math.round(n), a = Math.abs(v), s = v < 0 ? '−' : sign && v ? '+' : ''; return `${s}${a >= 1000 ? `${K.num(a / 1000, a < 1e5 ? 1 : 0)}\u00a0тыс\u00a0₽` : K.rub(a)}`; };
  const down = x => Math.floor(x * 100 + 1e-6), season = d => d.sec === 'salaty' && [11, 12, 1, 2, 3].includes(K.now().getMonth() + 1), when = s => K.dayLong(s) + (String(s).slice(0, 4) !== String(K.now().getFullYear()) ? ` ${String(s).slice(0, 4)}` : '');
  const gen = m => K.dayLong(`${m}-01`).slice(2), pre = m => { const [a, y] = K.month(m).split(' '); return a.replace(/[ьй]$/, 'е').replace(/т$/, 'те') + (y ? ` ${y}` : ''); }, back = (href, t) => `<a class="btn ghost vn-bk" href="${href}">${K.ic('prev')}<span>${t}</span></a>`;
  const strip = (n, all) => `<i class="vn-p" aria-hidden="true"><u style="width:${all ? (n / all * 100).toFixed(1) : 0}%"></u></i>`;

  /* ---------- цель: полоса с двумя отметками ---------- */
  const bar = k => {
    const c = V.cel()?.кухни?.[k]; if (!c || !K.has(c.вернуть) || !K.has(c.цель)) return ''; const n = V.chosen(k), marks = [[c.вернуть, 1], [c.цель, 2]].sort((a, b) => a[0] - b[0]), max = Math.max(c.вернуть, c.цель, n, 1), at = v => v / max * 100;
    const tag = ([v, i]) => { const x = at(v), side = x > 78 ? 'r' : x < 16 ? 'l' : ''; return `<span class="vn-m ${side} ${n >= v ? 'ok' : ''}" style="left:${x.toFixed(1)}%"><i>${i}</i><small>${tys(v)}</small></span>`; };
    return `<div class="vn-k"><p><b>${V.KIT[k]}</b><span>выбрано <b>${tys(n, true)}</b> в месяц</span></p><div class="vn-b" role="img" aria-label="${V.KIT[k]}: выбрано ${tys(n)} в месяц. Вернуть рубли — ${tys(c.вернуть)}, удержать процент — ${tys(c.цель)}"><u style="width:${Math.max(0, at(n)).toFixed(1)}%"></u>${marks.map(tag).join('')}</div></div>`;
  };
  const legend = from => `<ol class="vn-2"><li><i>1</i><span><b>Вернуть рубли.</b> Столько же денег в месяц, что в ${pre(from)}.</span></li><li><i>2</i><span><b>Удержать процент.</b> Та же доля продуктов в выручке.</span></li></ol>`;
  const goal = () => {
    const c = V.cel(), l = Object.keys(V.KIT).map(k => bar(k)).filter(Boolean); if (!c || !l.length) return '';
    return `<section class="card vn-goal"><h2>Продукты ${c.рост >= 0 ? 'подорожали' : 'подешевели'} на ${K.pct(Math.abs(c.рост), 1)}</h2><p class="mut">С ${gen(c.с)} по ${K.month(c.по)}. Полоса показывает, сколько из этого вернут выбранные цены.</p>${l.join('')}${legend(c.с)}</section>`;
  };

  /* ---------- первый экран ---------- */
  const left = g => V.split(g).left.length, start = g => { const s = V.split(g), d = s.left[0]; return d && s.left.length ? link(g, d) : url(g.id, 'itog'); };
  const row = g => {
    const s = V.split(g), n = g.list.length, done = n - s.left.length, over = !s.left.length, plan = over ? V.cost(g, [...s.up, ...s.ok]).sum : g.list.filter(d => !d.поднято).reduce((a, d) => a + (d.даст || 0), 0);
    const tag = s.left.length ? '' : s.up.length ? '<em class="tag warm">осталось утвердить</em>' : s.ok.length ? '<em class="tag ok">список утверждён</em>' : '<em class="tag">всё решено</em>';
    return `<a class="vn-w" href="${start(g)}"><span><b>${K.esc(g.title.replace(/ · отстаём.*/, ''))} — ${K.count(n, K.BL)}</b>${strip(done, n)}<small>решено ${K.num(done)} из ${K.num(n)}${plan > 0 ? ` · ${over ? 'выбрано' : 'даст'} ${tys(plan, true)} в месяц` : ''}</small>${tag}</span>${K.ic('next')}</a>`;
  };
  const open = g => { const s = V.split(g); return s.left.length || s.up.length; };
  const main = () => {
    const w = V.waves(), on = w.filter(open), off = w.filter(g => !open(g)), lags = V.lags(), l = lags.filter(g => g.list.length), far = [...new Set(lags.flatMap(g => g.far))], go = on.find(left) || on[0], any = w.some(g => V.split(g).left.length < g.list.length), m = V.today().slice(0, 7), nx = K.iso(new Date(+m.slice(0, 4), +m.slice(5, 7), 1));
    return `<div class="stack vn vn-0">${goal()}
      <section class="card vn-l"><h2>${on.length ? 'Не закончили' : 'Волны'}</h2>${on.length ? `<div>${on.map(row).join('')}</div>` : '<p class="mut">Незаконченных волн нет.</p>'}${go ? `<a class="btn full vn-go" href="${start(go)}">${!left(go) ? 'Открыть итог' : any ? 'Продолжить разбор' : 'Начать разбор'}</a>` : ''}</section>
      <section class="card vn-l vn-lag"><h2>Отстаём от соседей</h2><p class="mut">Наша цена ниже середины соседей больше чем на 10 % и стоит дольше 90 дней. Соседей не меньше двух.</p>${l.length ? `<div>${l.map(row).join('')}</div>` : '<p><b>Отстающих нет.</b></p>'}<p class="mut sm">Считается заново при каждом открытии. «Не надо» действует до конца месяца: ${when(nx)} блюдо появится снова, если всё ещё отстаём. Блюда из волн — только в волнах.${far.length ? ` Не сравниваем ${K.count(far.length, K.BL)} (${far.slice(0, 4).map(K.esc).join(', ')}${far.length > 4 ? '…' : ''}): у соседей дороже больше чем в 2,5 раза — похоже, порция другая.` : ''}</p></section>
      ${off.length ? `<section class="card vn-l"><h2>Закончили</h2><div>${off.map(row).join('')}</div></section>` : ''}<div id="vn-s">${say()}</div></div>`;
  };

  /* ---------- соседи: точки на шкале и список ---------- */
  const scale = (w, vals, now, p) => {
    const all = [...vals, now, p], lo = Math.min(...all), hi = Math.max(...all), L = 24, R = 24, X = v => hi === lo ? w / 2 : L + (v - lo) / (hi - lo) * (w - L - R), Y = 48, u = [...new Set(vals.map(v => Math.round(v)))].sort((a, b) => a - b), end = [-99, -99]; let s = '';
    for (const v of u) { const x = X(v), lv = x - end[0] > 36 ? 0 : x - end[1] > 36 ? 1 : -1; s += `<line class="vn-st" x1="${x}" x2="${x}" y1="${lv === 1 ? 22 : 34}" y2="${Y}" ${lv < 0 ? 'opacity="0"' : ''}/><circle class="vn-o" cx="${x}" cy="${Y}" r="6"/>`; if (lv >= 0) { end[lv] = x; s += `<text class="vn-ot" x="${x}" y="${lv ? 17 : 30}" text-anchor="middle">${K.num(v)}</text>`; } }
    const ours = (v, y, t, cls) => { const x = X(v), r = x < w * .55; return `<path class="vn-ld" d="M${x} ${Y}V${y}H${r ? x + 12 : x - 12}"/><circle class="${cls}" cx="${x}" cy="${Y}" r="6.500"/><text class="vn-ut" x="${r ? x + 17 : x - 17}" y="${y + 5}" text-anchor="${r ? 'start' : 'end'}">${t}\u00a0${K.num(v)}\u00a0₽</text>`; };
    return `<svg width="${w}" height="122" viewBox="0 0 ${w} 122" role="img" aria-label="У соседей от ${K.num(vals.length ? Math.min(...vals) : now)} до ${K.num(vals.length ? Math.max(...vals) : now)} ₽, у нас сейчас ${K.num(now)} ₽${p === now ? '' : `, будет ${K.num(p)} ₽`}"><line class="vn-ax" x1="8" x2="${w - 8}" y1="${Y}" y2="${Y}"/>${s}${ours(now, p === now ? 80 : 106, 'Сейчас', 'vn-u0')}${p === now ? '' : ours(p, 80, 'Будет', 'vn-u1')}</svg>`;
  };
  const words = (d, p) => {
    const n = V.near(d); if (n.mid === null) return ''; const x = p / n.mid - 1, h = n.sto && d.вес ? p / d.вес * 100 : null;
    return `<p class="vn-say">${n.cafes === 1 ? `У соседа — <b>${K.rub(n.mid)}</b>. Кафе одно, для середины мало` : `Середина у ${n.can ? 'столовых' : 'соседей'} — <b>${K.rub(n.mid)}</b> (${K.count(n.cafes, n.can ? STOL : KAFE)})`}. ${Math.abs(x) < .03 ? 'Будем вровень' : `Наша новая ${x < 0 ? 'ниже' : 'выше'} на <b>${K.pct(Math.abs(x))}</b>`}.</p>${h ? `<p class="mut sm">За 100 г: у нас ${K.rub(h)}, у ${n.can ? 'столовых' : 'соседей'} ${K.rub(n.sto)}.${h > n.sto * 1.05 && x < 0 ? ' Порции у них больше, поэтому дешевле мы только за порцию.' : ''}</p>` : ''}${n.ok.some(r => r.доставка) ? '<p class="mut sm">Цена доставки обычно выше, чем в зале.</p>' : ''}`;
  };
  const nb = (r, d) => { const own = d.вес && r.g && Math.abs(r.g / d.вес - 1) > .05; return `<li class="${r.why ? 'dim' : ''}"><span><b>${K.esc(r.кафе)}</b><small>${[r.имя, r.вес].filter(Boolean).map(K.txt).join(' · ')}</small><small>${r.why ? `${K.esc(r.why)} — в середину не идёт` : `смотрели ${K.day(r.видели)}`}${r.доставка ? ' · цена доставки' : ''}</small></span><span class="r"><b>${K.rub(r.price)}</b>${own ? `<small>100 г — ${K.rub(r.price / r.g * 100)}</small>` : ''}</span></li>`; };
  const near = d => {
    const { rows } = V.near(d), a = rows.slice(0, 3), b = rows.slice(3), own = d.вес ? `у нас ${K.num(d.вес)} г` : '₽ за порцию';
    if (!rows.length) return `<section class="card vn-near"><h3>У соседей</h3><p class="mut">Такого блюда у соседей не нашли — сравнить не с чем.</p></section>`;
    return `<section class="card vn-near"><h3>У соседей <small>${own}</small></h3><div id="vn-sc">${dots(d)}</div><div id="vn-sw">${words(d, price(d))}</div><ul class="vn-nb">${a.map(r => nb(r, d)).join('')}</ul>${b.length ? `<details data-k="vn-nb"><summary>Ещё ${K.num(b.length)}</summary><ul class="vn-nb">${b.map(r => nb(r, d)).join('')}</ul></details>` : ''}</section>`;
  };
  const dots = d => { const { ok } = V.near(d); return ok.length ? K.chart('vn-sc', w => scale(w, ok.map(r => r.eq), d.сейчас, price(d))) : '<p class="mut">Честно сравнить не с чем: почему — под каждой ценой.</p>'; };

  /* ---------- решение по блюду ---------- */
  const price = d => { const { g } = cur(), k = `${g?.id}~${d.key}`, s = st(); if (s.at !== k) { s.at = k; s.p = g && V.rec(g, d)?.цена || d.план || d.сейчас; } return s.p; };
  const fact = (d, p) => { const x = V.gain(d, p); return x.x > 0 ? `на ${K.rub(x.x)} выше, это ${K.signPct(x.pct)}` : x.x < 0 ? `на ${K.rub(-x.x)} ниже нынешней` : 'столько же, сколько сейчас'; };
  const quick = (d, p) => { const l = [[d.план, d.отстаём ? 'Осторожно' : 'По волне'], [d.смелее, 'Смелее']].filter(([v], i, a) => K.has(v) && (!i || v !== a[0][0])); return l.map(([v, t]) => `<button type="button" data-act="vn-set" data-v="${v}" aria-pressed="${p === v}">${t} <b>${K.rub(v)}</b></button>`).join(''); };
  const gain = (d, p) => {
    const x = V.gain(d, p), n = K.has(d.порций);
    return `<h3>Что даст</h3><p class="vn-big">${n ? `${tys(x.month, true)} <small>в месяц</small>` : K.ND}</p><p>${n ? `Если возьмут столько же, как в ${pre(d.цена_на || V.today().slice(0, 7))}: ${K.count(d.порций, POR)}.` : 'Сколько порций берут — нет данных.'}</p>
      <p>${x.was === null ? `С порции: нет данных — ${V.shaky(K.store.get(d.блюдо)) ? `карта блюда ${K.store.get(d.блюдо).цвет === 'krasnyi' ? 'ещё красная' : 'похожа на неполную'}, себестоимости верить рано` : 'себестоимость не посчитана'}.` : `С порции остаётся ${K.num(x.was)} → <b>${K.rub(x.now)}</b>.`}</p>${x.room !== null && down(x.room) >= 1 ? `<p>Даже если возьмут на <b>${down(x.room)} %</b> меньше, денег не убавится.</p>` : ''}`;
  };
  const DONE = { raised: ['ok', 'check', () => 'Уже поднято'], ok: ['ok', 'check', r => `В утверждённом списке: ${K.rub(r.цена)}`], up: ['ok', 'check', r => `Решено: поднять до ${K.rub(r.цена)}`], no: ['', 'check', () => 'Решено: не трогаем'], later: ['warm', 'clock', r => `Отложено до ${when(r.до)}`] };
  const mark = (g, d) => { const w = V.what(g, d), r = V.rec(g, d); return w ? `<p class="vn-r ${DONE[w][0]}">${K.ic(DONE[w][1])}<span>${DONE[w][2](r || {})}</span></p>` : r?.решение === 'позже' ? `<p class="vn-r warm">${K.ic('clock')}<span>Вы отложили до ${when(r.до)} — пора решить</span></p>` : ''; };
  const lock = (g, d) => ['raised', 'ok'].includes(V.what(g, d));
  const age = d => { if (!d.стоит_с) return ''; const n = V.months(d.стоит_с); return n < 1 ? 'Цена стоит с этого месяца' : `Цена стоит ${d.раньше_не_знаем ? 'не меньше ' : ''}${d.раньше_не_знаем ? `${K.num(n)}\u00a0${n % 10 === 1 && n % 100 !== 11 ? 'месяца' : 'месяцев'}` : K.count(n, MON)}`; };
  const dish = (g, d) => {
    const p = price(d), i = g.list.indexOf(d), l = g.list, off = lock(g, d) ? 'disabled' : '', side = (x, ic, t) => x ? `<a class="ib" href="${link(g, x)}" aria-label="${t}">${K.ic(ic)}</a>` : `<span class="ib off" aria-hidden="true">${K.ic(ic)}</span>`;
    return `<div class="vn vn-d"><div class="vn-h">${back(url(), K.esc(g.title.replace(/ · отстаём.*/, ' · отстаём')))}<span class="vn-c">${side(l[i - 1], 'prev', 'Предыдущее блюдо')}<b>${i + 1} из ${l.length}</b>${side(l[i + 1], 'next', 'Следующее блюдо')}</span></div>${strip(l.length - left(g), l.length)}
      <p class="vn-a">${[age(d), V.isTop(d) ? 'одно из 10 самых ходовых' : ''].filter(Boolean).join(' · ')}</p>${mark(g, d)}<div id="vn-s">${say()}</div>
      <div class="vn-g"><section class="card vn-n"><p class="vn-ft"><span>Сейчас <b>${K.rub(d.сейчас)}</b></span>${K.ic('right')}<span>Новая</span></p>
          <div class="vn-i0"><button type="button" class="vn-pm" data-act="vn-step" data-v="-${STEP}" aria-label="Меньше на ${STEP} ₽" ${off}>${K.ic('minus')}</button><label><input id="vn-in" data-input="vn-in" inputmode="numeric" autocomplete="off" maxlength="5" aria-label="Новая цена, ₽" value="${p}" style="--n:${String(p).length}" ${off}><span>₽</span></label><button type="button" class="vn-pm" data-act="vn-step" data-v="${STEP}" aria-label="Больше на ${STEP} ₽" ${off}>${K.ic('plus')}</button></div>
          <p class="vn-f" id="vn-f">${fact(d, p)}</p>${off ? '' : `<div class="vn-q" id="vn-q">${quick(d, p)}</div>`}</section>
        ${near(d)}<section class="card vn-gain" id="vn-gain">${gain(d, p)}</section>
        <section class="vn-x">${season(d) ? `<p class="vn-r warm">${K.ic('sun')}<span>Овощи дорогие по сезону, весной могут подешеветь.</span></p>` : ''}<a class="btn ghost full" href="${url(g.id, d.key, 'h')}">История цены ${K.ic('next')}</a></section></div></div>`;
  };
  const fresh = (d, typing) => {
    const p = price(d); K.paint('#vn-f', fact(d, p)); K.paint('#vn-q', quick(d, p)); K.paint('#vn-gain', gain(d, p)); K.paint('#vn-sw', words(d, p)); if (K.$('#vn-sc .chart')) K.paint('#vn-sc', dots(d));
    const e = K.$('#vn-in'); if (e) { if (!typing) e.value = p; e.style.setProperty('--n', Math.max(1, e.value.length)); } const b = K.$('#dock [data-act=vn-up]'); if (b) b.disabled = !(p > d.сейчас);
  };
  K.acts['vn-step'] = el => { const { d } = cur(); if (!d) return; st().p = Math.max(1, price(d) + +el.dataset.v); fresh(d); };
  K.acts['vn-set'] = el => { const { d } = cur(); if (!d) return; price(d); st().p = +el.dataset.v; fresh(d); K.$(`#vn-q [data-v="${el.dataset.v}"]`)?.focus({ preventScroll: true }); };
  K.inputs['vn-in'] = el => { const { d } = cur(); if (!d) return; const v = +el.value.replace(/\D/g, ''); el.value = el.value.replace(/\D/g, ''); price(d); st().p = v; fresh(d, true); };

  /* решили — сразу следующее блюдо; запись уходит следом */
  const go = (g, d, t) => { K.st.vn = null; K.toast(`${d.имя}: ${t}`); const n = V.next(g, d.key); location.hash = n ? link(g, n) : url(g.id, 'itog'); };
  K.acts['vn-up'] = () => { const { g, d } = cur(), p = d && price(d); if (!d || lock(g, d) || !(p > d.сейчас)) return; V.decide(g, d, 'поднять', p); go(g, d, `поднять до ${K.rub(p)}`); };
  K.acts['vn-no'] = () => { const { g, d } = cur(); if (!d || lock(g, d)) return; V.decide(g, d, 'не надо', null); go(g, d, 'не трогаем'); };
  K.acts['vn-later'] = () => {
    const { g, d } = cur(); if (!d || lock(g, d)) return; const y = K.now().getFullYear(), apr = `${V.today() < `${y}-04-01` ? y : y + 1}-04-01`, l = [[V.plus(14), 'Через две недели'], [V.plus(30), 'Через месяц'], [apr, 'Весной']];
    K.dialog(`<div class="dlg-h"><h2>Когда вернуться?</h2><button type="button" class="ib" data-act="dlg-close" aria-label="Закрыть">${K.ic('x')}</button></div><p class="mut">${K.esc(d.имя)} снова встанет в разбор в этот день.</p>${l.map(([v, t]) => `<button type="button" class="btn ghost vn-lt" data-act="vn-until" data-v="${v}"><span>${t}</span><small>${when(v)}</small></button>`).join('')}<label class="fld">Другой день<input type="date" id="vn-day" min="${V.plus(1)}"></label><button type="button" class="btn" data-act="vn-until" data-v="">Отложить до этого дня</button>`);
  };
  K.acts['vn-until'] = el => { const { g, d } = cur(), v = el.dataset.v || K.$('#vn-day')?.value; if (!d) return; if (!v || v <= V.today()) return K.toast('Выберите день — завтра или позже'); K.closeDialog(); V.decide(g, d, 'позже', price(d) || d.план, v); go(g, d, `отложено до ${when(v)}`); };

  /* ---------- история цены ---------- */
  const steps = (w, a, b) => {
    const now = V.today(), L = 46, R = 16, T = 16, B = 28, h = 230, ys = [...a, ...b].map(p => p.y), tk = K.ticks(Math.min(...ys), Math.max(...ys), 3), lo = tk[0], hi = tk.at(-1), x0 = +K.parse([...a, ...b].map(p => p.x).sort()[0]), x1 = +K.parse(now);
    const X = s => x1 === x0 ? L : L + (+K.parse(s) - x0) / (x1 - x0) * (w - L - R), Y = v => T + (hi - v) / (hi - lo || 1) * (h - T - B), path = l => l.map((p, i) => i ? `H${X(p.x).toFixed(1)}V${Y(p.y).toFixed(1)}` : `M${X(p.x).toFixed(1)} ${Y(p.y).toFixed(1)}`).join('') + `H${X(now).toFixed(1)}`;
    const dots = (l, f) => [...l, { x: now, y: l.at(-1).y }].map(p => f(X(p.x), Y(p.y), `${K.day(p.x)}: ${K.num(p.y)} ₽`)).join(''); let lab = '', prev = -99; const d = new Date(x0); d.setDate(1); if (+d < x0) d.setMonth(d.getMonth() + 1);
    for (; +d <= x1; d.setMonth(d.getMonth() + 1)) { const s = K.iso(d), x = X(s); if (x - prev > 40 && x < w - R - 6) { prev = x; lab += `<text class="ax" x="${x}" y="${h - 7}" text-anchor="middle">${K.month3(s)}</text>`; } }
    return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="Наша цена: от ${K.num(a[0].y)} до ${K.num(a.at(-1).y)} ₽${b.length ? `, у соседей: от ${K.num(b[0].y)} до ${K.num(b.at(-1).y)} ₽` : ''}">${tk.map(v => `<line class="gr" x1="${L}" x2="${w - R}" y1="${Y(v)}" y2="${Y(v)}"/><text class="ax" x="${L - 8}" y="${Y(v) + 4}" text-anchor="end">${K.num(v, 1)}</text>`).join('')}${lab}
      ${b.length ? `<path class="vn-l2" d="${path(b)}"/>${dots(b, (x, y, t) => `<rect class="vn-s2" x="${x - 4.5}" y="${y - 4.5}" width="9" height="9" data-tip="${t}"/>`)}` : ''}<path class="vn-l1" d="${path(a)}"/>${dots(a, (x, y, t) => `<circle class="vn-s1" cx="${x}" cy="${y}" r="5" data-tip="${t}"/>`)}</svg>`;
  };
  const past = (g, d) => {
    const h = V.past(d), a = h.ours, b = h.line, n = V.near(d), now = a.at(-1)?.y ?? d.сейчас, lv = n.mid !== null && now ? now / n.mid - 1 : null, level = lv === null ? '' : Math.abs(lv) < .03 ? `Сейчас мы вровень ${n.can ? 'со столовыми' : 'с соседями'}` : `Сейчас мы ${lv < 0 ? 'ниже' : 'выше'} ${n.can ? 'столовых' : 'соседей'} на ${K.pct(Math.abs(lv))}`, hold = d.стоит_с ? `не менялась ${d.раньше_не_знаем ? 'как минимум ' : ''}с ${gen(d.стоит_с)}` : ''; let t, more = '', cls = '';
    if (b.length) { const x = h.them, y = h.us ?? 0, u = v => Math.abs(v) < .005 ? null : `${v > 0 ? 'подняли' : 'снизили'} на ${K.pct(Math.abs(v))}`, lagging = x - y > .03; cls = lagging || lv < -.1 ? 'hot' : 'ok'; t = u(x) ? `${n.can ? 'Столовые' : 'Соседи'} ${u(x)}, мы ${!u(y) ? 'не меняли' : (x > 0) === (y > 0) ? u(y).replace(/^\S+ /, '') : u(y)}` : `Середина у ${n.can ? 'столовых' : 'соседей'} прежняя, мы ${u(y) || 'не меняли'}`; more = `Считаем с ${when(b[0].x)}, по одним и тем же ${K.count(h.of, n.can ? ['столовой', 'столовым', 'столовым'] : KAFE)}. Цену за это время ${h.moved === 1 ? 'поменяло' : 'поменяли'} ${K.num(h.moved)}.`; }
    else { t = `Наша цена ${hold || `сейчас ${K.rub(now)}`}`; if (a.length > 1) t = `Мы ${now > a[0].y ? 'подняли' : now < a[0].y ? 'снизили' : 'вернули цену:'} с ${K.num(a[0].y)} до ${K.rub(now)}`; if (lv < -.1) cls = 'hot'; more = n.rows.length ? `У соседей пока по одной цене: копим историю${h.first ? ` с ${when(h.first)}` : ''}. Подорожает — здесь появится вторая линия.` : 'У соседей такого блюда не нашли, поэтому график только наш.'; }
    return `<div class="vn vn-y"><div class="vn-h">${back(link(g, d), 'К решению')}<span class="vn-c"><b>${K.esc(d.имя)}</b></span></div><p class="vn-v ${cls}">${[t, level].filter(Boolean).join('. ')}</p><p class="mut">${more}</p>
      <div class="vn-2f"><div class="card"><small><i class="vn-i1"></i>Мы</small><b>${a.length > 1 ? `${K.num(a[0].y)} → ` : ''}${K.rub(now)}</b></div><div class="card"><small><i class="vn-i2"></i>${n.can ? 'Столовые' : 'Соседи'}, середина</small><b>${b.length > 1 ? `${K.num(b[0].y)} → ${K.rub(b.at(-1).y)}` : n.mid !== null ? K.rub(n.mid) : K.ND}</b></div></div>
      ${a.length ? `<section class="card"><h3>Цена за порцию, ₽</h3>${K.chart('vn-past', w => steps(w, a, b))}${d.раньше_не_знаем && a.length ? `<p class="mut sm">Что было до ${gen(a[0].x.slice(0, 7)).replace(/я$/, 'я')}, касса не показывает.</p>` : ''}</section>` : ''}<a class="btn full" href="${link(g, d)}">Изменить цену</a></div>`;
  };

  /* ---------- итог волны ---------- */
  const line = (g, d, r) => `<a class="vn-z" href="${link(g, d)}"><span>${K.esc(d.имя)}</span>${r}</a>`;
  const itog = g => {
    const s = V.split(g), up = [...s.up, ...s.ok], price_ = d => V.rec(g, d)?.цена ?? d.сейчас, c = V.cost(g, up), ash = g.кухня !== 'sady', sign = V.signed(g), nextDay = sign && K.iso(new Date(+new Date(sign) + V.REST * 864e5)), lunch = V.lunch(g.кухня), top = V.top(g.кухня, up), n = s.ok.length ? V.rec(g, s.ok[0]).меню : V.menuNo();
    const head = [up.length && `поднимаем ${K.num(up.length)}`, s.no.length && `не трогаем ${K.num(s.no.length)}`, s.later.length && `позже ${K.num(s.later.length)}`, s.left.length && `не решено ${K.num(s.left.length)}`].filter(Boolean).join(', '), part = (t, l, f) => l.length ? `<section><h3 class="vn-zh">${t} <small>${K.num(l.length)}</small></h3><div class="vn-zz">${l.map(f).join('')}</div></section>` : '';
    const jump = d => `<span class="nw"><small>${K.num(d.сейчас)} ${K.ic('right')}</small><b class="vn-new">${K.rub(price_(d))}</b></span>`, sorted = l => [...l].sort((a, b) => (V.gain(b, price_(b)).month ?? -1) - (V.gain(a, price_(a)).month ?? -1)), proba = K.store.all('volna').find(w => w.номер === n && w.статус === 'проба');
    const warn = [
      s.up.length > V.GROUP && `<b>${K.count(s.up.length, K.BL)} за раз — много.</b> Гостям заметнее, когда меняется больше ${V.GROUP}. <button type="button" class="btn ghost" data-act="vn-trim">Оставить ${V.GROUP}, остальные через две недели</button>`,
      s.up.length && nextDay > V.today() && `Прошлый список утверждён ${when(K.iso(new Date(sign)))}. Следующий лучше не раньше ${when(nextDay)}: раз в две недели.`,
      top && `В списке ${K.num(top)} из 10 самых ходовых блюд: их цену гости замечают первой.`,
      lunch && up.length && `<b>Обед подорожает примерно на ${K.rub(lunch.sum)}:</b> ${lunch.l.map(x => `${x.t} +${K.num(x.x)}`).join(', ')}. Гость берёт их вместе — может, поднять не всё сразу.`,
      s.up.some(season) && '<b>Салаты:</b> овощи дорогие по сезону, весной могут подешеветь.',
    ].filter(Boolean);
    const act = s.up.length ? `<button type="button" class="btn full" data-act="vn-ok">Утвердить список</button>${ash ? '<p class="mut center">В кассу — после проверки. Решения сохранятся.</p>' : ''}` : '';
    const signed = s.ok.length ? `<section class="card vn-ok"><h3>${K.ic('check')}Список утверждён ${when(K.iso(new Date(sign)))}</h3><p>${ash ? 'В кассу — после проверки: меняются ли там цены Ашханы так же, как в кафе, ещё смотрим.' : proba ? `Проба меню № ${n} готова: посмотрите лист и экраны.` : `Дальше — меню № ${n}. Напишите в тему студии «собери меню № ${n}» — лист и экраны придут пробой. В кассе пока ничего не изменилось.`}</p>${proba && !ash ? `<a class="btn full" href="#/ceny">Открыть пробу</a>` : `<button type="button" class="btn ghost full" data-act="vn-reopen">Вернуть список на доработку</button>`}</section>` : '';
    return `<div class="vn vn-i"><div class="vn-h">${back(url(), 'Подъём цен')}<span class="vn-c"><b>${K.esc(g.title.replace(/ · отстаём.*/, ' · отстаём'))}</b></span></div><p class="vn-hd">${head ? K.cap(head) : 'Решений пока нет'}</p><div id="vn-s">${say()}</div>
      <div class="vn-ig"><div class="stack">${up.length ? `<section class="card vn-sum"><p class="vn-big">${tys(c.sum, true)} <small>в месяц</small></p>${c.blank ? `<p class="sm">Без ${K.count(c.blank, ['блюда', 'блюд', 'блюд'])}: сколько порций берут, нет данных.</p>` : ''}${bar(g.кухня)}<p class="sm">1 — вернуть рубли, 2 — удержать процент. На полосе всё выбранное по кухне.</p></section>` : ''}
        ${signed}${warn.length ? `<ul class="vn-wn">${warn.map(t => `<li>${K.ic('bang')}<div>${t}</div></li>`).join('')}</ul>` : ''}<div class="vn-act">${act}${s.left.length ? `<a class="btn ${s.up.length ? 'ghost' : ''} full" href="${link(g, s.left[0])}">Решить ещё ${K.num(s.left.length)}</a>` : g.list.length ? `<a class="btn ghost full" href="${link(g, g.list[0])}">Вернуться к блюдам</a>` : ''}</div></div>
      <div class="vn-zs">${part('Поднимаем', sorted(s.up), d => line(g, d, jump(d)))}${part('Утверждено', sorted(s.ok), d => line(g, d, jump(d)))}${part('Уже поднято', s.raised, d => line(g, d, `<b>${K.rub(d.сейчас)}</b>`))}${part('Ещё не решено', s.left, d => line(g, d, `<span class="nw"><small>по ${g.lag ? 'расчёту' : 'волне'}</small> ${K.num(d.сейчас)} → ${K.rub(d.план)}</span>`))}${part('Позже', s.later, d => line(g, d, `<span class="nw mut">до ${when(V.rec(g, d).до)}</span>`))}${part('Не трогаем', s.no, d => line(g, d, `<b>${K.rub(d.сейчас)}</b>`))}</div></div></div>`;
  };
  K.acts['vn-ok'] = () => {
    const { g } = cur(), s = V.split(g), ash = g.кухня !== 'sady'; if (!s.up.length) return;
    K.dialog(`<div class="dlg-h"><h2>Утвердить ${K.count(s.up.length, ['новую цену', 'новые цены', 'новых цен'])}?</h2><button type="button" class="ib" data-act="dlg-close" aria-label="Закрыть">${K.ic('x')}</button></div><p>${ash ? 'Список сохранится. В кассу цены Ашханы пойдут после проверки.' : `Дальше — меню № ${V.menuNo()}: лист и экраны придут пробой. Касса поменяет цены только после вашего «Утверждаю» под пробой.`}</p>${s.left.length ? `<p class="mut">Не решено ещё ${K.count(s.left.length, K.BL)} — они останутся в разборе.</p>` : ''}<button type="button" class="btn" data-act="vn-ok-yes">Да, утвердить</button><button type="button" class="btn ghost" data-act="dlg-close">Ещё посмотрю</button>`);
  };
  const redo = p => { K.closeDialog(); K.route(true); K.scroller().scrollTop = 0; return p; };
  K.acts['vn-ok-yes'] = () => { const { g } = cur(); redo(V.approve(g)); };
  K.acts['vn-reopen'] = () => { const { g } = cur(); redo(V.reopen(g)); K.toast('Список снова можно править'); };
  K.acts['vn-trim'] = () => { const { g } = cur(); redo(V.trim(g)); K.toast(`Остальные вернутся ${when(V.plus(V.REST))}`); };

  /* что с записью: молчим, когда всё ушло */
  const say = () => { const s = V.state(); return s.err ? `<p class="vn-r warm" role="alert">${K.ic('bang')}<span>Не записалось: ${s.err}. Решения целы, лежат на этом устройстве.</span><button type="button" class="btn quiet" data-act="vn-again">Повторить</button></p>` : s.busy && s.n ? '<p class="vn-sv" role="status">Записываю…</p>' : ''; };
  V.say = () => { if (K.cur.sec?.id === ID) K.paint('#vn-s', say()); };
  K.acts['vn-again'] = () => V.flush();

  let shown = null;
  K.section({
    id: ID, title: 'Подъём цен', icon: 'price', kinds: ['plan_cen', 'cel_cen', 'hod_cen', 'volny_plan', 'cena', 'prays'], when: () => K.store.has('plan_cen'), group: 'Кухня',
    head: () => { const c = cur(); return c.page === 'dish' ? K.esc(c.d.имя) : c.page === 'past' ? 'История цены' : c.page === 'itog' ? 'Итог' : 'Подъём цен'; },
    enter(id) { const to = id || '', other = shown !== to || K.cur.sec?.id !== ID; shown = to; if (other && K.cur.sec?.id === ID) K.scroller().scrollTop = 0; if (V.state().n && !V.state().busy) V.flush(); return other; },
    render: () => { const { g, d, page } = cur(); return page === 'dish' ? dish(g, d) : page === 'past' ? past(g, d) : page === 'itog' ? itog(g) : main(); },
    dock: () => { const { g, d, page } = cur(); if (page !== 'dish') return ''; if (lock(g, d)) return `<a class="btn ghost full" href="${url(g.id, 'itog')}">К итогу</a>`; const w = V.what(g, d); return `<div class="vn-dk"><button type="button" class="btn ghost" data-act="vn-no" aria-pressed="${w === 'no'}">Не надо</button><button type="button" class="btn ghost" data-act="vn-later" aria-pressed="${w === 'later'}">Позже</button><button type="button" class="btn" data-act="vn-up" ${price(d) > d.сейчас ? '' : 'disabled'}>Поднять</button></div>`; },
  });
})();
