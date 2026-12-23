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
  // Созвездия сур (Ильнур 23.12: «звёзды на работе в другом месте»; макет ChatGPT №19). У каждой суры своя фигура,
  // звезда — аят: выученный горит золотом, остальные — бледный контур. Место суры — по её номеру в порядке изучения
  // и не зависит от того, сколько выучено; небо размечено под достроенную мечеть, чтобы фигуры не переезжали.
  const SHAPES={1:'arch',112:'ring',113:'arch',114:'zigzag',108:'ring',103:'ringDown',110:'zigzag',106:'square',111:'wave',
    105:'ring',94:'ring',107:'bowl',109:'ring',102:'wave',97:'sparkle',95:'leaf',104:'spiral',101:'crescent',100:'zigzag',
    99:'zigzag',93:'ring',96:'leaf',98:'spiral'};
  const isWide=(id,n)=>n>=11 && ['zigzag','wave','leaf'].includes(SHAPES[id]);
  // n точек через равные отрезки вдоль ломаной.
  function resample(dense,n,closed){
    const P=closed?[...dense,dense[0]]:dense, L=[0];
    for(let i=1;i<P.length;i++)L.push(L[i-1]+Math.hypot(P[i][0]-P[i-1][0],P[i][1]-P[i-1][1]));
    const total=L[L.length-1], out=[];
    for(let k=0,j=1;k<n;k++){
      const d=closed?k*total/n:n>1?k*total/(n-1):total/2;
      while(j<P.length-1 && L[j]<d)j++;
      const t=L[j]===L[j-1]?0:(d-L[j-1])/(L[j]-L[j-1]);
      out.push([P[j-1][0]+(P[j][0]-P[j-1][0])*t,P[j-1][1]+(P[j][1]-P[j-1][1])*t]);
    }
    return out;
  }
  const dense=(f,m=120)=>Array.from({length:m+1},(_,i)=>f(i/m));
  // Фигура суры в квадрате −1…1: точки по порядку аятов и рёбра между ними.
  function figure(id,n){
    const kind=SHAPES[id]||'ring', wide=isWide(id,n), polar=(a,r=1)=>[r*Math.sin(a),-r*Math.cos(a)];
    const turn=(a0,r=1)=>Array.from({length:n},(_,i)=>polar(a0+i*2*Math.PI/n,r));
    let pts, closed=false, edges=null;
    if(kind==='ring'){pts=turn(0);closed=true}
    else if(kind==='ringDown'){pts=turn(Math.PI);closed=true}
    else if(kind==='square'){pts=turn(Math.PI/4,1.08);closed=true}
    else if(kind==='arch' || kind==='bowl'){
      const flip=kind==='bowl'?-1:1;
      pts=resample([[-1,1],...dense(t=>[-Math.cos(t*Math.PI),.1-1.1*Math.sin(t*Math.PI)]),[1,1]],n,false).map(([x,y])=>[x,y*flip]);
    }
    else if(kind==='zigzag')pts=Array.from({length:n},(_,i)=>[n>1?-1+2*i/(n-1):0,(i%2?-1:1)*(n===3?.55:.62)]);
    else if(kind==='wave')pts=resample(dense(t=>[-1+2*t,-.62*Math.sin(t*Math.PI*(n>=8?3:2))]),n,false);
    else if(kind==='spiral')pts=resample(dense(t=>polar(t*Math.PI*3.1,.28+.72*t)),n,false);
    else if(kind==='crescent')pts=Array.from({length:n},(_,i)=>polar(Math.PI/3+i*(Math.PI*1.5)/(n-1)));
    else if(kind==='leaf'){
      const tip=wide?.42:.78, bow=wide?.62:.5;
      const side=sign=>dense(t=>{const u=1-t;return [u*u*-1+2*u*t*sign*bow*-.35+t*t*1, u*u*tip+2*u*t*sign*bow*-1.6+t*t*-tip]},60);
      pts=resample([...side(1),...side(-1).reverse().slice(1,-1)],n,true);closed=true;
    }
    else if(kind==='sparkle'){pts=[[0,-1],[-1,0],[0,0],[1,0],[0,1]].slice(0,n);edges=[[0,2],[2,4],[1,2],[2,3]]}
    else {pts=turn(0);closed=true}
    edges??=pts.map((_,i)=>[i,(i+1)%n]).slice(0,closed?n:n-1);
    return {pts,edges,wide};
  }
  // Свободные клетки неба при достроенной мечети: сначала средний ряд, слева направо (как читают).
  function skyCells(l,k){
    const {w,h,mobile,moonX,moonY,moonScale,ms,tx,ts,mx}=l;
    const baseY=h*(mobile?.413:.50), ty=baseY-(mobile?0:4);
    const C=62*k, pad=mobile?6:14, top=12, bottom=baseY-(mobile?142:202), m=18*k;
    const rows=Math.max(1,Math.floor((bottom-top)/C)), cols=Math.max(1,Math.floor((w-2*pad)/C));
    const ph=(bottom-top)/rows, pw=(w-2*pad)/cols;
    const free=(x,y)=>!(
      y<(mobile?76:68)+m && (x<(mobile?185:255)+m || x>w-(mobile?76:120)-m) ||
      Math.hypot(x-moonX,y-moonY)<58*moonScale+m ||
      Math.abs(x-mx)<100*ms+m && y>baseY-325*ms-m ||
      Math.abs(x-tx)<37*ts+m && y>ty-289*ts-m);
    const fy=top+(bottom-top)*.62, x0=mobile?0:w*.14, list=[];
    for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){
      const x=pad+(c+.5)*pw, y=top+(r+.5)*ph;
      if(free(x,y))list.push({x,y,r,c});
    }
    const rank=r=>Math.abs(top+(r+.5)*ph-fy);
    const along=x=>(x-x0+w)%w;
    list.sort((p,q)=>rank(p.r)-rank(q.r) || along(p.x)-along(q.x));
    return {list,pw};
  }
  // Места сур по порядку изучения. Фигуры мельче (k), только если начатые суры иначе не помещаются.
  function places(l,order,need){
    let last=null;
    for(const k of l.mobile?[1,.88,.76,.66]:[1.3,1.15,1,.88,.76,.66]){
      const {list,pw}=skyCells(l,k), used=new Set(), out=[];
      const key=q=>q.r+':'+q.c, at=(r,c)=>list.find(q=>q.r===r && q.c===c && !used.has(key(q)));
      for(const s of order.slice(0,need)){
        let spot=null;
        for(const q of list){
          if(used.has(key(q)))continue;
          if(!isWide(s.id,s.n)){spot={x:q.x,y:q.y};used.add(key(q));break}
          const mate=at(q.r,q.c+1)||at(q.r,q.c-1);
          if(mate){spot={x:(q.x+mate.x)/2,y:q.y};used.add(key(q));used.add(key(mate));break}
        }
        out.push(spot);
      }
      last={k,out,pw};
      if(out.every(Boolean))break;
    }
    return last;
  }
  function constellations(l,sky,latest,day) {
    if(!sky?.length)return '';
    const order=Content.order.map(id=>({id,n:Content.surahs.find(s=>s.n===id).count}));
    const {k,out,pw}=places(l,order,Math.max(...sky.map(c=>c.index))+1);
    const gold=day?'#ffcd63':'#ffe2a0', rim=day?'#6f8ea6':'#b4c4cf', thread=day?'#7d98a8':'#8b9b9d';
    const glyph='m0-4.8 1.4 3.2 3.5.4-2.6 2.3.8 3.4L0 2.7l-3.1 1.8.8-3.4-2.6-2.3 3.5-.4Z';
    let lit=0;
    return sky.map(c=>{
      const spot=out[c.index];
      if(!spot)return '';
      const f=figure(c.id,c.count), R=20*k, rx=f.wide?R+pw/2:R, size=(c.count>=12?.76:.95)*k, trim=5.6*size;
      const P=f.pts.map(([x,y])=>[spot.x+x*rx,spot.y+y*R]);
      const lines=f.edges.map(([a,b])=>{
        const [x1,y1]=P[a],[x2,y2]=P[b],d=Math.hypot(x2-x1,y2-y1);
        if(d<=trim*2+.5)return '';
        const ux=(x2-x1)/d, uy=(y2-y1)/d, both=c.lit[a] && c.lit[b];
        return line(`M${(x1+ux*trim).toFixed(1)} ${(y1+uy*trim).toFixed(1)}L${(x2-ux*trim).toFixed(1)} ${(y2-uy*trim).toFixed(1)}`,
          both?gold:thread,1,`opacity="${both?.62:.7}"`);
      }).join('');
      const stars=P.map(([x,y],i)=>{
        const id=c.id+':'+(i+1);
        if(!c.lit[i])return group(x.toFixed(1),y.toFixed(1),size,
          path(glyph,'none',`stroke="${rim}" stroke-width="${(.95/size).toFixed(2)}" stroke-linejoin="round"`),`data-star-off="${id}"`);
        const newest=id===latest;lit++;
        return group(x.toFixed(1),y.toFixed(1),(size*(newest?1.4:1)).toFixed(2),
          (newest?ellipse(0,0,9,9,'url(#halo)'):'')+path(glyph,gold,day?'stroke="#a56c2e" stroke-width=".45"':''),
          `data-star="${lit}" data-key="${id}"${newest?' class="latest-star"':''}`);
      }).join('');
      return `<g data-constellation="${c.id}" data-scale="${k}">${lines}${stars}</g>`;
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
      `<g style="color:var(--moon)">${constellations(l,s.sky,s.latest,day)}</g>`+
      group(w*.15,h*(mobile?.24:.245),mobile?.48:.76,use('cloud'),'opacity=".24"')+
      group(w*(mobile?.60:.33),h*(mobile?.33:.31),mobile?.42:.42,use('cloud'),'opacity=".16"')+
      group(w*.91,h*(mobile?.34:.38),mobile?.55:.90,use('cloud'),'opacity=".26"')+
      group(w*.018,h*(mobile?.38:.40),mobile?.72:.76,use('cloud'),'opacity=".15"');
  }
  return {sky,hills,ground,front};
})();
