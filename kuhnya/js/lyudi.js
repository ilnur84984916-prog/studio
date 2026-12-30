/* Люди и часы: кто сколько отработал, начислено, выплачено — и сразу видно день, который надо поправить.
   Записи: lyudi (человек × месяц, дни внутри), vyplata (одна выплата, даже если закрывает шесть дней), zamech с полями «человек» и «дни».
   Итоги приходят готовыми из табеля: сайт их не пересчитывает. */
(() => {
  const ID = 'lyudi', MEST = ['место', 'места', 'мест'], LYUD = ['человека', 'человек', 'человек'], VSEGO = ['человек', 'человека', 'человек'];
  const st = () => K.st.lyudi ||= { m: null, k: null, rol: '', q: '', fix: false, all: false, x: null, y: 0 };
  /* цвет — только там, где нужно внимание; всегда со значком и словом */
  const S = { fix: ['Поправить', 'hot', 'bang'], open: ['Смена не закрыта', 'warm', 'clock'], chk: ['На проверке', 'svr', 'clock'] };
  const tag = k => `<span class="tag st ${S[k][1]}">${K.ic(S[k][2])}${S[k][0]}</span>`;
  const rub = v => K.has(v) ? K.rub(v) : '<span class="nd">—</span>', hrs = v => K.num(v, 1);

  const months = () => [...new Set(K.store.all('lyudi').map(r => r.месяц).filter(Boolean))].sort();
  const kits = () => [...new Set(K.store.all('lyudi').map(r => r.кухня).filter(Boolean))];
  /* стрелки месяца — общие с «Выручкой по ролям» */
  K.monthStep = (act, list, cur) => { const i = list.indexOf(cur), b = (n, ic, t) => `<button type="button" class="ib" data-act="${act}" data-v="${K.esc(list[n] || '')}" aria-label="${t}" ${list[n] ? '' : 'disabled'}>${K.ic(ic)}</button>`; return `<div class="mst">${b(i - 1, 'prev', 'Месяц раньше')}<b>${K.cap(K.month(cur))}</b>${b(i + 1, 'next', 'Месяц позже')}</div>`; };

  /* «4–6, 10–12 декабря» */
  const spanDays = l => { const d = [...new Set(l)].sort(), m = {}; d.forEach(x => (m[x.slice(0, 7)] ||= []).push(+x.slice(8, 10))); return Object.entries(m).map(([k, n]) => { const r = []; n.forEach(x => { const e = r.at(-1); e && e[1] === x - 1 ? e[1] = x : r.push([x, x]); }); return r.map(([a, b]) => a === b ? a : b === a + 1 ? `${a}, ${b}` : `${a}–${b}`).join(', ') + ' ' + K.dayLong(k + '-01').split(' ')[1]; }).join(', '); };

  /* замечание о человеке без дней: месяц — по его выплатам, выплат нет — когда появилось */
  const ownMonth = (z, m) => { const d = (z.выплаты || []).map(v => v.дата).filter(Boolean), l = d.length ? d : [z.с].filter(Boolean); return !l.length || l.some(x => String(x).startsWith(m)); };
  /* всё о человеке за месяц: дни со сменами, замечаниями и выплатами */
  const build = r => {
    const D = {}, at = d => D[d] ||= { d, rows: [], fix: [], chk: [], pays: [], open: false }, inM = d => String(d).startsWith(r.месяц);
    (r.дни || []).forEach(([d, rol, h, sum, prem, s, why]) => { const x = at(d); x.rows.push({ rol, h, sum, prem, s, why }); if (s === 'ne_zakryta') x.open = true; if (s === 'proverit') { x.look = true; if (why) x.why = [x.why, why].filter(Boolean).join('; '); } });
    const zs = K.store.all('zamech').filter(z => z.человек === r.кто && K.fix.live(z)), own = [];
    zs.forEach(z => { const l = (z.дни || []).filter(inM); l.forEach(d => at(d)[K.fix.stage(z) ? 'chk' : 'fix'].push(z)); if (!(z.дни || []).length && ownMonth(z, r.месяц)) own.push(z); });
    const pays = K.store.all('vyplata').filter(v => v.кто === r.кто && (!v.кухня || v.кухня === r.кухня) && ((v.дни || []).some(inM) || (!(v.дни || []).length && inM(v.дата)))).sort((a, b) => a.дата < b.дата ? -1 : 1);
    pays.forEach(v => (v.дни || []).filter(inM).forEach(d => at(d).pays.push(v)));
    const kind = x => x.fix.length || x.look ? 'fix' : x.open ? 'open' : x.chk.length ? 'chk' : '';
    const days = Object.values(D).sort((a, b) => a.d < b.d ? -1 : 1); days.forEach(x => { x.k = kind(x); x.h = x.rows.reduce((a, y) => a + (y.h || 0), 0); });
    const rc = {}; days.forEach(x => x.rows.forEach(y => { if (y.rol) rc[y.rol] = (rc[y.rol] || 0) + 1; })); const roles = Object.keys(rc).sort((a, b) => rc[b] - rc[a]);
    const n = k => days.filter(x => x.k === k).length, ownFix = own.filter(z => !K.fix.stage(z));
    const p = { r, id: r.id, D, days, own, pays, roles, hours: days.reduce((a, x) => a + x.h, 0), nFix: n('fix') + ownFix.length, nOpen: n('open'), nChk: n('chk') + own.length - ownFix.length, z: r.зарплата || {}, pr: r.премия || {} };
    p.wait = p.z.ждёт_сверки > 0 ? p.z.ждёт_сверки : 0; // смены сданы, но день не сверен: ни в «начислено», ни в «остаток» эта сумма ещё не вошла
    p.k = p.nFix ? 'fix' : p.nOpen ? 'open' : p.nChk ? 'chk' : ''; return p;
  };
  const rank = p => ['fix', 'open', 'chk', ''].indexOf(p.k), need = p => p.nFix + p.nOpen;
  const roleText = p => p.roles.length > 2 ? `${p.roles.slice(0, 2).join(', ')} и ещё ${p.roles.length - 2}` : p.roles.join(', ');
  const month = () => { const s = st(), ms = months(); if (!ms.includes(s.m)) s.m = ms.at(-1); const ks = kits(); if (!ks.includes(s.k)) s.k = ks[0] || null; return K.store.all('lyudi').filter(r => r.месяц === s.m && (!s.k || r.кухня === s.k)).map(build); };
  const shown = all => { const s = st(); return all.filter(p => (!s.fix || need(p)) && (!s.rol || p.roles.includes(s.rol)) && (!s.q || K.match(`${p.r.кто} ${p.roles.join(' ')}`, s.q))).sort((a, b) => a.r.кто.localeCompare(b.r.кто, 'ru')); };

  const dayId = (p, d) => `${p.id}~${d}`, href = id => `#/${ID}/${encodeURIComponent(id)}`;
  const raw = x => x.rows.some(y => y.s === 'ne_sverena'), alien = (p, x) => x.rows.some(y => y.rol && y.rol !== p.roles[0]);
  const tip = (p, x) => `${K.day(x.d)}: ${[x.rows.map(y => [y.rol, K.has(y.h) ? hrs(y.h) + ' ч' : 'часов нет', K.has(y.sum) ? K.rub(y.sum) : ''].filter(Boolean).join(', ')).join(' + ') || 'смены нет', alien(p, x) && 'не обычная должность', raw(x) && 'день не сверен', x.k && S[x.k][0].toLowerCase(), x.why].filter(Boolean).join(' · ')}`;
  const lastDay = () => { const m = st().m, [y, n] = m.split('-').map(Number), end = new Date(y, n, 0).getDate(), now = K.iso(K.now()); return now.startsWith(m) ? +now.slice(8, 10) : end; };

  /* ---------- компьютер: человек × день ---------- */
  /* скоба: одна выплата за несколько дней; сумма — под самым длинным куском */
  const braces = p => { const o = {}; p.pays.filter(v => v.дни.length > 1).forEach(v => { const n = v.дни.filter(d => d.startsWith(p.r.месяц)).map(d => +d.slice(8, 10)).sort((a, b) => a - b), runs = []; n.forEach(x => { const e = runs.at(-1); e && e[1] === x - 1 ? e[1] = x : runs.push([x, x]); }); const long = [...runs].sort((a, b) => (b[1] - b[0]) - (a[1] - a[0]))[0]; runs.forEach(([a, b]) => { for (let i = a; i <= b; i++) o[i] ||= { l: i === a, r: i === b, t: runs[0] && i === a && a === long[0] ? { w: b - a + 1, s: v.сумма } : null }; }); }); return o; };
  const table = l => {
    const m = st().m, last = Math.max(lastDay(), ...l.flatMap(p => p.days.map(x => +x.d.slice(8, 10)))), N = Array.from({ length: last }, (_, i) => i + 1), iso = n => `${m}-${String(n).padStart(2, '0')}`, mon = n => n > 1 && K.parse(iso(n)).getDay() === 1 ? ' wk' : '';
    const cell = (p, n, br) => {
      const x = p.D[iso(n)], c = br[n], b = c ? `<i class="br${c.l ? ' l' : ''}${c.r ? ' r' : ''}">${c.t && c.t.w > 1 ? `<u style="width:${c.t.w * 100}%">${c.t.w > 2 ? K.rub(c.t.s) : K.num(c.t.s)}</u>` : ''}</i>` : '';
      if (!x) return `<td class="d${mon(n)}"><span class="no">·</span>${b}</td>`;
      const id = K.esc(dayId(p, x.d)), alt = alien(p, x), h = x.h ? hrs(x.h) : '';
      return `<td class="d has${mon(n)}" data-row="${id}" data-tip="${K.esc(tip(p, x))}">${x.k ? `<a class="mk ${S[x.k][1]}" href="${href(dayId(p, x.d))}" aria-label="${K.esc(tip(p, x))}">${K.ic(S[x.k][2])}${h ? `<span class="h${h.length > 2 ? ' sm' : ''}">${h}</span>` : ''}</a>` : `<span class="h${alt ? ' alt' : ''}${h.length > 2 ? ' sm' : ''}">${h || '·'}</span>`}${b}</td>`;
    };
    const long = v => v <= -1e4 || v >= 1e5 ? ' lng' : ''; // «−32 000 ₽» шире столбца
    const wait = v => v ? `<small class="nsv"${K.vh('ne_svereno')}>+${K.rub(v)}<br>не сверено</small>` : '';
    const row = p => { const br = braces(p), left = p.z.остаток; return `<tr data-row="${K.esc(p.id)}"><th scope="row" class="n"><a href="${href(p.id)}">${K.esc(p.r.кто)}</a><small>${K.esc(roleText(p))}</small></th>${N.map(n => cell(p, n, br)).join('')}<td class="s s1">${hrs(p.hours)}&nbsp;ч</td><td class="s s2">${rub(p.z.начислено)}</td><td class="s s3">${rub(p.z.выплачено)}</td><td class="s s4${long(left)}">${left === 0 && !p.k && !p.wait ? `<span class="okk" title="Сошлось">${K.ic('check')}</span>` : ''}${rub(left)}${wait(p.wait)}</td></tr>`; };
    const sum = f => l.reduce((a, p) => a + (f(p) || 0), 0);
    return `<div class="lt-w" tabindex="0" role="region" aria-label="Смены по дням"><table class="lt" style="--dn:${N.length}"><thead><tr><th class="n">Человек</th>${N.map(n => `<th class="d${mon(n)}">${n}</th>`).join('')}<th class="s s1" data-pa="col">${K.vp('chasy', 'Часы')}</th><th class="s s2" data-pa="col">${K.vp('nachisleno', 'Начислено')}</th><th class="s s3" data-pa="col">${K.vp('vyplacheno', 'Выплачено')}</th><th class="s s4" data-pa="col">${K.vp('ostalos', 'Осталось')}</th></tr></thead><tbody>${l.map(row).join('')}</tbody>
      <tfoot><tr><th class="n">Итого</th><td class="d" colspan="${N.length}"><span>${K.count(l.length, VSEGO)}. Часы — только закрытых смен.</span></td><td class="s s1">${K.num(sum(p => p.hours))}&nbsp;ч</td><td class="s s2">${K.rub(sum(p => p.z.начислено))}</td><td class="s s3">${K.rub(sum(p => p.z.выплачено))}</td><td class="s s4${long(sum(p => p.z.остаток))}">${K.rub(sum(p => p.z.остаток))}${wait(sum(p => p.wait))}</td></tr></tfoot></table></div>`;
  };

  /* ---------- телефон: люди, сверху те, у кого есть что поправить ---------- */
  const strip = p => { const n = lastDay(), m = p.r.месяц; return `<span class="strip" style="--n:${n}" aria-hidden="true">${Array.from({ length: n }, (_, i) => { const x = p.D[`${m}-${String(i + 1).padStart(2, '0')}`]; return `<i class="${x ? x.k ? S[x.k][1] : x.rows.length ? 'on' : '' : ''}"></i>`; }).join('')}</span><span class="strip-n" aria-hidden="true"><small>1</small><small>${n}</small></span>`; };
  const what = x => x.fix.length ? K.fix.title(x.fix[0]) : x.k === 'open' ? 'Смена не закрыта' : x.chk.length ? K.fix.title(x.chk[0]) : 'Проверить часы' + (x.why ? ': ' + x.why : '');
  const line = (p, x) => `<a class="ly-d" href="${href(dayId(p, x.d))}"><i class="mk ${S[x.k][1]}">${K.ic(S[x.k][2])}</i><span><b>${K.dayLong(x.d)}</b><small>${K.esc(what(x))}</small></span>${K.ic('next')}</a>`;
  const zline = z => `<a class="ly-d" href="#/zamech/${K.esc(z.id)}"><i class="mk ${K.fix.stage(z) ? 'svr' : 'hot'}">${K.ic(K.fix.stage(z) ? 'clock' : 'bang')}</i><span><b>За месяц</b><small>${K.esc(K.fix.title(z))}</small></span>${K.ic('next')}</a>`;
  const nums = p => `<span class="ly-n"><span><small>Часы</small><b>${hrs(p.hours)}&nbsp;ч</b></span><span><small>Начислено</small><b>${rub(p.z.начислено)}</b></span><span><small>Выплачено</small><b>${rub(p.z.выплачено)}</b></span>${p.wait ? `<small class="nsv">Ещё не сверено: ${K.rub(p.wait)}</small>` : ''}</span>`;
  const card = p => { const l = p.days.filter(x => x.k); return `<article class="card ly" data-row="${K.esc(p.id)}"><a class="ly-h" href="${href(p.id)}"><span class="ly-t"><b>${K.esc(p.r.кто)}</b><small>${K.esc(roleText(p))}</small></span>${p.k ? tag(p.k) : ''}${nums(p)}${strip(p)}</a>${l.length || p.own.length ? `<div class="ly-ds">${p.own.map(zline).join('')}${l.slice(0, 3).map(x => line(p, x)).join('')}${l.length > 3 ? `<a class="lnk" href="${href(p.id)}">Ещё ${K.count(l.length - 3, ['день', 'дня', 'дней'])}</a>` : ''}</div>` : ''}</article>`; };
  const cards = l => { const s = st(), v = [...l].sort((a, b) => rank(a) - rank(b)), top = v.filter(p => p.k), rest = v.filter(p => !p.k), hide = top.length && rest.length > 2 && !s.all && !s.q && !s.rol; return `<div class="grid">${top.map(card).join('')}${hide ? '' : rest.map(card).join('')}</div>${hide ? `<button type="button" class="btn ghost full" data-act="ly-all">Ещё ${K.count(rest.length, VSEGO)}${K.ic('down')}</button>` : ''}`; };

  /* ---------- условные знаки: одной строкой над списком ---------- */
  const mark = k => `<i class="mk ${S[k][1]}">${K.ic(S[k][2])}</i>`, sign = (pic, key, q) => `<li><span class="lg-i">${pic}</span><span>${K.PODSK[key].знак}${q}</span></li>`;
  const legend = l => {
    const wide = K.isWide(), wait = l.some(p => p.wait), state = sign(mark('fix'), 'popravit', K.vp('popravit')) + sign(mark('open'), 'ne_zakryta', K.vp('ne_zakryta')) + sign(mark('chk'), 'proverka_dnya', K.vp('proverka_dnya')), raw = wait ? sign('<b class="nsv">+₽</b>', 'ne_svereno', K.vp('ne_svereno')) : '';
    return `<details class="lg" ${st().leg ? 'open' : ''}><summary data-act="ly-leg">${K.ic('q')}<span>Что значат значки и цвета</span></summary><ul>${wide
      ? sign('<b class="h">12</b>', 'chasy_dnya', K.vp('chasy_dnya')) + sign('<b class="h alt">12</b>', 'dolzhnost', K.vp('dolzhnost')) + state + sign('<i class="br l r"></i>', 'skoba', K.vp('skoba')) + raw
      : sign('<i class="lg-s"></i>', 'polosa', K.vp('polosa')) + state + raw}</ul>${wide ? '' : `<p class="lg-n"><span>${K.vp('chasy', 'Часы')}</span><span>${K.vp('nachisleno', 'Начислено')}</span><span>${K.vp('vyplacheno', 'Выплачено')}</span></p>`}</details>`;
  };
  K.acts['ly-leg'] = el => { st().leg = !el.parentElement.open; };

  const list = (l = shown(month())) => !l.length ? K.empty('Никого не нашли', 'Измените отбор или поиск.') : K.isWide() ? table(l) : cards(l);
  const after = () => { const w = K.$('.lt-w'), s = st(); if (!w) return; w.scrollTop = s.y || 0; w.scrollLeft = s.x ?? 1e5; w.onscroll = () => { s.y = w.scrollTop; s.x = w.scrollLeft; }; };
  const again = () => { K.paint('#ly-list', list()); after(); };
  K.acts['ly-m'] = el => { const s = st(); s.m = el.dataset.v; s.x = null; s.y = 0; s.fix = false; if (K.cur.id) K.go(ID); K.route(true); };
  K.acts['ly-k'] = el => { const s = st(); s.k = el.dataset.v; s.y = 0; if (K.cur.id) K.go(ID); K.route(true); };
  K.acts['ly-fix'] = () => { const s = st(); s.fix = !s.fix; s.y = 0; K.route(true); K.$('[data-act=ly-fix]')?.focus({ preventScroll: true }); };
  K.acts['ly-all'] = () => { st().all = true; K.route(true); };
  K.inputs['ly-q'] = el => { st().q = el.value; again(); };
  K.inputs['ly-rol'] = el => { st().rol = el.value; el.blur(); again(); };

  /* ---------- карточки ---------- */
  const FROM = { kassa: 'касса', planfakt: 'ПланФакт', ruchnaya: 'записано вручную' }, VID = { premiya: 'премия', vne_tabelya: 'вне табеля' };
  const payRow = v => `<li data-pa><div class="ly-p"><b>${K.rub(v.сумма)}</b><span>${K.dayLong(v.дата)}${FROM[v.откуда] ? ', ' + FROM[v.откуда] : ''}${FROM[v.откуда] ? K.vp('otkuda') : ''}${VID[v.вид] ? ` · ${VID[v.вид]}${v.вид === 'vne_tabelya' ? K.vp('vne_tabelya') : ''}` : ''}</span></div><small>${(v.дни || []).length ? `за ${spanDays(v.дни)}` : 'дни не указаны' + K.vp('dni_ne_ukazany')}</small>${v.операция ? K.fix.copy(v.операция, 'номер операции') : ''}</li>`;
  const person = p => {
    const marks = p.days.filter(x => x.k), left = p.z.остаток, f = (t, v, more, q = '') => `<div data-pa><small>${t}${q}</small><b>${v}</b>${more ? `<small class="nsv">${more}</small>` : ''}</div>`, sv = p.z.сверка;
    return `<div class="card"><h2 class="d-name">${K.esc(p.r.кто)}</h2><p class="mut">${K.esc(p.roles.join(', '))}</p><div class="facts">${f('Часы', hrs(p.hours) + '&nbsp;ч', '', K.vp('chasy'))}${f('Начислено', rub(p.z.начислено), '', K.vp('nachisleno'))}${f('Выплачено', rub(p.z.выплачено), p.z.из_кассы > 0 && `из них из кассы ${K.rub(p.z.из_кассы)}`, K.vp('vyplacheno'))}${p.wait ? f('Осталось', rub(left), 'без несверенных дней', K.vp('ostalos')) : f(left < 0 ? 'Выплачено больше на' : 'Осталось', K.has(left) ? K.rub(Math.abs(left)) : '—', '', K.vp('ostalos'))}${p.wait ? f('Ещё не сверено', K.rub(p.wait), 'войдёт в начислено после сверки дня', K.vp('ne_svereno')) + f('Осталось с учётом несверенного', K.rub((left || 0) + p.wait)) : ''}</div>
        ${sv?.дата ? `<p class="mut sm" data-pa>Сверка ${K.dayLong(sv.дата)}${K.has(sv.сумма) ? `: ${K.rub(sv.сумма)}` : ''}, всё до неё уже учтено.${K.vp('sverka')}</p>` : ''}
        ${p.z.на_начало ? `<p class="mut sm">На начало месяца оставалось ${K.rub(p.z.на_начало)}.</p>` : ''}${p.pr.начислено || p.pr.выплачено || p.pr.остаток ? `<p class="sm" data-pa>Премия отдельно: начислено ${rub(p.pr.начислено)}, выплачено ${rub(p.pr.выплачено)}, осталось ${rub(p.pr.остаток)}.${K.vp('premiya')}</p>` : ''}</div>
      ${marks.length || p.own.length ? `<div class="card"><h3>Обратить внимание</h3><div class="ly-ds">${p.own.map(zline).join('')}${marks.map(x => line(p, x)).join('')}</div></div>` : ''}
      ${p.pays.length ? `<div class="card"><h3>Выплаты</h3><ul class="ly-pays">${p.pays.map(payRow).join('')}</ul></div>` : ''}
      <div class="card"><h3>Смены <small class="mut">${p.days.filter(x => x.rows.length).length}</small></h3><table class="mini ly-s"><tbody>${p.days.filter(x => x.rows.length).map(x => x.rows.map(y => `<tr data-row="${K.esc(dayId(p, x.d))}"><td><a href="${href(dayId(p, x.d))}">${K.day(x.d)}</a>${y.s === 'ne_sverena' ? '<small class="nsv">не сверен</small>' : ''}</td><td>${K.esc(y.rol || '')}</td><td class="r">${K.has(y.h) ? hrs(y.h) + '&nbsp;ч' : '—'}</td><td class="r">${rub(y.sum)}</td></tr>`).join('')).join('')}</tbody></table></div>`;
  };
  const day = (p, x) => {
    const zs = [...x.fix, ...x.chk], who = `<p class="mut"><a class="lnk" href="${href(p.id)}">${K.esc(p.r.кто)}</a>${x.rows.length ? ' · ' + K.esc([...new Set(x.rows.map(y => y.rol).filter(Boolean))].join(', ')) : ''}</p>`;
    const shift = `<div class="card"><h3>${x.rows.length > 1 ? 'Смены' : 'Смена'} ${K.dayLong(x.d)}</h3>${x.rows.length ? x.rows.map(y => `<div class="facts three"><div data-pa><small>Должность${y.rol && y.rol !== p.roles[0] ? K.vp('dolzhnost') : ''}</small><b>${K.esc(y.rol || '—')}</b></div><div><small>Часы</small><b>${K.has(y.h) ? hrs(y.h) + '&nbsp;ч' : '—'}</b></div><div><small>Начислено</small><b>${rub(y.sum)}</b></div></div>${y.why && zs.length ? `<p class="fx-q" data-pa>Проверить часы: ${K.txt(y.why)}${K.vp('proverit_chasy')}</p>` : ''}${y.prem ? `<p class="sm">Премия за день: ${K.rub(y.prem)}</p>` : ''}`).join('') : '<p class="mut">В табеле этого дня нет.</p>'}${x.open ? '<p class="sm">Когда смену закроют в табеле, часы и сумма появятся сами.</p>' : ''}${raw(x) ? '<p class="mut sm">День ещё не сверен: в «Начислено» за месяц эта сумма войдёт после сверки.</p>' : ''}</div>`;
    const pays = x.pays.length ? `<div class="card"><h3>${x.pays.length > 1 ? 'Выплаты за этот день' : x.pays[0].дни.length > 1 ? 'Выплата сразу за несколько дней' : 'Выплата'}</h3><ul class="ly-pays">${x.pays.map(payRow).join('')}</ul></div>` : x.rows.some(y => y.sum) && !zs.length ? '<div class="card"><h3>Выплата</h3><p class="mut">Выплаты с указанием этого дня нет.</p></div>' : '';
    return zs.length ? zs.map((z, i) => K.fix.card(z, i ? '' : who)).join('') + shift + pays : `<div class="card" data-pa>${x.k ? tag(x.k) : ''}${x.k === 'open' ? K.vp('ne_zakryta') : x.k === 'fix' ? K.vp('proverit_chasy') : ''}<h2 class="d-name">${x.k === 'open' ? 'Закрыть смену ' : x.k === 'fix' ? 'Проверить часы ' : ''}${K.dayLong(x.d)}</h2>${who}${x.why ? `<p class="fx-q">${K.txt(K.cap(x.why))}</p>` : ''}</div>${shift}${pays}`;
  };
  const find = id => { const [r, d] = String(id).split('~'), rec = K.store.get(r); if (rec?.kind !== 'lyudi') return null; const p = build(rec); return d ? p.D[d] ? { p, x: p.D[d] } : null : { p }; };

  K.section({
    id: ID, title: 'Люди и часы', icon: 'clock', kinds: ['lyudi', 'vyplata'], when: () => K.store.has('lyudi'), group: 'Люди и порядок', detailTitle: 'Люди и часы', get tab() { return !K.store.has('blyudo'); }, // кому меню блюд не открыто, у того этот раздел — внизу под пальцем
    badge: () => { const l = K.store.all('lyudi'), m = months().at(-1); return l.filter(r => r.месяц === m).map(build).reduce((a, p) => a + p.nFix, 0); },
    reset() { K.st.lyudi = null; }, enter(id) { const r = id && K.store.get(id.split('~')[0]), s = st(); if (r?.месяц && (r.месяц !== s.m || (r.кухня || null) !== s.k)) { s.m = r.месяц; s.k = r.кухня || null; return true; } },
    render() {
      const all = month(), s = st(), ks = kits(), n = all.reduce((a, p) => a + need(p), 0), who = all.filter(need).length, roles = [...new Set(all.flatMap(p => p.roles))].sort((a, b) => a.localeCompare(b, 'ru')); if (s.rol && !roles.includes(s.rol)) s.rol = ''; if (!n) s.fix = false;
      return `<div class="stack"><div class="ly-bar">${ks.length > 1 ? K.seg('ly-k', ks.map(k => [k, K.KUH[k] || k]), s.k) : ''}${K.monthStep('ly-m', months(), s.m)}${n ? `<button type="button" class="ly-fix" data-act="ly-fix" aria-pressed="${s.fix}">${K.ic('bang')}<span>Поправить ${K.count(n, MEST)} у ${K.count(who, LYUD)}</span>${K.ic(s.fix ? 'x' : 'next')}</button>` : `<span class="ly-ok">${K.ic('check')}Поправлять нечего</span>`}<div class="ly-f">${K.select('ly-rol', [['', 'Все должности'], ...roles.map(r => [r, K.cap(r)])], s.rol, '')}${K.searchBox('ly-q', s.q, 'Найти человека')}</div></div>${legend(all)}<div id="ly-list">${list(shown(all))}</div></div>`;
    },
    after, find, detail: ({ p, x }) => x ? day(p, x) : person(p),
    afterDetail({ p, x }) { const c = x && K.$(`.lt td[data-row="${CSS.escape(dayId(p, x.d))}"]`), w = K.$('.lt-w'); if (c && w && w.scrollWidth > w.clientWidth) w.scrollLeft = c.offsetLeft - w.clientWidth / 2; },
  });
})();
