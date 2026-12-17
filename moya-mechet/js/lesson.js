'use strict';
(() => {
  const $ = id => document.getElementById(id);
  const art=LessonArt, media=LessonMedia, world=$('world');
  const surahs=new Map(Content.surahs.map(s=>[s.n,s]));
  const book=document.querySelector('[data-place="book"]');
  let session, introduction, selected, ayah, rounds, mic, review, reviewIndex, learned, step, busy;
  $('home').innerHTML=art.icon('home');
  $('review-next').innerHTML=art.icon('next');
  $('guide-art').innerHTML=$('reward-nur').innerHTML=art.nur;
  $('flying-star').innerHTML=art.reward;
  function show(id){
    for(const name of ['picker','lesson','reward'])$(name).hidden=name!==id;
    $('studio').scrollTop=0;
  }
  function home(){
    session?.abort(); session=null;
    $('studio').hidden=true;
    $('actions').inert=false;
    world.classList.remove('studying');
    window.dispatchEvent(new Event('scene-return'));
    book.focus({preventScroll:true});
  }
  $('home').onclick=home;
  window.addEventListener('pagehide',()=>session?.abort());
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
    try{await media.say(id,signal)}finally{if(!signal.aborted)$('lesson').removeAttribute('data-speaking')}
  }
  function trailLine(){
    if($('picker').hidden)return;
    const rect=$('trail').getBoundingClientRect();
    const points=[...$('lanterns').querySelectorAll('svg')].map(el=>{
      const r=el.getBoundingClientRect();return [r.left-rect.left+r.width/2,r.top-rect.top+5];
    });
    let d='';
    points.forEach(([x,y],i)=>{
      if(!i){d='M'+x+' '+y;return}
      const [px,py]=points[i-1];
      if(Math.abs(x-px)<3 && y-py>50) {
        const bend=px<rect.width/2?-36:36;
        d+=` C${px+bend} ${py+25},${x+bend} ${y-22},${x} ${y}`;
      } else d+=` Q${(px+x)/2} ${(py+y)/2+26} ${x} ${y}`;
    });
    $('thread').querySelector('path').setAttribute('d',d);
  }
  window.addEventListener('resize',trailLine);
  function openBook(){
    media.prime();
    busy=false;
    session?.abort();session=new AbortController();
    const signal=session.signal,p=Progress.read(),next=firstSurahs.find(id=>!p.surahs.includes(id));
    world.classList.add('studying');$('actions').inert=true;$('studio').hidden=false;
    show('picker');
    $('lanterns').replaceChildren(...firstSurahs.map(id=>{
      const b=document.createElement('button'),name=surahs.get(id).name_ru;
      b.type='button'; b.className='pick'; b.dataset.surah=id;
      b.dataset.kind=p.surahs.includes(id)?'learned':id===next?'next':'available';
      b.innerHTML=art.lamp(id)+'<span></span>';b.querySelector('span').textContent=name;
      b.setAttribute('aria-label',name);b.onclick=()=>choose(id);
      return b;
    }));
    $('pick-note').textContent='';trailLine();
    $('home').focus({preventScroll:true});
    introduction=(async()=>{
      if(Progress.count(p)>=Progress.dailyLimit){
        await phrase('enough',signal);await phrase('tomorrow',signal);
      }else{
        await phrase('greeting',signal);await media.wait(2500,signal);await phrase('bismillah',signal);
      }
      if(!$('picker').hidden && Progress.count(Progress.read())<Progress.dailyLimit)$('pick-note').textContent='';
    })();
    introduction.catch(()=>{}); // Home can be pressed during the greeting.
  }
  book.addEventListener('click',openBook);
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
    ayah=a;rounds=0;
    $('verse-number').textContent='Аят '+a.n+' из '+selected.count;
    $('verse').textContent=a.text;fillBeads();
    state('intro','Слушай','listen');
  }
  function choose(id){
    if($('picker').hidden)return;
    const p=Progress.read(),s=surahs.get(id);
    const known=s.ayahs.filter(a=>p.learned[id+':'+a.n]);
    review=Progress.count(p)>=Progress.dailyLimit || known.length===s.count;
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
    selected=s;learned=known;reviewIndex=0;
    show('lesson');
    $('portrait').innerHTML=art.picture(id);$('lesson-title').textContent=s.name_ru;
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
      if(review){ready();return}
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
    const p=Progress.read(), done=Progress.count(p)>=Progress.dailyLimit, full=p.surahs.includes(selected.n);
    show('reward');
    $('reward-title').textContent=media.phrases.star.ru;
    $('reward-note').textContent='';
    const praise=['effort','mashallah','glad'][(Object.keys(p.learned).length-1)%3];
    await Promise.all([media.wait(1300,signal),phrase(praise,signal)]);
    await phrase('star',signal);
    if(done || full) {
      if(done)await phrase('enough',signal);
      await phrase('show',signal);home();return;
    }
    show('lesson');setAyah(selected.ayahs.find(a=>!p.learned[selected.n+':'+a.n]));
    await phrase('listen',signal);ready();
  }
  $('main-action').onclick=()=>{
    if(step==='done'){state('award','Твоя звезда','done');launch(award);return}
    if(!['ready','review','error'].includes(step))return;
    media.prime();
    if(!review)mic.request();
    launch(round);
  };
  $('review-next').onclick=()=>{
    reviewIndex=(reviewIndex+1)%learned.length;setAyah(learned[reviewIndex]);ready();
  };
  document.addEventListener('keydown',e=>{if(e.key==='Escape' && !$('studio').hidden && !$('demoPanel').open)home()});
})();
