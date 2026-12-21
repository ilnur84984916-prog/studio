'use strict';
// Камера-зеркало и позы губ. MediaPipe Face Landmarker в браузере: картинка с камеры не покидает компьютер.
// Видит губы и челюсть (jawOpen, mouthSmile, mouthPucker); язык не видит.
const Face = (() => {
  const VER = '1.4.0';
  const LIB = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@' + VER;
  const MODEL = 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';
  let tracker = null, stream = null, video = null, lastT = -1, seen = -1e9, error = '';
  const sm = {jaw:0, smile:0, pucker:0};
  const why = {
    NotAllowedError:'Камера запрещена. Если в браузере нажали «Разрешить», значит запрет стоит в Windows: Параметры → Конфиденциальность → Камера, разрешите для браузера и перезапустите его.',
    SecurityError:'Браузер не даёт камеру этой странице. Откройте сайт по адресу https://.',
    NotFoundError:'Камера не найдена. Проверьте, что она подключена.',
    NotReadableError:'Камера занята другой программой (Zoom, Telegram, другая вкладка). Закройте её и начните снова.',
    AbortError:'Камера не запустилась. Закройте другие программы с камерой и начните снова.'
  };

  async function create() {
    const v = await import(LIB + '/vision_bundle.mjs');
    const fs = await v.FilesetResolver.forVisionTasks(LIB + '/wasm');
    const opt = d => ({baseOptions:{modelAssetPath:MODEL, delegate:d}, runningMode:'VIDEO', numFaces:1, outputFaceBlendshapes:true});
    try { return await v.FaceLandmarker.createFromOptions(fs, opt('GPU')); }
    catch (e) { return await v.FaceLandmarker.createFromOptions(fs, opt('CPU')); }
  }

  // Включить камеру в <video>. Возвращает true или false (причина — Face.error).
  async function start(videoEl) {
    video = videoEl; error = '';
    if (Face.fake) return true;
    let framed = false; try { framed = window.top !== window.self; } catch (e) { framed = true; }
    if (framed) { error = 'Страница открыта в окне предпросмотра, там камера запрещена. Откройте сайт в самом Chrome.'; return false; }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { error = 'Браузер не даёт камеру (' + location.protocol + '). Нужен адрес https://.'; return false; }
    if (!stream) {
      try { stream = await navigator.mediaDevices.getUserMedia({video:{facingMode:'user', width:{ideal:640}, height:{ideal:480}}, audio:false}); }
      catch (e) { error = (why[e.name] || 'Камера не включилась.') + ' (код: ' + e.name + ')'; return false; }
    }
    video.srcObject = stream;
    try { await video.play(); } catch (e) {}
    if (!tracker) {
      try { tracker = await create(); }
      catch (e) { error = 'Не загрузилось распознавание лица — нужен интернет. Зеркало работает, упражнения засчитываются по времени.'; return false; }
    }
    return true;
  }

  function update(now) {
    if (Face.fake) { if (!Face.fake.none) { Object.assign(sm, Face.fake); seen = now; } return; }
    if (!tracker || !video || video.readyState < 2 || video.currentTime === lastT) return;
    lastT = video.currentTime;
    let b = null;
    try { const r = tracker.detectForVideo(video, now); b = r.faceBlendshapes && r.faceBlendshapes[0]; } catch (e) {}
    if (!b) return;
    const m = {}; for (const c of b.categories) m[c.categoryName] = c.score;
    const v = {jaw:m.jawOpen || 0, smile:((m.mouthSmileLeft || 0) + (m.mouthSmileRight || 0)) / 2, pucker:m.mouthPucker || 0};
    for (const k in v) sm[k] += (v[k] - sm[k]) * 0.4;
    seen = now;
  }

  // Поза держится? thr — чувствительность из уголка родителя (меньше — засчитывает легче).
  function test(pose, thr) {
    if (pose === 'open') return sm.jaw > thr + 0.05;
    if (pose === 'smile') return sm.smile > thr && sm.pucker < 0.35;
    if (pose === 'tube') return sm.pucker > thr && sm.jaw < 0.45;
    return false;
  }

  function stop() {
    if (stream) stream.getTracks().forEach(t => t.stop());
    stream = null; if (video) video.srcObject = null;
  }

  return {start, update, test, stop,
    present: now => now - seen < 700,
    get shapes() { return sm; }, get error() { return error; },
    get tracking() { return !!tracker || !!Face.fake; }, get streaming() { return !!stream || !!Face.fake; }};
})();
