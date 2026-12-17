'use strict';
(() => {
  const $ = id => document.getElementById(id);
  const art=LessonArt, media=LessonMedia, world=$('world');
  const surahs=new Map(Content.surahs.map(s=>[s.n,s]));
  const book=document.querySelector('[data-place="book"]');
  const nurButton=document.querySelector('[data-place="nur"]');
  let entryButton=book;
  let session, introduction, selected, ayah, rounds, mic, review, reviewIndex, learned, step, busy;
  let timer, opening, underway, allowNew, closing;
  $('home').innerHTML=art.icon('home');
  $('review-next').innerHTML=art.icon('next');
  $('guide-art').innerHTML=$('reward-nur').innerHTML=art.nur;
  $('flying-star').innerHTML=art.reward;
  function show(id){
    for(const name of ['picker','lesson','reward','game'])$(name).hidden=name!==id;
    $('studio').scrollTop=0;
  }
  function home(){
    clearInterval(timer); Progress.checkpoint(false);
    session?.abort(); session=null;
    $('studio').hidden=true;
    $('actions').inert=false;
    world.classList.remove('studying');
    window.dispatchEvent(new Event('scene-return'));
    $('scene-message').hidden=true;
    world.classList.remove('nur-speaking');
    entryButton.focus({preventScroll:true});
  }
  $('home').onclick=home;
  window.addEventListener('pagehide',()=>{clearInterval(timer);Progress.checkpoint(false);session?.abort()});
  document.addEventListener('visibilitychange',()=>{
    if(session && !session.signal.aborted)Progress.checkpoint(!document.hidden && allowNew);
  });
  window.addEventListener('pageshow',e=>{if(e.persisted && session?.signal.aborted)home()});
  function launch(fn){
    const signal=session.signal;
    fn(signal).catch(error=>{if(!signal.aborted)console.error(error)});
  }
  async function phrase(id,signal) {
    signal.throwIfAborted();
    const text=media.phrases[id].ru;
    if(!$('picker').hidden)$('pick-note').textContent=text;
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
    const p=Progress.read(),next=Content.order.find(id=>!p.surahs.includes(id));
    show('picker');
    $('lanterns').replaceChildren(...Content.order.map(id=>{
      const station=document.createElement('div'), b=document.createElement('button');
      const name=surahs.get(id).name_ru, label=document.createElement('span');
      station.className='station'; label.textContent=name;
      b.type='button'; b.className='pick'; b.dataset.surah=id;
      b.dataset.kind=p.surahs.includes(id)?'learned':id===next?'next':'available';
      b.innerHTML=art.lamp(id); b.setAttribute('aria-label',name);b.onclick=()=>choose(id);
      station.append(b,label);return station;
    }));
    $('pick-note').textContent='';trailLine();
  }
  function displaySurah(s){
    selected=s;
    show('lesson');
    $('portrait').innerHTML=art.picture(s.n);$('lesson-title').textContent=s.name_ru;
  }
  async function recall(signal){
    state('recall',media.phrases.recall.ru,'together');
    try{await media.recite(selected.n,ayah,signal)}
    catch(error){
      signal.throwIfAborted();await phrase('network',signal);
      state('recallRetry','Попробуем ещё раз?','retry',true);return;
    }
    picker();
  }
  async function finishDay(signal){
    if(closing)return;
    closing=true;
    $('lanterns').inert=true;
    if(!$('lesson').hidden)state('farewell',media.phrases.enough.ru,'done');
    await phrase('enough',signal);
    if(Object.keys(Progress.read().learned).length)await phrase('show',signal);
    home();
  }
  function checkTime(){
    if(!allowNew || !Progress.finished() || closing || opening || busy || !$('reward').hidden || !$('game').hidden)return;
    if(!$('picker').hidden || (['ready','review','error'].includes(step) && !underway))launch(finishDay);
  }
  function openBook(){
    entryButton=book;
    $('scene-message').hidden=true;world.classList.remove('nur-speaking');
    media.prime(); busy=false;closing=false;opening=true;underway=false;
    session?.abort();session=new AbortController();
    const signal=session.signal;
    allowNew=!Progress.finished(); Progress.checkpoint(allowNew && !document.hidden);
    let ticks=0;
    clearInterval(timer);
    timer=setInterval(()=>{
      if(++ticks%10===0)Progress.checkpoint(allowNew && !document.hidden);
      checkTime();
    },1000);
    world.classList.add('studying');$('actions').inert=true;$('studio').hidden=false;
    $('lanterns').inert=false;
    show(null);
    $('home').focus({preventScroll:true});
    introduction=(async()=>{
      const previous=await Progress.openDay(signal);
      signal.throwIfAborted();
      if(previous){
        const [id,n]=previous.split(':').map(Number),s=surahs.get(id);
        const a=s?.ayahs.find(item=>item.n===n);
        if(a){
          review=true;displaySurah(s);setAyah(a);
          await phrase('greeting',signal);await media.wait(2500,signal);await phrase('bismillah',signal);
          await phrase('recall',signal);await recall(signal);return;
        }
      }
      picker();
      if(!allowNew){
        await phrase('enough',signal);await phrase('tomorrow',signal);
      }else{
        await phrase('greeting',signal);await media.wait(2500,signal);await phrase('bismillah',signal);
        if(!$('picker').hidden)$('pick-note').textContent='';
      }
    })().finally(()=>{if(!signal.aborted)opening=false});
    introduction.catch(error=>{if(!signal.aborted)console.error(error)});
  }
  book.addEventListener('click',openBook);
  nurButton.addEventListener('click',()=>{
    if(world.classList.contains('nur-speaking'))return;
    media.prime();session?.abort();session=new AbortController();
    entryButton=nurButton;allowNew=false;
    const available=HearingGames.available();
    const id=available?'gameHelp':'gameLater';
    world.classList.add('nur-speaking');
    $('scene-message').textContent=media.phrases[id].ru;$('scene-message').hidden=false;
    launch(async signal=>{
      await Promise.all([media.say(id,signal),media.wait(available?750:1800,signal)]);
      signal.throwIfAborted();
      world.classList.remove('nur-speaking');$('scene-message').hidden=true;
      if(!available){session=null;return}
      world.classList.add('studying');$('actions').inert=true;$('studio').hidden=false;
      show(null);$('home').focus({preventScroll:true});
      allowNew=true;Progress.checkpoint(!document.hidden);
      clearInterval(timer);timer=setInterval(()=>Progress.checkpoint(!document.hidden),10000);
      await HearingGames.run('scene',2,signal,show);
      signal.throwIfAborted();home();
    });
  });
  function fillBeads(){
    $('beads').innerHTML=Array.from({length:3},(_,i)=>'<i'+(i<rounds?' class="on"':'')+'></i>').join('');
    $('beads').setAttribute('aria-label','Завершено кругов: '+rounds+' из 3');
    $('beads').hidden=review;
  }
  function state(name,cue,icon,enabled=false){
    step=name;$('lesson').dataset.step=name;
    $('cue').textContent=cue;
    const b=$('main-action');b.disabled=!enabled;b.innerHTML=art.icon(icon);
    b.setAttribute('aria-label',({ready:'Слушать',done:'Я сказал',error:'Повторить',review:'Слушать'})[name]||cue);
    $('review-next').hidden=true;
  }
  function ready(){
    state(review?'review':'ready','Слушай','listen',true);
    if(review && learned.length>1)$('review-next').hidden=false;
  }
  function setAyah(a) {
    ayah=a;rounds=0;underway=false;
    $('lesson').classList.toggle('long-verse',a.text.length>95);
    $('verse-number').textContent='Аят '+a.n+' из '+selected.count;
    $('verse').textContent=a.text;fillBeads();
    state('intro','Слушай','listen');
  }
  function choose(id){
    if($('picker').hidden || closing)return;
    const p=Progress.read(),s=surahs.get(id);
    if(allowNew && Progress.finished(p)){if(!opening)launch(finishDay);return}
    const known=s.ayahs.filter(a=>p.learned[id+':'+a.n]);
    review=Progress.finished(p) || known.length===s.count;
    if(review && !known.length){
      if(!busy)launch(async signal=>{
        busy=true;
        try{await introduction;await phrase('enough',signal);await phrase('tomorrow',signal)}
        finally{if(!signal.aborted)busy=false}
      });
      return;
    }
    // Complete the current farewell before learned-verse playback, even after repeated taps.
    if(busy)return;
    displaySurah(s);learned=known;reviewIndex=0;
    mic=media.microphone(session.signal);
    setAyah(review?known[0]:s.ayahs.find(a=>!p.learned[id+':'+a.n]));
    launch(async signal=>{
      await introduction;signal.throwIfAborted();
      await phrase('listen',signal);ready();
    });
  }
  async function read(signal) {
    const duration=await media.recite(selected.n,ayah,signal);
    media.preload(selected.n,selected.ayahs[ayah.n]);
    return duration;
  }
  async function round(signal){
    state('reading','Слушай','listen');
    try{
      await read(signal);
      await Progress.start(signal);
      signal.throwIfAborted();
      if(review){underway=false;ready();checkTime();return}
      state('together','Теперь вместе','together');
      await phrase('together',signal);
      const duration=await read(signal);
      state('guide','Теперь ты','mic');
      await phrase('yourTurn',signal);
      state('yourTurn','Теперь ты','mic');
      const recording=await mic.take(Math.max(2000,duration*1300));
      signal.throwIfAborted();
      if(recording)media.saveVoice(selected.n+':'+ayah.n,recording);
      state('compare','Слушай','listen');await read(signal);
      if(recording){
        state('echo','Послушай себя','mic');await phrase('hearYou',signal);await media.echo(recording,signal);
      }
      rounds++;fillBeads();
      if(rounds===3)state('done','Я сказал','done',true);
      else {await phrase('listen',signal);ready()}
    }catch(err){
      signal.throwIfAborted();
      state('unavailable',media.phrases.network.ru,'retry');
      await phrase('network',signal);
      state('error','Попробуем ещё раз?','retry',true);
    }
  }
  async function award(signal){
    if(!await Progress.award(selected,ayah,signal)){home();return}
    const p=Progress.read(), full=p.surahs.includes(selected.n);
    show('reward');
    $('reward-title').textContent=media.phrases.star.ru;
    $('reward-note').textContent='';
    const praise=['effort','mashallah','glad'][(Object.keys(p.learned).length-1)%3];
    await Promise.all([media.wait(1300,signal),phrase(praise,signal)]);
    await phrase('star',signal);
    await HearingGames.run('lesson',1,signal,show);
    signal.throwIfAborted();
    if(Progress.finished()){await finishDay(signal);return}
    if(full){
      await phrase('show',signal);home();return;
    }
    show('lesson');setAyah(selected.ayahs.find(a=>!p.learned[selected.n+':'+a.n]));
    await phrase('listen',signal);ready();
  }
  $('main-action').onclick=()=>{
    if(closing)return;
    if(step==='recallRetry'){media.prime();launch(recall);return}
    if(step==='done'){state('award','Твоя звезда','done');launch(award);return}
    if(!['ready','review','error'].includes(step))return;
    if(!underway && allowNew && Progress.finished()){launch(finishDay);return}
    underway=true;media.prime();
    if(!review)mic.request();
    launch(round);
  };
  $('review-next').onclick=()=>{
    reviewIndex=(reviewIndex+1)%learned.length;setAyah(learned[reviewIndex]);ready();
  };
  document.addEventListener('keydown',e=>{if(e.key==='Escape' && !$('studio').hidden && !$('demoPanel').open)home()});
})();
