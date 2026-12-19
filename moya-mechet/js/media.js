'use strict';
const LessonMedia = (() => {
  const player = new Audio();
  player.preload = 'auto';
  const aborted = () => new DOMException('Урок закрыт','AbortError');
  const changes = new EventTarget();
  let paused=false, frozenAt=0, excluded=0;
  const now=()=>(paused?frozenAt:performance.now())-excluded;
  function pause(value) {
    if(paused===value)return;
    if(value)frozenAt=performance.now();
    else excluded+=performance.now()-frozenAt;
    paused=value;
    if(value)synth?.pause();else synth?.resume();
    changes.dispatchEvent(new Event('pause'));
  }
  function wait(ms,signal) {
    signal.throwIfAborted();
    const until=now()+ms;
    return new Promise((resolve,reject)=>{
      function finish(error){clearTimeout(timer);signal.removeEventListener('abort',cancel);error?reject(error):resolve()}
      function tick(){if(!paused && now()>=until)finish();else timer=setTimeout(tick,Math.min(60,Math.max(10,until-now())))}
      function cancel(){finish(aborted())}
      let timer;
      signal.addEventListener('abort',cancel,{once:true});tick();
    });
  }
  const phrases = Object.fromEntries(Content.phrases.map(p=>[p.id,p]));
  const synth = window.speechSynthesis;
  function russianVoice() {
    // A local voice keeps the child's session on the device.
    const voices=(synth?.getVoices()||[]).filter(v=>v.localService && /^ru\b/i.test(v.lang));
    return voices.sort((a,b)=>Number(b.default)-Number(a.default))[0];
  }
  synth?.getVoices();
  // Язык Нура (решение Ильнура 17.12: оба языка, переключатель у родителя). Голос — записи родителя
  // («nur:<язык>:<фраза>»); без записи — русский синтез браузера (татарского синтеза в браузерах нет).
  const lang=()=>{try{return Progress.read().settings?.nurLang==='tt'?'tt':'ru'}catch{return 'ru'}};
  function text(id){const p=phrases[id];return (lang()==='tt' && p.tt)?p.tt:p.ru}
  async function recorded(id){
    for(const key of lang()==='tt'?['nur:tt:'+id,'nur:ru:'+id]:['nur:ru:'+id]){
      try{const v=await loadVoice(key);if(v)return v.blob||v}catch{}
    }
    return null;
  }
  async function say(id,signal) {
    signal.throwIfAborted();
    const own=await recorded(id);
    if(own){
      const url=URL.createObjectURL(own);
      try{await play(url,0,signal,0,new Audio());return}catch(e){signal.throwIfAborted()}finally{URL.revokeObjectURL(url)}
    }
    const voice=russianVoice();
    if(!voice) return wait(450,signal);
    await new Promise((resolve,reject)=>{
      const speech=new SpeechSynthesisUtterance(phrases[id].ru);
      speech.voice=voice; speech.lang=voice.lang; speech.rate=.9;
      const watchdog=new AbortController();
      wait(Math.max(5000,speech.text.length*190),watchdog.signal).then(()=>{synth.cancel();finish()}).catch(()=>{});
      function finish(error) {
        watchdog.abort();
        signal.removeEventListener('abort',cancel);
        speech.onend=speech.onerror=null;
        if(error)reject(error);else resolve();
      }
      function cancel(){finish(aborted());synth.cancel()}
      signal.addEventListener('abort',cancel,{once:true});
      speech.onend=speech.onerror=()=>finish();
      synth.speak(speech);
    });
  }
  function urls(s,a) {
    // Азан — открытая запись (CC0), нарезанная по шагам и лежащая в самом сайте.
    if(s===Content.azan?.id) return [Content.azan.files[a.n]];
    const pad=n=>String(n).padStart(3,'0');
    return [`https://everyayah.com/data/Husary_Muallim_128kbps/${pad(s)}${pad(a.n)}.mp3`,
      ...[128,64].map(rate=>`https://cdn.islamic.network/quran/audio/${rate}/ar.husary/${a.global}.mp3`)];
  }
  let prefetched;
  function preload(s,a) {
    if(!a || !navigator.onLine) return;
    const url=urls(s,a)[0];
    if(prefetched?.href===url) return;
    prefetched?.remove();
    prefetched=Object.assign(document.createElement('link'),{rel:'prefetch',as:'audio',href:url});
    document.head.append(prefetched);
  }
  function play(url,end,signal,from=0,audio=player) {
    signal.throwIfAborted();
    const controlled=audio===player;
    return new Promise((resolve,reject)=>{
      let lastTime=-1,lastMove=performance.now(),settled=false,started=false,t0=performance.now();
      const events=new AbortController(), options={signal:events.signal};
      // У записей MediaRecorder (webm) длительность бывает Infinity — тогда берём прошедшее время.
      const duration=()=>{const d=end?end-from:audio.duration;return Number.isFinite(d)?d:(performance.now()-t0)/1000};
      function finish(error) {
        if(settled)return;
        settled=true;clearInterval(ticker);events.abort();
        signal.removeEventListener('abort',cancel);
        audio.pause();audio.volume=1;
        if(error)reject(error);else resolve(duration());
      }
      function cancel(){finish(aborted())}
      function resume(){
        if(controlled && paused){audio.pause();return}
        if(started)audio.play().catch(e=>{if(!settled && !(controlled && paused) && e.name!=='AbortError')finish(e)});
      }
      function begin(){if(started)return;started=true;t0=performance.now();audio.currentTime=from;resume()}
      signal.addEventListener('abort',cancel,{once:true});
      if(controlled)changes.addEventListener('pause',resume,options);
      audio.addEventListener('ended',()=>finish(),options);
      audio.addEventListener('error',()=>finish(new Error('audio')),options);
      const ticker=setInterval(()=>{
        const t=audio.currentTime;
        if(controlled && paused){lastMove=performance.now();return}
        if(started && end && t>=end)return finish();
        if(started && end)audio.volume=Math.max(0,Math.min(1,(end-t)/.045));
        if(t!==lastTime){lastMove=performance.now();lastTime=t}
        if(performance.now()-lastMove>6500)finish(new Error('audio stalled'));
      },15);
      if(audio.getAttribute('src')===url && !audio.error && audio.readyState>0)begin();
      else {
        audio.addEventListener('loadedmetadata',begin,{...options,once:true});
        audio.src=url;audio.load();
      }
    });
  }
  // Икамат — записи папы по фразам: шаг = запись фразы × повторы, часть = одна запись.
  const iqamaStep=(s,a)=>Content.azan.iqamaTracks?.[s]?.[a.n-1];
  async function iqamaUrl(s,a){
    const st=iqamaStep(s,a), v=await loadVoice('iqama:'+st.phrase).catch(()=>null);
    if(!v)throw new Error('Нет записи икамата');
    return URL.createObjectURL(v.blob||v);
  }
  async function part(s,a,range,signal,preview=false) {
    if(iqamaStep(s,a)){
      const url=await iqamaUrl(s,a);
      try{return await play(url,0,signal,0,preview?new Audio():player)}finally{URL.revokeObjectURL(url)}
    }
    return play(urls(s,a)[0],range.to,signal,range.from,preview?new Audio():player);
  }
  // Unlock the one player on a gesture, before the spoken greeting or a microphone prompt.
  let primed=false;
  function prime() {
    if(primed)return;
    primed=true;
    player.src='data:audio/wav;base64,UklGRigAAABXQVZFZm10IBAAAAABAAEAgD4AAAB9AAACABAAZGF0YQQAAAAAAAAA';
    player.play().catch(()=>{primed=false});
  }
  const preferred = new Map();
  async function recite(s,a,signal) {
    const step=iqamaStep(s,a);
    if(step){
      const url=await iqamaUrl(s,a);let total=0;
      try{for(let r=0;r<step.repeats;r++)total+=await play(url,0,signal,0)}finally{URL.revokeObjectURL(url)}
      return total;
    }
    const id=s+':'+a.n, sources=urls(s,a), first=preferred.get(id)??0;
    if(!navigator.onLine && /^https:/.test(sources[0])) throw new Error('offline');
    for(const i of [first,...sources.keys()].filter((k,j,all)=>all.indexOf(k)===j)) {
      try {
        const d=await play(sources[i],i===0?Content.parts[id].at(-1).to:0,signal);
        preferred.set(id,i);
        return d;
      } catch(err){signal.throwIfAborted()}
    }
    throw new Error('Чтение недоступно');
  }
  let dbPromise;
  function database() {
    if(!dbPromise) dbPromise=new Promise((resolve,reject)=>{
      const req=indexedDB.open('moya-mechet-voice',1);
      req.onupgradeneeded=()=>req.result.createObjectStore('lastByAyah');
      req.onerror=()=>reject(req.error);
      req.onsuccess=()=>{req.result.onversionchange=()=>{req.result.close();dbPromise=null};resolve(req.result)};
    }).catch(e=>{dbPromise=null;throw e});
    return dbPromise;
  }
  async function saveVoice(id,blob) {
    const db=await database();
    await new Promise((resolve,reject)=>{
      const tx=db.transaction('lastByAyah','readwrite');
      tx.objectStore('lastByAyah').put(blob,id);
      tx.oncomplete=resolve;tx.onerror=tx.onabort=()=>reject(tx.error);
    });
  }
  async function loadVoice(id) {
    const db=await database();
    return new Promise((resolve,reject)=>{
      const req=db.transaction('lastByAyah').objectStore('lastByAyah').get(id);
      req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
    });
  }
  async function echo(blob,signal,strict=false) {
    const url=URL.createObjectURL(blob);
    try {await play(url,0,signal)} catch(e){signal.throwIfAborted();if(strict)throw e} finally {URL.revokeObjectURL(url)}
  }
  async function removeVoice(id) {
    const db=await database();
    await new Promise((resolve,reject)=>{
      const tx=db.transaction('lastByAyah','readwrite');tx.objectStore('lastByAyah').delete(id);
      tx.oncomplete=resolve;tx.onerror=tx.onabort=()=>reject(tx.error);
    });
  }
  async function blobSeconds(blob){
    const ctx=new (window.OfflineAudioContext||window.webkitOfflineAudioContext)(1,1,44100);
    const buf=await ctx.decodeAudioData(await blob.arrayBuffer());
    return buf.duration;
  }
  // Длительности частей икамата — по настоящим записям папы (для тренера и игр).
  const iqamaSeconds={};
  async function refreshIqama(){
    for(const phrase of Content.azan.iqamaPhrases||[]){
      try{
        const v=await loadVoice('iqama:'+phrase);
        if(v)iqamaSeconds[phrase]=await blobSeconds(v.blob||v);else delete iqamaSeconds[phrase];
      }catch{delete iqamaSeconds[phrase]}
    }
    for(const [tid,steps] of Object.entries(Content.azan.iqamaTracks||{})){
      for(const st of steps){
        const d=iqamaSeconds[st.phrase]||3, key=tid+':'+st.n;
        Content.parts[key]=Content.parts[key].map((p,r)=>({...p,from:+(r*d).toFixed(3),to:+((r+1)*d).toFixed(3)}));
        Content.marks[key]={end_s:+(d*st.repeats).toFixed(3)};
      }
    }
    return {...iqamaSeconds};
  }
  function iqamaReady(tid){
    return (Content.azan.iqamaTracks?.[tid]||[]).every(st=>iqamaSeconds[st.phrase]);
  }
  refreshIqama().catch(()=>{});
  return {wait,say,text,prime,preload,recite,part,loadVoice,saveVoice,removeVoice,echo,phrases,pause,now,changes,
    refreshIqama,iqamaReady,get paused(){return paused}};
})();
