/* Общие мелочи: формат чисел и дат, значки, кружки, окно, подсказка */
const K = window.K = { sections: [], acts: {}, inputs: {}, st: {} };

K.$ = (s, r = document) => r.querySelector(s);
K.$$ = (s, r = document) => [...r.querySelectorAll(s)];
K.esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
/* текст из данных: числа не отрываются от ₽ и единиц */
K.txt = s => K.esc(s).replace(/(\d) (?=₽|%|г\b|кг|\d{3})/g, '$1\u00a0');
K.cap = s => { const t = String(s ?? ''); return t.charAt(0).toUpperCase() + t.slice(1); };
/* длинное поручение — одной строкой: первая строка без пустых вставок {…}, обрыв по слову; «— 3 раза» в конце остаётся */
K.brief = (s, n = 90) => {
  const all = String(s ?? '').trim(), tail = all.match(/ — \d+ раза?$/)?.[0] || '';
  const t = all.slice(0, all.length - tail.length).replace(/\{[^}]*\}\s*[—–-]?\s*/g, '').split('\n')[0].trim();
  if (t.length <= n) return t + tail;
  const c = t.slice(0, n); return c.slice(0, Math.max(c.lastIndexOf(' '), n / 2)).replace(/[\s,;:.—–-]+$/, '') + '…' + tail;
};
K.has = v => v !== null && v !== undefined && v !== '' && !(typeof v === 'number' && isNaN(v));
K.ND = '<span class="nd">нет данных</span>';

