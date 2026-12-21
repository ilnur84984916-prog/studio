'use strict';
// Занятие: план дня, ход упражнений, награда. Проиграть нельзя: застрял — «Ты старался! Идём дальше».
const Lesson = (() => {
  class Abort extends Error {}
  let token = 0, running = false;
  const alive = t => { if (t !== token) throw new Abort(); };
  const thr = () => +Store.d.settings.thr || 0.45;
  const STUCK_MS = 20000;

  // ---------- План дня ----------
  function plan() {
    const st = Store.d.settings, off = new Set(st.off || []);
    const on = EXERCISES.filter(e => !off.has(e.id));
    const day = Object.keys(Store.d.days).length;
    const gym = on.filter(e => e.group === 'губы' || e.group === 'язык');
    const want = {5:3, 10:6, 15:8}[st.minutes] || 6;
    const daily = gym.filter(e => e.daily);
    const rest = gym.filter(e => !e.daily);
    const chosen = new Set(daily.map(e => e.id));
    for (let i = 0; i < rest.length && chosen.size < want; i++) chosen.add(rest[(day * 3 + i) % rest.length].id);
    const list = gym.filter(e => chosen.has(e.id));
    // Лошадка — в конце гимнастики: весёлая и шумная.
    list.sort((a, b) => (a.group === b.group ? 0 : a.group === 'губы' ? -1 : 1) || (a.id === 'horse') - (b.id === 'horse'));
    const breath = on.filter(e => e.group === 'дыхание');
    if (breath.length) list.push(breath[day % breath.length]);
    const speech = on.filter(e => e.group === 'речь');
    const nSpeech = st.minutes >= 15 ? 2 : 1;
    for (let i = 0; i < Math.min(nSpeech, speech.length); i++) list.push(speech[(day + i) % speech.length]);
    return list;
  }

  // ---------- Экран ----------
  const ui = {};
  function el(tag, cls, parent, text) {
    const e = document.createElement(tag); if (cls) e.className = cls;
    if (text != null) e.textContent = text; if (parent) parent.appendChild(e); return e;
  }
  function track(list, cur) {
    const tr = $('track'); tr.innerHTML = '';
    list.forEach((e, i) => {
      const b = el('div', 'step' + (i < cur ? ' done' : i === cur ? ' now' : ''), tr);
      b.appendChild(artEl(e.sample, e.emo));
      b.setAttribute('aria-label', e.name);
    });
  }
  function stars(n, total, popLast) {
    const s = $('stars'); s.innerHTML = '';
    for (let i = 0; i < total; i++) el('span', i < n ? 'on' + (popLast && i === n - 1 ? ' pop' : '') : '', s, '★');
  }
  const fill = v => { $('fill').style.width = Math.round(clamp(v, 0, 1) * 100) + '%'; };
  const hint = t => { $('hint').textContent = t || ''; };
  const okFrame = on => $('mirror').classList.toggle('ok', !!on);

  // Раскладка: gym — образец слева, зеркало справа; game — одна большая сцена.
  function layout(mode, sampleKey, sampleEmo) {
    $('lesson').dataset.mode = mode;
    const box = $('sample'); box.innerHTML = '';
    if (sampleKey) box.appendChild(artEl(sampleKey, sampleEmo, 'sample-art'));
    $('game').innerHTML = '';
    fill(0); hint(''); okFrame(false); $('mirror').classList.toggle('nocam', !Face.streaming);
    $('dots').innerHTML = '';
  }
  function dots(n) { const d = $('dots'); d.innerHTML = ''; for (let i = 0; i < n; i++) el('i', '', d); return [...d.children]; }

  // Ждать, пока поза отпущена (чтобы следующий раз был новым удержанием), не дольше 4 с.
  async function released(pose, t) {
    const t0 = performance.now();
    while (performance.now() - t0 < 4000) {
      const now = await frame(); alive(t); Face.update(now);
      if (!Face.present(now) || !Face.test(pose, thr())) return;
    }
  }
  async function restPause(t) { await say(pick(SAY.praise) + ' ' + SAY.rest); alive(t); await sleep(1200); alive(t); }

  // ---------- Упражнения ----------
  const R = {};

  // Удержание позы губ: камера засчитывает сама; без камеры — по времени.
  R.hold = async (ex, t) => {
    layout('gym', ex.sample, ex.emo); stars(0, ex.reps);
    const auto = Face.tracking && Face.streaming;
    await say(ex.say); alive(t);
    const res = {id:ex.id, reps:0, auto, tried:false};
    let hold = 0, stuck = 0, nag = performance.now(), last = performance.now();
    while (res.reps < ex.reps) {
      const now = await frame(); alive(t);
      const dt = Math.min(100, now - last); last = now;
      let ok = true;
      if (auto) {
        Face.update(now);
        const face = Face.present(now);
        ok = face && Face.test(ex.face, thr());
        hint(face ? ex.hint : 'Покажи личико');
        if (!face && now - nag > 9000) { nag = now; say(SAY.face); }
      }
      hold = ok ? hold + dt : Math.max(0, hold - dt * 0.5);
      stuck = ok ? 0 : stuck + dt;
      fill(hold / ex.holdMs); okFrame(ok && auto);
      if (hold >= ex.holdMs) {
        res.reps++; hold = 0; fill(1); stars(res.reps, ex.reps, true); Sound.pop();
        if (res.reps < ex.reps) {
          await restPause(t);
          if (auto) await released(ex.face, t);
          await say(SAY.again); alive(t); last = performance.now(); stuck = 0;
        }
      } else if (stuck > STUCK_MS) { res.tried = true; await say(SAY.tried); alive(t); break; }
    }
    return res;
  };

  // Чередование «Улыбка — Трубочка».
  R.alt = async (ex, t) => {
    layout('gym', 'frog', '🐸'); const ds = dots(ex.count);
    const auto = Face.tracking && Face.streaming;
    await say(ex.say); alive(t);
    const res = {id:ex.id, reps:0, auto, tried:false};
    for (let i = 0; i < ex.count; i++) {
      const pose = i % 2 ? 'tube' : 'smile';
      layoutSample(pose === 'smile' ? ['frog', '🐸'] : ['elephant', '🐘']);
      ds[i].className = 'now';
      await say(pose === 'smile' ? SAY.smile : SAY.tube); alive(t);
      let held = 0, waited = 0, last = performance.now();
      const need = auto ? 600 : 1500;
      while (held < need) {
        const now = await frame(); alive(t);
        const dt = Math.min(100, now - last); last = now; waited += dt;
        let ok = true;
        if (auto) { Face.update(now); ok = Face.present(now) && Face.test(pose, thr()); hint(pose === 'smile' ? 'Улыбка' : 'Трубочка'); }
        held = ok ? held + dt : 0; okFrame(ok && auto); fill(held / need);
        if (waited > 12000) { res.tried = true; break; }
      }
      ds[i].className = 'on'; res.reps++; Sound.tick();
    }
    await say(pick(SAY.praise)); alive(t);
    return res;
  };
  function layoutSample([key, emo]) { const box = $('sample'); box.innerHTML = ''; box.appendChild(artEl(key, emo, 'sample-art')); }

  // Удержание по времени (язык камера не видит): Язычок считает, полоска заполняется.
  R.timed = async (ex, t) => {
    layout('gym', ex.sample, ex.emo); stars(0, ex.reps);
    await say(ex.say); alive(t);
    const res = {id:ex.id, reps:0, auto:false};
    while (res.reps < ex.reps) {
      await say(SAY.go); alive(t);
      const t0 = performance.now();
      let now = t0;
      while (now - t0 < ex.holdMs) { now = await frame(); alive(t); fill((now - t0) / ex.holdMs); }
      res.reps++; stars(res.reps, ex.reps, true); Sound.pop();
      if (res.reps < ex.reps) await restPause(t);
    }
    await say(pick(SAY.praise)); alive(t);
    return res;
  };

  // Движения под счёт: тик-так, вверх-вниз. Образец качается в такт.
  R.count = async (ex, t) => {
    layout('gym', ex.sample, ex.emo); const ds = dots(ex.count);
    await say(ex.say); alive(t);
    await say(SAY.go); alive(t);
    const art = $('sample').firstChild;
    for (let i = 0; i < ex.count; i++) {
      ds[i].className = 'on';
      art.classList.toggle('tilt-l', i % 2 === 0); art.classList.toggle('tilt-r', i % 2 === 1);
      Sound.tick(); say(ex.words[i % ex.words.length]);
      fill((i + 1) / ex.count);
      await sleep(ex.beatMs); alive(t);
    }
    art.classList.remove('tilt-l', 'tilt-r');
    await say(pick(SAY.praise)); alive(t);
    return {id:ex.id, reps:ex.count, auto:false};
  };

  // «Лошадка»: микрофон считает щелчки, лошадка подпрыгивает.
  R.clicks = async (ex, t) => {
    if (!Mic.on) return R.count({...ex, words:['цок'], beatMs:900}, t);
    layout('gym', ex.sample, ex.emo); const ds = dots(ex.count);
    await say(ex.say); alive(t);
    await Mic.calibrate(); alive(t);
    const hit = Mic.clicker(+Store.d.settings.clickSens || 18);
    const res = {id:ex.id, reps:0, auto:true, tried:false};
    const art = $('sample').firstChild;
    let idle = 0, last = performance.now();
    while (res.reps < ex.count) {
      const now = await frame(); alive(t);
      const dt = Math.min(100, now - last); last = now;
      Mic.read();
      if (hit(now)) {
        ds[res.reps].className = 'on'; res.reps++; idle = 0; Sound.tick();
        fill(res.reps / ex.count);
        art.classList.remove('hop'); void art.offsetWidth; art.classList.add('hop');
      } else idle += dt;
      if (idle > 15000) { res.tried = true; break; }
    }
    await say(res.tried ? SAY.tried : pick(SAY.praise)); alive(t);
    return res;
  };

  // Нажатие вместо микрофона (папа нажимает, когда получилось).
  function tapOnce(node) { return new Promise(r => node.addEventListener('pointerdown', r, {once:true})); }

  // «Задуй свечку»: пламя клонится, пока дуешь; долгий выдох — гаснет.
  R.blow = async (ex, t) => {
    layout('game');
    const g = $('game');
    const wrap = el('div', 'candle', g);
    const on = artEl('candle', '🕯️', 'candle-on'); wrap.appendChild(on);
    const off = artEl('candle_out', '💨', 'candle-off'); wrap.appendChild(off);
    stars(0, ex.reps);
    await say(ex.say); alive(t);
    const res = {id:ex.id, reps:0, auto:Mic.on, tried:false, bestMs:0};
    while (res.reps < ex.reps) {
      wrap.classList.remove('out'); wrap.style.setProperty('--bend', 0);
      if (!Mic.on) { await say('Дуй! А папа нажмёт на свечку, когда погаснет.'); await tapOnce(wrap); alive(t); }
      else {
        await Mic.calibrate(); alive(t);
        let blown = 0, run = 0, idle = 0, last = performance.now();
        while (blown < ex.blowMs) {
          const now = await frame(); alive(t);
          const dt = Math.min(100, now - last); last = now;
          const m = Mic.read();
          if (m.blow) { blown += dt; run += dt; idle = 0; res.bestMs = Math.max(res.bestMs, run); }
          else { run = 0; idle += dt; blown = Math.max(0, blown - dt * 0.3); }
          wrap.style.setProperty('--bend', m.blow ? clamp((m.db - Mic.floor - 15) / 20, 0.3, 1) : 0);
          fill(blown / ex.blowMs);
          if (idle > STUCK_MS) { res.tried = true; break; }
        }
        if (res.tried) { await say(SAY.tried); alive(t); break; }
      }
      wrap.classList.add('out'); res.reps++; stars(res.reps, ex.reps, true); Sound.win();
      await say(SAY.candleOut); alive(t);
      if (res.reps < ex.reps) { await sleep(800); alive(t); await say('Свечка снова горит. Дуй ещё!'); alive(t); }
    }
    return res;
  };

  // «Футбол»: мяч катится к воротам, пока дуешь; назад не откатывается.
  R.ball = async (ex, t) => {
    layout('game');
    const g = $('game');
    const field = el('div', 'field', g);
    const goal = artEl('goal', '🥅', 'goal'); field.appendChild(goal);
    const ball = el('div', 'ball', field, '⚽');
    stars(0, ex.reps);
    await say(ex.say); alive(t);
    const res = {id:ex.id, reps:0, auto:Mic.on, tried:false};
    while (res.reps < ex.reps) {
      let x = 0; ball.style.setProperty('--x', 0);
      if (!Mic.on) { await say('Дуй на мяч! А папа нажмёт на мяч.'); await tapOnce(ball); alive(t); }
      else {
        await Mic.calibrate(); alive(t);
        let idle = 0, last = performance.now();
        while (x < 1) {
          const now = await frame(); alive(t);
          const dt = Math.min(100, now - last); last = now;
          const m = Mic.read();
          if (m.blow) { x += dt / ex.blowMs * clamp((m.db - Mic.floor - 10) / 15, 0.5, 1.5); idle = 0; } else idle += dt;
          ball.style.setProperty('--x', clamp(x, 0, 1)); fill(x);
          if (idle > STUCK_MS) { res.tried = true; break; }
        }
        if (res.tried) { await say(SAY.tried); alive(t); break; }
      }
      ball.style.setProperty('--x', 1); res.reps++; stars(res.reps, ex.reps, true); Sound.win();
      await say(SAY.goal); alive(t); await sleep(600); alive(t);
    }
    return res;
  };

  // «Тянем гласную»: шарик поднимается, пока тянешь звук; замолчал — шарик ждёт, не падает.
  R.vowel = async (ex, t) => {
    layout('game');
    const g = $('game');
    const sky = el('div', 'sky', g);
    const bal = artEl('balloon', '🎈', 'balloon'); sky.appendChild(bal);
    const letter = el('div', 'vowel', sky);
    stars(0, ex.reps);
    await say(ex.say); alive(t);
    const res = {id:ex.id, reps:0, auto:Mic.on, tried:false, bestMs:0};
    const day = Object.keys(Store.d.days).length;
    for (let i = 0; i < ex.reps; i++) {
      const v = ex.vowels[(day + i) % ex.vowels.length];
      letter.textContent = v.toUpperCase(); bal.style.setProperty('--y', 0);
      await say('Тяни: ' + v + '-' + v + '-' + v + '!'); alive(t);
      if (!Mic.on) { await tapOnce(sky); alive(t); }
      else {
        await Mic.calibrate(); alive(t);
        let got = 0, run = 0, idle = 0, last = performance.now();
        while (got < ex.voiceMs) {
          const now = await frame(); alive(t);
          const dt = Math.min(100, now - last); last = now;
          const m = Mic.read();
          if (m.voiced) { got += dt; run += dt; idle = 0; res.bestMs = Math.max(res.bestMs, run); } else { run = 0; idle += dt; }
          bal.style.setProperty('--y', clamp(got / ex.voiceMs, 0, 1)); fill(got / ex.voiceMs);
          if (idle > STUCK_MS) { res.tried = true; break; }
        }
        if (res.tried) { await say(SAY.tried); alive(t); break; }
      }
      bal.style.setProperty('--y', 1); res.reps++; stars(res.reps, ex.reps, true); Sound.win();
      await say(pick(SAY.praise)); alive(t); await sleep(500); alive(t);
    }
    return res;
  };

  // «Слоги-ступеньки»: Язычок показывает слово по слогам, потом ребёнок шагает и говорит.
  R.steps = async (ex, t) => {
    layout('game');
    const g = $('game');
    const day = Object.keys(Store.d.days).length;
    stars(0, ex.reps);
    await say(ex.say); alive(t);
    const res = {id:ex.id, reps:0, auto:false, words:[]};
    for (let w = 0; w < ex.reps; w++) {
      const [word, emo, ...syl] = ex.words[(day * ex.reps + w) % ex.words.length];
      g.innerHTML = '';
      const pic = el('div', 'word-pic', g, emo);
      const stairs = el('div', 'stairs n' + syl.length, g);
      const steps = syl.map((s, i) => { const b = el('div', 'stair', stairs); b.style.setProperty('--i', i); el('span', '', b, s); return b; });
      const yaz = artEl('yaz_hello', '😛', 'stair-yaz'); stairs.appendChild(yaz);
      const at = i => { yaz.style.setProperty('--i', i); steps.forEach((b, j) => b.classList.toggle('lit', j <= i)); };
      at(-1);
      await say('Это ' + word + '. ' + SAY.listen); alive(t);
      for (let i = 0; i < syl.length; i++) { at(i); await say(syl[i]); alive(t); await sleep(250); alive(t); }
      await say(word + '!'); alive(t);
      at(-1); pic.classList.add('ask');
      await say(SAY.stepsYou); alive(t);
      const sy = Mic.on ? Mic.syllables() : null;
      let i = -1, last = performance.now(), wait = 0;
      const next = () => { if (i < syl.length - 1) { i++; at(i); Sound.tick(); } };
      stairs.addEventListener('pointerdown', next);
      while (i < syl.length - 1 && wait < STUCK_MS) {
        const now = await frame(); alive(t);
        const dt = Math.min(100, now - last); last = now; wait += dt;
        if (sy) { Mic.read(); sy.feed(now, dt); }
      }
      // Ещё 1 с слушаем последний слог.
      const t1 = performance.now();
      while (sy && performance.now() - t1 < 1000) { const now = await frame(); alive(t); Mic.read(); sy.feed(now, 16); }
      stairs.removeEventListener('pointerdown', next);
      res.words.push({word, syllables:syl.length, steps:i + 1, peaks:sy ? sy.count : null});
      res.reps++; stars(res.reps, ex.reps, true); Sound.pop();
      await say(syl.join('-') + '! ' + pick(SAY.praise)); alive(t);
    }
    return res;
  };

  // «Послушай себя»: образец → ребёнок повторяет → слышит образец и себя подряд. Никто не оценивает.
  R.echo = async (ex, t) => {
    layout('game');
    const g = $('game');
    stars(0, ex.reps);
    await say(ex.say); alive(t);
    const res = {id:ex.id, reps:0, auto:false, recorded:0};
    const day = Object.keys(Store.d.days).length;
    for (let w = 0; w < ex.reps; w++) {
      const [word, emo] = ex.words[(day * ex.reps + w) % ex.words.length];
      g.innerHTML = '';
      el('div', 'word-pic big', g, emo);
      const micEl = el('div', 'rec', g, '🎤');
      await say(SAY.listen + ' ' + word + '.'); alive(t);
      await say(SAY.yourTurn); alive(t);
      let blob = null;
      if (Mic.on) {
        micEl.classList.add('on');
        const p = Mic.record(ex.recMs);
        const t0 = performance.now();
        while (performance.now() - t0 < ex.recMs) { await frame(); alive(t); const m = Mic.read(); micEl.style.setProperty('--lvl', clamp((m.db - Mic.floor) / 30, 0, 1)); }
        blob = await p; alive(t);
        micEl.classList.remove('on');
      } else { await sleep(ex.recMs); alive(t); }
      if (blob) {
        res.recorded++;
        await say(SAY.hear); alive(t);
        await say(word); alive(t);
        await playBlob(blob, t);
      }
      res.reps++; stars(res.reps, ex.reps, true); Sound.pop();
      await say(pick(SAY.praise)); alive(t);
    }
    return res;
  };
  function playBlob(blob, t) {
    return new Promise(res => {
      const a = new Audio(URL.createObjectURL(blob));
      const done = () => { URL.revokeObjectURL(a.src); res(); };
      a.onended = done; a.onerror = done;
      setTimeout(done, 6000);
      a.play().catch(done);
    });
  }

  // ---------- Ход занятия ----------
  async function run(list, {free = false} = {}) {
    if (running) return;
    running = true; const t = ++token;
    const entry = {start:new Date().toISOString(), day:Store.today(), free, steps:[], cam:'', mic:''};
    App.show('lesson'); $('lesson-msg').textContent = '';
    try {
      const needCam = list.some(e => ['hold', 'alt', 'timed', 'count', 'clicks'].includes(e.kind));
      const needMic = list.some(e => ['clicks', 'blow', 'ball', 'vowel', 'steps', 'echo'].includes(e.kind));
      track(list, 0);
      layout('gym', 'yaz_hello', '😛'); hint('Загружаю…');
      const msgs = [];
      if (needCam && !(await Face.start($('cam')))) { msgs.push(Face.error); entry.cam = Face.error; }
      alive(t);
      if (needMic && !(await Mic.start())) { msgs.push(Mic.error); entry.mic = Mic.error; }
      alive(t);
      $('lesson-msg').textContent = msgs.join(' ');
      $('mirror').classList.toggle('nocam', !Face.streaming);
      hint('');
      await say(free ? SAY.free : SAY.start); alive(t);
      if (needCam && !Face.tracking) { await say(SAY.camOff); alive(t); }
      for (let i = 0; i < list.length; i++) {
        track(list, i);
        const ex = list[i];
        const r = await R[ex.kind](ex, t); alive(t);
        entry.steps.push(r);
        await sleep(400); alive(t);
      }
      track(list, list.length);
      entry.end = new Date().toISOString();
      finishEntry(entry);
      stopDevices();
      running = false;
      if (free) { await say(pick(SAY.praise)); App.show('yard'); Yard.render(); }
      else await reward();
    } catch (e) {
      if (!(e instanceof Abort)) { console.error(e); $('lesson-msg').textContent = 'Ошибка: ' + e.message; }
      if (entry.steps.length) { entry.end = new Date().toISOString(); entry.stopped = true; finishEntry(entry); }
      stopDevices();
      running = false;
    }
  }
  function finishEntry(entry) {
    const d = Store.d;
    d.sessions.push(entry);
    if (d.sessions.length > 200) d.sessions.splice(0, d.sessions.length - 200);
    Store.save();
  }
  function stopDevices() { Face.stop(); Mic.stop(); }

  // Награда: новый предмет во дворе — один в день.
  async function reward() {
    const d = Store.d, today = Store.today();
    const first = !d.days[today];
    d.days[today] = (d.days[today] || 0) + 1;
    let item = null;
    if (first) { item = UNLOCK_ORDER.find(k => !d.unlocked.includes(k)) || null; if (item) d.unlocked.push(item); }
    Store.save();
    const box = $('reward-art'); box.innerHTML = '';
    box.appendChild(item ? artEl(item, ITEMS[item].emo, 'reward-item') : artEl('yaz_joy', '🥳', 'reward-item'));
    App.show('reward'); Sound.win();
    const t = token;
    await say(first ? SAY.end : SAY.endAgain);
    if (t !== token) return;
    if (item) { await say(ITEMS[item].arrive); if (t !== token) return; await say(SAY.show); }
    else if (first) await say(SAY.allDone);
    Yard.fresh = item;
  }

  function stop() { token++; running = false; Voice.stop(); stopDevices(); }
  return {plan, run, stop, R, get running() { return running; }};
})();
