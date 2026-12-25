/* Запись тренировки для разбора в ChatGPT.
   Звук пишется только на телефоне (MP3 48 кбит/с, 16 кГц, моно; если кодировщика нет — WAV)
   вместе с отметкой времени каждой фразы. MP3 кодируется на лету (lame.min.js, LGPL).
   Никуда не уходит, пока Ильнур сам не нажмёт «На разбор в ChatGPT» — тогда Android
   передаёт два файла (запись и задание с текстами) в выбранное приложение. */
const REC_RATE = 16000;
// Записи не удаляются сами (Ильнур 23.12: «чтобы не удалялись, хранились в приложении») —
// только кнопкой «Удалить» на экране «Мои записи».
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
    set: session.set, kind: session.kind, ready: false, mp3: null, mp3Chunks: [] };
  try { if (window.lamejs) me.mp3 = new lamejs.Mp3Encoder(1, REC_RATE, 48); } catch { me.mp3 = null; }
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
      const pcm = out.subarray(0, k); me.samples += k;
      if (me.mp3) {
        try { const b = me.mp3.encodeBuffer(pcm); if (b.length) me.mp3Chunks.push(new Uint8Array(b)); }
        catch { me.mp3 = null; }            // кодировщик сломался — дальше пишем WAV
      }
      if (!me.mp3) me.chunks.push(pcm.slice().buffer);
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
function recMark(retry = false) {
  if (!rec || !session) return;
  const p = here();
  const t = rec.samples / REC_RATE;
  if (!retry && rec.marks.length && rec.marks.at(-1).at === session.at) return;
  let text;
  if (p.breath) text = '(дыхательная пауза «трубочка», без слов)';
  else if (p.unit.kind === 'cue') text = '(подсказка: ' + p.unit.cue.label + ')';
  // Курсив-ремарка («ровно, повествовательно:» или «(жест рукой)») — подсказка, её не читают: берём в скобки.
  else text = p.unit.html.replace(/<b>(.*?)<\/b>/g, '*$1*').replace(/<i>\s*\(([^<]*)\)\s*<\/i>/g, '($1)').replace(/<i>([^<]*:)\s*<\/i>/g, '($1)')
    .replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
  const cues = [];
  if (retry) cues.push('повтор');
  if (!p.breath && p.unit.kind === 'chain') cues.push('слоговая цепочка');
  if (!p.breath && p.unit.cue?.label && p.unit.kind !== 'cue') cues.push(p.unit.cue.label);
  rec.marks.push({ at: session.at, t, where: p.breath ? 'Дыхание' : p.item.phase.num + ' · ' + p.item.phase.title + ' — ' + p.item.e.title,
    cue: cues.join(', '), rule: !p.breath && p.unit.kind === 'rule', text });
}

/* Остановить; если save — собрать WAV и сохранить на телефоне. */
function recStop(save = true) {
  const me = rec; rec = null;
  if (!me) return null;
  try { me.node && (me.node.onaudioprocess = null); me.stream?.getTracks().forEach(t => t.stop()); me.ctx?.close().catch(() => {}); } catch {}
  if (!save || me.samples < REC_RATE * 5) return null;
  const rows = session ? Object.values(session.speechRows || {}) : [];
  let blob, ext;
  if (me.mp3 && !me.chunks.length) {
    try { const end = me.mp3.flush(); if (end.length) me.mp3Chunks.push(new Uint8Array(end)); } catch {}
    blob = new Blob(me.mp3Chunks, { type: 'audio/mpeg' }); ext = 'mp3';
  } else {
    // MP3 не удался целиком или с середины — отдаём то, что есть в WAV.
    const samples = me.chunks.reduce((n, c) => n + c.byteLength / 2, 0);
    blob = recWav(me.chunks, samples); ext = 'wav';
  }
  const record = {
    id: me.startedAt, time: me.startedAt, seconds: me.samples / REC_RATE, kind: me.kind,
    set: (SETS.find(s => s.id === me.set) || SETS[0]).name, mode: MODES[setup.mode],
    metrics: rows.length ? summarizeSpeech(rows) : null,
    marks: me.marks, blob, ext, shared: false
  };
  // Просим браузер не стирать хранилище при нехватке места (для установленного приложения обычно разрешает).
  try { navigator.storage?.persist?.(); } catch {}
  recLast = recPut(record)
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
    'Ты — опытный педагог по сценической речи и тренер по публичным выступлениям. Это моя тренировка в приложении «Речевая студия»: я читал вслух тексты с экрана телефона, часто в машине. Во вложении — аудиозапись тренировки (' + (r.ext || 'wav').toUpperCase() + '). Послушай её целиком, сопоставь с текстами по отметкам времени ниже и дай подробный разбор моей речи.',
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
    ' · паузы выдержаны ' + (m.pausePercent != null ? m.pausePercent + ' %' : '—') + ' · без вдоха ' + m.breaths + ' раз.');
  lines.push('', 'Тексты по порядку (мм:сс.д — когда фраза появилась на экране; // — пауза с добором воздуха; *слово* — главное слово; в скобках — подсказка, её не читают; «повтор» — фраза читалась второй раз):');
  let where = '';
  for (const k of r.marks) {
    if (k.where !== where) { lines.push('', '[' + k.where + ']'); where = k.where; }
    lines.push(mmss(k.t) + '.' + Math.floor(k.t * 10 % 10) + (k.rule ? ' (правило упражнения, читать не обязательно) ' : ' ') + (k.cue ? '(' + k.cue + ') ' : '') + k.text);
  }
  return lines.join('\n');
}

