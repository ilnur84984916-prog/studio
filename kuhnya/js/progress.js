/* Прогресс по неделям: без упрёков и без красного */
(() => {
  /* сколько блюд осталось до готовой группы, по кухням */
  const groups = () => {
    const g = {};
    K.store.all('blyudo').forEach(b => { const k = b.кухня + '|' + b.группа, x = g[k] ||= { кухня: b.кухня, группа: b.группа, n: 0, ok: 0 }; x.n++; if (b.цвет === 'zelyonyi') x.ok++; });
    return Object.values(g).map(x => ({ ...x, left: x.n - x.ok })).sort((a, b) => (a.left === 0) - (b.left === 0) || a.left - b.left || b.ok - a.ok);
  };
  /* самые полезные листы: блюда, которые чаще всего берут, а калькуляция ещё не проверена */
  const useful = () => K.store.all('blyudo').filter(b => b.цвет !== 'zelyonyi').map(b => ({ b, q: K.dish.money(b.id)[0]?.продано ?? -1 })).sort((a, b) => b.q - a.q).slice(0, 3).map(x => x.b);
  K.acts['pg-group'] = el => { const [k, g] = el.dataset.v.split('|'); K.st.menu = { ...(K.st.menu || {}), kitchen: k, group: g, q: '', color: 'all' }; K.go('menu'); };

  const fold = (a, n = 9) => a.length <= n + 2 ? a.join('') : `${a.slice(0, n).join('')}<details><summary>Ещё ${K.count(a.length - n, ['группа', 'группы', 'групп'])}</summary>${a.slice(n).join('')}</details>`;
  K.section({
    id: 'progress', title: 'Прогресс', icon: 'bars', kinds: ['nedelya'], tab: true, group: 'Кухня',
    render() {
      const w = [...K.store.all('nedelya')].sort((a, b) => a.с < b.с ? 1 : -1), c = w[0], old = w.slice(1), g = groups(), max = Math.max(1, ...w.map(x => x.напечатано || 0));
      const blank = x => !x.напечатано && !x.вернулось, plus = x => (x.готовых_стало ?? 0) - (x.готовых_было ?? 0);
      const step = (t, v, d) => `<div class="step"><b>${K.has(v) ? K.num(v) : '—'}</b><span>${t}</span><small>${d}</small></div>`;
      const u = useful();
      return `<div class="two"><div class="stack"><section class="card"><h2>Эта неделя <small>${K.span(c.с, c.по)}</small></h2>
          ${blank(c) ? `<p>На этой неделе листов не было.${u.length ? ' Самые полезные три:' : ''}</p><div class="rows in">${u.map(b => `<a class="row" href="#/menu/${K.esc(b.id)}"><span><b>${K.esc(b.имя)}</b><small>${K.esc(K.KUH[b.кухня] || '')} · ${K.esc(b.группа)}</small></span>${K.ic('right')}</a>`).join('')}</div>`
          : `<div class="steps">${step('напечатано', c.напечатано, 'листов')}<i>${K.ic('right')}</i>${step('вернулось', c.вернулось, 'от повара')}<i>${K.ic('right')}</i>${step('зачтено', c.зачтено, 'веса сошлись')}${step('уточнить', c.уточнить, 'есть вопрос')}</div>`}
          ${!c.готовых_стало && !c.готовых_было ? '' : `<p class="won">${K.ic('check')}<span>Готовых блюд: было ${K.num(c.готовых_было ?? 0)}, стало <b>${K.num(c.готовых_стало ?? 0)}</b></span></p>`}
          ${c.ближайшая ? `<p class="won soft">${K.ic('flag')}<span>Осталось ${K.count(c.ближайшая.осталось, K.BL)} до готовой группы «${K.esc(c.ближайшая.группа)}»</span></p>` : ''}</section>
        <section class="card"><h2>Прошлые недели</h2>${old.length ? `<div class="weeks">${old.map(x => `<div class="week"><span>${K.span(x.с, x.по)}</span>${blank(x) ? '<span class="mut wide-c">листов не было</span>' : `<span class="wb" data-tip="напечатано ${x.напечатано}, вернулось ${x.вернулось}, зачтено ${x.зачтено}"><i style="width:${x.напечатано / max * 100}%"><u style="width:${x.напечатано ? x.вернулось / x.напечатано * 100 : 0}%"></u></i></span><span class="r">${x.вернулось} из ${x.напечатано}${plus(x) > 0 ? ` <span class="tag ok">+${plus(x)} готово</span>` : ''}</span>`}</div>`).join('')}</div><p class="mut sm">Светлая полоска — напечатано, тёмная — вернулось от повара.</p>` : '<p class="mut">Это первая неделя.</p>'}</section></div>
        ${g.length ? `<section class="card"><h2>До полностью готовой группы</h2><div class="rows in">${fold(g.map(x => `<button type="button" class="row" data-act="pg-group" data-v="${K.esc(x.кухня + '|' + x.группа)}">${K.ring(x.ok, x.n, { big: x.left ? ' ' : K.ic('check') })}<span><b>${K.esc(x.группа)}</b><small>${K.esc(K.KUH[x.кухня] || x.кухня)} · готово ${x.ok} из ${x.n}</small></span><span class="r"><b>${x.left ? `осталось ${x.left}` : 'готова'}</b></span></button>`))}</div></section>` : ''}</div>`;
    },
  });
})();
