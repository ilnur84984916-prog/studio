'use strict';
// Общий прогресс на ноутбуке и телефоне + журнал занятий в хранилище Мастерской.
// Решения Ильнура 17.12: журнал — в хранилище; прогресс общий на устройствах; «без пина» — PIN сайта в config.js.
// Всё в фоне: без сети урок идёт как раньше, данные досылаются позже. Голос сына сюда не попадает.
const Sync = (() => {
  const cfg = (typeof SiteConfig!=='undefined' ? SiteConfig.store : null);
  const prefix = globalThis.SyncTestPrefix || '';            // только для проверок: тестовые записи test-*
  const K = {since:'moya-mechet-sync-since', sent:'moya-mechet-journal-sent', outbox:'moya-mechet-sync-outbox'};
  let state = {text:'ещё не было', at:null, ok:null};
  // Синхронизация только на опубликованном сайте: локальные проверки не должны писать в настоящее хранилище
  // (проверка синхронизации включает её явно — SyncForce, с тестовым префиксом или подменой хранилища).
  const allowed = location.hostname.endsWith('github.io') || globalThis.SyncForce === true;
  if (!cfg?.pin || !cfg?.urls?.length || !allowed) {
    return {changed(){}, exam(){}, now:async()=>{}, status:()=>'Синхронизация выключена', first:Promise.resolve(), pending:()=>false};
  }
  const device = (typeof Journal!=='undefined' && Journal.device) || 'без-id';
  const get = k => { try { return localStorage.getItem(k); } catch { return null; } };
  const set = (k, v) => { try { localStorage.setItem(k, v); } catch {} };

  function mark(ok, text) {
    state = {ok, text, at:new Date()};
    window.dispatchEvent(new Event('sync-status'));
  }
  // Запросы — строго по одному: хранилище просит не слать новый, пока не вернулся прежний.
  let queue = Promise.resolve();
  function call(body) {
    const run = async () => {
      let error;
      for (const url of cfg.urls) {
        try {
          const r = await fetch(url, {method:'POST', headers:{'Content-Type':'text/plain;charset=utf-8'},
            body:JSON.stringify({pin:cfg.pin, ...body}), signal:AbortSignal.timeout(60000)});
          const j = await r.json();
          if (j?.full) { mark(false, 'хранилище заполнено'); throw new Error('full'); }
          if (j?.ok === true) { mark(true, 'ок'); return j; }
          error = new Error(j?.error || j?.ошибка || 'ответ без ok');
          if (j?.error === 'pin') break;
        } catch (e) { if (e.message === 'full') throw e; error = e; }
      }
      mark(false, 'нет связи с хранилищем');
      throw error;
    };
    const p = queue.then(run, run);
    queue = p.catch(() => {});
    return p;
  }

  function outbox() { try { return JSON.parse(get(K.outbox)) || []; } catch { return []; } }
  async function flushOutbox() {
    const items = outbox();
    if (!items.length) return;
    await call({action:'put', records:items});
    set(K.outbox, JSON.stringify(outbox().filter(x => !items.some(i => i.id === x.id))));
  }

  async function push() {
    await call({action:'put', records:[{id:prefix + 'progress-' + device, kind:'progress', device,
      updated:new Date().toISOString(), ...Progress.snapshot()}]});
  }

  async function pull() {
    let since = Number(get(K.since)) || 0, more = true;
    const records = [];
    for (let page = 0; more && page < 20; page++) {
      const j = await call({action:'get', since, kinds:['progress'], limit:500});
      for (const r of j.records || []) {
        if (!r._del && r.id?.startsWith(prefix + 'progress-') && r.device !== device) records.push(r);
      }
      since = j.serverTime || since; more = !!j.more;
    }
    set(K.since, String(since));
    if (records.length && await Progress.mergeRemote(records)) {
      if (!document.getElementById('world')?.classList.contains('studying')) window.dispatchEvent(new Event('scene-return'));
    }
  }

  // Журнал: события из IndexedDB (по ключу после последнего отправленного) и срочные из localStorage.
  function readEvents(after, limit) {
    return new Promise(resolve => {
      let req;
      try { req = indexedDB.open('moya-mechet-journal', 1); } catch { resolve([]); return; }
      req.onupgradeneeded = () => req.result.createObjectStore('events', {autoIncrement:true});
      req.onerror = () => resolve([]);
      req.onsuccess = () => {
        const db = req.result, out = [];
        try {
          const range = IDBKeyRange.lowerBound(after, true);
          const cursor = db.transaction('events').objectStore('events').openCursor(range);
          cursor.onsuccess = () => {
            const c = cursor.result;
            if (c && out.length < limit) { out.push([c.key, c.value]); c.continue(); }
            else { db.close(); resolve(out); }
          };
          cursor.onerror = () => { db.close(); resolve(out); };
        } catch { db.close(); resolve([]); }
      };
    });
  }
  async function flushJournal() {
    for (let batch = 0; batch < 10; batch++) {
      const after = Number(get(K.sent)) || 0;
      const rows = await readEvents(after, 50);
      const urgent = [];
      try {
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i);
          if (k?.startsWith('moya-mechet-event-')) urgent.push([k, JSON.parse(localStorage.getItem(k))]);
        }
      } catch {}
      if (!rows.length && !urgent.length) return;
      const events = [...rows.map(r => r[1]), ...urgent.map(u => u[1])];
      const first = rows[0]?.[0] ?? 'u', last = rows.at(-1)?.[0] ?? Date.now();
      await call({action:'put', records:[{id:prefix + 'j-' + device + '-' + first + '-' + last + (urgent.length ? '-u' + Date.now() : ''),
        kind:'journal', device, sent:new Date().toISOString(), events}]});
      if (rows.length) set(K.sent, String(rows.at(-1)[0]));
      for (const [k] of urgent) { try { localStorage.removeItem(k); } catch {} }
      if (rows.length < 50) return;
    }
  }

  // Первая сверка этого браузера (20.12, Ильнур: «в других браузерах старая история»): пока не прошла —
  // на сцене «Загружаю общий прогресс…», книга ждёт её (lesson.js). Удачная или нет — после первой попытки снимается.
  let firstDone = !!get(K.since), resolveFirst;
  const first = new Promise(r => { resolveFirst = r; });
  const note = document.getElementById('sync-note');
  if (note) note.hidden = firstDone;
  if (firstDone) resolveFirst();
  function firstOver() {
    if (firstDone) return;
    firstDone = true; resolveFirst(); if (note) note.hidden = true;
  }
  let running = null, timer = null;
  async function now() {
    if (running) return running;
    running = (async () => {
      let pulled = false;
      try { await flushOutbox(); await pull(); pulled = true; } catch {} finally { firstOver(); }
      try { if (pulled) { await push(); await flushJournal(); } }
      catch {}
      finally { running = null; }
    })();
    return running;
  }
  function changed() {
    clearTimeout(timer);
    timer = setTimeout(now, 3000);
  }
  function exam(id, result, scores = null) {
    const s = (typeof Content!=='undefined' ? Content.surahs : []).find(x => x.n === id);
    const rec = {id:prefix + 'exam-' + id + '-' + Date.now(), kind:'exam', surah:id, name:s?.name_ru, result,
      device, date:new Date().toISOString(), ...(scores ? {scores} : {})};
    set(K.outbox, JSON.stringify([...outbox(), rec]));
    changed();
  }
  function status() {
    const t = state.at ? ' (' + state.at.toLocaleTimeString('ru-RU', {hour:'2-digit', minute:'2-digit'}) + ')' : '';
    return 'Синхронизация: ' + state.text + t;
  }

  setTimeout(now, firstDone ? 1500 : 200);
  setInterval(() => { if (!document.hidden) now(); }, 120000);
  window.addEventListener('scene-return', changed);
  window.addEventListener('online', () => now());
  document.addEventListener('visibilitychange', () => { if (!document.hidden) changed(); });
  return {changed, exam, now, status, first, pending:() => !firstDone, get device() { return device; }};
})();