/* ---------- отправка ---------- */
/* Старые записи (до 2.6.1) лежат в WAV — переводим в MP3 один раз и сохраняем на место. */
async function recToMp3(r) {
  if ((r.ext || 'wav') === 'mp3' || !window.lamejs) return r;
  const buf = await r.blob.arrayBuffer(), view = new DataView(buf);
  let off = 12, dataStart = 44, dataLen = buf.byteLength - 44, rate = REC_RATE;
  while (off + 8 <= buf.byteLength) {           // ищем блоки «fmt » и «data»
    const id = String.fromCharCode(...new Uint8Array(buf, off, 4)), size = view.getUint32(off + 4, true);
    if (id === 'fmt ') rate = view.getUint32(off + 12, true);
    if (id === 'data') { dataStart = off + 8; dataLen = Math.min(size, buf.byteLength - dataStart); break; }
    off += 8 + size + (size & 1);
  }
  const pcm = new Int16Array(buf, dataStart, Math.floor(dataLen / 2));
  const enc = new lamejs.Mp3Encoder(1, rate, 48), out = [], step = 1152 * 40;
  for (let i = 0; i < pcm.length; i += step) {
    const b = enc.encodeBuffer(pcm.subarray(i, i + step)); if (b.length) out.push(new Uint8Array(b));
    if ((i / step) % 20 === 19) { toast('Готовлю MP3… ' + Math.round(100 * i / pcm.length) + ' %'); await new Promise(res => setTimeout(res, 0)); }
  }
  const end = enc.flush(); if (end.length) out.push(new Uint8Array(end));
  r.blob = new Blob(out, { type: 'audio/mpeg' }); r.ext = 'mp3';
  await recPut(r).catch(() => {});
  return r;
}
async function recFiles(id) {
  if (recLast) await recLast;
  const list = await recAll().catch(() => []);
  let r = id ? list.find(x => x.id === id) : list.at(-1);
  if (!r) return null;
  r = await recToMp3(r);
  const text = recBrief(r), ext = r.ext || 'wav';
  // Имена латиницей: часть приложений спотыкается о кириллицу в имени вложения.
  const stamp = new Date(r.time).toLocaleDateString('sv-SE') + '_' + new Date(r.time).toTimeString().slice(0, 5).replace(':', '-');
  return { r, text, files: [new File([r.blob], 'speech_' + stamp + '.' + ext, { type: ext === 'mp3' ? 'audio/mpeg' : 'audio/wav' }),
                            new File([text], 'razbor_' + stamp + '.txt', { type: 'text/plain' })] };
}
function recDownload(files) {
  for (const file of files) {
    const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name;
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }
}
async function recSave(id) {
  const pack = await recFiles(id);
  if (!pack) { toast('Записи нет'); return; }
  try { await navigator.clipboard.writeText(pack.text); } catch {}
  recDownload(pack.files);
  toast('Запись и задание — в «Загрузках». В ChatGPT: «+» → Файлы');
}
async function recShare(id) {
  const pack = await recFiles(id);
  if (!pack) { toast('Записи нет — включи «Запись для разбора» и потренируйся'); return; }
  const { r, text, files } = pack;
  let copied = false;
  try { await navigator.clipboard.writeText(text); copied = true; } catch {}
  const done = async () => { r.shared = true; await recPut(r).catch(() => {}); renderRecHome(); };
  if (navigator.canShare?.({ files })) {
    try {
      await navigator.share({ files, title: 'Разбор речи', text: 'Разбор речи: запись — speech, тексты и задание — razbor.' });
      await done();
      toast(copied ? 'Отправлено. Задание ещё и скопировано — можно вставить в чат' : 'Отправлено');
      return;
    } catch (e) {
      if (e.name === 'AbortError') return;
      // Пока готовился MP3 из старой записи, телефон «забыл» нажатие — второй раз отправится сразу.
      if (e.name === 'NotAllowedError') { toast('MP3 готов — нажми «На разбор» ещё раз'); return; }
    }
  }
  // Нет «Поделиться» с файлами — сохраняем оба файла в «Загрузки».
  recDownload(files);
  await done();
  toast('Файлы сохранены в «Загрузки»' + (copied ? ', задание скопировано' : ''));
}

