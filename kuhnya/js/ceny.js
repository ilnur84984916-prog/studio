/* «Меню для гостей»: что сейчас в кафе — лист и ролики экранов прямо на странице, прежние меню (vypusk), цены (prays) и их подъёмы (volna: проба → утверждено или отменено). Кнопка «Утверждаю» и ход подъёма — podyom.js.
   Цены меняет студия по слову или файлу; сайт показывает, что стоит в меню, что поменяли, когда и что осталось поднять в кассе. */
(() => {
  const ID = 'ceny', st = () => K.st.ceny ||= { q: '', open: null };
  const price = () => K.store.all('prays')[0], waves = () => [...K.store.all('volna')].sort((a, b) => b.номер - a.номер);
  const rows = () => { const n = fresh('стало'); return (price()?.разделы || []).flatMap(р => р.строки.map(x => ({ ...x, цена: n[x.ид] ?? x.цена, сайт: P.site(x, n[x.ид] ?? x.цена) ?? x.сайт, раздел: р.имя }))); };
  const ok = u => /^https:\/\//.test(u || ''), full = x => [x.раздел === 'Пицца' ? `Пицца ${x.имя}` : x.имя, x.вес].filter(Boolean).join(' ');
  const P = K.podyom, agreed = () => waves().filter(P.force); // только то, что уже действует: утверждено и прошло кассу
  /* касса прошла, а запись меню ещё прежняя — цены берём из подъёма */
  const fresh = f => Object.fromEntries(agreed().filter(w => w.номер > (price()?.выпуск ?? Infinity)).reverse().flatMap(w => (w.строки || []).map(x => [x.ид, x[f]])));

  /* как менялась цена: месяцы из кассы, потом подъёмы отсюда */
  const steps = id => {
    const l = (price()?.ход?.[id] || []).map(([m, p]) => ({ t: K.month(m), when: m, p }));
    agreed().reverse().forEach(w => (w.строки || []).filter(x => x.ид === id).forEach(x => { if (!l.length) l.push({ t: 'раньше', when: '', p: x.было }); l.push({ t: K.day(P.since(w)), when: P.since(w), p: x.стало, w }); })); return l;
  };
  K.priceSteps = steps;
  const line = l => l.map((s, i) => `<span class="nw">${i ? K.ic('right') : ''}<b>${K.num(s.p)}</b> <small>${s.t}</small></span>`).join(' ');
  K.priceLog = id => { const l = steps(id); return l.length > 1 ? `<div class="card"><h3>Как менялась цена</h3><p class="cn-st">${line(l)}</p></div>` : ''; };

  /* в кассе новая цена видна только по следующей выгрузке продаж */
  const till = id => K.store.get(id)?.цена ?? null;
  const late = () => { const now = Object.fromEntries(rows().map(x => [x.ид, x])), seen = new Set(); return agreed().filter(w => !P.done(w)).flatMap(w => w.строки || []).filter(x => !seen.has(x.ид) && seen.add(x.ид) && now[x.ид] && K.has(till(x.ид)) && till(x.ид) !== now[x.ид].цена).map(x => ({ ...x, касса: till(x.ид), цена: now[x.ид].цена })); };

  const effect = x => {
    const b = K.store.get(x.ид), m = b && K.dish.money(b.id)[0], d = x.стало - x.было, o = [];
    if (m?.продано) o.push(`за ${K.perName(m.с, m.по)} было бы на ${K.rub(Math.abs(d) * m.продано)} ${d > 0 ? 'больше' : 'меньше'} при тех же продажах`); return o.join(' · ');
  };
  const change = (x, more) => `<li><span><b>${K.esc(x.имя)}</b>${more && effect(x) ? `<small>${effect(x)}</small>` : ''}</span><b class="nw">${K.num(x.было)} → ${K.rub(x.стало)}</b></li>`;
  const changes = (l, more) => `<ul class="cn-l">${l.map(x => change(x, more)).join('')}</ul>`;

  /* ---------- что сейчас в кафе и что было раньше ---------- */
  const TV = f => { const t = (f.имя.match(/ТВ-\d/) || ['Экран'])[0]; return [t, K.cap((f.имя.split(' — ').at(-1) || '').replace(/\.mp4$/, ''))]; };
  const show = l => { const by = t => (l || []).filter(f => f.что === t).sort((a, b) => a.имя < b.имя ? -1 : 1); return `<div class="vt-g">${by('pdf').map(f => K.tile(f, 'Лист меню', 'A3, нажмите — станет крупнее', 'Открыть PDF', 'vt-l')).join('')}${by('tv').map(f => K.tile(f, ...TV(f), 'Скачать')).join('')}</div>`; };
  const ends = l => { const o = [...l].sort((a, b) => a.с < b.с ? 1 : -1); o.forEach((v, i) => { v.по ||= o[i - 1]?.с; }); return o; };
  const issue = w => ({ с: P.since(w), имя: `Подъём № ${w.номер}`, файлы: w.файлы, w }), kept = () => K.store.all('vypusk');
  const now = () => { const w = agreed()[0]; if (!w || !(w.файлы || []).some(f => f.показ)) return ''; const side = kept().filter(v => ['ланч', 'фото'].includes(v.вид)).sort((a, b) => a.вид < b.вид ? 1 : -1);
    return `<section class="card"><h2>Сейчас в кафе</h2><p class="mut sm">Цены действуют с ${K.dayLong(P.since(w))}. ${P.own() ? 'Печатать и ставить на экраны — эти файлы.' : 'Для печати берите этот лист.'}</p>${show(w.файлы)}${side.length ? `<div class="vt-g vt-s">${side.map(v => K.tile(v.файлы[0], v.имя, v.о, v.вид === 'фото' ? 'Открыть фото' : 'Открыть PDF')).join('')}</div>` : ''}</section>`; };
  const span = v => { const d = s => K.day(s).replace(/\s\d{4}$/, ''), y = s => (s || '').slice(0, 4); return `${d(v.с)}${y(v.с) !== y(v.по) ? ' ' + y(v.с) : ''} — ${v.по ? `${d(v.по)} ${y(v.по)}` : 'сейчас'}`; };
  const before = () => { const old = ends([...agreed().map(issue), ...kept().filter(v => !v.вид)]).slice(1), extra = kept().filter(v => v.вид === 'вариант'), l = [...old, ...extra];
    return l.length ? `<section><h2 class="sub-h">Прежние меню <small>${l.length}</small></h2>${l.map(v => `<details class="card even" data-k="vp-${K.esc(v.id || v.имя)}"><summary><b>${K.esc(v.имя)}</b> <small class="mut">${v.вид ? 'не печатался' : span(v)}</small></summary>${v.о ? `<p class="mut sm">${K.esc(v.о)}.</p>` : ''}${show(v.файлы)}</details>`).join('')}</section>` : ''; };

  /* ---------- файлы ---------- */
  const NAME = f => f.что === 'pdf' ? ['print', 'Меню для печати', 'A3, ваш макет'] : f.что === 'tv' ? ['film', (f.имя.match(/ТВ-\d/) || ['Экран'])[0], K.cap((f.имя.split(' — ').at(-1) || '').replace(/\.mp4$/, ''))] : f.что === 'vedomost' ? ['list', 'Ведомость', 'было, стало, где изменится'] : ['file', 'Ваш файл', f.имя];
  const ORD = ['pdf', 'tv', 'vedomost', 'prilozheno'], files = w => { if (!P.own()) { const b = (w.файлы || []).map(f => K.fileBtn(f, 'Лист для печати, A3', 'btn ghost full', K.ic('print'))).join(''); return b && `<div class="cn-f">${b}</div>`; } const l = (w.файлы || []).filter(f => ok(f.ссылка)).sort((a, b) => ORD.indexOf(a.что) - ORD.indexOf(b.что) || (a.имя < b.имя ? -1 : 1)); return l.length ? `<div class="cn-f">${l.map(f => { const [i, t, s] = NAME(f); return `<a href="${K.esc(f.ссылка)}" target="_blank" rel="noopener">${K.ic(i)}<span><b>${K.esc(t)}</b><small>${K.esc(s)}</small></span></a>`; }).join('')}</div>` : ''; };

  /* лист и экраны подъёма: крупно — то, что меняется, остальное рядом помельче */
  const preview = w => {
    const l = (w.файлы || []).filter(f => f.показ), where = new Set((w.строки || []).flatMap(x => x.где || [])), bare = f => ({ показ: f.показ });
    const tv = l.filter(f => f.что === 'tv').map(f => { const [t, s] = TV(f); return { f, n: t.replace('ТВ-', 'Экран '), s, on: where.has(t) }; }).sort((a, b) => b.on - a.on || (a.n < b.n ? -1 : 1));
    const one = (f, n, s, on, cls) => K.tile(bare(f), n, s, '', cls + (on ? ' pd-on' : '')).replace('</figcaption>', on ? '<em class="tag warm">меняется</em></figcaption>' : '</figcaption>');
    return `<div class="vt-g pd-v">${l.filter(f => f.что === 'pdf').map(f => one(f, 'Лист A3', 'нажмите — станет крупнее', where.has('печать A3'), 'vt-l')).join('')}${tv.map(x => one(x.f, x.n, x.s, x.on, '')).join('')}</div>`;
  };
  const rise = w => { const l = (w.строки || []).map(x => [x, effect(x)]).filter(x => x[1]), f = files(w); return P.card(w, { show: preview(w),
    note: `${l.map(([x, t]) => `<p class="mut sm">${(w.строки || []).length > 1 ? `${K.esc(x.имя)}: ` : ''}${(w.строки || []).length > 1 ? t : K.cap(t)}.</p>`).join('')}${(w.замечания || []).length ? `<ul class="dotl">${w.замечания.map(t => `<li>${K.esc(t)}</li>`).join('')}</ul>` : ''}`,
    more: f ? `<details data-k="pd-f${w.номер}"><summary><b>Файлы</b></summary>${f}</details>` : '' }); };
  const ready = () => { const w = agreed()[0]; return w && files(w) && !now() ? `<section class="card"><h2>Готовые файлы</h2><p class="mut sm">Цены на ${K.dayLong(price().на)}. Печатать и ставить на экраны — эти.</p>${files({ файлы: w.файлы.filter(f => ['pdf', 'tv'].includes(f.что)) })}</section>` : ''; };
  const cash = () => { const l = P.own() ? late() : []; return l.length ? `<section class="card soft"><h3>Поднять в кассе · ${K.num(l.length)}</h3><ul class="cn-l">${l.map(x => `<li><span>${K.esc(x.имя)}</span><b class="nw">${K.num(x.касса)} → ${K.rub(x.цена)}</b></li>`).join('')}</ul><p class="sm">В последней выгрузке продаж цена ещё старая. Поднимут в кассе — строка пропадёт со следующей выгрузкой.</p></section>` : ''; };

  /* ---------- меню ---------- */
  const off = x => x.не_печатать && x.раздел !== 'Бизнес-ланч'; // есть в кассе и на сайте кафе, а на листе и экранах нет
  const row = x => { const l = steps(x.ид), p = l.length > 1 ? l.at(-2) : null; return `<a class="row" data-row="${K.esc(x.ид)}" href="#/${ID}/${encodeURIComponent(x.ид)}"><span><b>${K.esc(x.имя)}</b>${x.вес || p || x.сайт || off(x) ? `<small>${[x.вес && K.esc(x.вес), p && `было ${K.num(p.p)}`, x.сайт && `на сайте${x.порция ? ` ${x.порция} шт. —` : ''} ${K.num(x.сайт)}`, off(x) && 'нет на листе'].filter(Boolean).join(' · ')}</small>` : ''}</span><span class="r"><b>${K.rub(x.цена)}</b></span></a>`; };
  /* строки не для общего листа: ланч — у него свой, остальные — только в кассе и на сайте кафе */
  const apart = (t, l) => !l.some(x => x.не_печатать) ? '' : `<p class="mut sm">${t === 'Бизнес-ланч' ? 'На общий лист и на экраны не попадает: у ланча свой лист, он выше, в «Сейчас в кафе».' : '«Нет на листе» — блюдо есть в кассе и на сайте кафе, а на листе и экранах его нет.'}</p>`;
  const list = () => {
    const q = st().q, all = rows(), g = (price().разделы || []).map(р => [р.имя, all.filter(x => x.раздел === р.имя).filter(x => !q || K.match(`${full(x)} ${р.имя}`, q))]).filter(([, l]) => l.length);
    return g.length ? g.map(([t, l]) => `<details class="card even" data-k="cn-${K.esc(t)}" ${q || t === 'Бизнес-ланч' ? 'open' : ''}><summary><b>${K.esc(t)}</b> <small class="mut">${K.count(l.length, ['цена', 'цены', 'цен'])}</small></summary><div class="rows in cols">${l.map(row).join('')}</div>${apart(t, l)}</details>`).join('') : K.empty('Ничего не нашлось', 'Попробуйте другое слово.');
  };
  const story = () => { const l = waves().filter(w => (w.строки || []).length || w.статус === 'утверждено'); return l.length ? `<h2 class="sub-h">История цен <small>${l.length}</small></h2>${l.map(w => { const n = (w.строки || []).length; return `<details class="card even" data-k="cw-${w.номер}"><summary><b>№ ${w.номер} · ${K.day(P.force(w) ? P.since(w) : w.с)}</b> <small class="mut">${n ? K.count(n, K.BL) : 'меню до подъёмов'}</small> ${P.tag(w)}</summary>${w.слова && n && P.own() ? `<p class="cn-q">«${K.esc(w.слова)}»</p>` : ''}${changes(w.строки || [])}${P.log(w)}${files(w)}</details>`; }).join('')}` : ''; };

  K.inputs['cn-q'] = el => { st().q = el.value; K.paint('#cn-list', list()); };

  const detail = x => {
    const b = K.store.get(x.ид), l = steps(x.ид), w = waves().find(v => P.phase(v) && !P.done(v) && (v.строки || []).some(r => r.ид === x.ид)), t = w && w.строки.find(r => r.ид === x.ид);
    return `<div class="card"><h2 class="d-name">${K.esc(full(x))}</h2><p class="mut">${K.esc(x.раздел)}</p><div class="facts"><div><small>${x.сайт ? 'В зале' : 'В меню'}</small><b>${K.rub(x.цена)}</b></div>${x.сайт ? `<div><small>${K.cap(P.siteName(x))}</small><b>${K.rub(x.сайт)}</b></div>` : ''}${P.own() ? `<div><small>В кассе${b?.цена_за ? `, ${K.perName(...b.цена_за)}` : ''}</small><b>${K.rub(till(x.ид))}</b></div>` : ''}</div>${x.сайт && x.сайт !== x.цена && !x.сайт_с ? '<p class="mut sm">Цены сайта в кассе ещё нет.</p>' : ''}${x.описание ? `<p>${K.esc(K.cap(x.описание))}</p>` : ''}${b ? `<a class="btn ghost full" href="#/menu/${K.esc(b.id)}">Себестоимость и состав</a>` : ''}</div>
      ${t ? `<div class="card soft"><h3>${P.phase(w) === 'идёт' ? 'Идёт подъём' : 'Проба'} № ${w.номер}: ${K.num(t.было)} → ${K.rub(t.стало)}</h3>${effect(t) ? `<p>${K.cap(effect(t))}.</p>` : ''}</div>` : ''}
      <div class="card"><h3>Как менялась цена</h3>${l.length ? `<ol class="cn-h">${[...l].reverse().map((s, i, a) => `<li><span>${K.cap(s.t)}${s.w ? `<small>подъём № ${s.w.номер}</small>` : ''}</span><b class="nw">${K.rub(s.p)}${a[i + 1] ? ` <small>${K.signRub(s.p - a[i + 1].p)}</small>` : ''}</b></li>`).join('')}</ol>` : '<p class="mut">Продаж по месяцам для этой строки нет. История начнётся с первого подъёма.</p>'}</div>`;
  };

  K.pricesReady = k => { const p = price(); return p && p.кухня === k && agreed()[0] && files(agreed()[0]) ? `<div class="note cn-n">${K.ic('check')}<span>Действующее меню и ролики экранов — в разделе «Меню для гостей».</span><a class="btn quiet" href="#/${ID}">Открыть</a></div>` : ''; };
  K.section({
    id: ID, title: 'Меню для гостей', icon: 'image', kinds: ['prays', 'volna', 'vypusk', 'podyom', 'podyom_da'], when: () => !!price(), group: 'Кухня', head: () => `Меню для гостей «${K.KUH[price()?.кухня] || ''}»`, detailTitle: 'Цена блюда',
    find: id => rows().find(x => x.ид === id) || null, detail, reset() { st().q = ''; },
    again: () => P.rights(true),
    after() { P.rights(); K.tiles(K.$('#view')); K.mediaKeep([...waves(), ...kept()].flatMap(v => (v.файлы || []).flatMap(f => [f.показ?.ид, f.файл?.ид])).filter(Boolean)); },
    render: () => `<div class="stack">${waves().filter(P.phase).map(rise).join('')}${now()}${ready()}${before()}${cash()}<section><h2 class="sub-h">Цены <small>${rows().length}</small></h2><div class="bar">${K.searchBox('cn-q', st().q, 'Найти блюдо')}</div><div id="cn-list" class="cn-m">${list()}</div></section><section>${story()}</section>
      ${P.own() ? `<section class="card soft"><h3>Как поднять цены</h3><p>Скажите или напишите в теме студии: «горбуша 295», «супы плюс 4 процента» — или пришлите файл с новыми ценами. Сначала придёт проба: было, стало и готовые файлы. Меню поменяется только после вашего «утверждаю» — кнопкой здесь или словами в теме.</p>${K.sections.some(s => s.id === 'volny' && K.open(s)) ? '<a class="btn ghost full" href="#/volny">Разобрать волны по блюдам</a>' : ''}</section>` : P.can() ? '<section class="card soft"><h3>Как меняются цены</h3><p>Готовая проба появится вверху этого раздела. Проверьте блюда, лист и экраны и нажмите «Утверждаю». Касса поменяет цены вечером, после закрытия.</p></section>' : ''}</div>`,
  });
})();
