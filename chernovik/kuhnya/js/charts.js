/* Графики рисуются по ширине места: <div data-chart="имя"></div>, рисунок — функция ширины */
K.charts = {};
K.chart = (name, draw) => { K.charts[name] = draw; return `<div class="chart" data-chart="${name}"></div>`; };
K.drawCharts = root => K.$$('[data-chart]', root).forEach(el => {
  const w = Math.floor(el.clientWidth), f = K.charts[el.dataset.chart];
  if (!w || !f || el._w === w) return;
  el._w = w; el.innerHTML = f(w); K._ro.observe(el);
});
K._ro = new ResizeObserver(es => es.forEach(({ target: el }) => {
  const w = Math.floor(el.clientWidth), f = K.charts[el.dataset.chart];
  if (w && f && el._w !== w) { el._w = w; el.innerHTML = f(w); }
}));

/* круглые деления оси */
K.ticks = (lo, hi, n = 4) => {
  if (lo === hi) { lo -= Math.abs(lo) * .1 || 1; hi += Math.abs(hi) * .1 || 1; }
  const raw = (hi - lo) / n, p = 10 ** Math.floor(Math.log10(raw)), s = [1, 2, 2.5, 5, 10].map(k => k * p).find(k => k >= raw);
  const a = Math.floor(lo / s) * s, out = [];
  for (let v = a; v < hi + s * .999; v += s) out.push(+v.toFixed(6));
  return out;
};

/* линия цены: pts = [{x: дата ISO, y, tip}] — по оси X настоящее время */
K.line = (w, pts, { h = 190, unit = ' ₽' } = {}) => {
  const L = 48, R = 14, T = 14, B = 26, ys = pts.map(p => p.y), tk = K.ticks(Math.min(...ys), Math.max(...ys), 3);
  const lo = tk[0], hi = tk[tk.length - 1], xs = pts.map(p => +K.parse(p.x)), x0 = Math.min(...xs), x1 = Math.max(...xs);
  const X = v => x1 === x0 ? (L + w - R) / 2 : L + (v - x0) / (x1 - x0) * (w - L - R), Y = v => T + (hi - v) / (hi - lo) * (h - T - B);
  const q = pts.map((p, i) => [X(xs[i]), Y(p.y)]);
  const d = q.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('');
  const last = q.length - 1;
  let lab = '', prev = -99;
  pts.forEach((p, i) => { const x = q[i][0]; if (x - prev > 62 && (i === last || q[last][0] - x > 62)) { prev = x; lab += `<text class="ax" x="${x}" y="${h - 6}" text-anchor="${i === 0 && last ? 'start' : i === last && last ? 'end' : 'middle'}">${K.day(p.x)}</text>`; } });
  return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="Линия цены: от ${K.num(pts[0].y, 2)} до ${K.num(pts[last].y, 2)}${unit}">
    ${tk.map(v => `<line class="gr" x1="${L}" x2="${w - R}" y1="${Y(v)}" y2="${Y(v)}"/><text class="ax" x="${L - 8}" y="${Y(v) + 4}" text-anchor="end">${K.num(v, 1)}</text>`).join('')}
    ${last ? `<path class="wash" d="${d}L${q[last][0].toFixed(1)} ${h - B}L${q[0][0].toFixed(1)} ${h - B}Z"/><path class="ln" d="${d}"/>` : ''}
    ${lab}
    ${q.map((p, i) => {
    const a = i ? (q[i - 1][0] + p[0]) / 2 : 0, b = i < last ? (p[0] + q[i + 1][0]) / 2 : w;
    return `<g class="pt ${i === last ? 'end' : ''}"><rect class="hit" x="${a}" y="0" width="${Math.max(1, b - a)}" height="${h}" data-tip="${K.esc(pts[i].tip)}"/><line class="cross" x1="${p[0]}" x2="${p[0]}" y1="${T}" y2="${h - B}"/><circle cx="${p[0]}" cy="${p[1]}" r="4.500"/></g>`;
  }).join('')}</svg>`;
};

/* столбики роста по месяцам: rows = [{t, y|null, tip}] в долях */
K.columns = (w, rows, { h = 200 } = {}) => {
  const L = 44, R = 8, T = 22, B = 28, vals = rows.map(r => r.y).filter(K.has).map(v => v * 100);
  const tk = K.ticks(Math.min(0, ...vals), Math.max(0, ...vals), 3), lo = tk[0], hi = tk[tk.length - 1];
  const Y = v => T + (hi - v) / (hi - lo) * (h - T - B), step = (w - L - R) / rows.length, bw = Math.min(24, step * .55), z = Y(0);
  return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="Рост цен по месяцам">
    ${tk.map(v => `<line class="${v === 0 ? 'base' : 'gr'}" x1="${L}" x2="${w - R}" y1="${Y(v)}" y2="${Y(v)}"/><text class="ax" x="${L - 8}" y="${Y(v) + 4}" text-anchor="end">${K.num(v, 1)}%</text>`).join('')}
    ${rows.map((r, i) => {
    const cx = L + step * (i + .5), x = cx - bw / 2;
    let bar = `<text class="ax" x="${cx}" y="${z - 8}" text-anchor="middle">—</text>`;
    if (K.has(r.y)) {
      const y = Y(r.y * 100), hh = Math.abs(y - z), k = Math.min(4, hh), up = r.y >= 0;
      const p = up ? `M${x} ${z}V${y + k}Q${x} ${y} ${x + k} ${y}H${x + bw - k}Q${x + bw} ${y} ${x + bw} ${y + k}V${z}Z`
        : `M${x} ${z}V${y - k}Q${x} ${y} ${x + k} ${y}H${x + bw - k}Q${x + bw} ${y} ${x + bw} ${y - k}V${z}Z`;
      bar = `<path class="col ${up ? '' : 'neg'}" d="${p}"/><text class="vl" x="${cx}" y="${up ? y - 6 : y + 15}" text-anchor="middle">${K.signPct(r.y)}</text>`;
    }
    return `<g class="cl">${bar}<text class="ax" x="${cx}" y="${h - 8}" text-anchor="middle">${r.t}</text><rect class="hit" x="${cx - step / 2}" y="0" width="${step}" height="${h}" data-tip="${K.esc(r.tip)}"/></g>`;
  }).join('')}</svg>`;
};

