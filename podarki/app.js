'use strict';
/* Новогодние подарки — сайт для троих: кто что дарит, кому, сколько купить.
   Данные: Google-таблица через Apps Script (config.js). Без адреса — демо на этом устройстве. */

const VERSION = '2026.12.13-0811';
const API = (window.PODARKI_CONFIG && window.PODARKI_CONFIG.api) || '';
const LS_KEY = API ? 'podarki.v1' : 'podarki.demo.v1';

/* ---------- справочники ---------- */
const GROUPS = [
  { id: 'ours', name: 'Наши дети', gift: 'useful' },
  { id: 'emp_kid', name: 'Дети сотрудников', gift: 'sweet' },
  { id: 'emp', name: 'Сотрудники', gift: 'sweet' },
  { id: 'rel', name: 'Родственники', gift: 'sweet' },
  { id: 'other', name: 'Другие', gift: 'sweet' },
];
const STATUSES = [
  { id: 'idea', name: 'Предложено', icon: '💡' },
  { id: 'ok', name: 'Согласовано', icon: '✅' },
  { id: 'ordered', name: 'Заказано', icon: '🛒' },
  { id: 'arrived', name: 'Пришло', icon: '📦' },
];
const CATS = [
  { id: 'sweet', name: 'Сладкое', icon: '🍬' },
  { id: 'useful', name: 'Полезное', icon: '🎁' },
  { id: 'other', name: 'Другое', icon: '✨' },
];
const UNITS = ['шт', 'уп', 'коробка', 'кг', 'набор'];
const OCCASIONS = [
  { id: 'ng', name: 'Новый год', emoji: '🎄' },
  { id: 'uraza', name: 'Ураза-байрам', emoji: '🌙' },
  { id: 'kurban', name: 'Курбан-байрам', emoji: '🕌' },
  { id: 'mar8', name: '8 Марта', emoji: '🌷' },
  { id: 'feb23', name: '23 Февраля', emoji: '🎖️' },
  { id: 'bday', name: 'День рождения', emoji: '🎂' },
  { id: 'other', name: 'Другое', emoji: '🎁' },
];
const ADMIN = 'ilnur';
// семьи (Ильнур 11.12): порядок показа; остальные — по алфавиту, люди без семьи — по старым группам
const FAMILY_ORDER = ['Бабай и Гузалия', 'Ильнур и Гузель', 'Мансур и Айша', 'Джихад и Алина', 'Ибрагим и Инзира', 'Дети сотрудников кафе'];
const PARSE_LIMIT = 20;  // разборов Claude в сутки на человека (Ильнур 13.12: 20; Ильнуру — без ограничения)
function groupKey(p) { return p.family ? 'f:' + p.family : 'g:' + (p.group || 'other'); }
function groupsOf(ps) {
  const map = new Map();
  for (const p of ps) { const k = groupKey(p); if (!map.has(k)) map.set(k, []); map.get(k).push(p); }
  const rank = k => { const i = FAMILY_ORDER.indexOf(k.slice(2)); return i < 0 ? 99 : i; };
  const fams = [...map.keys()].filter(k => k.startsWith('f:')).sort((a, b) => rank(a) - rank(b) || a.localeCompare(b, 'ru'));
  const gs = GROUPS.map(g => 'g:' + g.id).filter(k => map.has(k));
  const adult = p => (p.age ? num(p.age) >= 18 : !/^(сын|дочь|реб)/i.test(p.parent || '')) ? 1 : 0;   // без возраста: «сын/дочь …» — ребёнок
  return fams.concat(gs).map(k => {
    const people = map.get(k).slice().sort((a, b) => adult(b) - adult(a) || num(b.age) - num(a.age) || (a.name || '').localeCompare(b.name || '', 'ru'));
    const ad = people.filter(adult).length, kids = people.length - ad;
    return { key: k, name: k.startsWith('f:') ? k.slice(2) : (GROUPS.find(g => 'g:' + g.id === k) || {}).name,
      sub: k.startsWith('f:') ? [ad ? ad + ' ' + plural(ad, 'взрослый', 'взрослых', 'взрослых') : '', kids ? kids + ' ' + plural(kids, 'ребёнок', 'ребёнка', 'детей') : ''].filter(Boolean).join(' + ') : '', people };
  });
}
function familiesList() {
  const f = new Set(FAMILY_ORDER); X().people.forEach(p => p.family && f.add(p.family));
  return `<datalist id="families">${[...f].map(x => `<option value="${esc(x)}">`).join('')}</datalist>`;
}
const FAMILY = ['wife', 'ilnur', 'sister'];
function defaultLists() {
  const y = seasonNow();
  return [
    { id: 'list_fam_ng_' + y, kind: 'list', name: 'Новый год ' + y + ' · семья', occasion: 'ng', year: y, members: FAMILY.slice(), owner: ADMIN, created: 1 },
    { id: 'list_fam_uraza_' + y, kind: 'list', name: 'Ураза-байрам ' + y + ' · семья', occasion: 'uraza', year: y, members: FAMILY.slice(), owner: ADMIN, created: 2 },
    { id: 'list_ilnur_ng_' + y, kind: 'list', name: 'Новый год ' + y + ' · мои', occasion: 'ng', year: y, members: [ADMIN], owner: ADMIN, created: 3 },
  ];
}
// старые записи «по годам» (до списков) → в семейный список Нового года того же года
function normalizeLegacy(records) {
  for (const r of Object.values(records)) {
    if (!r || r.list || !r.year || !['person', 'item', 'set', 'line', 'vote', 'comment', 'season'].includes(r.kind)) continue;
    const lid = 'list_fam_ng_' + r.year;
    r.list = lid;
    if (!records[lid]) records[lid] = { id: lid, kind: 'list', name: 'Новый год ' + r.year + ' · семья', occasion: 'ng', year: Number(r.year), members: FAMILY.slice(), owner: ADMIN, created: 1 };
  }
  return records;
}
const PLACES = ['Сады', 'Ашхана', 'Автосалон', 'Большое здание'];
const DEFAULT_MEMBERS = [
  { id: 'wife', name: 'Гузель', emoji: '👩' },
  { id: 'ilnur', name: 'Ильнур', emoji: '👨' },
  { id: 'sister', name: 'Айша', emoji: '👧' },
];
const CLAUDE = { id: 'claude', name: 'Claude', emoji: '🧠' };
// что говорит плитка Айши, удирая (по порядку; 10 побегов, на 11-е нажатие — пускает)
const RUN_SAYS = ['😜 Не-а!', '🏃‍♀️ Не поймаешь!', '🙈 Ай, щекотно!', '🕵️‍♀️ А ты точно Айша?', '💃 Сначала станцуй!',
  '🍬 Конфетку дашь — подумаю', '👶 Шестерых догоняешь, а меня — нет!', '🧘‍♀️ Терпение, Айша, терпение…', '🥵 Уф… я устала бегать…', '😮‍💨 Ладно, сдаюсь! Жми ещё раз'];
function confetti() {
  const em = ['🎉', '🍬', '🎁', '✨', '🍭', '🎊', '🧁'];
  for (let i = 0; i < 28; i++) {
    const c = document.createElement('span');
    c.className = 'confetti'; c.textContent = em[i % em.length];
    c.style.left = Math.round(Math.random() * 96) + 'vw';
    c.style.fontSize = Math.round(18 + Math.random() * 20) + 'px';
    c.style.animationDelay = (Math.random() * 0.4).toFixed(2) + 's';
    document.body.appendChild(c);
    setTimeout(() => c.remove(), 2600);
  }
}
const EMO = [
  [/шоколад/i, '🍫'], [/конфет|ассорти|карамел|леденц|мармелад|зефир|пастил|сладк/i, '🍬'],
  [/мандарин|апельсин|фрукт/i, '🍊'], [/печень|пряни|вафл/i, '🍪'], [/книг|энциклопед|сказк/i, '📚'],
  [/конструктор|лего|lego/i, '🧱'], [/опыт|химик|науч|микроскоп|телескоп/i, '🧪'],
  [/скетч|маркер|краск|рисова|карандаш|фломастер|альбом/i, '🎨'], [/пазл/i, '🧩'],
  [/игр[аы]|настольн/i, '🎲'], [/игрушк|мягк|плюш|кукл/i, '🧸'], [/рюкзак|сумк|пенал/i, '🎒'],
  [/мяч|спорт|самокат|ролик|коньк|ледянк|санк/i, '⛸️'], [/чай|кофе/i, '☕'],
  [/носк|шарф|варежк|перчат|шапк|плед|пижам/i, '🧣'], [/наушник|колонк|часы|планшет|робот/i, '🎧'],
  [/пакет|упаковк|коробк|мешок/i, '🎀'],
];

/* ---------- мелочи ---------- */
const $ = (s, el) => (el || document).querySelector(s);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = v => { const n = parseFloat(String(v == null ? '' : v).replace(/\s/g, '').replace(',', '.')); return isFinite(n) ? n : 0; };
const rub = n => Math.round(n || 0).toLocaleString('ru-RU') + ' ₽';
const fmtQty = q => String(Math.round(num(q) * 100) / 100).replace('.', ',');
const uid = p => p + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
function plural(n, a, b, c) { n = Math.abs(Math.round(n)) % 100; const d = n % 10; if (n > 10 && n < 20) return c; if (d > 1 && d < 5) return b; if (d === 1) return a; return c; }
function seasonNow() { const d = new Date(); return d.getMonth() >= 6 ? d.getFullYear() + 1 : d.getFullYear(); }
function hostOf(url) { try { return new URL(url).hostname.replace(/^www\./, ''); } catch (e) { return ''; } }
function shopName(url) {
  const h = hostOf(url);
  const map = [[/wildberries|wb\.ru/, 'Wildberries'], [/ozon/, 'Ozon'], [/market\.yandex|ya\.cc/, 'Яндекс Маркет'],
    [/detmir/, 'Детский мир'], [/megamarket/, 'Мегамаркет'], [/lamoda/, 'Lamoda'], [/aliexpress/, 'AliExpress'],
    [/magnit/, 'Магнит'], [/lenta/, 'Лента'], [/perekrestok/, 'Перекрёсток'], [/vkusvill/, 'ВкусВилл']];
  for (const [re, n] of map) if (re.test(h)) return n;
  return h;
}
function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('show');
  clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), 2600);
}

/* ---------- состояние ---------- */
const S = {
  records: {}, outbox: [], lastSync: 0,
  me: localStorage.getItem('podarki.me') || '',
  pin: localStorage.getItem('podarki.pin') || '',
  list: localStorage.getItem('podarki.list') || '', loginAs: '',
  tab: ({ sets: 'gifts', items: 'gifts', sum: 'home' })[localStorage.getItem('podarki.tab')] || localStorage.getItem('podarki.tab') || 'home', route: null, giftsSeg: '',
  sheet: null, filter: 'all', itemFilter: 'all', q: '', iq: '', pq: '',
  sync: API ? 'idle' : 'local', previewing: {}, collapsed: {},
};
try {
  const saved = JSON.parse(localStorage.getItem(LS_KEY) || '{}');
  S.records = saved.records || {}; S.outbox = saved.outbox || []; S.lastSync = saved.lastSync || 0;
} catch (e) { /* пусто */ }
if (!API) {
  normalizeLegacy(S.records);
  if (!Object.values(S.records).some(r => r.kind === 'list')) defaultLists().forEach(l => { S.records[l.id] = Object.assign(l, { _u: 1 }); });
}

function save() {
  try { localStorage.setItem(LS_KEY, JSON.stringify({ records: S.records, outbox: S.outbox, lastSync: S.lastSync })); }
  catch (e) { toast('Память телефона переполнена'); }
}

let CACHE = null;
function invalidate() { CACHE = null; }
function X() {
  if (CACHE) return CACHE;
  const c = { people: [], items: [], sets: [], lines: [], votes: [], comments: [], seasons: [], setCount: {} };
  const kinds = { person: 'people', item: 'items', set: 'sets', line: 'lines', vote: 'votes', comment: 'comments', season: 'seasons' };
  for (const r of Object.values(S.records)) {
    if (r._del) continue;
    if (!S.list || r.list !== S.list) continue;
    const k = kinds[r.kind]; if (k) c[k].push(r);
  }
  const alive = new Set(c.sets.map(s => s.id));
  for (const p of c.people) if (p.setId && alive.has(p.setId)) c.setCount[p.setId] = (c.setCount[p.setId] || 0) + 1;
  c.people.sort((a, b) => (a.name || '').localeCompare(b.name || '', 'ru'));
  c.items.sort((a, b) => (b.created || 0) - (a.created || 0));
  c.sets.sort((a, b) => (a.created || 0) - (b.created || 0));
  c.comments.sort((a, b) => (a.at || 0) - (b.at || 0));
  return (CACHE = c);
}
const rec = id => { const r = S.records[id]; return r && !r._del ? r : null; };
function members() { const m = rec('members'); return (m && m.list && m.list.length) ? m.list : DEFAULT_MEMBERS; }
function member(id) { return members().find(m => m.id === id) || (id === 'claude' ? CLAUDE : { id, name: id || '?', emoji: '🙂' }); }
function season() { return X().seasons[0] || Object.assign({ id: 'season_' + S.list, kind: 'season', budget: '' }, scope()); }
/* --- списки (праздник + кто видит) --- */
function lists() {
  return Object.values(S.records).filter(r => r.kind === 'list' && !r._del && (r.members || []).includes(S.me))
    .sort((a, b) => (b.year || 0) - (a.year || 0) || (a.created || 0) - (b.created || 0));
}
function curList() { return rec(S.list); }
function ensureList() {
  const ls = lists();
  if (!ls.length) { if (S.list) { S.list = ''; invalidate(); } return null; }
  if (!ls.some(l => l.id === S.list)) {
    const pref = ls.find(l => l.occasion === 'ng' && (l.members || []).length > 1) || ls[0];
    S.list = pref.id; localStorage.setItem('podarki.list', S.list); invalidate();
  }
  return rec(S.list);
}
function occ(id) { return OCCASIONS.find(o => o.id === id) || OCCASIONS[OCCASIONS.length - 1]; }
function listMembers() { const l = curList(); return l ? (l.members || []).map(member) : members(); }
function scope() { const l = curList(); return { list: S.list, year: l ? l.year : seasonNow() }; }
function listName() { const l = curList(); return l ? l.name : ''; }
function whoSees(l) {
  const m = l.members || [];
  if (m.length === 1 && m[0] === S.me) return '🔒 видите только вы';
  return '👁 ' + m.map(id => member(id).emoji + ' ' + member(id).name).join(', ');
}
function linesOf(ownerId) { return X().lines.filter(l => l.owner === ownerId && rec(l.itemId)); }
function setCount(setId) { return X().setCount[setId] || 0; }
function setCost(setId) { return linesOf(setId).reduce((s, l) => s + num(l.qty) * num(rec(l.itemId).price), 0); }
function skipped(p, itemId) { return (p.skip || []).includes(itemId); }
function setItemCount(setId, itemId) { return X().people.filter(p => p.setId === setId && !skipped(p, itemId)).length; }
function personSetLines(p) { return p.setId && rec(p.setId) ? linesOf(p.setId).filter(l => !skipped(p, l.itemId)) : []; }
function personCost(p) {
  return linesOf(p.id).concat(personSetLines(p)).reduce((s, l) => s + num(l.qty) * num(rec(l.itemId).price), 0);
}
function hasGift(p) { return linesOf(p.id).length > 0 || personSetLines(p).length > 0; }
// у кого есть товар: [{ p, qty, via: 'set'|'own' }]
function holders(itemId) {
  const out = [];
  for (const p of X().people) {
    let q = 0, via = '';
    personSetLines(p).filter(l => l.itemId === itemId).forEach(l => { q += num(l.qty); via = 'set'; });
    linesOf(p.id).filter(l => l.itemId === itemId).forEach(l => { q += num(l.qty); via = via ? 'both' : 'own'; });
    if (q) out.push({ p, qty: q, via });
  }
  return out;
}
const FEMALE = ['wife', 'sister'];
function byWho(id, verb) {
  if (!id) return '';
  const m = member(id);
  return (verb ? verb + (FEMALE.includes(id) ? 'а' : '') + ' ' : '') + m.emoji + ' ' + m.name;
}
function usage(itemId) {
  const u = { total: 0, sets: [], persons: [] };
  for (const l of X().lines) {
    if (l.itemId !== itemId) continue;
    const o = rec(l.owner); if (!o) continue;
    if (o.kind === 'set') { const c = setItemCount(o.id, itemId); u.sets.push({ set: o, qty: num(l.qty), count: c }); u.total += num(l.qty) * c; }
    else if (o.kind === 'person') { u.persons.push({ p: o, qty: num(l.qty) }); u.total += num(l.qty); }
  }
  return u;
}
function votesOf(itemId) { const v = {}; for (const r of X().votes) if (r.itemId === itemId) v[r.member] = r.v; return v; }
function commentsOf(target) { return X().comments.filter(c => c.target === target); }
function grandTotal() { return X().items.reduce((s, it) => s + usage(it.id).total * num(it.price), 0); }
function itemEmoji(it) { for (const [re, e] of EMO) if (re.test(it.title || '')) return e; return it.cat === 'useful' ? '🎁' : it.cat === 'sweet' ? '🍬' : '🎀'; }
function unitN(n, u) {
  u = u || 'шт';
  if (u === 'коробка') return plural(n, 'коробка', 'коробки', 'коробок');
  if (u === 'набор') return plural(n, 'набор', 'набора', 'наборов');
  return u;
}
function statusOf(id) { return STATUSES.find(s => s.id === id) || STATUSES[0]; }

/* ---------- изменения ---------- */
function put(r) {
  r = Object.assign({}, r, { _u: Date.now(), _by: S.me });
  S.records[r.id] = r;
  if (API) {
    const i = S.outbox.findIndex(o => o.id === r.id);
    if (i >= 0) S.outbox[i] = r; else S.outbox.push(r);
  }
  invalidate();
  if (!BATCH) { save(); scheduleSync(); render(); }
  return r;
}
let BATCH = 0;
function batch(fn) {
  BATCH++;
  try { fn(); } finally { BATCH--; if (!BATCH) { invalidate(); save(); scheduleSync(); render(); } }
}
function upd(id, patch) { const r = S.records[id]; if (!r) return null; return put(Object.assign({}, r, patch)); }
function remove(id) { if (S.records[id]) upd(id, { _del: true }); }

