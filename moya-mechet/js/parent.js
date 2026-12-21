'use strict';
const ParentCorner=(()=>{
  const $=id=>document.getElementById(id);
  const panel=$('parent-dialog'),buttons=$('parent-buttons'), title=$('parent-title'),note=$('parent-note');
  let session, holdTimer, reviewingExam;
  function clear(){
    buttons.replaceChildren();note.textContent='';
    panel.querySelectorAll('.coach-hint,.coach-list.exam').forEach(el=>el.remove());
  }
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
    // Сверху — то, что нужно каждый день: экзамен, время, повтор (Ильнур 19.12).
    // Экзамен ждёт папу — у текущей суры и у азана (отдельная дорожка на минарете).
    const pending=[id,Content.azan.id].filter((x,i,all)=>x && all.indexOf(x)===i && p.exams?.[x]==='pending');
    for(const x of pending){
      const name=Content.surahs.find(s=>s.n===x).name_ru;
      button('Экзамен · '+name,()=>review(x,name));
    }
    // «+10 минут» — только сегодня.
    button('Добавить 10 минут · осталось '+Progress.left(p)+' мин',async()=>{
      await Progress.addTime(10,signal);window.dispatchEvent(new Event('time-added'));await settings();
      note.textContent='Добавлено 10 минут на сегодня. Осталось '+Progress.left()+' мин.';
    });
    button('Повторить суру по камешкам',repeatMenu);
    // Лимиты занятия: время 10/15/20 мин, новых аятов в день 1 или 2.
    const L=Progress.lim(p), times=[10,15,20];
    button('Время занятия · '+L.minutes+' мин',async()=>{
      await Progress.setting('minutes',times[(times.indexOf(L.minutes)+1)%times.length],signal);settings();
    });
    button('Новых аятов в день · '+L.newAyahs,async()=>{
      await Progress.setting('newAyahs',L.newAyahs===1?2:1,signal);settings();
    });
    // Части аята: обычные / мелкие (по слову). Подрастёт — переключить обратно (Ильнур 19.12).
    const fine=!!options.fineParts;
    button('Части аята · '+(fine?'мелкие':'обычные'),async()=>{
      await Progress.setting('fineParts',!fine,signal);await settings();
      note.textContent=fine?'Части снова обычные.':'Мелкие части: по одному слову, коротенькие слова — парой. Подрастёт — переключите обратно.';
    });
    const used=p.bonusDay===Progress.today();
    button(used?'Ещё один аят разрешён сегодня':'Разрешить ещё один аят сегодня',async()=>{
      await Progress.grant(signal);settings();
    }).disabled=used;
    button('Вместе с папой · '+(options.withDad?'да':'нет'),async()=>{
      await Progress.setting('withDad',!options.withDad,signal);settings();
    });
    button('Ожидание · '+(options.longWait?'длинное':'обычное'),async()=>{
      await Progress.setting('longWait',!options.longWait,signal);settings();
    });
    const visible=options.showTranscription!==false;
    button('Показывать транскрипцию · '+(visible?'да':'нет'),async()=>{
      await Progress.setting('showTranscription',!visible,signal);
      await settings();
      buttons.querySelector('[aria-pressed]').focus();
    }).setAttribute('aria-pressed',String(visible));
    button('Сверка транскрипции',()=>transcriptionReview(id||Content.order[0]));
    const gate=Coach.threshold(options), steps=[...Coach.levels.keys()];
    button('Тренер · '+Coach.levels.get(gate)+(gate?' '+gate+' %':''),async()=>{
      await Progress.setting('coachThreshold',steps[(steps.indexOf(gate)+1)%steps.length],signal);settings();
    });
    button('Оценки тренера',coachScores);
    // Опыт: распознавание слов на устройстве. Модель (~73 МБ) скачивается один раз, когда опыт включают.
    const strict=!!options.asr;
    button('Строгий тренер (опыт) · '+(strict?'вкл':'выкл'),async()=>{
      await Progress.setting('asr',!strict,signal);await settings();
      if(strict)return;
      note.textContent='Загружаю распознавание (около 73 МБ, один раз)…';
      const seen={};
      try{
        await ASR.load(p=>{
          if(p?.status!=='progress' || !p.total)return;
          seen[p.file]=[p.loaded,p.total];
          const [a,b]=Object.values(seen).reduce(([x,y],[l,t])=>[x+l,y+t],[0,0]);
          if(panel.open)note.textContent='Загружаю распознавание… '+Math.round(100*a/b)+' %';
        });
        if(panel.open)note.textContent='Распознавание готово. Нур сверяет слова ответа сына с текстом (опыт — точность на детском голосе проверим по журналу).';
      }catch{if(panel.open)note.textContent='Не удалось загрузить распознавание. Тренер работает как раньше, по слогам.'}
    });
    const tt=options.nurLang==='tt';
    button('Язык Нура · '+(tt?'татарский':'русский'),async()=>{
      await Progress.setting('nurLang',tt?'ru':'tt',signal);await settings();
      if(!tt)note.textContent='Татарский голос Нура — по вашим записям («Записать голос»). Где записи нет, Нур говорит по-русски.';
    });
    const shafii=options.madhab==='шафиитский';
    button('Мазхаб · '+(shafii?'шафиитский':'ханафитский'),async()=>{
      await Progress.setting('madhab',shafii?'ханафитский':'шафиитский',signal);settings();
    });
    button('Записать голос',voiceMenu);
    if(reviewingExam && pending.length){
      const x=pending.at(-1);review(x,Content.surahs.find(s=>s.n===x).name_ru);
    }
    if(!note.textContent && typeof Sync!=='undefined')note.textContent=Sync.status();
  }
  window.addEventListener('sync-status',()=>{
    if(panel.open && title.textContent==='Родительский уголок' && typeof Sync!=='undefined')note.textContent=Sync.status();
  });
  function scoreList(rows,line){
    const list=document.createElement('ol');list.className='coach-list';
    for(const r of rows){const li=document.createElement('li');li.textContent=line(r);list.append(li)}
    return list;
  }
  // Повтор суры с первого аята по частям (камешкам), по кругу — когда хочет родитель, и после конца времени (Ильнур 19.12).
  function repeatMenu(){
    clear();title.textContent='Повторить по камешкам';
    const p=Progress.read(), learned=s=>s.ayahs.filter(a=>p.learned[s.n+':'+a.n]).length;
    const tracks=Content.surahs.filter(s=>learned(s));
    if(!tracks.length){note.textContent='Выученных аятов пока нет — повторять нечего.';button('Назад',settings);return}
    note.textContent='Сын повторит выученное с первого аята: по камешкам, своя очередь, три круга на аят, потом следующий — и снова по кругу. '+
      'Время занятия повтор не прерывает, новых звёзд в нём нет. Закончить — кнопка «домой». '+
      'Сын и сам может вернуться к выученному аяту стрелкой ◀ в уроке.';
    const label=document.createElement('label'), select=document.createElement('select');
    label.className='surah-field';label.append('Сура',select);buttons.append(label);
    for(const s of tracks)select.add(new Option(s.name_ru+' (выучено '+learned(s)+' из '+s.count+')',s.n));
    const cur=Progress.current(p);
    select.value=String(tracks.some(s=>s.n===cur)?cur:tracks[0].n);
    button('Повторять с 1-го аята',()=>{
      const id=Number(select.value);panel.close();
      window.dispatchEvent(new CustomEvent('repeat-surah',{detail:{id}}));
    });
    button('Назад',settings);select.focus();
  }
  function coachScores(){
    clear();title.textContent='Оценки тренера';
    const rows=Progress.read().coach||[];
    const where=r=>r.surah+':'+r.ayah+(r.part?' · часть '+r.part:' · целиком');
    const value=r=>r.score==null?'—':r.score+' %';
    note.textContent=rows.length?'Последние ответы сына (новые сверху). Порог — '+Coach.threshold(Progress.read().settings)+' %.':'Оценок пока нет.';
    if(rows.length)buttons.append(scoreList(rows,r=>{
      const time=new Date(r.time).toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'});
      return time+' · '+where(r)+' · '+value(r)+(r.source==='слова'?' по словам':'')+' · '+r.decision+(r.attempt>1?' (попытка '+r.attempt+')':'');
    }));
    button('Назад',settings);
  }
  // ---- Запись голоса родителя: фразы Нура (ru/tt), фразы икамата, подарок сыну. Всё хранится на этом устройстве.
  let rec=null;
  function stopRecording(){if(rec?.recorder?.state==='recording')rec.recorder.stop()}
  function voiceMenu(){
    stopRecording();clear();title.textContent='Записать голос';
    note.textContent='Записи остаются на этом устройстве. Говорите спокойно, близко к микрофону.';
    const nur=Content.phrases.map(p=>p.id);
    button('Фразы Нура · русский',()=>recordList('Нур по-русски',nur.map(id=>({key:'nur:ru:'+id,hint:LessonMedia.phrases[id].ru}))));
    button('Фразы Нура · татарский',()=>recordList('Нур по-татарски',nur.map(id=>({key:'nur:tt:'+id,hint:LessonMedia.phrases[id].tt||LessonMedia.phrases[id].ru}))));
    button('Икамат · фразы',()=>recordList('Икамат — каждую фразу один раз',
      Content.azan.iqamaPhrases.map(id=>({key:'iqama:'+id,hint:Content.azan.phrases[id].ru+' — '+Content.azan.phrases[id].ar,max:15}))));
    button('Подарок сыну',()=>recordList('Голосовое послание сыну',[{key:'gift',hint:'Скажите сыну что-нибудь тёплое — до минуты. Он найдёт свёрток на сцене.',max:60}]));
    button('Назад',settings);
  }
  async function recordList(heading,rows){
    stopRecording();clear();title.textContent=heading;
    note.textContent='● — записать, ■ — остановить, ▶ — послушать, ✕ — удалить.';
    const list=document.createElement('div');list.className='rec-list';buttons.append(list);
    for(const row of rows){
      const item=document.createElement('div');item.className='rec-row';
      const hint=document.createElement('p');hint.textContent=row.hint;
      const recB=document.createElement('button'),playB=document.createElement('button'),delB=document.createElement('button');
      for(const b of [recB,playB,delB])b.type='button';
      recB.className='rec';playB.textContent='▶';delB.textContent='✕';
      playB.setAttribute('aria-label','Послушать');delB.setAttribute('aria-label','Удалить');
      async function refresh(){
        const v=await LessonMedia.loadVoice(row.key).catch(()=>null);
        const recording=rec?.key===row.key;
        recB.textContent=recording?'■ Стоп':(v?'● Перезаписать':'● Записать');
        recB.classList.toggle('recording',recording);playB.disabled=delB.disabled=!v||recording;
        item.classList.toggle('done',!!v);
      }
      recB.onclick=async()=>{
        if(rec?.key===row.key){stopRecording();return}
        stopRecording();
        try{
          const stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true}});
          const recorder=new MediaRecorder(stream),chunks=[];
          rec={key:row.key,recorder};
          recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};
          recorder.onstop=async()=>{
            clearTimeout(rec?.timer);stream.getTracks().forEach(t=>t.stop());
            if(rec?.key===row.key)rec=null;
            if(chunks.length){
              await LessonMedia.saveVoice(row.key,{blob:new Blob(chunks,{type:recorder.mimeType}),at:Date.now()});
              if(row.key.startsWith('iqama:'))await LessonMedia.refreshIqama();
              if(row.key==='gift')await Progress.setGift(true,new AbortController().signal);
              Journal.log('voice.recorded',{key:row.key});
            }
            refresh();window.dispatchEvent(new Event('scene-return'));
          };
          recorder.start();rec.timer=setTimeout(()=>stopRecording(),(row.max||12)*1000);refresh();
        }catch{note.textContent='Микрофон недоступен — разрешите доступ в браузере.'}
      };
      playB.onclick=async()=>{
        const v=await LessonMedia.loadVoice(row.key).catch(()=>null);
        if(v)LessonMedia.echo(v.blob||v,session.signal).catch(()=>{});
      };
      delB.onclick=async()=>{
        await LessonMedia.removeVoice(row.key).catch(()=>{});
        if(row.key.startsWith('iqama:'))await LessonMedia.refreshIqama();
        if(row.key==='gift')await Progress.setGift(false,new AbortController().signal);
        refresh();window.dispatchEvent(new Event('scene-return'));
      };
      item.append(hint,recB,playB,delB);list.append(item);refresh();
    }
    button('Назад',voiceMenu);
  }
  panel.addEventListener('close',stopRecording);
  function transcriptionReview(initial){
    clear();title.textContent='Сверка транскрипции';
    const signal=session.signal;
    const label=document.createElement('label'), select=document.createElement('select');
    label.className='surah-field';label.append('Сура',select);buttons.append(label);
    for(const surah of Content.surahs)select.add(new Option(surah.n+' · '+surah.name_ru,surah.n));
    select.value=String(initial);
    const mark=button('Сура сверена',async()=>{
      await Progress.markTranscription(select.value,mark.getAttribute('aria-pressed')!=='true',signal);
      refresh();
    });
    button('Назад',settings);
    function refresh(){
      const id=select.value;
      const verified=Progress.read().transcription?.[id]?.проверено ?? Content.transcription[id].проверено;
      note.textContent=verified?'Сура сверена.':'Транскрипция · черновик';
      mark.textContent='Сура сверена · '+(verified?'да':'нет');
      mark.setAttribute('aria-pressed',String(verified));
    }
    select.onchange=refresh;refresh();select.focus();
  }
  async function review(id,name){
    const signal=session.signal;
    clear();title.textContent='Экзамен · '+name;
    const attempt=Progress.read().examTakes?.[id];
    let blob, scores;
    try{
      const take=await LessonMedia.loadVoice('exam:'+id);
      if(take?.attempt===attempt){blob=take?.blob || take;scores=take?.scores}
    }catch{}
    if(signal.aborted)return;
    if(scores?.length){
      const hint=document.createElement('p');hint.className='coach-hint';
      hint.textContent='Подсказка тренера по частям (решаете вы):';buttons.before(hint);
      const list=scoreList(scores,r=>r.ayah+':'+r.part+' · '+(r.score==null?'—':r.score+' %'));
      list.classList.add('exam');buttons.before(list);
    }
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
  // Подсказка у замка: нажали коротко — «держите 2 секунды» (Ильнур 19.12: «замок не срабатывает»).
  let hint, hintTimer;
  function showHint(el){
    hint??=Object.assign(document.createElement('div'),{className:'hold-hint',role:'status'});
    hint.textContent='Взрослым: держите замок 2 секунды, пока круг не заполнится';
    document.body.append(hint);
    const r=el.getBoundingClientRect(), w=Math.min(260,innerWidth-16);
    hint.style.width=w+'px';hint.style.top=Math.round(r.bottom+6)+'px';
    hint.style.left=Math.round(Math.max(8,Math.min(innerWidth-w-8,r.left+r.width/2-w/2)))+'px';
    hint.hidden=false;clearTimeout(hintTimer);hintTimer=setTimeout(()=>{hint.hidden=true},3500);
  }
  function attachHold(el,openExam=false){
    let pressed=0;
    function stop(){clearTimeout(holdTimer);el.classList.remove('holding')}
    function start(){stop();if(hint)hint.hidden=true;void el.offsetWidth;el.classList.add('holding');pressed=Date.now();holdTimer=setTimeout(()=>{pressed=0;stop();gate(openExam)},2000)}
    function release(){if(pressed && Date.now()-pressed<2000 && !panel.open)showHint(el);pressed=0;stop()}
    el.addEventListener('pointerdown',e=>{if(e.button===0){el.setPointerCapture(e.pointerId);start()}});
    el.addEventListener('pointerup',release);
    for(const event of ['pointercancel','lostpointercapture','blur'])el.addEventListener(event,()=>{if(event!=='lostpointercapture')pressed=0;stop()});
    el.addEventListener('keydown',e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();if(!e.repeat)start()}});
    el.addEventListener('keyup',release);el.addEventListener('contextmenu',e=>e.preventDefault());
  }
  attachHold(document.querySelector('.parent-mark'));
  $('parent-close').onclick=()=>panel.close();
  panel.addEventListener('close',()=>{session?.abort();reviewingExam=false});
  return {attachHold};
})();
