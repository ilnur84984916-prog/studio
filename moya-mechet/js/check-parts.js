'use strict';
let playing;
for(const n of Content.order){
  const s=Content.surahs.find(item=>item.n===n);
  const section=document.createElement('details'), summary=document.createElement('summary');
  summary.textContent=n+' · '+s.name_ru;section.append(summary);
  for(const a of s.ayahs){
    const row=document.createElement('article'),label=document.createElement('strong');
    label.textContent='Аят '+a.n+' ';row.append(label);
    const words=a.text.split(' ');
    Content.parts[n+':'+a.n].forEach((part,index)=>{
      const b=document.createElement('button'),arabic=document.createElement('bdi');
      arabic.lang='ar';arabic.dir='rtl';arabic.textContent=part.words.map(i=>words[i]).join(' ');
      b.append('▶ '+(index+1)+' · ',arabic);const key=[n,a.n,index+1].join(':');
      b.title=key+' · '+part.from+'–'+part.to+' с';
      b.onclick=async()=>{
        playing?.abort();const controller=new AbortController();playing=controller;
        document.querySelector('.active')?.classList.remove('active');b.classList.add('active');
        const status=document.getElementById('status');status.textContent=key;
        try{await LessonMedia.part(n,a,part,controller.signal)}
        catch{if(!controller.signal.aborted)status.textContent=key+' · Не удалось загрузить запись. Нажмите ещё раз.'}
        finally{if(playing===controller)b.classList.remove('active')}
      };
      row.append(b);
    });
    section.append(row);
  }
  document.querySelector('main').append(section);
}
window.addEventListener('pagehide',()=>playing?.abort());