function addLine(ownerId, itemId, qty) {
  const ex = linesOf(ownerId).find(l => l.itemId === itemId);
  if (ex) return upd(ex.id, { qty: num(ex.qty) + (qty || 1) });
  return put({ id: uid('ln'), kind: 'line', ...scope(), owner: ownerId, itemId, qty: qty || 1, addedBy: S.me });
}
function vote(itemId, v) {
  const id = 'vote_' + itemId + '_' + S.me;
  const cur = rec(id);
  if (cur && cur.v === v) { remove(id); return; }
  put(Object.assign({ id, kind: 'vote', itemId, member: S.me, v }, scope()));
  const it = rec(itemId), votes = votesOf(itemId);
  if (it && it.status === 'idea' && listMembers().every(m => votes[m.id] === 'up')) { upd(itemId, { status: 'ok' }); toast(listMembers().length > 1 ? 'Все за — согласовано ✅' : 'Согласовано ✅'); }
}
function addComment(target, text) {
  text = text.trim(); if (!text) return;
  put(Object.assign({ id: uid('cm'), kind: 'comment', target, text, member: S.me, at: Date.now() }, scope()));
}
function newItem(fields) {
  return put(Object.assign({ id: uid('it'), kind: 'item', ...scope(), title: 'Новый товар', titleAuto: true, url: '', image: '', photo: '',
    price: '', unit: 'шт', shop: '', cat: '', status: 'idea', note: '', addedBy: S.me, created: Date.now() }, fields));
}
// Товар одной строкой (сессия разработки, 12.12): «Мандарины 2 кг 350», «Конфеты Ассорти 3 шт по 450 ₽», «Пакет 20 шт за 600».
// → { title, qty, unit, price } — цена за единицу; «за N» — сумма, делим на количество; число без ₽ и без единицы — часть названия.
const UNIT_RE = [[/^(шт|штук[аи]?|штуки)$/i, 'шт'], [/^(кг|килограмм[а-яё]*)$/i, 'кг'], [/^(уп|упак[а-яё]*|пач[а-яё]*)$/i, 'уп'], [/^(кор|короб[а-яё]*)$/i, 'коробка'], [/^(набор[а-яё]*)$/i, 'набор']];
function parseLine(text) {
  let t = String(text || '').replace(/\s+/g, ' ').trim();
  const res = { title: t, qty: 0, unit: '', price: '' };
  const money = '(\\d[\\d\\s]*(?:[.,]\\d+)?)';
  const cur = '\\s*(?:₽|р\\.?|руб[а-яё]*\\.?)';
  // 1) … 2 кг [по|за] 350 [₽]
  let m = t.match(new RegExp('^(.*?)\\s+(\\d+(?:[.,]\\d+)?)\\s*([а-яё]+)\\.?(?:\\s+(по|за)?\\s*' + money + '(?:' + cur + ')?)?\\s*$', 'i'));
  if (m) {
    const u = UNIT_RE.find(([re]) => re.test(m[3]));
    if (u) {
      res.title = m[1].trim(); res.qty = num(m[2]); res.unit = u[1];
      if (m[5]) { const pr = num(m[5]); res.price = m[4] && m[4].toLowerCase() === 'за' && res.qty ? Math.round(pr / res.qty * 100) / 100 : pr; }
      return res;
    }
  }
  // 2) … [по|за] 120 ₽ — только с рублём, иначе число может быть частью названия
  m = t.match(new RegExp('^(.*?)\\s+(?:(по|за)\\s*)?' + money + cur + '\\s*$', 'i'));
  if (m && m[1].trim()) { res.title = m[1].trim(); res.price = num(m[3]); }
  return res;
}
function sameItem(title) {
  const k = String(title || '').trim().toLowerCase();
  return k ? X().items.find(it => (it.title || '').trim().toLowerCase() === k) : null;
}
// → { it, qty } (qty — сколько положить человеку/в набор; 1, если не указано)
function itemFromText(text, extra) {
  text = String(text || '').trim();
  const url = (text.match(/https?:\/\/[^\s<>"']+/) || [''])[0].replace(/[),.;!]+$/, '');
  let hint = text.replace(url, ' ').replace(/\s+/g, ' ').trim()
    .replace(/^[^:]{0,40}(смотри|глянь|нашла|нашёл|нашел|товар)[^:]{0,30}:\s*/i, '').replace(/^(отличный товар!?|смотри(те)?,?|посмотри(те)?,?)\s*/i, '')
    .replace(/(купить|по выгодной цене|в интернет-магазине).*$/i, '').replace(/[\s,.:—-]+$/, '').trim();
  if (!url && !hint) return null;
  if (!url) {
    const pl = parseLine(hint);
    const ex = sameItem(pl.title);
    const fields = { title: pl.title.slice(0, 160), titleAuto: false };
    if (pl.unit) fields.unit = pl.unit;
    if (pl.price !== '') fields.price = pl.price;
    if (ex) { const patch = {}; if (pl.unit && pl.unit !== ex.unit) patch.unit = pl.unit; if (pl.price !== '' && pl.price !== ex.price) patch.price = pl.price; if (Object.keys(patch).length) upd(ex.id, patch); return { it: rec(ex.id), qty: pl.qty || 1, parsed: pl, existed: true }; }
    return { it: newItem(Object.assign(fields, extra || {})), qty: pl.qty || 1, parsed: pl };
  }
  const it = newItem(Object.assign({ title: hint.slice(0, 160) || shopName(url) + ': товар', titleAuto: true, url, shop: shopName(url) }, extra || {}));
  fetchPreview(it.id, url);
  return { it, qty: 1 };
}
function addedMsg(r) {
  const p = r.parsed || {};
  return (r.existed ? 'Уже был в товарах: ' : 'Добавлено: ') + (r.it.title || '') + (p.qty ? ` — ${fmtQty(p.qty)} ${unitN(p.qty, p.unit)}` : '') + (p.price !== '' && p.price != null ? ` × ${rub(p.price)}` : '');
}
async function fetchPreview(id, url) {
  if (!API || !S.pin) return;
  S.previewing[id] = true; render();
  try {
    const j = await call({ action: 'preview', url });
    const r = rec(id); if (!r) return;
    const patch = {};
    if (j.title && r.titleAuto) { patch.title = j.title; patch.titleAuto = false; }
    if (j.image && !r.image) patch.image = j.image;
    if (j.price && !r.price) patch.price = j.price;
    if (Object.keys(patch).length) upd(id, patch);
    toast(j.price ? 'Нашёл фото и цену' : 'Нашёл фото — цену впишите');
  } catch (e) {
    toast('Магазин не отдал карточку — впишите название и цену вручную');
  } finally { delete S.previewing[id]; render(); }
}

/* ---------- синхронизация ---------- */
let syncTimer = null, syncing = false, syncAgain = false;
function scheduleSync(ms) { if (!API || !S.pin) return; clearTimeout(syncTimer); syncTimer = setTimeout(sync, ms == null ? 600 : ms); }
async function call(body) {
  const res = await fetch(API, { method: 'POST', redirect: 'follow', headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(Object.assign({ pin: S.pin, by: S.me }, body)) });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  const j = await res.json();
  if (!j.ok) { const code = j.error || j['ошибка'] || 'ошибка'; const e = new Error(code); e.code = code; throw e; }
  return j;
}
function setSync(st) { S.sync = st; const d = $('#syncdot'); if (d) d.className = 'dot ' + st; }
async function sync() {
  if (!API || !S.pin) return;
  if (syncing) { syncAgain = true; return; }
  syncing = true; setSync('busy');
  try {
    if (S.outbox.length) {
      const batch = S.outbox.slice(0, 60);
      const j = await call({ action: 'put', records: batch.map(r => { const c = Object.assign({}, r); delete c._u; delete c._by; return c; }) });
      S.outbox = S.outbox.filter(r => !batch.includes(r));
      if ((j.rejected || []).length) { j.rejected.forEach(id => { if (!S.outbox.some(o => o.id === id)) delete S.records[id]; }); invalidate(); toast('Часть изменений не сохранена: нет доступа'); }
      (j.saved || []).forEach(s => { const r = S.records[s.id]; if (r && !S.outbox.some(o => o.id === s.id)) r._u = s._u; });
      save();
    }
    const j = await call({ action: 'get', since: S.lastSync });
    let changed = false;
    for (const r of j.records) {
      if (S.outbox.some(o => o.id === r.id)) continue;
      const cur = S.records[r.id];
      if (!cur || JSON.stringify(cur) !== JSON.stringify(r)) { S.records[r.id] = r; changed = true; }
    }
    if (Array.isArray(j.lists)) {
      const vis = new Set(j.lists);
      for (const [id, r] of Object.entries(S.records)) {
        if ((r.kind === 'list' && !vis.has(id)) || (r.list && !vis.has(r.list))) { delete S.records[id]; changed = true; }
      }
    }
    S.lastSync = j.serverTime; S.syncedAt = Date.now();
    save();
    if (changed) { invalidate(); render(); }
    setSync(S.outbox.length ? 'busy' : 'ok');
    if (S.outbox.length) syncAgain = true;
  } catch (e) {
    if (e.code === 'pin') { S.pin = ''; S.loginAs = S.me; S.me = ''; localStorage.removeItem('podarki.pin'); toast('PIN-код не подошёл'); render(true); }
    else if (e.code === 'busy') toast('Хранилище закрыло вход на час: было много неверных PIN. Данные на телефоне сохранятся.');
    setSync('err');
  } finally {
    syncing = false;
    if (syncAgain) { syncAgain = false; scheduleSync(400); }
  }
}

/* ---------- отрисовка ---------- */
let pendingRender = false;
const DRAFTS = ['cm_general', 'parse_text', 'ask_text', 'rt_bulk', 'bulk_text', 'newlink', 'picklink', 'note_text'];
function render(force) {
  const ae = document.activeElement;
  if (!force && ae && /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName) && ae.type !== 'file' && $('#app').contains(ae)) { pendingRender = true; return; }
  if (!force && S.rec) { pendingRender = true; return; }
  pendingRender = false;
  const dr = S.drafts || (S.drafts = {});
  DRAFTS.forEach(id => { const e = document.getElementById(id); if (e) dr[id] = e.value; });
  try { renderInner(); } finally { DRAFTS.forEach(id => { const e = document.getElementById(id); if (e && !e.value && dr[id]) e.value = dr[id]; }); }
}
function renderInner() {
  const app = $('#app');
  if (!S.me || (API && !S.pin)) { app.innerHTML = loginView(); return; }
  const sb = $('.sheet-body'); const sheetScroll = sb ? sb.scrollTop : 0;
  const views = { home: homeView, people: peopleView, gifts: giftsView, chat: chatView };
  if (!ensureList()) { app.innerHTML = topbar() + '<main id="view">' + noListView() + '</main>' + (S.sheet ? sheetView() : ''); return; }
  maybeStartRoute();
  const rb = $('#rtbody'); const rtScroll = rb ? rb.scrollTop : 0;
  app.innerHTML = topbar() + '<main id="view">' + (views[S.tab] || homeView)() + '</main>' + tabbar() + (S.route ? routeView() : '') + notesPill() + (S.sheet ? sheetView() : '');
  const nb = $('.sheet-body'); if (nb && S.sheet && S.sheet.keepScroll) nb.scrollTop = sheetScroll;
  const nrb = $('#rtbody'); if (nrb && S.route && S.route.i === S.route.lastI) nrb.scrollTop = rtScroll;
  if (S.route) S.route.lastI = S.route.i;
  if (S.tab === 'chat') { const last = commentsOf('general').reduce((m, c) => Math.max(m, c._u || c.at || 0), 0); if (last) localStorage.setItem('podarki.chatRead', last); }
  document.body.classList.toggle('noscroll', !!(S.sheet || S.route));
}
document.addEventListener('focusout', () => setTimeout(() => {
  const ae = document.activeElement;
  if (pendingRender && !(ae && /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName))) render();
}, 60));

function loginView() {
  const order = ['wife', 'ilnur', 'sister']; // все в один ряд, без «главного сверху»
  const ms = members().slice().sort((a, b) => ((order.indexOf(a.id) + 1) || 9) - ((order.indexOf(b.id) + 1) || 9));
  const needPin = API && !!S.loginAs;
  const who = needPin ? member(S.loginAs) : null;
  return `<div class="login">
    <img class="login-art" src="img/gift-sweets.webp" alt="" onerror="this.style.visibility='hidden'">
    <h1>Новогодние подарки</h1>
    <p class="muted">Кому что дарим — в одном месте</p>
    ${needPin ? `
      <p class="who-q">Вход: ${esc(who.emoji)} ${esc(who.name)}</p>
      <div class="field"><label>Ваш личный PIN-код</label><input id="pin" type="password" inputmode="numeric" autocomplete="one-time-code" placeholder="••••••" maxlength="12"></div>
      <button class="btn primary wide" data-act="pin">Войти</button>
      <button class="btn ghost wide" data-act="loginBack">← Это не я</button>
      <p class="muted small">Забыли PIN? ${S.loginAs === ADMIN ? 'Напишите Claude в Telegram — он подскажет.' : 'Спросите Ильнура — он узнает у Claude.'}</p>` : `
      <p class="who-q">Кто вы?</p>
      <div class="who">${ms.map(m => `<button class="who-btn" data-act="${m.id === 'sister' ? 'iamRun' : 'iam'}" data-id="${esc(m.id)}"><i class="who-bubble"></i><span class="who-emo">${esc(m.emoji)}</span><span class="who-name">${esc(m.name)}</span></button>`).join('')}</div>
      <p class="muted small">Имена можно поменять потом в кабинете ⚙️</p>`}
  </div>`;
}

function topbar() {
  const me = member(S.me);
  const nw = S.me === 'ilnur' ? wishes().filter(w => w.status === 'new').length : 0;
  return `<header class="top">
    <button class="list-btn" data-act="lists">${curList() ? esc(occ(curList().occasion).emoji) + ' ' + esc(String(curList().name).replace('Новый год', 'НГ').replace('Ураза-байрам', 'Ураза').replace('Курбан-байрам', 'Курбан')) : '🎁 Подарки'} <span class="caret">▾</span></button>
    <span id="syncdot" class="dot ${S.sync}" title="Сохранение"></span>
    <button class="ask-btn" data-act="ask">❓ Вопрос</button>
    <button class="me-btn" data-act="settings" aria-label="Кабинет">${esc(me.emoji)}${nw ? `<i class="badge">${nw}</i>` : '<small>⚙️</small>'}</button>
  </header>
  ${!API ? `<div class="demo-bar">Пока всё сохраняется только на этом телефоне</div>` : ''}`;
}
/* --- пожелания к программе --- */
function wishes() {
  const order = { new: 0, approved: 1, done: 2, rejected: 3 };
  return Object.values(S.records).filter(r => r.kind === 'wish' && !r._del)
    .sort((a, b) => (order[a.status] || 0) - (order[b.status] || 0) || (b.at || 0) - (a.at || 0));
}
const WISH_ST = { new: ['🆕', 'Ждёт решения Ильнура'], approved: ['✅', 'Ильнур дал добро — Claude делает'], done: ['🚀', 'Сделано'], rejected: ['✕', 'Решили не делать'] };
function wishCard(w) {
  const m = member(w.member), st = WISH_ST[w.status] || WISH_ST.new;
  return `<div class="wish w-${esc(w.status)}"><div class="cm-who">${esc(m.emoji)} ${esc(m.name)} <span class="muted">${fmtWhen(w.at)}</span></div>
    <div class="cm-text">${linkify(w.text)}</div>
    <div class="wish-st">${st[0]} ${st[1]}</div>
    ${w.reply ? `<div class="wish-reply">🧠 ${linkify(w.reply)}</div>` : ''}
    ${S.me === 'ilnur' && w.status === 'new' ? `<div class="row gap"><button class="btn sm yes grow" data-act="wishOk" data-id="${w.id}">✅ Даю добро</button><button class="btn sm grow" data-act="wishNo" data-id="${w.id}">✕ Не надо</button></div>` : ''}
  </div>`;
}
function wishNotice() {
  if (S.me !== 'ilnur') return '';
  const n = wishes().filter(w => w.status === 'new').length;
  return n ? `<button class="notice wish-notice" data-act="settings">🛠 ${n} ${plural(n, 'новое пожелание', 'новых пожелания', 'новых пожеланий')} к программе — посмотреть ›</button>` : '';
}
function localLeftovers() {
  if (!API) return [];
  try {
    const recs = Object.values(normalizeLegacy((JSON.parse(localStorage.getItem('podarki.demo.v1') || '{}').records) || {}));
    return recs.filter(r => r && r.id && !rec(r.id) && !String(r.id).startsWith('demo_') && !['members', 'claude_state'].includes(r.id) && !r._del &&
      !String(r.itemId || '').startsWith('demo_') && !String(r.owner || '').startsWith('demo_'));
  } catch (e) { return []; }
}
function askSheet() {
  const q = (S.askMode || 'q') === 'q';
  return { title: 'Вопрос или пожелание', body: `
    <div class="seg"><button class="${q ? 'on' : ''}" data-act="askMode" data-m="q">❓ Вопрос по подаркам</button><button class="${q ? '' : 'on'}" data-act="askMode" data-m="w">🛠 Пожелание к сайту</button></div>
    <p class="muted small">${q ? 'Вопрос уйдёт в Чат — 🧠 Claude прочитает ' + nextCheck() + ' и ответит там.' : 'Что неудобно, не работает или чего не хватает. Уйдёт Ильнуру в кабинет. Даст добро — Claude доделает, и сайт обновится сам.'}</p>
    <textarea id="ask_text" rows="5" placeholder="${q ? 'Например: как добавить ребёнка сразу в набор?' : 'Например: хочу видеть, у кого из детей аллергия'}"></textarea>
    ${micBtn('ask_text')}
    <p class="muted small">Можно голосом — 🎤 на клавиатуре.</p>
    <button class="btn primary wide" data-act="askSend">Отправить</button>
    ${wishes().length ? `<h3>Пожелания к сайту</h3>${wishes().slice(0, 5).map(wishCard).join('')}` : ''}` };
}

function myPending() { return X().items.filter(it => !votesOf(it.id)[S.me]); }
function tabbar() {
  const tabs = [['home', '🧭', 'Главная'], ['people', '👨‍👩‍👧', 'Кому'], ['gifts', '🎁', 'Подарки'], ['chat', '💬', 'Чат']];
  const mine = myPending().length;
  const unread = S.tab === 'chat' ? 0 : chatUnread();
  return `<nav class="tabs">${tabs.map(([id, ic, name]) => `<button class="tab ${S.tab === id ? 'on' : ''}" data-act="tab" data-id="${id}">
    <span class="tab-ic">${ic}${id === 'gifts' && mine ? `<i class="badge">${mine}</i>` : ''}${id === 'chat' && unread ? `<i class="badge">${unread}</i>` : ''}</span><span>${name}</span></button>`).join('')}</nav>`;
}

/* --- Кому --- */
function peopleView() {
  const ps = X().people;
  const useful = ps.filter(p => p.gift === 'useful').length;
  const total = grandTotal();
  const banner = `<div class="page-h"><h1>Кому дарим</h1><p class="muted">${ps.length ? `${ps.length} ${plural(ps.length, 'человек', 'человека', 'человек')} · 🍬 ${ps.length - useful} · 🎁 ${useful}${total ? ` · ${rub(total)}` : ''}` : 'Пока никого'}</p></div>`;
  if (!ps.length) return banner + emptyState('Список людей пока пуст', 'Проще всего — по шагам: сайт подскажет, что делать.',
    `<button class="btn primary" data-act="rtGo" data-i="0">▶ По шагам</button><button class="btn" data-act="bulk">📝 Списком</button>${!API ? '<button class="btn ghost" data-act="demo">Показать пример</button>' : ''}`);
  const chips = [['all', 'Все'], ['nogift', 'Без подарка'], ['useful', '🎁 Полезные'], ['sweet', '🍬 Сладкие']];
  return banner + `
    <div class="toolbar">
      ${ps.length > 8 ? `<input id="q" class="search" type="search" placeholder="Найти человека" value="${esc(S.q)}">` : ''}
      <div class="chips">${chips.map(([id, n]) => `<button class="chip ${S.filter === id ? 'on' : ''}" data-act="filter" data-id="${id}">${n}</button>`).join('')}</div>
    </div>
    <div id="plist">${peopleList()}</div>
    <div class="fab-row"><button class="btn" data-act="bulk">📝 Списком</button><button class="btn primary" data-act="newPerson">+ Человек</button></div>`;
}
function peopleList() {
  const q = S.q.trim().toLowerCase();
  const f = S.filter;
  const ps = X().people.filter(p => {
    if (q && !((p.name || '') + ' ' + (p.place || '') + ' ' + (p.parent || '')).toLowerCase().includes(q)) return false;
    if (f === 'useful') return p.gift === 'useful';
    if (f === 'sweet') return p.gift !== 'useful';
    if (f === 'nogift') return !hasGift(p);
    if (f === 'notpacked') return !p.packed;
    return true;
  });
  if (!ps.length) return `<div class="muted center pad">Никого не нашлось</div>`;
  return groupsOf(ps).map(g => {
    const closed = S.collapsed[g.key];
    return `<section class="group">
      <button class="group-h" data-act="collapse" data-id="${esc(g.key)}"><span>${esc(g.name)}${g.sub ? ` <small class="muted">· ${g.sub}</small>` : ''}</span><span class="muted">${g.people.length} ${closed ? '▸' : '▾'}</span></button>
      ${closed ? '' : g.people.map(personCard).join('')}
    </section>`;
  }).join('');
}
function personCard(p) {
  const set = p.setId && rec(p.setId);
  const own = linesOf(p.id);
  const sub = [p.age ? `${fmtQty(p.age)} ${plural(num(p.age), 'год', 'года', 'лет')}` : '', p.place, p.parent].filter(Boolean).map(esc).join(' · ');
  const thumbs = own.slice(0, 3).map(l => thumb(rec(l.itemId), 'thumb xs')).join('') + (own.length > 3 ? `<span class="more">+${own.length - 3}</span>` : '');
  const skipN = set ? linesOf(set.id).filter(l => skipped(p, l.itemId)).length : 0;
  const gift = (set ? `<span class="chip sm sweet">🍬 ${esc(set.name)}${skipN ? ' без ' + skipN : ''}</span>` : '') + thumbs;
  return `<button class="card person" data-act="openPerson" data-id="${p.id}">
    <div class="ava ${p.gift === 'useful' ? 'useful' : 'sweet'}">${esc((p.name || '?').trim().charAt(0).toUpperCase())}</div>
    <div class="pc-main">
      <div class="pc-name">${esc(p.name)}</div>
      ${sub ? `<div class="pc-sub">${sub}</div>` : ''}
      <div class="pc-gift">${gift || '<span class="chip sm warn">нет подарка</span>'}</div>
    </div>
    <div class="pc-right">
      <div class="pc-type">${p.gift === 'useful' ? '🎁' : '🍬'}</div>
      ${hasGift(p) ? `<div class="pc-cost">${rub(personCost(p))}</div>` : ''}
      <div class="pc-flags">${p.packed ? '<span title="Упакован">📦</span>' : ''}${p.given ? '<span title="Вручён">🎅</span>' : ''}</div>
    </div>
  </button>`;
}
function emptyState(title, text, buttons) {
  return `<div class="empty"><img src="img/gingerbread.webp" alt="" onerror="this.style.display='none'"><h2>${title}</h2><p class="muted">${text}</p><div class="empty-btns">${buttons || ''}</div></div>`;
}
function thumb(it, cls) {
  if (!it) return '';
  const src = it.photo || it.image;
  return `<div class="${cls || 'thumb'}"><span>${itemEmoji(it)}</span>${src ? `<img src="${esc(src)}" loading="lazy" alt="" referrerpolicy="no-referrer" onerror="this.remove()">` : ''}</div>`;
}

/* --- Наборы --- */
function giftsView() {
  const seg = S.giftsSeg || 'sets', mine = myPending().length;
  return `<div class="page-h"><h1>Подарки</h1></div>
    <div class="seg page-seg"><button class="${seg === 'sets' ? 'on' : ''}" data-act="giftsSeg" data-id="sets">🍬 Наборы</button><button class="${seg === 'items' ? 'on' : ''}" data-act="giftsSeg" data-id="items">🛍️ Все товары${mine ? ` <i class="badge inline">${mine}</i>` : ''}</button></div>
    ${seg === 'sets' ? setsView() : itemsView()}`;
}
function setsView() {
  const sets = X().sets;
  const loose = X().people.filter(p => p.gift !== 'useful' && !(p.setId && rec(p.setId)));
  const head = `<p class="muted page-note">Один набор — для многих. Сайт сам умножит на число людей.</p>`;
  if (!sets.length) return head + emptyState('Наборов пока нет', 'Например, «Сладкий набор»: конфеты, шоколад, мандарины — один для всех обычных подарков.',
    `<button class="btn primary" data-act="newSet">+ Создать набор</button>`);
  return head + (loose.length && sets.length ? `<div class="notice">🍬 ${loose.length} ${plural(loose.length, 'человек', 'человека', 'человек')} с обычным подарком без набора.
      <button class="btn sm" data-act="assignLoose" data-id="${sets[0].id}">Дать всем «${esc(sets[0].name)}»</button></div>` : '') +
    sets.map(setCard).join('') + `<div class="fab-row"><button class="btn" data-act="newSet">+ Ещё набор</button></div>`;
}
function setCard(s) {
  const ls = linesOf(s.id), c = setCount(s.id), cost = setCost(s.id);
  const totalAll = ls.reduce((a, l) => a + num(l.qty) * num(rec(l.itemId).price) * setItemCount(s.id, l.itemId), 0);
  return `<section class="card setc">
    <div class="setc-h"><div><div class="setc-name">${esc(s.emoji || '🍬')} ${esc(s.name)}</div>
      <div class="muted small">${c} ${plural(c, 'человек', 'человека', 'человек')} · ${rub(cost)} за набор${c ? ` · всего ${rub(totalAll)}` : ''}</div></div>
      <button class="icon-btn" data-act="openSet" data-id="${s.id}" aria-label="Изменить">✎</button></div>
    ${ls.length ? ls.map(l => lineRow(l, setItemCount(s.id, l.itemId), { rmFromAll: true })).join('') : '<div class="muted small pad-s">В наборе пока пусто</div>'}
    <div class="row gap">
      <button class="btn sm" data-act="pickFor" data-owner="${s.id}">+ Товар</button>
      <button class="btn sm" data-act="assign" data-id="${s.id}">👥 Кому (${c})</button>
    </div>
    ${s.note ? `<div class="muted small pad-s">${esc(s.note)}</div>` : ''}
  </section>`;
}
function lineRow(l, mult, o) {
  const it = rec(l.itemId); if (!it) return '';
  o = o || {};
  const extra = mult ? ` · всего ${fmtQty(num(l.qty) * mult)}` : '';
  const who = l.addedBy || it.addedBy;
  return `<div class="line">${thumb(it, 'thumb sm')}
    <button class="line-main" data-act="openItem" data-id="${it.id}">
      <div class="line-title">${esc(it.title)}</div>
      <div class="line-sub">${o.note ? esc(o.note) + ' · ' : ''}${it.price ? rub(it.price) + ' / ' + esc(it.unit || 'шт') : 'цена не указана'}${extra}${who ? ' · ' + esc(byWho(who, 'добавил')) : ''}</div>
    </button>
    ${o.rmFor ? `<button class="icon-btn rm" data-act="rmAsk" data-id="${it.id}" data-p="${o.rmFor}" aria-label="Убрать">✕</button>` : ''}
    ${o.rmFromAll ? `<button class="icon-btn rm" data-act="rmAsk" data-id="${it.id}" aria-label="Убрать">✕</button>` : ''}
    ${o.noStepper ? '' : `<div class="stepper"><button data-act="qty" data-id="${l.id}" data-d="-1" aria-label="меньше">−</button><button class="qty" data-act="qtyEdit" data-id="${l.id}">${fmtQty(l.qty)}</button><button data-act="qty" data-id="${l.id}" data-d="1" aria-label="больше">+</button></div>`}
  </div>`;
}

/* --- Товары --- */
function itemsView() {
  const its = X().items;
  const chips = [['all', 'Все'], ['mine', 'Ждут моего 👍'], ['free', 'Никому не назначены']];
  return `<p class="muted page-note">Вставьте ссылку из магазина — подтяну название, фото и цену, где получится. Или просто строкой: <b>«Мандарины 2 кг 350»</b>, <b>«Конфеты Ассорти 3 шт по 450 ₽»</b>.</p>
    ${addLinkBox('newlink', 'addLink')}
    ${its.length ? `<div class="toolbar">${its.length > 8 ? `<input id="iq" class="search" type="search" placeholder="Найти товар" value="${esc(S.iq)}">` : ''}
      <div class="chips">${chips.map(([id, n]) => `<button class="chip ${S.itemFilter === id ? 'on' : ''}" data-act="ifilter" data-id="${id}">${n}</button>`).join('')}</div></div>
      <div id="ilist">${itemsList()}</div>` : emptyState('Товаров пока нет', 'Вставьте выше ссылку из магазина («Поделиться» → «Скопировать») — или просто строкой: «Мандарины 2 кг 350», «Конфеты Ассорти 3 шт по 450 ₽».', '')}`;
}
function addLinkBox(id, act) {
  return `<div class="addlink">
    <textarea id="${id}" rows="2" placeholder="Ссылка на товар — или строкой: «Мандарины 2 кг 350», «Конфеты Ассорти 3 шт по 450 ₽»"></textarea>
    <div class="row gap"><button class="btn" data-act="paste" data-target="${id}">📋 Вставить</button><button class="btn primary grow" data-act="${act}" data-target="${id}">Добавить</button></div>
  </div>`;
}
function itemsList() {
  const q = S.iq.trim().toLowerCase(), f = S.itemFilter;
  const its = X().items.filter(it => {
    if (q && !((it.title || '') + ' ' + (it.shop || '')).toLowerCase().includes(q)) return false;
    if (f === 'mine') return !votesOf(it.id)[S.me];
    if (f === 'ok') return it.status === 'ok';
    if (f === 'ordered') return it.status === 'ordered' || it.status === 'arrived';
    if (f === 'free') return usage(it.id).total === 0;
    return true;
  });
  if (!its.length) return `<div class="muted center pad">Ничего не нашлось</div>`;
  return its.map(itemCard).join('');
}
function votesMini(itemId) {
  const v = votesOf(itemId);
  return `<span class="votes">${listMembers().map(m => `<span class="vm ${v[m.id] || 'none'}" title="${esc(m.name)}">${esc(m.emoji)}<i>${v[m.id] === 'up' ? '👍' : v[m.id] === 'down' ? '👎' : '·'}</i></span>`).join('')}</span>`;
}
function itemCard(it) {
  const st = statusOf(it.status), u = usage(it.id), cm = commentsOf(it.id).length;
  const who = u.total ? `${fmtQty(u.total)} ${esc(unitN(u.total, it.unit))}` : 'никому';
  return `<button class="card item" data-act="openItem" data-id="${it.id}">
    ${thumb(it, 'thumb')}
    <div class="ic-main">
      <div class="ic-title">${esc(it.title)}${S.previewing[it.id] ? ' <span class="spin">⏳</span>' : ''}</div>
      <div class="ic-sub">${[it.shop, it.price ? rub(it.price) + ' / ' + (it.unit || 'шт') : 'без цены'].filter(Boolean).map(esc).join(' · ')}</div>
      <div class="ic-meta"><span class="st st-${st.id}">${st.icon} ${st.name}</span>${votesMini(it.id)}${cm ? `<span class="muted small">💬 ${cm}</span>` : ''}</div>
      <div class="ic-use muted small">Нужно: ${who}${it.addedBy ? ' · ' + esc(byWho(it.addedBy, 'предложил')) : ''}</div>
    </div>
  </button>`;
}

/* --- Главная: маршрут + итог --- */
const STEPS = [
  { id: 'people', title: 'Кого поздравляем', icon: '👨‍👩‍👧' },
  { id: 'split', title: 'Кому полезный, кому сладкий', icon: '⚖️' },
  { id: 'set', title: 'Общий сладкий набор', icon: '🍬' },
  { id: 'useful', title: 'Полезные подарки', icon: '🎁' },
  { id: 'agree', title: 'Согласовать', icon: '👍' },
  { id: 'buy', title: 'Закупка', icon: '🧾' },
  { id: 'give', title: 'Упаковать и вручить', icon: '🎅' },
];
function visited() { try { return JSON.parse(localStorage.getItem('podarki.visited.' + S.list) || '[]'); } catch (e) { return []; } }
function markVisited(id) { const v = visited(); if (!v.includes(id)) { v.push(id); localStorage.setItem('podarki.visited.' + S.list, JSON.stringify(v)); } }
function routeState() {
  const x = X(), ps = x.people, n = ps.length, v = visited();
  const sweet = ps.filter(p => p.gift !== 'useful'), useful = ps.filter(p => p.gift === 'useful');
  const used = x.items.filter(it => usage(it.id).total > 0), pend = myPending();
  const withGift = useful.filter(p => linesOf(p.id).length).length;
  const ordered = used.filter(it => it.status === 'ordered' || it.status === 'arrived').length;
  const chel = k => k + ' ' + plural(k, 'человек', 'человека', 'человек');
  const st = {
    people: { done: n > 0, hint: n ? chel(n) + ' в списке' : 'Впишите всех, кому дарим — можно списком' },
    split: { done: n > 0 && v.includes('split'), hint: n ? `🍬 ${sweet.length} · 🎁 ${useful.length}` : 'После списка людей' },
    set: { done: n > 0 && (!sweet.length || (x.sets.some(s => linesOf(s.id).length) && sweet.every(p => p.setId && rec(p.setId)))),
      hint: !n ? 'Что кладём в набор — один раз на всех' : !sweet.length ? 'Не нужен — у всех полезные' : x.sets.length ? `${rub(setCost(x.sets[0].id))} за набор · ${chel(sweet.length)}` : 'Что кладём в набор — один раз на всех' },
    useful: { done: n > 0 && withGift === useful.length, hint: !n ? 'Каждому — свой подарок' : useful.length ? `Выбрано ${withGift} из ${useful.length}` : 'Не нужны — у всех сладкий набор' },
    agree: { done: x.items.length > 0 && !pend.length, hint: !x.items.length ? 'Когда появятся товары' : pend.length ? `${pend.length} ${plural(pend.length, 'товар ждёт', 'товара ждут', 'товаров ждут')} вашего 👍` : 'Вы посмотрели всё' },
    buy: { done: used.length > 0 && ordered === used.length, hint: used.length ? `Заказано ${ordered} из ${used.length} · ${rub(grandTotal())}` : 'Список покупок соберётся сам' },
    give: { done: n > 0 && ps.every(p => p.given), hint: n ? `📦 ${ps.filter(p => p.packed).length} · 🎅 ${ps.filter(p => p.given).length} из ${n}` : 'Ближе к празднику' },
  };
  return STEPS.map(x2 => Object.assign({}, x2, st[x2.id]));
}
function homeView() {
  const ps = X().people, useful = ps.filter(p => p.gift === 'useful').length, total = grandTotal(), budget = num(season().budget);
  const st = routeState(), doneN = st.filter(x => x.done).length, ci = st.findIndex(x => !x.done);
  return `<section class="banner">
      <div class="banner-kicker">${esc(listName())}</div>
      <h1>Кому что дарим</h1>
      <div class="banner-stats">${ps.length ? `<b>${ps.length}</b> ${plural(ps.length, 'человек', 'человека', 'человек')} · 🍬 ${ps.length - useful} · 🎁 ${useful}${total ? ` · ${rub(total)}` : ''}` : 'Начнём по шагам 👇'}</div>
    </section>` + wishNotice() +
    (localLeftovers().length ? `<div class="notice">📲 На этом телефоне есть записи, внесённые до подключения: ${localLeftovers().length}. <button class="btn sm primary" data-act="importLocal">Перенести в общий список</button></div>` : '') + `
    <section class="card pad route-card">
      <div class="rc-h"><h2>По шагам</h2><span class="muted small">готово ${doneN} из ${st.length}</span></div>
      <div class="rc-bar"><i style="width:${Math.round(doneN / st.length * 100)}%"></i></div>
      ${st.map((x, i) => `<button class="rc-step ${x.done ? 'done' : ''} ${i === ci ? 'cur' : ''}" data-act="rtGo" data-i="${i}">
        <span class="rc-n">${x.done ? '✓' : i + 1}</span><span class="grow"><b>${x.title}</b><small class="muted">${esc(x.hint)}</small></span><span class="muted">›</span></button>`).join('')}
      <button class="btn primary wide" data-act="rtGo" data-i="${ci >= 0 ? ci : 0}">${ci >= 0 ? '▶ ' + (doneN ? 'Продолжить' : 'Начать') + ': ' + st[ci].title : '✓ Всё готово — пройти ещё раз'}</button>
    </section>
    <p class="muted small center pad-x">Или правьте как удобно — вкладки внизу: Кому, Подарки, Чат.</p>
    ${parseCard()}
    ${budget || total ? `<section class="card pad"><div class="kpis">
      <div><div class="kpi">${rub(total)}</div><div class="muted small">план закупки</div></div>
      <div><div class="kpi">${budget ? rub(budget) : '—'}</div><div class="muted small">бюджет</div></div></div>
      ${budget ? `<div class="bar ${total > budget ? 'over' : ''}"><i style="width:${Math.min(100, Math.round(total / budget * 100))}%"></i></div>
      <div class="small ${total > budget ? 'red' : 'muted'}">${total > budget ? 'Больше бюджета на ' + rub(total - budget) : 'Остаётся ' + rub(budget - total)}</div>` : ''}</section>` : ''}`;
}
/* --- Блокнот для Claude (Ильнур 13.12): голос, текст, фото копятся, потом «Отправить» одним разбором --- */
function notesKey() { return 'podarki.notes.' + (S.me || '') + '.' + (S.list || ''); }
function notes() { if (!S.notesArr || S.notesFor !== notesKey()) { S.notesFor = notesKey(); try { S.notesArr = JSON.parse(localStorage.getItem(notesKey()) || '[]'); } catch (e) { S.notesArr = []; } } return S.notesArr; }
function saveNotes() { try { localStorage.setItem(notesKey(), JSON.stringify(notes())); } catch (e) { toast('Память телефона переполнена — отправьте заметки'); } }
function notesPill() {
  const n = notes().length, on = S.rec && S.recTarget === 'note';
  return `<div class="pill ${S.route ? 'up' : ''}">
      <button class="pill-b mic ${on ? 'on' : ''}" data-act="noteMic" aria-label="Сказать">${on ? '⏹' : '🎤'}</button>
      <label class="pill-b" aria-label="Фото">📷<input type="file" accept="image/*" data-chg="notePhoto" hidden></label>
      <button class="pill-b send" data-act="notesOpen" aria-label="Для Claude">✉️${n ? `<i class="badge">${n}</i>` : ''}</button>
    </div>
    ${on ? `<div class="rec-live ${S.route ? 'up' : ''}" data-act="noteMic">🔴 Слушаю… можно листать сайт. <b>Нажмите ⏹, когда закончите.</b><div id="reclive">${esc(S.recLive || '')}</div></div>` : ''}`;
}
function notesSheet() {
  const ns = notes(), left = parsesLeft();
  return { title: '✉️ Для Claude', body: `
    <p class="muted small">Накидывайте голосом, текстом или фото: кого добавить или убрать, кому что подарить, сколько штук, цены, кто чей ребёнок. Можно параллельно листать сайт. Потом — «Отправить»: Claude всё разнесёт и спросит в Чате, если что-то неясно.</p>
    ${ns.length ? ns.map((x, i) => `<div class="note">
        ${x.type === 'photo' ? `<img class="note-photo" src="${x.photo}" alt="">` : `<textarea data-chg="noteEdit" data-i="${i}" rows="2">${esc(x.text)}</textarea>`}
        <button class="icon-btn rm" data-act="noteDel" data-i="${i}" aria-label="Убрать">✕</button></div>`).join('') : '<div class="muted small pad-s">Пока пусто — нажмите 🎤 или 📷.</div>'}
    <div class="row gap"><button class="btn grow" data-act="noteMic">🎤 Сказать</button><label class="btn grow">📷 Фото<input type="file" accept="image/*" data-chg="notePhoto" hidden></label></div>
    <textarea id="note_text" rows="2" placeholder="Или написать текстом…"></textarea>
    <button class="btn wide" data-act="noteAddText">+ Добавить текст</button>
    <button class="btn primary wide" data-act="notesSend" ${ns.length && left > 0 ? '' : 'disabled'}>📥 Отправить Claude${ns.length ? ' (' + ns.length + ')' : ''}</button>
    <p class="muted small center">${left === Infinity ? 'Ответ — в Чате через несколько минут.' : left > 0 ? `Отправок сегодня осталось: ${left} из ${PARSE_LIMIT}.` : 'На сегодня отправки закончились — можно написать в Чат.'}</p>` };
}
function compressPhoto(file, maxLen, cb) {
  const img = new Image(), url = URL.createObjectURL(file);
  img.onload = () => {
    let size = 1100, q = 0.7, data = '';
    for (let k = 0; k < 8; k++) {
      const sc = Math.min(1, size / Math.max(img.width, img.height));
      const c = document.createElement('canvas'); c.width = Math.round(img.width * sc); c.height = Math.round(img.height * sc);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      data = c.toDataURL('image/jpeg', q);
      if (data.length < maxLen) break;
      size = Math.round(size * 0.82); q = Math.max(0.45, q - 0.07);
    }
    URL.revokeObjectURL(url); cb(data);
  };
  img.onerror = () => { URL.revokeObjectURL(url); toast('Не получилось открыть фото'); };
  img.src = url;
}
// 🎤 Голос → текст средствами телефона (Web Speech API). Нет поддержки — подсказка про 🎤 на клавиатуре.
function micBtn(target) {
  const on = S.rec && S.recTarget === target;
  return `<button class="btn mic ${on ? 'on' : ''}" data-act="mic" data-target="${target}">${on ? '⏹ Готово — остановить' : '🎤 Сказать голосом'}</button>`;
}
function parsesLeft() {
  if (S.me === ADMIN) return Infinity;
  const day = new Date().toDateString();
  const used = Object.values(S.records).filter(r => r.kind === 'comment' && r.parse && !r._del && r.member === S.me && new Date(r.at || 0).toDateString() === day).length;
  return Math.max(0, PARSE_LIMIT - used);
}
function parseCard() {
  const left = parsesLeft();
  return `<section class="card pad parse-card">
    <h2>🧠 Claude разберёт за вас</h2>
    <p class="small"><b>Проще всего — кнопка 🎤 внизу справа:</b> говорите, сколько хочется, листайте сайт, добавляйте 📷 фото — потом ✉️ «Отправить».</p>
    <p class="muted small">Вставьте всё, что собрали — хоть из ChatGPT: кому, сколько лет, что подарить, ссылки, цены, бюджет. Claude заведёт людей, подарки и наборы, а что неясно — спросит в Чате.</p>
    <textarea id="parse_text" rows="6" placeholder="Например:&#10;Мансур и Айша: Амир 9 — конструктор ~2000 ₽, Сафия 6 — книга про космос&#10;Детям сотрудников (20) — сладкий набор: 2 коробки конфет, мандарины&#10;Бюджет на всё — 60 000 ₽"></textarea>
    ${micBtn('parse_text')}
    <button class="btn primary wide" data-act="parseSend" ${left > 0 ? '' : 'disabled'}>📥 Отправить Claude на разбор</button>
    <p class="muted small center">${left === Infinity ? 'Ответ — в Чате через несколько минут.' : left > 0 ? `Не чаще ${PARSE_LIMIT} раз в сутки — сегодня осталось ${left}. Ответ — в Чате через несколько минут.` : `На сегодня разборы закончились (${PARSE_LIMIT} в сутки). Можно написать в Чат.`}</p>
  </section>`;
}
function buyListHtml() {
  const buy = X().items.map(it => ({ it, u: usage(it.id) })).filter(o => o.u.total > 0)
    .sort((a, b) => STATUSES.findIndex(s => s.id === a.it.status) - STATUSES.findIndex(s => s.id === b.it.status) || (a.it.title || '').localeCompare(b.it.title || '', 'ru'));
  return `<section class="card list">${buy.length ? buy.map(({ it, u }) => {
    const st = statusOf(it.status);
    const parts = [u.sets.filter(x => x.count).map(x => `${esc(x.set.name)}: ${fmtQty(x.qty)}×${x.count}`).join(', '), u.persons.length ? `лично: ${fmtQty(u.persons.reduce((a, b) => a + b.qty, 0))}` : ''].filter(Boolean).join(' + ');
    return `<div class="buy-row">${thumb(it, 'thumb sm')}
      <button class="buy-main" data-act="openItem" data-id="${it.id}"><div class="line-title">${esc(it.title)}</div><div class="line-sub">${parts}</div></button>
      <div class="buy-right"><b>${fmtQty(u.total)} ${esc(unitN(u.total, it.unit))}</b><div class="small muted">${it.price ? rub(u.total * num(it.price)) : '— ₽'}</div>
      <button class="st st-${st.id} st-btn" data-act="nextStatus" data-id="${it.id}">${st.icon} ${st.name}</button></div>
    </div>`;
  }).join('') : '<div class="muted pad">Пока нечего: добавьте товары в набор или людям.</div>'}</section>`;
}
/* --- маршрут по шагам --- */
function maybeStartRoute() {
  if (S.route || !S.list || localStorage.getItem('podarki.noAutoRoute')) return;
  const k = 'podarki.rtIntro.' + S.list;
  if (localStorage.getItem(k)) return;
  localStorage.setItem(k, '1');
  const st = routeState(), ci = st.findIndex(x => !x.done);
  if (ci >= 0) S.route = { i: 0 };   // Ильнур 11.12: при первом запуске — сначала
}
function routeView() {
  const st = routeState(), i = Math.min(S.route.i, st.length - 1), x = st[i];
  const f = { people: rtPeople, split: rtSplit, set: rtSet, useful: rtUseful, agree: rtAgree, buy: rtBuy, give: rtGive }[x.id];
  return `<div class="route">
    <div class="rt-head"><button class="icon-btn" data-act="rtClose" aria-label="Выйти из шагов">✕</button>
      <div class="rt-title"><small>Шаг ${i + 1} из ${st.length}</small><b>${x.icon} ${x.title}</b></div><span class="icon-btn"></span></div>
    <div class="rt-dots">${st.map((y, k) => `<button class="rt-dot ${y.done ? 'done' : ''} ${k === i ? 'on' : ''}" data-act="rtGo" data-i="${k}" aria-label="${esc(y.title)}"></button>`).join('')}</div>
    <div class="rt-body" id="rtbody">${f()}</div>
    <div class="rt-foot">${i > 0 ? `<button class="btn" data-act="rtGo" data-i="${i - 1}">←</button>` : ''}
      <button class="btn primary grow" data-act="${i < st.length - 1 ? 'rtNext' : 'rtClose'}">${i < st.length - 1 ? 'Дальше: ' + st[i + 1].title + ' →' : 'Готово ✓'}</button></div>
  </div>`;
}
function rtPeople() {
  const ps = X().people;
  return `<p class="rt-lead">Впишите всех, кому дарим. Удобнее сразу списком — каждый с новой строки, возраст числом: «Амир 7».</p>
    <textarea id="rt_bulk" rows="5" placeholder="Амир 7, сын Айдара (Сады)&#10;Алия 10&#10;Гузель Маратовна"></textarea>
    ${micBtn('rt_bulk')}
    <div class="grid2">
      <div class="field"><label>Кто они</label><select id="rt_group">${GROUPS.map(g => opt(g.id, S.rtGroup || 'emp_kid', g.name)).join('')}</select></div>
      <div class="field"><label>Семья</label><input id="rt_family" list="families" value="${esc(S.rtFamily || '')}" placeholder="Мансур и Айша"></div>
    </div>${familiesList()}
    <button class="btn primary wide" data-act="rtAddPeople">Добавить в список</button>
    <p class="muted small">Много всего сразу — с подарками, ссылками, ценами? Вставьте на главной в «🧠 Claude разберёт» — он заведёт всё сам.</p>
    <p class="muted small">Можно голосом — 🎤 на клавиатуре, или вставить список из заметок.${!API && !ps.length ? ' <button class="linkbtn" data-act="demo">Показать пример</button>' : ''}</p>
    ${ps.length ? `<div class="sub-h">Уже в списке: ${ps.length}</div>` + groupsOf(ps).map(g => { const l = g.people;
      return l.length ? `<div class="rt-names"><div class="muted small">${esc(g.name)}</div>${l.map(p => `<button class="name-chip" data-act="openPerson" data-id="${p.id}">${esc(p.name)}${p.age ? ' · ' + fmtQty(p.age) : ''}</button>`).join('')}</div>` : ''; }).join('') : ''}`;
}
function rtSplit() {
  const ps = X().people;
  if (!ps.length) return `<p class="rt-lead">Сначала добавьте людей — шаг 1.</p>`;
  return `<p class="rt-lead">🍬 <b>Сладкий</b> — общий набор, один на всех. 🎁 <b>Полезный</b> — свой подарок каждому. Нажмите, чтобы переключить.</p>` +
    groupsOf(ps).map(g => { const l = g.people; if (!l.length) return '';
      return `<div class="split-h"><span>${esc(g.name)}</span><span class="row gap"><button class="linkbtn" data-act="groupGift" data-group="${esc(g.key)}" data-g="sweet">всем 🍬</button><button class="linkbtn" data-act="groupGift" data-group="${esc(g.key)}" data-g="useful">всем 🎁</button></span></div>` +
        l.map(p => `<div class="split-row"><span class="grow">${esc(p.name)} <small class="muted">${p.age ? fmtQty(p.age) : ''}</small></span>
          <div class="seg mini"><button class="${p.gift !== 'useful' ? 'on' : ''}" data-act="setGift" data-id="${p.id}" data-g="sweet">🍬</button><button class="${p.gift === 'useful' ? 'on' : ''}" data-act="setGift" data-id="${p.id}" data-g="useful">🎁</button></div></div>`).join(''); }).join('');
}
function rtSet() {
  const sweet = X().people.filter(p => p.gift !== 'useful'), s = X().sets[0];
  if (!X().people.length) return `<p class="rt-lead">Сначала добавьте людей — шаг 1.</p>`;
  if (!sweet.length) return `<p class="rt-lead">У всех полезные подарки — сладкий набор не нужен. Жмите «Дальше».</p>`;
  if (!s) return `<p class="rt-lead">Создадим общий набор — один на всех со сладким подарком.</p><button class="btn primary wide" data-act="rtMakeSet">Создать «Сладкий набор»</button>`;
  return `<p class="rt-lead">Что кладём в набор — один раз. Сайт сам умножит на ${sweet.length} ${plural(sweet.length, 'человека', 'человек', 'человек')}. Количество — кнопками − и +.</p>` +
    X().sets.map(setCard).join('');
}
function rtUseful() {
  const useful = X().people.filter(p => p.gift === 'useful');
  if (!X().people.length) return `<p class="rt-lead">Сначала добавьте людей — шаг 1.</p>`;
  if (!useful.length) return `<p class="rt-lead">Полезных подарков нет — у всех сладкий набор. Жмите «Дальше».</p>`;
  return `<p class="rt-lead">Каждому — свой подарок. «+ Подарок» → вставьте ссылку из магазина или просто название.</p>` +
    useful.map(p => `<section class="card setc"><div class="setc-h"><div><div class="setc-name">${linesOf(p.id).length ? '✅' : '⬜'} ${esc(p.name)}</div>
      <div class="muted small">${[p.age ? fmtQty(p.age) + ' ' + plural(num(p.age), 'год', 'года', 'лет') : '', p.parent, p.note].filter(Boolean).map(esc).join(' · ')}</div></div></div>
      ${linesOf(p.id).map(l => lineRow(l)).join('')}
      <button class="btn sm" data-act="pickFor" data-owner="${p.id}">+ Подарок</button></section>`).join('');
}
function rtAgree() {
  const pend = myPending(), x = X();
  if (!x.items.length) return `<p class="rt-lead">Товаров пока нет — они появятся на шагах «Набор» и «Полезные» (ссылкой или строкой «Мандарины 2 кг 350»).</p>`;
  const against = x.items.filter(it => Object.values(votesOf(it.id)).includes('down'));
  return `<p class="rt-lead">Посмотрите, что предложили, и отметьте 👍 или 👎. Когда все за — товар согласован.</p>` +
    (pend.length ? pend.map(it => `<div class="card agree">${thumb(it, 'thumb')}<div class="grow">
        <button class="ic-title linkish" data-act="openItem" data-id="${it.id}">${esc(it.title)}</button>
        <div class="ic-sub">${it.price ? rub(it.price) + ' / ' + esc(it.unit || 'шт') : 'без цены'} · нужно ${fmtQty(usage(it.id).total)}</div>
        <div class="ic-meta">${votesMini(it.id)}</div>
        <div class="row gap"><button class="btn sm grow" data-act="vote" data-id="${it.id}" data-v="up">👍 За</button><button class="btn sm grow" data-act="vote" data-id="${it.id}" data-v="down">👎 Против</button></div>
      </div></div>`).join('') : `<div class="notice ok-notice">✓ Вы посмотрели всё.</div>`) +
    (against.length ? `<div class="sub-h">Есть возражения</div>` + against.map(itemCard).join('') : '');
}
function rtBuy() {
  const total = grandTotal(), budget = num(season().budget);
  return `<p class="rt-lead">Список собран сам: наборы × люди + личные подарки. Отмечайте, что заказали — нажатием на статус.</p>
    <div class="field inline"><label>Бюджет</label><input data-chg="budget" inputmode="numeric" placeholder="не задан" value="${budget || ''}"><span>₽</span></div>
    <div class="total-row">План закупки: <b>${rub(total)}</b>${budget ? ` · ${total > budget ? '<span class="red">больше бюджета на ' + rub(total - budget) + '</span>' : 'остаётся ' + rub(budget - total)}` : ''}</div>
    ${buyListHtml()}
    <button class="btn wide" data-act="copyList">📋 Скопировать список для магазина / WhatsApp</button>`;
}
function rtGive() {
  const ps = X().people;
  if (!ps.length) return `<p class="rt-lead">Сначала добавьте людей — шаг 1.</p>`;
  return `<p class="rt-lead">Ближе к празднику: отмечайте, кто упакован и кому вручили.</p>` +
    ps.map(p => `<div class="split-row"><span class="grow">${esc(p.name)} <small class="muted">${p.gift === 'useful' ? '🎁' : '🍬'}</small></span>
      <button class="tgl sm ${p.packed ? 'on' : ''}" data-act="toggle" data-id="${p.id}" data-f="packed">📦</button>
      <button class="tgl sm ${p.given ? 'on' : ''}" data-act="toggle" data-id="${p.id}" data-f="given">🎅</button></div>`).join('');
}
function sumView() {
  const x = X(), ps = x.people, total = grandTotal(), budget = num(season().budget);
  const packed = ps.filter(p => p.packed).length, given = ps.filter(p => p.given).length;
  const nogift = ps.filter(p => !hasGift(p)).length;
  const mine = x.items.filter(it => !votesOf(it.id)[S.me]).length;
  const noprice = x.items.filter(it => !num(it.price) && usage(it.id).total).length;
  const notOrdered = x.items.filter(it => it.status === 'ok' && usage(it.id).total).length;
  const buy = x.items.map(it => ({ it, u: usage(it.id) })).filter(o => o.u.total > 0)
    .sort((a, b) => STATUSES.findIndex(s => s.id === a.it.status) - STATUSES.findIndex(s => s.id === b.it.status) || (a.it.title || '').localeCompare(b.it.title || '', 'ru'));
  const todo = [
    nogift && [`👤 ${nogift} ${plural(nogift, 'человек', 'человека', 'человек')} без подарка`, 'goNogift'],
    mine && [`👍 ${mine} ${plural(mine, 'товар ждёт', 'товара ждут', 'товаров ждут')} вашего голоса`, 'goMine'],
    noprice && [`₽ ${noprice} ${plural(noprice, 'товар', 'товара', 'товаров')} без цены`, 'goItems'],
    notOrdered && [`🛒 ${notOrdered} согласовано, но не заказано`, 'goItems'],
  ].filter(Boolean);
  const pct = budget ? Math.min(100, Math.round(total / budget * 100)) : 0;
  return `<section class="banner small"><div class="banner-kicker">${esc(listName())}</div><h1>Итог</h1></section>
    <section class="card pad">
      <div class="kpis">
        <div><div class="kpi">${rub(total)}</div><div class="muted small">план закупки</div></div>
        <div><div class="kpi">${ps.length}</div><div class="muted small">${plural(ps.length, 'человек', 'человека', 'человек')}</div></div>
      </div>
      <div class="field inline"><label>Бюджет</label><input data-chg="budget" inputmode="numeric" placeholder="не задан" value="${budget || ''}"><span>₽</span></div>
      ${budget ? `<div class="bar ${total > budget ? 'over' : ''}"><i style="width:${pct}%"></i></div>
        <div class="small ${total > budget ? 'red' : 'muted'}">${total > budget ? 'Больше бюджета на ' + rub(total - budget) : 'Остаётся ' + rub(budget - total)}</div>` : ''}
      <div class="progress-row"><span>📦 Упаковано ${packed} из ${ps.length}</span><span>🎅 Вручено ${given} из ${ps.length}</span></div>
    </section>
    ${todo.length ? `<h2 class="sec-h">Нужно решить</h2><section class="card list">${todo.map(([t, a]) => `<button class="list-row" data-act="${a}">${t}<span>›</span></button>`).join('')}</section>` : ''}
    <h2 class="sec-h">Что купить <button class="btn sm" data-act="copyList">📋 Скопировать</button></h2>
    <section class="card list">${buy.length ? buy.map(({ it, u }) => {
      const st = statusOf(it.status);
      const parts = [u.sets.filter(s => s.count).map(s => `${esc(s.set.name)}: ${fmtQty(s.qty)}×${s.count}`).join(', '), u.persons.length ? `лично: ${fmtQty(u.persons.reduce((a, b) => a + b.qty, 0))}` : ''].filter(Boolean).join(' + ');
      return `<div class="buy-row">${thumb(it, 'thumb sm')}
        <button class="buy-main" data-act="openItem" data-id="${it.id}"><div class="line-title">${esc(it.title)}</div><div class="line-sub">${parts}</div></button>
        <div class="buy-right"><b>${fmtQty(u.total)} ${esc(unitN(u.total, it.unit))}</b><div class="small muted">${it.price ? rub(u.total * num(it.price)) : '— ₽'}</div>
        <button class="st st-${st.id} st-btn" data-act="nextStatus" data-id="${it.id}">${st.icon} ${st.name}</button></div>
      </div>`;
    }).join('') : '<div class="muted pad">Пока ничего: добавьте товары в наборы или людям.</div>'}</section>
    <div class="fab-row"><button class="btn" data-act="settings">⚙️ Настройки, годы, участники</button></div>`;
}
/* --- Чат с Claude --- */
function claudeState() { return rec('claude_state') || { id: 'claude_state', kind: 'claude', lastSeen: 0, times: ['10:00', '15:00', '20:00'] }; }
function nextCheck() {
  if (API) return 'в течение нескольких минут';   // хранилище будит Claude сигналом
  const times = (claudeState().times || []).slice().sort(); if (!times.length) return 'при следующей проверке';
  const hm = new Date().toTimeString().slice(0, 5);
  const t = times.find(x => x > hm);
  return t ? 'сегодня в ' + t : 'завтра в ' + times[0];
}
function chatUnread() { const read = Number(localStorage.getItem('podarki.chatRead') || 0); return commentsOf('general').filter(c => c.member !== S.me && (c._u || c.at || 0) > read).length; }
function linkify(s) { return esc(s).replace(/https?:\/\/[^\s<]+/g, u => `<a href="${u}" target="_blank" rel="noopener">${u.length > 42 ? u.slice(0, 40) + '…' : u}</a>`).replace(/\n/g, '<br>'); }
function fmtWhen(t) {
  const d = new Date(t || 0), hm = d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
  return new Date().toDateString() === d.toDateString() ? hm : d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' }) + ', ' + hm;
}
function chatView() {
  const list = commentsOf('general'), st = claudeState(), seen = Number(st.lastSeen) || 0, nc = nextCheck();
  const times = (st.times || []).slice().sort();
  return `<div class="page-h"><h1>Чат</h1><p class="muted">Пишите сюда всё: что заказать и кому, списки людей, ссылки, вопросы. 🧠 Claude читает ${API ? 'обычно в течение нескольких минут' : times.length ? 'в ' + times.join(', ') : 'по расписанию'}, разносит по сайту и отвечает здесь.</p></div>
    <section class="card pad chat"><div class="comments">${list.map(c => {
      const m = member(c.member), t = c._u || c.at || 0;
      const tick = c.member === 'claude' ? '' : `<div class="cm-st">${t <= seen ? '✓ Claude прочитал' : '⏳ Claude прочитает ' + nc}</div>`;
      const long = c.text && c.text.length > 400 && !(S.expanded || {})[c.id];
      return `<div class="cm ${c.member === S.me ? 'mine' : ''} ${c.member === 'claude' ? 'claude' : ''}"><div class="cm-who">${esc(m.emoji)} ${esc(m.name)} <span class="muted">${fmtWhen(c.at || t)}</span>${c.parse ? ' <span class="chip sm parse-chip">📥 на разбор</span>' : ''}</div><div class="cm-text">${linkify(long ? c.text.slice(0, 400) + '…' : c.text)}</div>${(c.photos || []).map(ph => `<img class="cm-photo" src="${ph}" alt="">`).join('')}${long ? `<button class="linkbtn small" data-act="showAll" data-id="${c.id}">показать всё</button>` : ''}${tick}</div>`;
    }).join('') || '<div class="muted small">Пока пусто. Напишите первое сообщение — например, список детей.</div>'}</div></section>
    <div class="composer"><textarea id="cm_general" rows="3" placeholder="Например: Амиру конструктор, Сафие книгу про космос. В сладкий набор по 2 коробки конфет."></textarea>
      ${micBtn('cm_general')}
      <button class="btn primary wide" data-act="comment" data-target="general">Отправить</button></div>`;
}
function commentsBlock(target, list) {
  return `<div class="comments">${list.map(c => { const m = member(c.member);
    return `<div class="cm ${c.member === S.me ? 'mine' : ''} ${c.member === 'claude' ? 'claude' : ''}"><div class="cm-who">${esc(m.emoji)} ${esc(m.name)} <span class="muted">${new Date(c.at || c._u || 0).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' })}</span></div><div class="cm-text">${linkify(c.text)}</div></div>`; }).join('') || '<div class="muted small">Пока тихо.</div>'}</div>
    <div class="cm-input"><textarea id="cm_${esc(target)}" rows="1" placeholder="Написать…"></textarea><button class="btn primary" data-act="comment" data-target="${esc(target)}">➤</button></div>`;
}

/* ---------- окна ---------- */
function sheetView() {
  const sh = S.sheet;
  const f = { person: personSheet, newPerson: newPersonSheet, bulk: bulkSheet, item: itemSheet, set: setSheet, pick: pickSheet,
    pickPerson: pickPersonSheet, assign: assignSheet, settings: settingsSheet, ask: askSheet, lists: listsSheet, listForm: listFormSheet, remove: removeSheet, notes: notesSheet }[sh.type];
  if (!f) return '';
  const out = f(sh);
  if (!out) { S.sheet = null; return ''; }
  return `<div class="overlay" data-act="closeBg"><div class="sheet">
    <div class="sheet-head"><button class="icon-btn" data-act="close" aria-label="Закрыть">${sh.back ? '‹' : '✕'}</button>
      <div class="sheet-title">${out.title}</div>${out.right || '<span class="icon-btn"></span>'}</div>
    <div class="sheet-body">${out.body}</div></div></div>`;
}
const opt = (v, cur, label) => `<option value="${esc(v)}" ${String(v) === String(cur || '') ? 'selected' : ''}>${esc(label)}</option>`;
function placesList() {
  const ps = new Set(PLACES); X().people.forEach(p => p.place && ps.add(p.place));
  return `<datalist id="places">${[...ps].map(p => `<option value="${esc(p)}">`).join('')}</datalist>`;
}

function personSheet(sh) {
  const p = rec(sh.id); if (!p) return null;
  const set = p.setId && rec(p.setId);
  const own = linesOf(p.id);
  const prev = p.prevId && S.records[p.prevId];
  const prevGifts = prev ? [...(prev.setId && S.records[prev.setId] ? [S.records[prev.setId].name] : []),
    ...Object.values(S.records).filter(l => l.kind === 'line' && !l._del && l.owner === prev.id).map(l => (S.records[l.itemId] || {}).title).filter(Boolean)] : [];
  return { title: esc(p.name || 'Человек'), body: `
    <div class="field"><label>Имя</label><input data-edit="name" data-id="${p.id}" value="${esc(p.name)}"></div>
    <div class="seg">${[['sweet', '🍬 Обычный подарок'], ['useful', '🎁 Полезный']].map(([g, n]) => `<button class="${(p.gift || 'sweet') === g ? 'on' : ''}" data-act="setGift" data-id="${p.id}" data-g="${g}">${n}</button>`).join('')}</div>
    <div class="grid2">
      <div class="field"><label>Кто это</label><select data-edit="group" data-id="${p.id}">${GROUPS.map(g => opt(g.id, p.group, g.name)).join('')}</select></div>
      <div class="field"><label>Возраст</label><input data-edit="age" data-type="num" data-id="${p.id}" inputmode="numeric" value="${esc(p.age)}" placeholder="—"></div>
    </div>
    <div class="field"><label>Семья</label><input data-edit="family" data-id="${p.id}" list="families" value="${esc(p.family)}" placeholder="например, Мансур и Айша"></div>${familiesList()}
    <h3>🧺 Подарок целиком</h3>
    <div class="field"><label>Набор</label><select data-edit="setId" data-id="${p.id}">${opt('', p.setId, '— без набора —')}${X().sets.map(s => opt(s.id, p.setId, (s.emoji || '🍬') + ' ' + s.name + ' · ' + rub(setCost(s.id)))).join('')}</select></div>
    ${set ? linesOf(set.id).map(l => { const it = rec(l.itemId);
      return skipped(p, it.id)
        ? `<div class="line skipped"><span class="thumb sm"><span>${itemEmoji(it)}</span></span><div class="line-main"><div class="line-title"><s>${esc(it.title)}</s></div><div class="line-sub">убрано — только здесь</div></div><button class="btn sm" data-act="unskip" data-p="${p.id}" data-id="${it.id}">Вернуть</button></div>`
        : lineRow(l, 0, { rmFor: p.id, noStepper: true, note: 'из набора × ' + fmtQty(l.qty) }); }).join('') : ''}
    ${own.map(l => lineRow(l, 0, { rmFor: p.id, note: 'лично' })).join('')}
    ${!own.length && !(set && linesOf(set.id).length) ? '<div class="muted small pad-s">Пока пусто</div>' : ''}
    <button class="btn wide" data-act="pickFor" data-owner="${p.id}">+ Добавить подарок</button>
    <div class="total-row">Подарок стоит: <b>${rub(personCost(p))}</b></div>
    <h3>Статус</h3>
    <div class="toggles">
      <button class="tgl ${p.packed ? 'on' : ''}" data-act="toggle" data-id="${p.id}" data-f="packed">📦 Упакован</button>
      <button class="tgl ${p.given ? 'on' : ''}" data-act="toggle" data-id="${p.id}" data-f="given">🎅 Вручён</button>
    </div>
    <details class="more" ${p.place || p.parent || p.note ? 'open' : ''}><summary>Подробнее: точка, чей, заметка</summary>
      <div class="grid2">
        <div class="field"><label>Точка</label><input data-edit="place" data-id="${p.id}" list="places" value="${esc(p.place)}" placeholder="Сады…"></div>
        <div class="field"><label>Чей / родство</label><input data-edit="parent" data-id="${p.id}" value="${esc(p.parent)}" placeholder="сын Айдара"></div>
      </div>${placesList()}
      <div class="field"><label>Заметка</label><textarea data-edit="note" data-id="${p.id}" rows="2" placeholder="Что любит, размер, аллергия…">${esc(p.note)}</textarea></div>
    </details>
    ${prev ? `<div class="prev"><b>${esc((rec(prev.list) || {}).name || ('В ' + prev.year))} дарили:</b> ${prevGifts.length ? prevGifts.map(esc).join(', ') : '—'}</div>` : ''}
    <div class="muted small pad-s">${[p.addedBy ? esc(byWho(p.addedBy, 'Добавил')) : '', p._by && p._by !== p.addedBy ? 'последняя правка: ' + esc(byWho(p._by)) : ''].filter(Boolean).join(' · ')}</div>
    <button class="btn danger wide" data-act="delPerson" data-id="${p.id}">Удалить из списка</button>` };
}
function newPersonSheet() {
  return { title: 'Новый человек', body: `
    <div class="field"><label>Имя</label><input id="np_name" placeholder="Например, Амир" autocomplete="off"></div>
    <div class="grid2">
      <div class="field"><label>Кто это</label><select id="np_group">${GROUPS.map(g => opt(g.id, 'emp_kid', g.name)).join('')}</select></div>
      <div class="field"><label>Возраст</label><input id="np_age" inputmode="numeric" placeholder="—"></div>
    </div>
    <div class="grid2">
      <div class="field"><label>Точка</label><input id="np_place" list="places" placeholder="Сады…"></div>
      <div class="field"><label>Чей / родство</label><input id="np_parent" placeholder="дочь Айдара"></div>
    </div>${placesList()}
    <div class="seg" id="np_gift">${[['sweet', '🍬 Обычный'], ['useful', '🎁 Полезный']].map(([g, n]) => `<button class="${g === (S.npGift || 'sweet') ? 'on' : ''}" data-act="npGift" data-g="${g}">${n}</button>`).join('')}</div>
    <button class="btn primary wide" data-act="savePerson">Добавить</button>` };
}
function bulkSheet() {
  return { title: 'Добавить списком', body: `
    <p class="muted small">Каждый человек — с новой строки. Можно с возрастом и пояснением:<br><i>Амир 7, сын Айдара (Сады)</i></p>
    <textarea id="bulk_text" rows="8" placeholder="Амир 7&#10;Алия 10, дочь Рустама&#10;Гузель Маратовна"></textarea>
    ${micBtn('bulk_text')}
    <div class="grid2">
      <div class="field"><label>Кто они</label><select id="bulk_group">${GROUPS.map(g => opt(g.id, 'emp_kid', g.name)).join('')}</select></div>
      <div class="field"><label>Семья</label><input id="bulk_family" list="families" placeholder="необязательно"></div>
    </div>${familiesList()}
    <div class="seg">${[['sweet', '🍬 Обычный'], ['useful', '🎁 Полезный']].map(([g, n]) => `<button class="${g === (S.npGift || 'sweet') ? 'on' : ''}" data-act="npGift" data-g="${g}">${n}</button>`).join('')}</div>
    <button class="btn primary wide" data-act="saveBulk">Добавить всех</button>` };
}
function itemSheet(sh) {
  const it = rec(sh.id); if (!it) return null;
  const v = votesOf(it.id), my = v[S.me], u = usage(it.id);
  const src = it.photo || it.image;
  return { title: 'Товар', right: it.url ? `<a class="icon-btn" href="${esc(it.url)}" target="_blank" rel="noopener" aria-label="Открыть в магазине">↗</a>` : '', body: `
    <div class="photo">${src ? `<img src="${esc(src)}" alt="" referrerpolicy="no-referrer" onerror="this.remove()">` : ''}<span>${itemEmoji(it)}</span>
      <label class="btn sm photo-btn">📷 Своё фото<input type="file" accept="image/*" data-chg="photo" data-id="${it.id}" hidden></label></div>
    ${S.previewing[it.id] ? '<div class="notice">⏳ Ищу название, фото и цену в магазине…</div>' : ''}
    <div class="field"><label>Название</label><textarea data-edit="title" data-id="${it.id}" rows="2">${esc(it.title)}</textarea></div>
    <div class="grid2">
      <div class="field"><label>Цена, ₽</label><input data-edit="price" data-type="num" data-id="${it.id}" inputmode="decimal" value="${esc(it.price)}" placeholder="—"></div>
      <div class="field"><label>За</label><select data-edit="unit" data-id="${it.id}">${UNITS.map(x => opt(x, it.unit || 'шт', x)).join('')}</select></div>
    </div>
    <h3>Согласование</h3>
    <div class="vote-list">${listMembers().map(m => `<div class="vote-row"><span>${esc(m.emoji)} ${esc(m.name)}</span><b>${v[m.id] === 'up' ? '👍 за' : v[m.id] === 'down' ? '👎 против' : '<span class="muted">ещё не смотрел(а)</span>'}</b></div>`).join('')}</div>
    <div class="row gap"><button class="btn grow ${my === 'up' ? 'yes' : ''}" data-act="vote" data-id="${it.id}" data-v="up">👍 За</button><button class="btn grow ${my === 'down' ? 'no' : ''}" data-act="vote" data-id="${it.id}" data-v="down">👎 Против</button></div>
    <div class="seg st-seg">${STATUSES.map(s => `<button class="${it.status === s.id ? 'on' : ''}" data-act="setStatus" data-id="${it.id}" data-s="${s.id}">${s.icon}<small>${s.name}</small></button>`).join('')}</div>
    <h3>Кому</h3>
    ${u.sets.map(s => `<div class="use-row">🍬 ${esc(s.set.name)}: ${fmtQty(s.qty)} × ${s.count} чел = <b>${fmtQty(s.qty * s.count)}</b></div>`).join('')}
    ${u.persons.map(o => `<button class="use-row link" data-act="openPerson" data-id="${o.p.id}">🎁 ${esc(o.p.name)} × ${fmtQty(o.qty)}</button>`).join('')}
    ${u.total ? `<div class="total-row">Купить: <b>${fmtQty(u.total)} ${esc(unitN(u.total, it.unit))}</b>${it.price ? ' на ' + rub(u.total * num(it.price)) : ''}</div>` : '<div class="muted small pad-s">Пока никому не назначен</div>'}
    <div class="row gap wrap">${X().sets.map(s => `<button class="btn sm" data-act="toSet" data-id="${it.id}" data-set="${s.id}">+ в «${esc(s.name)}»</button>`).join('')}
      <button class="btn sm" data-act="pickPerson" data-id="${it.id}">🎁 Подарить…</button>${u.total ? `<button class="btn sm" data-act="rmAsk" data-id="${it.id}">✕ Убрать у…</button>` : ''}</div>
    <h3>Обсуждение</h3>
    ${commentsBlock(it.id, commentsOf(it.id))}
    <details class="more"><summary>Подробнее: ссылка, магазин, заметка</summary>
      <div class="field"><label>Ссылка</label><input data-edit="url" data-id="${it.id}" value="${esc(it.url)}" placeholder="https://…" inputmode="url"></div>
      <div class="field"><label>Магазин</label><input data-edit="shop" data-id="${it.id}" value="${esc(it.shop)}"></div>
      <div class="seg">${CATS.map(c => `<button class="${it.cat === c.id ? 'on' : ''}" data-act="setCat" data-id="${it.id}" data-c="${c.id}">${c.icon} ${c.name}</button>`).join('')}</div>
      <div class="field"><label>Заметка</label><textarea data-edit="note" data-id="${it.id}" rows="2" placeholder="Вес, вкус, размер…">${esc(it.note)}</textarea></div>
      <div class="muted small pad-s">Добавил(а): ${esc(member(it.addedBy).name)}</div>
    </details>
    <button class="btn danger wide" data-act="delItem" data-id="${it.id}">Удалить товар</button>` };
}
function setSheet(sh) {
  const s = rec(sh.id); if (!s) return null;
  return { title: 'Набор', body: `
    <div class="grid-e"><div class="field"><label>Значок</label><input data-edit="emoji" data-id="${s.id}" value="${esc(s.emoji || '🍬')}" maxlength="4"></div>
    <div class="field"><label>Название</label><input data-edit="name" data-id="${s.id}" value="${esc(s.name)}"></div></div>
    <div class="field"><label>Для кого / заметка</label><textarea data-edit="note" data-id="${s.id}" rows="2" placeholder="Например: детям сотрудников до 12 лет">${esc(s.note)}</textarea></div>
    <button class="btn danger wide" data-act="delSet" data-id="${s.id}">Удалить набор</button>` };
}
function pickSheet(sh) {
  const owner = rec(sh.owner); if (!owner) return null;
  return { title: owner.kind === 'set' ? 'В набор «' + esc(owner.name) + '»' : 'Подарок: ' + esc(owner.name), body: `
    ${addLinkBox('picklink', 'pickAddLink')}
    <input id="pq" class="search" type="search" placeholder="Или выберите из товаров" value="${esc(S.pq)}">
    <div id="picklist">${pickList()}</div>` };
}
function pickList() {
  const owner = rec(S.sheet.owner); if (!owner) return '';
  const want = owner.kind === 'set' ? 'sweet' : owner.gift === 'useful' ? 'useful' : 'sweet';
  const q = S.pq.trim().toLowerCase();
  const have = {}; linesOf(owner.id).forEach(l => { have[l.itemId] = l.qty; });
  const its = X().items.filter(it => !q || (it.title || '').toLowerCase().includes(q))
    .sort((a, b) => (b.cat === want) - (a.cat === want));
  if (!its.length) return '<div class="muted center pad">Товаров нет — добавьте по ссылке выше</div>';
  return its.map(it => `<button class="pick-row" data-act="pick" data-id="${it.id}">${thumb(it, 'thumb sm')}
    <div class="grow"><div class="line-title">${esc(it.title)}</div><div class="line-sub">${it.price ? rub(it.price) : 'без цены'} · ${statusOf(it.status).icon} ${statusOf(it.status).name}</div></div>
    <span class="pick-add">${have[it.id] ? '✓ ' + fmtQty(have[it.id]) : '+'}</span></button>`).join('');
}
function pickPersonSheet(sh) {
  const it = rec(sh.id); if (!it) return null;
  const has = {}; X().lines.forEach(l => { if (l.itemId === it.id) has[l.owner] = l; });
  return { title: 'Кому: ' + esc(it.title).slice(0, 40), body: `<p class="muted small">Нажмите на человека — добавить или убрать.</p>` +
    groupsOf(X().people).map(g => { const list = g.people; if (!list.length) return '';
      return `<div class="sub-h">${esc(g.name)}</div>` + list.map(p => `<button class="pick-row" data-act="togglePersonItem" data-id="${it.id}" data-p="${p.id}">
        <div class="ava sm ${p.gift === 'useful' ? 'useful' : 'sweet'}">${esc((p.name || '?').charAt(0))}</div><div class="grow">${esc(p.name)} <span class="muted small">${p.gift === 'useful' ? '🎁' : '🍬'}</span></div>
        <span class="pick-add ${has[p.id] ? 'on' : ''}">${has[p.id] ? '✓' : '+'}</span></button>`).join(''); }).join('') };
}
function assignSheet(sh) {
  const s = rec(sh.id); if (!s) return null;
  return { title: 'Кому «' + esc(s.name) + '»', body: `<p class="muted small">У человека один набор. Нажмите — назначить или снять.</p>
    <div class="row gap wrap"><button class="btn sm" data-act="assignAll" data-id="${s.id}" data-mode="sweet">Всем 🍬 обычным</button><button class="btn sm" data-act="assignAll" data-id="${s.id}" data-mode="none">Снять у всех</button></div>` +
    groupsOf(X().people).map(g => { const list = g.people; if (!list.length) return '';
      return `<div class="sub-h">${esc(g.name)}</div>` + list.map(p => { const on = p.setId === s.id, other = !on && p.setId && rec(p.setId);
        return `<button class="pick-row" data-act="toggleAssign" data-id="${s.id}" data-p="${p.id}">
          <div class="ava sm ${p.gift === 'useful' ? 'useful' : 'sweet'}">${esc((p.name || '?').charAt(0))}</div>
          <div class="grow">${esc(p.name)} <span class="muted small">${p.gift === 'useful' ? '🎁' : '🍬'}${other ? ' · сейчас «' + esc(other.name) + '»' : ''}</span></div>
          <span class="pick-add ${on ? 'on' : ''}">${on ? '✓' : '+'}</span></button>`; }).join(''); }).join('') };
}
function removeSheet(sh) {
  const it = rec(sh.itemId); if (!it) return null;
  const hs = holders(it.id), from = sh.from && rec(sh.from), keep = S.rmKeep || (S.rmKeep = new Set());
  const n = hs.filter(h => !keep.has(h.p.id)).length;
  const inSet = X().lines.some(l => l.itemId === it.id && (rec(l.owner) || {}).kind === 'set');
  return { title: 'Убрать позицию', body: `
    <div class="line">${thumb(it, 'thumb sm')}<div class="line-main"><div class="line-title">${esc(it.title)}</div>
      <div class="line-sub">сейчас у ${hs.length} ${plural(hs.length, 'человека', 'человек', 'человек')}${inSet ? ' · есть в наборе' : ''}</div></div></div>
    ${from ? `<button class="btn primary wide" data-act="rmOnly">Только здесь: ${esc(from.name)}</button>` : ''}
    <button class="btn danger wide" data-act="rmAll">У всех (${hs.length})</button>
    ${hs.length > 1 ? `<div class="sub-h">У всех, кроме…</div>
      <p class="muted small">Отметьте, у кого оставить (например, Бабаю) — у остальных уберу.</p>
      ${hs.map(h => `<button class="pick-row" data-act="rmKeep" data-p="${h.p.id}">
        <div class="ava sm ${h.p.gift === 'useful' ? 'useful' : 'sweet'}">${esc((h.p.name || '?').charAt(0))}</div>
        <div class="grow">${esc(h.p.name)} <span class="muted small">${h.via === 'own' ? 'лично' : 'в наборе'} × ${fmtQty(h.qty)}</span></div>
        <span class="pick-add ${keep.has(h.p.id) ? 'on' : ''}">${keep.has(h.p.id) ? '✓ оставить' : 'убрать'}</span></button>`).join('')}
      <button class="btn wide ${keep.size && n ? 'primary' : ''}" data-act="rmExcept" ${keep.size && n ? '' : 'disabled'}>${keep.size ? `Убрать у ${n} · оставить у ${keep.size}` : 'Отметьте, у кого оставить'}</button>` : ''}
    <p class="muted small">Сам товар останется во вкладке «Подарки → Все товары» — оттуда его можно удалить совсем.</p>` };
}
function removeItemFrom(itemId, ids) {
  batch(() => ids.forEach(pid => {
    const p = rec(pid); if (!p) return;
    X().lines.filter(l => l.owner === pid && l.itemId === itemId).forEach(l => remove(l.id));
    if (p.setId && rec(p.setId) && linesOf(p.setId).some(l => l.itemId === itemId) && !skipped(p, itemId)) upd(pid, { skip: (p.skip || []).concat(itemId) });
  }));
}
function removeItemEverywhere(itemId) {
  batch(() => {
    X().lines.filter(l => l.itemId === itemId).forEach(l => remove(l.id));
    X().people.filter(p => skipped(p, itemId)).forEach(p => upd(p.id, { skip: p.skip.filter(x => x !== itemId) }));
  });
}
function noListView() {
  return emptyState('Списков пока нет', 'Список — это праздник и круг людей, кто его видит. Например «8 Марта · мои» видите только вы.',
    `<button class="btn primary" data-act="newList">+ Новый список</button>`);
}
function listsSheet() {
  const ls = lists();
  return { title: 'Списки', body: `
    <p class="muted small">Каждый список — свой праздник и свой круг. Чужие списки сюда даже не загружаются.</p>
    ${ls.map(l => `<div class="lrow ${l.id === S.list ? 'on' : ''}">
      <button class="lrow-main" data-act="switchList" data-id="${l.id}"><div class="lrow-name">${esc(occ(l.occasion).emoji)} ${esc(l.name)}</div><div class="muted small">${esc(whoSees(l))}</div></button>
      <button class="icon-btn" data-act="editList" data-id="${l.id}" aria-label="Изменить">✎</button></div>`).join('') || '<div class="muted">Списков пока нет</div>'}
    <button class="btn primary wide" data-act="newList">+ Новый список</button>` };
}
function lfAutoName(f) {
  const m = f.members || [];
  const who = m.length === 1 && m[0] === S.me ? 'мои' : FAMILY.every(x => m.includes(x)) && m.length === FAMILY.length ? 'семья' : m.map(id => member(id).name).join(', ');
  return occ(f.occasion).name + ' ' + f.year + ' · ' + who;
}
function listFormSheet(sh) {
  const l = sh.id ? rec(sh.id) : null;
  if (!S.lf) S.lf = l ? { occasion: l.occasion, year: l.year, name: l.name, members: (l.members || []).slice(), touched: true }
    : { occasion: 'ng', year: seasonNow(), members: [S.me], name: '', touched: false };
  const f = S.lf;
  const ms = members().slice().sort((a, b) => ((FAMILY.indexOf(a.id) + 1) || 9) - ((FAMILY.indexOf(b.id) + 1) || 9));
  return { title: l ? 'Список' : 'Новый список', body: `
    <div class="sub-h">Праздник</div>
    <div class="chips wrap">${OCCASIONS.map(o => `<button class="chip ${f.occasion === o.id ? 'on' : ''}" data-act="lfOcc" data-id="${o.id}">${o.emoji} ${o.name}</button>`).join('')}</div>
    <div class="grid2">
      <div class="field"><label>Год</label><input id="lf_year" data-chg="lfYear" inputmode="numeric" value="${esc(f.year)}"></div>
      <div></div>
    </div>
    <div class="sub-h">Кто видит</div>
    <div class="chips wrap">${ms.map(m => { const on = f.members.includes(m.id), self = m.id === S.me;
      return `<button class="chip ${on ? 'on' : ''}" data-act="lfMem" data-id="${esc(m.id)}" ${self ? 'disabled' : ''}>${on ? '✓ ' : ''}${esc(m.emoji)} ${esc(m.name)}${self ? ' (вы)' : ''}</button>`; }).join('')}</div>
    <p class="muted small">${f.members.length === 1 ? '🔒 Только вы. Остальные этот список не увидят и не узнают о нём.' : 'Видят и правят все отмеченные.'}</p>
    <div class="field"><label>Название</label><input id="lf_name" value="${esc(f.touched ? f.name : lfAutoName(f))}"></div>
    <button class="btn primary wide" data-act="saveList">${l ? 'Сохранить' : 'Создать список'}</button>
    ${l ? `<button class="btn wide" data-act="nextYear" data-id="${l.id}">${esc(occ(l.occasion).emoji)} Начать ${esc(occ(l.occasion).name)} ${Number(l.year) + 1}: перенести людей и наборы</button>
      ${l.owner === S.me || S.me === ADMIN ? `<button class="btn danger wide" data-act="delList" data-id="${l.id}">Удалить список</button>` : ''}` : ''}` };
}
function settingsSheet() {
  const ms = members();
  const ws = wishes(), mine = S.me === 'ilnur' ? ws : ws.filter(w => w.member === S.me || w.status !== 'rejected');
  return { title: S.me === 'ilnur' ? 'Кабинет Ильнура' : 'Кабинет · ' + esc(member(S.me).name), body: `
    <h3>🛠 Пожелания к сайту</h3>
    ${S.me === 'ilnur' ? '<p class="muted small">Сюда приходят вопросы по программе и пожелания. Нажмёте «Даю добро» — Claude доделает, сайт обновится сам.</p>' : ''}
    ${mine.length ? mine.map(wishCard).join('') : '<div class="muted small">Пока пожеланий нет.</div>'}
    <button class="btn wide" data-act="askWish">+ Пожелание к сайту</button>
    <h3>📋 Мои списки</h3>
    ${lists().map(l => `<button class="lrow-main lrow ${l.id === S.list ? 'on' : ''}" data-act="switchList" data-id="${l.id}"><div class="lrow-name">${esc(occ(l.occasion).emoji)} ${esc(l.name)}</div><div class="muted small">${esc(whoSees(l))}</div></button>`).join('') || '<div class="muted small">Пока нет</div>'}
    <button class="btn wide" data-act="newList">+ Новый список</button>
    ${!API ? `<h3>Кто я (демо)</h3>
    <div class="chips">${ms.map(m => `<button class="chip ${S.me === m.id ? 'on' : ''}" data-act="iam" data-id="${esc(m.id)}">${esc(m.emoji)} ${esc(m.name)}</button>`).join('')}</div>` : ''}
    ${S.me === ADMIN || !API ? `<h3>Участники</h3>
    ${ms.map((m, i) => `<div class="grid-e"><div class="field"><input data-chg="memberEmoji" data-i="${i}" value="${esc(m.emoji)}" maxlength="4"></div><div class="field"><input data-chg="memberName" data-i="${i}" value="${esc(m.name)}"></div></div>`).join('')}` : ''}
    <h3>На экран «Домой»</h3>
    <p class="small">🍏 iPhone: открыть в Safari → «Поделиться» <b>⬆</b> (не видно — «⋯» справа внизу → «Поделиться») → «На экран "Домой"» → «Добавить».<br>🤖 Android: Chrome → ⋮ → «Добавить на главный экран» или «Установить приложение».<br>⚠️ На iPhone у иконки своя память — вносите всё уже из иконки.</p>
    <h3>Хранение</h3>
    <p class="small">${API ? `Данные — в общем хранилище. Каждый видит только свои списки. ${S.syncedAt ? 'Последняя сверка: ' + new Date(S.syncedAt).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }) : ''}${S.outbox.length ? ` · ждут отправки: ${S.outbox.length}` : ''}` : 'Пока данные только на этом телефоне. Когда подключим общее хранилище, сайт предложит их перенести.'}</p>
    <p class="muted small">Версия сайта: ${VERSION}. Обновляется сама.</p>
    <div class="row gap wrap"><button class="btn sm" data-act="backup">💾 Скачать копию</button>${API ? '<button class="btn sm" data-act="syncNow">🔄 Сверить сейчас</button><button class="btn sm" data-act="logout">Выйти / другой человек</button>' : '<button class="btn sm" data-act="logout">🚪 Выйти на экран входа</button><button class="btn sm" data-act="demo">Заполнить примером</button><button class="btn sm danger" data-act="clearDemo">Убрать пример</button>'}</div>` };
}

/* ---------- действия ---------- */
const ACT = {
  tab(d) { S.tab = d.id; localStorage.setItem('podarki.tab', d.id); S.sheet = null; render(true); window.scrollTo(0, d.id === 'chat' ? document.body.scrollHeight : 0); },
  filter(d) { S.filter = d.id; render(true); },
  ifilter(d) { S.itemFilter = d.id; render(true); },
  collapse(d) { S.collapsed[d.id] = !S.collapsed[d.id]; render(true); },
  openPerson(d) { S.sheet = { type: 'person', id: d.id, back: S.sheet && S.sheet.type !== 'person' ? S.sheet : null, keepScroll: true }; render(true); },
  openItem(d) { S.sheet = { type: 'item', id: d.id, back: S.sheet && S.sheet.type !== 'item' ? S.sheet : null, keepScroll: true }; render(true); },
  openSet(d) { S.sheet = { type: 'set', id: d.id }; render(true); },
  newPerson() { S.sheet = { type: 'newPerson' }; render(true); setTimeout(() => { const i = $('#np_name'); if (i) i.focus(); }, 50); },
  bulk() { S.sheet = { type: 'bulk' }; render(true); },
  settings() { S.sheet = { type: 'settings' }; render(true); },
  close() { S.sheet = S.sheet && S.sheet.back ? S.sheet.back : null; S.pq = ''; render(true); if (!S.sheet && S.updateReady) checkUpdate(); },
  closeBg(d, el, e) { if (e.target === el) ACT.close(); },
  iamRun(d, el) {
    // шутка для Айши (Ильнур 11.12): плитка удирает 10 раз и комментирует, потом даётся
    if (S.runLeft === undefined) S.runLeft = RUN_SAYS.length;
    if (S.runLeft <= 0) { confetti(); ACT.iam(d); toast('🎉 Поймала! Добро пожаловать, Айша!'); return; }
    const k = RUN_SAYS.length - S.runLeft; // 0…9
    S.runLeft--;
    const last = S.runLeft === 0;
    const r = el.getBoundingClientRect(), off = el._off || { x: 0, y: 0 };
    const baseX = r.left - off.x, baseY = r.top - off.y;
    const W = window.innerWidth, H = window.innerHeight, m = 12;
    let tx = baseX, ty = baseY;
    if (!last) {
      for (let i = 0; i < 30; i++) {
        tx = 40 + Math.random() * Math.max(1, W - r.width - 80);
        ty = 80 + Math.random() * Math.max(1, H - r.height - 120);
        if (Math.hypot(tx - r.left, ty - r.top) > (k === 8 ? 90 : 220)) break;   // на 9-й раз «устала» — отбегает чуть-чуть
      }
    }
    el._off = { x: tx - baseX, y: ty - baseY };
    const rot = k === 4 ? 720 : last ? 0 : Math.round(Math.random() * 40 - 20);   // на «станцуй» — кружится
    el.style.transition = k === 8 ? 'transform 1.4s ease-in-out' : '';
    el.style.transform = `translate(${Math.round(el._off.x)}px, ${Math.round(el._off.y)}px) rotate(${rot}deg) scale(${k === 6 ? 0.8 : 1})`;
    el.classList.add('running');
    const b = el.querySelector('.who-bubble'); if (b) { const cx = tx + r.width / 2; b.classList.toggle('al-r', cx > W * 0.66); b.classList.toggle('al-l', cx < W * 0.34); b.textContent = RUN_SAYS[k]; b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop'); }
    if (navigator.vibrate) navigator.vibrate(k === 8 ? [20, 60, 20] : 25);
  },
  iam(d) {
    if (API && !S.pin) { S.loginAs = d.id; render(true); setTimeout(() => { const i = $('#pin'); if (i) i.focus(); }, 50); return; }
    S.me = d.id; localStorage.setItem('podarki.me', d.id); invalidate(); render(true);
  },
  loginBack() { S.loginAs = ''; S.runLeft = undefined; render(true); },
  async pin(d, el) {
    const v = ($('#pin').value || '').trim(); if (!v) return;
    if (el) { el.disabled = true; el.textContent = 'Проверяю…'; }
    S.pin = v;
    const done = me => { S.me = me; S.loginAs = ''; localStorage.setItem('podarki.me', me); localStorage.setItem('podarki.pin', v); invalidate(); render(true); sync(); };
    try {
      const j = await call({ action: 'ping' });
      if (j.me && S.loginAs && j.me !== S.loginAs) { S.pin = ''; render(true); toast('Это PIN другого человека'); return; }
      done(j.me || S.loginAs);
    } catch (e) {
      if (e.code === 'pin') { S.pin = ''; render(true); toast('PIN-код не подошёл'); }
      else if (e.code === 'busy') { S.pin = ''; render(true); toast('Вход закрыт на час: было много неверных PIN. Попробуйте позже.'); }
      else { done(S.loginAs); toast('Нет связи — проверю PIN, когда появится'); }
    }
  },
  logout() {
    if (!API) { S.me = ''; localStorage.removeItem('podarki.me'); S.sheet = null; S.route = null; S.runLeft = undefined; render(true); window.scrollTo(0, 0); return; }
    if (!confirm(S.outbox.length ? 'Есть неотправленные изменения (' + S.outbox.length + '). Всё равно выйти?' : 'Выйти? Войти снова — по своему PIN-коду.')) return;
    ['podarki.pin', 'podarki.me', 'podarki.list', LS_KEY].forEach(k => localStorage.removeItem(k));
    Object.assign(S, { records: {}, outbox: [], lastSync: 0, me: '', pin: '', loginAs: '', list: '', sheet: null, runLeft: undefined });
    invalidate(); render(true);
  },
  lists() { S.sheet = { type: 'lists' }; render(true); },
  giftsSeg(d) { S.giftsSeg = d.id; render(true); },
  noteMic() {
    if (S.rec) { const same = S.recTarget === 'note'; try { S.rec.stop(); } catch (e) {} if (same) return; }
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) { S.sheet = { type: 'notes' }; render(true); toast('Кнопка 🎤 здесь не работает — нажмите в поле и 🎤 на клавиатуре'); setTimeout(() => { const t = $('#note_text'); if (t) t.focus(); }, 80); return; }
    const r = new SR();
    r.lang = 'ru-RU'; r.interimResults = true; r.continuous = true;
    let fin = '';
    S.recLive = '';
    r.onresult = e => {
      let inter = '';
      for (let i = e.resultIndex; i < e.results.length; i++) { const t = e.results[i][0].transcript; if (e.results[i].isFinal) fin += t + ' '; else inter += t; }
      S.recLive = fin + inter;
      const el = $('#reclive'); if (el) el.textContent = S.recLive;
    };
    r.onerror = e => { toast(e.error === 'not-allowed' || e.error === 'service-not-allowed' ? 'Разрешите сайту микрофон — или 🎤 на клавиатуре' : e.error === 'no-speech' ? 'Не расслышал — попробуйте ещё раз' : 'Голос не включился — попробуйте 🎤 на клавиатуре'); };
    r.onend = () => {
      const t = (fin || S.recLive || '').trim();
      S.rec = null; S.recTarget = ''; S.recLive = '';
      if (t) { notes().push({ type: 'voice', text: t, at: Date.now() }); saveNotes(); toast('Записал. Заметок для Claude: ' + notes().length + ' — можно ещё или ✉️ Отправить'); }
      render(true);
    };
    try { r.start(); S.rec = r; S.recTarget = 'note'; render(true); }
    catch (e) { S.rec = null; toast('Голос не включился — попробуйте 🎤 на клавиатуре'); }
  },
  notesOpen() { S.sheet = { type: 'notes', keepScroll: true }; render(true); },
  noteDel(d) { notes().splice(Number(d.i), 1); saveNotes(); render(true); },
  noteAddText() {
    const t = ($('#note_text') || {}).value || ''; if (!t.trim()) { toast('Напишите текст'); return; }
    notes().push({ type: 'text', text: t.trim(), at: Date.now() }); saveNotes(); $('#note_text').value = ''; render(true);
  },
  notesSend() {
    if (S.rec) { try { S.rec.stop(); } catch (e) {} }
    const ns = notes(); if (!ns.length) return;
    if (parsesLeft() <= 0) { toast('На сегодня отправки закончились — напишите в Чат'); return; }
    const texts = ns.filter(x => x.type !== 'photo').map(x => x.text.trim()).filter(Boolean);
    let photos = ns.filter(x => x.type === 'photo').map(x => x.photo);
    while (photos.join('').length > 240000 && photos.length) photos.pop();   // предел записи в хранилище
    const dropped = ns.filter(x => x.type === 'photo').length - photos.length;
    const text = (texts.length ? texts.map((t, i) => (texts.length > 1 ? (i + 1) + ') ' : '') + t).join('\n') : '(только фото)');
    put(Object.assign({ id: uid('cm'), kind: 'comment', target: 'general', parse: true, text: text.slice(0, 60000), photos, member: S.me, at: Date.now() }, scope()));
    S.notesArr = []; saveNotes();
    S.sheet = null; S.tab = 'chat'; localStorage.setItem('podarki.tab', 'chat'); render(true);
    window.scrollTo(0, document.body.scrollHeight);
    toast('Отправлено Claude' + (dropped ? ` (фото не влезли: ${dropped} — отправьте отдельно)` : '') + ' — ответ в Чате через несколько минут');
  },
  mic(d) {
    if (S.rec) { const same = S.recTarget === d.target; try { S.rec.stop(); } catch (e) {} if (same) return; }
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    const ta = $('#' + d.target); if (!ta) return;
    if (!SR) { toast('На этом телефоне кнопка не работает — нажмите в поле и 🎤 на клавиатуре'); ta.focus(); return; }
    const r = new SR();
    r.lang = 'ru-RU'; r.interimResults = true; r.continuous = true;
    const base = ta.value ? ta.value.replace(/\s*$/, ' ') : '';
    let fin = '';
    r.onresult = e => {
      let inter = '';
      for (let i = e.resultIndex; i < e.results.length; i++) { const t = e.results[i][0].transcript; if (e.results[i].isFinal) fin += t + ' '; else inter += t; }
      const el = $('#' + d.target); if (el) el.value = base + fin + inter;
    };
    r.onerror = e => { toast(e.error === 'not-allowed' || e.error === 'service-not-allowed' ? 'Разрешите сайту микрофон — или 🎤 на клавиатуре' : e.error === 'no-speech' ? 'Не расслышал — попробуйте ещё раз' : 'Голос не включился — нажмите в поле и 🎤 на клавиатуре'); };
    r.onend = () => { S.rec = null; S.recTarget = ''; render(true); const el = $('#' + d.target); if (el && fin) el.value = (base + fin).trim(); };
    try { r.start(); S.rec = r; S.recTarget = d.target; render(true); toast('Говорите… Нажмите «Готово», когда закончите'); }
    catch (e) { S.rec = null; toast('Голос не включился — нажмите в поле и 🎤 на клавиатуре'); }
  },
  parseSend() {
    if (S.rec) { try { S.rec.stop(); } catch (e) {} S.rec = null; }
    const ta = $('#parse_text'), text = (ta && ta.value || '').trim();
    if (text.length < 5) { toast('Вставьте текст для разбора'); return; }
    if (parsesLeft() <= 0) { toast('На сегодня разборы закончились — напишите в Чат'); return; }
    put(Object.assign({ id: uid('cm'), kind: 'comment', target: 'general', parse: true, text: text.slice(0, 60000), member: S.me, at: Date.now() }, scope()));
    ta.value = ''; S.tab = 'chat'; localStorage.setItem('podarki.tab', 'chat'); render(true);
    window.scrollTo(0, document.body.scrollHeight);
    toast('Отправлено Claude — ответ в Чате через несколько минут');
  },
  showAll(d) { S.expanded = S.expanded || {}; S.expanded[d.id] = true; render(true); },
  rmAsk(d) { S.rmKeep = new Set(); S.sheet = { type: 'remove', itemId: d.id, from: d.p || '', back: S.sheet, keepScroll: true }; render(true); },
  rmKeep(d) { const k = S.rmKeep || (S.rmKeep = new Set()); if (k.has(d.p)) k.delete(d.p); else k.add(d.p); render(true); },
  rmOnly() { const sh = S.sheet; removeItemFrom(sh.itemId, [sh.from]); toast('Убрано: ' + (rec(sh.from) || {}).name); ACT.close(); },
  rmAll() {
    const sh = S.sheet, it = rec(sh.itemId), n = holders(sh.itemId).length;
    if (n > 1 && !confirm('Убрать «' + it.title + '» у всех (' + n + ')?')) return;
    removeItemEverywhere(sh.itemId); toast('Убрано у всех'); ACT.close();
  },
  rmExcept() {
    const sh = S.sheet, keep = S.rmKeep || new Set(), ids = holders(sh.itemId).map(h => h.p.id).filter(id => !keep.has(id));
    if (!keep.size || !ids.length) return;
    removeItemFrom(sh.itemId, ids); toast('Убрано у ' + ids.length + ', оставлено у ' + keep.size); ACT.close();
  },
  unskip(d) { const p = rec(d.p); if (p) upd(p.id, { skip: (p.skip || []).filter(x => x !== d.id) }); },
  rtGo(d) {
    const st = routeState(), i = Math.max(0, Math.min(st.length - 1, Number(d.i) || 0));
    if (S.route && S.route.i !== i && st[S.route.i] && st[S.route.i].id === 'split') markVisited('split');
    if (st[i].id === 'set') rtPrepareSet();
    S.route = { i }; S.sheet = null; render(true);
    const b = $('#rtbody'); if (b) b.scrollTop = 0;
  },
  rtNext() { const st = routeState(); markVisited(st[S.route.i].id); ACT.rtGo({ i: S.route.i + 1 }); },
  rtClose() { const st = routeState(); if (S.route) markVisited(st[S.route.i].id); S.route = null; S.tab = 'home'; localStorage.setItem('podarki.tab', 'home'); render(true); window.scrollTo(0, 0); },
  rtAddPeople() {
    const ta = $('#rt_bulk'), group = $('#rt_group').value; S.rtGroup = group;
    S.rtFamily = ($('#rt_family').value || '').trim();
    const n = addPeopleFromText(ta.value, group, '', S.rtFamily);
    if (!n) { toast('Впишите хотя бы одно имя'); return; }
    ta.value = ''; render(true); toast('Добавлено: ' + n);
  },
  rtMakeSet() { rtPrepareSet(true); render(true); },
  groupGift(d) { batch(() => X().people.filter(p => groupKey(p) === d.group && p.gift !== d.g).forEach(p => upd(p.id, { gift: d.g }))); },
  switchList(d) { S.list = d.id; localStorage.setItem('podarki.list', d.id); invalidate(); S.sheet = null; S.filter = 'all'; S.itemFilter = 'all'; render(true); window.scrollTo(0, 0); toast(listName()); },
  newList() { S.lf = null; S.sheet = { type: 'listForm', back: S.sheet && S.sheet.type !== 'listForm' ? S.sheet : null }; render(true); },
  editList(d) { S.lf = null; S.sheet = { type: 'listForm', id: d.id, back: S.sheet }; render(true); },
  lfOcc(d) { lfKeepName(); S.lf.occasion = d.id; render(true); },
  lfMem(d) { if (d.id === S.me) return; lfKeepName(); const m = S.lf.members; S.lf.members = m.includes(d.id) ? m.filter(x => x !== d.id) : m.concat(d.id); render(true); },
  saveList() {
    lfKeepName();
    const f = S.lf, id = S.sheet.id;
    const year = Number(f.year) || seasonNow(), name = (f.touched ? f.name : lfAutoName(f)).trim() || lfAutoName(f);
    const members = f.members.includes(S.me) ? f.members : f.members.concat(S.me);
    if (id) upd(id, { name, occasion: f.occasion, year, members });
    else { const l = put({ id: uid('list'), kind: 'list', name, occasion: f.occasion, year, members, owner: S.me, created: Date.now() }); S.list = l.id; localStorage.setItem('podarki.list', l.id); }
    S.lf = null; S.sheet = null; invalidate(); render(true); toast(id ? 'Сохранено' : 'Список создан');
  },
  delList(d) {
    const l = rec(d.id); if (!l || !confirm('Удалить список «' + l.name + '»? Люди и товары в нём пропадут из вида.')) return;
    remove(l.id); S.lf = null; S.sheet = null; S.list = ''; invalidate(); render(true);
  },
  nextYear(d) {
    const l = rec(d.id); if (!l) return;
    const to = Number(l.year) + 1;
    if (!confirm(`Начать «${occ(l.occasion).name} ${to}»? Перенесу людей (детям +1 год) и наборы с товарами. Личные подарки не переносятся.`)) return;
    const src = Object.values(S.records).filter(r => !r._del && r.list === l.id);
    const nl = { id: uid('list'), kind: 'list', name: String(l.name).includes(String(l.year)) ? String(l.name).replace(String(l.year), String(to)) : l.name + ' ' + to,
      occasion: l.occasion, year: to, members: (l.members || []).slice(), owner: S.me, created: Date.now() };
    const sc = { list: nl.id, year: to }, map = {};
    batch(() => {
      put(nl);
      src.filter(r => r.kind === 'set').forEach(s => { map[s.id] = uid('set'); put(Object.assign({}, s, sc, { id: map[s.id], created: Date.now() })); });
      src.filter(r => r.kind === 'line' && map[r.owner]).forEach(ln => {
        const it = S.records[ln.itemId]; if (!it || it._del) return;
        if (!map[it.id]) { map[it.id] = uid('it'); put(Object.assign({}, it, sc, { id: map[it.id], status: 'idea', created: Date.now() })); }
        put(Object.assign({ id: uid('ln'), kind: 'line', owner: map[ln.owner], itemId: map[it.id], qty: ln.qty }, sc));
      });
      src.filter(r => r.kind === 'person').forEach(p => put(Object.assign({}, p, sc, { id: uid('p'), age: p.age ? num(p.age) + 1 : '', setId: map[p.setId] || '', packed: false, given: false, skip: [], prevId: p.id })));
      const b = src.find(r => r.kind === 'season'); if (b) put(Object.assign({}, b, sc, { id: 'season_' + nl.id }));
    });
    S.list = nl.id; localStorage.setItem('podarki.list', nl.id); S.lf = null; S.sheet = null; invalidate(); render(true); toast('Начат: ' + nl.name);
  },
  setGift(d) { upd(d.id, { gift: d.g }); },
  npGift(d) { S.npGift = d.g; document.querySelectorAll('[data-act="npGift"]').forEach(b => b.classList.toggle('on', b.dataset.g === d.g)); },
  savePerson() {
    const name = $('#np_name').value.trim(); if (!name) { toast('Впишите имя'); return; }
    const group = $('#np_group').value;
    const p = put({ id: uid('p'), kind: 'person', ...scope(), name, group, age: $('#np_age').value.trim() ? num($('#np_age').value) : '',
      place: $('#np_place').value.trim(), parent: $('#np_parent').value.trim(), gift: S.npGift || (GROUPS.find(g => g.id === group) || {}).gift || 'sweet',
      setId: '', packed: false, given: false, note: '', addedBy: S.me, created: Date.now() });
    S.sheet = { type: 'person', id: p.id }; S.npGift = ''; render(true); toast('Добавлен(а): ' + name);
  },
  saveBulk() {
    const n = addPeopleFromText($('#bulk_text').value, $('#bulk_group').value, S.npGift, ($('#bulk_family').value || '').trim());
    if (!n) { toast('Список пустой'); return; }
    $('#bulk_text').value = '';
    S.sheet = null; S.npGift = ''; render(true); toast('Добавлено: ' + n);
  },
  delPerson(d) { const p = rec(d.id); if (!p || !confirm('Удалить «' + p.name + '» из списка?')) return; batch(() => { linesOf(p.id).forEach(l => remove(l.id)); remove(p.id); }); S.sheet = null; render(true); },
  toggle(d) { const r = rec(d.id); if (r) upd(d.id, { [d.f]: !r[d.f] }); },
  pickFor(d) { S.pq = ''; S.sheet = { type: 'pick', owner: d.owner, back: S.sheet }; render(true); },
  pick(d) { addLine(S.sheet.owner, d.id, 1); toast('Добавлено'); ACT.close(); },
  pickAddLink(d) {
    const ta = $('#' + d.target); const owner = rec(S.sheet.owner);
    const r = itemFromText(ta.value, { cat: owner && owner.kind === 'person' && owner.gift === 'useful' ? 'useful' : 'sweet' });
    if (!r) { toast('Вставьте ссылку или строку: «Мандарины 2 кг 350»'); return; }
    ta.value = ''; addLine(S.sheet.owner, r.it.id, r.qty); toast(addedMsg(r)); ACT.close();
  },
  addLink(d) {
    const ta = $('#' + d.target);
    const r = itemFromText(ta.value); if (!r) { toast('Вставьте ссылку или строку: «Мандарины 2 кг 350»'); return; }
    ta.value = '';
    if (r.parsed) { toast(addedMsg(r) + '. Кому и сколько — «Подарить…» или в набор'); }
    S.sheet = { type: 'item', id: r.it.id }; render(true);
  },
  async paste(d) {
    try { const t = await navigator.clipboard.readText(); const ta = $('#' + d.target); if (ta) { ta.value = t; ta.focus(); } }
    catch (e) { toast('Нажмите в поле и выберите «Вставить»'); const ta = $('#' + d.target); if (ta) ta.focus(); }
  },
  qty(d) {
    const l = rec(d.id); if (!l) return;
    const q = num(l.qty) + Number(d.d);
    if (q <= 0) { remove(l.id); toast('Убрано'); } else upd(l.id, { qty: q });
  },
  qtyEdit(d) {
    const l = rec(d.id); if (!l) return;
    const v = prompt('Сколько штук?', fmtQty(l.qty)); if (v == null) return;
    const q = num(v); if (q <= 0) remove(l.id); else upd(l.id, { qty: q });
  },
  setCat(d) { upd(d.id, { cat: d.c }); },
  setStatus(d) { upd(d.id, { status: d.s }); },
  nextStatus(d) { const it = rec(d.id); if (!it) return; const i = STATUSES.findIndex(s => s.id === it.status); const n = STATUSES[(i + 1) % STATUSES.length]; upd(d.id, { status: n.id }); toast(n.icon + ' ' + n.name); },
  vote(d) { vote(d.id, d.v); },
  comment(d) {
    const ta = $('#cm_' + d.target); if (!ta || !ta.value.trim()) return; const t = ta.value; ta.value = ''; ta.blur(); addComment(d.target, t);
    if (d.target === 'general') { toast('Отправлено. Claude прочитает ' + nextCheck()); setTimeout(() => window.scrollTo(0, document.body.scrollHeight), 50); }
  },
  toSet(d) { addLine(d.set, d.id, 1); toast('Добавлено в набор'); },
  pickPerson(d) { S.sheet = { type: 'pickPerson', id: d.id, back: S.sheet }; render(true); },
  togglePersonItem(d) {
    const l = X().lines.find(x => x.itemId === d.id && x.owner === d.p);
    if (l) remove(l.id); else addLine(d.p, d.id, 1);
  },
  delItem(d) {
    const it = rec(d.id); if (!it) return;
    const u = usage(it.id);
    if (!confirm(u.total ? `Товар назначен (${fmtQty(u.total)} шт). Удалить и убрать у всех?` : 'Удалить товар?')) return;
    batch(() => { X().lines.filter(l => l.itemId === it.id).forEach(l => remove(l.id)); remove(it.id); }); S.sheet = S.sheet.back || null; render(true);
  },
  newSet() {
    const name = prompt('Название набора', X().sets.length ? 'Набор ' + (X().sets.length + 1) : 'Сладкий набор'); if (!name) return;
    put({ id: uid('set'), kind: 'set', ...scope(), name: name.trim(), emoji: '🍬', note: '', created: Date.now() });
  },
  delSet(d) {
    const s = rec(d.id); if (!s || !confirm('Удалить набор «' + s.name + '»? У людей он снимется.')) return;
    batch(() => { X().people.filter(p => p.setId === s.id).forEach(p => upd(p.id, { setId: '' })); linesOf(s.id).forEach(l => remove(l.id)); remove(s.id); }); S.sheet = null; render(true);
  },
  assign(d) { S.sheet = { type: 'assign', id: d.id, keepScroll: true }; render(true); },
  toggleAssign(d) { const p = rec(d.p); if (p) upd(p.id, { setId: p.setId === d.id ? '' : d.id }); },
  assignAll(d) {
    batch(() => X().people.forEach(p => {
      if (d.mode === 'none' && p.setId === d.id) upd(p.id, { setId: '' });
      if (d.mode === 'sweet' && p.gift !== 'useful' && !(p.setId && rec(p.setId))) upd(p.id, { setId: d.id });
    }));
  },
  assignLoose(d) { ACT.assignAll({ id: d.id, mode: 'sweet' }); toast('Назначено'); },
  goNogift() { S.tab = 'people'; S.filter = 'nogift'; render(true); window.scrollTo(0, 0); },
  goMine() { S.tab = 'items'; S.itemFilter = 'mine'; render(true); window.scrollTo(0, 0); },
  goItems() { S.tab = 'items'; S.itemFilter = 'all'; render(true); window.scrollTo(0, 0); },
  copyList() {
    const lines = [`🧾 Закупка — ${listName()}`];
    let sum = 0, n = 0;
    X().items.forEach(it => { const u = usage(it.id); if (!u.total) return; n++; const s = u.total * num(it.price); sum += s;
      lines.push(`${n}. ${it.title} — ${fmtQty(u.total)} ${unitN(u.total, it.unit)}${it.price ? ` × ${rub(it.price)} = ${rub(s)}` : ''}${it.url ? '\n   ' + it.url : ''}`); });
    lines.push(`Итого: ${rub(sum)}`);
    copyText(lines.join('\n'));
  },
  backup() {
    const blob = new Blob([JSON.stringify(Object.values(S.records), null, 1)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'podarki-' + new Date().toISOString().slice(0, 10) + '.json'; a.click();
  },
  syncNow() { sync(); toast('Сверяю…'); },
  demo() { fillDemo(); S.sheet = null; render(true); toast('Пример загружен — можно потрогать'); },
  clearDemo() {
    if (API || !confirm('Убрать пример? Ваши записи останутся.')) return;
    Object.keys(S.records).forEach(k => { if (k.startsWith('demo_') || (k.startsWith('vote_demo_')) || k === 'claude_state') delete S.records[k]; });
    invalidate(); save(); S.sheet = null; render(true);
  },
  ask() { S.askMode = 'q'; S.sheet = { type: 'ask' }; render(true); },
  askWish() { S.askMode = 'w'; S.sheet = { type: 'ask', back: S.sheet }; render(true); },
  askMode(d) { const t = ($('#ask_text') || {}).value || ''; S.askMode = d.m; render(true); const ta = $('#ask_text'); if (ta) ta.value = t; },
  askSend() {
    const ta = $('#ask_text'); const text = (ta && ta.value || '').trim(); if (!text) { toast('Напишите текст'); return; }
    ta.value = '';
    if ((S.askMode || 'q') === 'q') { addComment('general', text); toast('Отправлено в Чат. Claude прочитает ' + nextCheck()); }
    else {
      put({ id: uid('w'), kind: 'wish', text, member: S.me, at: Date.now(), status: S.me === 'ilnur' ? 'approved' : 'new', reply: '' });
      toast(S.me === 'ilnur' ? 'Записал — Claude сделает' : 'Отправлено Ильнуру');
    }
    S.sheet = S.sheet && S.sheet.back ? S.sheet.back : null; render(true);
  },
  wishOk(d) { upd(d.id, { status: 'approved', decidedAt: Date.now() }); toast('Добро дано — Claude возьмётся'); },
  wishNo(d) { upd(d.id, { status: 'rejected', decidedAt: Date.now() }); },
  importLocal() {
    const recs = localLeftovers(); if (!recs.length) return;
    batch(() => recs.forEach(r => { if (!rec(r.id)) put(Object.assign({}, r)); }));
    localStorage.removeItem('podarki.demo.v1'); toast('Перенесено: ' + recs.length); render(true);
  },
};
const CHG = {
  budget(el) { put(Object.assign({}, season(), { budget: num(el.value) || '' })); },
  lfYear(el) { lfKeepName(); S.lf.year = Number(el.value) || S.lf.year; render(true); },
  memberName(el) { const list = members().map(m => Object.assign({}, m)); list[el.dataset.i].name = el.value.trim() || list[el.dataset.i].name; put({ id: 'members', kind: 'members', list }); },
  memberEmoji(el) { const list = members().map(m => Object.assign({}, m)); list[el.dataset.i].emoji = el.value.trim() || '🙂'; put({ id: 'members', kind: 'members', list }); },
  notePhoto(el) {
    const f = el.files && el.files[0]; if (!f) return;
    compressPhoto(f, 110000, data => { notes().push({ type: 'photo', photo: data, at: Date.now() }); saveNotes(); render(true); toast('Фото добавлено. Заметок для Claude: ' + notes().length); });
  },
  noteEdit(el) { const x = notes()[Number(el.dataset.i)]; if (x) { x.text = el.value; saveNotes(); } },
  photo(el) {
    const f = el.files && el.files[0]; if (!f) return;
    const img = new Image(), url = URL.createObjectURL(f);
    img.onload = () => {
      let size = 420, q = 0.75, data = '';
      for (let k = 0; k < 6; k++) {
        const sc = Math.min(1, size / Math.max(img.width, img.height));
        const c = document.createElement('canvas'); c.width = Math.round(img.width * sc); c.height = Math.round(img.height * sc);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        data = c.toDataURL('image/jpeg', q);
        if (data.length < 38000) break;
        size = Math.round(size * 0.8); q = Math.max(0.5, q - 0.08);
      }
      URL.revokeObjectURL(url);
      upd(el.dataset.id, { photo: data }); toast('Фото сохранено');
    };
    img.onerror = () => toast('Не получилось открыть фото');
    img.src = url;
  },
};
function editField(el) {
  const r = rec(el.dataset.id); if (!r) return;
  const f = el.dataset.edit;
  let v = el.value;
  if (el.dataset.type === 'num') v = String(v).trim() === '' ? '' : num(v); else v = String(v).trim();
  if (f === 'name' && !v) { el.value = r.name; return; }
  if (r[f] === v) return;
  const patch = { [f]: v };
  if (f === 'title') patch.titleAuto = false;
  if (f === 'url' && v && !r.shop) patch.shop = shopName(v);
  upd(r.id, patch);
  if (el.tagName === 'SELECT') render(true);
  if (f === 'url' && v && !r.image && !r.photo) fetchPreview(r.id, v);
}
function lfKeepName() {
  const i = $('#lf_name'); if (!i || !S.lf) return;
  const auto = lfAutoName(S.lf);
  if (i.value.trim() && i.value.trim() !== auto) { S.lf.name = i.value.trim(); S.lf.touched = true; }
  else S.lf.touched = false;
}
function addPeopleFromText(text, group, gift, family) {
  const lines = String(text || '').split(/\n+/).map(x => x.trim()).filter(Boolean);
  gift = gift || (GROUPS.find(g => g.id === group) || {}).gift || 'sweet';
  batch(() => lines.forEach((line, i) => {
    line = line.replace(/^\s*\d+[.)]\s*/, '');
    const m = line.match(/(^|[\s,])(\d{1,2})(\s*(год|года|лет|г\.?))?(?=$|[\s,)])/);
    const age = m ? Number(m[2]) : '';
    const rest = m ? (line.slice(0, m.index) + ' ' + line.slice(m.index + m[0].length)) : line;
    const parts = rest.split(/[,;—–(]|\s-\s/).map(x => x.replace(/[)]/g, '').trim()).filter(Boolean);
    const name = parts.shift() || line;
    const place = (parts.find(x => PLACES.some(pl => x.toLowerCase().includes(pl.toLowerCase()))) || '');
    const parent = parts.filter(x => x !== place).join(', ');
    put(Object.assign({ id: uid('p') + i, kind: 'person', name, group, family: family || '', age, place, parent, gift, setId: '', packed: false, given: false, note: '', addedBy: S.me, created: Date.now() + i }, scope()));
  }));
  return lines.length;
}
// шаг «Набор»: завести «Сладкий набор», если его нет, и дать его всем со сладким подарком без набора
function rtPrepareSet(force) {
  const sweet = X().people.filter(p => p.gift !== 'useful');
  if (!sweet.length && !force) return;
  let s = X().sets[0];
  batch(() => {
    if (!s) s = put(Object.assign({ id: uid('set'), kind: 'set', name: 'Сладкий набор', emoji: '🍬', note: '', created: Date.now() }, scope()));
    sweet.filter(p => !(p.setId && rec(p.setId))).forEach(p => upd(p.id, { setId: s.id }));
  });
}
function copyText(t) {
  const done = () => toast('Скопировано — можно вставить в WhatsApp или Telegram');
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(done, () => fallback());
  else fallback();
  function fallback() { const ta = document.createElement('textarea'); ta.value = t; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); done(); } catch (e) { toast('Не получилось скопировать'); } ta.remove(); }
}

document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]');
  if (!el || !$('#app').contains(el)) return;
  const fn = ACT[el.dataset.act]; if (!fn) return;
  if (el.tagName !== 'A') e.preventDefault();
  fn(el.dataset, el, e);
});
document.addEventListener('change', e => {
  const el = e.target;
  if (el.dataset && el.dataset.edit) editField(el);
  else if (el.dataset && el.dataset.chg && CHG[el.dataset.chg]) CHG[el.dataset.chg](el);
});
document.addEventListener('input', e => {
  const el = e.target;
  if (el.id === 'q') { S.q = el.value; $('#plist').innerHTML = peopleList(); }
  if (el.id === 'iq') { S.iq = el.value; $('#ilist').innerHTML = itemsList(); }
  if (el.id === 'pq') { S.pq = el.value; $('#picklist').innerHTML = pickList(); }
  if (el.tagName === 'TEXTAREA' && el.id && el.id.startsWith('cm_')) { el.style.height = 'auto'; el.style.height = Math.min(140, el.scrollHeight) + 'px'; }
});
document.addEventListener('keydown', e => {
  if (e.key === 'Enter' && e.target.id === 'pin') ACT.pin({}, $('[data-act="pin"]'));
  if (e.key === 'Enter' && e.target.id === 'np_name') { e.preventDefault(); ACT.savePerson(); }
});

/* ---------- пример (только в демо) ---------- */
function fillDemo() {
  if (API) return;
  const y = (curList() || {}).year || seasonNow(), L = S.list, t = Date.now();
  const it = (title, price, unit, cat, status, shop, i) => ({ id: 'demo_it' + i, kind: 'item', year: y, title, price, unit, cat, status, shop, url: '', image: '', photo: '', note: '', addedBy: 'sister', created: t - i * 1000 });
  const items = [
    it('Конфеты «Ассорти» шоколадные, 1 кг', 890, 'коробка', 'sweet', 'ok', 'Wildberries', 1),
    it('Мандарины, 1 кг', 260, 'кг', 'sweet', 'ok', 'Магнит', 2),
    it('Шоколадный Дед Мороз, 100 г', 190, 'шт', 'sweet', 'idea', 'Ozon', 3),
    it('Подарочный пакет новогодний', 60, 'шт', 'other', 'ordered', 'Ozon', 4),
    it('Набор для опытов «Юный химик»', 1650, 'шт', 'useful', 'idea', 'Детский мир', 5),
    it('Скетчбук и спиртовые маркеры, 48 цветов', 1290, 'набор', 'useful', 'ok', 'Wildberries', 6),
    it('Конструктор «Город» 500 деталей', 2400, 'шт', 'useful', 'idea', 'Ozon', 7),
    it('Энциклопедия «Космос» для детей', 890, 'шт', 'useful', 'idea', 'Wildberries', 8),
  ];
  const set = { id: 'demo_set1', kind: 'set', year: y, name: 'Сладкий набор', emoji: '🍬', note: 'Всем, кроме наших детей', created: t };
  const lines = [['demo_it1', 2], ['demo_it2', 1], ['demo_it3', 1], ['demo_it4', 1]].map(([iid, q], i) => ({ id: 'demo_ln' + i, kind: 'line', year: y, owner: set.id, itemId: iid, qty: q }));
  const P = (i, name, group, age, place, parent, gift) => ({ id: 'demo_p' + i, kind: 'person', year: y, name, group, age, place, parent, gift, setId: gift === 'sweet' ? set.id : '', packed: i % 4 === 0, given: false, note: '', created: t });
  const people = [
    P(1, 'Амир', 'ours', 9, '', 'сын Ильнура', 'useful'), P(2, 'Сафия', 'ours', 6, '', 'дочь Ильнура', 'useful'),
    P(3, 'Карим', 'ours', 11, '', 'сын сестры', 'useful'), P(4, 'Мадина', 'ours', 8, '', 'дочь сестры', 'useful'),
    P(5, 'Алия', 'emp_kid', 7, 'Сады', 'дочь Рустама', 'sweet'), P(6, 'Тимур', 'emp_kid', 5, 'Сады', 'сын Рустама', 'sweet'),
    P(7, 'Эмиль', 'emp_kid', 10, 'Ашхана', 'сын Гульнары', 'sweet'), P(8, 'Ясмина', 'emp_kid', 4, 'Автосалон', 'дочь Айдара', 'sweet'),
    P(9, 'Данияр', 'emp_kid', 12, 'Автосалон', 'сын Марата', 'sweet'), P(10, 'Гульнара', 'emp', '', 'Ашхана', 'повар', 'sweet'),
    P(11, 'Рустам', 'emp', '', 'Сады', 'администратор', 'sweet'), P(12, 'Айдар', 'emp', '', 'Автосалон', 'менеджер', 'sweet'),
    P(13, 'Тётя Роза', 'rel', '', '', 'тётя', 'sweet'),
  ];
  const own = [['demo_p1', 'demo_it6'], ['demo_p2', 'demo_it8'], ['demo_p3', 'demo_it5'], ['demo_p4', 'demo_it7']].map(([p, i], k) => ({ id: 'demo_own' + k, kind: 'line', year: y, owner: p, itemId: i, qty: 1 }));
  const votes = [['demo_it1', 'ilnur', 'up'], ['demo_it1', 'wife', 'up'], ['demo_it1', 'sister', 'up'], ['demo_it2', 'ilnur', 'up'], ['demo_it2', 'wife', 'up'], ['demo_it2', 'sister', 'up'],
    ['demo_it6', 'sister', 'up'], ['demo_it6', 'wife', 'up'], ['demo_it6', 'ilnur', 'up'], ['demo_it5', 'sister', 'up'], ['demo_it7', 'sister', 'up'], ['demo_it7', 'wife', 'down'], ['demo_it3', 'sister', 'up']]
    .map(([i, m, v]) => ({ id: 'vote_' + i + '_' + m, kind: 'vote', year: y, itemId: i, member: m, v }));
  const comments = [
    { id: 'demo_c0', kind: 'comment', year: y, target: 'general', member: 'sister', text: 'Нашим детям — полезные подарки, остальным сладкий набор. Конфеты вот эти: https://www.wildberries.ru/catalog/170356339/detail.aspx', at: t - 120000 },
    { id: 'demo_c1', kind: 'comment', year: y, target: 'general', member: 'claude', text: 'Разнёс: 4 наших ребёнка — 🎁 полезные, 9 человек — 🍬 «Сладкий набор». Конфеты добавил в набор.\nВопрос: сколько коробок конфет кладём в набор — одну или две? Сейчас стоит две.', at: t - 60000 },
    { id: 'demo_c3', kind: 'comment', year: y, target: 'general', member: 'wife', text: 'Давайте одну, но добавим мандарины побольше', at: t - 20000 },
    { id: 'demo_c2', kind: 'comment', year: y, target: 'demo_it7', member: 'wife', text: 'Дороговато, может поищем подешевле?', at: t - 30000 },
  ];
  const all = [...items, set, ...lines, ...people, ...own, ...votes, ...comments, { id: 'season_' + y, kind: 'season', year: y, budget: 40000 },
    { id: 'claude_state', kind: 'claude', lastSeen: t - 90000, times: ['10:00', '15:00', '20:00'] }];
  all.forEach(r => { if (r.kind !== 'claude') r.list = L; if (r.kind === 'season') r.id = 'demo_season_' + L; });
  all.forEach(r => { S.records[r.id] = Object.assign(r, { _u: r.at || t, _by: r.member || 'sister' }); });
  invalidate(); save();
}

/* ---------- автообновление ---------- */
async function checkUpdate() {
  if (!/^https?:$/.test(location.protocol)) return;
  try {
    const r = await fetch('version.json?t=' + Date.now(), { cache: 'no-store' }); if (!r.ok) return;
    const j = await r.json();
    if (!j.v || j.v === VERSION) return;
    if (localStorage.getItem('podarki.reloadedFor') === j.v) return; // уже перезагружались — ждём, пока раздастся новая версия
    const ae = document.activeElement;
    if (S.sheet || (ae && /^(INPUT|TEXTAREA)$/.test(ae.tagName))) { S.updateReady = true; return; }
    localStorage.setItem('podarki.reloadedFor', j.v);
    localStorage.setItem('podarki.whatsNew', j.what || '');
    if (navigator.serviceWorker && navigator.serviceWorker.controller) { const reg = await navigator.serviceWorker.getRegistration(); if (reg) await reg.update().catch(() => {}); }
    location.reload();
  } catch (e) { /* без сети — потом */ }
}

/* ---------- старт ---------- */
(function init() {
  if (API && !S.pin && S.me) { S.me = ''; localStorage.removeItem('podarki.me'); }   // имя из демо без PIN не считается входом
  if (location.hash === '#vhod') {
    history.replaceState(null, '', location.pathname + location.search);
    if (API) { ['podarki.pin', 'podarki.me', 'podarki.list', LS_KEY].forEach(k => localStorage.removeItem(k)); Object.assign(S, { records: {}, outbox: [], lastSync: 0, me: '', pin: '', list: '' }); }
    else { S.me = ''; localStorage.removeItem('podarki.me'); }
  }
  const h = new URLSearchParams(location.hash.slice(1));
  if (h.get('me') && !S.me) S.loginAs = h.get('me');
  const hashPin = h.get('pin');
  if (h.get('pin') || h.get('me')) history.replaceState(null, '', location.pathname + location.search);
  render(true);
  if (hashPin && S.loginAs && $('#pin')) { $('#pin').value = hashPin; ACT.pin({}, $('[data-act="pin"]')); }
  if (API && S.pin) sync();
  setInterval(() => { if (document.visibilityState === 'visible' && !syncing) sync(); }, 45000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && !syncing) sync(); });
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
  const prevVer = localStorage.getItem('podarki.ver');
  if (prevVer && prevVer !== VERSION) setTimeout(() => toast('✨ Сайт обновился' + (localStorage.getItem('podarki.whatsNew') ? ': ' + localStorage.getItem('podarki.whatsNew') : '')), 600);
  localStorage.setItem('podarki.ver', VERSION);
  setTimeout(checkUpdate, 3000);
  setInterval(() => { if (document.visibilityState === 'visible') checkUpdate(); }, 10 * 60 * 1000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') checkUpdate(); });
})();
