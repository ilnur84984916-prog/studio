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
  function close() { stopTest(); $('parent').hidden = true; App.show('yard'); Yard.render(); }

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
      h('p', {class:'mute', id:'plan-line'}));
    // Упражнения
    const groups = [...new Set(EXERCISES.map(e => e.group))];
    p.append(h('h3', {}, 'Упражнения'), h('p', {class:'mute'}, 'Снимите галочку — упражнение уйдёт из занятий. «Каждый день» — делаются всегда, остальные меняются по кругу. Состав утверждает логопед.'));
    for (const g of groups) {
      p.append(h('div', {class:'grp'}, h('b', {}, g[0].toUpperCase() + g.slice(1)),
        ...EXERCISES.filter(e => e.group === g).map(e => h('label', {class:'ex'},
          h('input', {type:'checkbox', checked:!off.has(e.id), onchange:ev => {
            const o = new Set(S().off || []); ev.target.checked ? o.delete(e.id) : o.add(e.id); S().off = [...o]; Store.save(); planLine(); }}),
          ' ' + e.emo + ' ' + e.name + (e.daily ? ' · каждый день' : '') + ' · ' + how(e)))));
    }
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
    p.append(h('h3', {}, 'Журнал занятий'), journal(),
      h('div', {class:'row'}, h('button', {class:'btn', onclick:copyJournal}, 'Скопировать журнал текстом'), h('span', {class:'mute', id:'copied'})));
    // Двор
    p.append(h('h3', {}, 'Двор'),
      h('p', {}, 'Дней с занятиями: ' + Object.keys(Store.d.days).length + '. Во дворе: ' + Store.d.unlocked.length + ' из ' + UNLOCK_ORDER.length + '.'),
      h('div', {class:'row'}, h('button', {class:'btn warn', onclick:() => { if (confirm('Начать двор заново? Журнал тоже очистится.')) { Store.reset(); build(); } }}, 'Начать двор заново')),
      h('p', {class:'mute'}, 'Всё хранится только в этом браузере на этом компьютере. Картинка с камеры и голос никуда не отправляются. Сайт не ставит диагноз и не заменяет логопеда.'));
    planLine();
  }
  function how(e) {
    return e.kind === 'hold' ? 'камера, ' + e.reps + '×' + e.holdMs / 1000 + ' с' : e.kind === 'alt' ? 'камера, ' + e.count + ' раз' :
      e.kind === 'timed' ? 'по времени, ' + e.reps + '×' + e.holdMs / 1000 + ' с' : e.kind === 'count' ? 'под счёт, ' + e.count + ' раз' :
      e.kind === 'clicks' ? 'микрофон, ' + e.count + ' щелчков' : e.kind === 'blow' || e.kind === 'ball' ? 'микрофон, выдох' :
      e.kind === 'vowel' ? 'микрофон, ' + e.voiceMs / 1000 + ' с звука' : e.kind === 'steps' ? e.reps + ' слова по слогам' : e.reps + ' слова';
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
    return s;
  }
  function sessionText(x) {
    const d = new Date(x.start), mins = x.end ? Math.max(1, Math.round((new Date(x.end) - d) / 60000)) : null;
    return d.toLocaleDateString('ru-RU') + ' ' + d.toLocaleTimeString('ru-RU', {hour:'2-digit', minute:'2-digit'}) +
      (mins ? ', ' + mins + ' мин' : '') + (x.free ? ', своё упражнение' : '') + (x.stopped ? ', прервано' : '');
  }
  function journal() {
    const list = Store.d.sessions.slice(-20).reverse();
    if (!list.length) return h('p', {class:'mute'}, 'Пока пусто.');
    return h('div', {class:'journal'}, ...list.map(x => h('details', {},
      h('summary', {}, sessionText(x)),
      h('ul', {}, ...x.steps.map(r => h('li', {}, stepText(r)))),
      x.cam ? h('p', {class:'mute'}, 'Камера: ' + x.cam) : null, x.mic ? h('p', {class:'mute'}, 'Микрофон: ' + x.mic) : null)));
  }
  async function copyJournal() {
    const txt = Store.d.sessions.slice(-30).map(x => sessionText(x) + '\n' + x.steps.map(r => '  • ' + stepText(r)).join('\n')).join('\n\n');
    try { await navigator.clipboard.writeText(txt || 'Журнал пуст'); $('copied').textContent = ' Скопировано.'; }
    catch (e) { $('copied').textContent = ' Не вышло скопировать.'; }
  }

  return {initLock, open, close};
})();
