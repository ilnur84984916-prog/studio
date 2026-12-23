'use strict';

const allSurahs = Content.order;
const firstSurahs = allSurahs.slice(0,7);
const examples = [
  {ayahs:0, surahs:[], azan:false, iqama:false, todayDone:false, gift:false},
  {ayahs:40, surahs:firstSurahs, azan:false, iqama:false, todayDone:false, gift:false},
  {ayahs:164, surahs:allSurahs, azan:true, iqama:true, todayDone:true, gift:true}
];

// The sole translation from learning progress to visible parts. Surah IDs stay attached to their lanterns.
function sceneFromProgress(progress) {
  const lamps = [...new Set(progress.surahs)].filter(n=>allSurahs.includes(n));
  const n = lamps.length;
  // Звёзды — по сурам (созвездия): какие аяты выучены. В показе (demo) и старых данных — подряд по порядку сур.
  const count = id => Content.surahs.find(s=>s.n===id).count;
  let keys = progress.starKeys;
  if(!keys) {
    keys = [];
    let left = Math.min(164,Math.max(0,Math.floor(progress.ayahs)||0));
    for(const id of allSurahs) for(let a=1; a<=count(id) && left>0; a++, left--) keys.push(id+':'+a);
  }
  const lit = new Set(keys);
  const sky = allSurahs.map((id,index)=>({id,index,count:count(id),lit:Array.from({length:count(id)},(_,i)=>lit.has(id+':'+(i+1)))}))
    .filter(c=>c.lit.some(Boolean));
  return {stars:sky.reduce((sum,c)=>sum+c.lit.filter(Boolean).length,0), sky, litKeys:keys,
    latest:progress.latestStar || (progress.starKeys?null:keys.at(-1)) || null, lamps,
    door:n>=3, windows:n>=7, dome:n>=12, garden:n>=23, minaret:!!progress.azan,
    floors:Math.min(7,Math.max(0,progress.azanSteps||0)),
    carpets:!!progress.iqama, bright:!!progress.todayDone, gift:!!progress.gift};
}