/* состав блюда кругом: parts = [{t, v}], до 6 продуктов + «остальное» */
K.donut = (parts, center) => {
  const sum = parts.reduce((s, p) => s + p.v, 0), r = 40, c = 2 * Math.PI * r, gap = parts.length > 1 ? 1.6 : 0;
  let off = 0;
  return `<div class="donut" role="img" aria-label="Состав: ${K.esc(parts.map(p => `${p.t} ${K.num(p.v, 1)} ₽`).join(', '))}"><svg viewBox="0 0 100 100">${parts.map((p, i) => {
    const len = p.v / sum * c, s = `<circle class="s${p.rest ? 'x' : i + 1}" cx="50" cy="50" r="${r}" stroke-dasharray="${Math.max(.4, len - gap).toFixed(2)} ${c.toFixed(2)}" stroke-dashoffset="${(-off).toFixed(2)}" data-tip="${K.esc(`${p.t}: ${K.num(p.v, 1)} ₽ · ${K.num(p.v / sum * 100)} %`)}"/>`;
    off += len; return s;
  }).join('')}</svg><span class="donut-t">${center}</span></div>`;
};

/* полоски: rows = [{t, v, val, tip, act}] — подпись, полоска, число */
K.hbars = (rows, { act = '' } = {}) => {
  const max = Math.max(...rows.map(r => Math.abs(r.v)), 1e-9);
  return `<div class="hbars">${rows.map(r => {
    const w = (Math.abs(r.v) / max * 100).toFixed(1), tag = act ? 'button' : 'div';
    return `<${tag} class="hb ${r.on ? 'on' : ''}" ${act ? `type="button" data-act="${act}" data-v="${K.esc(r.key)}" aria-pressed="${!!r.on}"` : ''} ${r.tip ? `data-tip="${K.esc(r.tip)}"` : ''}><span class="hb-t">${K.esc(r.t)}</span><span class="hb-b"><i class="${r.v < 0 ? 'neg' : ''}" style="width:${w}%"></i></span><span class="hb-v">${r.val}</span></${tag}>`;
  }).join('')}</div>`;
};
