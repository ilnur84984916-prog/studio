'use strict';
const Progress = (() => {
  const key = 'moya-mechet';
  const dailyLimit = 2;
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
      if(p.learned[id] || count(p,date)>=dailyLimit)return false;
      p.learned[id]=date;
      if(surah.ayahs.every(a=>p.learned[surah.n+':'+a.n]) && !p.surahs.includes(surah.n))p.surahs.push(surah.n);
      p.lessonDay=date;
      p.daily={date,count:count(p,date)};
      save(p);
      return true;
    });
  }
  function scene() {
    const p = read();
    return {...p, ayahs:Object.keys(p.learned).length, todayDone:p.lessonDay===today()};
  }
  return {dailyLimit,read,count,start,award,scene};
})();
