'use strict';
// Общее: хранение на устройстве, голос Язычка, звуки, картинки, мелочи.
const TEST = new URLSearchParams(location.search).has('test');
const $ = id => document.getElementById(id);
const sleep = ms => new Promise(r => setTimeout(r, TEST ? Math.min(ms, 30) : ms));
const frame = () => new Promise(r => requestAnimationFrame(r));
const pick = a => a[Math.floor(Math.random() * a.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ---------- Хранение: прогресс, настройки, журнал — только в localStorage этого браузера ----------
const Store = (() => {
  const KEY = 'yazychok.v1';
  const base = () => ({v:1, settings:{minutes:10, off:[], thr:0.45, voice:true, voiceName:'', clickSens:18, tales:true, show:true},
    unlocked:[], days:{}, sessions:[]});
  let s = null;
  try { s = JSON.parse(localStorage.getItem(KEY)); } catch (e) {}
  if (!s || s.v !== 1) s = base();
  else { const b = base(); s = Object.assign(b, s); s.settings = Object.assign(b.settings, s.settings || {}); }
  // Переезд со старой версии (24.12): вместо футбольных ворот — прудик, вместо игры с мячом — «Кораблик».
  s.unlocked = (s.unlocked || []).map(k => k === 'goal' ? 'pond' : k);
  s.settings.off = (s.settings.off || []).map(k => k === 'ball' ? 'boat' : k);
  for (const x of s.sessions || []) for (const r of x.steps || []) if (r.id === 'ball') r.id = 'boat';
  function save() { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {} }
  function today() {
    const d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  return {get d() { return s; }, save, today,
    reset() { const keep = s.settings; s = base(); s.settings = keep; save(); }};
})();

// ---------- Звуки без файлов: тик, хлопок, победа ----------
const Sound = (() => {
  let ctx = null;
  function get() {
    if (!ctx) { const C = window.AudioContext || window.webkitAudioContext; if (C) ctx = new C(); }
    if (ctx && ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  function tone(freq, ms, gain = 0.08, type = 'sine', when = 0) {
    const c = get(); if (!c) return;
    const t = c.currentTime + when, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + ms / 1000);
    o.connect(g).connect(c.destination); o.start(t); o.stop(t + ms / 1000 + 0.05);
  }
  return {ctx: get,
    tick() { tone(880, 90, 0.05, 'triangle'); },
    pop() { tone(660, 120, 0.08); tone(990, 160, 0.07, 'sine', 0.09); },
    win() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 220, 0.07, 'triangle', i * 0.12)); }};
})();

// ---------- Свои записи и видео родителя: IndexedDB этого браузера, никуда не отправляются ----------
// Ключи: «say:<фраза>» — фраза голосом папы, «video:<упражнение>» — видео-образец.
const Media = (() => {
  const DB = 'yazychok-media', ST = 'blobs';
  let dbp = null, known = new Set();
  const urls = new Map();
  function open() {
    return dbp || (dbp = new Promise((res, rej) => {
      const r = indexedDB.open(DB, 1);
      r.onupgradeneeded = () => r.result.createObjectStore(ST);
      r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
    }));
  }
  async function tx(mode, fn) {
    const db = await open();
    return new Promise((res, rej) => {
      const t = db.transaction(ST, mode), rq = fn(t.objectStore(ST));
      t.oncomplete = () => res(rq && rq.result); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error);
    });
  }
  function forget(key) { const u = urls.get(key); if (u) URL.revokeObjectURL(u); urls.delete(key); }
  return {
    async init() { try { known = new Set(await tx('readonly', s => s.getAllKeys())); } catch (e) { known = new Set(); } },
    has: key => known.has(key),
    keys: prefix => [...known].filter(k => k.startsWith(prefix)),
    async put(key, blob) { forget(key); await tx('readwrite', s => s.put(blob, key)); known.add(key); },
    async del(key) { forget(key); await tx('readwrite', s => s.delete(key)); known.delete(key); },
    async url(key) {
      if (urls.has(key)) return urls.get(key);
      let b = null; try { b = await tx('readonly', s => s.get(key)); } catch (e) {}
      const u = b ? URL.createObjectURL(b) : null;
      if (u) urls.set(key, u);
      return u;
    }};
})();

