'use strict';
const Progress = (() => {
  const key = 'moya-mechet';
  // Лимиты — из настроек родителя: время 10/15/20 мин (по умолчанию 20), новых аятов 1 или 2 (по умолчанию 1).
  const limits = Object.freeze({azanSteps:1});
  // extra — минуты, добавленные родителем сегодня («+10 минут», 19.12); total — всё время на сегодня.
  function lim(p=read()){const s=p.settings||{};const minutes=[10,15,20].includes(s.minutes)?s.minutes:20;
    const extra=p.extra?.date===today() && Number.isFinite(p.extra.min)?p.extra.min:0;
    return {newAyahs:s.newAyahs===2?2:1,minutes,extra,total:minutes+extra,azanSteps:1}}
  // Урок (Ильнур 23.12: «по камешкам почаще, целиком пореже»): кругов по камешкам 2/3/4 (по умолчанию 3),
  // после них один круг целиком. wholeEach — как было раньше: целиком после камешков в каждом круге.
  function stoneRounds(p=read()){const n=p.settings?.stoneRounds;return [2,3,4].includes(n)?n:3}
  const totalRounds=(p=read())=>stoneRounds(p)+1;
  const wholeEach=(p=read())=>!!p.settings?.wholeEach;
  // Разминка перед новым аятом: выученные аяты суры по разу целиком (по умолчанию включена), раз в день.
  const warmOn=(p=read())=>p.settings?.warmup!==false;
  const warmDone=(id,p=read())=>p.warm?.[id]===today();
  function markWarm(id,signal){return change(signal,(p,date)=>{(p.warm??={})[id]=date;save(p)})}
  // «Что учим» (уголок родителя): выключенные суры пропускаются; новые аяты — сами по порядку или открывает родитель.
  const surahOn=(id,p=read())=>!(Array.isArray(p.settings?.surahsOff) && p.settings.surahsOff.includes(id));
  const manual=(p=read())=>p.settings?.newMode==='manual';
  // Сколько аятов суры открыто сыну: всё, что дальше, не учим и не повторяем (только в режиме «открывает родитель»).
  function openCount(id,p=read()){
    const s=Content.surahs.find(x=>x.n===id);if(!s)return 0;
    if(!manual(p) || isAzan(id))return s.count;
    const n=p.settings?.openAyahs?.[id];
    return Number.isInteger(n)?Math.max(1,Math.min(s.count,n)):1;
  }
  // Шаги азана, включённые родителем (Ильнур 25.12): список номеров. Списка нет — по порядку, один новый шаг в день.
  const azanList=(p=read())=>Array.isArray(p.settings?.azanOpen)?p.settings.azanOpen:null;
  // Открыт ли аят (шаг): у азана — по списку родителя, у сур — всё до openCount.
  function isOpen(id,n,p=read()){
    const list=id===Content.azan?.id?azanList(p):null;
    return list?list.includes(n):n<=openCount(id,p);
  }
  // Выученные аяты суры в пределах открытого.
  function known(id,p=read()){
    const s=Content.surahs.find(x=>x.n===id);
    return s?s.ayahs.filter(a=>isOpen(id,a.n,p) && p.learned[id+':'+a.n]):[];
  }
  // Новый аят суры: первый невыученный среди открытых (или нет такого).
  function nextAyah(id,p=read()){
    const s=Content.surahs.find(x=>x.n===id);
    return s?.ayahs.find(a=>isOpen(id,a.n,p) && !p.learned[id+':'+a.n]) || null;
  }
  // Сура готова к экзамену: выучена вся и вся открыта.
  function examDue(id,p=read()){
    const s=Content.surahs.find(x=>x.n===id);
    return !!s && openCount(id,p)===s.count && s.ayahs.every(a=>p.learned[id+':'+a.n]);
  }
  const empty = () => ({v:1, learned:{}, surahs:[], lessonDay:'', daily:{date:'', count:0}});
  function today() {
    const d = new Date();
    return [d.getFullYear(), String(d.getMonth()+1).padStart(2,'0'), String(d.getDate()).padStart(2,'0')].join('-');
  }
  let memory = empty(), volatile = false;
  function read() {
    if(volatile){applyParts(memory);return memory}
    try {
      const value = JSON.parse(localStorage.getItem(key));
      if (value?.v === 1 && value.learned && typeof value.learned === 'object' && Array.isArray(value.surahs)) memory = value;
    } catch {}
    applyParts(memory);
    return memory;
  }
  // Мелкие части (уголок родителя «Части аята · мелкие», Ильнур 19.12): по одному слову, коротенькие — парой.
  // Подменяем части и слоги аятов в Content на месте — урок, тренер, игры и экзамен берут их оттуда.
  let fineApplied=false, partsBase=null;
  function applyParts(p){
    const fine=!!p?.settings?.fineParts;
    if(fine===fineApplied || typeof Content==='undefined' || !Content.partsFine)return;
    const syl=k=>{const out=[];for(let i=1;Content.syllables[k+':'+i]!==undefined;i++)out.push(k+':'+i);return out};
    if(!partsBase){
      partsBase={parts:{},syllables:{}};
      for(const k of Object.keys(Content.partsFine)){
        partsBase.parts[k]=Content.parts[k];
        for(const sk of syl(k))partsBase.syllables[sk]=Content.syllables[sk];
      }
    }
    for(const k of Object.keys(Content.partsFine)){
      for(const sk of syl(k))delete Content.syllables[sk];
      const rows=fine?Content.partsFine[k]:partsBase.parts[k];
      Content.parts[k]=rows;
      rows.forEach((_,i)=>{const sk=k+':'+(i+1);Content.syllables[sk]=(fine?Content.syllablesFine:partsBase.syllables)[sk]});
    }
    fineApplied=fine;
  }
  function save(p) {
    memory = p;
    try { localStorage.setItem(key,JSON.stringify(p)); } catch { volatile=true; }
    try { if(typeof Sync!=='undefined')Sync.changed(); } catch {}
  }
  // Общий прогресс на устройствах (sync.js): снимок для хранилища и слияние чужих снимков.
  const shared=['learned','surahs','exams','examAt','examTakes','active','settings','settingsAt',
    'bonusDay','bonusUsed','lessonDay','bookDay','transcription','games','partial','extra','warm'];
  function snapshot(){
    const p=read(), out={v:1};
    for(const k of shared)if(p[k]!==undefined)out[k]=p[k];
    return JSON.parse(JSON.stringify(out));
  }
  function mergeInto(p,r){
    let changed=false;
    for(const [k,d] of Object.entries(r.learned||{})){
      if(typeof d==='string' && (!p.learned[k] || d<p.learned[k])){p.learned[k]=d;changed=true}
    }
    p.exams??={};p.examAt??={};p.examTakes??={};
    for(const [id,status] of Object.entries(r.exams||{})){
      const at=r.examAt?.[id]||0, mine=p.exams[id];
      if(mine==='passed' || mine===status && (p.examAt[id]||0)>=at)continue;
      if(status==='passed' || at>(p.examAt[id]||0)){
        p.exams[id]=status;p.examAt[id]=at;
        if(r.examTakes?.[id])p.examTakes[id]=r.examTakes[id];
        changed=true;
      }
    }
    for(const id of r.surahs||[])if(!p.surahs.includes(id)){p.surahs.push(id);changed=true}
    if(r.settings && (r.settingsAt||0)>(p.settingsAt||0)){p.settings={...r.settings};p.settingsAt=r.settingsAt;changed=true}
    for(const k of ['bonusDay','bonusUsed','lessonDay','bookDay']){
      if(typeof r[k]==='string' && (!p[k] || r[k]>p[k])){p[k]=r[k];changed=true}
    }
    for(const [id,v] of Object.entries(r.transcription||{})){
      if(v?.проверено && !p.transcription?.[id]?.проверено){(p.transcription??={})[id]={проверено:true};changed=true}
    }
    if(!p.active && r.active && p.exams[r.active]!=='passed'){p.active=r.active;changed=true}
    const e=r.extra;
    if(typeof e?.date==='string' && Number.isFinite(e.min) && (!p.extra || e.date>p.extra.date || e.date===p.extra.date && e.min>p.extra.min)){
      p.extra={date:e.date,min:e.min};changed=true;
    }
    for(const [id,d] of Object.entries(r.warm||{})){
      if(typeof d==='string' && (!p.warm?.[id] || d>p.warm[id])){(p.warm??={})[id]=d;changed=true}
    }
    for(const [k,n] of Object.entries(r.partial||{})){
      if(!p.learned[k] && Number.isInteger(n) && n>(p.partial?.[k]||0)){(p.partial??={})[k]=n;changed=true}
    }
    return changed;
  }
  function mergeRemote(records){
    return change(new AbortController().signal,p=>{
      let changed=false;
      for(const r of records)changed=mergeInto(p,r)||changed;
      if(changed){p.daily={date:today(),count:count(p)};save(p)}
      return changed;
    });
  }
  const count = (p,date=today()) => Object.values(p.learned).filter(d=>d===date).length;
  function change(signal,mutate) {
    const run=()=>{signal.throwIfAborted();return mutate(read(),today())};
    // Two open lessons must not award the same verse or cross the daily limit together.
    return navigator.locks ? navigator.locks.request(key,{signal},run) : run();
  }
  function start(signal) {
    return change(signal,(p,date)=>{
      if(p.lessonDay===date)return;
      p.lessonDay=date;
      p.daily={date,count:count(p,date)};
      save(p);
    });
  }
  // Азан — отдельная дорожка (минарет): не больше 1 нового шага в день, всего новых в день — 2 (аяты + шаги).
  // Минарет: азан (900) и икамат (901 ханафитский / 902 шафиитский) — одна дорожка по лимиту.
  const isAzan=id=>id===Content.azan?.id || Object.values(Content.azan?.iqamaIds||{}).includes(id);
  const iqamaId=(p=read())=>Content.azan.iqamaIds[p.settings?.madhab==='шафиитский'?'шафиитский':'ханафитский'];
  const azanToday=(p,date=today())=>Object.entries(p.learned).filter(([k,d])=>d===date && isAzan(Number(k.split(':')[0]))).length;
  // Шаги включает родитель — дневного лимита у азана нет: сколько включил, столько и учим.
  function azanDone(p=read(),id=Content.azan.id){
    if(id===Content.azan.id && azanList(p))return false;
    return azanToday(p)>=limits.azanSteps && !bonus(p);
  }
  const countAyahs=(p,date=today())=>Object.entries(p.learned).filter(([k,d])=>d===date && !isAzan(Number(k.split(':')[0]))).length;
  // Новые аяты на сегодня кончились (повторять можно до конца времени).
  function newDone(p=read()){return countAyahs(p)>=lim(p).newAyahs && !bonus(p)}
  function trackCurrent(id,p=read()){
    if(!isAzan(id))return current(p);
    if(p.exams?.[id]==='passed')return null;
    // Что учим на минарете — выбирает папа (Ильнур 23.12): азан (по умолчанию) или икамат.
    const iqamaFirst=p.settings?.minaret==='iqama';
    if(id===Content.azan.id)return iqamaFirst?null:id;
    if(id!==iqamaId(p))return null;
    // Икамат — сразу, если выбран; иначе после экзамена азана.
    return iqamaFirst || p.exams?.[Content.azan.id]==='passed'?id:null;
  }
  function award(surah,ayah,signal,startedOnBonus=atLimit()) {
    return change(signal,(p,date)=>{
      const id=surah.n+':'+ayah.n, azan=isAzan(surah.n);
      // startedOnBonus — про лимит аятов; к азану не относится (25.12: выучил аят — звезда за шаг азана пропадала).
      if(azan)startedOnBonus=false;
      const L=lim(p), chosen=surah.n===Content.azan.id && !!azanList(p);
      const over=chosen?false:azan?azanToday(p,date)>=L.azanSteps:countAyahs(p,date)>=L.newAyahs;
      if(p.learned[id] || trackCurrent(surah.n,p)!==surah.n || !isOpen(surah.n,ayah.n,p) || (over && !bonus(p)))return false;
      if (startedOnBonus && !bonus(p))return false;
      if (bonus(p) && (over || startedOnBonus)) p.bonusUsed=date;
      if(!azan)p.active=surah.n;
      p.learned[id]=date;if(p.partial)delete p.partial[id];
      p.lessonDay=date;
      p.daily={date,count:count(p,date)};
      save(p);
      return true;
    });
  }
  function openDay(signal) {
    return change(signal,(p,date)=>{
      if(p.bookDay===date)return null;
      const entries=Object.entries(p.learned).filter(([,day])=>day<date);
      const previous=[p.bookDay,p.lessonDay,...entries.map(([,day])=>day)]
        .filter(day=>day && day<date).sort().pop();
      // v1 stores dates. Insertion order preserves the award order within each day.
      const found=entries.reverse().find(([,day])=>day===previous)?.[0] || null;
      // Есть что вспомнить — день отметит markDay, когда аят прозвучит (20.12: открыли и сразу закрыли — не теряем).
      if(!found){p.bookDay=date;save(p)}
      return found;
    });
  }
  function markDay(signal){
    return change(signal,(p,date)=>{if(p.bookDay!==date){p.bookDay=date;save(p)}});
  }

  // Keep time checkpoints separate so a closing tab cannot overwrite an award.
  const timeKey=key+'-time';
  let since=null, clock={date:'',ms:0,through:0};
  function usage(now) {
    try{clock=JSON.parse(localStorage.getItem(timeKey)) || clock}catch{}
    if(clock.date!==today())clock={date:today(),ms:0,through:0};
    const midnight=new Date(now).setHours(0,0,0,0);
    const extra=since===null?0:Math.max(0,now-Math.max(since,clock.through,midnight));
    return clock.ms+extra;
  }
  function checkpoint(active) {
    const now=Date.now();
    if(since!==null){
      const ms=Math.min(usage(now),lim().total*60000);
      clock={date:today(),ms,through:now};
      try{localStorage.setItem(timeKey,JSON.stringify(clock))}catch{}
    }
    since=active?now:null;
  }
  function limitInfo(){
    const newAyahs=countAyahs(read()),activeMs=usage(Date.now());
    const L=lim();
    return {newAyahs,activeMs,extra:L.extra,countLimit:newAyahs>=L.newAyahs,timeLimit:activeMs>=L.total*60000};
  }
  // atLimit — новые аяты на сегодня уже взяты (новый аят тогда идёт за счёт «ещё одного» от родителя).
  function atLimit(p=read()){return countAyahs(p)>=lim(p).newAyahs}
  // finished — время занятия вышло: «на сегодня хватит».
  function finished(p=read()){return usage(Date.now())>=lim(p).total*60000 && !bonus(p)}
  // Сколько минут занятия осталось сегодня (для уголка родителя).
  function left(p=read()){return Math.max(0,Math.ceil((lim(p).total*60000-usage(Date.now()))/60000))}
  // «+10 минут» от родителя — только на сегодня, общее для ноутбука и телефона.
  function addTime(min,signal){
    return change(signal,(p,date)=>{
      p.extra={date,min:(p.extra?.date===date?p.extra.min:0)+min};save(p);Journal.log('time.added',{min,total:p.extra.min});
    });
  }
  function scene() {
    const p = read();
    const azanId=Content.azan?.id, keys=Object.keys(p.learned);
    const azanSteps=keys.filter(k=>Number(k.split(':')[0])===azanId).length;
    const minaretKeys=keys.filter(k=>isAzan(Number(k.split(':')[0]))).length;
    return {...p, surahs:Object.keys(p.exams || {}).filter(id=>p.exams[id]==='passed').map(Number), ayahs:keys.length-minaretKeys,
      starKeys:keys.filter(k=>!isAzan(Number(k.split(':')[0]))),
      latestStar:Object.entries(p.learned).filter(([k])=>!isAzan(Number(k.split(':')[0]))).reduce((best,e)=>!best || e[1]>=best[1]?e:best,null)?.[0] || null,
      azanSteps, azan:p.exams?.[azanId]==='passed',
      iqama:Object.values(Content.azan.iqamaIds).some(id=>p.exams?.[id]==='passed'), gift:!!p.giftNew, todayDone:p.lessonDay===today()};
  }
  function gameTurn(source, kind, signal) {
    return change(signal, p => {
      p.games ??= {};
      p.games[source] = kind;
      save(p);
    });
  }
  function gameAnswer(correct, signal) {
    return change(signal, p => {
      p.games ??= {};
      const run = p.games.run || 0;
      if (run >= 3) return;
      p.games.run = correct ? run + 1 : 0;
      save(p);
    });
  }
  function current(p=read()) {
    const open=id=>p.exams?.[id]!=='passed' && Content.order.includes(id) && surahOn(id,p);
    const study=p.settings?.study;
    if (study && open(study)) return study;
    if (p.active && open(p.active)) return p.active;
    const known=Object.entries(p.learned).sort((a,b)=>a[1].localeCompare(b[1])).reverse();
    return known.map(([key])=>Number(key.split(':')[0])).filter(id=>!isAzan(id)).find(open) || Content.order.find(open);
  }
  function bonus(p=read()) {return p.bonusDay===today() && p.bonusUsed!==today()}
  function grant(signal) {
    return change(signal,(p,date)=>{
      if(p.bonusDay===date)return;
      p.bonusDay=date;save(p);Journal.log('bonus',{date});
    });
  }
  function setting(key,value,signal) {
    return change(signal,p=>{p.settings??={};p.settings[key]=value;p.settingsAt=Date.now();save(p)});
  }
  function settingsPatch(patch,signal) {
    return change(signal,p=>{p.settings={...(p.settings||{}),...patch};p.settingsAt=Date.now();save(p)});
  }
  function markTranscription(id,checked,signal) {
    return change(signal,p=>{
      p.transcription??={};
      p.transcription[id]={проверено:checked};
      save(p);
    });
  }
  // Последние 20 оценок тренера — для родительского уголка (проценты ребёнку не показываются).
  // Пройденные круги аята сохраняются: сын ушёл посреди аята — вернулся к тому же кругу (отзыв Ильнура 18.12).
  function partial(key,p=read()){return p.learned[key]?0:Math.min(stoneRounds(p),p.partial?.[key]||0)}
  function setPartial(key,rounds,signal){
    return change(signal,p=>{if(p.learned[key])return;p.partial??={};p.partial[key]=rounds;save(p)});
  }
  // Насколько «наполнен» фонарик суры: выученные аяты + круги текущего, от 0 до 1.
  function fill(id,p=read()){
    const s=Content.surahs.find(x=>x.n===id);if(!s)return 0;
    let n=0;for(const a of s.ayahs){const k=id+':'+a.n;n+=p.learned[k]?1:partial(k,p)/totalRounds(p)}
    return Math.min(1,n/s.count);
  }
  // Ярусы фонарика — по одному на аят (шаг): 1 — выучен, 0 — впереди, между — учится сейчас (доля пройденных кругов).
  function tiers(id,p=read()){
    const s=Content.surahs.find(x=>x.n===id);if(!s)return [];
    const next=trackCurrent(id,p)===id?nextAyah(id,p):null;
    return s.ayahs.map(a=>{
      const k=id+':'+a.n;
      if(p.learned[k])return 1;
      return a===next?.25+.5*partial(k,p)/totalRounds(p):0;
    });
  }
  function setGift(value,signal) {
    return change(signal,p=>{p.giftNew=value;save(p)});
  }
  function coachLog(entry,signal) {
    return change(signal,p=>{
      p.coach=[{time:Date.now(),...entry},...(p.coach||[])].slice(0,20);
      save(p);
    });
  }
  function submitExam(id,blob,signal,parts=null) {
    return change(signal,async p=>{
      if(trackCurrent(id,p)!==id || !examDue(id,p))return false;
      const attempt=crypto.randomUUID();
      const scores=parts?parts.map(r=>({ayah:r.ayah,part:r.part,score:r.score,threshold:r.threshold})):null;
      await LessonMedia.saveVoice('exam:'+id,{attempt,blob,scores});
      p.examTakes??={};p.examTakes[id]=attempt;p.exams??={};p.exams[id]='pending';if(!isAzan(id))p.active=id;
      p.examAt??={};p.examAt[id]=Date.now();
      save(p);Journal.log('exam',{surah:id,result:'pending'});
      try{if(typeof Sync!=='undefined')Sync.exam(id,'pending',scores)}catch{}
      return true;
    });
  }
  function gradeExam(id,result,attempt,signal) {
    return change(signal,p=>{
      if(trackCurrent(id,p)!==id || p.exams?.[id]!=='pending' || p.examTakes?.[id]!==attempt)return false;
      p.exams[id]=result;p.examAt??={};p.examAt[id]=Date.now();
      if(result==='passed' && !p.surahs.includes(id))p.surahs.push(id);
      if(!isAzan(id))p.active=result==='passed'?null:id;save(p);Journal.log('exam',{surah:id,result});
      try{if(typeof Sync!=='undefined')Sync.exam(id,result)}catch{}
      return true;
    });
  }
  return {stoneRounds,totalRounds,wholeEach,warmOn,warmDone,markWarm,surahOn,manual,openCount,azanList,isOpen,known,nextAyah,examDue,settingsPatch,tiers,
    markDay,left,addTime,lim,newDone,snapshot,mergeRemote,isAzan,iqamaId,azanDone,trackCurrent,setGift,partial,setPartial,fill,current,limitInfo,atLimit,bonus,grant,setting,markTranscription,coachLog,submitExam,gradeExam,today,limits,read,count,start,award,scene,openDay,checkpoint,finished,gameTurn,gameAnswer};
})();
