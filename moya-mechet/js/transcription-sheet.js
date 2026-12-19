'use strict';
const selector=document.getElementById('surah'), verses=document.getElementById('verses');
const statusLine=document.getElementById('status');
let current;
function stop(){
  if(!current)return;
  current.controller.abort();
  current.button.textContent='▶';
  current.button.setAttribute('aria-pressed','false');
  current=null;
}
async function toggle(surah,ayah,button){
  const wasPlaying=current?.button===button;
  stop();statusLine.textContent='';
  if(wasPlaying)return;
  const controller=new AbortController();
  current={controller,button};
  button.textContent='■';button.setAttribute('aria-pressed','true');
  LessonMedia.prime();
  try{await LessonMedia.recite(surah.n,ayah,controller.signal)}
  catch{if(!controller.signal.aborted)statusLine.textContent='Аят '+ayah.n+' не загрузился. Проверьте соединение и нажмите ▶ ещё раз.'}
  finally{if(current?.controller===controller)stop()}
}
function showSurah(){
  stop();statusLine.textContent='';
  const surah=Content.surahs.find(s=>s.n===Number(selector.value));
  document.getElementById('title').textContent=surah.name_ru;
  verses.replaceChildren(...surah.ayahs.map(ayah=>{
    const row=document.createElement('article'), head=document.createElement('div');
    const label=document.createElement('strong'), button=document.createElement('button');
    label.textContent=(surah.track==='azan'?'Шаг ':'Аят ')+ayah.n;head.className='verse-head';
    button.type='button';button.textContent='▶';
    button.setAttribute('aria-label','Чтение аята '+ayah.n);
    button.setAttribute('aria-pressed','false');
    button.onclick=()=>toggle(surah,ayah,button);
    const ar=document.createElement('p'), tt=document.createElement('p');
    ar.dir='rtl';ar.lang='ar';ar.textContent=ayah.text;
    tt.lang='tt';tt.textContent=Content.transcription[surah.n].ayahs[ayah.n].text;
    head.append(label,button);row.append(head,ar,tt);
    return row;
  }));
}
for(const s of Content.surahs)selector.add(new Option(s.n>=900?s.name_ru+(s.madhab?' · '+s.madhab:''):s.n+' · '+s.name_ru,s.n));
selector.onchange=showSurah;showSurah();
window.addEventListener('pagehide',stop);

