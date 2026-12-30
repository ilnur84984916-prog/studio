/* Закупки по месяцам: сколько брали и на какую сумму.
   Готовые итоги — produkt.закупки: [[месяц, количество, сумма, 1?], …]: 1 — количество примерное, вместо количества бывает null
   (сумма известна, количество — нет). Итог накладных за месяц — svodka.закупки_итого. Нет готовых итогов — складываем накладные. */
(() => {
  const CAP = 12; // накладных у продукта приходит не больше двенадцати последних: если их столько, ранние месяцы неполные
  const PR = ['продукт', 'продукта', 'продуктов'], st = () => K.st.zak ||= { q: '', group: null, back: 0 };
  const inv = p => (p.накладные || []).filter(x => x[0] && K.has(x[1]) && K.has(x[2]));

  /* какие месяцы вообще есть и с какого по какое число известны накладные */
  let src, info;
  const all = () => {
    if (src !== K.store.idx) {
      src = K.store.idx; const m = new Set(), d = [];
      K.store.all('produkt').forEach(p => { (p.закупки || []).forEach(x => m.add(x[0])); inv(p).forEach(x => { m.add(x[0].slice(0, 7)); d.push(x[0]); }); });
      d.sort(); info = { m: [...m].sort(), from: K.store.get('svodka')?.закупки_с || d[0], to: d.at(-1) };
    }
    return info;
  };
  /* { '2026-11': {q, s, ap} } — куплено, ap — количество примерное; {cut} — видны не все накладные; нет месяца — не покупали */
  K.buys = p => {
    const r = {}; if (Array.isArray(p.закупки)) { p.закупки.forEach(([m, q, s, ap]) => { r[m] = { q: K.has(q) ? q : null, s: s || 0, ap: ap === 1 && K.has(q) }; }); return r; }
    const l = inv(p); l.forEach(([d, y, q]) => { const x = r[d.slice(0, 7)] ||= { q: 0, s: 0 }; x.q += q; x.s += q * y; });
    if ((p.накладные || []).length >= CAP) { const first = l.map(x => x[0]).sort()[0]?.slice(0, 7); all().m.filter(m => m <= first).forEach(m => { r[m] = { cut: true }; }); }
    return r;
  };
  const group = list => {
    const r = {}, b = list.map(K.buys), one = new Set(list.map(p => p.ед)).size === 1;
    all().m.forEach(m => { const c = b.map(x => x[m]).filter(Boolean); if (c.length) { const k = c.filter(x => K.has(x.q)); r[m] = c.some(x => x.cut) ? { cut: true } : { q: one && k.length ? k.reduce((a, x) => a + x.q, 0) : null, s: c.reduce((a, x) => a + x.s, 0), ap: k.length < c.length || k.some(x => x.ap) }; } });
    return r;
  };
  /* «Всего» — по итогу накладных, если он пришёл: в нём есть и накладные без списка продуктов */
  const totals = (sum, ms) => {
    const t = Object.fromEntries(K.store.get('svodka')?.закупки_итого || []), r = { ...sum }, gap = [];
    ms.forEach(m => { if (!K.has(t[m])) return; const d = sum[m]?.cut ? 0 : t[m] - (sum[m]?.s || 0); r[m] = { q: null, s: t[m] }; if (d >= 100) gap.push(`за ${K.month(m)} — ${K.rub(d)}`); });
    return { r, gap };
  };
  const known = r => Object.values(r).reduce((a, x) => a + (x.s || 0), 0);
  const qty = (c, u) => K.has(c.q) ? `${c.ap ? '≈\u00a0' : ''}${K.num(c.q, c.q < 10 ? 1 : 0)}\u00a0${K.esc(u || '')}` : '';
  const AP = '«≈» — количество примерное.';
  const edge = m => { const a = all(), n = s => `${K.parse(s).getDate()}-го`; return m === a.m[0] && a.from?.slice(0, 7) === m && K.parse(a.from).getDate() > 1 ? 'с ' + n(a.from) : m === a.to?.slice(0, 7) && m === K.iso(K.now()).slice(0, 7) ? 'по ' + K.parse(a.to).getDate() + '-е' : ''; };

  /* в карточке продукта */
  K.buysCard = p => {
    const r = K.buys(p), m = all().m.filter(x => r[x]).reverse(), c = Object.values(r); if (!m.length) return '';
    const note = ['По накладным, на обе кухни вместе.', c.some(x => x.ap) ? AP : '', c.some(x => x.q === null) ? 'Где количества нет, известна только сумма.' : ''].filter(Boolean).join(' ');
    return `<div class="card"><h3>Сколько брали по месяцам</h3><table class="mini"><thead><tr><th>Месяц</th><th class="r">Взяли</th><th class="r">В среднем</th><th class="r">Сумма</th></tr></thead><tbody>${m.map(x => { const c = r[x], e = edge(x); return `<tr><td>${K.cap(K.month(x))}${e ? `<small class="mut"> · ${e}</small>` : ''}</td>${c.cut ? '<td class="r mut" colspan="3">видны не все накладные</td>' : `<td class="r">${qty(c, p.ед) || K.ND}</td><td class="r">${c.q ? (c.ap ? '≈\u00a0' : '') + K.rub(c.s / c.q, 1) : '—'}</td><td class="r"><b>${K.rub(c.s)}</b></td>`}</tr>`; }).join('')}</tbody></table><p class="mut sm">${note}</p></div>`;
  };

  const view = () => { const m = all().m, n = K.isWide() ? 6 : 4, s = st(); s.back = Math.max(0, Math.min(s.back, m.length - n)); return { m: m.slice(Math.max(0, m.length - n - s.back), m.length - s.back), older: m.length - n - s.back > 0, newer: s.back > 0 }; };
  const cells = (r, ms, u, price) => {
    const max = Math.max(1, ...ms.map(m => r[m]?.s || 0));
    return ms.map(m => { const c = r[m]; return !c ? '<span class="zc mut">—</span>' : c.cut ? '<span class="zc mut"><small>не всё</small></span>' : `<span class="zc" data-tip="${K.esc(K.cap(K.month(m)))}: ${K.rub(c.s)}${K.has(c.q) ? ', ' + qty(c, u) : price ? ', количество неизвестно' : ''}"><b>${K.isWide() || c.s < 1e4 ? K.rub(c.s) : c.s < 999500 ? K.num(c.s / 1e3) + '\u00a0тыс.' : K.num(c.s / 1e6, 2) + '\u00a0млн'}</b>${K.has(c.q) ? `<small>${qty(c, u)}${price && c.q && K.isWide() ? ` · по ${K.rub(c.s / c.q)}` : ''}</small>` : price && K.isWide() ? '<small>количества нет</small>' : ''}<i style="width:${(c.s / max * 100).toFixed(1)}%"></i></span>`; }).join('');
  };
  const item = (p, ms) => `<a class="zr" data-row="${K.esc(p.id)}" href="#/zakupki/${K.esc(p.id)}"><span class="zn zp">${K.pic(p)}<span>${K.esc(p.имя)}</span></span>${cells(K.buys(p), ms, p.ед, true)}</a>`;
  const items = (l, ms, n = 12) => { const s = l.map(p => [p, known(K.buys(p))]).sort((a, b) => b[1] - a[1]).map(x => x[0]); return s.slice(0, n).map(p => item(p, ms)).join('') + (s.length > n ? `<details data-k="zk"><summary>Ещё ${K.count(s.length - n, PR)}</summary>${s.slice(n).map(p => item(p, ms)).join('')}</details>` : ''); };

  const list = () => {
    const s = st(), { m: ms, older, newer } = view(), bought = K.store.all('produkt').filter(p => ms.some(m => K.buys(p)[m])), g = {};
    const head = `<div class="zr zh"><span class="zn"></span>${ms.map(m => `<span class="zc">${K.isWide() ? K.cap(K.month(m)) : K.month3(m)}${edge(m) ? `<small>${edge(m)}</small>` : ''}</span>`).join('')}</div>`;
    const move = older || newer ? `<div class="chips">${older ? '<button type="button" data-act="zk-move" data-v="1">← раньше</button>' : ''}${newer ? '<button type="button" data-act="zk-move" data-v="-1">позже →</button>' : ''}</div>` : '';
    let body, gap = [];
    if (s.q.trim()) {
      const l = bought.filter(p => K.match(`${p.имя} ${p.группа}`, s.q)); K.found = l.length;
      if (!l.length) return K.empty('Ничего не нашлось', 'Попробуйте другое слово.');
      body = items(l, ms, 40);
    } else {
      bought.forEach(p => (g[p.группа || 'Прочее'] ||= []).push(p));
      const e = Object.entries(g).map(([t, l]) => ({ t, l, r: group(l) })).sort((a, b) => b.l.reduce((n, p) => n + known(K.buys(p)), 0) - a.l.reduce((n, p) => n + known(K.buys(p)), 0)), tot = totals(group(bought), ms), sum = tot.r; gap = tot.gap;
      body = e.map(({ t, l, r }) => { const on = s.group === t; return `<button type="button" class="zr zg ${on ? 'on' : ''}" data-act="zk-group" data-v="${K.esc(t)}" data-n="${K.esc(t)}" aria-expanded="${on}"><span class="zn">${K.esc(t)}<small>${K.count(l.length, PR)}</small></span>${cells(r, ms, l[0].ед)}</button>${on ? `<div class="zin">${items(l, ms)}</div>` : ''}`; }).join('')
        + (ms.some(m => sum[m] && !sum[m].cut) ? `<div class="zr zt"><span class="zn">Всего</span>${cells(sum, ms)}</div>` : '');
    }
    const any = f => bought.some(p => ms.some(m => K.buys(p)[m]?.[f])), cut = any('cut');
    return `<section class="card zk" style="--m:${ms.length}">${move}${head}${body}${cut ? `<p class="mut sm">«Не всё» — по части продуктов сюда пришли только последние ${CAP} накладных. Сумма за месяц вышла бы меньше настоящей, поэтому её здесь нет.</p>` : ''}${any('ap') || gap.length ? `<p class="mut sm">${[any('ap') ? AP : '', gap.length ? `В строку «Всего» вошли и накладные без списка продуктов: ${gap.join(', ')}.` : ''].filter(Boolean).join(' ')}</p>` : ''}</section>`;
  };
  K.inputs['zk-q'] = el => { st().q = el.value; K.paint('#zk-list', list()); };
  K.acts['zk-group'] = el => { const s = st(); s.group = s.group === el.dataset.v ? null : el.dataset.v; K.stay(el); };
  K.acts['zk-move'] = el => { st().back += +el.dataset.v; K.paint('#zk-list', list()); };

  K.section({
    id: 'zakupki', title: 'Закупки', icon: 'cart', kinds: ['produkt'], when: () => all().m.length > 0, group: 'Кухня', head: () => 'Закупки по месяцам', detailTitle: 'Продукт',
    detail: p => K.sections.find(s => s.id === 'produkty').detail(p), reset() { const s = st(); s.q = ''; s.group = null; s.back = 0; },
    render: () => `<div class="stack"><div class="bar">${K.searchBox('zk-q', st().q, 'Найти продукт')}<span class="mut">По накладным, на обе кухни вместе. Нажмите группу — раскроются продукты.</span></div><div id="zk-list">${list()}</div></div>`,
  });
})();