(() => {
  const {use,group,rect,path,line,ellipse,repeat} = Art;
  const world = document.querySelector('#world'), svg = document.querySelector('#scene');
  const panel = document.querySelector('#demoPanel');
  const level = document.querySelector('#level'), light = document.querySelector('#light'), variant = document.querySelector('#variant');
  const params = new URLSearchParams(location.search);
  level.value = ['0','1','2'].includes(params.get('demo')) ? params.get('demo') : '0';
  light.value = params.get('night')==='0' ? '0' : '1';
  variant.value = params.has('demo') && params.get('nur')==='b' ? 'b' : 'a';
  let lastState;
  function layout(lamps) {
    const bounds=world.getBoundingClientRect(), mobile=bounds.height>bounds.width;
    const scale=mobile ? bounds.width/412 : Math.min(bounds.height/768,bounds.width/1220);
    const w=bounds.width/scale, h=bounds.height/scale;
    const twoRows=lamps>(mobile?5:14);
    const fullGallery=mobile && lamps>12;
    const galleryTop=h*.85-4*Math.min(62,bounds.height*.071)/scale;
    const baseY=fullGallery ? Math.min(h*.46,galleryTop-184) : h*(twoRows ? (mobile?.413:.50) : lamps ? (mobile?.50:.573) : (mobile?.583:.637));
    return {mobile,w,h,scale,baseY, mx:w*(mobile?.615:.527), ms:mobile?.615:1.04,
      tx:mobile?47:w*.527-285, ty:baseY-(mobile?0:4), ts:mobile?.76:1.08,
      bx:w*(mobile?.256:.267), by:fullGallery?galleryTop-66:h*(mobile?.798:twoRows?.855:.809), bs:mobile?.73:1.03,
      nx:w*(mobile?.764:twoRows?.924:.805), ny:fullGallery?galleryTop-96:h*(mobile?.752:.746), ns:mobile?.88:1.04,
      moonX:w*(mobile?.724:.785),moonY:h*(mobile?.173:.173),moonScale:mobile?.76:1.03};
  }
  function courtyard(l) {
    const {mx,baseY,mobile}=l;
    const rx=mobile?197:407, ry=mobile?19:31;
    return ellipse(mx-(mobile?47:14),baseY+2,rx,ry,'#42645e')+
      ellipse(mx-(mobile?47:14),baseY-1,rx-2,ry-1,'#c7ab87')+
      ellipse(mx-(mobile?47:14),baseY-3,rx-7,ry-4,'#d7bc94')+
      group(mx,baseY+6,l.ms,
        line('M-325 1q-18 1-28 4m15-1 35 1m499 3 34-1m6-2 17-.8','#a98e70',1.8))+
      ellipse(l.tx,l.ty+6,53*l.ts,9*l.ts,'#9b8c72')+
      ellipse(mx+3,baseY+9,222*l.ms,13*l.ms,'#a18c72');
  }
  function garden(l) {
    const {mobile,w,baseY,mx}=l;
    if(mobile) return use('palm',115,baseY-26,.53,-6)+ use('palm',363,baseY-28,.48,10);
    return use('palm',mx-432,baseY-14,.87,-8)+use('palm',mx-385,baseY-20,.62,9)+
      use('palm',mx+300,baseY-20,1.02,6)+use('palm',Math.min(w-65,mx+380),baseY-15,.72,-5);
  }
  function plinth(l) {
    return group(l.bx,l.by,l.bs,ellipse(0,54,102,18,'#547568')+
      ellipse(0,49,102,19,'#bba17b')+ellipse(0,46,99,19,'#e1c697')+
      ellipse(0,45,91,15,'#c3ab84')+ellipse(0,45,86,13,'#dcc598')+
      repeat(12,i=>{
        const angle=(i+.5)*Math.PI/12;
        return line(`M${89*Math.cos(angle)} ${46+15*Math.sin(angle)}l${7*Math.cos(angle)} ${3*Math.sin(angle)}`,'#9e8e70',1.3);
      }));
  }
  function lampsGallery(ids,l) {
    const gallery=document.querySelector('#garland');
    gallery.hidden=!ids.length;
    gallery.classList.toggle('two-rows',ids.length>(l.mobile?5:14));
    const full=l.mobile && ids.length>12;
    gallery.classList.toggle('full-mobile',full);
    gallery.style.top=full?'auto':(l.baseY*l.scale+10)+'px';
    if(gallery.dataset.ids===ids.join(',')) return;
    gallery.dataset.ids=ids.join(',');
    gallery.innerHTML=ids.map(id=>{
      const added=lastState && !lastState.lamps.includes(id);
      return `<svg role="img" aria-label="Сура ${id}" data-lamp="${id}" data-part="lamp-${id}" class="${added?'new-lamp':''}" viewBox="-32 0 64 80">${Art.displayLamp(id)}</svg>`;
    }).join('');
    const newest=gallery.querySelector('.new-lamp:last-child');
    if(newest) gallery.scrollLeft=Math.max(0,newest.offsetLeft-gallery.clientWidth+newest.clientWidth);
  }
  function render() {
    const demo=new URLSearchParams(location.search).get('demo');
    const s=sceneFromProgress(['0','1','2'].includes(demo)?examples[Number(demo)]:Progress.scene());
    const l=layout(s.lamps.length);
    lampsGallery(s.lamps,l);
    world.classList.toggle('day',light.value==='0');
    world.classList.toggle('nur-b',variant.value==='b');
    svg.querySelector('.nur-face').setAttribute('display',variant.value==='b'?'none':'inline');
    const changed = key => {
      if(!lastState) return false;
      if(key.startsWith('lamp-')) return !lastState.lamps.includes(Number(key.slice(5)));
      if(key.startsWith('floors-')) return lastState.floors!==Number(key.slice(7));
      return !lastState[key];
    };
    const part=(key,markup)=>`<g data-part="${key}"${changed(key)?' class="new-part"':''}>${markup}</g>`;
    const object=(key,x,y,z,body)=>group(x,y,z,`<g class="touch-art">${body}</g>`,`id="art-${key}" class="scene-object"`);
    svg.setAttribute('viewBox',`0 0 ${l.w} ${l.h}`);
    const texture=`<svg width="${l.w}" height="${l.h}" opacity=".052" aria-hidden="true"><rect width="100%" height="100%" filter="url(#paper)"/></svg>`;
    // Свёрток-подарок крупный: появляется редко, сын должен его заметить.
    const gift = l.mobile ? [l.w*.516,l.by+12,1.3] : [l.mx+70,s.lamps.length>14?l.by:l.baseY+102,1.5];
    document.querySelector('#drawing').innerHTML=Landscape.sky(l,s,light.value==="0")+Landscape.hills(l)+Landscape.ground(l)+
      (s.garden?part('garden',garden(l)):'')+courtyard(l)+
      object('tower',l.tx,l.ty,l.ts,s.minaret?part('minaret',Art.tower(true)):part('floors-'+s.floors,Art.tower(false,s.floors)))+
      group(l.mx,l.baseY,l.ms,Art.mosque(s,part))+
      (s.gift?part('gift',object('gift',...gift,use('giftArt'))):'')+plinth(l)+
      object('book',l.bx,l.by,l.bs,use('bookArt'))+
      ellipse(l.nx,l.ny+69*l.ns,33*l.ns,5*l.ns,'#45655d')+
      object('nur',l.nx,l.ny,l.ns,`<g class="nur-swing"><g class="nur-light">${ellipse(0,0,84,86,'url(#halo)')}</g>${use('nurArt')}</g>`)+
      Landscape.front(l)+texture;
    if(lastState) {
      const before=new Set(lastState.litKeys);
      for(const star of svg.querySelectorAll('[data-star]')) if(!before.has(star.dataset.key)) star.classList.add('new-part');
    }
    function hit(key,x,y,w,h) {
      const button=document.querySelector(`[data-place="${key}"]`);
      const width=Math.max(80,w*l.scale),height=Math.max(80,h*l.scale);
      Object.assign(button.style,{left:(x*l.scale-width/2)+'px',top:(y*l.scale-height/2)+'px',width:width+'px',height:height+'px'});
    }
    const towerTop = s.minaret ? -285 : [-28,-74,-112,-147,-181,-201,-230,-285][s.floors];
    hit('tower',l.tx,l.ty+(towerTop+12)*l.ts/2,88*l.ts,(12-towerTop)*l.ts);
    hit('book',l.bx,l.by-7*l.bs,167*l.bs,127*l.bs);
    hit('nur',l.nx,l.ny-4*l.ns,90*l.ns,135*l.ns);
    const giftButton=document.querySelector('[data-place="gift"]');
    if(giftButton){giftButton.hidden=!s.gift;if(s.gift)hit('gift',gift[0],gift[1],70*gift[2],70*gift[2])}
    lastState=s;
  }

  for(const button of document.querySelectorAll('[data-place]')) {
    const key=button.dataset.place;
    const art=()=>document.querySelector('#art-'+key);
    // Предмет может исчезнуть со сцены (свёрток-подарок после прослушивания) — проверяем, что он есть.
    button.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse') art()?.classList.add('lit')});
    button.addEventListener('pointerleave',()=>art()?.classList.remove('lit'));
    let timer;
    button.addEventListener('click',()=>{
      const node=art();
      if(!node)return;
      node.classList.remove('responding');
      node.getBoundingClientRect();
      node.classList.add('responding');
      clearTimeout(timer);
      timer=setTimeout(()=>node.classList.remove('responding'),280);
      console.log(button.getAttribute('aria-label'));
    });
  }
  document.addEventListener('keydown',event=>{
    if(event.code!=='KeyD' || event.repeat || event.ctrlKey || event.altKey || event.metaKey) return;
    event.preventDefault();
    if(panel.open) panel.close(); else panel.showModal();
  });
  panel.addEventListener('change',()=>{
    const url=new URL(location.href);
    url.searchParams.set('demo',level.value);
    url.searchParams.set('night',light.value);
    url.searchParams.set('nur',variant.value);
    history.replaceState(null,'',url);
    render();
  });
  render();
  window.addEventListener('resize',render);
  window.addEventListener('scene-return',render);
  window.addEventListener('storage',event=>{
    if((event.key===null || event.key==='moya-mechet') && !world.classList.contains('studying'))render();
  });
})();
