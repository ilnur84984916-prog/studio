/* Все координаты рисунков локальны. Начало координат здания — середина цоколя. */
const Art = (() => {
  const use = (id, x = 0, y = 0, scale = 1, angle = 0) =>
    `<use href="#${id}" transform="translate(${x} ${y}) rotate(${angle}) scale(${scale})"/>`;
  const group = (x, y, scale, contents, attrs = '') =>
    `<g transform="translate(${x} ${y}) scale(${scale})" ${attrs}>${contents}</g>`;
  const rect = (x,y,w,h,r,fill) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}"/>`;
  const path = (d,fill,attrs='') => `<path d="${d}" fill="${fill}" ${attrs}/>`;
  const line = (d,color,width=1,attrs='') => path(d,'none',`stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" ${attrs}`);
  const ellipse = (x,y,rx,ry,c) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${c}"/>`;
  const repeat = (n, draw) => Array.from({length:n}, (_,i)=>draw(i)).join('');
  const arch = (x, bottom, width, height, paint) => {
    const r=width/2, spring=bottom-height*.57, peak=bottom-height;
    return path(`M${x-r} ${bottom}V${spring} Q${x-r} ${peak+height*.19} ${x} ${peak} Q${x+r} ${peak+height*.19} ${x+r} ${spring}V${bottom}Z`,paint);
  };
  function dome() {
    return rect(-74,-181,148,37,5,'#c59b6b') + rect(-69,-184,138,26,4,'#ecc997') +
      repeat(11,i=>arch(-58+i*11.6,-162,6.4,11,'#aa845d')) +
      rect(-77,-187,154,7,3,'#d7b87d') +
      path('M-80-186C-92-239-31-247 0-287 29-248 91-239 80-186Z','url(#domePaint)') +
      line('M-73-189q-3-45 63-87m-45 89q-6-40 48-91m-23 91q-4-40 26-92m29 92q5-40-22-92m53 92q6-39-45-89m63 89q4-41-57-84','#b7d4ae',1.45,'opacity=".68"') +
      line('M-79-188q80 6 158 0','#e6c789',3) + use('spire',0,-284,.86);
  }
  function windowAt(x) {
    return arch(x,-19,42,61,'#bf9368') + arch(x,-22,35,55,'#f8d99e') +
      arch(x,-24,27,46,'#355d5e') + arch(x,-24,27,46,'url(#lattice)') +
      line(`M${x} -25v-35`,'#d3ae76',1.6) + rect(x-23,-22,46,5,1.8,'#b58a62');
  }
  function door(carpet) {
    return arch(0,-5,90,106,'#bf956d') + arch(0,-5,83,100,'#f5dab0') +
      arch(0,-4,71,91,'#396265') + arch(0,-4,59,80,'#294c50') +
      path('M-29-4v-44q0-12 13-22v58z','#a06d48') +
      line('M-25-10v-36m4-8v39','#d5a467',1.7) +
      (carpet ? '<g data-part="carpets">'+path('m-12-19 20-2L32-4h-62z','#a96049') +
        line('m-22-7 38-1m-28-7 22-1','#e6b778',1.6) +
        path('m-5-12 6-3 7 3-6 3z','#e5b97f')+'</g>' : '') +
      rect(-46,-5,92,5,2,'#d7ac77');
  }
  function bricks(start,end,y,rows) {
    let details='';
    for(let row=0; row<rows; row++) {
      for(let x=start+(row%2)*18;x<end-9;x+=49) {
        details+=line(`M${x} ${y+row*13}h13q3 0 3-3v-1`,'#aa805b',1.2,'opacity=".36"');
      }
    }
    return details;
  }
  function mosque(s, part) {
    const corner = x => rect(x-5,-117,10,15,2,'#deb581') + path(`M${x-6}-117q0-5 6-10 6 5 6 10z`,'#d9b479');
    const wings = rect(-202,-109,404,103,7,'url(#wing)') +
      path('m202-106 12 9v82L201-6z','#ad805f') +
      bricks(-196,188,-52,3) + rect(-207,-110,414,8,2,'#f1d29e') +
      rect(-204,-101,408,6,1,'#b58d64') + rect(-207,-16,414,11,3,'#c0956d') +
      [-200,-84,84,199].map(corner).join('');
    const wingTrim = [-194,-88,88,194].map(x=>
      rect(x-2,-93,4,75,1,'#e1ba86')+rect(x+2,-93,1.3,75,.5,'#bd9269')+
      rect(x-4,-23,8,4,1,'#c49b71')).join('');
    const wallSeal = group(0,-65,.98,
      path('M0-29 9-22 21-20l2 12 7 8-7 9-2 12-13 2-8 7-9-7-12-2-2-12-7-9 7-8 2-12 12-2z','#dfb581')+
      line('M0-24 8-18 17-17l2 10 5 7-5 8-2 9-10 2-7 5-8-5-9-2-2-9-5-8 5-7 2-10 10-1z','#f6d69d',1.8)+
      use('flower',0,0,.98),'style="color:#ba8b5e"');
    const middle = rect(-79,-149,158,143,4,'url(#plaster)') +
      bricks(-68,68,-65,4) + rect(-83,-155,166,10,3,'#f3d9a8') +
      rect(-81,-145,162,5,1,'#bb9569') + rect(-80,-139,160,14,1,'url(#knots)') +
      rect(-80,-126,160,3,1,'#e0b778') + rect(-70,-123,4,109,1,'#f7dca7') +
      rect(65,-123,4,109,1,'#cea374');
    const rosette = group(0,-111,.56,use('flower'), 'style="color:#a57550"') +
      line('M-54-111h29l5-2m40 0 5 2h29','#c6986b',1.35);
    const foundations = rect(-215,-8,430,10,3,'#a78162') +
      rect(-220,0,440,6,2,'#d3ae81') + rect(-223,6,446,6,2,'#af8e70');
    return (s.dome ? part('dome',dome()) : '') + wings + wingTrim +
      (s.windows ? part('windows',[-162,-108,108,162].map(windowAt).join('')) : '') +
      middle + rosette + (s.door ? part('door',door(s.carpets)) : wallSeal) +
      foundations + (s.door ? path('m-45 0 90 0 6 6h-102z','#e1bf8e') +
        path('m-51 7 102 0 6 5h-114z','#cfa879') : '');
  }
  function tower(built) {
    const base=rect(-29,-25,58,22,3,'url(#plaster)')+rect(-32,-28,64,7,2,'#f4d5a4')+
      rect(-33,-8,66,8,2,'#c19a70')+rect(-37,0,74,7,2,'#dfbc89')+
      rect(-40,7,80,5,2,'#ac8c6e')+rect(-25,-20,50,5,1,'url(#knots)');
    if (!built) return base;
    return path('m-18-27 4-151h28l6 151z','url(#plaster)') +
      path('m8-27 1-148h5l6 148z','#c09469') +
      arch(0,-97,11,25,'#8e8067') + arch(0,-100,6,17,'#426764') +
      rect(-18,-62,36,6,1,'url(#knots)') + rect(-18,-65,36,3,1,'#f1d59d') +
      path('m-28-176 11 16h34l11-16z','#d1ab79') + rect(-29,-182,58,8,2,'#f3d9a9') +
      rect(-23,-205,46,23,2,'#e7c596') +
      [-14,0,14].map(x=>arch(x,-185,9,16,'#3b6765')).join('') +
      rect(-26,-208,52,5,2,'#d7b582') +
      path('M-23-208q0-17 13-30l10-17 10 17q14 15 13 30z','url(#domePaint)') +
      line('M-12-211q0-16 10-35','#c2d4a9',1.7) + use('spire',0,-250,.69) + base;
  }
  // Пиктограммы сур без текста. Рамки однодверной арки и двустворчатых ворот различаются.
  const motifs = {
    93: ellipse(0,0,10,10,'#72b8d1')+ellipse(0,-2,4.2,4.2,'#ffde48')+group(0,-2,1,repeat(8,i=>`<g transform="rotate(${i*45})">${line('M0-5.8v-1.6','#ffdf57',1.25)}</g>`)),
    94: path('M-2 8-10-5-8-7ZM-1 8-6-9-3-10ZM0 8 0-11 3-10ZM1 8 6-9 9-7ZM2 8 10-4 11-2Z','#bd713a'),
    95: path('M-5-7q1 4 5 7 4 9-4 9-10-1-3-10z','#946477')+line('M1 7 8-8m-5 9q-5-5 1-5m1 1q7-2 4-6','#597c60',1.6),
    96: path('M-8 9Q-6-8 9-9 9 2-6 6Z','#568779')+line('M-9 10 5-5','#805d40',1.5),
    97: rect(-9,-9,18,18,4,'#40586a')+group(-4,1,.65,use('spark'),'color="#fae2a2"')+group(3,-4,.8,use('spark'),'color="#fae2a2"'),
    98: path('M-7-8H6q5 1 2 4H5V7q-2 4-5 1H-9q3-1 3-4v-8q-5 1-1-4Z','#c28e57')+line('M-3-3h6m-6 4h5','#805f47',1.4),
    99: path('m-10 8 9-17 11 17Z','#6e8079')+line('m1-5-3 6 3 1-3 5','#f8dea0',1.4),
    100: group(-.15,.25,.23,
      // Дальняя пара ног чуть светлее, ближняя перекрывает её у корпуса.
      path('M-16 0q1 7-5 13l-12 9-8 1 1-4 6-1 8-11 2-10ZM8 0l11 6 8 1 5 10 5 3-2 2-6-2-6-9-12-1-8-7Z','#986b50')+
      path('M-22-5q-5-7-13-3-7 4-13-1 4 9 13 6-6 5-12 3 8 8 17-1l8-1Z','#543c34')+
      path('M-25-3q1-9 12-10 10 0 17 1 8-1 13-9l7-9 3 1 1-7 4 6 4-4-1 8 9 9q2 3-2 6l-7-1-6-4q-3 9-10 17l-5 4 9-1 10-10 5-1 2 2-5 3-9 12-18 3-6-5q-6 3-14 1l-9-3-8 9-12 1-8 8-6 1 1-4 4-1 7-9 11-2 4-11Z','#815139')+
      path('M29-30q-7-2-14 5l4-1q-5 6-13 8l6 1-8 5q12-1 18-10l5-5Z','#50382e')+
      ellipse(36,-22,1.3,1.3,'#392b28')),
    101: line('M0-9V8m-5 1H5M-9-5H9m-15 0-3 8h6zm12 0-3 8h6z','#657665',1.6),
    102: repeat(3,i=>ellipse(-6+i*5,6,5,2.1,'#b77937'))+ellipse(0,2,6,3,'#d99a43')+ellipse(2,-3,5,2.6,'#c58a38'),
    104: rect(-9,-5,18,14,2,'#9b6645')+line('M-9 0H9','#e4ba79',2)+rect(-2,-2,4,5,1,'#f3d996'),
    105: path('M-9 3q-2-10 7-10 7-5 10 1l1 9q1 2 2-1v4q-5 4-6-4H3v7H0V3h-5v6h-3z','#78898b')+ellipse(4,-4,.8,.8,'#394e53'),
    106: path('m-10 0 3-5 3 3 3-4 4 5 2-7h4v3H7L6 2 4 4v5H2V4h-7v5h-2V4z','#a47948'),
    107: path('M-10 0H10Q8 9 0 9-8 9-10 0Z','#52837d')+ellipse(0,0,9,2.5,'#c8935d'),
    109: line('M-1 9V3q0-5-8-11m9 12q5-4 9-13','#967453',3),
    111: line('M-8 8Q3 3 6-4q2-9-6-4-6 5-1 9 4 4 9 5','#a17b51',2.4),
    1: rect(-6.5,-9,13,18,1,'#845338')+rect(-5,-7.5,10,15,.5,'#fff2a1')+path('m-5-7.5 6-3v20l-6-2Z','#ad6c40')+ellipse(-.4,.7,.7,.8,'#ffe69c')+path('m1 7.5 4-1 4 3H1Z','#f3c369'),
    112: path('m-5-5 6-5h3V6h3v3H-5V6h4V-5l-3 2z','#88613e'),
    113: rect(-10,-8,20,16,3,'#e7a5a0')+path('M-6 2a6 6 0 0 1 12 0Z','#ffd29b')+line('M-9 2h18m-15 3h12','#af6546',1.2),
    114: path('M-9 8V0l3-4 4 4v8zm8 0V-4l4-5 4 5V8z','#50837a')+rect(1,1,2.4,3,0,'#f7dda0')+rect(-7,2,2,3,0,'#f7dda0'),
    108: path('M0-9q13 4 2 10-7 3 6 7H-5q-9-5 2-10 9-4-1-7z','#4e9695'),
    103: line('M-6-9h12M-6 9H6M-5-7q0 4 5 7-5 4-5 7M5-7q0 4-5 7 5 4 5 7','#885e43',1.7)+path('m-3 6 3-4 3 4z','#c08446'),
    110: path('M-11 8V-2q0-7 11-9 11 2 11 9V8h-3V-2Q7-6 0-8q-7 2-8 6V8Z','#326d72')+path('m-8-3 5-3v12l-5 3zm16 0L3-6V6l5 3Z','#568e87')+line('M-6-1v6M6-1v6','#b0d1ad',.8)
  };
  function lantern(id) {
    return line('M0 0v5','#755e4a',1.8) +
      path('m-10 10 7-5 3-3 3 3 7 5 3 3h-26z','#3d7167') +
      path('m-12 13 2 20 10 5 10-5 2-20z','url(#glass)','stroke="#8b7554" stroke-width="1.3"') +
      path('m-12 13 2 20 3 1-1-21zm24 0-2 20-3 1 1-21z','#e6ad64') +
      group(0,23,.82,motifs[id] || '') +
      path('m-11 32 11 4 11-4-2 5-9 4-9-4z','#456f61')+
      line('M-12 12h24m-20 23 8 3 8-3','#e5ba75',1.8) + ellipse(0,42,1.5,2,'#c09962');
  }
  function displayLamp(id) {
    const accents = {1:'#8c573f',112:'#45837a',113:'#ba7244',114:'#577f91',108:'#4b8994',103:'#aa7852',110:'#598572'};
    const frame = accents[id] || '#657d69';
    return line('M0 0v5','#9d784c',2) + ellipse(0,6,3,3,'#daaf6e') +
      path('M-28 18q3-5 12-6Q-6 10 0 4q6 6 16 8 9 2 12 6l2 4h-60z',frame)+
      path('M-28 21h56l-2 42-9 7h-34l-9-7z','url(#glass)','stroke="#a47c4c" stroke-width="2"')+
      path('m-26 24 4 38 5 4-3-42zm52 0-4 38-5 4 3-42z','#e5b369')+
      group(0,45,2.39,motifs[id] || use('flower',0,0,.62), 'class="lamp-picture"')+
      path('m-27 63 10 5h34l10-5-3 8-18 4H-6l-18-4z',frame)+
      line('M-29 21h58m-49 48 14 3H6l14-3','#e6bd77',2)+ellipse(0,77,2.4,2.4,'#c79e62');
  }
  return { use,group,rect,path,line,ellipse,repeat,mosque,tower,lantern,displayLamp,motifs };
})();