// ---------- Голос Язычка: запись папы → живая запись слова (audio/) → русский синтез браузера ----------
const Voice = (() => {
  let voice = null, speaking = false, quietAt = 0, cur = null, seq = 0;
  const has = 'speechSynthesis' in window;
  function choose() {
    if (!has) return;
    const vs = speechSynthesis.getVoices().filter(v => /^ru/i.test(v.lang));
    const want = Store.d.settings.voiceName;
    voice = vs.find(v => v.name === want) || vs.find(v => /Svetlana|Dariya|Natural/i.test(v.name)) ||
      vs.find(v => /Google/i.test(v.name)) || vs.find(v => /Irina|Milena|Pavel/i.test(v.name)) || vs[0] || null;
  }
  if (has) { choose(); speechSynthesis.onvoiceschanged = choose; }
  // Конец фразы. Прерванная фраза (id уже не последний) не трогает состояние новой.
  const quietSoon = id => { if (id == null || id === seq) { speaking = false; quietAt = performance.now() + 350; } };
  function stopAll() {
    if (cur) { const a = cur; cur = null; try { a.pause(); } catch (e) {} }
    if (has && (speechSynthesis.speaking || speechSynthesis.pending)) speechSynthesis.cancel();
  }
  // Проиграть файл или запись. Не вышло — fallback (следующий источник).
  function playUrl(url, res, id, fallback) {
    const a = new Audio(url); cur = a;
    let done = false;
    const fin = ok => {
      if (done) return; done = true; clearTimeout(timer);
      if (cur === a) cur = null;
      if (!ok && fallback && id === seq) fallback(); else { quietSoon(id); res(); }
    };
    const timer = setTimeout(() => fin(true), 9000);
    a.onended = () => fin(true); a.onerror = () => fin(false);
    a.onpause = () => { if (!a.ended) fin(true); };
    speaking = true;
    a.play().catch(() => fin(false));
  }
  function tts(text, res, id) {
    if (!has) { quietSoon(id); res(); return; }
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'ru-RU'; if (voice) u.voice = voice; u.rate = 0.95; u.pitch = 1.15;
    let done = false;
    const fin = () => { if (done) return; done = true; clearTimeout(timer); quietSoon(id); res(); };
    const timer = setTimeout(fin, 2000 + text.length * 95);
    u.onend = fin; u.onerror = fin;
    speaking = true; speechSynthesis.speak(u);
  }
  function say(text) {
    return new Promise(res => {
      const id = ++seq;
      stopAll();
      if (!text || !Store.d.settings.voice || TEST) { speaking = false; quietAt = performance.now() + 100; setTimeout(res, TEST ? 10 : 0); return; }
      const file = () => {
        if (id !== seq) { res(); return; }
        const f = typeof WORD_AUDIO !== 'undefined' && WORD_AUDIO[text];
        if (f) playUrl('audio/' + f, res, id, () => tts(text, res, id)); else tts(text, res, id);
      };
      if (Media.has('say:' + text)) {
        speaking = true;
        Media.url('say:' + text).then(u => { if (id !== seq) { res(); return; } u ? playUrl(u, res, id, file) : file(); });
      } else file();
    });
  }
  return {say, choose,
    get quiet() { return !speaking && performance.now() > quietAt; },
    voices() { return has ? speechSynthesis.getVoices().filter(v => /^ru/i.test(v.lang)) : []; },
    get current() { return voice ? voice.name : ''; },
    stop() { seq++; stopAll(); quietSoon(); }};
})();
const say = t => Voice.say(t);

// ---------- Картинки: файл из art/ (webp, потом png; можно несколько имён по очереди), иначе крупный значок ----------
function artEl(keys, emo, cls = '') {
  const box = document.createElement('div');
  box.className = 'art ' + cls;
  const list = [];
  for (const k of [].concat(keys)) if (k) list.push('art/' + k + '.webp', 'art/' + k + '.png');
  const img = new Image();
  img.alt = ''; img.draggable = false;
  let i = 0;
  img.onerror = () => {
    if (++i < list.length) { img.src = list[i]; return; }
    box.textContent = emo || '❔'; box.classList.add('emo');
  };
  if (list.length) { img.src = list[0]; box.appendChild(img); } else { box.textContent = emo || '❔'; box.classList.add('emo'); }
  return box;
}
