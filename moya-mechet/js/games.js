'use strict';
const HearingGames = (() => {
  const modes = ['next', 'order', 'whose'];
  const titles = {next:'Что дальше?', order:'Собери по порядку', whose:'Чья это сура?'};
  const requests = {next:'gameNext', order:'gameOrder', whose:'gameWhose'};
  const byId = new Map(Content.surahs.map(s => [s.n, s]));
  const key = item => item.s + ':' + item.a.n;
  // В играх у шага азана звучит только первое произнесение — иначе вопрос длится минуты («Собери азан»).
  const azanItem = item => Progress.isAzan(item.s);
  const firstPart = item => Content.parts[key(item)][0];
  const seconds = item => azanItem(item) ? firstPart(item).to - firstPart(item).from : Content.marks[key(item)].end_s;
  const sound = (item, signal) => azanItem(item) ? LessonMedia.part(item.s, item.a, firstPart(item), signal) : LessonMedia.recite(item.s, item.a, signal);
  const pick = list => list[Math.floor(Math.random() * list.length)];
  function shuffled(items) {
    const list = [...items];
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
    return list;
  }
  function library(p) {
    const known = [], pairs = [], full = [];
    for (const {n, ayahs} of Content.surahs) {
      const verses = ayahs.map(a => ({s:n, a})).filter(v => p.learned[key(v)]);
      known.push(...verses);
      if (verses.length === ayahs.length) full.push(verses);
      verses.slice(1).forEach((v, i) => {
        if (v.a.n === verses[i].a.n + 1) pairs.push([verses[i], v]);
      });
    }
    return {known, pairs, full};
  }
  function nextMode(lib, last) {
    const available = {next:lib.pairs.length, order:lib.full.length, whose:lib.full.length >= 2};
    const start = modes.indexOf(last) + 1;
    return modes.map((_, i) => modes[(start + i) % modes.length]).find(mode => available[mode]);
  }
  // Prefer readings close to the shortest one. Keep variety among equally short questions.
  function shortPick(items, cost) {
    const min = Math.min(...items.map(cost));
    return pick(items.filter(item => cost(item) <= min + 5));
  }
  function varied(items, previous, id) {
    const fresh = items.filter(item => id(item) !== previous);
    return fresh.length ? fresh : items;
  }
  function question(mode, lib, width, previous) {
    if (mode === 'next') {
      const [cue, answer] = shortPick(varied(lib.pairs, previous, pair => key(pair[0])),
        ([a,b]) => seconds(a) + seconds(b));
      const followers = lib.pairs.filter(([v]) => v.a.text === cue.a.text).map(([,v]) => v.a.text);
      const options = [answer];
      while (options.length < width) {
        const pool = lib.known.filter(v => !followers.includes(v.a.text) && !options.some(o => o.a.text === v.a.text));
        if (!pool.length) break;
        options.push(shortPick(pool, seconds));
      }
      return {id:key(cue), cue, options:shuffled(options), answers:[answer]};
    }
    if (mode === 'whose') {
      const groups = shuffled(lib.full).slice(0, width);
      const pool = groups.flat().filter(v => !lib.full.some(group =>
        group[0].s !== v.s && group.some(other => other.a.text === v.a.text)));
      // All 23 surahs have a distinctive verse.
      const cue = shortPick(varied(pool, previous, key), seconds);
      const options = groups.map(group => group[0].s === cue.s ? cue : shortPick(group, seconds));
      return {id:key(cue), cue, options:shuffled(options), answers:[cue]};
    }
    const segments = lib.full.flatMap(group => {
      if (group.length <= 5) return [group];
      const length = width === 2 ? 3 : 4;
      return group.slice(0, group.length-length+1).map((_, i) => group.slice(i, i+length));
    });
    const distinct = segments.filter(seg => new Set(seg.map(v => v.a.text)).size === seg.length);
    const answers = shortPick(varied(distinct, previous, seg => key(seg[0])),
      seg => seg.reduce((sum,v) => sum + seconds(v), 0));
    const options = shuffled([answers[0], ...shuffled(answers.slice(1)).slice(0,width-1)]);
    if (options.every((v,i) => v === answers[i])) {
      if (answers.length > width) options[width-1] = answers[width];
      else options.reverse();
    }
    return {id:key(answers[0]), options, answers};
  }

  const $ = id => document.getElementById(id);
  const panel = $('game'), note = $('game-note'), title = $('game-title');
  const deck = $('game-cards'), replay = $('game-replay');
  $('game-guide').innerHTML = LessonArt.nur;
  replay.innerHTML = LessonArt.icon('retry');
  const sequence = $('game-sequence');
  const names = ['листиком','каплей','цветком','ракушкой','пером'];
  const stamps = [
    '<path d="M-13 12Q-19-10 14-17 19 8-7 14Z" fill="#498673"/><path d="M-13 18 8-9m-11 13-1-8" fill="none" stroke="#326757" stroke-width="2.5" stroke-linecap="round"/>',
    '<path d="M0-19C-2-9-15 0-15 8a15 15 0 0 0 30 0C15-2 4-11 0-19Z" fill="#497f9a"/><path d="M-9 5q-3 7 3 10" fill="none" stroke="#a3d3d5" stroke-width="3" stroke-linecap="round"/>',
    '<g fill="#aa6657">'+Array.from({length:6},(_,i)=>'<ellipse cy="-10" rx="6" ry="9" transform="rotate('+i*60+')"/>').join('')+'</g><circle r="5.5" fill="#f3c970"/>',
    '<path d="M-5 15Q-22 8-17-2q0-7 6-7 0-7 7-6 4-6 9-1 7-2 9 5 8 1 5 10 1 9-15 17Z" fill="#ae7357"/><path d="m-2 11-9-15m11 14L-4-10m6 20L5-11m-1 22 9-15" fill="none" stroke="#f6c59c" stroke-width="1.8"/>',
    '<path d="M-10 15Q-17-8 12-19q7 13-1 21L5 3l2 3q-5 7-17 9Z" fill="#856d97"/><path d="M-13 19 8-12" fill="none" stroke="#67556e" stroke-width="2.4" stroke-linecap="round"/>'
  ];
  function gameLamp(i) {
    const color = ['#427d6d','#4c748b','#995e52','#a7754a','#84708d'][i];
    return '<svg class="game-lamp" viewBox="-53 -68 106 140" aria-hidden="true">'+
      Art.line('M-6-44q-10-17 3-19 14-2 9 10l-4 9','#c9a675',3)+
      Art.path('M-38-25q3-8 16-11 12-4 17-11H5q5 7 17 11 13 3 16 11l2 5h-80Z',color)+
      Art.path('M-34-20h68l-5 60-13 10h-32l-13-10Z','url(#glass)','stroke="#ba915d" stroke-width="2"')+
      Art.path('m-30-15 6 50 6 7-5-57Zm60 0-6 50-6 7 5-57Z','#d4a165')+
      '<g transform="translate(0 10)">'+stamps[i]+'</g>'+
      Art.path('M-32 37q32 12 64 0l-4 11-27 12-28-12Z',color)+
      Art.line('M-38-22q38-5 76 0m-65 66q27 10 54 0','#e4c081',3)+
      Art.path('m0 58 4 5-4 7-4-7z','#ddb777')+'</svg>';
  }

  async function speak(id, signal) {
    note.textContent = LessonMedia.text(id);
    await LessonMedia.say(id, signal);
  }
  function waitForTap(signal) {
    signal.throwIfAborted();
    return new Promise((resolve,reject) => {
      function finish(event) {
        const button = event.target.closest('button');
        if (!button || button.disabled || (button !== replay && !deck.contains(button))) return;
        cleanup();
        resolve(button);
      }
      function cancel() {cleanup(); reject(signal.reason)}
      function cleanup() {
        panel.removeEventListener('click',finish);
        signal.removeEventListener('abort',cancel);
      }
      panel.addEventListener('click',finish);
      signal.addEventListener('abort',cancel,{once:true});
    });
  }
  async function playQuestion(mode, q, signal) {
    const slots = [...q.options];
    let index = 0, mistakes = 0, clean = true;
    const pending = q.answers.filter(v => !slots.includes(v));
    const symbols = new Map(shuffled(mode === 'order' ? q.answers : slots).map((v,i) => [v,i]));
    sequence.hidden = mode !== 'order';
    sequence.replaceChildren();
    if (mode === 'order') {
      for (const verse of q.answers) {
        const place = document.createElement('span');
        place.innerHTML = gameLamp(symbols.get(verse));
        sequence.append(place);
      }
    }
    const buttons = slots.map((_, i) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'game-card'; b.disabled = true;
      return b;
    });
    function draw(i) {
      const b = buttons[i], v = slots[i];
      if (!v) { b.classList.add('placed'); b.disabled = true; return }
      b.dataset.verse = key(v);
      b.setAttribute('aria-label', mode === 'whose' ? byId.get(v.s).name_ru : 'Фонарик с '+names[symbols.get(v)]);
      b.innerHTML = mode === 'whose' ? LessonArt.picture(v.s, 'game') : gameLamp(symbols.get(v));
    }
    const confirm=document.createElement('button');
    confirm.type='button';confirm.className='game-confirm';confirm.hidden=true;
    confirm.innerHTML='<strong>✓</strong> Это он';
    let selected=-1;
    const holders=buttons.map(b=>{const box=document.createElement('div');box.className='game-option';box.append(b);return box});
    deck.replaceChildren(...holders);
    slots.forEach((v,i) => draw(i));
    let playAll = true;
    function lock() {
      replay.disabled = true;confirm.disabled=true;
      buttons.forEach(b => {b.disabled = true});
    }
    while (index < q.answers.length) {
      signal.throwIfAborted();
      lock();
      if (playAll) {
        selected=-1;confirm.hidden=true;panel.dataset.phase = 'listen';
        buttons.forEach(b => b.classList.remove('hint'));
        try {
          if (q.cue) {
            panel.classList.add('reading');
            await sound(q.cue, signal);
            panel.classList.remove('reading');
          }
          for (let i = 0; i < slots.length; i++) {
            if (!slots[i]) continue;
            if(i || q.cue)await LessonMedia.wait(1500*(Progress.read().settings?.longWait?TurnTiming.longWait:1),signal);
            buttons[i].classList.add('sounding');
            try { await speak(['first','second','third'][i],signal);await sound(slots[i], signal) }
            finally {buttons[i].classList.remove('sounding')}
          }
        } catch (error) {
          signal.throwIfAborted();
          panel.classList.remove('reading');
          await speak('network', signal);
          panel.dataset.phase = 'retry'; replay.disabled = false;
          await waitForTap(signal);
          note.textContent = LessonMedia.phrases[requests[mode]].ru;
          continue;
        }
      }
      const correct = slots.indexOf(q.answers[index]);
      if (mistakes >= 2 && !buttons[correct].classList.contains('hint')) {
        Journal.log('game.answer',{mode,result:'hint',verse:key(slots[correct])});
        buttons[correct].classList.add('hint');
        await speak('gameHint', signal);
      }
      if(playAll && mistakes<2)await speak('confirmGame',signal);
      signal.throwIfAborted();
      confirm.disabled=false;panel.dataset.phase = 'choose';
      replay.disabled = false;
      buttons.forEach((b,i) => {b.disabled = !slots[i] || (mistakes >= 2 && i !== correct)});
      let tap = await waitForTap(signal);
      lock();
      playAll = tap === replay;
      if (playAll) {note.textContent = LessonMedia.phrases[requests[mode]].ru; continue}
      if(tap!==confirm){
        selected=buttons.indexOf(tap);confirm.hidden=true;tap.classList.add('sounding');
        panel.dataset.phase='preview';
        try{
          const v=slots[selected];await sound(v,signal);
          holders[selected].append(confirm);confirm.hidden=false;note.textContent='Это он?';
        }catch{signal.throwIfAborted();await speak('network',signal)}
        finally{tap.classList.remove('sounding')}
        continue;
      }
      tap=buttons[selected];confirm.hidden=true;selected=-1;
      Journal.log('game.answer',{mode,verse:tap.dataset.verse,result:tap===buttons[correct]?'correct':'error'});
      if (tap !== buttons[correct]) {
        clean = false; mistakes++;
        panel.dataset.phase = 'feedback';
        tap.classList.add('wrong');
        await Promise.all([Progress.gameAnswer(false, signal), LessonMedia.wait(260, signal)]);
        tap.classList.remove('wrong');
        if (mistakes === 1) {await speak('gameAgain', signal); playAll = true}
        continue;
      }
      tap.classList.remove('hint');
      tap.classList.add('accepted');
      await LessonMedia.wait(250,signal);
      tap.classList.remove('accepted');
      if (mode === 'order') sequence.children[index].classList.add('filled');
      index++; mistakes = 0;
      if (index < q.answers.length) {
        const next = q.answers[index];
        const replacement = slots.includes(next) ? pick(pending) : next;
        if (replacement) pending.splice(pending.indexOf(replacement),1);
        slots[correct] = replacement || null;
        draw(correct);
        playAll = !!slots[correct];
        note.textContent = LessonMedia.phrases[requests[mode]].ru;
      }
    }
    if (clean) await Progress.gameAnswer(true,signal);
  }

  async function run(source, length, signal, show) {
    const p = Progress.read(), lib = library(p);
    const mode = nextMode(lib, p.games?.[source]);
    if (!mode) return false;
    await Progress.gameTurn(source, mode, signal);
    signal.throwIfAborted();
    panel.dataset.mode = mode;
    panel.classList.remove('reading');
    panel.dataset.phase = 'intro';
    title.textContent = titles[mode]; note.textContent = '';
    deck.replaceChildren(); sequence.hidden = true; replay.hidden = true;
    show('game');
    let previous;
    for (let turn = 0; turn < length; turn++) {
      const width = Progress.read().games?.run >= 3 ? 3 : 2;
      const q = question(mode,lib,width,previous);
      previous = q.id;
      panel.dataset.phase = 'intro';
      deck.replaceChildren(); sequence.hidden = true; replay.hidden = true;
      await speak(requests[mode],signal);
      replay.hidden = false;
      await playQuestion(mode,q,signal);
    }
    panel.dataset.phase = 'thanks';
    deck.replaceChildren(); sequence.hidden = true; replay.hidden = true;
    title.textContent = LessonMedia.text('gameThanks');
    note.textContent = '';
    await Promise.all([LessonMedia.say('gameThanks',signal),LessonMedia.wait(1750,signal)]);
    return true;
  }
  return {run, available:() => !!nextMode(library(Progress.read()))};
})();
