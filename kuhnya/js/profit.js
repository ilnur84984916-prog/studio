/* Меню и прибыль. Группу блюда ставит расчёт на сервере (dengi.кучка) — сайт её только показывает и сам ничего не решает.
   Категории — те же разделы, что в «Меню», одни на обе кухни: при смене кухни открытая категория остаётся открытой. */
(() => {
  const st = () => K.st.profit ||= { kitchen: 'all', sect: null, group: '', per: [] };
  const PILES = [
    ['kormit', '💪', 'Кормят', 'Беречь и следить за ценой продуктов', 'Вместе дают большую часть прибыли кухни.'],
    ['berut_malo', '🔧', 'Берут, а зарабатываем мало', 'Поднять цену или уменьшить себестоимость', 'Покупают часто, но продукты занимают около половины цены и больше.'],
    ['nezametnye', '💎', 'Выгодные, но незаметные', 'Выставить вперёд', 'С порции остаётся хорошо, но берут редко.'],
    ['pochti_ne_berut', '🍂', 'Почти не берут', 'Убрать или оставить под заказ', 'Считанные порции в месяц. Блюда «под заказ» сюда не входят.'],
  ];
  const TAG = { kormit: '💪 кормит', berut_malo: '🔧 зарабатываем мало', nezametnye: '💎 выгодное, но незаметное', pochti_ne_berut: '🍂 почти не берут', rovno: 'работает ровно' };

  /* ---------- период: одна выгрузка или несколько вместе ---------- */
  const key = d => d.с + '|' + d.по, ends = v => v.split('|'), name = v => K.perName(...ends(v));
  const days = v => { const [a, b] = ends(v); return Math.round((K.parse(b) - K.parse(a)) / 864e5) + 1; };
  const cross = (v, w) => { const [a, b] = ends(v), [c, d] = ends(w); return a <= d && c <= b; };
  const periods = () => [...new Set(K.store.all('dengi').filter(d => d.с && d.по).map(key))].sort((a, b) => ends(a)[1] < ends(b)[1] ? 1 : ends(a)[1] > ends(b)[1] ? -1 : days(b) - days(a));
  const picked = () => { const s = st(), all = periods(); s.per = s.per.filter(v => all.includes(v)); if (!s.per.length && all.length) s.per = [all[0]]; return s.per.sort(); };
  K.acts['pr-per'] = el => {
    const s = st(), v = el.dataset.v, was = picked(), hit = was.filter(w => w !== v && cross(v, w));
    s.per = was.includes(v) ? (was.length > 1 ? was.filter(w => w !== v) : was) : [...was.filter(w => !hit.includes(w)), v];
    if (hit.length) K.toast(`Периоды пересекаются: «${hit.map(name).join('», «')}» убран, чтобы не посчитать одно и то же дважды`);
    K.stay(el);
  };
  const period = () => {
    const all = periods(), on = picked(); if (!all.length) return '';
    if (all.length < 2) return `<span class="mut">Продажи: <b>${name(all[0])}</b>, одной суммой</span>`;
    return `<div class="pers"><div class="chips" role="group" aria-label="Период продаж">${[...all].reverse().map(v => `<button type="button" data-act="pr-per" data-v="${K.esc(v)}" aria-pressed="${on.includes(v)}">${name(v)}</button>`).join('')}</div>
      <p class="mut sm">${on.length > 1 ? `Сложено: <b>${on.map(name).join(' + ')}</b>. Советы по блюдам — по последнему из них.` : 'Нажмите несколько — продажи сложатся.'}</p></div>`;
  };

  const rows = () => {
    const s = st(), per = picked(), many = per.length > 1 ? per.reduce((n, v) => n + days(v), 0) : 0;
    return K.store.all('blyudo').filter(b => s.kitchen === 'all' || b.кухня === s.kitchen).map(b => ({ b, m: K.dish.sum(K.dish.money(b.id).filter(m => per.includes(key(m))), many) })).filter(x => x.m);
  };
  const left = x => x.m.с_порции ?? K.dish.left(x.b), money = x => x.m.выручка ?? 0;
  const why = b => b.проверить || { seryi: 'нет калькуляции', krasnyi: 'не хватает данных' }[b.цвет] || 'себестоимость под вопросом';
  const sold = m => K.has(m.в_месяц) ? `${K.num(m.в_месяц)} в месяц` : K.has(m.продано) ? `продано ${K.num(m.продано)}` : 'продажи неизвестны';
  const place = b => st().kitchen === 'all' ? K.esc(K.KUH[b.кухня] || '') + ' · ' : '';
  const row = (x, small, big, note) => `<a class="row" data-row="${K.esc(x.b.id)}" href="#/pribyl/${K.esc(x.b.id)}"><span><b>${K.esc(x.b.имя)}</b><small>${place(x.b)}${small}${x.m.под_заказ ? ' · под заказ' : ''}</small></span><span class="r">${big}<small>${note}</small></span></a>`;
  const line = x => x.m.кучка === 'proverit' ? row(x, K.esc(why(x.b)), '', sold(x.m)) : row(x, sold(x.m), `<b>${K.rub(left(x))}</b>`, 'с порции');
  const inCat = x => row(x, `${sold(x.m)} · ${x.m.кучка === 'proverit' ? 'проверить: ' + K.esc(why(x.b)) : TAG[x.m.кучка] || 'без оценки'}`, `<b>${K.rub(x.m.выручка)}</b>`, x.m.кучка !== 'proverit' && K.has(left(x)) ? `${K.rub(left(x))} с порции` : 'выручка');
  const more = (list, id, f = line, n = 5) => `${list.slice(0, n).map(f).join('')}${list.length > n ? `<details data-k="${id}"><summary>Ещё ${K.count(list.length - n, K.BL)}</summary>${list.slice(n).map(f).join('')}</details>` : ''}`;

  /* ---------- категории: нажал — блюда раскрылись под ней ---------- */
  /* «со 100 ₽» — только по блюдам, чьей себестоимости можно верить */
  const total = l => l.reduce((g, { m }) => { g.n++; g.rev += m.выручка || 0; if (m.кучка !== 'proverit' && K.has(m.прибыль) && m.выручка) { g.ok++; g.revP += m.выручка; g.prof += m.прибыль; } return g; }, { n: 0, ok: 0, rev: 0, revP: 0, prof: 0 });
  const of100 = g => g.revP ? K.rub(g.prof / g.revP * 100) : K.ND, part = g => g.ok && g.ok < g.n ? `по ${g.ok} из ${g.n}` : '';
  const inside = list => {
    const s = st(), g = {}; list.forEach(x => { const q = g[x.b.группа] ||= { n: 0, k: new Set() }; q.n++; q.k.add(x.b.кухня); });
    const all = Object.entries(g).sort((a, b) => b[1].n - a[1].n), cur = g[s.group] ? s.group : '', show = (cur ? list.filter(x => x.b.группа === cur) : list).sort((a, b) => money(b) - money(a)), t = total(show);
    const chip = (v, text, n) => `<button type="button" data-act="pr-group" data-v="${K.esc(v)}" aria-pressed="${cur === v}">${text} <small>${n}</small></button>`;
    return `<div class="cat-in">${all.length > 1 ? `<div class="chips grp">${chip('', 'Все', list.length)}${all.map(([n, x]) => chip(n, K.esc(K.grpShort(n, [...x.k])), x.n)).join('')}</div>` : ''}
      <p class="mut sm">${K.count(show.length, K.BL)} · выручка ${K.rub(t.rev)} · со\u00a0100\u00a0₽ остаётся ${of100(t)}${part(t) ? ` (${part(t)})` : ''}</p><div class="rows in cols">${more(show, 'cat', inCat, 12)}</div></div>`;
  };
  K.acts['pr-kitchen'] = el => { st().kitchen = el.dataset.v; K.stay(el); };
  K.acts['pr-cat'] = el => { const s = st(), v = el.dataset.v; s.sect = s.sect === v ? null : v; s.group = ''; K.stay(el); };
  K.acts['pr-group'] = el => { st().group = el.dataset.v; K.stay(el); };

  K.section({
    id: 'pribyl', title: 'Меню и прибыль', short: 'Меню и прибыль', icon: 'coins', kinds: ['dengi'], group: 'Кухня', detailTitle: 'Блюдо',
    detail: b => K.sections.find(s => s.id === 'menu').detail(b), reset() { const s = st(); s.sect = null; s.group = ''; },
    render() {
      const s = st(), all = rows(), c = {}, ks = Object.keys(K.KUH).filter(k => K.store.all('blyudo').some(b => b.кухня === k));
      all.forEach(x => (c[x.b.раздел] ||= []).push(x));
      const cats = K.SECT.filter(x => c[x.id]).map(x => ({ ...x, l: c[x.id], g: total(c[x.id]) })).sort((a, b) => b.g.rev - a.g.rev), max = cats[0]?.g.rev || 1;
      const f = k => all.filter(x => x.m.кучка === k).sort((p, r) => (r.m.прибыль ?? money(r)) - (p.m.прибыль ?? money(p)));
      const even = f('rovno'), check = f('proverit').sort((p, r) => money(r) - money(p));
      const cat = ({ id, t, l, g }) => { const on = s.sect === id; return `<button type="button" class="cat ${on ? 'on' : ''}" data-act="pr-cat" data-v="${id}" data-n="${t}" aria-expanded="${on}"><span>${t}</span><span class="cat-b"><i style="width:${(g.rev / max * 100).toFixed(1)}%"></i><small>${K.rub(g.rev)}</small></span><b>${of100(g)}${part(g) ? `<small>${part(g)}</small>` : ''}</b></button>${on ? inside(l) : ''}`; };
      return `<div class="stack"><div class="bar">${ks.length > 1 ? K.seg('pr-kitchen', [['all', 'Все'], ...ks.map(k => [k, K.KUH[k]])], s.kitchen) : ''}${period()}</div>
        ${cats.length ? `<section class="card"><h2>Категории <small>нажмите, чтобы раскрыть</small></h2><div class="cats"><div class="cat-h"><span></span><span>выручка</span><span>остаётся со\u00a0100\u00a0₽</span></div>${cats.map(cat).join('')}</div>
          <p class="mut sm">«Остаётся со 100 ₽» — только по блюдам, чьей себестоимости можно верить.</p></section>` : ''}
        <div class="piles">${PILES.map(([k, e, t, d, r]) => { const l = f(k); return `<section class="card pile"><h2><span aria-hidden="true">${e}</span> ${t} <small>${l.length}</small></h2><p class="do">${d}</p><p class="mut sm">${r}</p><div class="rows in">${l.length ? more(l, k) : '<p class="mut">Таких блюд нет.</p>'}</div></section>`; }).join('')}</div>
        ${even.length ? `<details class="card even" data-k="even"><summary><b>Работают ровно</b> <small class="mut">${K.count(even.length, K.BL)}, действия не нужно</small></summary><div class="rows in cols">${even.map(line).join('')}</div></details>` : ''}
        ${check.length ? `<section class="card"><h2>Сначала проверить <small>${check.length}</small></h2><p class="mut">Калькуляции нет, она неполная или себестоимость не похожа на правду. Поэтому советов по этим блюдам нет. Сверху — те, что приносят больше выручки.</p><div class="rows in cols">${more(check, 'check')}</div></section>` : ''}</div>`;
    },
  });
})();
