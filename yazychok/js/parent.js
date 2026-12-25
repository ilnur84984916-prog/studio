'use strict';
// Уголок родителя: вход — удерживать замок 2 секунды. Настройки, проверка камеры и микрофона, журнал занятий.
const Parent = (() => {
  let holdTimer = null, testing = false, testToken = 0;
  const S = () => Store.d.settings;

  function initLock(btn) {
    const startHold = e => {
      e.preventDefault(); btn.classList.add('holding');
      holdTimer = setTimeout(() => { btn.classList.remove('holding'); open(); }, 2000);
    };
    const cancel = () => {
      if (holdTimer) { clearTimeout(holdTimer); holdTimer = null; }
      if (btn.classList.contains('holding')) { btn.classList.remove('holding'); $('lock-tip').classList.add('show'); setTimeout(() => $('lock-tip').classList.remove('show'), 2500); }
    };
    btn.addEventListener('pointerdown', startHold);
    btn.addEventListener('pointerup', cancel); btn.addEventListener('pointerleave', cancel);
    btn.addEventListener('contextmenu', e => e.preventDefault());
  }

  function open() {
    Lesson.stop();
    build(); $('parent').hidden = false;
  }
  function close() { stopTest(); stopRec(); $('parent').hidden = true; App.show('yard'); Yard.render(); }

  function h(tag, attrs = {}, ...kids) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) { if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (v !== false && v != null) e.setAttribute(k, v === true ? '' : v); }
    for (const k of kids.flat()) if (k != null) e.append(k.nodeType ? k : String(k));
    return e;
  }

  function build() {
    const p = $('parent-body'); p.innerHTML = '';
    const s = S(), off = new Set(s.off || []);
    // Занятие
    p.append(h('h3', {}, 'Занятие'),
      h('div', {class:'row'}, 'Длительность: ',
        ...[5, 10, 15].map(m => h('label', {class:'pill'}, h('input', {type:'radio', name:'min', value:m, checked:s.minutes === m,
          onchange:() => { s.minutes = m; Store.save(); planLine(); }}), ' ', m + ' мин'))),
      TALES.size ? h('div', {class:'row'}, h('label', {}, h('input', {type:'checkbox', id:'tales-on', checked:s.tales !== false,
        onchange:ev => { s.tales = ev.target.checked; Store.save(); }}), ' Ролики сказки перед упражнениями'),
        h('span', {class:'mute'}, ' нажатие на ролик — пропустить')) : '',
      h('div', {class:'row'}, h('label', {}, h('input', {type:'checkbox', id:'show-on', checked:s.show !== false,
        onchange:ev => { s.show = ev.target.checked; Store.save(); }}), ' «Смотри, как надо»: движение на весь экран перед упражнением')),
      h('p', {class:'mute', id:'plan-line'}));
    // Упражнения
    const groups = [...new Set(EXERCISES.map(e => e.group))];
    p.append(h('h3', {}, 'Упражнения'), h('p', {class:'mute'}, 'Снимите галочку — упражнение уйдёт из занятий. «Каждый день» — делаются всегда, остальные меняются по кругу. Состав утверждает логопед.'));
    for (const g of groups) {
      p.append(h('div', {class:'grp'}, h('b', {}, g[0].toUpperCase() + g.slice(1)),
        ...EXERCISES.filter(e => e.group === g).map(e => h('div', {class:'ex'},
          h('label', {}, h('input', {type:'checkbox', checked:!off.has(e.id), onchange:ev => {
            const o = new Set(S().off || []); ev.target.checked ? o.delete(e.id) : o.add(e.id); S().off = [...o]; Store.save(); planLine(); }}),
            ' ' + e.emo + ' ' + e.name + (e.daily ? ' · каждый день' : '') + ' · ' + how(e)),
          g === 'губы' || g === 'язык' ? videoCtl(e) : null))));
    }
    p.append(h('p', {class:'mute'}, '📹 Как показать движение. Сейчас его показывает 3D-ротик — это схема, до занятий покажите её логопеду. Лучше — живое лицо: снимите на телефон, как логопед (или вы) ' +
      'делает упражнение, 5–10 секунд, рот крупно, и загрузите сюда. Видео само встанет на место ротика. Оно хранится только в этом браузере и в интернет не уходит.'));
    // Голос папы
    const groupsRec = recordables();
    const total = groupsRec.reduce((n, [, a]) => n + a.length, 0);
    p.append(h('h3', {}, 'Голос папы'),
      h('p', {class:'mute', id:'rec-count'}, recCount(total)),
      h('p', {class:'mute'}, 'Запишите фразы Язычка своим голосом — ребёнку ближе голос папы, чем синтез. Что не записано, говорит синтез браузера. ' +
        'Записи хранятся только в этом браузере.'),
      ...groupsRec.map(([name, list]) => h('details', {class:'rec-grp'}, h('summary', {}, name + ' (' + list.length + ')'),
        ...list.map(text => recRow(text, total)))));
    // Камера, микрофон, голос
    p.append(h('h3', {}, 'Камера, микрофон, голос'),
      h('div', {class:'row'}, h('label', {}, 'Чувствительность камеры ',
        h('input', {type:'range', min:0.25, max:0.7, step:0.05, value:s.thr, oninput:ev => { s.thr = +ev.target.value; $('thr-v').textContent = s.thr.toFixed(2); Store.save(); }})),
        h('span', {id:'thr-v'}, (+s.thr).toFixed(2)), h('span', {class:'mute'}, ' меньше — засчитывает легче')),
      h('div', {class:'row'}, h('label', {}, 'Щелчки «Лошадки»: порог ',
        h('input', {type:'range', min:8, max:30, step:1, value:s.clickSens, oninput:ev => { s.clickSens = +ev.target.value; $('cs-v').textContent = s.clickSens + ' дБ'; Store.save(); }})),
        h('span', {id:'cs-v'}, s.clickSens + ' дБ'), h('span', {class:'mute'}, ' меньше — слышит тише щелчки (и лишние звуки)')),
      h('div', {class:'row'}, h('button', {class:'btn', id:'test-btn', onclick:toggleTest}, 'Проверить камеру и микрофон')),
      h('div', {id:'test', hidden:true},
        h('video', {id:'test-cam', playsinline:true, muted:true, autoplay:true}),
        h('div', {class:'meters'},
          meter('Рот открыт', 'jaw'), meter('Улыбка', 'smile'), meter('Трубочка', 'pucker'),
          meter('Микрофон', 'mic'), h('p', {class:'mute', id:'test-state'}))),
      h('div', {class:'row'}, h('label', {}, h('input', {type:'checkbox', checked:s.voice, onchange:ev => { s.voice = ev.target.checked; Store.save(); }}), ' Голос Язычка')),
      h('div', {class:'row'}, 'Голос: ', voiceSelect(), h('button', {class:'btn', onclick:() => { Voice.choose(); Voice.say('Привет! Я Весёлый Язычок.'); }}, 'Послушать')));
    // Журнал
    p.append(h('h3', {}, 'Журнал занятий'),
      h('p', {class:'mute'}, 'Раскройте занятие и отметьте сами: ✓ — получилось, ↻ — ещё потренируемся. Сайт правильность не оценивает. Журнал можно скопировать и отправить логопеду.'),
      journal(),
      h('div', {class:'row'}, h('button', {class:'btn', onclick:copyJournal}, 'Скопировать журнал текстом'), h('span', {class:'mute', id:'copied'})));
    // Двор
    p.append(h('h3', {}, 'Двор'),
      h('p', {}, 'Дней с занятиями: ' + Object.keys(Store.d.days).length + '. Во дворе: ' + Store.d.unlocked.length + ' из ' + UNLOCK_ORDER.length + '.'),
      h('div', {class:'row'}, h('button', {class:'btn warn', onclick:() => { if (confirm('Начать двор заново? Журнал тоже очистится.')) { Store.reset(); build(); } }}, 'Начать двор заново')),
      h('p', {class:'mute'}, 'Всё хранится только в этом браузере на этом компьютере. Картинка с камеры и голос никуда не отправляются. Сайт не ставит диагноз и не заменяет логопеда.'),
      h('p', {class:'mute'}, 'Записи слов живым голосом — Wikimedia Commons, открытые лицензии; авторы перечислены в ',
        h('a', {href:'audio/ИСТОЧНИКИ.md', target:'_blank', rel:'noopener'}, 'списке источников'), '.'));
    planLine();
  }
  // ---- Видео-образец упражнения ----
  function videoCtl(e) {
    const key = 'video:' + e.id;
    const box = h('span', {class:'vid'});
    const draw = () => {
      box.innerHTML = '';
      if (Media.has(key)) {
        box.append(' 📹 живое видео есть ',
          h('button', {class:'btn sm', onclick:async () => { const u = await Media.url(key); if (u) preview(u); }}, 'Посмотреть'),
          h('button', {class:'btn sm', onclick:async () => { await Media.del(key); draw(); }}, 'Убрать'));
      } else {
        const inp = h('input', {type:'file', accept:'video/*', hidden:true, onchange:async ev => {
          const f = ev.target.files[0]; if (!f) return;
          if (f.size > 60 * 1024 * 1024) { alert('Видео больше 60 МБ. Снимите покороче, 10–15 секунд.'); return; }
          if (!await opens(f)) { alert('Браузер не может показать это видео, поэтому оно не сохранено.\n\nНа iPhone: Настройки → Камера → Форматы → «Наиболее совместимый», снимите ещё раз.'); return; }
          try { await Media.put(key, f); } catch (err) { alert('Не получилось сохранить видео: ' + err); return; }
          draw(); const u = await Media.url(key); if (u) preview(u);
        }});
        if (MOUTHS.has(e.id)) box.append(' ', h('button', {class:'btn sm', onclick:() => preview('mouth/' + e.id + '.mp4')}, '👄 3D-ротик'));
        box.append(inp, h('button', {class:'btn sm', onclick:() => inp.click()}, '📹 Загрузить живое видео'));
      }
    };
    draw();
    return box;
  }
  // Откроет ли браузер видео: ошибка или нет картинки (один звук) — нет.
  function opens(file) {
    return new Promise(res => {
      const v = document.createElement('video'), u = URL.createObjectURL(file);
      const fin = ok => { clearTimeout(timer); v.onloadeddata = v.onerror = null; v.removeAttribute('src'); URL.revokeObjectURL(u); res(ok); };
      const timer = setTimeout(() => fin(v.videoWidth > 0), 8000);
      v.onloadeddata = () => fin(v.videoWidth > 0); v.onerror = () => fin(false);
      v.muted = true; v.preload = 'auto'; v.src = u;
    });
  }
  function preview(url) {
    const v = h('video', {src:url, controls:true, autoplay:true, loop:true, playsinline:true});
    v.muted = true;
    const wrap = h('div', {class:'preview', onclick:ev => { if (ev.target === wrap) wrap.remove(); }}, v,
      h('button', {class:'btn', onclick:() => wrap.remove()}, 'Закрыть'));
    v.onerror = () => { wrap.append(h('p', {}, 'Браузер не смог показать это видео. Видео с iPhone лучше снять в режиме «Наиболее совместимый».')); };
    $('parent').appendChild(wrap);
  }

  // ---- Запись фраз голосом папы ----
  let rec = null;  // {recorder, stream, key, btn, timer}
  const recCount = total => 'Записано фраз: ' + Media.keys('say:').length + ' из ' + total + '.';
  function recRow(text, total) {
    const key = 'say:' + text;
    const row = h('div', {class:'rec-row'});
    const draw = () => {
      row.innerHTML = '';
      const has = Media.has(key);
      const b = h('button', {class:'btn sm', onclick:() => toggleRec(key, b, () => { draw(); const c = $('rec-count'); if (c) c.textContent = recCount(total); })}, has ? '● Перезаписать' : '● Записать');
      row.append(h('span', {class:'rec-text' + (has ? ' has' : '')}, text), b);
      if (has) row.append(
        h('button', {class:'btn sm', onclick:async () => { const u = await Media.url(key); if (u) new Audio(u).play().catch(() => {}); }}, '▶'),
        h('button', {class:'btn sm', onclick:async () => { await Media.del(key); draw(); const c = $('rec-count'); if (c) c.textContent = recCount(total); }}, '✕'));
    };
    draw();
    return row;
  }
  async function toggleRec(key, btn, done) {
    if (rec) { const same = rec.key === key; stopRec(); if (same) return; }
    let stream;
    try { stream = await navigator.mediaDevices.getUserMedia({audio:true, video:false}); }
    catch (e) { alert('Микрофон не включился (' + e.name + '). Разрешите его браузеру.'); return; }
    const parts = [];
    let recorder;
    try { recorder = new MediaRecorder(stream); } catch (e) { stream.getTracks().forEach(t => t.stop()); alert('Этот браузер не умеет записывать звук.'); return; }
    recorder.ondataavailable = e => { if (e.data && e.data.size) parts.push(e.data); };
    recorder.onstop = async () => {
      stream.getTracks().forEach(t => t.stop());
      if (parts.length) { try { await Media.put(key, new Blob(parts, {type:recorder.mimeType || 'audio/webm'})); } catch (e) { alert('Не получилось сохранить запись: ' + e); } }
      done();
    };
    rec = {recorder, key, btn, timer:setTimeout(stopRec, 15000)};
    btn.textContent = '■ Стоп'; btn.classList.add('recording');
    recorder.start();
  }
  function stopRec() {
    if (!rec) return;
    clearTimeout(rec.timer);
    const r = rec; rec = null;
    try { r.recorder.stop(); } catch (e) {}
  }

  function how(e) {
    return e.kind === 'hold' ? 'камера, ' + e.reps + '×' + e.holdMs / 1000 + ' с' : e.kind === 'alt' ? 'камера, ' + e.count + ' раз' :
      e.kind === 'timed' ? 'по времени, ' + e.reps + '×' + e.holdMs / 1000 + ' с' : e.kind === 'count' ? 'под счёт, ' + e.count + ' раз' :
      e.kind === 'clicks' ? 'микрофон, ' + e.count + ' щелчков' : e.kind === 'blow' || e.kind === 'sail' ? 'микрофон, выдох' :
      e.kind === 'vowel' ? 'микрофон, ' + String(e.voiceMs / 1000).replace('.', ',') + ' с звука' : e.kind === 'steps' ? e.reps + ' слова по слогам' : e.reps + ' слова';
  }
  function planLine() { const l = $('plan-line'); if (l) l.textContent = 'Сегодня: ' + Lesson.plan().map(e => e.name).join(' → '); }
  function meter(name, key) { return h('div', {class:'meter-row'}, h('span', {}, name), h('div', {class:'meter'}, h('i', {id:'m-' + key})), h('span', {id:'v-' + key}, '0')); }
  function voiceSelect() {
    const sel = h('select', {onchange:ev => { S().voiceName = ev.target.value; Store.save(); Voice.choose(); }});
    const vs = Voice.voices();
    if (!vs.length) sel.append(h('option', {}, 'русского голоса нет'));
    for (const v of vs) sel.append(h('option', {value:v.name, selected:v.name === Voice.current}, v.name));
    return sel;
  }

  async function toggleTest() {
    if (testing) { stopTest(); return; }
    testing = true; const t = ++testToken;
    $('test').hidden = false; $('test-btn').textContent = 'Выключить проверку';
    const msgs = [];
    if (!(await Face.start($('test-cam')))) msgs.push(Face.error);
    if (!(await Mic.start())) msgs.push(Mic.error);
    $('test-state').textContent = msgs.join(' ') || 'Сделайте позы перед камерой и посмотрите на шкалы. Щёлкните языком — шкала микрофона прыгнет.';
    let last = performance.now();
    while (testing && t === testToken) {
      const now = await frame(); last = now;
      Face.update(now);
      const sh = Face.shapes;
      for (const k of ['jaw', 'smile', 'pucker']) { $('m-' + k).style.width = Math.round(sh[k] * 100) + '%'; $('v-' + k).textContent = sh[k].toFixed(2); }
      if (Mic.on) { const m = Mic.read(); const v = clamp((m.peak + 60) / 60, 0, 1); $('m-mic').style.width = Math.round(v * 100) + '%'; $('v-mic').textContent = Math.round(m.peak) + ' дБ'; }
    }
  }
  function stopTest() {
    if (!testing) return;
    testing = false; testToken++; Face.stop(); Mic.stop();
    const b = $('test-btn'); if (b) b.textContent = 'Проверить камеру и микрофон';
    const t = $('test'); if (t) t.hidden = true;
  }

  function stepText(r) {
    const e = EX[r.id]; if (!e) return r.id;
    let s = e.name + ': ';
    if (r.words) s += r.words.map(w => w.word + ' (' + w.syllables + ' слога' + (w.peaks != null ? ', микрофон услышал ' + w.peaks : '') + ')').join(', ');
    else if (e.kind === 'clicks') s += r.reps + ' щелчков';
    else if (e.kind === 'blow' || e.kind === 'vowel') s += r.reps + ' из ' + e.reps + (r.bestMs ? ', самый долгий ' + (r.bestMs / 1000).toFixed(1) + ' с' : '');
    else if (e.kind === 'echo') s += r.reps + ' слова, записей ' + r.recorded;
    else s += r.reps + ' из ' + (e.reps || e.count);
    if (r.auto === false && (e.kind === 'hold' || e.kind === 'alt')) s += ', без камеры';
    if (r.tried) s += ' — «старался», перешли дальше';
    if (r.mark) s += r.mark === 'ok' ? ' · папа: получилось' : ' · папа: ещё потренируемся';
    return s;
  }
  // Оценку ставит родитель (не машина): «получилось» или «ещё потренируемся» — для себя и для логопеда.
  function stepRow(r) {
    const li = h('li', {});
    const draw = () => {
      li.innerHTML = '';
      const set = v => { r.mark = r.mark === v ? undefined : v; Store.save(); draw(); };
      li.append(stepText(r) + ' ',
        h('button', {class:'btn sm' + (r.mark === 'ok' ? ' on' : ''), title:'Получилось', onclick:() => set('ok')}, '✓'),
        h('button', {class:'btn sm' + (r.mark === 'more' ? ' on' : ''), title:'Ещё потренируемся', onclick:() => set('more')}, '↻'));
    };
    draw();
    return li;
  }
  function sessionText(x) {
    const d = new Date(x.start), mins = x.end ? Math.max(1, Math.round((new Date(x.end) - d) / 60000)) : null;
    return d.toLocaleDateString('ru-RU') + ' ' + d.toLocaleTimeString('ru-RU', {hour:'2-digit', minute:'2-digit'}) +
      (mins ? ', ' + mins + ' мин' : '') + (x.free ? ', своё упражнение' : '') + (x.stopped ? ', прервано' : '');
  }
  function journal() {
    const list = Store.d.sessions.slice(-20).reverse();
    if (!list.length) return h('p', {class:'mute'}, 'Пока пусто.');
    // Последнее занятие сразу раскрыто: папа видит упражнения и кнопки ✓ / ↻ без лишнего нажатия.
    return h('div', {class:'journal'}, ...list.map((x, i) => h('details', {open:i === 0},
      h('summary', {}, sessionText(x)),
      h('ul', {}, ...x.steps.map(stepRow)),
      x.cam ? h('p', {class:'mute'}, 'Камера: ' + x.cam) : null, x.mic ? h('p', {class:'mute'}, 'Микрофон: ' + x.mic) : null)));
  }
  async function copyJournal() {
    const txt = Store.d.sessions.slice(-30).map(x => sessionText(x) + '\n' + x.steps.map(r => '  • ' + stepText(r)).join('\n')).join('\n\n');
    try { await navigator.clipboard.writeText(txt || 'Журнал пуст'); $('copied').textContent = ' Скопировано.'; }
    catch (e) { $('copied').textContent = ' Не вышло скопировать.'; }
  }

  return {initLock, open, close};
})();
