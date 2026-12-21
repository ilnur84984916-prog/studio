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
  const base = () => ({v:1, settings:{minutes:10, off:[], thr:0.45, voice:true, voiceName:'', clickSens:18},
    unlocked:[], days:{}, sessions:[]});
  let s = null;
  try { s = JSON.parse(localStorage.getItem(KEY)); } catch (e) {}
  if (!s || s.v !== 1) s = base();
  else { const b = base(); s = Object.assign(b, s); s.settings = Object.assign(b.settings, s.settings || {}); }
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

// ---------- Голос Язычка: русский синтез браузера (потом — записи папы) ----------
const Voice = (() => {
  let voice = null, speaking = false, quietAt = 0;
  const has = 'speechSynthesis' in window;
  function choose() {
    if (!has) return;
    const vs = speechSynthesis.getVoices().filter(v => /^ru/i.test(v.lang));
    const want = Store.d.settings.voiceName;
    voice = vs.find(v => v.name === want) || vs.find(v => /Svetlana|Dariya|Natural/i.test(v.name)) ||
      vs.find(v => /Google/i.test(v.name)) || vs.find(v => /Irina|Milena|Pavel/i.test(v.name)) || vs[0] || null;
  }
  if (has) { choose(); speechSynthesis.onvoiceschanged = choose; }
  function say(text) {
    return new Promise(res => {
      if (!text || !Store.d.settings.voice || !has || TEST) { quietAt = performance.now() + 100; setTimeout(res, TEST ? 10 : 0); return; }
      if (speechSynthesis.speaking || speechSynthesis.pending) speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'ru-RU'; if (voice) u.voice = voice; u.rate = 0.95; u.pitch = 1.15;
      let done = false;
      const fin = () => { if (done) return; done = true; speaking = false; quietAt = performance.now() + 350; clearTimeout(timer); res(); };
      const timer = setTimeout(fin, 2000 + text.length * 95);
      u.onend = fin; u.onerror = fin;
      speaking = true; speechSynthesis.speak(u);
    });
  }
  return {say, choose,
    get quiet() { return !speaking && performance.now() > quietAt; },
    voices() { return has ? speechSynthesis.getVoices().filter(v => /^ru/i.test(v.lang)) : []; },
    get current() { return voice ? voice.name : ''; },
    stop() { if (has) speechSynthesis.cancel(); }};
})();
const say = t => Voice.say(t);

// ---------- Картинки: файл из art/, а пока его нет — крупный значок ----------
function artEl(key, emo, cls = '') {
  const box = document.createElement('div');
  box.className = 'art ' + cls;
  const img = new Image();
  img.alt = ''; img.draggable = false; img.src = 'art/' + key + '.png';
  img.onerror = () => { box.textContent = emo || '❔'; box.classList.add('emo'); };
  box.appendChild(img);
  return box;
}