K.num = (n, d = 0) => Number(n).toLocaleString('ru-RU', { maximumFractionDigits: d }).replace('-', '−');
K.rub = (n, d = 0) => K.has(n) ? K.num(n, d) + '\u00a0₽' : K.ND;
K.pct = (x, d = 0) => K.has(x) ? K.num(x * 100, d) + '\u00a0%' : K.ND;
K.signPct = (x, d = 1) => {
  if (!K.has(x)) return K.ND;
  const v = Math.round(x * 100 * 10 ** d) / 10 ** d;
  return (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toLocaleString('ru-RU', { minimumFractionDigits: v ? d : 0, maximumFractionDigits: d }) + '\u00a0%';
};
K.signRub = (n, d = 0) => (n > 0 ? '+' : '') + K.num(n, d) + '\u00a0₽';
K.plural = (n, f) => {
  const a = Math.abs(n) % 100, b = a % 10;
  return f[a > 10 && a < 20 ? 2 : b === 1 ? 0 : b > 1 && b < 5 ? 1 : 2];
};
K.count = (n, f) => K.num(n) + '\u00a0' + K.plural(n, f);
K.BL = ['блюдо', 'блюда', 'блюд'];

const MES = ['январь', 'февраль', 'март', 'апрель', 'май', 'июнь', 'июль', 'август', 'сентябрь', 'октябрь', 'ноябрь', 'декабрь'];
const MES3 = ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
const MESR = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
K.now = () => new Date();
K.iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
K.parse = s => { const [y, m, d] = String(s).slice(0, 10).split('-').map(Number); return new Date(y, m - 1, d || 1); };
K.day = s => { if (!K.has(s)) return K.ND; const d = K.parse(s); return `${d.getDate()}\u00a0${MES3[d.getMonth()]}` + (d.getFullYear() !== K.now().getFullYear() ? `\u00a0${d.getFullYear()}` : ''); };
K.dayLong = s => { const d = K.parse(s); return `${d.getDate()} ${MESR[d.getMonth()]}`; };
K.month = (s, year) => { const [y, m] = s.split('-').map(Number); return MES[m - 1] + (year || y !== K.now().getFullYear() ? ' ' + y : ''); };
K.month3 = s => { const m = +s.split('-')[1]; return m === 5 ? 'май' : MES3[m - 1]; };
/* время всегда московское, где бы ни открыли сайт */
K.stamp = s => { const d = new Date(s); return isNaN(d) ? '' : d.toLocaleString('ru-RU', { timeZone: 'Europe/Moscow', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).replace('.', ''); };
K.daysAgo = s => Math.round((K.parse(K.iso(K.now())) - K.parse(s)) / 864e5);
K.span = (a, b) => {
  if (!a || !b) return 'период не указан';
  const x = K.parse(a), y = K.parse(b);
  return x.getMonth() === y.getMonth() ? `${x.getDate()}–${y.getDate()} ${MES3[y.getMonth()]}` : `${x.getDate()} ${MES3[x.getMonth()]} – ${y.getDate()} ${MES3[y.getMonth()]}`;
};

/* целые месяцы — словами: «сентябрь», «август – октябрь»; остальное — числами */
K.perName = (a, b) => {
  const x = K.parse(a), y = K.parse(b), m = d => K.month(K.iso(d).slice(0, 7));
  if (x.getDate() !== 1 || new Date(y.getFullYear(), y.getMonth() + 1, 0).getDate() !== y.getDate()) return K.span(a, b);
  return m(x) === m(y) ? m(x) : `${m(x)} – ${m(y)}`;
};

/* значки — линии 24×24 */
const P = {
  home: '<path d="M4 11.2 12 4l8 7.2V20a1 1 0 0 1-1 1h-4.5v-6h-5v6H5a1 1 0 0 1-1-1z"/>',
  list: '<path d="M9 6h11M9 12h11M9 18h11"/><path d="M4.5 6h.01M4.5 12h.01M4.5 18h.01" stroke-width="3"/>',
  box: '<path d="m12 3 8 4.5v9L12 21l-8-4.5v-9z"/><path d="m4 7.5 8 4.5 8-4.5M12 12v9"/>',
  bars: '<path d="M5 20v-5M10 20v-9M15 20v-7M20 20V5"/>',
  dots: '<path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="3.4"/>',
  trend: '<path d="m3 17 6-6 4 4 8-8"/><path d="M15 7h6v6"/>',
  coins: '<circle cx="9" cy="9" r="6"/><path d="M15.5 9.3a6 6 0 1 1-6.2 6.2"/><path d="M9 6.5v5"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.5-3.6 3-5.5 6.500-5.500s6 1.900 6.500 5.500"/><path d="M16 4.800a3.500 3.500 0 0 1 0 6.400M18 14.900c2 .7 3.200 2.400 3.500 5.100"/>',
  wrench: '<path d="M14.500 6.500a4.500 4.500 0 0 1 5.700-4.300l-2.900 2.900.4 2.200 2.200.4L22.500 5a4.500 4.500 0 0 1-6 5.500L8 19a2.100 2.100 0 0 1-3-3l8.500-8.500z" transform="translate(-1.500 1)"/>',
  note: '<path d="M5 4h14a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1h-7l-5 4v-4H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1z"/><path d="M8 9h8M8 12.500h5"/>',
  refresh: '<path d="M20 11a8 8 0 0 0-14.300-4L4 9M4 4v5h5M4 13a8 8 0 0 0 14.300 4l1.700-2M20 20v-5h-5"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.500v2M12 19.500v2M2.500 12h2M19.500 12h2M5.300 5.300l1.400 1.400M17.300 17.300l1.400 1.400M18.700 5.300l-1.400 1.400M6.700 17.300l-1.400 1.400"/>',
  moon: '<path d="M20 14.500A8.500 8.500 0 0 1 9.500 4a8.500 8.500 0 1 0 10.500 10.500z"/>',
  search: '<circle cx="11" cy="11" r="6.500"/><path d="m16 16 4.500 4.500"/>',
  print: '<path d="M7 8V3h10v5M7 17H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1h16a1 1 0 0 1 1 1v7a1 1 0 0 1-1 1h-3"/><path d="M7 14h10v7H7z"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  back: '<path d="M20 12H5M11 5.500 4.500 12l6.500 6.500"/>',
  right: '<path d="M4 12h15M13 5.500l6.500 6.500-6.500 6.500"/>',
  copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15H4V5a1 1 0 0 1 1-1h10v1"/>',
  check: '<path d="m5 12.500 4.500 4.500L19 7.500"/>',
  clock: '<circle cx="12" cy="12" r="8.500"/><path d="M12 7v5l3.500 2"/>',
  q: '<path d="M9 9.200a3 3 0 1 1 4.500 2.600c-1 .6-1.500 1.200-1.500 2.400"/><path d="M12 17.800h.01" stroke-width="3"/>',
  camera: '<path d="M4 8h3.500L9 5.500h6L16.500 8H20a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13" r="3.500"/>',
  plate: '<path d="M3 17c0 1.700 4 3 9 3s9-1.300 9-3-4-3-9-3-9 1.300-9 3z"/><path d="M6 10.500c0 1.100 2.700 2 6 2s6-.9 6-2-2.700-2-6-2-6 .9-6 2zM8.500 5c0 .7 1.600 1.200 3.500 1.200s3.500-.5 3.500-1.200-1.600-1.200-3.500-1.200S8.500 4.300 8.500 5z"/>',
  calm: '<path d="M3 9c3-3 6-3 9 0s6 3 9 0M3 15c3-3 6-3 9 0s6 3 9 0"/>',
  phone: '<rect x="6.500" y="2.500" width="11" height="19" rx="2.500"/><path d="M12 7v6.500M9.200 11l2.800 2.800 2.800-2.800M10.500 18.300h3"/>',
  eye: '<path d="M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12z"/><circle cx="12" cy="12" r="3"/>',
  exit: '<path d="M10 4H5a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h5"/><path d="M10 12h10M16 7.500l4.500 4.500-4.500 4.500"/>',
  cart: '<path d="M3 4.500h2.300L7.600 15.500h10.200L20 8H6.200"/><circle cx="9" cy="19.500" r="1.300"/><circle cx="16.500" cy="19.500" r="1.300"/>',
  film: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m10 9.500 5 2.500-5 2.500z"/>',
  file: '<path d="M6 3h8l5 5v12a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z"/><path d="M14 3v5h5M8.500 13h7M8.500 16.500h7"/>',
  price: '<path d="M12.500 3.500H20.500V11.500l-8.600 8.600a1.600 1.600 0 0 1-2.300 0l-5.700-5.700a1.600 1.600 0 0 1 0-2.300z"/><path d="M16.500 7.500h.01" stroke-width="3"/>',
  help: '<circle cx="12" cy="12" r="9.500"/><path d="M9.600 9.700a2.500 2.500 0 1 1 3.700 2.200c-.9.500-1.300 1-1.300 1.900"/><path d="M12 16.700h.01" stroke-width="2.600"/>',
  way: '<circle cx="6" cy="18.5" r="2.5"/><path d="M8.5 18.5H16a3.5 3.5 0 0 0 0-7H8a3.5 3.5 0 0 1 0-7h8M13.5 2 16 4.5 13.5 7"/>',
  out: '<path d="M14 4h6v6M20 4l-9 9"/><path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
  up: '<path d="m6 14.500 6-6 6 6"/>', down: '<path d="m6 9.500 6 6 6-6"/>',
  image: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="8.500" cy="10" r="1.500"/><path d="m4 17 5-4 3.500 2.500L16 12l5 4"/>',
  shop: '<path d="M4 9.500V20h16V9.500M3 9l2-5h14l2 5c0 1.500-1.200 2.500-3 2.500S15 10.500 15 9c0 1.500-1.200 2.500-3 2.500S9 10.500 9 9c0 1.500-1.200 2.500-3 2.500S3 10.500 3 9z"/><path d="M10 20v-5h4v5"/>',
  idea: '<path d="M9 17.500h6M10 20.500h4"/><path d="M8.700 14.500A6 6 0 1 1 15.300 14.500c-.5.400-.8.900-.8 1.500v1.500h-5V16c0-.6-.3-1.100-.8-1.500z"/>',
  crescent: '<path d="M17.500 16.500A7.500 7.500 0 1 1 13 4.200a6.200 6.200 0 1 0 4.500 12.300z"/><path d="m18 5.200.9 1.900 2.100.3-1.500 1.500.3 2.100-1.800-1-1.900 1 .4-2.100-1.500-1.500 2.100-.3z"/>',
  calc: '<rect x="4.500" y="3" width="15" height="18" rx="2.500"/><path d="M8 7h8v3.500H8zM8.500 14h.01M12 14h.01M15.500 14h.01M8.500 17.500h.01M12 17.500h.01M15.500 17.500h.01"/>',
  pot: '<path d="M5 10h14v7a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3zM2.500 12.500H5M19 12.500h2.500M4 10h16"/><path d="M9 7c-1-1 1-2 0-3.500M13.500 7c-1-1 1-2 0-3.500"/>', plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>', again: '<path d="M4.500 12a7.500 7.500 0 1 0 2.500-5.600L4.500 9M4.500 4v5h5"/>',
  sprout: '<path d="M12 21v-9"/><path d="M12 14.5c0-4-2.800-6.500-8-6.500 0 4.200 3 6.500 8 6.500zM12 11.500c0-4.200 2.800-7 8-7 0 4.500-3 7-8 7z"/>', aim: '<circle cx="12" cy="12" r="8.500"/><circle cx="12" cy="12" r="4"/><path d="M12 12h.01" stroke-width="3"/>',
  flag: '<path d="M6 21V4h11l-2 4 2 4H6"/>', bang: '<path d="M12 4.500v9.500"/><path d="M12 19h.01" stroke-width="3"/>',
  prev: '<path d="m14.500 6-6 6 6 6"/>', next: '<path d="m9.500 6 6 6-6 6"/>',
};
K.ic = (n, cls = '') => `<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true">${P[n] || ''}</svg>`;

/* кухни и цвета блюда: цвет приходит в данных, здесь только слова и значки к нему */
K.KUH = { sady: 'Сады', ashhana: 'Ашхана' };
K.COL = {
  zelyonyi: { t: 'готово', full: 'Веса сошлись, повар проверил', i: 'check' },
  zhyoltyi: { t: 'ждёт повара', full: 'Считается, повар не проверил', i: 'clock' },
  krasnyi: { t: 'не хватает данных', full: 'Не хватает цены или заготовки', i: 'q' },
  seryi: { t: 'нет калькуляции', full: 'Калькуляции пока нет', i: 'x' },
};
K.chip = c => { const k = K.COL[c]; return k ? `<span class="chip c-${c}">${K.ic(k.i)}<span>${k.t}</span></span>` : K.ND; };

/* кружок готовности: зелёная дуга, пустая часть серая */
K.ring = (n, total, { label = '', sub = '', cls = '', big = '' } = {}) => {
  const r = 44, c = 2 * Math.PI * r, share = total ? Math.min(1, n / total) : 0;
  const arc = share ? Math.max(share * c, .01) : 0;
  const name = `${label ? label + ': ' : ''}${n} из ${total}`;
  return `<span class="ring ${cls} ${share >= 1 ? 'full' : ''}" role="img" aria-label="${K.esc(name)}">
    <svg viewBox="0 0 100 100" aria-hidden="true"><circle class="tr" cx="50" cy="50" r="${r}"/>
    ${arc ? `<circle class="ar" cx="50" cy="50" r="${r}" stroke-dasharray="${arc.toFixed(2)} ${c.toFixed(2)}" style="--c:${c.toFixed(2)}"/>` : ''}</svg>
    <span class="ring-t" aria-hidden="true">${label ? `<i>${K.esc(label)}</i>` : ''}<b>${big || `${K.num(n)} из ${K.num(total)}`}</b>${sub ? `<small>${sub}</small>` : ''}</span></span>`;
};

/* изменение цены: стрелка + число, цвет только помогает */
K.delta = (x, d = 1) => {
  if (!K.has(x)) return K.ND;
  const v = Math.round(x * 1000) / 1000;
  const k = v > 0 ? 'up' : v < 0 ? 'down' : 'same';
  return `<span class="delta ${k}">${{ up: '↑', down: '↓', same: '=' }[k]} ${v === 0 ? 'так же' : (Math.abs(v) * 100).toLocaleString('ru-RU', { minimumFractionDigits: d, maximumFractionDigits: d }) + '\u00a0%'}</span>`;
};

K.empty = (t, s = '') => `<div class="empty"><b>${t}</b>${s ? `<p>${s}</p>` : ''}</div>`;
K.seg = (act, items, cur) => `<div class="seg" role="group">${items.map(([v, t]) => `<button type="button" data-act="${act}" data-v="${K.esc(v)}" aria-pressed="${v === cur}">${t}</button>`).join('')}</div>`;
K.select = (inp, items, cur, label) => `<label class="sel"><span>${label}</span><select data-input="${inp}">${items.map(([v, t]) => `<option value="${K.esc(v)}" ${v === cur ? 'selected' : ''}>${K.esc(t)}</option>`).join('')}</select></label>`;
K.searchBox = (inp, val, ph) => `<label class="search">${K.ic('search')}<input type="search" data-input="${inp}" value="${K.esc(val)}" placeholder="${ph}" aria-label="${ph}" autocomplete="off"></label>`;
K.match = (text, q) => { const n = s => s.toLowerCase().replace(/ё/g, 'е'); const t = n(text); return n(q).split(/\s+/).filter(Boolean).every(w => t.includes(w.length > 3 ? w.replace(/[аеиоуыэюяйь]{1,2}$/, '') : w)); }; // окончание не мешает: «рыба» находит «из рыбы»

/* сортировка таблиц нажатием на заголовок; пустые значения всегда внизу */
K.sorter = (rows, get, dir) => [...rows].sort((a, b) => {
  const x = get(a), y = get(b), nx = !K.has(x), ny = !K.has(y);
  if (nx || ny) return nx - ny;
  return (typeof x === 'string' ? x.localeCompare(y, 'ru') : x - y) * dir;
});
K.th = (act, st, key, t, cls = '') => {
  const on = st.sort === key;
  return `<th class="${cls}" aria-sort="${on ? (st.dir > 0 ? 'ascending' : 'descending') : 'none'}"><button type="button" data-act="${act}" data-v="${key}">${t}<i aria-hidden="true">${on ? (st.dir > 0 ? '↑' : '↓') : '↕'}</i></button></th>`;
};
K.toggleSort = (st, key, firstDir = 1) => { if (st.sort === key) st.dir = -st.dir; else { st.sort = key; st.dir = firstDir; } };

K.toast = t => {
  const e = K.$('#toast'); e.textContent = t; e.classList.add('on');
  clearTimeout(K._tt); K._tt = setTimeout(() => e.classList.remove('on'), 3800);
};
K.dialog = html => { const d = K.$('#dlg'); d.innerHTML = html; if (!d.open) d.showModal(); return d; };
/* «Меньше движения»: своя настройка или системная */
K.calm = () => document.documentElement.dataset.calm === '1' || matchMedia('(prefers-reduced-motion: reduce)').matches;
K.closeDialog = () => { const d = K.$('#dlg'); if (d.open) d.close(); };
K.acts['dlg-close'] = K.closeDialog;
K.clip = async v => {
  try { await navigator.clipboard.writeText(v); } catch (e) {
    const t = document.createElement('textarea'); t.value = v; document.body.append(t); t.select(); document.execCommand('copy'); t.remove();
  }
};
K.acts.copy = async el => { await K.clip(el.dataset.v); K.toast('Скопировано: ' + el.dataset.v); };

/* подсказка у графиков: мышь и касание */
(() => {
  const tip = () => K.$('#tip');
  const show = e => {
    const el = e.target.closest?.('[data-tip]'), t = tip();
    if (!el) { t.classList.remove('on'); return; }
    t.textContent = el.dataset.tip; t.classList.add('on');
    const w = t.offsetWidth, h = t.offsetHeight, x = e.clientX, y = e.clientY;
    t.style.left = Math.max(8, Math.min(innerWidth - w - 8, x - w / 2)) + 'px';
    t.style.top = (y - h - 14 < 8 ? y + 18 : y - h - 14) + 'px';
  };
  document.addEventListener('pointermove', show, { passive: true });
  document.addEventListener('pointerdown', show, { passive: true });
  document.addEventListener('scroll', () => tip()?.classList.remove('on'), { passive: true, capture: true });
})();
