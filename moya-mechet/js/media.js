'use strict';
const LessonMedia = (() => {
  const player = new Audio();
  player.preload = 'auto';
  const aborted = () => new DOMException('Урок закрыт','AbortError');
  function wait(ms,signal) {
    signal.throwIfAborted();
    return new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>{signal.removeEventListener('abort',cancel);resolve()},ms);
      function cancel(){clearTimeout(timer);reject(aborted())}
      signal.addEventListener('abort',cancel,{once:true});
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
      const timer=setTimeout(()=>{synth.cancel();finish()},Math.max(5000,speech.text.length*190));
      function finish(error) {
        clearTimeout(timer);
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
  function play(url,end,signal) {
    signal.throwIfAborted();
    return new Promise((resolve,reject)=>{
      let lastTime=-1, lastMove=performance.now(), settled=false;
      const events=new AbortController();
      function finish(error) {
        if(settled)return;
        settled=true;
        const seconds=end || player.duration || player.currentTime;
        clearInterval(ticker);
        signal.removeEventListener('abort',cancel);
        events.abort();
        player.pause();
        if(error)reject(error);else resolve(seconds);
      }
      function cancel(){finish(aborted())}
      signal.addEventListener('abort',cancel,{once:true});
      player.addEventListener('ended',()=>finish(),{signal:events.signal});
      player.addEventListener('error',()=>finish(new Error('audio')),{signal:events.signal});
      const ticker=setInterval(()=>{
        const t=player.currentTime;
        if(end && t>=end) return finish();
        if(t!==lastTime){lastMove=performance.now();lastTime=t}
        if(performance.now()-lastMove>6500)finish(new Error('audio stalled'));
      },30);
      if(player.getAttribute('src')===url && !player.error && player.readyState>0) player.currentTime=0;
      else {player.src=url;player.load()}
      player.play().catch(e=>finish(e));
    });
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
        const d=await play(sources[i],i===0?Content.marks[id].end_s:0,signal);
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
    try {
      const db=await database();
      const tx=db.transaction('lastByAyah','readwrite');
      tx.objectStore('lastByAyah').put(blob,id);
    } catch { /* Listening to the fresh recording still works without storage. */ }
  }
  function microphone(signal) {
    let stream,requested=false;
    signal.addEventListener('abort',()=>stream?.getTracks().forEach(t=>t.stop()),{once:true});
    return {
      request(){
        if(requested || !navigator.mediaDevices?.getUserMedia || !window.MediaRecorder)return;
        requested=true;
        navigator.mediaDevices.getUserMedia({audio:true}).then(s=>{
          if(signal.aborted){s.getTracks().forEach(t=>t.stop());return}
          stream=s; stream.getAudioTracks().forEach(t=>{t.enabled=false});
        }).catch(()=>{});
      },
      async take(ms) {
        signal.throwIfAborted();
        let recorder,stopped;
        if(stream?.active) {
          try {
            recorder=new MediaRecorder(stream);
            const chunks=[];
            stopped=new Promise(resolve=>{
              recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};
              recorder.onstop=()=>resolve(chunks.length?new Blob(chunks,{type:recorder.mimeType}):null);
              recorder.onerror=()=>resolve(null);
            });
            stream.getAudioTracks().forEach(t=>{t.enabled=true});
            recorder.start();
          } catch {recorder=null}
        }
        try {await wait(ms,signal)}
        finally {
          if(recorder?.state==='recording')recorder.stop();
          stream?.getAudioTracks().forEach(t=>{t.enabled=false});
        }
        return recorder ? await stopped : null;
      }
    };
  }
  async function echo(blob,signal) {
    const url=URL.createObjectURL(blob);
    try {await play(url,0,signal)} catch {signal.throwIfAborted()} finally {URL.revokeObjectURL(url)}
  }
  return {wait,say,prime,preload,recite,microphone,saveVoice,echo,phrases};
})();
