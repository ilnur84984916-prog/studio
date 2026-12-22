/* Запись тренировки для разбора в ChatGPT.
   Звук пишется только на телефоне (WAV, 16 кГц, моно) вместе с отметкой времени каждой фразы.
   Никуда не уходит, пока Ильнур сам не нажмёт «На разбор в ChatGPT» — тогда Android
   передаёт два файла (запись и задание с текстами) в выбранное приложение. */
const REC_RATE = 16000;
const REC_KEEP = 3;            // сколько последних записей хранить на телефоне
let rec = null;                // текущая запись
let recLast = null;            // обещание сохранения последней записи

/* ---------- хранилище (IndexedDB) ---------- */
function recDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open('rs2-rec', 1);
    req.onupgradeneeded = () => req.result.createObjectStore('recs', { keyPath: 'id' });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
async function recTx(mode, fn) {
  const db = await recDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('recs', mode), st = tx.objectStore('recs');
    const out = fn(st);
    tx.oncomplete = () => { db.close(); resolve(out?.result ?? out); };
    tx.onerror = () => { db.close(); reject(tx.error); };
  });
}
const recAll = () => recTx('readonly', st => st.getAll()).then(list => (list || []).sort((a, b) => a.id - b.id));
const recPut = r => recTx('readwrite', st => st.put(r));
const recDel = id => recTx('readwrite', st => st.delete(id));

/* ---------- запись ---------- */
async function recStart() {
  recStop(false);
  if (!setup.record || !session || session.kind === 'breathing' || !navigator.mediaDevices?.getUserMedia) return;
  const me = { chunks: [], samples: 0, paused: !!session.paused, marks: [], startedAt: Date.now(), pos: 0, prev: 0,
    set: session.set, kind: session.kind, ready: false };
  rec = me;
  recMark();
  try {
    // Те же настройки, что у листания по голосу: Chrome делит один микрофон на оба потока.
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: false } });
    if (rec !== me) { stream.getTracks().forEach(t => t.stop()); return; }
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const src = ctx.createMediaStreamSource(stream);
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 7000;   // против наложения при 16 кГц
    const node = ctx.createScriptProcessor(4096, 1, 1);
    const ratio = ctx.sampleRate / REC_RATE;
    node.onaudioprocess = e => {
      if (rec !== me || me.paused) return;
      const f = e.inputBuffer.getChannelData(0), n = f.length;
      const out = new Int16Array(Math.ceil((n - me.pos) / ratio) + 1);
      let k = 0, pos = me.pos;
      while (pos < n) {
        const i = Math.floor(pos), frac = pos - i;
        const a = i === 0 ? me.prev : f[i - 1], b = f[i];
        const s = Math.max(-1, Math.min(1, a + (b - a) * frac));
        out[k++] = s < 0 ? s * 0x8000 : s * 0x7fff;
        pos += ratio;
      }
      me.pos = pos - n; me.prev = f[n - 1];
      me.chunks.push(out.slice(0, k).buffer); me.samples += k;
    };
    const mute = ctx.createGain(); mute.gain.value = 0;
    src.connect(lp); lp.connect(node); node.connect(mute); mute.connect(ctx.destination);
    await ctx.resume().catch(() => {});
    Object.assign(me, { ctx, stream, node, ready: true });
  } catch (e) {
    if (rec === me) rec = null;
    toast('Запись не включилась: нет доступа к микрофону');
  }
}
function recPause(on) { if (rec) rec.paused = on; }

/* Отметка: какая фраза на экране и с какой секунды записи. */
function recMark() {
  if (!rec || !session) return;
  const p = here();
  const t = rec.samples / REC_RATE;
  if (rec.marks.length && rec.marks.at(-1).at === session.at) return;
  let text;
  if (p.breath) text = '(дыхательная пауза «трубочка», без слов)';
  else if (p.unit.kind === 'cue') text = '(подсказка: ' + p.unit.cue.label + ')';
  else text = p.unit.html.replace(/<b>(.*?)<\/b>/g, '*$1*').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
  rec.marks.push({ at: session.at, t, where: p.breath ? 'Дыхание' : p.item.phase.num + ' · ' + p.item.phase.title + ' — ' + p.item.e.title,
    cue: !p.breath && p.unit.cue?.label && p.unit.kind !== 'cue' ? p.unit.cue.label : '', rule: !p.breath && p.unit.kind === 'rule', text });
}

