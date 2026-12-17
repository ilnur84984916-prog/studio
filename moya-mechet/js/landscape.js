const Landscape = (() => {
  const {use,group,rect,path,line,ellipse,repeat} = Art;
  function random(seed) {
    return () => {
      seed = (Math.imul(seed,1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
  }
  function moon(x,y,size,bright) {
    const glow = bright ? 1 : .53;
    return group(x,y,size,
      ellipse(0,0,85,85,'url(#halo)') +
      line('M-51-11a52 52 0 0 1 77-35m15 13a52 52 0 0 1 8 45M-43 27a52 52 0 0 0 60 21','var(--moon)',.85,'opacity=".36"') +
      line('M-40 11a42 42 0 0 0 39 31M42-2a43 43 0 0 0-7-22','var(--moon)',.75,'opacity=".33"') +
      path('M7-34C-17-34-33-15-30 6c4 26 33 37 53 21 5-4 9-9 12-15C18 27-4 20-10 3c-6-15 0-28 17-37Z','var(--moon)')+
      line('M-26 5q6 24 30 25','var(--zenith)',1.3,'opacity=".24"') +
      ellipse(-31,-41,1.9,1.9,'var(--moon)') + ellipse(32,40,1.4,1.4,'var(--moon)'),
      `opacity="${glow}"`);
  }
  function sun(x,y,size,bright) {
    return group(x,y,size,ellipse(0,0,85,85,'url(#halo)') +
      repeat(12,i=>`<g transform="rotate(${i*30})">${line('M0-36v-7','#ffdb82',2.4)}</g>`) +
      ellipse(0,0,29,29,bright?'#fff5b7':'#ffdf95')+ellipse(-2,-2,25,25,bright?'#ffeb99':'#ffe6a9'),
      `data-sky-light="sun" opacity="${bright?1:.85}"`);
  }
  function stars(l,count,day) {
    // Stratified sky cells, then a seeded shuffle. Learning another ayah keeps earlier stars fixed.
    const {w,h,mobile,moonX,moonY,moonScale,ms,tx,ts,mx}=l;
    const baseY=h*(mobile?.413:.50), ty=baseY-(mobile?0:4);
    const cols=mobile ? 15 : 32, rows=mobile ? 23 : 12, rand=random(824);
    const candidates=[];
    const skyBottom = baseY-(mobile ? 155 : 221);
    for(let row=0; row<rows; row++) for(let col=0;col<cols;col++){
      const x=(col+.23+.55*rand())*w/cols;
      const y=12+(row+.24+.52*rand())*(skyBottom-12)/rows;
      const size=.94+rand()**1.65*(mobile ? 2.45 : 3.65);
      const opacity=.55+rand()*.45;
      if(y<(mobile?76:68) && (x<(mobile?185:255) || x>w-(mobile?76:120))) continue;
      if(Math.hypot(x-moonX,y-moonY)<58*moonScale) continue;
      if(Math.abs(x-mx)<100*ms && y>baseY-325*ms) continue;
      if(Math.abs(x-tx)<37*ts && y>ty-289*ts) continue;
      candidates.push({x,y,size,opacity});
    }
    for(let i=candidates.length-1;i>0;i--){
      const j=Math.floor(rand()*(i+1));
      [candidates[i],candidates[j]]=[candidates[j],candidates[i]];
    }
    return candidates.slice(0,count).map(({x,y,size,opacity},i)=>{
      const newest=i===count-1;
      const scale=newest? (count<4?4.7:3.3) : i<2?3.1:Math.max(.52,size/3.2);
      const ink=day?'#ffcd63':'#ffe6a3';
      const sparkle=path('m0-4.8 1.4 3.2 3.5.4-2.6 2.3.8 3.4L0 2.7l-3.1 1.8.8-3.4-2.6-2.3 3.5-.4Z',ink,
        day?'stroke="#a56c2e" stroke-width=".45"':'');
      return group(x,y,scale,(newest?ellipse(0,0,9,9,'url(#halo)'):'')+sparkle,
        `data-star="${i+1}" class="${newest?'latest-star':''}" opacity="${newest||i<2?1:Math.max(.73,opacity)}"`);
    }).join('');
  }
  function hills(l) {
    const {w,h,baseY,mobile}=l;
    const sy=mobile? .67:1, top=baseY-(mobile?96:138);
    const hill=(d,color)=>path(d,color);
    const cliffs = group(0,top,1,`<g transform="scale(${w/1400} ${sy})">`+
      hill('M0 5 64-12 104-17 163-47Q175-51 191-42l90 41 36 2 80 38 79-19 34-22 63-29q9-4 21 2l66 36 64-12 58-38 55 4 36-16 51-25q11-3 23 3l90 58 51 24 51 8 70-32 58-35 42 8 60 27 48-15 56 24V300H0Z','var(--hill-far)')+
      hill('m65-11 38-7 62-29q12-4 20-1l-70 40-28 4-77 22zm410 29 97-52q9-3 16-1l-67 41-21 7zm316-46 60-7 62-37-35 37-57 14zm377 41 92-50 37 8-47 4z','var(--hill-facet)')+
      line('M-30 22q92-20 177-55M94 3l47-18m682-8 40-15m35-10 10-6m305 45 38-15','var(--hill-facet)',2.0)+
      hill('M0 38q66-1 116 11l88 12q65 2 129-19l87-28q26-7 55-1l134 37q62 17 111 10l143-25 85-24q34-9 62-2l116 22q67 10 126-8L1400 0v300H0Z','var(--hill-mid)')+
      line('M55 45q99 17 159 17m129-14 56-17m494 3 48-10m187 13q43 5 83-1','var(--hill-far)',2)+
      hill('M0 67q39-8 91-2l132 21q81 11 157-2l112-15q65-10 134-1l135 11q59 6 150-3l81-9q79-12 150 1l107 13q76 9 161-2v220H0Z','var(--hill-close)')+
      '</g>');
    return cliffs + `<g transform="translate(0 ${baseY-58*sy}) scale(${w/1400} ${sy})">`+
      path(`M0 6Q111 1 202 13t190 8q175-19 303-8t277 1q106-9 213-4t215-1v${h/sy}H0Z`,'url(#earth)')+
      line('M10 19q53-4 101-1m27 3 34 3m902-6q65-6 153-2m24 0 29-1','var(--bank-edge)',1.5,'opacity=".65"')+'</g>';
  }
  function ground(l) {
    const {w,h,mx,baseY,mobile}=l;
    const dx=mobile?54:108, a=baseY+2, b=h-baseY;
    const at=(x,t)=>`${mx+x*dx} ${a+t*b}`;
    const d=`M${at(-.24,0)}C${at(-.30,.16)} ${at(1.00,.20)} ${at(.57,.40)}S${at(-1.73,.69)} ${at(-2.39,1.04)}L${at(.61,1.04)}C${at(.13,.75)} ${at(1.70,.69)} ${at(1.65,.43)}S${at(.37,.13)} ${at(.25,0)}Z`;
    let result=path(d,'var(--path)','stroke="var(--path-edge)" stroke-width="2.6"')+
      `<defs><clipPath id="walk"><path d="${d}"/></clipPath></defs>`;
    // A few hand-set stones grow broader towards the viewer.
    let stones='';
    const seed=random(204);
    for(let i=0;i<16;i++){
      const t=(i+1)/17, y=a+b*(.04+t**1.55), gap=22+t*46;
      for(let j=-5;j<=5;j++){
        const x=mx+(j+(i%2)*.48)*gap, width=gap*(.31+seed()*.48);
        stones+=line(`M${x} ${y}q${width*.52} ${1+t} ${width} 0l${3+t*4} ${-1-t*2}`,'#8e775f',.75+t,'opacity=".36"');
      }
    }
    result+='<g clip-path="url(#walk)">'+stones+'</g>';
    // Broken contour lines and clusters of grass around the open central path.
    const rand=random(7766), n=mobile?42:112;
    for(let i=0;i<n;i++) {
      const t=rand(), y=baseY+8+t*(h-baseY-8), x=rand()*w;
      const safeX=t<.43 ? mx+dx*t/.43 : mx+dx-dx*1.85*(t-.43)/.57;
      if(Math.abs(x-safeX)<32+dx*t*1.5) continue;
      const size=(.32+.53*t)*(.68+rand()*.65)*(mobile?.87:1);
      const k=rand();
      if(k<.18) result+=use('grass',x,y,size);
      else if(k<.31) result+=use('stone',x,y,size);
      else result+=line(`M${x} ${y}q${5+size*10}-1 ${9+size*19} 0m4 0h${2+size*3}`,k<.60?'var(--grass-hi)':'var(--grass)',1.2+size*.35,'opacity=".52"');
    }
    // Dune contours stay low along the edges of the clearing.
    for(const mirror of [false,true]) {
      const curves=line('M-25 1q48-8 83-2t68 0m8 0 17-2M-18 6q42-6 71-2m22 3 23 0','var(--bank-edge)',1.4,'opacity=".56"')+
        line('M-20 11q32-4 60-2','var(--grass)',1.3,'opacity=".5"');
      result+=`<g transform="translate(${mirror?w:0} ${baseY+(mirror?44:65)}) scale(${(mirror?-1:1)*(mobile?.48:1.05)} .8)">${curves}</g>`;
    }
    return result;
  }
  function front(l) {
    const {w,h,mobile}=l;
    const factor=mobile?.66:1;
    return path(`M0 ${h-35*factor}q${w*.08} -9 ${w*.15} 25t${w*.1} 22H0zm${w} -30q-${w*.07} 3 -${w*.12} 42l-${w*.05} 17h${w*.17}z`,'var(--botanical)','opacity=".8"')+
      group(8,h+9,factor,use('sprig',0,0,1.05)+use('sprig',20,8,.82,21)+use('sprig',3,4,.85,-42))+
      `<g transform="translate(${w-1} ${h+6}) scale(${-factor} ${factor})">${use('sprig',0,0,1.21,-12)+use('sprig',17,12,1.02,23)+use('sprig',41,16,.68,26)}</g>`;
  }
  function sky(l,s,day=false) {
    const {w,h,mobile}=l;
    return rect(0,0,w,h,0,'url(#sky)')+(day?sun:moon)(l.moonX,l.moonY,l.moonScale,s.bright)+
      `<g style="color:var(--moon)">${stars(l,s.stars,day)}</g>`+
      group(w*.15,h*(mobile?.24:.245),mobile?.48:.76,use('cloud'),'opacity=".24"')+
      group(w*(mobile?.60:.33),h*(mobile?.33:.31),mobile?.42:.42,use('cloud'),'opacity=".16"')+
      group(w*.91,h*(mobile?.34:.38),mobile?.55:.90,use('cloud'),'opacity=".26"')+
      group(w*.018,h*(mobile?.38:.40),mobile?.72:.76,use('cloud'),'opacity=".15"');
  }
  return {sky,hills,ground,front};
})();
