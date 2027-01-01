/* «Сафар»: расчёты и бесплатные сервисы без ключей.
   Адрес → точка: Photon, запасные — Nominatim и список городов Overpass. Маршрут: OSRM, запасные — второй OSRM и Valhalla.
   Точки вдоль дороги: Overpass (OpenStreetMap), три сервера по очереди. */
const Marshrut = (() => {
  const R = Math.PI / 180;
  const km = (a, b) => { const h = Math.sin((b[0] - a[0]) * R / 2) ** 2 + Math.cos(a[0] * R) * Math.cos(b[0] * R) * Math.sin((b[1] - a[1]) * R / 2) ** 2; return 12742 * Math.asin(Math.sqrt(h)); };
  /* расстояние точки до отрезка, км, и доля пути по отрезку */
  function seg(p, a, b) {
    const k = Math.cos(p[0] * R) * 111.32, ax = (a[1] - p[1]) * k, ay = (a[0] - p[0]) * 111.32, bx = (b[1] - p[1]) * k, by = (b[0] - p[0]) * 111.32;
    const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / l)) : 0;
    return [Math.hypot(ax + t * dx, ay + t * dy), t];
  }
  /* упрощение линии: tol — допуск в км */
  function simplify(l, tol) {
    if (l.length < 3) return l.slice();
    const keep = new Uint8Array(l.length); keep[0] = keep[l.length - 1] = 1; const q = [[0, l.length - 1]];
    while (q.length) { const [a, b] = q.pop(); let m = 0, i = 0; for (let j = a + 1; j < b; j++) { const d = seg(l[j], l[a], l[b])[0]; if (d > m) { m = d; i = j; } } if (m > tol) { keep[i] = 1; q.push([a, i], [i, b]); } }
    return l.filter((_, i) => keep[i]);
  }
  /* линия с накопленными километрами; total — длина по данным маршрутизатора */
  function measure(pts, total) { const o = [{ c: pts[0], km: 0 }]; for (let i = 1; i < pts.length; i++) o.push({ c: pts[i], km: o[i - 1].km + km(pts[i - 1], pts[i]) }); const k = total && o[o.length - 1].km ? total / o[o.length - 1].km : 1; o.forEach(x => x.km *= k); return o; }
  /* где точка относительно дороги: сколько км по пути и сколько вбок; from — искать не раньше этого км */
  function project(line, p, from = 0) { let best = [1e9, 0]; for (let i = 1; i < line.length; i++) { if (line[i].km < from) continue; const [d, t] = seg(p, line[i - 1].c, line[i].c); if (d < best[0]) best = [d, line[i - 1].km + t * (line[i].km - line[i - 1].km)]; } return { side: best[0], along: best[1] }; }
  function cut(line, a, b) { const at = x => { const i = line.findIndex(y => y.km >= x); if (i <= 0) return line[i < 0 ? line.length - 1 : 0].c; const p = line[i - 1], q = line[i], t = (x - p.km) / (q.km - p.km || 1); return [p.c[0] + t * (q.c[0] - p.c[0]), p.c[1] + t * (q.c[1] - p.c[1])]; }; return [at(a), ...line.filter(x => x.km > a && x.km < b).map(x => x.c), at(b)]; }

  /* ---------- адрес, координаты, ссылка из Яндекса или Google → точки ---------- */
  const pair = (a, b) => { a = +a; b = +b; return Math.abs(a) <= 90 && Math.abs(b) <= 180 && (a || b) ? [a, b] : null; };
  function parse(text) {
    const s = (text || '').trim(); if (!s) return null;
    const c = s.match(/^\(?(-?\d{1,2}[.,]\d+)\s*[,; ]\s*(-?\d{1,3}[.,]\d+)\)?$/); if (c) { const p = pair(c[1].replace(',', '.'), c[2].replace(',', '.')); return p && { to: p }; }
    const m = s.match(/(?:https?:\/\/|yandexnavi:\/\/|yandexmaps:\/\/|geo:)\S+/i); if (!m) return null;
    let u = m[0]; if (/^geo:/i.test(u)) { const g = u.match(/geo:(-?[\d.]+),(-?[\d.]+)/i); return g && +g[1] ? { to: pair(g[1], g[2]) } : { bad: 'В ссылке нет координат' }; }
    if (/yandex\.[a-z.]+\/(maps|navi)\/-\/|ya\.ru\/|maps\.app\.goo\.gl|goo\.gl\//i.test(u)) return { short: u };
    let q; try { q = new URL(u.replace(/^yandex(navi|maps):\/\//i, 'https://x/')).searchParams; } catch (e) { return { bad: 'Не разобрал ссылку' }; }
    const g = k => q.get(k), rt = g('rtext');
    if (rt) { const pts = rt.split('~').map(x => { const n = x.match(/^\s*(-?[\d.]+)\s*,\s*(-?[\d.]+)\s*$/); return n ? pair(n[1], n[2]) : x.trim() || null; }); if (pts.length > 1 && pts[pts.length - 1]) return { from: pts[0], via: pts.slice(1, -1).filter(Boolean), to: pts[pts.length - 1], route: true }; if (pts.length === 1 && pts[0]) return { to: pts[0] }; }
    if (g('lat_to')) return { from: g('lat_from') ? pair(g('lat_from'), g('lon_from')) : null, via: [], to: pair(g('lat_to'), g('lon_to')), route: true };
    for (const k of ['whatshere[point]', 'pt', 'poi[point]', 'll']) { const v = g(k); if (v) { const [lo, la] = v.split('~')[0].split(','); const p = pair(la, lo); if (p) return { to: p, name: g('text') || '' }; } }
    const dst = g('destination') || g('daddr') || g('query') || g('q'); if (dst) { const n = dst.match(/^(-?[\d.]+),\s*(-?[\d.]+)$/); return { to: n ? pair(n[1], n[2]) : dst }; }
    const at = u.match(/!3d(-?[\d.]+)!4d(-?[\d.]+)/) || u.match(/@(-?[\d.]+),(-?[\d.]+)/); if (at) return { to: pair(at[1], at[2]) };
    return { bad: 'В ссылке нет точки. Нужна ссылка на место или маршрут' };
  }

  async function get(u, o = {}, ms = 12000) { const r = await fetch(u, { ...o, signal: AbortSignal.timeout(ms) }); if (!r.ok) throw new Error('ответ ' + r.status); return r.json(); }
  const uniq = (l, f) => { const s = new Set(); return l.filter(x => { const k = f(x); return s.has(k) ? false : s.add(k); }); };
  async function geocode(q, near) {
    try {
      const j = await get(`https://photon.komoot.io/api/?limit=8&q=${encodeURIComponent(q)}${near ? `&lat=${near[0].toFixed(2)}&lon=${near[1].toFixed(2)}&zoom=5` : ''}`, {}, 8000);
      const l = (j.features || []).map(f => { const p = f.properties, st = [p.street, p.housenumber].filter(Boolean).join(', '); return { name: p.name || st, info: uniq([p.name ? st : '', p.city, p.county, p.state, p.country].filter(x => x && x !== p.name), x => x).slice(0, 3).join(', '), c: [f.geometry.coordinates[1], f.geometry.coordinates[0]], place: p.osm_key === 'place' }; }).filter(x => x.name);
      const eq = x => x.name.toLowerCase() === q.toLowerCase().trim();
      l.sort((a, b) => (eq(b) && b.place) - (eq(a) && a.place) || b.place - a.place);
      if (l.length) return uniq(l, x => x.name + x.info).slice(0, 5);
    } catch (e) { /* пробуем запасной */ }
    try {
      const j = await get(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&accept-language=ru&q=${encodeURIComponent(q)}`, {}, 9000);
      if (j.length) return j.map(x => ({ name: x.name || x.display_name.split(',')[0], info: x.display_name.split(',').slice(1, 4).join(',').trim(), c: [+x.lat, +x.lon] }));
    } catch (e) { /* остаётся список городов */ }
    const n = q.trim().replace(/["\\]/g, ''), W = { city: 3, town: 2, village: 1 };
    const e = await overpass(`[out:json][timeout:20];(node[place~"^(city|town|village)$"][name="${n[0].toUpperCase() + n.slice(1)}"];);out 30;`);
    return e.filter(x => x.tags && W[x.tags.place]).sort((a, b) => (W[b.tags.place] - W[a.tags.place]) || (+b.tags.population || 0) - (+a.tags.population || 0)).slice(0, 5).map(x => ({ name: x.tags['name:ru'] || x.tags.name, info: x.tags['addr:region'] || x.tags['is_in'] || { city: 'город', town: 'город', village: 'село' }[x.tags.place], c: [x.lat, x.lon] }));
  }
  function poly6(s) { const o = []; let i = 0, a = 0, b = 0; const n = () => { let r = 0, h = 0, c; do { c = s.charCodeAt(i++) - 63; r |= (c & 31) << h; h += 5; } while (c >= 32); return r & 1 ? ~(r >> 1) : r >> 1; }; while (i < s.length) { a += n(); b += n(); o.push([a / 1e6, b / 1e6]); } return o; }
  async function route(pts) {
    const ll = pts.map(p => p[1].toFixed(6) + ',' + p[0].toFixed(6)).join(';'), osrm = h => async () => { const j = await get(`${h}/route/v1/driving/${ll}?overview=full&geometries=geojson`, {}, 14000); const r = j.routes && j.routes[0]; if (!r) throw new Error('нет дороги'); return { pts: r.geometry.coordinates.map(c => [c[1], c[0]]), km: r.distance / 1000, min: r.duration / 60 }; };
    const valh = async () => { const j = await get('https://valhalla1.openstreetmap.de/route?json=' + encodeURIComponent(JSON.stringify({ locations: pts.map(p => ({ lat: p[0], lon: p[1] })), costing: 'auto' })), {}, 16000); return { pts: j.trip.legs.flatMap(l => poly6(l.shape)), km: j.trip.summary.length, min: j.trip.summary.time / 60 }; };
    let err; for (const f of [osrm('https://router.project-osrm.org'), osrm('https://routing.openstreetmap.de/routed-car'), valh]) { try { return await f(); } catch (e) { err = e; } } throw err;
  }

  /* ---------- точки вдоль дороги ---------- */
  const FOOD = '[amenity~"^(restaurant|cafe|fast_food|food_court)$"]';
  const OV = ['https://overpass-api.de/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter', 'https://overpass.private.coffee/api/interpreter'];
  function query(line, side, cats) {
    const ar = `(around:${Math.round(side * 1000 + 300)},${line.map(c => c[0].toFixed(4) + ',' + c[1].toFixed(4)).join(',')})`; let q = '';
    if (cats.cafe) q += `nwr${ar}${FOOD}["diet:halal"~"yes|only"];nwr${ar}${FOOD}[cuisine~"halal|uzbek|turkish|tatar|kebab|shawarma|shaurma|doner|arab|lebanese|caucasian|azerbaijani|tajik|kazakh",i];nwr${ar}${FOOD}[name~"хал[яа]л|halal|helal|хәләл|чайхан|д[оеёө]нер|doner|döner|шаурм|шаверм|кебаб|плов|лагман",i];`;
    if (cats.fuel) q += `nwr${ar}[amenity=fuel];`; if (cats.mosque) q += `nwr${ar}[amenity=place_of_worship][religion=muslim];`;
    return `[out:json][timeout:25];(${q});out center tags;`;
  }
  async function overpass(q, start = 0) { let err; for (let i = 0; i < OV.length; i++) { try { const j = await get(OV[(i + start) % OV.length], { method: 'POST', body: new URLSearchParams({ data: q }) }, 28000); if (j.remark && /error|timed out/i.test(j.remark)) throw new Error(j.remark); return j.elements || []; } catch (e) { err = e; } } throw err; }
  const NET = [['luk', /лукойл|lukoil/i], ['tat', /татнефть|tatneft/i], ['ros', /роснефть|rosneft|(?:^|[\s«"])тнк(?:$|[\s»"-])|башнефть/i], ['gaz', /газпром|gazprom/i]];
  const net = s => (NET.find(n => n[1].test(s)) || ['other'])[0];
  const RU = { Mo: 'пн', Tu: 'вт', We: 'ср', Th: 'чт', Fr: 'пт', Sa: 'сб', Su: 'вс', PH: 'праздники', off: 'выходной' };
  const hours = h => !h ? '' : /^24\/7$/.test(h.trim()) ? 'круглосуточно' : h.replace(/\b(Mo|Tu|We|Th|Fr|Sa|Su|PH|off)\b/g, m => RU[m]).replace(/;\s*/g, '; ').replace(/^пн-вс /, '');
  function item(e) {
    const t = e.tags || {}, c = pair(e.lat ?? e.center?.lat, e.lon ?? e.center?.lon); if (!c || t['disused:amenity'] || t.abandoned === 'yes') return null;
    const cat = t.amenity === 'fuel' ? 'fuel' : t.amenity === 'place_of_worship' ? 'mosque' : 'cafe', brand = [t.brand, t.operator, t.name].filter(Boolean).join(' ');
    if (cat === 'cafe' && (t['diet:halal'] === 'no' || !t.name)) return null;
    const name = t['name:ru'] || t.name || t.brand || (cat === 'fuel' ? 'АЗС без названия' : 'Мечеть');
    return { id: e.type[0] + e.id, cat, name, lat: c[0], lon: c[1], addr: [t['addr:city'] || t['addr:place'], t['addr:street'], t['addr:housenumber']].filter(Boolean).join(', '), phone: (t.phone || t['contact:phone'] || t['contact:mobile'] || '').split(';')[0].trim(), hours: hours(t.opening_hours), net: cat === 'fuel' ? net(brand) : null, ...(cat === 'cafe' ? /хал[яа]л|halal|helal|хәләл/i.test(t.name) ? { hal: 'y', src: 'в названии' } : /^(yes|only)$/.test(t['diet:halal'] || '') || /halal/i.test(t.cuisine || '') ? { hal: 'y', src: 'по базе карт' } : { hal: 'q' } : { hal: '' }) };
  }
  function place(els, line, o) {
    const l = els.map(item).filter(Boolean).map(p => { const r = project(line, [p.lat, p.lon], o.start); return { ...p, along: r.along, side: r.side }; }).filter(p => p.side <= o.side && p.along >= o.start && p.along <= o.end && !(p.along < o.start + .1 && p.side > .4)).sort((a, b) => a.along - b.along);
    const out = []; for (const p of l) { const same = out.find(x => x.cat === p.cat && (x.id === p.id || km([x.lat, x.lon], [p.lat, p.lon]) < (x.name === p.name ? .15 : .04))); if (!same) out.push(p); else if (!same.phone && p.phone) same.phone = p.phone; } return out;
  }
  /* поиск кусками по 100 км, по два сразу — так сервер не отказывает; onPart — показать уже найденное */
  async function along(line, o, onPart) {
    const parts = []; for (let a = o.start; a < o.end - .1; a += 100) parts.push([a, Math.min(o.end, a + 100)]);
    const all = []; let fail = 0, next = 0;
    const work = async w => { while (next < parts.length) { const [a, b] = parts[next++]; try { all.push(...await overpass(query(simplify(cut(line, a, b), .25), o.side, o.cats), w)); onPart && onPart(place(all, line, o)); } catch (e) { fail++; } } };
    await Promise.all([work(0), work(1)]); if (fail === parts.length) throw new Error('поиск не отвечает'); return { list: place(all, line, o), fail, parts: parts.length };
  }
  /* заправка: хватит ли запаса хода до своих сетей. pts — заправки с along, cur — где мы, end — докуда искали */
  function fuel(pts, cur, end, range, mine) {
    const f = pts.filter(p => p.cat === 'fuel' && p.along >= cur), my = f.filter(p => mine.includes(p.net)), lim = cur + range, seen = Math.min(range, end - cur), d = p => Math.round(p.along - cur);
    const inr = my.filter(p => p.along <= lim), last = inr[inr.length - 1];
    if (!inr.length) { const o = f.find(p => p.along <= lim); return { s: 'red', near: o || null, km: Math.round(seen), at: o ? d(o) : null }; }
    const nx = my.find(p => p.along > lim); return lim < end ? { s: 'last', p: last, at: d(last), next: nx ? d(nx) : null } : { s: 'ok', p: inr[0], at: d(inr[0]) };
  }
  return { fuel, km, seg, simplify, measure, project, cut, parse, geocode, route, query, along, place, item, net, hours };
})();
if (typeof module !== 'undefined') module.exports = Marshrut;
