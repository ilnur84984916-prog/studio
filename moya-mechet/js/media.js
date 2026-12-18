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
  async function say(id,signal) {
    signal.throwIfAborted();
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
      let lastTime=-1,lastMove=performance.now(),settled=false,started=false;
      const events=new AbortController(), options={signal:events.signal};
      const duration=()=>end?end-from:audio.duration;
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
      function begin(){if(started)return;started=true;audio.currentTime=from;resume()}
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
  function part(s,a,range,signal,preview=false) {
    return play(urls(s,a)[0],range.to+.06,signal,range.from,preview?new Audio():player);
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
    if(!navigator.onLine) throw new Error('offline');
    const id=s+':'+a.n, sources=urls(s,a), first=preferred.get(id)??0;
    for(const i of [first,...[0,1,2].filter(k=>k!==first)]) {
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
  return {wait,say,prime,preload,recite,part,loadVoice,saveVoice,echo,phrases,pause,now,changes,get paused(){return paused}};
})();
