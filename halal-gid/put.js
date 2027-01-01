/* Поездка Казань — Батуми: главный экран (лента городов или плитки), карта пути, город, ночлег, карточка места */
const Put = (() => {
  const { $, toast, icon, look } = App, { esc, store, km, dist } = Karta;
  const CATS = { cafe: ['Поесть', 'eat', '🍽'], hotel: ['Ночлег', 'bed', '🛏'], fuel: ['Заправка', 'fuel', '⛽'], mosque: ['Мечеть', 'mosque', '🕌'], shop: ['Магазин', 'basket', '🛒'] };
  const CITY = PUT.cities, by = id => CITY.find(c => c.id === id), stops = CITY.filter(c => !c.start && !c.border);
  const day = d => new Date(d).toLocaleDateString('ru', { day: 'numeric', month: 'long', year: 'numeric' }).replace(/\s*г\.$/, ''), month = d => new Date(d).toLocaleDateString('ru', { month: 'long', year: 'numeric' });

  /* места гида Аджарии — в общем списке с остальными */
  const near = p => km(p.lat, p.lon, ...by('kobuleti').c) < km(p.lat, p.lon, ...by('batumi').c) ? 'kobuleti' : 'batumi';
  const ALL = [...BAZA, ...P.filter(p => p.t === 'eat' || p.t === 'shop').map(p => ({ gi: p.i, id: p.pid, g: near(p), cat: p.t === 'eat' ? 'cafe' : 'shop', name: p.n, lat: p.lat, lon: p.lon, addr: p.adr, hal: p.hal, rat: p.r ? [['Google', p.r, p.cnt]] : null, kind: p.c, em: p.em, chk: p.pr }))];
  /* одно и то же место в гиде и в открытой карте — оставляем карточку гида: она подробнее */
  const other = (p, x) => { const a = App.menuOf(p.id), b = App.menuOf(x.id); return a && a.u !== (b && b.u); }; // дверь в дверь, но меню своё — значит, другое кафе (Floria и Kapadokya)
  const guide = ALL.filter(p => p.gi !== undefined), LIST = ALL.filter(p => p.gi !== undefined || !(p.g === 'batumi' || p.g === 'kobuleti') || p.cat !== 'cafe' && p.cat !== 'shop' || !guide.some(x => km(x.lat, x.lon, p.lat, p.lon) < .05 && !other(p, x)));
  LIST.forEach((p, i) => { p.k = i; });
  /* сверху — подтверждённые и с подробностями */
  const mean = p => { let s = 210, n = 50; p.rat.forEach(r => { s += r[1] * (r[2] || 5); n += r[2] || 5; }); return s / n; }; // оценки всех источников вместе, с поправкой на малое число голосов
  const score = p => (p.hal === 'y' ? 100 : 0) + (p.d && !p.id.startsWith('w-') ? 60 : 0) + (p.menu || App.menuOf(p.id) ? 20 : 0) + (p.chk || p.ng ? 12 : 0) - (p.zk ? 150 : 0) + (p.rat ? 10 + 8 * mean(p) : 0) + (p.phone ? 3 : 0) + (p.web ? 2 : 0) + (p.st || 0);
  const at = (g, cat) => LIST.filter(p => p.g === g && p.cat === cat).sort((a, b) => score(b) - score(a));
  const cnt = (g, cat) => LIST.filter(p => p.g === g && p.cat === cat).length;

  let cur = by(store.get('hg_city', '')) || stops[0], cat = CATS[store.get('hg_cat', '')] ? store.get('hg_cat', '') : 'cafe', me = null;
  const setCity = id => { cur = by(id) || cur; store.set('hg_city', cur.id); }, setCat = c => { cat = c; store.set('hg_cat', c); };

  /* ---------- метки и карточка ---------- */
  const badge = p => p.zk ? '<span class="b q">⚠ возможно закрыто</span>' : p.cat === 'cafe' || p.cat === 'shop' ? (p.hal === 'y' ? '<span class="b y">✔ халяль</span>' : p.hal === 'q' ? '<span class="b q">⚠ уточняйте</span>' : '') : p.cat === 'hotel' && p.hal === 'y' ? '<span class="b y">✔ халяль-кухня</span>' : p.cat === 'fuel' && p.net !== 'other' ? `<span class="b ${p.net}">ваша сеть</span>` : '';
  const rate = p => p.rat ? `<span class="rate">★ ${String(p.rat[0][1]).replace('.', ',')}</span><span class="votes">${p.rat[0][2] ? p.rat[0][2].toLocaleString('ru') + ' · ' : ''}${p.rat[0][0]}</span>` : '';
  const heart = p => p.gi !== undefined ? Mesta.heart(P[p.gi]) : Doroga.heart(p);
  const attr = p => p.gi !== undefined ? `data-i="${p.gi}"` : `data-id="${esc(p.id)}"`;
  const nav = (p, cls) => { const u = Karta.nav(p.lat, p.lon); return `<a class="${cls}" href="${esc(u)}"${u.startsWith('http') ? ' target="_blank" rel="noopener"' : ''}>${icon('nav')}Навигатор</a>`; };
  const ico = p => p.em || (p.cat === 'mosque' ? icon('mosque') : icon(CATS[p.cat][1]));
  const stars = p => p.st ? `${'★'.repeat(p.st)} ` : '';
  const sub = p => [p.kind, p.cat === 'hotel' ? stars(p) + 'гостиница' : '', p.addr].filter(Boolean).join(' · ');
  const dish = p => { const m = p.cat === 'cafe' && App.menuOf(p.id); return m && m.r || ''; }; // сколько стоит блюдо — по меню, когда среднего чека нет
  const rub = n => n.toLocaleString('ru') + ' ₽'; // цена ночи у гостиниц: p.ng — самая низкая без выбора дат, p.ngS — откуда, p.ngU — страница с ценой, p.ngD — когда смотрели
  const card = p => `<article class="card pc" data-k="${p.k}" ${attr(p)}><div class="ctop"><span class="ico">${ico(p)}</span><button class="ct" data-a="open"><b class="name">${esc(p.name)}</b><span class="cuis">${esc(sub(p)) || 'адрес — на карте'}</span></button>${heart(p)}</div>
    <div class="tags">${rate(p)}${badge(p)}${p.chk ? `<span class="b chk">чек ${esc(p.chk)}</span>` : dish(p) ? `<span class="b chk">блюдо ${esc(dish(p))}</span>` : p.ng ? `<span class="b chk">ночь от ${rub(p.ng)}</span>` : ''}${me ? `<span class="b far">${dist(km(...me, p.lat, p.lon))}</span>` : ''}</div>
    <div class="btns two">${nav(p, 'btn nav')}<button class="btn" data-a="open">${p.menu || App.menuOf(p.id) ? p.rev || p.gi !== undefined ? 'Меню и отзывы' : 'Меню и цены' : 'Подробнее'}</button></div></article>`;
  const row = p => `<div class="row" data-k="${p.k}" ${attr(p)}><button class="rb" data-a="open"><span class="ico">${ico(p)}</span><span class="rt"><b>${esc(p.name)}</b><small>${esc([by(p.g).n, p.chk ? 'чек ' + p.chk : dish(p) ? 'блюдо ' + dish(p) : p.ng ? 'ночь от ' + rub(p.ng) : '', App.menuOf(p.id) || p.menu ? 'есть меню' : '', p.cat === 'hotel' && p.st ? stars(p).trim() : ''].filter(Boolean).join(' · '))}</small>${badge(p) ? `<span class="tags">${badge(p)}</span>` : ''}</span></button>${heart(p)}</div>`;
  const gmap = p => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${p.name}, ${p.addr ? p.addr + ', ' : ''}${by(p.g).n}`)}`;
  const ext = (u, t, c = 'btn') => `<a class="${c}" href="${esc(u)}" target="_blank" rel="noopener">${t}</a>`;
  function open(p) {
    if (p.gi !== undefined) return Mesta.open(P[p.gi]);
    const h = p.hours ? Marshrut.hours(p.hours) : '', food = p.cat === 'cafe', city = by(p.g).n;
    App.sheet(`<div class="shead"><h3>${esc(p.name)}</h3><button class="close" data-x aria-label="Закрыть">✕</button></div>
      <div class="cuis">${esc([city, sub(p)].filter(Boolean).join(' · '))}</div>
      <div class="tags">${badge(p)}${(p.rat || []).map(r => `<span class="rate">★ ${String(r[1]).replace('.', ',')}</span><span class="votes">${r[0]}${r[2] ? ', ' + r[2].toLocaleString('ru') : ''}</span>`).join('')}</div>
      ${p.hal === 'y' ? `<div class="meta">Халяль указан: ${esc(p.src)}</div>` : p.hal === 'q' ? '<div class="warn">Кухня подходит, но халяль нигде не подтверждён — спросите на месте.</div>' : ''}
      ${h ? `<div class="hours">🕐 ${esc(h)}</div>` : ''}${p.warn ? `<div class="warn">${esc(p.warn)}</div>` : ''}
      ${food ? `<div class="bill">${icon('wallet')}<span>${p.chk || !dish(p) ? 'Средний чек' : 'Одно блюдо'}</span><b>${p.chk ? esc(p.chk) : dish(p) ? esc(dish(p)) : 'пока не знаем'}</b>${p.chkS ? `<small>${esc(p.chkS)}</small>` : !p.chk && dish(p) ? '<small>по меню</small>' : ''}</div>` : ''}
      ${p.cat === 'hotel' ? `<div class="bill">${icon('wallet')}<span>Номер за ночь${p.ng ? ', от' : ''}</span><b>${p.ng ? rub(p.ng) : 'цену не нашли'}</b><small>${p.ng ? `${esc(p.ngS)}, ${month(p.ngD)}` : p.phone ? 'спросите по телефону' : 'смотрите на сайте'}</small></div>${p.ng ? `<p class="meta small">${p.ngT ? esc(p.ngT) + ' На ваши дни может быть другой.' : 'Цена «от», без выбора дат. На ваши дни может быть другой, в праздники и летом обычно дороже.'}</p>` : ''}` : ''}
      ${App.menuOf(p.id) ? App.menu(p.id) : p.menu ? `<h4>Меню <small>${esc(p.menuS || '')}${p.menuD ? ', ' + month(p.menuD) : ''}</small></h4><div class="menu">${p.menu.map(m => `<div><span>${esc(m[0])}</span><b>${esc(m[1])}</b></div>`).join('')}</div>` : ''}
      ${p.rev ? `<h4>Отзывы <small>${esc(p.revS || 'HalalGuide')}</small></h4>${p.rev.map(r => `<div class="review">${esc(r[1])}<small>${month(r[0])}</small></div>`).join('')}` : ''}
      <div class="sbtns">${nav(p, 'btn nav wide')}${p.ngU ? ext(p.ngU, icon('wallet') + 'Цена на ваши даты', 'btn wide') : ''}${ext(gmap(p), icon('pin') + 'Google Карты', 'btn wide')}${p.web ? ext(p.web, icon('ext') + 'Сайт', 'btn wide') : ''}
        ${ext(p.ya || Karta.org(p.name, p.lat, p.lon), 'Яндекс: отзывы')}${p.gis ? ext(p.gis, '2ГИС: меню, фото') : p.hg ? ext(p.hg, 'HalalGuide') : p.oth ? ext(p.oth, 'Otello: цены') : `<button class="btn" data-onmap>${icon('map')}На карте</button>`}
        ${p.phone ? `<a class="btn wide" href="tel:${esc(p.phone.replace(/[^+\d]/g, ''))}">📞 ${esc(p.phone)}</a>` : ''}
        <button class="btn" data-f>${Doroga.isFav(p) ? '♥ В избранном' : '♡ В избранное'}</button><button class="btn" data-share>↗ Поделиться</button></div>
      <p class="meta small">${p.d ? `Проверено ${day(p.d)}.${p.rat && p.rat[0][0] === 'Wolt' ? ' Оценка Wolt пересчитана из 10 в 5.' : ''}` : `Данные ${p.hg ? 'HalalGuide' : 'открытой карты'}, собраны ${day(PUT.d)}. Перед заездом проверьте часы${p.phone ? ' по телефону' : ''}.`}</p>`, s => {
      s.querySelector('[data-f]').onclick = e => { e.target.textContent = Doroga.flip(p) ? '♥ В избранном' : '♡ В избранное'; };
      s.querySelector('[data-share]').onclick = () => Karta.share(p.name, `${CATS[p.cat][2]} ${p.name} — ${[city, p.addr].filter(Boolean).join(', ')}${p.hal === 'y' ? ' · халяль' : ''}`, `https://yandex.ru/maps/?pt=${p.lon},${p.lat}&z=17`, toast);
      const m = s.querySelector('[data-onmap]'); if (m) m.onclick = () => App.close(() => { setCity(p.g); setCat(p.cat); App.go('karta', () => show([p.lat, p.lon], 16)); });
    });
  }
  /* нажатия в любом списке мест */
  const click = e => {
    const r = e.target.closest('[data-k]'); if (!r) return; const p = LIST[r.dataset.k]; if (e.target.closest('a')) return;
    if (e.target.closest('.fav')) return p.gi !== undefined ? Mesta.flip(P[p.gi]) : Doroga.flip(p);
    open(p);
  };
  const toCity = (id, c) => { setCity(id); if (c) setCat(c); App.go('gorod', () => { scrollTo(0, 0); city(); }); };

  /* ---------- главный экран ---------- */
  function border() {
    App.sheet(`<div class="shead"><h3>Верхний Ларс — граница</h3><button class="close" data-x aria-label="Закрыть">✕</button></div>
      <div class="meta">1929 км от Казани по этой дороге. Дальше Военно-Грузинская дорога: перевал, серпантины.</div>
      <div class="warn">Зимой дорогу закрывают из-за снега и лавин. В день выезда проверьте, открыта ли она.</div>
      <h4>Что нужно с собой <small>на 1 января 2027</small></h4><div class="menu"><div><span>Загранпаспорта, права, СТС</span></div><div><span>Медстраховка каждому — от 30 000 лари</span></div><div><span>Грузинская автостраховка на машину</span></div></div>
      <div class="sbtns">${nav({ lat: 42.745, lon: 44.63 }, 'btn nav wide')}${ext('https://yandex.ru/search/?text=' + encodeURIComponent('Верхний Ларс дорога сегодня открыта'), 'Открыта ли сегодня', 'btn wide')}</div>`);
  }
  const mini = (c, k) => { const n = cnt(c.id, k); return `<button class="mi${n ? '' : ' no'}" data-city="${c.id}" data-cat="${k}" aria-label="${CATS[k][0]}: ${n}">${icon(CATS[k][1])}<small>${n || '—'}</small></button>`; };
  const line = c => c.border ? `<div class="tc bord"><i></i><button class="tn" data-border><b>${c.n}</b><small>граница · ${c.km} км</small></button></div>`
    : c.start ? `<div class="tc start"><i></i><div class="tn"><b>${c.n}</b><small>выезд</small></div></div>`
      : `<div class="tc${c === cur ? ' on' : ''}"><i></i><button class="tn" data-city="${c.id}"><b>${c.n}</b><small>${c.km} км${c.night ? ' · ночёвка' : ''}</small></button>${mini(c, 'cafe')}${mini(c, 'hotel')}${mini(c, 'mosque')}</div>`;
  function home() {
    const i = stops.indexOf(cur), prev = CITY[CITY.indexOf(cur) - 1], tile = (k, t, ic, x = '') => `<button class="tile" data-tile="${k}">${icon(ic)}<b>${t}</b><small>${x}</small></button>`, n = k => cnt(cur.id, k) || 'пока нет';
    $('home').innerHTML = look === 3 ? `<div class="hero3"><small>Следующая остановка</small><b>${cur.n}</b><span>${cur.km} км от Казани · ${String(cur.h).replace('.', ',')} ч от ${prev.border ? 'границы' : 'прошлой'}${cur.night ? ' · ночёвка' : ''}</span>
        <div class="way"><button data-step="-1" aria-label="Предыдущий город"${i ? '' : ' disabled'}>‹</button><div class="bar"><u style="width:${Math.round(cur.km / PUT.km * 100)}%"></u></div><button data-step="1" aria-label="Следующий город"${i < stops.length - 1 ? '' : ' disabled'}>›</button></div>
        <button class="geo" data-geo>${icon('geo')}Где я сейчас</button></div>
      <div class="tiles">${tile('cafe', 'Поесть', 'eat', n('cafe'))}${tile('hotel', 'Ночлег', 'bed', n('hotel'))}${tile('fuel', 'Заправка', 'fuel', n('fuel'))}${tile('mosque', 'Мечеть', 'mosque', n('mosque'))}${tile('shop', 'Магазин', 'basket', n('shop'))}${tile('gid', 'Грузия', 'land', 'гид: 93 места')}</div>
      <button class="wide1" data-go="put2">${icon('route')}Весь путь: 13 городов</button><button class="wide1" data-go="doroga">${icon('car')}Искать вдоль дороги</button>`
      : `<div class="sumr"><b>Казань → Батуми</b><span>${PUT.km.toLocaleString('ru')} км · ≈${PUT.h} ч за рулём без пробок и границы</span></div>
      <div class="two2"><button class="wide1" data-go="karta">${icon('map')}Карта</button><button class="wide1" data-go="doroga">${icon('car')}Вдоль дороги</button><button class="wide1" data-go="mesta">${icon('land')}Аджария</button></div>
      <div class="tl">${CITY.map(line).join('')}</div>`;
  }
  const allWay = () => App.sheet(`<div class="shead"><h3>Казань → Батуми</h3><button class="close" data-x aria-label="Закрыть">✕</button></div><div class="tl">${CITY.map(line).join('')}</div>`, s => { s.onclick = pathClick; });
  async function where() {
    toast('Определяю, где вы…'); me = await Karta.geo(); if (!me) return toast('Не вижу, где вы. Включите геолокацию и разрешите её этой странице');
    /* ближайшая точка линии дороги и следующий за ней город */
    let b = [1e9, 0]; PUT.line.forEach((c, i) => { const d = km(...me, ...c); if (d < b[0]) b = [d, i]; });
    const pos = c => { let m = [1e9, 0]; PUT.line.forEach((q, i) => { const d = km(...c.c, ...q); if (d < m[0]) m = [d, i]; }); return m[1]; };
    const nx = b[0] > 60 ? stops.slice().sort((x, y) => km(...me, ...x.c) - km(...me, ...y.c))[0] : stops.find(c => km(...me, ...c.c) < 15) || stops.find(c => pos(c) > b[1]) || stops[stops.length - 1];
    setCity(nx.id); toast(b[0] > 60 ? `Вы не на этой дороге. Ближайший город — ${nx.n}` : `Дальше — ${nx.n}, по прямой ${dist(km(...me, ...nx.c))}`); if (App.view() === 'put') home();
  }
  function pathClick(e) {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset, inSheet = App.sheetOpen(), go = f => inSheet ? App.close(f) : f();
    if (d.border !== undefined) return go(border); if (d.city) return go(() => toCity(d.city, d.cat || 'cafe'));
  }
  $('home').onclick = e => {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if (d.step) { setCity(stops[stops.indexOf(cur) + +d.step].id); return home(); } if (d.geo !== undefined) return where();
    if (d.tile) return d.tile === 'gid' ? App.go('mesta') : toCity(cur.id, d.tile); if (d.go === 'put2') return allWay(); if (d.go) return App.go(d.go); pathClick(e);
  };

  /* ---------- город ---------- */
  const LABEL = { cafe: 'халяль кафе', hotel: 'гостиница', fuel: 'заправка', mosque: 'мечеть', shop: 'халяль магазин' };
  const full = new Set();
  function city() {
    $('cityN').textContent = cur.n; $('cityS').textContent = `${cur.km} км от Казани${cur.night ? ' · здесь удобно ночевать' : ''}`;
    $('cbar').innerHTML = stops.map(c => `<button class="chip${c === cur ? ' on' : ''}" data-city="${c.id}">${c.n}</button>`).join(''); const on = $('cbar').querySelector('.on'); $('cbar').scrollLeft = on.offsetLeft - 60;
    $('ccat').innerHTML = Object.entries(CATS).map(([k, c]) => `<button class="cc${k === cat ? ' on' : ''}" data-cat="${k}" aria-pressed="${k === cat}">${icon(c[1])}<span>${c[0]}</span><small>${cnt(cur.id, k)}</small></button>`).join('');
    const l = at(cur.id, cat), key = cur.id + cat, show = full.has(key) ? l : l.slice(0, 12), q = `${LABEL[cat]} ${cur.n}`, ge = CITY.indexOf(cur) > CITY.findIndex(c => c.border), adj = ['kobuleti', 'batumi'].includes(cur.id);
    $('clist').innerHTML = (adj ? `<button class="wide1 gid" data-gid>${icon('land')}Полный гид: кофе, пляжи, природа, рынки</button>` : '') + (show.length ? show.map(card).join('') : `<div class="empty"><b>Здесь пока пусто</b>${cat === 'cafe' ? 'Подтверждённых халяль-кафе мы ещё не нашли.' : 'В наших данных этого нет.'} Поищите по картам — кнопки ниже.</div>`)
      + (l.length > show.length ? `<button class="more" data-full="${key}">Показать ещё ${l.length - show.length}</button>` : '')
      + `<div class="look4"><b>Поискать ещё: «${q}»</b><div>${ext('https://yandex.ru/maps/?text=' + encodeURIComponent(q), 'Яндекс')}${ext('https://www.google.com/maps/search/' + encodeURIComponent(q), 'Google')}${ge ? '' : ext('https://2gis.ru/search/' + encodeURIComponent(q), '2ГИС')}</div></div>`;
  }
  $('cbar').onclick = e => { const b = e.target.closest('button'); if (b) { setCity(b.dataset.city); city(); scrollTo(0, 0); } };
  $('ccat').onclick = e => { const b = e.target.closest('button'); if (b) { setCat(b.dataset.cat); city(); } };
  $('clist').onclick = e => { if (e.target.closest('[data-gid]')) return App.go('mesta'); const f = e.target.closest('[data-full]'); if (f) { full.add(f.dataset.full); return city(); } click(e); };
  $('cityMap').onclick = () => App.go('karta', showCity);

  /* ---------- ночлег ---------- */
  function night() {
    $('nlist').innerHTML = stops.filter(c => c.night || LIST.some(p => p.g === c.id && p.cat === 'hotel' && p.hal === 'y')).map(c => { const l = at(c.id, 'hotel'); return `<h2 class="sec">${c.n} <span>· ${c.km} км</span></h2><div class="rows">${l.slice(0, 3).map(row).join('')}${l.length > 3 ? `<button class="wide1" data-all="${c.id}">Все гостиницы: ${l.length}</button>` : ''}</div>`; }).join('');
  }
  $('nlist').onclick = e => { const a = e.target.closest('[data-all]'); if (a) return toCity(a.dataset.all, 'hotel'); click(e); };

  /* ---------- карта пути ---------- */
  let map = null, layer, wait = null, free = false;
  function init() {
    map = Karta.make('kmap', cur.c, 6, .25);
    L.polyline(PUT.line, { color: look === 2 ? '#0B2A33' : '#fff', weight: 9, opacity: .9, interactive: false }).addTo(map); L.polyline(PUT.line, { color: '#F0922B', weight: 5, interactive: false }).addTo(map);
    layer = L.markerClusterGroup({ maxClusterRadius: 44, showCoverageOnHover: false, disableClusteringAtZoom: 15, spiderfyOnMaxZoom: false, iconCreateFunction: c => L.divIcon({ className: '', html: `<div class="clu">${c.getChildCount()}</div>`, iconSize: [40, 40] }) }).addTo(map);
    CITY.filter(c => !c.border).forEach(c => { const m = L.marker(c.c, { zIndexOffset: 500, interactive: !c.start, icon: L.divIcon({ className: '', iconSize: [0, 0], html: `<div class="cpin"><i></i><b>${c.n}</b></div>` }) }).addTo(map); if (!c.start) m.on('click', () => { setCity(c.id); showCity(); }); names.push([c, m]); });
    map.on('zoomend', zoomed).on('moveend', () => { if (map.getZoom() >= 9) { free = true; near1(); } }); zoomed(); whole();
  }
  /* видимая часть карты: между кнопками сверху и листом (на компьютере — справа от него) */
  function seen() { const k = $('ksheet').getBoundingClientRect(), pc = innerWidth >= 900, top = $('kcat').parentNode.offsetHeight, l = pc ? k.right : 0, b = pc ? innerHeight : k.top; return { l, top, b, x: (l + innerWidth) / 2, y: (top + b) / 2 }; }
  function whole() { const s = seen(); map.fitBounds(L.latLngBounds(PUT.line), { paddingTopLeft: [s.l + 24, s.top + 22], paddingBottomRight: [70, innerHeight - s.b + 26], animate: false }); labels(); }
  /* названия городов не налезают друг на друга: пробуем справа, слева, сверху, снизу; тесно — остаётся точка */
  const names = [];
  function labels() {
    const at = names.map(([c, m]) => { const q = map.latLngToContainerPoint(c.c); return { c, q, e: m.getElement().firstChild }; }), busy = at.map(a => [a.q.x - 8, a.q.y - 8, a.q.x + 8, a.q.y + 8]), rank = c => c === cur ? 0 : c.start || c.id === 'batumi' ? 1 : c.night ? 2 : 3;
    at.sort((a, b) => rank(a.c) - rank(b.c)).forEach(({ c, q, e }) => {
      const t = e.lastChild; t.style.display = ''; e.classList.toggle('on', c === cur); const w = t.offsetWidth, h = t.offsetHeight;
      const ok = [[11, -h / 2], [-11 - w, -h / 2], [-w / 2, -11 - h], [-w / 2, 11]].find(([x, y]) => { const r = [q.x + x, q.y + y, q.x + x + w, q.y + y + h]; return r[0] > 2 && r[2] < innerWidth - 2 && !busy.some(k => r[0] < k[2] + 1 && r[2] > k[0] - 1 && r[1] < k[3] + 1 && r[3] > k[1] - 1) && busy.push(r); });
      if (ok) { t.style.left = ok[0] + 'px'; t.style.top = ok[1] + 'px'; } else t.style.display = 'none';
    });
  }
  const zoomed = () => { const far = map.getZoom() < 9; map.getContainer().classList.toggle('farz', far); if (far) { if (map.hasLayer(layer)) map.removeLayer(layer); free = false; labels(); } else if (!map.hasLayer(layer)) map.addLayer(layer); };
  const col = p => p.hal === 'y' ? '#157A51' : p.hal === 'q' ? '#F0A93C' : p.cat === 'hotel' ? '#3B5BA9' : p.cat === 'fuel' ? '#7A4B12' : '#0B3A44';
  function pins() { layer.clearLayers(); layer.addLayers(LIST.filter(p => p.cat === cat).map(p => L.marker([p.lat, p.lon], { title: p.name, icon: L.divIcon({ className: '', iconSize: [0, 0], html: `<div class="pin" style="--c:${col(p)};--f:${p.hal === 'q' ? '#06242B' : '#fff'}">${p.em || icon(CATS[p.cat][1])}${p.rat ? ' ' + String(p.rat[0][1]).replace('.', ',') : ''}</div>` }) }).on('click', () => open(p)))); }
  function near1() {
    const v = free && seen(), c = free ? map.containerPointToLatLng([v.x, v.y]) : null, o = c ? [c.lat, c.lng] : me || cur.c, best = c || me ? [] : at(cur.id, cat).slice(0, 15).map(p => [0, p]), l = best.length ? best : LIST.filter(p => p.cat === cat).map(p => [km(...o, p.lat, p.lon), p]).sort((a, b) => a[0] - b[0]).slice(0, 15); // открыли город — лучшее сверху; подвинули карту или знаем, где вы, — ближайшее
    $('kttl').textContent = `${CATS[cat][0]}: ${by(l[0][1].g).n}`; $('klist').innerHTML = l.map(x => row(x[1])).join('');
  }
  function circles() { $('kcat').innerHTML = Object.entries(CATS).map(([k, c]) => `<button class="ci${k === cat ? ' on' : ''}" data-cat="${k}" aria-pressed="${k === cat}"><i>${icon(c[1])}</i>${c[0]}</button>`).join(''); }
  /* точка — в середине видимой части, над выдвинутым листом */
  function show(c, z) { wait = [c, z]; if (map) fly(); }
  /* город — так, чтобы на карте были видны его места */
  function showCity() { wait = at(cur.id, cat).slice(0, 15).map(p => [p.lat, p.lon]); if (!wait.length) wait = [cur.c, 12]; if (map) fly(); }
  function fly() {
    let [c, z] = wait; const l = Array.isArray(z) || wait.length === 1 ? wait : null; wait = null;
    if (l) { const s = seen(); map.fitBounds(L.latLngBounds(l), { paddingTopLeft: [s.l + 34, s.top + 26], paddingBottomRight: [50, innerHeight - s.b + 26], maxZoom: 14, animate: false }); if (map.getZoom() >= 9.5) { free = false; return near1(); } c = cur.c; z = 10; }
    map.setView(c, z, { animate: false }); const v = seen(), s = map.getSize(); map.panBy([s.x / 2 - v.x, s.y / 2 - v.y], { animate: false }); free = false; near1(); }
  $('kcat').onclick = e => { const b = e.target.closest('button'); if (!b) return; setCat(b.dataset.cat); circles(); pins(); if (map.getZoom() < 9 || !free) showCity(); else near1(); };
  $('klist').onclick = click; $('kh').onclick = () => $('ksheet').classList.toggle('up');
  $('kme').onclick = async () => { await where(); if (me) { L.marker(me, { icon: L.divIcon({ className: '', html: '<div class="me"></div>', iconSize: [20, 20] }), interactive: false }).addTo(map); show(me, 12); } };
  $('kway').onclick = () => look === 2 ? allWay() : (whole(), near1());

  App.enter.put = home; App.enter.gorod = city; App.enter.nochleg = night;
  App.enter.karta = () => { circles(); if (!map) init(); map.invalidateSize(); pins(); if (map.getZoom() < 9) labels(); if (wait) fly(); else near1(); };
  return { LIST, open, find: id => LIST.find(p => p.id === id && p.gi === undefined), at, cnt, city: () => cur };
})();
