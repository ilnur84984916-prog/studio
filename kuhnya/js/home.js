/* Главная */
(() => {
  /* счёт по цветам: из сводки, а если её нет — из самих блюд */
  K.counts = () => {
    const s = K.store.get('svodka')?.кухни; if (s) return s;
    const o = {};
    for (const b of K.store.all('blyudo')) { const k = o[b.кухня] ||= { seryi: 0, krasnyi: 0, zhyoltyi: 0, zelyonyi: 0 }; k[b.цвет] = (k[b.цвет] || 0) + 1; }
    return o;
  };
  const total = c => Object.values(c).reduce((a, b) => a + (b || 0), 0);

  /* пары месяцев: что выбрано на главной, то же и на экране «Подорожало» */
  K.pair = {
    all: () => K.store.all('korzina').filter(k => k.с && k.по),
    ends() { return [...new Set(this.all().map(k => k.по))].sort(); },
    starts(to) { return [...new Set(this.all().filter(k => !to || k.по === to).map(k => k.с))].sort(); },
    get cur() {
      const st = K.st.pair ||= {}; const ends = this.ends();
      if (!ends.length) return null;
      if (!ends.includes(st.to)) st.to = ends.at(-1);
      const starts = this.starts(st.to);
      if (!starts.includes(st.from)) st.from = starts.at(-2) || starts[0];
      return this.find(st.from, st.to);
    },
    find(a, b) { return this.all().find(k => k.с === a && k.по === b); },
    picker() {
      const k = this.cur; if (!k) return '';
      return `<div class="pair">${K.select('pair-from', this.starts(k.по).map(m => [m, K.month(m)]), k.с, 'с')}<span aria-hidden="true">→</span>${K.select('pair-to', this.ends().map(m => [m, K.month(m)]), k.по, 'по')}</div>`;
    },
  };
  K.inputs['pair-from'] = el => { K.st.pair.from = el.value; K.route(true); };
  K.inputs['pair-to'] = el => { K.st.pair.to = el.value; K.route(true); };

  const rings = () => {
    const c = K.counts(), ks = Object.keys(K.KUH).filter(k => c[k]);
    if (!ks.length) return '';
    const sum = {}; ks.forEach(k => Object.entries(c[k]).forEach(([q, n]) => sum[q] = (sum[q] || 0) + n));
    const all = total(sum), canMenu = K.store.has('blyudo');
    const a = (href, cls, html) => canMenu ? `<a class="${cls}" href="${href}">${html}</a>` : `<div class="${cls}">${html}</div>`;
    return `<section class="card h-rings"><h2>Готовые калькуляции</h2>
      <div class="r-all">${a('#/menu', 'r-big', K.ring(sum.zelyonyi || 0, all, { label: 'Всего' }))}
        <ul class="r-leg">${Object.keys(K.COL).filter(q => sum[q]).map(q => `<li>${canMenu ? `<button type="button" data-act="home-color" data-v="${q}">` : '<span>'}<i class="dot c-${q}">${K.ic(K.COL[q].i)}</i><b>${K.num(sum[q])}</b> ${K.COL[q].t}${canMenu ? '</button>' : '</span>'}</li>`).join('')}</ul></div>
      <div class="r-two">${ks.map(k => canMenu
        ? `<button type="button" class="r-k" data-act="home-kitchen" data-v="${k}">${K.ring(c[k].zelyonyi || 0, total(c[k]), { label: K.KUH[k] })}</button>`
        : `<div class="r-k">${K.ring(c[k].zelyonyi || 0, total(c[k]), { label: K.KUH[k] })}</div>`).join('')}</div></section>`;
  };
  const toMenu = o => K.toMenu(o);
  K.acts['home-color'] = el => toMenu({ color: el.dataset.v });
  K.acts['home-kitchen'] = el => toMenu({ kitchen: el.dataset.v });

  const growth = () => {
    const k = K.pair.cur; if (!k) return '';
    const g = Object.entries(k.группы || {}).filter(([, v]) => K.has(v)).sort((a, b) => b[1] - a[1]).slice(0, 6);
    const v = Math.round((k.рост ?? 0) * 1000) / 10;
    return `<section class="card h-grow"><h2>${!K.has(k.рост) ? 'Цены на продукты' : v > 0 ? 'Продукты подорожали' : v < 0 ? 'Продукты подешевели' : 'Цены на продукты не изменились'}</h2>
      <div class="big">${K.has(k.рост) ? (v ? `на ${K.num(Math.abs(v), 1)}\u00a0%` : '0\u00a0%') : K.ND}</div>${K.pair.picker()}
      ${g.length ? K.hbars(g.map(([t, x]) => ({ t, v: x, val: K.signPct(x), tip: `${t}: ${K.signPct(x)}` }))) : ''}
      <a class="more-l" href="#/podorozhalo">Что именно подорожало ${K.ic('right')}</a></section>`;
  };

  const week = () => {
    const w = K.store.all('nedelya').sort((a, b) => a.с < b.с ? 1 : -1)[0]; if (!w) return '';
    const cell = (t, v) => `<div><span>${t}</span><b>${K.has(v) ? K.num(v) : '—'}</b></div>`;
    const b = w.ближайшая;
    return `<section class="card h-week"><h2>За неделю <small>${K.span(w.с, w.по)}</small></h2>
      ${w.напечатано || w.вернулось ? `<div class="four">${cell('напечатано', w.напечатано)}${cell('вернулось', w.вернулось)}${cell('зачтено', w.зачтено)}${cell('уточнить', w.уточнить)}</div>` : '<p class="mut">На этой неделе листов не было.</p>'}
      <a class="more-l" href="#/progress">${b ? `До готовой группы «${K.esc(K.grpText(b.группа))}» — ${K.count(b.осталось, K.BL)}` : 'Прогресс по неделям'} ${K.ic('right')}</a></section>`;
  };

  /* «… ждут цену: <продукт>» → список именно этих блюд, если они и правда нашлись */
  const missing = x => { const q = /: ([^:]+)$/.exec(x.текст || '')?.[1], r = K.store.get(x.куда); return q && r?.kind === 'blyudo' && K.store.all('blyudo').filter(b => K.match((b.не_хватает || []).join(' '), q)).length > 1 ? q : null; };
  K.acts['home-find'] = el => toMenu({ q: el.dataset.v });
  K.acts['home-more'] = el => { K.$('.todo').classList.add('open'); el.remove(); };
  const today = () => {
    const d = K.store.get('svodka')?.дела || [], me = K.store.source?.me;
    /* короткие строки о разделах, где что-то ждёт внимания */
    const z = K.store.all('zamech').filter(x => x.статус !== 'ispravleno'), o = q => K.store.all('obsluzh').filter(x => x.состояние === q).length;
    const wait = K.store.all('chelovek').reduce((s, h) => s + (h.ждёт || []).length, 0);
    const mine = z.filter(x => x.мяч && x.мяч === me).length;
    const line = { zamech: mine ? `ждут вас ${mine}` : z.length ? `открыто ${z.length}` : '', obsluzh: o('pora') ? `пора ${o('pora')}` : o('skoro') ? `скоро ${o('skoro')}` : o('net_daty') ? `без даты ${o('net_daty')}` : '', komanda: wait ? `ждут вас ${wait}` : '', rost: K.rost.line() };
    const extra = K.sections.filter(s => K.open(s) && line[s.id]).map(s => [s, line[s.id]]);
    return `<section class="card h-today"><h2>Сегодня</h2>
      ${d.length ? `<ul class="todo">${d.map((x, i) => { const l = K.link(x.куда), q = missing(x); return `<li class="${i > 2 ? 'xtra' : ''}">${q ? `<button type="button" data-act="home-find" data-v="${K.esc(q)}"><span>${K.esc(x.текст)}</span>${K.ic('right')}</button>` : l ? `<a href="${l}"><span>${K.esc(x.текст)}</span>${K.ic('right')}</a>` : `<span class="plain">${K.esc(x.текст)}</span>`}</li>`; }).join('')}</ul>${d.length > 3 ? `<button type="button" class="more-l xmore" data-act="home-more">Ещё ${d.length - 3} ${K.ic('right')}</button>` : ''}` : '<p class="mut">На сегодня дел нет.</p>'}
      ${extra.length ? `<ul class="look">${extra.map(([s, t]) => `<li><a href="#/${s.id}">${K.ic(s.icon)}<span>${s.short || s.title}</span><b>${t}</b></a></li>`).join('')}</ul>` : ''}</section>`;
  };

  K.section({
    id: 'glavnaya', title: 'Главная', icon: 'home', tab: true, group: '', when: () => K.store.has('svodka', 'blyudo') || !(K.store.has('lyudi', 'zamech') || K.extra.has('karta')),
    head: () => { const d = K.now(); return ['Воскресенье', 'Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота'][d.getDay()] + ', ' + K.dayLong(K.iso(d)); },
    render: () => `<div class="home">${K.rost.home()}${rings()}<div class="h-mid">${growth()}${week()}</div>${today()}</div>`, after: () => { K.menuWatch(); K.rost.after(); },
  });
})();
