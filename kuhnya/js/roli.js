/* Выручка по ролям. Каждый рубль — только у одной роли, участие других — словами: тогда сумма сходится с кассой.
   rol: {имя, значок, порядок, должности:[], группы:[], блюда:[], вместе, помогает} — блюдо, названное прямо, важнее группы; нет ни групп, ни блюд — роль «держит кухню».
   prodazhi (кухня × месяц): {кухня, месяц, всего, блюда:[[id, имя, группа, порций, рублей]]}. lyudi_mes_rol: {кухня, месяц, должность, часы, начислено, полный}. */
(() => {
  const ID = 'roli', low = s => String(s ?? '').trim().toLowerCase().replace(/ё/g, 'е'), st = () => K.st.roli ||= { k: null, m: null };
  const pic = r => /^[a-z_]+$/.test(r.значок || '') ? `<img src="img/rol/${r.значок}.webp" alt="" width="48" height="48" loading="lazy">` : K.ic('users');
  const hue = r => ({ muchnik: 'q1', povar: 'q2', pomoshchnik_povara: 'q3', zagotovshchik: 'q4' }[r?.значок] || 'q0');
  const roles = () => [...K.store.all('rol')].sort((a, b) => (a.порядок ?? 99) - (b.порядок ?? 99)), cooks = r => (r.группы || []).length || (r.блюда || []).length;
  const kits = () => ['sady', 'ashhana'].filter(k => K.store.all('prodazhi').some(p => p.кухня === k)), months = k => K.store.all('prodazhi').filter(p => p.кухня === k).map(p => p.месяц).sort();

  const calc = (k, m) => {
    const p = K.store.all('prodazhi').find(x => x.кухня === k && x.месяц === m); if (!p) return null;
    const R = roles().filter(cooks), byDish = {}, byGroup = {}; R.forEach(r => { (r.блюда || []).forEach(b => byDish[b] ??= r.id); (r.группы || []).forEach(g => byGroup[low(g)] ??= r.id); });
    const o = Object.fromEntries([...R.map(r => r.id), 'obshchee'].map(id => [id, { sum: 0, n: 0, l: [] }]));
    (p.блюда || []).forEach(([id, name, g, n, sum]) => { const x = o[byDish[id] || byGroup[low(g)] || 'obshchee']; x.sum += sum || 0; x.n += n || 0; x.l.push({ id, name: K.store.get(id)?.имя || K.cap(name), g, n, sum: sum || 0 }); });
    const H = K.store.all('lyudi_mes_rol').filter(x => x.кухня === k && x.месяц === m);
    R.forEach(r => { const x = o[r.id], h = H.filter(y => (r.должности || []).some(d => low(d) === low(y.должность))); x.h = h.reduce((a, y) => a + (y.часы || 0), 0); x.pay = h.reduce((a, y) => a + (y.начислено || 0), 0); x.full = h.length > 0 && h.every(y => y.полный !== false); x.per = x.full && x.h ? x.sum / x.h : null; });
    return { o, R, total: Object.values(o).reduce((a, x) => a + x.sum, 0), kassa: p.всего, full: H.length > 0 };
  };
  const cur = () => { const s = st(), ks = kits(); if (!ks.includes(s.k)) s.k = ks[0]; const ms = months(s.k); if (!ms.includes(s.m)) s.m = ms.at(-1); const i = ms.indexOf(s.m), y = +s.m.slice(0, 4), n = +s.m.slice(5), pm = n > 1 ? `${y}-${String(n - 1).padStart(2, '0')}` : `${y - 1}-12`; return { s, ks, ms, now: calc(s.k, s.m), was: ms[i - 1] === pm ? calc(s.k, pm) : null, pm }; }; // сравниваем только с соседним месяцем
  const MESD = ['январю', 'февралю', 'марту', 'апрелю', 'маю', 'июню', 'июлю', 'августу', 'сентябрю', 'октябрю', 'ноябрю', 'декабрю'], kMes = m => 'К ' + MESD[+m.slice(5) - 1];
  /* стрелка и число; вниз — не красным: это повод посмотреть, а не оценка человека */
  const diff = (a, b) => { if (!K.has(a) || !b) return '<span class="mut">—</span>'; const v = Math.round((a / b - 1) * 100); return `<span class="rdf ${v > 0 ? 'up' : ''}">${v ? `${v > 0 ? '↑' : '↓'}&nbsp;${Math.abs(v)}&nbsp;%` : 'так же'}</span>`; };
  const per = x => K.has(x.per) ? K.rub(Math.round(x.per)) : '<span class="nd">нет полного табеля</span>', hrs = x => x.h ? K.num(x.h) + '&nbsp;ч' : '—';
  const share = (x, t) => t ? Math.round(x.sum / t * 100) : 0;
  /* проценты в сумме дают ровно 100 */
  const shares = (l, t) => { const e = l.map(x => t ? x.sum / t * 100 : 0), f = e.map(Math.floor); let left = t ? 100 - f.reduce((a, b) => a + b, 0) : 0; e.map((v, i) => [v - f[i], i]).sort((a, b) => b[0] - a[0]).forEach(([, i]) => { if (left-- > 0) f[i]++; }); return f; };

  const together = c => { const g = {}; c.now.R.forEach(r => { if (r.вместе) (g[r.вместе] ||= []).push(r); }); return Object.entries(g).filter(([, l]) => l.length > 1).map(([name, l]) => { const add = q => { if (!q) return null; const x = l.map(r => q.o[r.id]).filter(Boolean), h = x.reduce((a, y) => a + y.h, 0), sum = x.reduce((a, y) => a + y.sum, 0), full = x.every(y => y.full); return { sum, h, full, per: full && h ? sum / h : null }; }; return { name, l, now: add(c.now), was: add(c.was) }; }); };
  const row = (r, c) => { const x = c.now.o[r.id], w = c.was?.o[r.id]; return `<a class="rl-r" data-row="${K.esc(r.id)}" href="#/${ID}/${K.esc(r.id)}"><span class="rl-i">${pic(r)}</span><b class="rl-n"><i class="${hue(r)}"></i>${K.esc(r.имя)}</b><b class="rl-p">${per(x)}</b><span class="rl-d">${diff(x.per, w?.per)}</span><span class="rl-s">${K.rub(x.sum)}${x.h ? `<small> · ${hrs(x)}</small>` : ''}</span><span class="rl-h">${hrs(x)}</span></a>`; };

  K.acts['rl-k'] = el => { st().k = el.dataset.v; if (K.cur.id) K.go(ID); K.route(true); };
  K.acts['rl-m'] = el => { st().m = el.dataset.v; K.route(true); };

  const detail = ({ r, common }) => {
    const c = cur(), x = c.now.o[common ? 'obshchee' : r.id], w = c.was?.o[common ? 'obshchee' : r.id], top = [...x.l].filter(y => y.sum).sort((a, b) => b.sum - a.sum), max = top[0]?.sum || 1, show = top.slice(0, 12), avg = q => q && q.n ? q.sum / q.n : null;
    const bar = (t, sum, n) => `<div class="hb"><span class="hb-t">${K.esc(t)}${K.has(n) ? `<small class="mut"> ${K.num(n)}&nbsp;шт.</small>` : ''}</span><span class="hb-b"><i style="width:${Math.max(1, sum / max * 100)}%"></i></span><span class="hb-v">${K.rub(sum)}</span></div>`;
    const cmp = [['Порций', x.n, w?.n, v => K.num(v)], ['Средняя цена порции', avg(x), avg(w), v => K.rub(Math.round(v))], ...(common ? [] : [['Часов', x.h, w?.h, v => K.num(v)]])];
    return `<div class="card"><div class="rl-top">${common ? '' : `<span class="rl-i">${pic(r)}</span>`}<div><h2 class="d-name">${common ? 'Общее' : K.esc(r.имя)}</h2><p class="mut">${K.cap(K.month(c.s.m))} · ${K.KUH[c.s.k]}</p></div></div>
        <div class="facts">${common ? '' : `<div><small>На час работы</small><b>${per(x)}</b></div>`}<div><small>${common ? 'Выручка' : 'Выручка закреплённых блюд'}</small><b>${K.rub(x.sum)}</b></div>${common ? '' : `<div><small>Часы</small><b>${hrs(x)}</b></div>`}<div><small>Доля в выручке</small><b>${share(x, c.now.total)}&nbsp;%</b></div></div>
        ${common ? '<p class="sm">Это готовят и подают все, поэтому к одной роли не относим.</p>' : ''}${!common && r.помогает ? `<p class="sm"><b>Ещё делает:</b> ${K.esc(r.помогает)}. Эта выручка записана на другую роль, а часы — здесь.</p>` : ''}</div>
      ${w ? `<div class="card"><h3>${kMes(c.pm)}</h3><p class="mut sm">Видно, из-за чего изменилось число: гостей, цен или часов.</p><table class="mini"><tbody>${cmp.map(([t, a, b, f]) => `<tr><td>${t}</td><td class="r mut">${K.has(b) ? f(b) : '—'}</td><td class="r"><b>${K.has(a) ? f(a) : '—'}</b></td><td class="r">${diff(a, b)}</td></tr>`).join('')}</tbody></table></div>` : ''}
      ${show.length ? `<div class="card"><h3>Из чего сложилась выручка</h3><div class="hbars rl-b">${show.map(y => bar(y.name, y.sum, y.n)).join('')}${top.length > 12 ? bar(`Ещё ${K.count(top.length - 12, K.BL)}`, top.slice(12).reduce((a, y) => a + y.sum, 0)) : ''}</div></div>` : ''}`;
  };

  K.section({
    id: ID, title: 'Выручка по ролям', icon: 'bars', kinds: ['prodazhi', 'rol', 'lyudi_mes_rol'], when: () => K.store.has('prodazhi') && K.store.has('rol'), group: 'Люди и порядок', detailTitle: 'Роль', detail,
    find: id => { if (id === 'obshchee') return { common: true }; const r = K.store.get(id); return r?.kind === 'rol' && cooks(r) ? { r } : null; }, reset() { K.st.roli = null; },
    render() {
      const c = cur(), { now, s } = c, l = [...now.R.map(r => ({ t: r.имя, q: hue(r), ...now.o[r.id] })), { t: 'Общее', q: 'q0', ...now.o.obshchee }], pc = shares(l, now.total), keep = roles().filter(r => !cooks(r)), gap = K.has(now.kassa) && now.kassa ? now.total / now.kassa - 1 : 0;
      return `<div class="stack"><div class="ly-bar">${c.ks.length > 1 ? K.seg('rl-k', c.ks.map(k => [k, K.KUH[k]]), s.k) : ''}${K.monthStep('rl-m', c.ms, s.m)}</div>
        <section class="card rl-all"><p class="mut">Общая выручка по блюдам</p><p class="big">${K.rub(now.total)}</p><div class="rl-bar" role="img" aria-label="${K.esc(l.map((x, i) => `${x.t} ${pc[i]} %`).join(', '))}">${l.map((x, i) => x.sum > 0 ? `<i class="${x.q}" style="flex-grow:${x.sum}" data-tip="${K.esc(`${x.t}: ${K.rub(x.sum)}, ${pc[i]} %`)}"></i>` : '').join('')}</div>
          <ul class="rl-leg">${l.map((x, i) => `<li><i class="${x.q}"></i>${K.esc(x.t)} <b>${pc[i]}&nbsp;%</b></li>`).join('')}</ul>${Math.abs(gap) > .005 ? `<p class="mut sm">По блюдам получается на ${K.num(Math.abs(gap) * 100, 1)}&nbsp;% ${gap > 0 ? 'больше' : 'меньше'}, чем в кассе за месяц: ${K.rub(now.kassa)}.</p>` : ''}</section>
        <section class="card rl"><div class="rl-hd"><span class="rl-n">Роль</span><span class="rl-p">₽ на час работы</span><span class="rl-d">${c.was ? kMes(c.pm) : ''}</span><span class="rl-s">Выручка закреплённых блюд</span><span class="rl-h">Часы</span></div>${now.R.map(r => row(r, c)).join('')}
          <a class="rl-r rl-c" data-row="obshchee" href="#/${ID}/obshchee"><span class="rl-i">${K.ic('plate')}</span><b class="rl-n"><i class="q0"></i>Общее</b><span class="rl-p mut">на всех</span><span class="rl-d"></span><span class="rl-s">${K.rub(now.o.obshchee.sum)}</span><span class="rl-h"></span></a></section>
        ${together(c).map(g => `<section class="card rl rl-tg"><div class="rl-r"><span class="rl-i">${pic(g.l[0])}</span><span class="rl-n"><b>${K.esc(g.name)} вместе</b><small>${K.esc(g.l.map(r => r.имя.toLowerCase()).join(' и '))}</small></span><b class="rl-p">${per(g.now)}</b><span class="rl-d">${diff(g.now.per, g.was?.per)}</span><span class="rl-s">${K.rub(g.now.sum)}<small> · ${hrs(g.now)}</small></span><span class="rl-h">${hrs(g.now)}</span></div><p class="mut sm">Часть смены они работают вместе, поэтому смотрите на это число, а не на каждого отдельно.</p></section>`).join('')}
        ${keep.length ? `<section class="card rl-keep"><h3>Держат кухню</h3><ul>${keep.map(r => `<li>${r.значок ? pic(r) : ''}${K.esc(r.имя)}</li>`).join('')}</ul><p class="mut sm">Своих блюд у них нет, поэтому выручку не считаем.</p></section>` : ''}
        ${now.full ? '' : '<p class="mut sm">За этот месяц табеля нет, поэтому числа «на час» не показаны.</p>'}</div>`;
    },
  });
})();
