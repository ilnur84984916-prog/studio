/* Соседи: цены других кафе (sosed, sosed_cena). Приходят раз в неделю сами; сайт ничего не вписывает и не придумывает.
   Строка сравнения — «вид» блюда; наша цена — из blyudo по номерам «наши». Порции разные, поэтому вес и названия всегда рядом. */
(() => {
  const ID = 'sosedi', OLD = 61, KAFE = ['кафе', 'кафе', 'кафе'];
  const st = () => K.st.sos ||= { tab: 'vid', vid: null };
  const cafes = () => K.store.all('sosed'), costs = () => K.store.all('sosed_cena');
  const pts = c => (c.цены || []).filter(p => p && p[0] && K.has(p[1])), last = c => pts(c).at(-1) || null, menu = c => pts(c).filter(p => p[2] !== 'отзыв');
  const cafe = c => K.store.get(c.сосед) || {}, stale = s => (!!s.меню_от && K.daysAgo(s.меню_от) > OLD) || /меню стар/i.test(s.почему || '');
  /* столовая: её цены — только для ашханы */
  const own = c => !!K.KUH[cafe(c).для], OWN = 'столовая, только для Ашханы';
  const live = c => !c.нет_с && !!last(c), kind = c => K.smysl.of(c), set = c => K.smysl.isSet(kind(c)), fair = c => live(c) && !stale(cafe(c)) && last(c)[2] !== 'отзыв' && !set(c); // что идёт в сравнение
  const { range, verdict } = K.smysl;
  const kit = b => Object.keys(K.KUH).indexOf(b.кухня);
  const ours = l => [...new Set(l.flatMap(c => c.наши || []))].map(i => K.store.get(i)).filter(b => b?.kind === 'blyudo').sort((a, b) => kit(a) - kit(b));
  const portion = b => K.store.all('menyu').find(m => m.блюдо === b.id)?.вес || '';

  const vids = () => {
    const g = {}, same = {}, near = costs().filter(c => !K.smysl.aside(cafe(c))); near.forEach(c => { const k = c.вид && K.smysl.kind(c.вид); if (k) same[k.key] ||= c.вид; }); // то же блюдо, но без отметки «вид», — к своим
    near.forEach(c => { const t = c.вид || same[kind(c)?.key]; if (t && last(c)) (g[t] ||= []).push(c); });
    return Object.entries(g).map(([t, l]) => { const o = ours(l), net = c => K.nets()[c.сосед]?.id || c.сосед, vs = (x, have) => K.smysl.versus(x.map(c => ({ price: last(c)[1], name: c.у_них, weight: c.вес, sec: kind(c)?.sec || '' })), have);
      const f = l.filter(fair), { can, ash, many, two, used, mine } = K.smysl.mates(f, o, own, net), v = vs(used, mine), a = two ? vs(can, ash) : null;
      return { ...v, t, l, o, f: v.t, off: new Set(f.filter(c => !used.includes(c))), many, ash: a && a.p && a.m !== null ? { ...a, n: new Set(can.map(net)).size } : null, n: new Set(l.filter(live).map(net)).size }; }).sort((a, b) => b.n - a.n || a.t.localeCompare(b.t, 'ru'));
  };
  const step = c => { const m = menu(c); return m.length > 1 ? { a: m.at(-2)[1], b: m.at(-1)[1], d: m.at(-1)[0] } : null; };
  const moved = c => { const s = step(c); return s && s.a !== s.b ? `<small>было ${K.rub(s.a)}, с ${K.day(s.d)}</small>` : ''; };
  const chart = c => { const p = pts(c); return p.length < 2 ? '' : K.chart('sos-' + c.id, w => K.line(w, p.map(([x, y, src]) => ({ x, y, tip: `${K.day(x)}: ${K.num(y)} ₽${src ? ' · из отзыва, примерно' : ''}` })), { h: 150 })); };
  const line = (c, who, off = '') => {
    const s = cafe(c), p = last(c), grey = stale(s) || c.нет_с || (off && off !== 'столовая') || (who && set(c)), note = [c.нет_с ? `нет в меню с ${K.day(c.нет_с)}` : '', !c.нет_с && stale(s) && who ? `меню от ${K.day(s.меню_от)}` : '', p[2] === 'отзыв' ? 'из отзыва, примерно' : '', s.доставка ? 'цена доставки' : '', who && set(c) ? 'набор — в сравнение не идёт' : '', off].filter(Boolean).join(' · ');
    const a = `<span><b>${K.esc(who ? s.имя || 'Кафе' : c.у_них)}</b><small>${[who ? c.у_них : '', c.вес, who && s.адрес].filter(Boolean).map(K.esc).join(' · ')}</small>${note ? `<small>${note}</small>` : ''}</span><span class="r"><b>${K.rub(p[1])}</b>${moved(c)}</span>`;
    return pts(c).length > 1 ? `<details class="sd ${grey ? 'dim' : ''}"><summary class="row">${a}</summary>${chart(c)}</details>` : `<div class="row ${grey ? 'dim' : ''}">${a}</div>`;
  };

  const inside = v => {
    const l = [...v.l].sort((a, b) => !live(a) - !live(b) || !fair(a) - !fair(b) || v.off.has(a) - v.off.has(b) || last(a)[1] - last(b)[1]), k = (t, f) => { const n = v.f.filter(f).length; return n ? `${t} у ${K.num(n)}` : ''; };
    return `<div class="cat-in"><p class="sm"><b>У нас:</b> ${v.o.length ? v.o.map(b => `${K.KUH[b.кухня]} — ${K.esc(b.имя)}${portion(b) ? `, ${K.esc(portion(b))}` : ''}, <b>${K.rub(b.цена)}</b>`).join('; ') : 'такого блюда нет'}.</p>
      ${v.p && v.f.length ? `<p class="mut sm">${K.cap([k('дешевле нашего', x => x < v.p[0]), k('столько же', x => x >= v.p[0] && x <= v.p[1]), k('дороже', x => x > v.p[1])].filter(Boolean).join(', '))}${v.u ? ` — если считать за ${v.u}` : ''}. Порции разные — смотрите на вес.</p>` : ''}${v.ash ? `<p class="sm"><b>Ашхана:</b> ${range(...v.ash.p)}, у столовых в среднем <b>${K.rub(v.ash.m)}</b> (${K.count(v.ash.n, ['столовая', 'столовые', 'столовых'])}).</p>` : ''}<div class="rows in cols">${l.map(c => line(c, true, own(c) ? v.off.has(c) ? OWN : 'столовая' : v.off.has(c) ? 'кафе, не столовая — в сравнение не идёт' : '')).join('')}</div></div>`;
  };
  const byVid = () => {
    const s = st(), l = vids(); if (!l.length) {
      const all = cafes(), seen = all.filter(x => x.смотрели), no = seen.filter(x => x.почему).length, n = K.count(all.length, KAFE);
      return K.empty('Цен для сравнения пока нет', !seen.length ? `Нашли ${n}, их меню ещё не прочитаны. Цены появятся здесь сами.` : no ? `${no === all.length ? `Нашли ${n}, но меню с ценами не увидели ни у одного` : `Меню с ценами не увидели у ${K.num(no)} из ${K.num(all.length)} кафе`}. Почему — на вкладке «По кафе». Появятся цены — блюда встанут сюда сами.` : 'Когда меню соседей прочитаются, блюда появятся здесь сами.');
    }
    return `<section class="card"><div class="sos"><div class="so-h"><span></span><span class="r">у нас</span><span class="r">у соседей</span></div>${l.map(v => { const on = s.vid === v.t; return `<button type="button" class="so cat ${on ? 'on' : ''}" data-act="so-vid" data-v="${K.esc(v.t)}" data-n="${K.esc(v.t)}" aria-expanded="${on}"><span>${K.esc(v.t)}</span><span class="r"><b>${v.p ? range(...v.p) : '—'}</b>${v.p ? `<small>${[v.k.join(', '), v.u && `за ${v.u}`].filter(Boolean).join(' · ')}</small>` : ''}</span><span class="r"><b>${v.m !== null ? K.rub(v.m) : `<span class="nd">${v.l.some(c => live(c) && stale(cafe(c))) ? 'меню старые' : v.l.some(fair) ? `не за ${v.u || 'порцию'}` : v.l.some(live) ? 'не сравнить' : 'уже нет'}</span>`}</b>${v.f.length > 1 && v.lo !== v.hi ? `<small>${range(v.lo, v.hi)}</small>` : ''}</span><span class="so-v">${verdict(v)}<small>${K.count(v.n, KAFE)}</small></span></button>${on ? inside(v) : ''}`; }).join('')}</div>
      <p class="mut sm">«У соседей» — средняя цена. Меню старше двух месяцев и наборы показаны серым и в сравнение не идут. Штуку сравниваю только со штукой.${cafes().some(s => K.KUH[s.для]) ? ' Ашхану сравниваю со столовыми, если их не меньше двух.' : ''}${cafes().some(K.smysl.aside) ? ' Дорогих кафе здесь нет: они на вкладке «По кафе» и в «Идеях».' : ''}</p></section>`;
  };
  const marks = s => `${K.smysl.aside(s) ? '<span class="tag">дорогое кафе — для идей</span>' : s.для ? `<span class="tag">столовая, для ${s.для === 'ashhana' ? 'Ашханы' : '«Садов»'}</span>` : ''}${s.доставка ? '<span class="tag">цены доставки</span>' : ''}`;
  const byCafe = () => `<div class="grid">${[...cafes()].sort((a, b) => !!a.почему - !!b.почему || String(a.имя).localeCompare(b.имя, 'ru')).map(s => { const n = costs().filter(c => c.сосед === s.id && live(c)).length; return `<a class="card z ${stale(s) || s.почему ? 'dim' : ''}" data-row="${K.esc(s.id)}" href="#/${ID}/${K.esc(s.id)}"><b>${K.esc(s.имя)}</b><p>${K.esc(s.адрес || '')}</p><span class="meta">${s.почему ? `<span class="tag">${K.esc(s.почему)}</span>` : `<span class="tag">${K.count(n || s.позиций || 0, ['цена', 'цены', 'цен'])}</span>${s.меню_от ? `<span class="tag ${stale(s) ? 'warm' : ''}">меню от ${K.day(s.меню_от)}</span>` : ''}`}${marks(s)}</span></a>`; }).join('')}</div>`;
  /* сравнивать можно со второго сбора: точка появляется, только когда цена изменилась */
  const rises = () => costs().map(c => ({ c, s: step(c) })).filter(x => x.s && x.s.b > x.s.a && !x.c.нет_с).sort((a, b) => a.s.d < b.s.d ? 1 : a.s.d > b.s.d ? -1 : b.s.b / b.s.a - a.s.b / a.s.a);
  const byRise = () => `<section class="card"><div class="rows in cols">${rises().map(({ c, s }) => `<a class="row" href="#/${ID}/${K.esc(c.сосед)}"><span><b>${K.esc(c.у_них)}</b><small>${K.esc(cafe(c).имя || '')}${c.вес ? ' · ' + K.esc(c.вес) : ''} · ${K.day(s.d)}</small></span><span class="r"><b>${K.num(s.a)} → ${K.rub(s.b)}</b><small>${K.signPct(s.b / s.a - 1, 0)}</small></span></a>`).join('')}</div></section>`;

  K.acts['so-tab'] = el => { const s = st(); s.tab = el.dataset.v; if (K.cur.id) K.go(ID); K.route(true); };
  K.acts['so-vid'] = el => { const s = st(); s.vid = s.vid === el.dataset.v ? null : el.dataset.v; K.stay(el); };
  document.addEventListener('toggle', e => { if (e.target.matches?.('details.sd') && e.target.open) K.drawCharts(e.target); }, true);

  K.section({
    id: ID, title: 'Соседи', icon: 'shop', kinds: ['sosed'], group: 'Кухня', head: () => 'Цены соседей', detailTitle: 'Кафе',
    find: id => { const r = K.store.get(id); return r?.kind === 'sosed' ? r : null; }, reset() { const s = st(); s.vid = null; },
    render() {
      const s = st(), up = rises().length, tabs = [['vid', 'По блюдам'], ['kafe', `По кафе <small>${cafes().length}</small>`], ...(up ? [['rost', `Кто поднял <small>${up}</small>`]] : [])]; if (!tabs.some(t => t[0] === s.tab)) s.tab = 'vid';
      const seen = cafes().map(x => x.смотрели).filter(Boolean).sort().at(-1);
      return `<div class="stack"><div class="bar">${K.seg('so-tab', tabs, s.tab)}${seen ? `<span class="mut so-s">Смотрели ${K.day(seen)}, дальше — раз в неделю.</span>` : ''}</div>${{ vid: byVid, kafe: byCafe, rost: byRise }[s.tab]()}</div>`;
    },
    detail(s) {
      const g = {}; costs().filter(c => c.сосед === s.id && last(c)).forEach(c => (g[c.раздел || 'Меню'] ||= []).push(c));
      return `<div class="card"><h2 class="d-name">${K.esc(s.имя)}</h2><p class="mut">${K.esc(s.адрес || '')}</p><p class="tags">${s.меню_от ? `<span class="tag ${stale(s) ? 'warm' : ''}">меню от ${K.day(s.меню_от)}${stale(s) ? ' — старое, в сравнение не идёт' : ''}</span>` : ''}${s.смотрели ? `<span class="tag">смотрели ${K.day(s.смотрели)}</span>` : ''}${marks(s)}</p>${s.доставка ? '<p class="mut sm">Цены со страницы доставки: обычно выше, чем в зале.</p>' : ''}${K.smysl.aside(s) ? '<p class="mut sm">Здесь всё заметно дороже, чем у остальных. С нашими ценами не сравниваем, в среднюю не берём — блюда смотрите в «Идеях».</p>' : ''}
          ${s.почему ? `<p>${K.esc(K.cap(s.почему))}. Поэтому цен здесь нет.</p>` : ''}${/^https?:\/\//.test(s.источник || '') ? `<p><a class="lnk" href="${K.esc(s.источник)}" target="_blank" rel="noopener">Открыть, где смотрели</a></p>` : ''}</div>
        ${Object.entries(g).map(([t, l]) => `<div class="card"><h3>${K.esc(t)}</h3><div class="rows in">${l.map(c => line(c, false)).join('')}</div></div>`).join('')}`;
    },
  });
})();
