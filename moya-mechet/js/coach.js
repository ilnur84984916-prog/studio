'use strict';
const Coach = (() => {
  const limits = Object.freeze({smoothMs:50, peakGapMs:120, prominenceDb:4,
    syllableWeight:.65, lengthWeight:.35, childTempo:1.3, maxAttempts:3});
  const levels = new Map([[50,'Мягкий'],[70,'Обычный'],[85,'Строгий'],[0,'Выключено']]);
  function threshold(settings) {
    // По умолчанию мягкий порог: на живом голосе сына оценка ещё не проверена — подстроим по журналу.
    return levels.has(settings?.coachThreshold) ? settings.coachThreshold : 50;
  }
  function parts(surah,ayah) {
    const key=surah+':'+ayah;
    return Content.parts[key].map((p,i)=>({ayah,part:i+1,
      expectedSyllables:Content.syllables[key+':'+(i+1)],referenceMs:Math.round((p.to-p.from)*1000)}));
  }
  function targets(kind,surah,ayah,part) {
    if(kind==='exam' && surah)
      return Content.surahs.find(s=>s.n===surah).ayahs.flatMap(a=>parts(surah,a.n));
    if(!ayah || !['part','whole'].includes(kind))return [];
    const rows=parts(surah,ayah);
    return part?[rows[part-1]].filter(Boolean):rows;
  }
  function score(peaks,expected,speechMs,referenceMs) {
    return Math.round(100*(limits.syllableWeight*Math.min(1,peaks/expected)+
      limits.lengthWeight*Math.min(1,speechMs/referenceMs*limits.childTempo)));
  }
  // Шмитт-триггер на сглаженной огибающей: новый подъём возможен после спада.
  function envelope(gateDb) {
    let amplitude=0, rising=true, extreme=-120, lastPeak=-Infinity;
    return (db,dt,t)=>{
      amplitude+=(10**(db/20)-amplitude)*(1-Math.exp(-dt/limits.smoothMs));
      const level=20*Math.log10(Math.max(1e-6,amplitude));
      if(!rising){
        extreme=Math.max(extreme,level);
        if(level>extreme-limits.prominenceDb)return false;
        rising=true;extreme=level;
      }
      extreme=Math.min(extreme,level);
      if(db<gateDb || level<gateDb || level-extreme<limits.prominenceDb || t-lastPeak<limits.peakGapMs)return false;
      rising=false;extreme=level;lastPeak=t;return true;
    };
  }
  function decide(value,gate,attempt,exam) {
    if(gate===0)return 'принято';
    if(value===null)return 'дальше';
    if(value>=gate)return 'принято';
    return exam || attempt>=limits.maxAttempts?'дальше':'повтор';
  }
  // Одна непрерывная экзаменационная запись. Окна привязаны к первой речи
  // и длительностям частей образца, длинное ожидание до начала исключено.
  function examScores(rows,frames,span,gate,available) {
    const reference=rows.reduce((n,r)=>n+r.referenceMs,0);
    const scale=Math.min(limits.childTempo,Math.max(1/limits.childTempo,span/reference));
    let end=0, i=0;
    return rows.map((r,index)=>{
      end+=r.referenceMs*scale;
      const start=end-r.referenceMs*scale;
      let speechMs=0,peaks=0;
      while(i<frames.length){
        const f=frames[i], last=index===rows.length-1, boundary=last?Infinity:end;
        if(f.start>=boundary)break;
        speechMs+=Math.max(0,Math.min(f.end,boundary)-Math.max(f.start,start));
        if(f.peak && f.end>=start && (last || f.end<end))peaks++;
        if(f.end>=boundary)break;
        i++;
      }
      speechMs=Math.round(speechMs);
      const value=available?score(peaks,r.expectedSyllables,speechMs,r.referenceMs):null;
      return {...r,speechMs,peaks,score:value,threshold:gate,decision:decide(value,gate,1,true)};
    });
  }
  return {limits,levels,threshold,targets,score,envelope,decide,examScores};
})();
