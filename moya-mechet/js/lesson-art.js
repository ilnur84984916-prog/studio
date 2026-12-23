'use strict';
const LessonArt = (() => {
  const {path,line,ellipse,group,use,repeat} = Art;
  const icons = {
    home:'<path d="m3 11 9-8 9 8M5.5 10v10h5v-6h3v6h5V10"/>',
    listen:'<path d="M4 10v4h4l5 4V6l-5 4H4Z"/><path d="M16 8.5a5 5 0 0 1 0 7M19 6a9 9 0 0 1 0 12"/>',
    mic:'<rect x="9" y="3" width="6" height="12" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v4m-3 0h6"/>',
    done:'<path d="m4 12 5 5L20 6"/>',
    retry:'<path d="M4 9a8 8 0 1 1 .5 7M4 3v6h6"/>',
    next:'<path d="m9 5 7 7-7 7"/>',
    prev:'<path d="m15 5-7 7 7 7"/>',
    together:'<path d="M3 10v4h3l4 4V6l-4 4H3Zm10 0v4h3l4 4V6l-4 4h-3Z"/>'
  };
  const icon = key => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+icons[key]+'</svg>';
  // Ярусы (Ильнур 23.12: «кувшин почти полный» → у каждого аята своя полоска). Снизу вверх: 1 — выучен (горит),
  // 0 — впереди (тёмное стекло), между — учится сейчас (янтарный, светлеет с каждым кругом).
  const tiersArt = (shape, top, bottom, left, right, tiers, id) => {
    if (!Array.isArray(tiers) || !tiers.length) return '';
    const n = tiers.length, h = bottom-top, bh = h/n;
    const sw = Math.min(h*.016, bh*.14);
    let bands = '', marks = '';
    tiers.forEach((v,i) => {
      const y = bottom-(i+1)*bh, last = i === n-1;
      const box = `M${left} ${last?top-4:y}H${right}V${y+bh+(i?0:4)}H${left}Z`;
      if (v <= 0) bands += path(box,'#21434e','opacity=".88" data-tier="dark"');
      else if (v < 1) bands += path(box,'#a9793f',`opacity="${(.78-.5*v).toFixed(2)}" data-tier="now"`);
      else bands += path(box,'#ffd482','opacity=".16" data-tier="lit"');
      if (i) {
        const lit = tiers[i-1] >= 1;
        marks += line(`M${left} ${y+bh}H${right}`, lit?'#9a6a34':'#9fc1bd', sw*(n>10 && i%5===0?1.7:1), `opacity="${lit?.75:.45}"`);
      }
    });
    return `<clipPath id="${id}"><path d="${shape}"/></clipPath><g clip-path="url(#${id})" class="tiers" data-tiers="${n}">${bands}${marks}</g>`;
  };
  const lamp = (id, tiers = null) => '<svg class="choice-lamp" viewBox="-35 -1 70 84" aria-hidden="true">' +
    Art.displayLamp(id, tiersArt('M-27 22h54l-2 41-9 6h-32l-9-6z', 22, 67, -28, 28, tiers, 'glass-fill-' + id)) + '</svg>';
  const nur = '<svg class="guide" viewBox="-75 -82 150 164" aria-hidden="true"><use href="#nurArt"/></svg>';
  const reward = '<svg viewBox="-50 -50 100 100" aria-hidden="true"><path d="m0-45 13 29 32 4-24 22 6 32L0 26l-27 16 6-32-24-22 32-4Z" fill="#ffda83" stroke="#fff0bd" stroke-width="3"/><path d="M0-35 4-4 32-9 9 6l12 24L0 16l-20 13L-8 5-31-8l28 3Z" fill="#ebb05a"/></svg>';
  function picture(id, scope='lesson', tiers=null) {
    // Layered paper hills seen through a brass-edged arch. The same emblem is used on the lantern.
    const arch='M16 258V112Q16 65 64 41 93 27 120 6q28 21 56 35 48 24 48 71v146Z';
    const palette={1:'#ab765d',112:'#387e78',113:'#b87a50',114:'#577e93',108:'#4b8990',103:'#aa8259',110:'#658368'};
    const body = path(arch,palette[id] || '#507a74')+ellipse(119,132,88,88,'#fff3c1','')+
      ellipse(119,132,84,84,'#e5bf7c')+ellipse(119,132,80,80,'#f6dfaa')+
      repeat(32,i=>`<g transform="rotate(${i*11.25} 119 132)">${line('M119 56v4','#c19559',1.1)}</g>`)+
      path('M-5 220q42-42 85-22 39 15 73-3 37-18 91-6v74H0Z','#73958a')+
      path('M-5 234q45-30 98-21 73 12 152-15v67H0Z','#527d76')+
      path('M0 250q70-31 137-19 68 10 105-5v40H0Z','#35665f')+
      group(24,266,.28,use('sprig'),'style="--botanical:#254f4b"')+
      group(205,272,.26,use('sprig'),'style="--botanical:#254f4b"')+
      tiersArt(arch, 6, 258, 10, 230, tiers, 'window-fill-' + scope + '-' + id)+
      group(119,132,4.7,Art.motifs[id]);
    return `<svg class="picture" viewBox="0 0 240 274" aria-hidden="true"><defs><clipPath id="window-clip-${scope}-${id}"><path d="${arch}"/></clipPath></defs>
      <g clip-path="url(#window-clip-${scope}-${id})">${body}</g><path d="${arch}" fill="none" stroke="#c6a575" stroke-width="3"/>
      <path d="${arch}" fill="none" stroke="#f0d7a2" stroke-width=".8" transform="translate(5 6) scale(.958 .957)"/>
      ${line('M11 259h218m-212 4h206','#ccab78',2)}</svg>`;
  }
  return {icon,lamp,nur,reward,picture};
})();
