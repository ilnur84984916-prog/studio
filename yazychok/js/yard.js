'use strict';
// Двор Язычка — главный экран. Домик-ротик; предметы и зверята появляются по одному за день занятий,
// и за каждый день на лужайке вырастает цветок (их число = сколько дней занимались).
const Yard = (() => {
  let greeted = false;
  // Места цветов: постоянные (одни и те же при каждом открытии), в зонах без кнопок.
  const spots = (() => {
    let seed = 20261224;
    const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    const out = [];
    for (let i = 0; i < FLOWER_MAX; i++) {
      const [x0, x1, y0, y1] = FLOWER_ZONES[i % FLOWER_ZONES.length];
      out.push([x0 + rnd() * (x1 - x0), y0 + rnd() * (y1 - y0), 1 + Math.floor(rnd() * 3)]);
    }
    return out;
  })();

  function render() {
    const box = $('things'); box.innerHTML = '';
    const days = Math.min(FLOWER_MAX, Object.keys(Store.d.days).length);
    for (let i = 0; i < days; i++) {
      const [x, y, kind] = spots[i];
      const f = artEl('flower' + kind, '🌼', 'flower' + (Yard.freshFlower && i === days - 1 ? ' fresh' : ''));
      f.style.left = x + '%'; f.style.top = y + '%'; f.style.zIndex = Math.round(y);
      box.appendChild(f);
    }
    const have = new Set(Store.d.unlocked);
    for (const key of UNLOCK_ORDER) {
      const [x, y, w] = SLOTS[key];
      const th = document.createElement('button');
      th.className = 'thing' + (have.has(key) ? '' : ' locked') + (Yard.fresh === key ? ' fresh' : '');
      th.style.left = x + '%'; th.style.top = y + '%'; th.style.width = w + '%';
      th.setAttribute('aria-label', have.has(key) ? key : 'пока пусто');
      th.appendChild(document.createElement('i')).className = 'pad';
      th.appendChild(artEl(key, ITEMS[key].emo));
      if (have.has(key)) th.addEventListener('click', () => tapItem(key, th));
      else th.tabIndex = -1;
      box.appendChild(th);
    }
    Yard.fresh = null; Yard.freshFlower = false;
  }
  async function tapItem(key, node) {
    if (Lesson.running) return;
    node.classList.remove('jump'); void node.offsetWidth; node.classList.add('jump');
    Sound.pop();
    const id = ITEMS[key].ex;
    const off = new Set(Store.d.settings.off || []);
    if (id && EX[id] && !off.has(id)) Lesson.run([EX[id]], {free:true});
    else say(pick(SAY.praise));
  }
  function start() { if (!Lesson.running) Lesson.run(Lesson.plan()); }
  function init() {
    $('house').appendChild(artEl('house_tongue', '🏠'));
    $('house').addEventListener('click', start);
    $('play').addEventListener('click', start);
    $('yard').addEventListener('pointerdown', e => {
      if (greeted || e.target.closest('#play,#house,.thing,#lock')) return;
      greeted = true; say(SAY.hello);
    });
    render();
  }
  return {init, render, fresh:null, freshFlower:false};
})();
