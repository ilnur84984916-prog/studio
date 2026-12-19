'use strict';
const TurnTiming = Object.freeze({
  cue:true, cueMs:150, cueHz:660, cueGain:.045, cueFloor:.0001, cueAttackMs:15,
  lightFloor:.28, lightRangeDb:22, noiseMs:500, tickMs:32,
  fftSize:1024, noiseQuantile:.35, countPauseMs:150, marginDb:12, floorDb:-52, startMs:8000, greetingMs:6000,
  shortSilenceMs:2500, longSilenceMs:1200, half:.5,
  capFactor:3, capExtraMs:3000, longWait:1.5, examWait:2
});

function childMicrophone(signal) {
  const T=TurnTiming, media=LessonMedia;
  let context, stream, analyser, source, samples, requested=false, endTurn;
  function enable(value){stream?.getTracks().forEach(t=>{t.enabled=value})}
  function request(){
    if(requested)return;
    requested=true;
    try {
      context=new (window.AudioContext||window.webkitAudioContext)();
      context.resume().catch(()=>{});
      navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:false}}).then(s=>{
        if(signal.aborted){s.getTracks().forEach(t=>t.stop());return}
        stream=s;enable(false);analyser=context.createAnalyser();analyser.fftSize=T.fftSize;
        samples=new Float32Array(analyser.fftSize);
        source=context.createMediaStreamSource(stream);source.connect(analyser);
      }).catch(()=>{});
    } catch {}
  }
  signal.addEventListener('abort',()=>{
    stream?.getTracks().forEach(t=>t.stop());source?.disconnect();context?.close().catch(()=>{});
  },{once:true});
  function level(){
    if(!analyser)return -120;
    analyser.getFloatTimeDomainData(samples);
    let sum=0;for(const x of samples)sum+=x*x;
    return 10*Math.log10(sum/samples.length+1e-12);
  }
  async function cue(){
    if(!T.cue || !context || context.state!=='running')return;
    const oscillator=context.createOscillator(),gain=context.createGain(),t=context.currentTime;
    oscillator.frequency.value=T.cueHz;gain.gain.setValueAtTime(T.cueFloor,t);
    gain.gain.exponentialRampToValueAtTime(T.cueGain,t+T.cueAttackMs/1000);
    gain.gain.exponentialRampToValueAtTime(T.cueFloor,t+T.cueMs/1000);
    oscillator.connect(gain);gain.connect(context.destination);
    oscillator.onended=()=>{oscillator.disconnect();gain.disconnect()};
    oscillator.start(t);oscillator.stop(t+T.cueMs/1000);
    await media.wait(T.cueMs,signal);
  }
  async function turn({seconds,kind,record=true,attempt=1,onReady,onLevel,surah=null,ayah=null,part=null}) {
    signal.throwIfAborted();
    const sessionId=Journal.sessionId;
    const settings=Progress.read().settings||{}, factor=(settings.longWait?T.longWait:1)*(kind==='exam'?T.examWait:1);
    const manual=!!settings.withDad && !['greeting','intro'].includes(kind);
    const startLimit=(kind==='greeting'?T.greetingMs:T.startMs)*factor;
    const cap=(seconds*1000*T.capFactor+T.capExtraMs)*factor;
    const noise=[], rows=Coach.targets(kind,surah,ayah,part);
    const gate=Coach.threshold(settings), examFrames=[];
    const expected=rows.reduce((sum,r)=>sum+r.expectedSyllables,0);
    const referenceMs=rows.reduce((sum,r)=>sum+r.referenceMs,0);
    let assessment={}, peaks=0;
    let recorder, done, recordingAt, reason, first=null, spoken=0, pauses=0, lastSound, previousSound=false;
    const stopRecording=()=>{if(recorder && recorder.state!=='inactive')recorder.stop()};
    function startRecording(){
      if(recorder || !record || !stream?.active || !window.MediaRecorder)return;
      try{
        const capture=new MediaRecorder(stream);recorder=capture;recordingAt=media.now();
        const chunks=[];
        done=new Promise(resolve=>{
          capture.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};
          capture.onstop=()=>resolve(chunks.length?new Blob(chunks,{type:capture.mimeType}):null);
          capture.onerror=()=>resolve(null);
        });
        recorder.start();
      }catch{recorder=null;done=null}
    }
    function syncPause(){
      enable(!media.paused);
      if(media.paused && recorder?.state==='recording')recorder.pause();
      if(!media.paused && recorder?.state==='paused')recorder.resume();
    }
    media.changes.addEventListener('pause',syncPause);
    let began, examStart;
    try {
      for(let elapsed=0;elapsed<T.noiseMs;elapsed+=T.tickMs){
        enable(!media.paused);await media.wait(T.tickMs,signal);noise.push(level());
      }
      const baseline=noise.sort((a,b)=>a-b)[Math.floor(noise.length*T.noiseQuantile)];
      const threshold=Math.max(T.floorDb,baseline+T.marginDb);
      const detectPeak=Coach.envelope(threshold);
      enable(false);await cue();
      enable(true);began=media.now();let previous=began;
      endTurn=value=>{reason=value};
      if(manual)startRecording();
      onReady();
      while(!reason){
        await media.wait(T.tickMs,signal);
        if(reason)break;
        enable(true);
        const t=media.now(),db=level(),sound=db>=threshold;
        onLevel(sound?Math.min(1,T.lightFloor+(db-threshold)/T.lightRangeDb):0);
        const dt=t-previous;
        const peak=detectPeak(db,dt,t);
        if(peak)peaks++;
        if(sound){
          if(first===null){
            first=t;
            // Keep a manual recording available even if VAD misses the voice.
            // When speech is detected, discard the wait before its first syllable.
            if(manual && recorder){stopRecording();recorder=null}
            startRecording();
          }
          else if(!previousSound && t-lastSound>T.countPauseMs)pauses++;
          if(kind==='exam'){
            examStart??=previous;
            examFrames.push({start:previous-examStart,end:t-examStart,peak});
          }
          lastSound=t;spoken+=dt;
        }
        previousSound=sound;previous=t;
        if((manual && recorder && t-recordingAt>=cap) || (first!==null && t-first>=cap)){
          stopRecording();
          if(!manual)reason='limit';
          else if(first===null){recorder=null;startRecording()}
        }else if(!manual && first===null && t-began>=startLimit)reason='silent';
        else if(!manual && first!==null && !sound){
          const silence=spoken<seconds*1000*T.half?T.shortSilenceMs:T.longSilenceMs;
          if(t-lastSound>=silence*factor)reason='silence';
        }
      }
    } finally {
      endTurn=null;stopRecording();enable(false);onLevel(0);
      media.changes.removeEventListener('pause',syncPause);
      if(expected){
        const available=!!analyser && stream?.active && context?.state==='running';
        const value=available?Coach.score(peaks,expected,spoken,referenceMs):null;
        assessment={expectedSyllables:expected,peaks,referenceMs,score:value,threshold:gate,attempt,
          decision:reason?Coach.decide(value,gate,attempt,kind==='exam'):null};
        if(kind==='exam' && reason){
          if(reason==='silent' && attempt<2)assessment.decision='повтор';
          assessment.parts=Coach.examScores(rows,examFrames,(lastSound-examStart)||0,gate,available);
        }
      }
      if(began!==undefined)Journal.log('turn',{kind,surah,ayah,part,waitMs:Math.round((first??media.now())-began),
        speechMs:Math.round(spoken),pauses,reason:reason||'exit',microphone:!!analyser,...assessment},sessionId);
    }
    const blob=done?await done:null;signal.throwIfAborted();
    return {reason,heard:first!==null,blob,...assessment};
  }
  return {request,turn,get available(){return !!analyser},finish(reason){if(!endTurn)return false;endTurn(reason);return true}};
}
