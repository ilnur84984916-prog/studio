'use strict';
const Progress = (() => {
  const key = 'moya-mechet';
  const limits = Object.freeze({newAyahs:2, minutes:10});
  const empty = () => ({v:1, learned:{}, surahs:[], lessonDay:'', daily:{date:'', count:0}});
  function today() {
    const d = new Date();
    return [d.getFullYear(), String(d.getMonth()+1).padStart(2,'0'), String(d.getDate()).padStart(2,'0')].join('-');
  }
  let memory = empty(), volatile = false;
  function read() {
    if(volatile)return memory;
    try {
      const value = JSON.parse(localStorage.getItem(key));
      if (value?.v === 1 && value.learned && typeof value.learned === 'object' && Array.isArray(value.surahs)) memory = value;
    } catch {}
    return memory;
  }
  function save(p) {
    memory = p;
    try { localStorage.setItem(key,JSON.stringify(p)); } catch { volatile=true; }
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
  function award(surah,ayah,signal) {
    return change(signal,(p,date)=>{
      const id=surah.n+':'+ayah.n;
      if(p.learned[id] || count(p,date)>=limits.newAyahs)return false;
      p.learned[id]=date;
      if(surah.ayahs.every(a=>p.learned[surah.n+':'+a.n]) && !p.surahs.includes(surah.n))p.surahs.push(surah.n);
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
      p.bookDay=date;
      save(p);
      // v1 stores dates. Insertion order preserves the award order within each day.
      return entries.reverse().find(([,day])=>day===previous)?.[0] || null;
    });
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
      const ms=Math.min(usage(now),limits.minutes*60000);
      clock={date:today(),ms,through:now};
      try{localStorage.setItem(timeKey,JSON.stringify(clock))}catch{}
    }
    since=active?now:null;
  }
  function finished(p=read()) {
    return count(p)>=limits.newAyahs || usage(Date.now())>=limits.minutes*60000;
  }
  function scene() {
    const p = read();
    return {...p, ayahs:Object.keys(p.learned).length, todayDone:p.lessonDay===today()};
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
  return {limits,read,count,start,award,scene,openDay,checkpoint,finished,gameTurn,gameAnswer};
})();