/* Остановить; если save — собрать WAV и сохранить на телефоне. */
function recStop(save = true) {
  const me = rec; rec = null;
  if (!me) return null;
  try { me.node && (me.node.onaudioprocess = null); me.stream?.getTracks().forEach(t => t.stop()); me.ctx?.close().catch(() => {}); } catch {}
  if (!save || me.samples < REC_RATE * 5) return null;
  const rows = session ? Object.values(session.speechRows || {}) : [];
  const record = {
    id: me.startedAt, time: me.startedAt, seconds: me.samples / REC_RATE, kind: me.kind,
    set: (SETS.find(s => s.id === me.set) || SETS[0]).name, mode: MODES[setup.mode],
    metrics: rows.length ? summarizeSpeech(rows) : null,
    marks: me.marks, blob: recWav(me.chunks, me.samples), shared: false
  };
  recLast = recPut(record)
    .then(() => recAll())
    .then(list => Promise.all(list.slice(0, Math.max(0, list.length - REC_KEEP)).map(r => recDel(r.id))))
    .then(() => { renderRecHome(); return record; })
    .catch(() => { toast('Не удалось сохранить запись на телефоне'); return null; });
  return recLast;
}

/* WAV 16 бит; громкость выравнивается, чтобы тихую запись было хорошо слышно. */
function recWav(chunks, samples) {
  let peak = 1;
  for (const c of chunks) { const a = new Int16Array(c); for (let i = 0; i < a.length; i++) { const v = Math.abs(a[i]); if (v > peak) peak = v; } }
  const gain = Math.min(8, 0.7 * 32767 / peak);
  const parts = [];
  for (const c of chunks) {
    const a = new Int16Array(c);
    if (gain > 1.05) for (let i = 0; i < a.length; i++) a[i] = Math.max(-32768, Math.min(32767, Math.round(a[i] * gain)));
    parts.push(a.buffer);
  }
  const h = new DataView(new ArrayBuffer(44)), w = (o, s) => [...s].forEach((ch, i) => h.setUint8(o + i, ch.charCodeAt(0)));
  w(0, 'RIFF'); h.setUint32(4, 36 + samples * 2, true); w(8, 'WAVE'); w(12, 'fmt ');
  h.setUint32(16, 16, true); h.setUint16(20, 1, true); h.setUint16(22, 1, true);
  h.setUint32(24, REC_RATE, true); h.setUint32(28, REC_RATE * 2, true); h.setUint16(32, 2, true); h.setUint16(34, 16, true);
  w(36, 'data'); h.setUint32(40, samples * 2, true);
  return new Blob([h.buffer, ...parts], { type: 'audio/wav' });
}

