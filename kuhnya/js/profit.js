/* Меню и прибыль. Группу блюда ставит расчёт на сервере (dengi.кучка) — сайт её только показывает и сам ничего не решает. */
(() => {
  const st = () => K.st.profit ||= { kitchen: 'all', cat: 'all', per: null };
  const PILES = [
    ['kormit', '💪', 'Кормят', 'Беречь и следить за ценой продуктов', 'Вместе дают большую часть прибыли кухни.'],
    ['berut_malo', '🔧', 'Берут, а зарабатываем мало', 'Поднять цену или уменьшить себестоимость', 'Покупают часто, но продукты занимают около половины цены и больше.'],
    ['nezametnye', '💎', 'Выгодные, но незаметные', 'Выставить вперёд', 'С порции остаётся хорошо, но берут редко.'],
    ['pochti_ne_berut', '🍂', 'Почти не берут', 'Убрать или оставить под заказ', 'Считанные порции в месяц. Блюда «под заказ» сюда не входят.'],
  ];
  const periods = () => [...new Set(K.store.all('dengi').filter(d => d.с && d.по).map(d => d.с + '|' + d.по))].sort().reverse();
  const rows = () => {
    const s = st(); if (!periods().includes(s.per)) s.per = periods()[0];
    return K.store.all('blyudo').filter(b => s.kitchen === 'all' || b.кухня === s.kitchen).map(b => ({ b, m: K.dish.money(b.id).find(m => m.с + '|' + m.по === s.per) })).filter(x => x.m);
  };
  const left = x => x.m.с_порции ?? K.dish.left(x.b);
  const why = b => b.проверить || { seryi: 'нет калькуляции', krasnyi: 'не хватает данных' }[b.цвет] || 'себестоимость под вопросом';
  const sold = m => K.has(m.в_месяц) ? `${K.num(m.в_месяц)} в месяц` : K.has(m.продано) ? `продано ${K.num(m.продано)}` : 'продажи неизвестны';
  const line = x => { const bad = x.m.кучка === 'proverit', k = st().kitchen === 'all' ? K.esc(K.KUH[x.b.кухня] || '') + ' · ' : '';
    return `<a class="row" data-row="${K.esc(x.b.id)}" href="#/pribyl/${K.esc(x.b.id)}"><span><b>${K.esc(x.b.имя)}</b><small>${k}${bad ? K.esc(why(x.b)) : sold(x.m)}${x.m.под_заказ ? ' · под заказ' : ''}</small></span><span class="r">${bad ? `<small>${sold(x.m)}</small>` : `<b>${K.rub(left(x))}</b><small>с порции</small>`}</span></a>`; };
  const more = list => `${list.slice(0, 5).map(line).join('')}${list.length > 5 ? `<details><summary>Ещё ${K.count(list.length - 5, K.BL)}</summary>${list.slice(5).map(line).join('')}</details>` : ''}`;

  K.acts['pr-kitchen'] = el => { st().kitchen = el.dataset.v; st().cat = 'all'; K.route(true); };
  K.acts['pr-cat'] = el => { const s = st(); s.cat = s.cat === el.dataset.v ? 'all' : el.dataset.v; K.route(true); };
  K.inputs['pr-cat'] = el => { st().cat = el.value; K.route(true); };
  K.inputs['pr-per'] = el => { st().per = el.value; K.route(true); };

  K.section({
    id: 'pribyl', title: 'Меню и прибыль', short: 'Меню и прибыль', icon: 'coins', kinds: ['dengi'], group: 'Кухня', detailTitle: 'Блюдо',
    detail: b => K.sections.find(s => s.id === 'menu').detail(b),
    render() {
      const s = st(), all = rows(), c = {}, ks = Object.keys(K.KUH).filter(k => K.store.all('blyudo').some(b => b.кухня === k));
      /* «со 100 ₽» — только по блюдам, чьей себестоимости можно верить */
      all.forEach(({ b, m }) => { const g = c[b.группа] ||= { n: 0, ok: 0, rev: 0, revP: 0, prof: 0 }; g.n++; g.rev += m.выручка || 0; if (m.кучка !== 'proverit' && K.has(m.прибыль) && m.выручка) { g.ok++; g.revP += m.выручка; g.prof += m.прибыль; } });
      const cats = Object.entries(c).sort((a, b) => b[1].rev - a[1].rev); if (s.cat !== 'all' && !c[s.cat]) s.cat = 'all';
      const f = k => all.filter(x => x.m.кучка === k && (s.cat === 'all' || x.b.группа === s.cat)).sort((p, r) => (r.m.прибыль ?? r.m.выручка ?? 0) - (p.m.прибыль ?? p.m.выручка ?? 0));
      const per = q => { const [a, b] = q.split('|'); return K.span(a, b); }, even = f('rovno'), check = f('proverit').sort((p, r) => (r.m.выручка ?? 0) - (p.m.выручка ?? 0));
      const cat = ([t, g]) => `<button type="button" class="cat ${s.cat === t ? 'on' : ''}" data-act="pr-cat" data-v="${K.esc(t)}" aria-pressed="${s.cat === t}"><span>${K.esc(t)}</span><span class="cat-b"><i style="width:${(g.rev / (cats[0][1].rev || 1) * 100).toFixed(1)}%"></i><small>${K.rub(g.rev)}</small></span><b>${g.revP ? K.rub(g.prof / g.revP * 100) : K.ND}${g.ok && g.ok < g.n ? `<small>по ${g.ok} из ${g.n}</small>` : ''}</b></button>`;
      return `<div class="stack"><div class="bar">${ks.length > 1 ? K.seg('pr-kitchen', [['all', 'Все'], ...ks.map(k => [k, K.KUH[k]])], s.kitchen) : ''}${K.select('pr-cat', [['all', 'все'], ...cats.map(([t]) => [t, t])], s.cat, 'Категория')}${periods().length > 1 ? K.select('pr-per', periods().map(q => [q, per(q)]), s.per, 'Период') : periods().length ? `<span class="mut">Продажи: <b>${per(s.per)}</b>, одной суммой</span>` : ''}</div>
        <div class="piles">${PILES.map(([k, e, t, d, r]) => { const l = f(k); return `<section class="card pile"><h2><span aria-hidden="true">${e}</span> ${t} <small>${l.length}</small></h2><p class="do">${d}</p><p class="mut sm">${r}</p><div class="rows in">${l.length ? more(l) : '<p class="mut">Таких блюд нет.</p>'}</div></section>`; }).join('')}</div>
        ${even.length ? `<details class="card even"><summary><b>Работают ровно</b> <small class="mut">${K.count(even.length, K.BL)}, действия не нужно</small></summary><div class="rows in cols">${even.map(line).join('')}</div></details>` : ''}
        ${check.length ? `<section class="card"><h2>Сначала проверить <small>${check.length}</small></h2><p class="mut">Калькуляции нет, она неполная или себестоимость не похожа на правду. Поэтому советов по этим блюдам нет. Сверху — те, что приносят больше выручки.</p><div class="rows in cols">${more(check)}</div></section>` : ''}
        <section class="card"><h2>Категории <small>длина полоски — выручка</small></h2><div class="cats"><div class="cat-h"><span></span><span>выручка</span><span>остаётся со 100 ₽</span></div>${cats.slice(0, 8).map(cat).join('')}${cats.length > 8 ? `<details ${cats.slice(8).some(([t]) => t === s.cat) ? 'open' : ''}><summary>Ещё ${K.count(cats.length - 8, ['категория', 'категории', 'категорий'])}</summary>${cats.slice(8).map(cat).join('')}</details>` : ''}</div>
          <p class="mut sm">«Остаётся со 100 ₽» — только по блюдам, чьей себестоимости можно верить.</p></section></div>`;
    },
  });
})();
