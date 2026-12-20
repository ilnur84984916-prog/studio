'use strict';
let playing;
// ?мелкие — показать мелкие части (настройка «Части аята · мелкие»).
const fine=decodeURIComponent(location.search).includes('мелкие');
{
  const p=document.createElement('p'),a=document.createElement('a');
  a.href=fine?location.pathname:'?мелкие';a.textContent=fine?'Показать обычные части':'Показать мелкие части (по словам)';
  p.append(fine?'Сейчас: мелкие части. ':'Сейчас: обычные части. ',a);document.querySelector('main').before(p);
}
// Азан — в конце списка: шаги, части — произнесения (нарезка открытой записи, её проверяет Ильнур на слух).
for(const n of [...Content.order,Content.azan.id]){
  const s=Content.surahs.find(item=>item.n===n), azan=n===Content.azan.id;
  const section=document.createElement('details'), summary=document.createElement('summary');
  summary.textContent=azan?'Азан · нарезка записи':n+' · '+s.name_ru;section.append(summary);
  for(const a of s.ayahs){
    const row=document.createElement('article'),label=document.createElement('strong');
    const parts=(fine && Content.partsFine[n+':'+a.n]) || Content.parts[n+':'+a.n];
    label.textContent=(azan?'Шаг ':'Аят ')+a.n+' · '+(azan?'произнесений ':'частей ')+parts.length;row.append(label);
    const words=a.text.split(' ');
    parts.forEach((part,index)=>{
      const b=document.createElement('button'),arabic=document.createElement('bdi');
      arabic.lang='ar';arabic.dir='rtl';arabic.textContent=part.words.map(i=>words[i]).join(' ');
      b.append('▶ '+(index+1)+' · ',arabic);const key=[n,a.n,index+1].join(':');
      const timing=document.createElement('small');
      timing.textContent=part.from.toLocaleString('ru')+'–'+part.to.toLocaleString('ru')+' с';
      b.append(timing);b.title=key+' · '+timing.textContent;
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