/* ---------- задание для ChatGPT ---------- */
const mmss = s => String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(Math.floor(s % 60)).padStart(2, '0');
function recBrief(r) {
  const d = new Date(r.time);
  const date = d.toLocaleDateString('ru-RU') + ', ' + d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
  const m = r.metrics, f = n => String(Math.round(n * 10) / 10).replace('.', ',');
  const lines = [
    'Ты — опытный педагог по сценической речи и тренер по публичным выступлениям. Это моя тренировка в приложении «Речевая студия»: я читал вслух тексты с экрана телефона, часто в машине. Во вложении — аудиозапись тренировки (WAV). Послушай её целиком, сопоставь с текстами по отметкам времени ниже и дай подробный разбор моей речи.',
    '',
    'Что оценить:',
    '1. Темп: где говорю слишком быстро или медленно (для тренировки норма 3–5 слогов в секунду), где разгоняюсь к концу фразы.',
    '2. Речевое дыхание: успеваю ли добирать воздух на паузах //, где не хватает дыхания, где вдох шумный или посреди слова.',
    '3. Паузы: выдерживаю ли паузы //, нет ли лишних пауз и «э-э».',
    '4. Дикция: проглоченные окончания и слоги, смазанные слова, нечёткие согласные — с точным временем и словом.',
    '5. Интонация: монотонность, выделение главных слов (в текстах они в *звёздочках*), опускаю ли тон в конце утвердительных фраз.',
    '6. Голос: опора, громкость, зажатость, уверенность.',
    '',
    'Формат ответа:',
    '— Общее впечатление — 3–4 предложения.',
    '— Три главные ошибки по важности: время (мм:сс), фраза, что не так, как исправить.',
    '— Что получилось хорошо — 2–3 пункта.',
    '— Три упражнения на завтра по 5–10 минут под мои ошибки.',
    '— Одна короткая фраза-настрой на следующую тренировку.',
    'Пиши по-русски, просто и конкретно. Если что-то в записи плохо слышно — так и скажи, не придумывай.',
    '',
    'Тренировка: ' + date + ' · набор «' + r.set + '» · длительность записи ' + mmss(r.seconds) + ' · листание: ' + r.mode + '.',
  ];
  if (m) lines.push('Оценки самого приложения (по громкости, примерно): средний темп ' + (m.tempo != null ? f(m.tempo) + ' слога/с' : '—') +
    ' · паузы выдержаны ' + (m.pausePercent != null ? m.pausePercent + ' %' : '—') + ' · без вдоха ' + m.breaths + ' раз · тихие окончания ' + m.quietEnds + ' раз.');
  lines.push('', 'Тексты по порядку (мм:сс — когда фраза появилась на экране; // — пауза с добором воздуха; *слово* — главное слово; в скобках — подсказка, её не читают):');
  let where = '';
  for (const k of r.marks) {
    if (k.where !== where) { lines.push('', '[' + k.where + ']'); where = k.where; }
    lines.push(mmss(k.t) + (k.rule ? ' (правило упражнения, читать не обязательно) ' : ' ') + (k.cue ? '(' + k.cue + ') ' : '') + k.text);
  }
  return lines.join('\n');
}

/* ---------- отправка ---------- */
async function recShare(id) {
  if (recLast) await recLast;
  const list = await recAll().catch(() => []);
  const r = id ? list.find(x => x.id === id) : list.at(-1);
  if (!r) { toast('Записи нет — включи «Запись для разбора» и потренируйся'); return; }
  const text = recBrief(r);
  let copied = false;
  try { await navigator.clipboard.writeText(text); copied = true; } catch {}
  const stamp = new Date(r.time).toLocaleDateString('sv-SE') + '_' + new Date(r.time).toTimeString().slice(0, 5).replace(':', '-');
  const files = [new File([r.blob], 'речь_' + stamp + '.wav', { type: 'audio/wav' }),
                 new File([text], 'задание_разбор_' + stamp + '.txt', { type: 'text/plain' })];
  const done = async () => { r.shared = true; await recPut(r).catch(() => {}); renderRecHome(); };
  if (navigator.canShare?.({ files })) {
    try {
      await navigator.share({ files, title: 'Разбор речи', text: 'Разбери мою речь: задание и тексты — в файле «задание», запись — в файле «речь».' });
      await done();
      toast(copied ? 'Отправлено. Задание ещё и скопировано — можно вставить в чат' : 'Отправлено');
      return;
    } catch (e) { if (e.name === 'AbortError') return; }
  }
  // Нет «Поделиться» с файлами — сохраняем оба файла в «Загрузки».
  for (const file of files) {
    const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name;
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }
  await done();
  toast('Файлы сохранены в «Загрузки»' + (copied ? ', задание скопировано' : ''));
}

/* Строка на главном: последняя запись и кнопка. */
async function renderRecHome() {
  const box = document.getElementById('recHome');
  if (!box) return;
  const list = setup.record ? await recAll().catch(() => []) : [];
  const r = list.at(-1);
  box.hidden = !r;
  if (!r) return;
  const d = new Date(r.time), mb = r.blob.size / 1048576;
  box.querySelector('span').textContent = 'Запись ' + d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' }) + ' · ' +
    Math.max(1, Math.round(r.seconds / 60)) + ' мин · ' + (mb < 10 ? mb.toFixed(1).replace('.', ',') : Math.round(mb)) + ' МБ' + (r.shared ? ' · отправлена ✓' : '');
  box.dataset.id = r.id;
}
