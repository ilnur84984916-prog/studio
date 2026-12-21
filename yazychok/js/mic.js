'use strict';
// Микрофон: громкость, «голос или дуновение», щелчки «Лошадки», всплески слогов, запись «Послушай себя».
// Меряет только громкость и длительность, не качество звука. Звук не покидает компьютер.
const Mic = (() => {
  let stream = null, an = null, buf = null, rate = 48000, error = '';
  let floorDb = -60, floorPeak = -50;
  const st = {db:-100, peak:-100, clarity:0, voiced:false, blow:false};

  async function start() {
    error = '';
    if (Mic.fake) return true;
    if (stream) return true;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { error = 'Браузер не даёт микрофон (нужен https://).'; return false; }
    try {
      stream = await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false, noiseSuppression:false, autoGainControl:false}, video:false});
    } catch (e) {
      error = (e.name === 'NotAllowedError' ? 'Микрофон запрещён: разрешите его браузеру (и в Windows: Параметры → Конфиденциальность → Микрофон).'
        : e.name === 'NotFoundError' ? 'Микрофон не найден.' : 'Микрофон не включился.') + ' (код: ' + e.name + ')';
      return false;
    }
    const c = Sound.ctx();
    const src = c.createMediaStreamSource(stream);
    an = c.createAnalyser(); an.fftSize = 2048; src.connect(an);
    buf = new Float32Array(an.fftSize); rate = c.sampleRate;
    return true;
  }

  // Ясность основного тона 80–700 Гц (NSDF Макленда): голос > 0,6, шум и дуновение < 0,45.
  function clarity() {
    const n = buf.length, minLag = Math.floor(rate / 700), maxLag = Math.min(n >> 1, Math.floor(rate / 80));
    let best = 0;
    for (let lag = minLag; lag <= maxLag; lag++) {
      let s = 0, e = 0;
      for (let i = 0; i + lag < n; i += 2) { const a = buf[i], b = buf[i + lag]; s += a * b; e += a * a + b * b; }
      const r = e > 1e-9 ? 2 * s / e : 0;
      if (r > best) best = r;
    }
    return best;
  }

  // Прочитать кадр. Пока Язычок говорит — микрофон «не слышит» (иначе засчитает его голос).
  function read() {
    if (Mic.fake) { Object.assign(st, Mic.fake); return st; }
    if (!an) return st;
    an.getFloatTimeDomainData(buf);
    let s = 0, p = 0;
    for (let i = 0; i < buf.length; i++) { const x = buf[i]; s += x * x; const a = x < 0 ? -x : x; if (a > p) p = a; }
    st.db = 10 * Math.log10(s / buf.length + 1e-12);
    st.peak = 20 * Math.log10(p + 1e-9);
    const loud = st.db > floorDb + 12;
    st.clarity = loud ? clarity() : 0;
    const quiet = Voice.quiet;
    st.voiced = quiet && loud && st.clarity > 0.6;
    st.blow = quiet && st.db > floorDb + 15 && st.clarity < 0.45;
    return st;
  }

  // Тишина вокруг: 0,5 с замеров (ребёнок молчит, Язычок молчит).
  async function calibrate() {
    if (Mic.fake || !an) return;
    const dbs = [], peaks = [];
    const t0 = performance.now();
    while (performance.now() - t0 < 500) { await frame(); read(); dbs.push(st.db); peaks.push(st.peak); }
    dbs.sort((a, b) => a - b); peaks.sort((a, b) => a - b);
    floorDb = Math.max(-75, Math.min(-30, dbs[Math.floor(dbs.length * 0.3)] ?? -60));
    floorPeak = Math.max(-60, Math.min(-20, peaks[Math.floor(peaks.length * 0.3)] ?? -50));
  }

  // Счётчик щелчков: резкий пик выше тишины на sens дБ, который быстро спадает (щелчок короткий).
  // Начало гласной или дуновения тоже даёт пик, но не спадает — такое не считаем.
  function clicker(sens) {
    let armed = true, up = -1, last = -1e9;
    return now => {
      if (Mic.fake) { const c = Mic.fake.click; Mic.fake.click = false; return !!c; }
      if (!Voice.quiet) { armed = false; up = -1; return false; }
      const hi = floorPeak + sens, lo = floorPeak + sens * 0.5;
      if (armed && st.peak > hi && now - last > 150) { armed = false; up = now; return false; }
      if (!armed && st.peak < lo) {
        armed = true;
        if (up > 0 && now - up < 160) { up = -1; last = now; return true; }
        up = -1;
      }
      return false;
    };
  }

  // Всплески громкости (примерно слоги) — как в «Моей мечети»: огибающая и триггер Шмитта.
  function syllables() {
    let amp = 0, rising = true, extreme = -120, lastPeak = -1e9, count = 0;
    return {feed(now, dt) {
      if (Mic.fake) return count;
      const gate = floorDb + 12;
      amp += (10 ** (st.db / 20) - amp) * (1 - Math.exp(-dt / 50));
      const level = 20 * Math.log10(Math.max(1e-6, amp));
      if (!rising) { extreme = Math.max(extreme, level); if (level > extreme - 4) return count; rising = true; extreme = level; }
      extreme = Math.min(extreme, level);
      if (st.db < gate || level < gate || level - extreme < 4 || now - lastPeak < 120) return count;
      rising = false; extreme = level; lastPeak = now; return ++count;
    }, get count() { return count; }};
  }

  // Запись голоса ребёнка (остаётся в памяти страницы, никуда не отправляется).
  function record(ms) {
    return new Promise(res => {
      if (Mic.fake || !stream || !window.MediaRecorder) { setTimeout(() => res(null), TEST ? 10 : ms); return; }
      const parts = [];
      let rec;
      try { rec = new MediaRecorder(stream); } catch (e) { res(null); return; }
      rec.ondataavailable = e => { if (e.data && e.data.size) parts.push(e.data); };
      rec.onstop = () => res(parts.length ? new Blob(parts, {type:rec.mimeType || 'audio/webm'}) : null);
      rec.start(); setTimeout(() => { try { rec.stop(); } catch (e) { res(null); } }, ms);
    });
  }

  function stop() { if (stream) stream.getTracks().forEach(t => t.stop()); stream = null; an = null; }

  return {start, read, calibrate, clicker, syllables, record, stop,
    get state() { return st; }, get error() { return error; }, get on() { return !!an || !!Mic.fake; },
    get floor() { return floorDb; }};
})();
