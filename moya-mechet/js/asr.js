'use strict';
// ОПЫТ «Строгий тренер»: распознавание слов прямо на устройстве, голос никуда не уходит.
// Модель — whisper-tiny-ar-quran (tarteel-ai, Apache 2.0; ONNX — Sharjeelbaig/whisper-tiny-ar-quran-onnx),
// библиотека — transformers.js (Apache 2.0) + onnxruntime-web (MIT). ~73 МБ, грузятся только когда опыт включён.
// Точность на голосе пятилетнего неизвестна — поэтому это опыт, по умолчанию выключен.
const ASR = (() => {
  let pipe = null, loading = null, lastError = null;
  const enabled = () => { try { return !!Progress.read().settings?.asr; } catch { return false; } };
  const here = p => new URL(p, location.href).href;
  async function load(onProgress) {
    if (pipe) return pipe;
    if (loading) return loading;
    loading = (async () => {
      const T = await import(here('vendor/transformers.min.js'));
      T.env.allowRemoteModels = false; T.env.allowLocalModels = true;
      // Путь без «http:» — иначе библиотека не проверяет локальные файлы (считает путь удалённым).
      T.env.localModelPath = new URL('models/', location.href).pathname; T.env.useBrowserCache = false;
      T.env.backends.onnx.wasm.wasmPaths = here('vendor/ort/');
      T.env.backends.onnx.wasm.numThreads = 1; T.env.backends.onnx.wasm.proxy = false;
      // Без pipeline(): в transformers.js 4 он не подгружает процессор для локальной модели — собираем сами.
      const id = 'whisper-tiny-ar-quran', opts = {progress_callback:onProgress};
      const [processor, tokenizer, model] = await Promise.all([
        T.AutoProcessor.from_pretrained(id, opts), T.AutoTokenizer.from_pretrained(id, opts),
        T.WhisperForConditionalGeneration.from_pretrained(id,
          {...opts, dtype:{encoder_model:'q8', decoder_model_merged:'q8'}, device:'wasm'})]);
      pipe = async audio => {
        const inputs = await processor(audio);
        const ids = await model.generate({...inputs, max_new_tokens:96});
        return {text:tokenizer.batch_decode(ids, {skip_special_tokens:true})[0]};
      };
      return pipe;
    })();
    try { return await loading; } catch (e) { lastError = e; throw e; } finally { loading = null; }
  }
  async function pcm16k(blob) {
    const ctx = new OfflineAudioContext(1, 1, 16000);
    const buf = await ctx.decodeAudioData(await blob.arrayBuffer());
    return buf.getChannelData(0);
  }
  async function transcribe(blob) {
    const p = await load();
    const audio = await pcm16k(blob), t0 = performance.now();
    const out = await p(audio);
    return {text:(out?.text || '').trim(), ms:Math.round(performance.now() - t0), seconds:+(audio.length / 16000).toFixed(2)};
  }
  // Сравнение без огласовок: одинаковые формы алифа, та-марбута, алиф-максура; порядок слов учитывается.
  function norm(s) {
    return s.replace(/[ؐ-ًؚ-ٰٟۖ-ۭـ]/g, '')
      .replace(/[ٱأإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
      .replace(/ؤ/g, 'و').replace(/ئ/g, 'ي').replace(/[^ء-ي\s]/g, '')
      .replace(/\s+/g, ' ').trim();
  }
  function similarity(a, b) {
    if (!a.length || !b.length) return 0;
    const dp = Array.from({length:a.length + 1}, () => new Array(b.length + 1).fill(0));
    for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++)
      dp[i][j] = a[i-1] === b[j-1] ? dp[i-1][j-1] + 1 : Math.max(dp[i-1][j], dp[i][j-1]);
    return 2 * dp[a.length][b.length] / (a.length + b.length);
  }
  function compare(expected, heard) {
    const E = norm(expected).split(' ').filter(Boolean), H = norm(heard).split(' ').filter(Boolean);
    const matched = []; let j = 0;
    for (const e of E) {
      let best = -1, bs = 0;
      for (let k = j; k < Math.min(H.length, j + 3); k++) { const s = similarity(e, H[k]); if (s > bs) { bs = s; best = k; } }
      if (bs >= .6) { matched.push(true); j = best + 1; } else matched.push(false);
    }
    return {score:Math.round(100 * matched.filter(Boolean).length / Math.max(1, E.length)), matched};
  }
  // По словам текста (как они на экране): знаки остановки и пустые после нормализации — не считаются (null).
  function compareWords(words, heard) {
    const idx = [], E = [];
    words.forEach((w, i) => { const n = norm(w); if (n) { idx.push(i); E.push(n); } });
    const c = compare(E.join(' '), heard), marks = words.map(() => null);
    idx.forEach((i, k) => { marks[i] = c.matched[k]; });
    return {score:c.score, marks};
  }
  return {enabled, load, transcribe, compare, compareWords, norm, get ready() { return !!pipe; }, get error() { return lastError; }};
})();
