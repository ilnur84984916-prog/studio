'use strict';
(() => {
  const $ = id => document.getElementById(id);
  const art=LessonArt, media=LessonMedia, world=$('world');
  // Круги аята (Ильнур 23.12): SR кругов по камешкам (2/3/4 из уголка родителя), потом один круг целиком — всего TR.
  // WE — «как раньше»: аят целиком после камешков в каждом круге.
  let SR=3, TR=4, WE=false;
  const surahs=new Map(Content.surahs.map(s=>[s.n,s]));
  const book=document.querySelector('[data-place="book"]');
  const nurButton=document.querySelector('[data-place="nur"]');
  const towerButton=document.querySelector('[data-place="tower"]');
  const AZAN=Content.azan.id;
  let entryButton=book;
  let session, introduction, selected, ayah, rounds, mic, review, reviewIndex, learned, step, busy;
  let timer, opening, underway, allowNew, closing, sessionKind;
  // practice — повторение выученного, когда новые аяты на сегодня кончились, а время ещё есть (19.12).
  let rehearsal=false,startedOnBonus=false,practice=false;
  // circle — повтор по кругу, запущенный родителем из уголка (19.12): время его не прерывает, звёзд не даёт.
  let circle=false;
  // target — новый аят этого урока; revisit — сын вернулся стрелкой ◀ к выученному (повтор без звезды, 20.12).
  let target=null, revisit=false;
  // warming — разминка перед новым аятом: выученные аяты суры по разу целиком (слушай — повтори), без камешков.
  let warming=false, warmList=[];
  let pieces=[], partIndex=0, completed=0, stonePage=0, stoneSlots=4, preview, pausedByDad=false, examMode=false;
  const lesson=$('lesson'), main=$('main-action'), child=$('child-lamp');
  child.innerHTML='<svg viewBox="5 2 54 81" aria-hidden="true"><path d="M25 17v-5a7 7 0 0 1 14 0v5" fill="none" stroke="#28616b" stroke-width="3"/><path d="m8 26 15-8 9-6 10 7 14 7-2 5H10Z" fill="#397f88" stroke="#285d68" stroke-width="2"/><path class="lamp-glass" d="m12 31 5 31 15 9 15-9 5-31Z" fill="#79d8d1" stroke="#2f7882" stroke-width="3"/><path d="m18 33 4 25 6 5-2-29Z" fill="#c7f5e1"/><path d="m37 39 2 6 6 1-5 4 1 6-5-4-5 3 2-6-4-4 6-1Z" fill="#fff3ba"/><path d="m15 61 17 7 17-7-2 7-15 9-15-9Z" fill="#327583"/><circle cx="32" cy="79" r="2" fill="#d5aa62"/></svg>';
  function closeSession(reason){
    clearInterval(timer);Progress.checkpoint(false);
    if(sessionKind)Journal.log('session.end',{kind:sessionKind,reason},undefined,{urgent:reason==='pagehide'});
    sessionKind=null;session?.abort();session=null;preview?.abort();preview=null;
    pausedByDad=false;media.pause(false);$('resume-lesson').hidden=true;
    $('studio').classList.remove('paused');
  }
  $('home').innerHTML=art.icon('home');
  $('review-next').innerHTML=art.icon('next');
  $('ayah-prev').innerHTML=art.icon('prev');$('ayah-next').innerHTML=art.icon('next');
  $('guide-art').innerHTML=$('reward-nur').innerHTML=art.nur;
  $('flying-star').innerHTML=art.reward;
  function show(id){
    for(const name of ['picker','minaret','lesson','reward','game'])$(name).hidden=name!==id;
    $('studio').scrollTop=0;
  }
  function home(){
    closeSession('home');
    $('studio').hidden=true;
    $('actions').inert=false;
    world.classList.remove('studying');
    window.dispatchEvent(new Event('scene-return'));
    $('scene-message').hidden=true;
    world.classList.remove('nur-speaking');
    entryButton.focus({preventScroll:true});
  }
  $('home').onclick=home;
  window.addEventListener('pagehide',()=>closeSession('pagehide'));
  document.addEventListener('visibilitychange',()=>{
    if(session && !session.signal.aborted)Progress.checkpoint(!document.hidden && allowNew && !media.paused);
  });
  window.addEventListener('pageshow',e=>{if(e.persisted && !$('studio').hidden)home()});
  function launch(fn){
    const signal=session.signal;
    fn(signal).catch(error=>{if(!signal.aborted)console.error(error)});
  }
  async function phrase(id,signal) {
    signal.throwIfAborted();
    const text=media.text(id);
    if(!$('picker').hidden)$('pick-note').textContent=text;
    if(!$('minaret').hidden)$('minaret-note').textContent=text;
    if(!$('lesson').hidden){$('cue').textContent=text;$('lesson').setAttribute('data-speaking','')}
    if(!$('reward').hidden)$('reward-note').textContent=text;
    if(!$('game').hidden)$('game-note').textContent=text;
    try{await media.say(id,signal)}finally{if(!signal.aborted)$('lesson').removeAttribute('data-speaking')}
  }
  function trailLine(){
    if($('picker').hidden)return;
    const rect=$('trail').getBoundingClientRect();
    const points=[...$('lanterns').querySelectorAll('svg')].map(el=>{
      const r=el.getBoundingClientRect();return [r.left-rect.left+r.width/2,r.top-rect.top+5];
    });
    const rows=new Map();
    for(const [x,y] of points){
      const row=Math.round(y);
      if(!rows.has(row))rows.set(row,[]);
      rows.get(row).push(x);
    }
    const paths=[];
    for(const [y,xs] of rows){
      xs.sort((a,b)=>a-b);
      let d=`M${xs[0]-22} ${y-4} Q${xs[0]-8} ${y+2} ${xs[0]} ${y}`;
      for(let i=1;i<xs.length;i++)d+=` Q${(xs[i-1]+xs[i])/2} ${y+16} ${xs[i]} ${y}`;
      paths.push(d+` q12 3 22 -4`);
    }
    $('thread').querySelector('path').setAttribute('d',paths.join(' '));
  }
  window.addEventListener('resize',trailLine);
  function picker(){
    const p=Progress.read(),next=Progress.current(p);
    show('picker');
    $('lanterns').replaceChildren(...Content.order.map(id=>{
      const station=document.createElement('div'), b=document.createElement('button');
      const name=surahs.get(id).name_ru, label=document.createElement('span');
      station.className='station'; label.textContent=name;
      b.type='button'; b.className='pick'; b.dataset.surah=id;
      b.dataset.kind=p.exams?.[id]==='passed'?'learned':id===next?'next':'sleeping';
      if(id===next && Progress.examDue(id,p))b.dataset.exam='true';
      if(b.dataset.kind==='sleeping' && !Progress.surahOn(id,p))b.dataset.off='true';
      b.innerHTML=art.lamp(id,id===next?Progress.tiers(id,p):null); b.setAttribute('aria-label',name+(b.dataset.exam?' — экзамен':b.dataset.kind==='sleeping'?' — спит':''));b.onclick=()=>choose(id);
      station.append(b,label);return station;
    }));
    $('pick-note').textContent='';trailLine();
  }
  function displaySurah(s){
    selected=s;
    show('lesson');lesson.classList.toggle('azan',Progress.isAzan(s.n));
    refreshFill(s.n);$('lesson-title').textContent=s.name_ru;
  }
  async function recall(signal){
    state('recall',media.text('recall'),'together');
    try{await media.recite(selected.n,ayah,signal)}
    catch(error){
      signal.throwIfAborted();await phrase('network',signal);
      state('recallRetry','Попробуем ещё раз?','retry',true);return;
    }
    await Progress.markDay(signal);
    picker();
  }
  async function finishDay(signal){
    if(closing)return;
    closing=true;Journal.log('limit',Progress.limitInfo());
    $('lanterns').inert=true;
    if(!$('lesson').hidden)state('farewell',media.text('enough'),'done');
    await phrase('enough',signal);
    if(Object.keys(Progress.read().learned).length)await phrase('show',signal);
    home();
  }
  function checkTime(){
    if(media.paused || (rehearsal && !practice && !revisit) || examMode || !allowNew || !Progress.finished() || closing || opening || busy || !$('reward').hidden || !$('game').hidden)return;
    if(!$('picker').hidden || !$('minaret').hidden || (['ready','review','error'].includes(step) && !underway))launch(finishDay);
  }
  function openBook(){
    entryButton=book;
    $('scene-message').hidden=true;world.classList.remove('nur-speaking');
    closeSession('change');sessionKind='lesson';Journal.log('session.start',{kind:sessionKind});
    media.prime(); busy=false;examMode=false;rehearsal=false;practice=false;circle=false;target=null;revisit=false;warming=false;closing=false;opening=true;underway=false;
    session?.abort();session=new AbortController();
    const signal=session.signal;
    mic=childMicrophone(signal);mic.request();
    allowNew=!Progress.finished(); Progress.checkpoint(allowNew && !document.hidden && !media.paused);
    let ticks=0;
    clearInterval(timer);
    timer=setInterval(()=>{
      if(++ticks%10===0)Progress.checkpoint(allowNew && !document.hidden && !media.paused);
      checkTime();
    },1000);
    world.classList.add('studying');$('actions').inert=true;$('studio').hidden=false;
    $('lanterns').inert=false;
    show(null);
    $('home').focus({preventScroll:true});
    introduction=(async()=>{
      review=false;selected=null;ayah=null;pieces=[];show('lesson');
      lesson.classList.add('warmup');lesson.classList.remove('long-verse');
      $('lesson-title').textContent='Встреча с Нуром';$('portrait').innerHTML=art.nur;
      $('verse-number').textContent='';renderVerse(null);$('stones').replaceChildren();
      $('beads').hidden=true;
      // Первый раз на устройстве — короткий ролик-знакомство с Нуром (если он есть).
      if(!Progress.read().settings?.introduced)await VideoReward.play('intro',signal);
      state('welcome','','listen');await phrase('greeting',signal);
      const greeting=await takeTurn('greeting',2,{record:false});
      await phrase(greeting.heard?'heard':'begin',signal);
      if(!Progress.read().settings?.introduced){
        await phrase('firstLamp',signal);await takeTurn('intro',2,{record:false});
        await phrase('mashallah',signal);await Progress.setting('introduced',true,signal);
      }
      lesson.classList.remove('warmup');
      // Браузер ещё не сверился с общим прогрессом — ждём (приветствие обычно покрывает это время), не больше 10 с.
      if(typeof Sync!=='undefined' && Sync.pending?.())await Promise.race([Sync.first,media.wait(10000,signal)]);
      // С разминкой (по умолчанию) выученное повторяется перед новым аятом — отдельное «вспомним» не нужно.
      let previous=null;
      if(Progress.warmOn())await Progress.markDay(signal);else previous=await Progress.openDay(signal);
      signal.throwIfAborted();
      if(previous){
        const [id,n]=previous.split(':').map(Number),s=surahs.get(id);
        const a=s?.ayahs.find(item=>item.n===n);
        if(a){review=true;displaySurah(s);setAyah(a);await phrase('recall',signal);await recall(signal);return}
      }
      picker();
      if(!allowNew){Journal.log('limit',Progress.limitInfo());await phrase('enough',signal);await phrase('tomorrow',signal)}
    })().finally(()=>{if(!signal.aborted)opening=false});
    introduction.catch(error=>{if(!signal.aborted)console.error(error)});
  }
  book.addEventListener('click',openBook);
  const niche='<svg class="hall-niche" viewBox="0 0 202 268" aria-hidden="true"><use href="#hallNiche"/></svg>';
  $('choose-azan').innerHTML=niche+art.lamp(AZAN)+'<span>Азан</span>';
  $('choose-iqama').innerHTML=niche+art.lamp(901)+'<span>Икамат</span>';
  $('listen-azan').innerHTML=niche+'<svg class="listen-icon" viewBox="-35 -1 70 84" aria-hidden="true">'+
    Art.displayLamp(900).replace(Art.motifs[900],'<circle r="10" fill="#376a68"/><path d="M-5-2h2l4-3v10l-4-3h-2Z" fill="#ffdd8f"/><path d="M3-3q3 3 0 6m2-8q5 5 0 10" fill="none" stroke="#ffe8aa" stroke-linecap="round"/>')+
    '</svg><span>Весь азан</span>';
  function minaretScreen(){
    const p=Progress.read(), passed=p.exams?.[AZAN]==='passed', iq=Progress.iqamaId(p);
    const azanOpen=Progress.trackCurrent(AZAN,p)===AZAN;
    show('minaret');
    $('choose-azan').dataset.kind=passed?'learned':azanOpen?'next':'sleeping';
    $('choose-azan').innerHTML=niche+art.lamp(AZAN,passed||!azanOpen?null:Progress.tiers(AZAN,p))+'<span>Азан</span>';
    $('listen-azan').hidden=!passed;$('minaret-note').textContent='';
    $('choose-iqama').dataset.kind=p.exams?.[iq]==='passed'?'learned':Progress.trackCurrent(iq,p)===iq && media.iqamaReady(iq)?'next':'sleeping';
  }
  function openMinaret(){
    entryButton=towerButton;
    $('scene-message').hidden=true;world.classList.remove('nur-speaking');
    closeSession('change');sessionKind='azan';Journal.log('session.start',{kind:sessionKind});
    media.prime();busy=false;examMode=false;rehearsal=false;practice=false;circle=false;target=null;revisit=false;warming=false;closing=false;opening=true;underway=false;
    session=new AbortController();
    const signal=session.signal;
    mic=childMicrophone(signal);mic.request();
    allowNew=!Progress.finished();Progress.checkpoint(allowNew && !document.hidden && !media.paused);
    let ticks=0;clearInterval(timer);
    timer=setInterval(()=>{
      if(++ticks%10===0)Progress.checkpoint(allowNew && !document.hidden && !media.paused);
      checkTime();
    },1000);
    world.classList.add('studying');$('actions').inert=true;$('studio').hidden=false;
    review=false;selected=null;ayah=null;pieces=[];
    minaretScreen();$('home').focus({preventScroll:true});
    introduction=(async()=>{await phrase(Progress.read().settings?.minaret==='iqama'?'iqamaInvite':'azanInvite',signal)})().finally(()=>{if(!signal.aborted)opening=false});
    introduction.catch(()=>{});
  }
  towerButton.addEventListener('click',openMinaret);
  // Повтор по камешкам из уголка родителя: выученные аяты (шаги) с первого, по частям, по кругу.
  function openRepeat(id){
    const s=surahs.get(id), p=Progress.read();
    const known=s?Progress.known(id,p):[];
    if(!known.length)return;
    entryButton=Progress.isAzan(id)?towerButton:book;
    $('scene-message').hidden=true;world.classList.remove('nur-speaking');
    closeSession('change');sessionKind='repeat';Journal.log('session.start',{kind:sessionKind,surah:id});
    media.prime();busy=false;examMode=false;practice=false;closing=false;opening=false;underway=false;review=false;
    rehearsal=true;circle=true;target=null;revisit=false;warming=false;
    session=new AbortController();
    const signal=session.signal;
    mic=childMicrophone(signal);mic.request();
    allowNew=!Progress.finished();Progress.checkpoint(allowNew && !document.hidden && !media.paused);
    let ticks=0;clearInterval(timer);
    timer=setInterval(()=>{if(++ticks%10===0)Progress.checkpoint(allowNew && !document.hidden && !media.paused)},1000);
    world.classList.add('studying');$('actions').inert=true;$('studio').hidden=false;
    lesson.classList.remove('warmup');
    introduction=Promise.resolve();
    displaySurah(s);learned=known;reviewIndex=0;setAyah(known[0]);
    $('home').focus({preventScroll:true});
    launch(async signal=>{await phrase('repeatStart',signal);await phrase('listen',signal);ready()});
  }
  window.addEventListener('repeat-surah',e=>openRepeat(e.detail.id));
  // Родитель добавил время, пока урок открыт, — время снова считается, урок не закрывается.
  window.addEventListener('time-added',()=>{
    if(session && sessionKind && sessionKind!=='game' && !Progress.finished()){allowNew=true;Progress.checkpoint(!document.hidden && !media.paused)}
  });
  // Подарок от папы: светящийся свёрток на сцене — нажал, Нур говорит, звучит послание.
  const giftButton=document.querySelector('[data-place="gift"]');
  giftButton?.addEventListener('click',()=>{
    if(world.classList.contains('nur-speaking') || world.classList.contains('studying'))return;
    media.prime();session?.abort();session=new AbortController();entryButton=giftButton;
    world.classList.add('nur-speaking');
    $('scene-message').textContent=media.text('giftIntro');$('scene-message').hidden=false;
    launch(async signal=>{
      try{
        await media.say('giftIntro',signal);
        await VideoReward.play('gift',signal);
        const v=await media.loadVoice('gift').catch(()=>null);
        if(v)await media.echo(v.blob||v,signal);
        await Progress.setGift(false,signal);Journal.log('gift.heard',{});
      }finally{
        if(!signal.aborted){
          world.classList.remove('nur-speaking');$('scene-message').hidden=true;session=null;
          window.dispatchEvent(new Event('scene-return'));
        }
      }
    });
  });
  $('choose-azan').onclick=()=>{
    const p=Progress.read();
    if(p.exams?.[AZAN]==='passed' || Progress.trackCurrent(AZAN,p)===AZAN){choose(AZAN);return}
    if(busy || !session)return;busy=true;
    launch(async signal=>{try{await introduction;await phrase('azanLater',signal)}finally{if(!signal.aborted)busy=false}});
  };
  $('choose-iqama').onclick=()=>{
    if(busy || !session)return;
    const iq=Progress.iqamaId(), p=Progress.read();
    const open=Progress.trackCurrent(iq,p)===iq || p.exams?.[iq]==='passed';
    if(open && media.iqamaReady(iq)){choose(iq);return}
    busy=true;
    launch(async signal=>{try{await introduction;await phrase(open?'iqamaLater':'iqamaAfterAzan',signal)}finally{if(!signal.aborted)busy=false}});
  };
  $('listen-azan').onclick=()=>{
    if(busy || !session)return;busy=true;
    launch(async signal=>{
      try{
        await introduction;await phrase('listenAzan',signal);
        for(const a of surahs.get(AZAN).ayahs)await media.recite(AZAN,a,signal);
      }catch(error){signal.throwIfAborted();await phrase('network',signal)}
      finally{if(!signal.aborted){busy=false;$('minaret-note').textContent=''}}
    });
  };
  nurButton.addEventListener('click',()=>{
    if(world.classList.contains('nur-speaking'))return;
    media.prime();session?.abort();session=new AbortController();
    entryButton=nurButton;allowNew=false;
    const available=HearingGames.available();
    const have=available?2:gamesProgress(), id=available?'gameHelp':have>=1?'gameOneMore':'gameLater';
    world.classList.add('nur-speaking');
    $('scene-message').textContent=media.text(id);$('scene-message').hidden=false;
    if(!available){
      const lights=document.createElement('span');lights.className='game-lights';lights.setAttribute('aria-label','Выучено '+have+' из 2');
      lights.textContent='●'.repeat(have)+'○'.repeat(2-have);
      lights.insertAdjacentHTML('beforeend',Array.from({length:2},(_,i)=>
        '<svg aria-hidden="true" viewBox="-8 -13 16 26"'+(i<have?' class="lit"':'')+'><use href="#littleLight"/></svg>').join(''));
      $('scene-message').append(' ',lights);
    }
    launch(async signal=>{
      await Promise.all([media.say(id,signal),media.wait(available?750:1800,signal)]);
      signal.throwIfAborted();
      world.classList.remove('nur-speaking');$('scene-message').hidden=true;
      if(!available){session=null;return}
      sessionKind='game';Journal.log('session.start',{kind:sessionKind});
      world.classList.add('studying');$('actions').inert=true;$('studio').hidden=false;
      show(null);$('home').focus({preventScroll:true});
      allowNew=true;Progress.checkpoint(!document.hidden && !media.paused);
      clearInterval(timer);timer=setInterval(()=>Progress.checkpoint(!document.hidden && !media.paused),10000);
      await HearingGames.run('scene',2,signal,show);
      signal.throwIfAborted();home();
    });
  });
  function refreshFill(id){
    if(selected?.n!==id && id!==undefined)return;
    const current=id??selected.n, fill=Progress.fill(current);
    $('portrait').innerHTML=art.picture(current,'lesson',Progress.trackCurrent(current)===current?Progress.tiers(current):null);
    lesson.style.setProperty('--surah-light',fill*100+'%');
  }
  // Игры открываются, когда выучены 2 аята подряд одной суры: сколько из двух уже есть.
  function gamesProgress(){
    const p=Progress.read();let best=0;
    for(const s of Content.surahs){let run=0;for(const a of s.ayahs){run=p.learned[s.n+':'+a.n]?run+1:0;best=Math.max(best,run)}}
    return Math.min(2,best);
  }
  function fillBeads(){
    const star='<svg viewBox="-17 -17 34 34" aria-hidden="true"><path class="star-body" d="M0-15Q.7-15 4.8-5.3L15-4q1 .2.2 1L7.5 4l1.8 10q.2 1-1 .5L0 9l-8.3 5.5q-1 .6-1-.5l1.8-10-7.7-7q-.8-.8.2-1l10.2-1.3Q-.7-15 0-15Z"/><path class="star-facet" d="M0-12 1.7-.5l10.5-2.2-9 5.1 3.9 8.2L0 5.4l-7 5.2 4-8.1-9-5.2 10.1 2.2Z"/></svg>';
    $('beads').innerHTML=Array.from({length:TR},(_,i)=>'<i'+(i<rounds?' class="on"':'')+'>'+star+'</i>').join('');
    $('beads').setAttribute('aria-label','Завершено кругов: '+rounds+' из '+TR);
    $('beads').dataset.count=TR;
    $('beads').hidden=review||warming;
  }
  function state(name,cue,icon,enabled=false){
    step=name;lesson.dataset.step=name;
    Journal.log('lesson.step',{step:name,surah:selected?.n,ayah:ayah?.n,round:rounds+1||1,part:partIndex+1});
    $('exam-lock').hidden=name!=='examParent';$('exam-practice').hidden=name!=='examReady';
    $('guide-art').disabled=!pieces.length || examMode || ['yourTurn','calibrate','award'].includes(name);
    for(const stone of $('stones').children)stone.disabled=$('guide-art').disabled;
    $('cue').textContent=cue;
    const b=$('main-action');b.disabled=!enabled;b.innerHTML=art.icon(icon);
    b.setAttribute('aria-label',({ready:'Слушать',done:'Я сказал',error:'Повторить',review:'Слушать'})[name]||cue);
    if(name==='yourTurn'){b.innerHTML=art.icon('done')+'<span>Я сказал</span>';b.setAttribute('aria-label','Я сказал')}
    b.hidden=name==='examParent';
    $('review-next').hidden=true;
    $('ayah-prev').hidden=$('ayah-next').hidden=true;
  }
  // Куда можно листать стрелками: выученные аяты суры и новый аят урока (если он есть), по порядку.
  function sequence(){
    if(!selected || examMode)return [];
    const p=Progress.read();
    return selected.ayahs.filter(a=>(review || Progress.isOpen(selected.n,a.n,p)) && p.learned[selected.n+':'+a.n] || a===target);
  }
  function ready(){
    state(review?'review':'ready','Слушай','listen',true);
    const seq=warming?[]:sequence(), i=seq.indexOf(ayah);
    // Есть куда листать — обе стрелки на месте (недоступная невидима), чтобы «Слушай» стоял по центру.
    const back=i>0, fwd=i>=0 && i<seq.length-1;
    $('ayah-prev').hidden=$('ayah-next').hidden=!(back||fwd);
    $('ayah-prev').classList.toggle('ghost',!back);$('ayah-next').classList.toggle('ghost',!fwd);
  }
  // ◀ ▶: к выученному — повтор по камешкам без звезды; к новому — обычный урок с сохранёнными кругами.
  function goTo(a){
    if(!a || !session || closing || busy || media.paused || !['ready','review'].includes(step))return;
    preview?.abort();
    if(target){revisit=a!==target;rehearsal=revisit}
    const i=learned?.indexOf(a)??-1;if(i>=0)reviewIndex=i;
    Journal.log('ayah.nav',{surah:selected.n,ayah:a.n,revisit});
    setAyah(a);ready();
  }
  function step1(d){const seq=sequence(), i=seq.indexOf(ayah);if(i>=0 && seq[i+d])goTo(seq[i+d])}
  $('ayah-prev').onclick=()=>step1(-1);
  $('ayah-next').onclick=()=>step1(1);
  function renderVerse(a){
    const ar=$('verse'), tt=$('transcription');
    ar.replaceChildren();tt.replaceChildren();
    tt.hidden=!a || Progress.read().settings?.showTranscription===false;
    if(!a)return;
    const hint=Content.transcription[selected.n].ayahs[a.n];
    function appendWord(line,text,separator){
      const span=document.createElement('span');
      span.textContent=text;
      if(separator)line.append(separator);
      line.append(span);
    }
    a.text.split(' ').forEach((word,i)=>{
      appendWord(ar,word,i?' ':'');
      if(!tt.hidden)appendWord(tt,hint.words[i],hint.before[i]);
    });
    lesson.classList.toggle('long-verse',a.text.length>50);
  }
  function setAyah(a) {
    ayah=a;underway=false;
    SR=Progress.stoneRounds();TR=SR+1;WE=Progress.wholeEach();
    rounds=(review||rehearsal||examMode||warming)?0:Progress.partial(selected.n+':'+a.n);
    refreshFill(selected.n);
    $('verse-number').textContent=(Progress.isAzan(selected.n)?'Шаг ':'Аят ')+a.n+' из '+selected.count;
    pieces=Content.parts[selected.n+':'+a.n];partIndex=0;completed=0;stonePage=0;
    renderVerse(a);
    highlight(null);drawStones();fillBeads();state('intro','Слушай','listen');
  }
  const stones=$('stones');
  function pageSize(){
    return pieces.length>stoneSlots ? stoneSlots-1 : stoneSlots;
  }
  function followPart(){
    const size=pageSize();
    stonePage=Math.floor(partIndex/size)*size;
  }
  new ResizeObserver(([entry])=>{
    const width=entry.contentRect.width;
    if(!width)return;
    const style=getComputedStyle(stones), gap=parseFloat(style.columnGap);
    const slots=Math.max(2,Math.min(4,Math.floor((width+gap)/(parseFloat(style.getPropertyValue('--stone-size'))+gap))));
    if(slots!==stoneSlots){stoneSlots=slots;followPart();drawStones()}
  }).observe(stones);
  function drawStones(){
    stones.replaceChildren();
    if(examMode || review || warming)return;
    const size=pageSize(), disabled=$('guide-art').disabled;
    pieces.slice(stonePage,stonePage+size).forEach((_,i)=>{
      const n=i+stonePage,b=document.createElement('button');b.type='button';
      b.className='pebble';b.classList.toggle('lit',n<completed);
      b.classList.toggle('current',lesson.dataset.highlight===String(n));
      b.setAttribute('aria-label','Послушать часть '+(n+1));b.dataset.part=n;
      b.disabled=disabled;b.onclick=()=>replayPart(n);stones.append(b);
    });
    if(pieces.length>size){
      const b=document.createElement('button');b.type='button';b.className='stone-next';
      b.setAttribute('aria-label','Другие части');b.innerHTML=art.icon('next');b.disabled=disabled;
      b.onclick=()=>{
        stonePage=stonePage+size>=pieces.length?0:stonePage+size;
        drawStones();stones.lastElementChild.focus({preventScroll:true});
      };
      stones.append(b);
    }
  }
  function highlight(index){
    const words=index==null?null:pieces[index]?.words;
    for(const line of [$('verse'),$('transcription')]){
      [...line.children].forEach((el,i)=>el.classList.toggle('muted',!!words && !words.includes(i)));
    }
    [...$('stones').children].forEach(el=>el.classList.toggle('current',index!=null && +el.dataset.part===index));
  }
  function syncPause(){
    media.pause(pausedByDad||!!preview);
    $('studio').classList.toggle('paused',pausedByDad);
    $('resume-lesson').hidden=!pausedByDad;
    Progress.checkpoint(allowNew && !document.hidden && !media.paused);
  }
  function togglePause(){
    pausedByDad=!pausedByDad;
    if(preview)preview.abort();
    syncPause();Journal.log('lesson.pause',{paused:pausedByDad});
  }
  $('resume-lesson').onclick=togglePause;
  async function replayPart(n){
    if(!session || !pieces[n] || $('guide-art').disabled || pausedByDad)return;
    preview?.abort();const controller=new AbortController();preview=controller;
    const restore=lesson.dataset.highlight;
    syncPause();highlight(n);
    Journal.log('part.replay',{surah:selected.n,ayah:ayah.n,part:n+1});
    try{await media.part(selected.n,ayah,pieces[n],controller.signal,true)}
    catch{if(!controller.signal.aborted)$('cue').textContent=media.text('network')}
    finally{if(preview===controller){preview=null;highlight(restore===''?null:Number(restore));syncPause()}}
  }
  $('guide-art').onclick=()=>replayPart(Math.min(partIndex,pieces.length-1));
  function choose(id){
    if(($('picker').hidden && $('minaret').hidden) || closing || busy)return;
    const p=Progress.read(),s=surahs.get(id),current=Progress.trackCurrent(id,p),azan=id===AZAN;
    if(id!==current && p.exams?.[id]!=='passed'){
      const active=$('lanterns').querySelector('[data-kind=next]');
      active?.animate([{transform:'scale(1)'},{transform:'scale(1.17)'},{transform:'scale(1)'}],{duration:900});
      busy=true;launch(async signal=>{try{await introduction;await phrase('finishThis',signal)}finally{if(!signal.aborted)busy=false}});
      return;
    }
    examMode=id===current && Progress.examDue(id,p);
    rehearsal=false;review=!examMode && (Progress.finished(p)||id!==current||Progress.isAzan(id) && Progress.azanDone(p,id));
    // Сданную суру слушаем всю; у текущей — только открытые аяты (уголок родителя «Что учим»).
    const known=review?s.ayahs.filter(a=>p.learned[id+':'+a.n]):Progress.known(id,p);
    const next=Progress.nextAyah(id,p);
    // Повторение выученного: новые аяты на сегодня кончились или следующий ещё не открыт родителем.
    // У азана — когда все включённые родителем шаги уже выучены.
    const dayDone=!Progress.isAzan(id) && Progress.newDone(p);
    practice=!examMode && !review && (dayDone || !next);
    if((review||practice) && !known.length){launch(async signal=>{await introduction;await phrase(azan?'azanTomorrow':'tomorrow',signal)});return}
    rehearsal=practice;revisit=false;
    target=review||examMode||practice?null:next;
    // Разминка: перед новым аятом — выученные аяты суры по разу целиком (не больше семи последних), раз в день.
    warmList=target && !Progress.isAzan(id) && Progress.warmOn(p) && !Progress.warmDone(id,p)?known.slice(-7):[];
    warming=warmList.length>0;
    displaySurah(s);learned=known;reviewIndex=0;
    setAyah(warming?warmList[0]:review||examMode||practice?known[0]:target);
    launch(async signal=>{
      await introduction;signal.throwIfAborted();
      if(examMode){examReady();return}
      if(practice){await phrase(dayDone?'practiceToday':'practiceKnown',signal);await phrase('listen',signal);ready();return}
      if(warming){await phrase('warmup',signal);ready();return}
      // Первая часть новой суры (ничего ещё не выучено и не начато) — сценка «Новая сура».
      if(!Progress.isAzan(id) && !review && !rehearsal && !known.length && !Progress.partial(id+':1')){
        await phrase('newSurah',signal);await NewSurah.show(id,signal);
      }
      await phrase('listen',signal);ready();
    });
  }
  function examReady(){
    renderVerse(null);$('beads').hidden=true;$('verse-number').textContent='Экзамен';
    state('examReady',selected?.n===AZAN?'Прочитаем весь азан':Progress.isAzan(selected?.n)?'Прочитаем весь икамат':'Прочитаем всю суру','listen',true);
  }
  $('exam-practice').onclick=()=>{examMode=false;review=false;practice=false;circle=false;target=null;revisit=false;warming=false;rehearsal=true;setAyah(learned[0]);ready()};
  async function read(signal,index=null) {
    lesson.dataset.highlight=index??'';
    highlight(index);
    const duration=index===null?await media.recite(selected.n,ayah,signal):await media.part(selected.n,ayah,pieces[index],signal);
    highlight(null);lesson.dataset.highlight='';
    media.preload(selected.n,selected.ayahs[ayah.n]);
    return duration;
  }
  async function takeTurn(kind,seconds,{surah=null,ayah=null,part=null,record=true}={}){
    lesson.dataset.turn=kind;
    if(part!==null){
      followPart();lesson.dataset.highlight=String(part-1);drawStones();highlight(part-1);
    }
    state('calibrate','Твой фонарик скоро загорится','mic');
    const result=await mic.turn({seconds,kind,record,surah,ayah,part,
      onReady:()=>state('yourTurn','Твоя очередь','done',true),
      onLevel:value=>child.style.setProperty('--level',value)});
    lesson.dataset.highlight='';highlight(null);state('guide','','listen');return result;
  }
  let praiseTurn=0;
  function sparkle(){
    child.classList.remove('accepted');void child.offsetWidth;child.classList.add('accepted');
    setTimeout(()=>child.classList.remove('accepted'),900);
  }
  // Нур-тренер: оценка полноты (coach.js) решает — принято, повтор вместе или дальше без вины.
  // Опыт «Строгий тренер»: слова ответа сына распознаются на устройстве (asr.js) и сравниваются с текстом части.
  // Если опыт выключен, модель ещё грузится или распознать не вышло — решает оценка полноты (coach.js).
  function partWords(index){
    const words=ayah.text.split(' ');
    return index===null?words.map((_,i)=>i):pieces[index].words;
  }
  function markMissed(indices,marks){
    const spans=[...$('verse').children];
    indices.forEach((wi,k)=>spans[wi]?.classList.toggle('missed',marks[k]===false));
    setTimeout(()=>spans.forEach(el=>el.classList.remove('missed')),2600);
  }
  async function strictJudge(result,index,kind,signal,gate){
    if(!result.blob || selected.n>=900 || !ASR.enabled())return result;
    if(!ASR.ready){ASR.load().catch(()=>{});return result}
    try{
      state('checking','Нур слушает…','mic');
      const heard=await ASR.transcribe(result.blob);signal.throwIfAborted();
      const indices=partWords(index), words=ayah.text.split(' ');
      const c=ASR.compareWords(indices.map(i=>words[i]),heard.text);
      markMissed(indices,c.marks);
      Journal.log('asr',{surah:selected.n,ayah:ayah.n,part:index===null?null:index+1,kind,heard:heard.text,
        score:c.score,ms:heard.ms,syllableScore:result.score});
      const decision=Coach.decide(c.score,gate,result.attempt||1,false);
      return {...result,score:c.score,decision,source:'слова',syllableScore:result.score};
    }catch(error){signal.throwIfAborted();return result}
  }
  async function repeatAfter(index,seconds,kind,signal){
    const context={surah:selected.n,ayah:ayah.n,part:index===null?null:index+1};
    const settings=Progress.read().settings||{};
    const gate=Coach.threshold(settings), coaching=gate>0 && !settings.withDad;
    let attempt=1, silentRetry=false;
    const judge=async r=>(r.reason && r.reason!=='silent' && coaching)?strictJudge(r,index,kind,signal,gate):r;
    let result=await judge(await takeTurn(kind,seconds,{...context,attempt}));
    while(result.reason){
      if(result.reason==='silent'){
        if(silentRetry){state('guide','','listen');await phrase('listenAgain',signal);break}
        silentRetry=true;attempt++;
        state('together','','together');await phrase('helpTogether',signal);await read(signal,index);
        result=await judge(await takeTurn(kind,seconds,{...context,attempt}));continue;
      }
      if(coaching && result.decision==='повтор' && attempt<Coach.limits.maxAttempts){
        await Progress.coachLog({...context,kind,score:result.score,threshold:gate,decision:'повтор',attempt,source:result.source},signal);
        attempt++;
        state('together','','together');await phrase('tryFull',signal);await read(signal,index);
        result=await judge(await takeTurn(kind,seconds,{...context,attempt}));continue;
      }
      break;
    }
    if(result.reason && result.reason!=='silent'){
      const scored=result.score!=null;
      const accepted=!coaching || !scored || result.score>=gate;
      const decision=!coaching?'без тренера':!scored?'без микрофона':accepted?'принято':'дальше';
      await Progress.coachLog({...context,kind,score:scored?result.score:null,threshold:gate,decision,attempt,source:result.source},signal);
      if(coaching && scored){
        if(accepted){
          sparkle();
          // Вслух хвалим не каждую часть, а после повтора и за аят целиком — чтобы урок не затягивался.
          if(attempt>1 || kind==='whole')await phrase((praiseTurn++%2)?'mashallah':'accepted',signal);
        }else{state('guide','','listen');await phrase('moveOn',signal)}
      }
    }
    return result;
  }
  async function round(signal){
    try{
      if(review){state('reading','Слушай','listen');await read(signal);underway=false;ready();return}
      if(warming){await warmup(signal);return}
      if(step==='ready' && rounds<SR){
        completed=0;partIndex=0;followPart();drawStones();
      }
      state('reading','Слушай','listen');
      if(!rehearsal)await Progress.start(signal);
      signal.throwIfAborted();
      if(rounds<SR){
        while(completed<pieces.length){
          partIndex=completed;followPart();drawStones();
          state('reading','Слушай','listen');
          const seconds=await read(signal,partIndex);
          await repeatAfter(partIndex,seconds,'part',signal);completed++;drawStones();
        }
        if(WE){
          state('reading','','listen');await phrase('whole',signal);
          const seconds=await read(signal);await repeatAfter(null,seconds,'whole',signal);
        }
      }else{
        state('reading','','listen');await phrase('whole',signal);await read(signal);
        state('together','','together');await phrase('together',signal);
        const seconds=await read(signal);
        const result=await repeatAfter(null,seconds,'whole',signal);
        if(result.blob)await media.saveVoice(selected.n+':'+ayah.n,result.blob).catch(()=>{});
        signal.throwIfAborted();state('compare','Слушай','listen');await read(signal);
        if(result.blob){state('echo','','mic');await phrase('hearYou',signal);await media.echo(result.blob,signal)}
      }
      rounds++;fillBeads();
      $('beads').children[rounds-1]?.classList.add('new');
      if(!review && !rehearsal && rounds<TR){await Progress.setPartial(selected.n+':'+ayah.n,rounds,signal);refreshFill(selected.n)}
      if(rounds>=TR && rehearsal && revisit){
        const seq=sequence(), next=seq[seq.indexOf(ayah)+1];
        if(!next || next===target){
          revisit=false;rehearsal=false;setAyah(target);
          await phrase(Progress.isAzan(selected.n)?'listen':'newAyahNow',signal);
        }else{setAyah(next);await phrase('listen',signal)}
        ready();return;
      }
      if(rounds>=TR && rehearsal){
        reviewIndex=(reviewIndex+1)%learned.length;
        if(!reviewIndex && circle){await phrase('circleDone',signal);setAyah(learned[0]);await phrase('listen',signal);ready()}
        else if(!reviewIndex && !practice){examMode=true;rehearsal=false;examReady()}
        else {setAyah(learned[reviewIndex]);ready()}
        return;
      }
      if(rounds>=TR)state('done','Зажги звезду','done',true);
      else {state('guide','Слушай','listen');await phrase('listen',signal);ready()}
    }catch(error){
      signal.throwIfAborted();await phrase('network',signal);state('error','Попробуем ещё раз?','retry',true);
    }
  }
  // Разминка: каждый выученный аят — Нур читает целиком, сын повторяет один раз (без оценок и повторов), и сразу дальше.
  async function warmup(signal){
    Journal.log('warmup',{surah:selected.n,ayahs:warmList.length,result:'start'});
    for(let i=Math.max(0,warmList.indexOf(ayah));i<warmList.length;i++){
      if(warmList[i]!==ayah)setAyah(warmList[i]);
      underway=true;state('reading','Слушай','listen');
      const seconds=await read(signal);
      const result=await takeTurn('warm',seconds,{surah:selected.n,ayah:ayah.n,record:false});
      if(result.reason && result.reason!=='silent')sparkle();
    }
    await Progress.markWarm(selected.n,signal);
    Journal.log('warmup',{surah:selected.n,ayahs:warmList.length,result:'done'});
    warming=false;warmList=[];
    state('guide','','listen');await phrase('mashallah',signal);
    setAyah(target);
    await phrase('newAyahNow',signal);await phrase('listen',signal);ready();
  }
  async function exam(signal){
    Journal.log('exam',{surah:selected.n,result:'start'});
    try{
      let result;
      for(let attempt=0;attempt<2;attempt++){
        let total=0;
        state('examTogether','','together');await phrase(attempt?'helpTogether':'examTogether',signal);
        for(const a of selected.ayahs){renderVerse(a);total+=await media.recite(selected.n,a,signal)}
        renderVerse(null);await phrase('examSolo',signal);
        result=await takeTurn('exam',total,{surah:selected.n});
        if(result.reason!=='silent')break;
      }
      if(!result.blob){
        Journal.log('exam',{surah:selected.n,result:'noVoice'});
        await phrase('listenAgain',signal);examReady();
        if(!mic.available)$('cue').textContent='Для записи папа может включить микрофон и снова открыть книгу.';
        return;
      }
      if(!await Progress.submitExam(selected.n,result.blob,signal,result.parts||null)){home();return}
      signal.throwIfAborted();
      state('examParent','','done');await phrase('callDad',signal);
    }catch(e){signal.throwIfAborted();examReady();$('cue').textContent='Проверим звук и попробуем ещё раз.'}
  }
  ParentCorner.attachHold($('exam-lock'),true);
  window.addEventListener('exam-result',event=>{
    if(!$('studio').hidden)home();
    session=new AbortController();entryButton=book;allowNew=false;
    world.classList.add('studying');$('actions').inert=true;$('studio').hidden=false;
    const passedPhrase=event.detail.id===AZAN?'muezzin':Progress.isAzan(event.detail.id)?'iqamaPassed':'passed';
    show('reward');const id=event.detail.result==='passed'?passedPhrase:'practiceMore';
    $('reward-title').textContent=surahs.get(event.detail.id).name_ru;
    $('flying-star').hidden=id!=='passed';
    launch(async signal=>{
      if(event.detail.result==='passed' && !Progress.isAzan(event.detail.id))await VideoReward.play('surah',signal);
      await Promise.all([phrase(id,signal),media.wait(2200,signal)]);home();
    });
  });
  async function award(signal){
    if(!await Progress.award(selected,ayah,signal,startedOnBonus)){home();return}
    const p=Progress.read(), full=selected.ayahs.every(a=>p.learned[selected.n+':'+a.n]);
    const azan=Progress.isAzan(selected.n), iqama=azan && selected.n!==AZAN;
    show('reward');$('flying-star').hidden=false;
    $('reward-title').textContent=media.text(iqama?'iqamaStep':azan?'minaretGrew':'star');
    $('reward-note').textContent='';
    const praise=['effort','mashallah','glad'][(Object.keys(p.learned).length-1)%3];
    await Promise.all([media.wait(1300,signal),phrase(praise,signal)]);
    await phrase(iqama?'iqamaStep':azan?'minaretGrew':'star',signal);
    await HearingGames.run('lesson',1,signal,show);
    signal.throwIfAborted();
    if(Progress.finished()){await finishDay(signal);return}
    if(full){
      await phrase(iqama?'showParents':azan?'showMinaret':'show',signal);home();return;
    }
    if(azan && Progress.azanDone(undefined,selected.n)){await phrase('azanTomorrow',signal);home();return}
    const next=Progress.nextAyah(selected.n), dayDone=!azan && Progress.newDone();
    if(dayDone || !next){
      learned=Progress.known(selected.n);reviewIndex=0;
      practice=true;rehearsal=true;review=false;target=null;revisit=false;show('lesson');setAyah(learned[0]);
      await phrase(dayDone?'practiceToday':'practiceKnown',signal);await phrase('listen',signal);ready();return;
    }
    target=next;revisit=false;
    show('lesson');setAyah(target);
    await phrase('listen',signal);ready();
  }
  $('main-action').onclick=()=>{
    if(closing || media.paused)return;
    if(step==='yourTurn'){mic.finish('button');return}
    if(step==='examReady'){launch(exam);return}
    if(step==='recallRetry'){media.prime();launch(recall);return}
    if(step==='done'){state('award','Твоя звезда','done');launch(award);return}
    if(!['ready','review','error'].includes(step))return;
    if(!review && !rehearsal && !underway && allowNew && Progress.finished()){launch(finishDay);return}
    if(!underway)startedOnBonus=Progress.atLimit();
    underway=true;media.prime();

    launch(round);
  };
  $('review-next').onclick=()=>{
    reviewIndex=(reviewIndex+1)%learned.length;setAyah(learned[reviewIndex]);ready();
  };
  document.addEventListener('keydown',e=>{
    if(e.code!=='Space' || !session || $('studio').hidden || document.querySelector('dialog[open]') || document.activeElement===$('exam-lock'))return;
    e.preventDefault();if(e.repeat)return;
    if(!media.paused && step==='yourTurn' && !lesson.hidden && Progress.read().settings?.withDad && mic.finish('space'))return;
    togglePause();
  });
  document.addEventListener('keydown',e=>{if(document.querySelector('dialog[open]'))return;if(e.key==='Escape' && !$('studio').hidden && !$('demoPanel').open)home()});
})();
