'use strict';
/* Новогодние подарки — сайт для троих: кто что дарит, кому, сколько купить.
   Данные: Google-таблица через Apps Script (config.js). Без адреса — демо на этом устройстве. */

const VERSION = '2026.12.11-0725';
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
  { id: 'wife', name: 'Жена', emoji: '👩' },
  { id: 'ilnur', name: 'Ильнур', emoji: '👨' },
  { id: 'sister', name: 'Айша', emoji: '👧' },
];
const CLAUDE = { id: 'claude', name: 'Claude', emoji: '🧠' };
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
  tab: localStorage.getItem('podarki.tab') || 'people',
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
function personCost(p) {
  const own = linesOf(p.id).reduce((s, l) => s + num(l.qty) * num(rec(l.itemId).price), 0);
  return own + (p.setId && rec(p.setId) ? setCost(p.setId) : 0);
}
function hasGift(p) { return linesOf(p.id).length > 0 || (p.setId && rec(p.setId) && linesOf(p.setId).length > 0); }
function usage(itemId) {
  const u = { total: 0, sets: [], persons: [] };
  for (const l of X().lines) {
    if (l.itemId !== itemId) continue;
    const o = rec(l.owner); if (!o) continue;
    if (o.kind === 'set') { const c = setCount(o.id); u.sets.push({ set: o, qty: num(l.qty), count: c }); u.total += num(l.qty) * c; }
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
  return put({ id: uid('ln'), kind: 'line', ...scope(), owner: ownerId, itemId, qty: qty || 1 });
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
function itemFromText(text, extra) {
  text = String(text || '').trim();
  const url = (text.match(/https?:\/\/[^\s<>"']+/) || [''])[0].replace(/[),.;!]+$/, '');
  let hint = text.replace(url, ' ').replace(/\s+/g, ' ').trim()
    .replace(/^[^:]{0,40}(смотри|глянь|нашла|нашёл|нашел|товар)[^:]{0,30}:\s*/i, '').replace(/^(отличный товар!?|смотри(те)?,?|посмотри(те)?,?)\s*/i, '')
    .replace(/(купить|по выгодной цене|в интернет-магазине).*$/i, '').replace(/[\s,.:—-]+$/, '').trim();
  if (!url && !hint) return null;
  const it = newItem(Object.assign({ title: hint.slice(0, 160) || (url ? shopName(url) + ': товар' : 'Новый товар'), titleAuto: true, url, shop: url ? shopName(url) : '' }, extra || {}));
  if (url) fetchPreview(it.id, url);
  return it;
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
  if (!j.ok) { const e = new Error(j.error || 'ошибка'); e.code = j.error; throw e; }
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
    setSync('err');
  } finally {
    syncing = false;
    if (syncAgain) { syncAgain = false; scheduleSync(400); }
  }
}

/* ---------- отрисовка ---------- */
let pendingRender = false;
function render(force) {
  const ae = document.activeElement;
  if (!force && ae && /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName) && ae.type !== 'file' && $('#app').contains(ae)) { pendingRender = true; return; }
  pendingRender = false;
  const app = $('#app');
  if (!S.me || (API && !S.pin)) { app.innerHTML = loginView(); return; }
  const sb = $('.sheet-body'); const sheetScroll = sb ? sb.scrollTop : 0;
  const views = { people: peopleView, sets: setsView, items: itemsView, chat: chatView, sum: sumView };
  if (!ensureList()) { app.innerHTML = topbar() + '<main id="view">' + noListView() + '</main>' + (S.sheet ? sheetView() : ''); return; }
  app.innerHTML = topbar() + '<main id="view">' + (views[S.tab] || peopleView)() + '</main>' + tabbar() + (S.sheet ? sheetView() : '');
  const nb = $('.sheet-body'); if (nb && S.sheet && S.sheet.keepScroll) nb.scrollTop = sheetScroll;
  if (S.tab === 'chat') { const last = commentsOf('general').reduce((m, c) => Math.max(m, c._u || c.at || 0), 0); if (last) localStorage.setItem('podarki.chatRead', last); }
  document.body.classList.toggle('noscroll', !!S.sheet);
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
      <button class="btn ghost wide" data-act="loginBack">← Это не я</button>` : `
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
    <p class="muted small">Можно голосом — 🎤 на клавиатуре.</p>
    <button class="btn primary wide" data-act="askSend">Отправить</button>
    ${wishes().length ? `<h3>Пожелания к сайту</h3>${wishes().slice(0, 5).map(wishCard).join('')}` : ''}` };
}

function tabbar() {
  const tabs = [['people', '🎁', 'Кому'], ['sets', '🍬', 'Наборы'], ['items', '🛍️', 'Товары'], ['chat', '💬', 'Чат'], ['sum', '🧾', 'Итог']];
  const mine = X().items.filter(it => !votesOf(it.id)[S.me]).length;
  const unread = S.tab === 'chat' ? 0 : chatUnread();
  return `<nav class="tabs">${tabs.map(([id, ic, name]) => `<button class="tab ${S.tab === id ? 'on' : ''}" data-act="tab" data-id="${id}">
    <span class="tab-ic">${ic}${id === 'items' && mine ? `<i class="badge">${mine}</i>` : ''}${id === 'chat' && unread ? `<i class="badge">${unread}</i>` : ''}</span><span>${name}</span></button>`).join('')}</nav>`;
}

/* --- Кому --- */
function peopleView() {
  const ps = X().people;
  const useful = ps.filter(p => p.gift === 'useful').length;
  const total = grandTotal();
  const banner = `<section class="banner">
    <div class="banner-kicker">${esc(listName())}</div>
    <h1>Кому что дарим</h1>
    <div class="banner-stats"><b>${ps.length}</b> ${plural(ps.length, 'человек', 'человека', 'человек')} · 🍬 ${ps.length - useful} · 🎁 ${useful}${total ? ` · ${rub(total)}` : ''}</div>
  </section>` + wishNotice() +
    (localLeftovers().length ? `<div class="notice">📲 На этом телефоне есть записи, внесённые до подключения: ${localLeftovers().length}. <button class="btn sm primary" data-act="importLocal">Перенести в общий список</button></div>` : '');
  if (!ps.length) return banner + emptyState('Список людей пока пуст', 'Добавьте по одному или сразу списком — каждый с новой строки.',
    `<button class="btn primary" data-act="newPerson">+ Человек</button><button class="btn" data-act="bulk">📝 Списком</button>${!API ? '<button class="btn ghost" data-act="demo">Показать пример</button>' : ''}`);
  const chips = [['all', 'Все'], ['useful', '🎁 Полезные'], ['sweet', '🍬 Обычные'], ['nogift', 'Без подарка'], ['notpacked', 'Не упакованы']];
  return banner + `
    <div class="toolbar">
      <input id="q" class="search" type="search" placeholder="Найти человека" value="${esc(S.q)}">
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
  return GROUPS.map(g => {
    const list = ps.filter(p => (p.group || 'other') === g.id);
    if (!list.length) return '';
    const closed = S.collapsed[g.id];
    return `<section class="group">
      <button class="group-h" data-act="collapse" data-id="${g.id}"><span>${g.name}</span><span class="muted">${list.length} ${closed ? '▸' : '▾'}</span></button>
      ${closed ? '' : list.map(personCard).join('')}
    </section>`;
  }).join('');
}
function personCard(p) {
  const set = p.setId && rec(p.setId);
  const own = linesOf(p.id);
  const sub = [p.age ? `${fmtQty(p.age)} ${plural(num(p.age), 'год', 'года', 'лет')}` : '', p.place, p.parent].filter(Boolean).map(esc).join(' · ');
  const thumbs = own.slice(0, 3).map(l => thumb(rec(l.itemId), 'thumb xs')).join('') + (own.length > 3 ? `<span class="more">+${own.length - 3}</span>` : '');
  const gift = (set ? `<span class="chip sm sweet">🍬 ${esc(set.name)}</span>` : '') + thumbs;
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
function setsView() {
  const sets = X().sets;
  const loose = X().people.filter(p => p.gift !== 'useful' && !(p.setId && rec(p.setId)));
  const head = `<div class="page-h"><h1>Наборы</h1><p class="muted">Один набор — для многих. Сайт сам умножит на число людей.</p></div>`;
  if (!sets.length) return head + emptyState('Наборов пока нет', 'Например, «Сладкий набор»: конфеты, шоколад, мандарины — один для всех обычных подарков.',
    `<button class="btn primary" data-act="newSet">+ Создать набор</button>`);
  return head + (loose.length && sets.length ? `<div class="notice">🍬 ${loose.length} ${plural(loose.length, 'человек', 'человека', 'человек')} с обычным подарком без набора.
      <button class="btn sm" data-act="assignLoose" data-id="${sets[0].id}">Дать всем «${esc(sets[0].name)}»</button></div>` : '') +
    sets.map(setCard).join('') + `<div class="fab-row"><button class="btn" data-act="newSet">+ Ещё набор</button></div>`;
}
function setCard(s) {
  const ls = linesOf(s.id), c = setCount(s.id), cost = setCost(s.id);
  return `<section class="card setc">
    <div class="setc-h"><div><div class="setc-name">${esc(s.emoji || '🍬')} ${esc(s.name)}</div>
      <div class="muted small">${c} ${plural(c, 'человек', 'человека', 'человек')} · ${rub(cost)} за набор${c ? ` · всего ${rub(cost * c)}` : ''}</div></div>
      <button class="icon-btn" data-act="openSet" data-id="${s.id}" aria-label="Изменить">✎</button></div>
    ${ls.length ? ls.map(l => lineRow(l, c)).join('') : '<div class="muted small pad-s">В наборе пока пусто</div>'}
    <div class="row gap">
      <button class="btn sm" data-act="pickFor" data-owner="${s.id}">+ Товар</button>
      <button class="btn sm" data-act="assign" data-id="${s.id}">👥 Кому (${c})</button>
    </div>
    ${s.note ? `<div class="muted small pad-s">${esc(s.note)}</div>` : ''}
  </section>`;
}
function lineRow(l, mult) {
  const it = rec(l.itemId); if (!it) return '';
  const extra = mult ? ` · всего ${fmtQty(num(l.qty) * mult)}` : '';
  return `<div class="line">${thumb(it, 'thumb sm')}
    <button class="line-main" data-act="openItem" data-id="${it.id}">
      <div class="line-title">${esc(it.title)}</div>
      <div class="line-sub">${it.price ? rub(it.price) + ' / ' + esc(it.unit || 'шт') : 'цена не указана'}${extra}</div>
    </button>
    <div class="stepper"><button data-act="qty" data-id="${l.id}" data-d="-1" aria-label="меньше">−</button><button class="qty" data-act="qtyEdit" data-id="${l.id}">${fmtQty(l.qty)}</button><button data-act="qty" data-id="${l.id}" data-d="1" aria-label="больше">+</button></div>
  </div>`;
}

/* --- Товары --- */
function itemsView() {
  const its = X().items;
  const chips = [['all', 'Все'], ['mine', 'Ждут моего 👍'], ['ok', '✅ Согласовано'], ['ordered', '🛒 Заказано'], ['free', 'Никому не назначены']];
  return `<div class="page-h"><h1>Товары</h1><p class="muted">Вставьте ссылку из магазина — я подтяну название, фото и цену, где получится.</p></div>
    ${addLinkBox('newlink', 'addLink')}
    ${its.length ? `<div class="toolbar"><input id="iq" class="search" type="search" placeholder="Найти товар" value="${esc(S.iq)}">
      <div class="chips">${chips.map(([id, n]) => `<button class="chip ${S.itemFilter === id ? 'on' : ''}" data-act="ifilter" data-id="${id}">${n}</button>`).join('')}</div></div>
      <div id="ilist">${itemsList()}</div>` : emptyState('Товаров пока нет', 'Скопируйте ссылку в приложении магазина («Поделиться» → «Скопировать») и вставьте выше.', '')}`;
}
function addLinkBox(id, act) {
  return `<div class="addlink">
    <textarea id="${id}" rows="2" placeholder="Ссылка на товар или название, например «Конфеты Ассорти 1 кг»"></textarea>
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
      <div class="ic-use muted small">Нужно: ${who}</div>
    </div>
  </button>`;
}

/* --- Итог --- */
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
  return `<div class="page-h"><h1>Чат</h1><p class="muted">Пишите сюда всё: что заказать и кому, списки людей, ссылки, вопросы. 🧠 Claude читает ${times.length ? 'в ' + times.join(', ') : 'по расписанию'}, разносит по сайту и отвечает здесь.</p></div>
    <section class="card pad chat"><div class="comments">${list.map(c => {
      const m = member(c.member), t = c._u || c.at || 0;
      const tick = c.member === 'claude' ? '' : `<div class="cm-st">${t <= seen ? '✓ Claude прочитал' : '⏳ Claude прочитает ' + nc}</div>`;
      return `<div class="cm ${c.member === S.me ? 'mine' : ''} ${c.member === 'claude' ? 'claude' : ''}"><div class="cm-who">${esc(m.emoji)} ${esc(m.name)} <span class="muted">${fmtWhen(c.at || t)}</span></div><div class="cm-text">${linkify(c.text)}</div>${tick}</div>`;
    }).join('') || '<div class="muted small">Пока пусто. Напишите первое сообщение — например, список детей.</div>'}</div></section>
    <div class="composer"><textarea id="cm_general" rows="3" placeholder="Например: Амиру конструктор, Сафие книгу про космос. В сладкий набор по 2 коробки конфет. Можно голосом — 🎤 на клавиатуре."></textarea>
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
    pickPerson: pickPersonSheet, assign: assignSheet, settings: settingsSheet, ask: askSheet, lists: listsSheet, listForm: listFormSheet }[sh.type];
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
    <div class="grid2">
      <div class="field"><label>Точка</label><input data-edit="place" data-id="${p.id}" list="places" value="${esc(p.place)}" placeholder="Сады…"></div>
      <div class="field"><label>Чей / родство</label><input data-edit="parent" data-id="${p.id}" value="${esc(p.parent)}" placeholder="сын Айдара"></div>
    </div>${placesList()}
    <h3>Подарок</h3>
    <div class="field"><label>Набор</label><select data-edit="setId" data-id="${p.id}">${opt('', p.setId, '— без набора —')}${X().sets.map(s => opt(s.id, p.setId, (s.emoji || '🍬') + ' ' + s.name + ' · ' + rub(setCost(s.id)))).join('')}</select></div>
    ${set ? `<div class="set-mini">${linesOf(set.id).map(l => { const it = rec(l.itemId); return `<div>${itemEmoji(it)} ${esc(it.title)} × ${fmtQty(l.qty)}</div>`; }).join('') || '<div class="muted">Набор пока пустой</div>'}</div>` : ''}
    <div class="sub-h">Личные подарки${p.gift === 'useful' ? '' : ' <span class="muted small">(если нужно что-то сверх набора)</span>'}</div>
    ${own.map(l => lineRow(l)).join('') || '<div class="muted small pad-s">Пока нет</div>'}
    <button class="btn wide" data-act="pickFor" data-owner="${p.id}">+ Добавить подарок</button>
    <div class="total-row">Подарок стоит: <b>${rub(personCost(p))}</b></div>
    <h3>Статус</h3>
    <div class="toggles">
      <button class="tgl ${p.packed ? 'on' : ''}" data-act="toggle" data-id="${p.id}" data-f="packed">📦 Упакован</button>
      <button class="tgl ${p.given ? 'on' : ''}" data-act="toggle" data-id="${p.id}" data-f="given">🎅 Вручён</button>
    </div>
    <div class="field"><label>Заметка</label><textarea data-edit="note" data-id="${p.id}" rows="2" placeholder="Что любит, размер, аллергия…">${esc(p.note)}</textarea></div>
    ${prev ? `<div class="prev"><b>${esc((rec(prev.list) || {}).name || ('В ' + prev.year))} дарили:</b> ${prevGifts.length ? prevGifts.map(esc).join(', ') : '—'}</div>` : ''}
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
    <div class="field"><label>Кто они</label><select id="bulk_group">${GROUPS.map(g => opt(g.id, 'emp_kid', g.name)).join('')}</select></div>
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
    <div class="grid3">
      <div class="field"><label>Цена, ₽</label><input data-edit="price" data-type="num" data-id="${it.id}" inputmode="decimal" value="${esc(it.price)}" placeholder="—"></div>
      <div class="field"><label>За</label><select data-edit="unit" data-id="${it.id}">${UNITS.map(x => opt(x, it.unit || 'шт', x)).join('')}</select></div>
      <div class="field"><label>Магазин</label><input data-edit="shop" data-id="${it.id}" value="${esc(it.shop)}"></div>
    </div>
    <div class="field"><label>Ссылка</label><input data-edit="url" data-id="${it.id}" value="${esc(it.url)}" placeholder="https://…" inputmode="url"></div>
    <div class="seg">${CATS.map(c => `<button class="${it.cat === c.id ? 'on' : ''}" data-act="setCat" data-id="${it.id}" data-c="${c.id}">${c.icon} ${c.name}</button>`).join('')}</div>
    <h3>Согласование</h3>
    <div class="vote-list">${listMembers().map(m => `<div class="vote-row"><span>${esc(m.emoji)} ${esc(m.name)}</span><b>${v[m.id] === 'up' ? '👍 за' : v[m.id] === 'down' ? '👎 против' : '<span class="muted">ещё не смотрел(а)</span>'}</b></div>`).join('')}</div>
    <div class="row gap"><button class="btn grow ${my === 'up' ? 'yes' : ''}" data-act="vote" data-id="${it.id}" data-v="up">👍 За</button><button class="btn grow ${my === 'down' ? 'no' : ''}" data-act="vote" data-id="${it.id}" data-v="down">👎 Против</button></div>
    <div class="seg st-seg">${STATUSES.map(s => `<button class="${it.status === s.id ? 'on' : ''}" data-act="setStatus" data-id="${it.id}" data-s="${s.id}">${s.icon}<small>${s.name}</small></button>`).join('')}</div>
    <h3>Кому</h3>
    ${u.sets.map(s => `<div class="use-row">🍬 ${esc(s.set.name)}: ${fmtQty(s.qty)} × ${s.count} чел = <b>${fmtQty(s.qty * s.count)}</b></div>`).join('')}
    ${u.persons.map(o => `<button class="use-row link" data-act="openPerson" data-id="${o.p.id}">🎁 ${esc(o.p.name)} × ${fmtQty(o.qty)}</button>`).join('')}
    ${u.total ? `<div class="total-row">Купить: <b>${fmtQty(u.total)} ${esc(unitN(u.total, it.unit))}</b>${it.price ? ' на ' + rub(u.total * num(it.price)) : ''}</div>` : '<div class="muted small pad-s">Пока никому не назначен</div>'}
    <div class="row gap wrap">${X().sets.map(s => `<button class="btn sm" data-act="toSet" data-id="${it.id}" data-set="${s.id}">+ в «${esc(s.name)}»</button>`).join('')}
      <button class="btn sm" data-act="pickPerson" data-id="${it.id}">🎁 Подарить…</button></div>
    <div class="field"><label>Заметка</label><textarea data-edit="note" data-id="${it.id}" rows="2" placeholder="Вес, вкус, размер…">${esc(it.note)}</textarea></div>
    <h3>Обсуждение</h3>
    ${commentsBlock(it.id, commentsOf(it.id))}
    <div class="muted small pad-s">Добавил(а): ${esc(member(it.addedBy).name)}</div>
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
    GROUPS.map(g => { const list = X().people.filter(p => (p.group || 'other') === g.id); if (!list.length) return '';
      return `<div class="sub-h">${g.name}</div>` + list.map(p => `<button class="pick-row" data-act="togglePersonItem" data-id="${it.id}" data-p="${p.id}">
        <div class="ava sm ${p.gift === 'useful' ? 'useful' : 'sweet'}">${esc((p.name || '?').charAt(0))}</div><div class="grow">${esc(p.name)} <span class="muted small">${p.gift === 'useful' ? '🎁' : '🍬'}</span></div>
        <span class="pick-add ${has[p.id] ? 'on' : ''}">${has[p.id] ? '✓' : '+'}</span></button>`).join(''); }).join('') };
}
function assignSheet(sh) {
  const s = rec(sh.id); if (!s) return null;
  return { title: 'Кому «' + esc(s.name) + '»', body: `<p class="muted small">У человека один набор. Нажмите — назначить или снять.</p>
    <div class="row gap wrap"><button class="btn sm" data-act="assignAll" data-id="${s.id}" data-mode="sweet">Всем 🍬 обычным</button><button class="btn sm" data-act="assignAll" data-id="${s.id}" data-mode="none">Снять у всех</button></div>` +
    GROUPS.map(g => { const list = X().people.filter(p => (p.group || 'other') === g.id); if (!list.length) return '';
      return `<div class="sub-h">${g.name}</div>` + list.map(p => { const on = p.setId === s.id, other = !on && p.setId && rec(p.setId);
        return `<button class="pick-row" data-act="toggleAssign" data-id="${s.id}" data-p="${p.id}">
          <div class="ava sm ${p.gift === 'useful' ? 'useful' : 'sweet'}">${esc((p.name || '?').charAt(0))}</div>
          <div class="grow">${esc(p.name)} <span class="muted small">${p.gift === 'useful' ? '🎁' : '🍬'}${other ? ' · сейчас «' + esc(other.name) + '»' : ''}</span></div>
          <span class="pick-add ${on ? 'on' : ''}">${on ? '✓' : '+'}</span></button>`; }).join(''); }).join('') };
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
    <p class="small">iPhone: открыть сайт в Safari → кнопка «Поделиться» <b>⬆</b> → «На экран "Домой"».<br>Android: меню ⋮ → «Добавить на главный экран».</p>
    <h3>Хранение</h3>
    <p class="small">${API ? `Данные — в общем хранилище. Каждый видит только свои списки. ${S.syncedAt ? 'Последняя сверка: ' + new Date(S.syncedAt).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }) : ''}${S.outbox.length ? ` · ждут отправки: ${S.outbox.length}` : ''}` : 'Пока данные только на этом телефоне. Когда подключим общее хранилище, сайт предложит их перенести.'}</p>
    <p class="muted small">Версия сайта: ${VERSION}. Обновляется сама.</p>
    <div class="row gap wrap"><button class="btn sm" data-act="backup">💾 Скачать копию</button>${API ? '<button class="btn sm" data-act="syncNow">🔄 Сверить сейчас</button><button class="btn sm" data-act="logout">Выйти / другой человек</button>' : '<button class="btn sm" data-act="demo">Заполнить примером</button><button class="btn sm danger" data-act="clearDemo">Убрать пример</button>'}</div>` };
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
    // шутка для Айши: плитка 2–3 раза удирает, потом даётся
    if (S.runLeft === undefined) S.runLeft = 2 + Math.floor(Math.random() * 2);
    if (S.runLeft <= 0) { ACT.iam(d); toast('🎉 Поймала!'); return; }
    S.runLeft--;
    const r = el.getBoundingClientRect(), off = el._off || { x: 0, y: 0 };
    const baseX = r.left - off.x, baseY = r.top - off.y;
    const W = window.innerWidth, H = window.innerHeight, m = 12;
    let tx = baseX, ty = baseY;
    for (let i = 0; i < 30; i++) {
      tx = m + Math.random() * Math.max(1, W - r.width - 2 * m);
      ty = 70 + Math.random() * Math.max(1, H - r.height - 100);
      if (Math.hypot(tx - r.left, ty - r.top) > 240) break;
    }
    el._off = { x: tx - baseX, y: ty - baseY };
    el.style.transform = `translate(${Math.round(el._off.x)}px, ${Math.round(el._off.y)}px) rotate(${Math.round(Math.random() * 36 - 18)}deg)`;
    el.classList.add('running');
    const say = S.runLeft === 0 ? '😮‍💨 Ладно, сдаюсь!' : ['😜 Не-а!', '🏃‍♀️ Не поймаешь!', '🙈 Ой!', '😝 Мимо!'][Math.floor(Math.random() * 4)];
    const b = el.querySelector('.who-bubble'); if (b) { b.textContent = say; b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop'); }
    if (navigator.vibrate) navigator.vibrate(25);
  },
  iam(d) {
    if (API && !S.me) { S.loginAs = d.id; render(true); setTimeout(() => { const i = $('#pin'); if (i) i.focus(); }, 50); return; }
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
      else { done(S.loginAs); toast('Нет связи — проверю PIN, когда появится'); }
    }
  },
  logout() {
    if (!API) { S.me = ''; S.sheet = null; S.runLeft = undefined; render(true); return; }
    if (!confirm(S.outbox.length ? 'Есть неотправленные изменения (' + S.outbox.length + '). Всё равно выйти?' : 'Выйти? Войти снова — по своему PIN-коду.')) return;
    ['podarki.pin', 'podarki.me', 'podarki.list', LS_KEY].forEach(k => localStorage.removeItem(k));
    Object.assign(S, { records: {}, outbox: [], lastSync: 0, me: '', pin: '', loginAs: '', list: '', sheet: null, runLeft: undefined });
    invalidate(); render(true);
  },
  lists() { S.sheet = { type: 'lists' }; render(true); },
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
      src.filter(r => r.kind === 'person').forEach(p => put(Object.assign({}, p, sc, { id: uid('p'), age: p.age ? num(p.age) + 1 : '', setId: map[p.setId] || '', packed: false, given: false, prevId: p.id })));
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
      setId: '', packed: false, given: false, note: '', created: Date.now() });
    S.sheet = { type: 'person', id: p.id }; S.npGift = ''; render(true); toast('Добавлен(а): ' + name);
  },
  saveBulk() {
    const lines = $('#bulk_text').value.split(/\n+/).map(s => s.trim()).filter(Boolean);
    if (!lines.length) { toast('Список пустой'); return; }
    const group = $('#bulk_group').value, gift = S.npGift || (GROUPS.find(g => g.id === group) || {}).gift || 'sweet';
    batch(() => lines.forEach((line, i) => {
      line = line.replace(/^\s*\d+[.)]\s*/, '');
      const m = line.match(/(^|[\s,])(\d{1,2})(\s*(год|года|лет|г\.?))?(?=$|[\s,)])/);
      const age = m ? Number(m[2]) : '';
      let rest = m ? (line.slice(0, m.index) + ' ' + line.slice(m.index + m[0].length)) : line;
      const parts = rest.split(/[,;—–(]|\s-\s/).map(s => s.replace(/[)]/g, '').trim()).filter(Boolean);
      const name = parts.shift() || line;
      const place = (parts.find(s => PLACES.some(pl => s.toLowerCase().includes(pl.toLowerCase()))) || '');
      const parent = parts.filter(s => s !== place).join(', ');
      put({ id: uid('p') + i, kind: 'person', ...scope(), name, group, age, place, parent, gift, setId: '', packed: false, given: false, note: '', created: Date.now() + i });
    }));
    S.sheet = null; S.npGift = ''; render(true); toast('Добавлено: ' + lines.length);
  },
  delPerson(d) { const p = rec(d.id); if (!p || !confirm('Удалить «' + p.name + '» из списка?')) return; batch(() => { linesOf(p.id).forEach(l => remove(l.id)); remove(p.id); }); S.sheet = null; render(true); },
  toggle(d) { const r = rec(d.id); if (r) upd(d.id, { [d.f]: !r[d.f] }); },
  pickFor(d) { S.pq = ''; S.sheet = { type: 'pick', owner: d.owner, back: S.sheet }; render(true); },
  pick(d) { addLine(S.sheet.owner, d.id, 1); toast('Добавлено'); ACT.close(); },
  pickAddLink(d) {
    const ta = $('#' + d.target); const owner = rec(S.sheet.owner);
    const it = itemFromText(ta.value, { cat: owner && owner.kind === 'person' && owner.gift === 'useful' ? 'useful' : 'sweet' });
    if (!it) { toast('Вставьте ссылку или название'); return; }
    addLine(S.sheet.owner, it.id, 1); toast('Добавлено'); ACT.close();
  },
  addLink(d) {
    const ta = $('#' + d.target);
    const it = itemFromText(ta.value); if (!it) { toast('Вставьте ссылку или название'); return; }
    ta.value = ''; S.sheet = { type: 'item', id: it.id }; render(true);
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
  const h = new URLSearchParams(location.hash.slice(1));
  if (h.get('me') && !S.me) S.loginAs = h.get('me');
  const hashPin = h.get('pin');
  if (h.get('pin') || h.get('me')) history.replaceState(null, '', location.pathname + location.search);
  render(true);
  if (hashPin && S.loginAs && $('#pin')) { $('#pin').value = hashPin; ACT.pin({}, $('[data-act="pin"]')); }
  if (API && S.pin) sync();
  setInterval(() => { if (document.visibilityState === 'visible') sync(); }, 25000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') sync(); });
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
  const prevVer = localStorage.getItem('podarki.ver');
  if (prevVer && prevVer !== VERSION) setTimeout(() => toast('✨ Сайт обновился' + (localStorage.getItem('podarki.whatsNew') ? ': ' + localStorage.getItem('podarki.whatsNew') : '')), 600);
  localStorage.setItem('podarki.ver', VERSION);
  setTimeout(checkUpdate, 3000);
  setInterval(() => { if (document.visibilityState === 'visible') checkUpdate(); }, 10 * 60 * 1000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') checkUpdate(); });
})();