/* Строка на главном: последняя запись и кнопка. */
const recSize = r => {
  const mb = r.blob.size / 1048576;
  if (mb < 1) return Math.max(1, Math.round(r.blob.size / 1024)) + ' КБ';
  return (mb < 10 ? mb.toFixed(1).replace('.', ',') : Math.round(mb)) + ' МБ';
};
const recMin = r => Math.max(1, Math.round(r.seconds / 60)) + ' мин';
async function renderRecHome() {
  const box = document.getElementById('recHome');
  if (!box) return;
  const list = await recAll().catch(() => []);
  const r = list.at(-1), all = document.getElementById('recAll');
  box.hidden = all.hidden = !r;
  if (!r) return;
  const d = new Date(r.time);
  box.querySelector('span').textContent = 'Запись ' + d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' }) + ' · ' +
    recMin(r) + ' · ' + recSize(r) + (r.shared ? ' · отправлена ✓' : '');
  box.dataset.id = r.id;
  all.textContent = 'Все записи · ' + list.length;
}

/* Экран «Мои записи»: все записи, новые сверху. */
async function renderRecords() {
  const list = (await recAll().catch(() => [])).reverse(), box = document.getElementById('recList');
  if (!list.length) { box.innerHTML = '<p class="recempty">Записей пока нет. Включи «Запись для разбора» в настройках и потренируйся.</p>'; return; }
  let total = 0;
  box.replaceChildren(...list.map(r => {
    total += r.blob.size;
    const d = new Date(r.time), item = document.createElement('article');
    item.className = 'recitem'; item.dataset.id = r.id;
    const when = d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' }) + ', ' + d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
    item.innerHTML = '<div class="recinfo"><strong></strong><span></span></div>' +
      '<div class="recbtns"><button class="recsend" data-act="share">На разбор</button>' +
      '<button class="recsave" data-act="save">Сохранить</button><button class="recsave" data-act="del">Удалить</button></div>';
    item.querySelector('strong').textContent = when;
    item.querySelector('span').textContent = '«' + r.set + '» · ' + recMin(r) + ' · ' + recSize(r) + ' · ' + (r.ext || 'wav').toUpperCase() +
      ' · фраз ' + r.marks.length + (r.shared ? ' · отправлена ✓' : '');
    return item;
  }));
  document.getElementById('recTotal').textContent = list.length + ' ' + (list.length % 10 === 1 && list.length % 100 !== 11 ? 'запись' :
    [2, 3, 4].includes(list.length % 10) && ![12, 13, 14].includes(list.length % 100) ? 'записи' : 'записей') +
    ' · ' + (total / 1048576).toFixed(1).replace('.', ',') + ' МБ на телефоне';
}
async function recAct(e) {
  const btn = e.target.closest('button[data-act]'); if (!btn) return;
  const id = Number(btn.closest('.recitem').dataset.id);
  if (btn.dataset.act === 'share') await recShare(id);
  else if (btn.dataset.act === 'save') await recSave(id);
  else if (btn.dataset.act === 'del') {
    if (!confirm('Удалить эту запись с телефона? Вернуть её будет нельзя.')) return;
    await recDel(id).catch(() => {}); toast('Запись удалена');
  }
  renderRecords(); renderRecHome();
}
