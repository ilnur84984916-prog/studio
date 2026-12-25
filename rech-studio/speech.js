/* В памяти остаются только уровни текущего речевого куска и длины интервалов. */
const speechZones = {slow:'медленно', normal:'норма', brisk:'быстровато', fast:'быстро'};
const speechFocus = {
  tempo: {name:'темп', exercise:'ph4e3', cue:'Медленнее', icon:'clock'},
  breath: {name:'вдох', exercise:'ph2e1', cue:'Вдох на паузах', icon:'wave'},
  pauses: {name:'паузы', exercise:'ph2e4', cue:'Паузы на //', icon:'pause'},
  endings: {name:'окончания', exercise:'ph1e3', cue:'Окончания чётче', icon:'mic'}
};
function tempoZone(rate){
  if(rate==null)return '';
  if(rate<2.5)return 'slow';
  if(rate<=5)return 'normal';
  return rate<=6?'brisk':'fast';
}
const formatTempo = n=>n.toFixed(1).replace('.',',');

class PhraseLevels {
  constructor(text){
    this.syllables=(text.match(/[аеёиоуыэюя]/gi)||[]).length;
    this.expected=(text.match(/\/\//g)||[]).length;
    this.time=0; this.start=null; this.last=0; this.segmentStart=null;
    this.pauses=0; this.pauseMs=0; this.breaths=0; this.chunks=0; this.quietEnds=0;
    this.samples=[]; this.gap=[];
  }
  sample(level,loud,dt){
    const from=this.time;
    this.time+=dt;
    if(!loud){
      if(this.segmentStart!==null){
        if(this.time-this.last>=250)this.closeChunk();
        else this.gap.push({level,from,to:this.time});
      }
      return false;
    }
    if(this.segmentStart===null){
      if(this.start===null)this.start=from;
      else {this.pauses++; this.pauseMs+=from-this.last}
      this.segmentStart=from;
      this.breathShown=false;
    }
    for(const interval of this.gap)this.samples.push(interval);
    this.gap.length=0;
    this.samples.push({level,from,to:this.time});
    this.last=this.time;
    if(!this.breathShown && this.last-this.segmentStart>7000){
      this.breathShown=true; this.breaths++; return true;
    }
    return false;
  }
  closeChunk(){
    if(!this.samples.length)return;
    const tailStart=this.last-300;
    let sum=0,tailMs=0,total=0;
    for(const s of this.samples){
      const inTail=Math.max(0,s.to-Math.max(s.from,tailStart));
      sum+=inTail*s.level; tailMs+=inTail; total+=s.to-s.from;
    }
    this.samples.sort((a,b)=>a.level-b.level);
    let elapsed=0;
    const median=this.samples.find(s=>(elapsed+=s.to-s.from)>=total/2).level;
    if(tailMs && sum/tailMs < .35*median)this.quietEnds++;
    this.chunks++; this.samples=[]; this.gap.length=0; this.segmentStart=null;
  }
  finish(){
    if(this.start===null)return null;
    this.closeChunk();
    const ms=this.last-this.start-this.pauseMs;
    if(ms<=0)return null;
    const tempo=this.syllables>=8?this.syllables*1000/ms:null;
    // «Тихие окончания» по громкости отключены (24.12): у дикторской речи конец фразы затихает
    // так же (конец/середина 0,16–0,6), подсказка срабатывала почти на каждой фразе.
    // Окончания оцениваются в разборе записи по словам, а не здесь.
    return {tempo,zone:tempoZone(tempo),expected:this.expected,found:this.pauses,
      breaths:this.breaths,quietEnds:0,
      pauses:this.expected>=2 && this.pauses<this.expected/2,
      endings:false};
  }
}
function phraseIssue(row){
  if(row.zone==='fast'||row.zone==='brisk')return 'tempo';
  if(row.breaths)return 'breath';
  if(row.pauses)return 'pauses';
  if(row.endings)return 'endings';
  return '';
}
function summarizeSpeech(rows){
  const rates=rows.map(r=>r.tempo).filter(n=>n!==null);
  const sum=f=>rows.reduce((n,r)=>n+f(r),0);
  const expected=sum(r=>r.expected);
  return {phrases:rows.length,tempo:rates.length?rates.reduce((a,b)=>a+b,0)/rates.length:null,
    pausePercent:expected?Math.round(100*sum(r=>Math.min(r.found,r.expected))/expected):null,
    breaths:sum(r=>r.breaths),quietEnds:sum(r=>r.quietEnds),
    issues:{tempo:sum(r=>Number(['fast','brisk'].includes(r.zone))),breath:sum(r=>Number(r.breaths>0)),
      pauses:sum(r=>Number(r.pauses)),endings:sum(r=>Number(r.endings))}};
}
function speechHistory(){
  return Object.values(store.get('speechDays',{})).flat().sort((a,b)=>a.time-b.time);
}
function focusFrom(history){
  const recent=history.slice(-3);
  const score=key=>recent.reduce((n,r)=>n+r.issues[key]/r.phrases,0);
  // «endings» в старых записях истории — ложные срабатывания, в фокус не берём.
  return Object.keys(speechFocus).filter(k=>k!=='endings' && score(k)>0).sort((a,b)=>score(b)-score(a))[0];
}
function plannedFocus(){
  return setup.analysis && setup.mode==='voice' && speechFocus[focusFrom(speechHistory())];
}
function renderSpeechHome(){
  const history=speechHistory(),last=history.at(-1),prev=history.at(-2);
  const focus=plannedFocus();
  const line=$('speechHome');
  const redoN=setup.redo?redoList.length:0;
  line.hidden=!setup.analysis || (!redoN && (!last || (last.tempo==null && !focus)));
  if(line.hidden)return;
  const direction=prev?.tempo!=null && last?.tempo!=null?Math.sign(Number(last.tempo.toFixed(1))-Number(prev.tempo.toFixed(1))):0;
  $('homeTempo').textContent=last?.tempo!=null?'Темп: '+formatTempo(last.tempo)+' · '+speechZones[tempoZone(last.tempo)]+(direction<0?' ↓':direction>0?' ↑':''):'';
  $('homeFocus').textContent=focus?'Сегодня фокус: '+focus.name:'';
  $('homeRedo').textContent=redoN?'Работа над ошибками: '+redoN:'';
}
let speechHintTimer, lastSlower=-Infinity;
function clearSpeechHint(resetZone=false){
  clearTimeout(speechHintTimer);
  const ring=$('listening');
  ring.classList.remove('has-hint','good');
  if(session && here().breath)ring.hidden=true;
  $('speechHint').replaceChildren();
  $('speechHint').removeAttribute('aria-label');
  if(resetZone)delete ring.dataset.zone;
}
function showSpeechHint(issue,live=false){
  clearSpeechHint();
  const ring=$('listening');
  if(!live && (!setup.afterHints || (!issue && ring.dataset.zone!=='normal')))return;
  ring.hidden=false;
  const cue=$('speechHint');
  if(issue){
    cue.innerHTML=icon(speechFocus[issue].icon);
    cue.append(live?'Вдох на паузе':speechFocus[issue].cue);
  }else{
    ring.classList.add('good');
    cue.setAttribute('aria-label','Хорошо');
  }
  void cue.offsetWidth;
  ring.classList.add('has-hint');
  speechHintTimer=setTimeout(()=>clearSpeechHint(),issue?2500:1100);
}
function renderSpeechResult(){
  const rows=Object.values(session.speechRows);
  const card=$('speechResult');
  card.hidden=!setup.analysis || !rows.length;
  if(card.hidden)return;
  const s=summarizeSpeech(rows),history=speechHistory(),prev=history.at(-1);
  const days=store.get('speechDays',{}), time=Date.now(),date=dayKey(time);
  (days[date]??=[]).push({...s,time});
  store.set('speechDays',days);
  $('resultTempo').textContent=s.tempo===null?'—':formatTempo(s.tempo);
  $('tempoUnit').textContent=s.tempo===null?'мало слогов':'слога/с · '+speechZones[tempoZone(s.tempo)];
  const marker=$('tempoMarker');
  marker.hidden=s.tempo===null;
  if(!marker.hidden)marker.style.left=Math.max(1,Math.min(99,s.tempo/7.5*100))+'%';
  $('pauseScore').textContent=s.pausePercent===null?'нет меток //':s.pausePercent+' %';
  $('breathScore').textContent=s.breaths;
  const comparison=$('tempoCompare');
  comparison.hidden=s.tempo===null || prev?.tempo==null;
  if(!comparison.hidden){
    const dist=n=>Math.max(0,2.5-n,n-5);
    comparison.textContent='Темп: '+formatTempo(prev.tempo)+' → '+formatTempo(s.tempo)+(dist(s.tempo)<dist(prev.tempo)?', ближе к норме':', слога/с');
  }
  const advice={
    tempo:'Перед длинной фразой выбери спокойный темп. После // начни следующий кусок чуть медленнее.',
    breath:'На ближайшей // оставь себе время на спокойный вдох.',
    pauses:'На // дай мысли прозвучать. Помолчи немного, прежде чем продолжать.',
    endings:'Донеси последнее слово до точки. Попробуй сказать его так же ясно, как первое.'
  };
  const tips=Object.keys(advice).filter(k=>s.issues[k]).sort((a,b)=>s.issues[b]-s.issues[a]).slice(0,3).map(k=>advice[k]);
  if(s.tempo!==null && s.tempo<2.5 && tips.length<3)tips.unshift('Попробуй связать слова внутри одной мысли и читать чуть быстрее.');
  if(tips.length<2 && !s.issues.tempo && tempoZone(s.tempo)!=='slow')tips.push('Сохрани удобный ритм и выдели голосом главное слово следующей фразы.');
  if(tips.length<2)tips.push('Перед началом следующей фразы сделай короткий спокойный вдох.');
  $('speechTips').replaceChildren(...tips.map(t=>{const li=document.createElement('li');li.textContent=t;return li}));
}
