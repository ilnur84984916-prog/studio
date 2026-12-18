'use strict';
const ParentCorner=(()=>{
  const $=id=>document.getElementById(id);
  const panel=$('parent-dialog'),buttons=$('parent-buttons'), title=$('parent-title'),note=$('parent-note');
  let session, holdTimer, reviewingExam;
  function clear(){buttons.replaceChildren();note.textContent=''}
  function button(label,fn){
    const b=document.createElement('button');b.type='button';b.textContent=label;
    b.onclick=async()=>{
      if(buttons.inert)return;
      const signal=session.signal;buttons.inert=true;
      try{await fn()}catch{if(!signal.aborted)note.textContent='Не удалось сохранить. Попробуйте ещё раз.'}
      finally{if(!signal.aborted)buttons.inert=false}
    };
    buttons.append(b);return b;
  }
  async function settings(){
    const signal=session.signal;
    clear();title.textContent='Родительский уголок';
    const p=Progress.read(), id=Progress.current(p), options=p.settings||{};
    button('Вместе с папой · '+(options.withDad?'да':'нет'),async()=>{
      await Progress.setting('withDad',!options.withDad,signal);settings();
    });
    button('Ожидание · '+(options.longWait?'длинное':'обычное'),async()=>{
      await Progress.setting('longWait',!options.longWait,signal);settings();
    });
    const used=p.bonusDay===Progress.today();
    button(used?'Ещё один аят разрешён сегодня':'Разрешить ещё один аят сегодня',async()=>{
      await Progress.grant(signal);settings();
    }).disabled=used;
    if(p.exams?.[id]==='pending'){
      const name=Content.surahs.find(s=>s.n===id).name_ru;
      button('Экзамен · '+name,()=>review(id,name));
      if(reviewingExam)review(id,name);
    }
  }
  async function review(id,name){
    const signal=session.signal;
    clear();title.textContent='Экзамен · '+name;
    const attempt=Progress.read().examTakes?.[id];
    let blob;
    try{
      const take=await LessonMedia.loadVoice('exam:'+id);
      if(take?.attempt===attempt)blob=take?.blob || take;
    }catch{}
    if(signal.aborted)return;
    const play=button('▶ Послушать запись',async()=>{
      play.disabled=true;note.textContent='Звучит запись сына…';
      try{
        await LessonMedia.echo(blob,signal,true);
        signal.throwIfAborted();pass.disabled=false;again.disabled=false;note.textContent='Запись прослушана.';
      }catch{if(!signal.aborted)note.textContent='Запись не удалось воспроизвести.'}
      if(!signal.aborted)play.disabled=false;
    });
    const pass=button('Сдал экзамен',()=>grade('passed'));
    const again=button('Ещё потренируемся',()=>grade('practice'));
    pass.disabled=true;again.disabled=!!blob;play.disabled=!blob;
    if(!blob)note.textContent='На этом устройстве записи нет. Можно пройти экзамен ещё раз.';
    async function grade(result){
      play.disabled=pass.disabled=again.disabled=true;
      if(await Progress.gradeExam(id,result,attempt,signal)){
        panel.close();
        window.dispatchEvent(new Event('scene-return'));
        window.dispatchEvent(new CustomEvent('exam-result',{detail:{id,result}}));
      }else{
        reviewingExam=false;await settings();note.textContent='Экзамен изменился в другой вкладке.';
      }
    }
  }
  function gate(openExam){
    if(panel.open)return;
    reviewingExam=openExam;session=new AbortController();buttons.inert=false;LessonMedia.prime();
    clear();title.textContent='Вход для взрослого';
    const a=5+Math.floor(Math.random()*5),b=3+Math.floor(Math.random()*5);
    note.textContent=a+' + '+b+' = ?';
    for(const n of [a+b-1,a+b,a+b+1].sort(()=>Math.random()-.5)){
      button(String(n),()=>{if(n===a+b)settings();else note.textContent='Попробуйте ещё раз. '+a+' + '+b+' = ?'});
    }
    panel.showModal();
  }
  function attachHold(el,openExam=false){
    function stop(){clearTimeout(holdTimer);el.classList.remove('holding')}
    function start(){stop();el.classList.add('holding');holdTimer=setTimeout(()=>{stop();gate(openExam)},2000)}
    el.addEventListener('pointerdown',e=>{if(e.button===0){el.setPointerCapture(e.pointerId);start()}});
    for(const event of ['pointerup','pointercancel','lostpointercapture','blur'])el.addEventListener(event,stop);
    el.addEventListener('keydown',e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();if(!e.repeat)start()}});
    el.addEventListener('keyup',stop);el.addEventListener('contextmenu',e=>e.preventDefault());
  }
  attachHold(document.querySelector('.parent-mark'));
  $('parent-close').onclick=()=>panel.close();
  panel.addEventListener('close',()=>{session?.abort();reviewingExam=false});
  return {attachHold};
})();
