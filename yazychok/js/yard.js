'use strict';
// Двор Язычка — главный экран. Домик-ротик, предметы и зверята появляются по одному за день занятий.
const Yard = (() => {
  let greeted = false;
  function render() {
    const box = $('things'); box.innerHTML = '';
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
    Yard.fresh = null;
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
  return {init, render, fresh:null};
})();
