/* «Разобрать тарелку»: слои продуктов наклоном и глубиной в CSS, без 3D-библиотек.
   Картинки (img/plate) грузятся только по нажатию. Круг и таблица в карточке остаются. */
(() => {
  const DIR = 'img/plate/', MAX = 7;
  /* картинка по названию продукта, иначе по его группе */
  const RULES = [
    [/кур[иы]|индей|утк|цыпл/, 'ptitsa'], [/с[её]мг|рыб|лосос|минтай|форел|скумбр|кревет/, 'ryba'], [/укроп|петруш|кинз|базилик|салат лист|^зелен/, 'zelen'],
    [/мука|тесто|дрожж/, 'muka'], [/рис|греч|круп|лапш|макарон|фасол|горох|пшен/, 'krupy'], [/сливочн|сметан|молок|сыр|творог|яйц|сливк|кефир|катык/, 'molochka'], [/масло|соус|майонез|паста|уксус|кетчуп/, 'masla'], [/яблок|лимон|ягод|клюкв|изюм|курага|вишн/, 'frukty'],
  ];
  const GROUPS = [[/мяс/, 'myaso'], [/птиц/, 'ptitsa'], [/рыб/, 'ryba'], [/молоч|сыр|яйц/, 'molochka'], [/овощ/, 'ovoshchi'], [/зелен/, 'zelen'], [/круп|мук/, 'krupy'], [/масл|соус/, 'masla'], [/фрукт|ягод/, 'frukty']];
  const pic = x => {
    const n = String(x.имя || '').toLowerCase(), g = String(K.store.get(x.продукт)?.группа || '').toLowerCase();
    return (RULES.find(r => r[0].test(n)) || GROUPS.find(r => r[0].test(g)) || [0, 'ostalnoe'])[1];
  };

  /* сверху самый дорогой; больше семи — семь самых дорогих и «остальное» */
  const layers = b => {
    const p = [...(b.состав || [])].sort((a, c) => (c.сумма ?? -1) - (a.сумма ?? -1));
    const one = x => ({ t: x.имя, id: K.store.get(x.продукт) ? x.продукт : null, img: pic(x), sub: [K.has(x.нетто ?? x.брутто) ? `${K.num(x.нетто ?? x.брутто, 1)}\u00a0${x.ед || 'г'}` : '', K.has(x.сумма) ? K.num(x.сумма, 2) + '\u00a0₽' : 'нет цены'].filter(Boolean).join(' · ') });
    if (p.length <= MAX) return p.map(one);
    const r = p.slice(MAX), known = r.filter(x => K.has(x.сумма));
    return [...p.slice(0, MAX).map(one), { t: 'Остальное', id: null, img: 'ostalnoe', sub: `${K.count(r.length, ['продукт', 'продукта', 'продуктов'])}${known.length ? ' · ' + K.num(known.reduce((s, x) => s + x.сумма, 0), 2) + '\u00a0₽' : ''}` }];
  };

  const load = names => Promise.all([...new Set(names)].map(n => new Promise(ok => { const i = new Image(); i.onload = i.onerror = ok; i.src = `${DIR}${n}.webp`; })));

  K.plate = {
    /* при «Меньше движения» кнопки нет: те же данные — в круге и таблице */
    button: b => (b.состав || []).length > 1 && !K.calm() ? `<button type="button" class="btn ghost full pl-b" data-act="plate" data-v="${K.esc(b.id)}" aria-expanded="false">${K.ic('plate')}<span>Разобрать тарелку</span></button><div class="plate" id="plate" hidden></div>` : '',
    lid() {
      if (K.calm()) return;
      const e = document.createElement('div'); e.className = 'lid'; e.setAttribute('aria-hidden', 'true');
      load(['tarelka', 'kryshka']).then(() => {
        e.innerHTML = `<div><img src="${DIR}tarelka.webp" alt=""><img class="k" src="${DIR}kryshka.webp" alt=""></div>`;
        document.body.append(e); setTimeout(() => e.remove(), 1000);
      });
    },
  };

  K.acts.plate = async el => {
    const box = K.$('#plate'), open = el.getAttribute('aria-expanded') === 'true', label = K.$('span', el);
    if (el.disabled) return;
    if (open) {
      el.setAttribute('aria-expanded', 'false'); label.textContent = 'Разобрать тарелку'; box.classList.remove('up');
      setTimeout(() => { if (el.getAttribute('aria-expanded') === 'false') box.hidden = true; }, 620);
      return;
    }
    const L = layers(K.store.get(el.dataset.v)), n = L.length;
    el.disabled = true; label.textContent = 'Поднимаю…';
    await load([...L.map(x => x.img), 'tarelka']);
    el.disabled = false; if (!el.isConnected) return;
    el.setAttribute('aria-expanded', 'true'); label.textContent = 'Собрать тарелку';
    box.style.setProperty('--n', n); box.classList.toggle('many', n > 6);
    /* i = 0 — верхний слой; k — номер снизу, от него высота и задержка */
    box.innerHTML = `<div class="pl-s"><img class="pl-t" src="${DIR}tarelka.webp" alt="">${L.map((x, i) => { const k = n - i, tag = x.id ? 'a' : 'div'; return `<${tag} class="pl-l" ${x.id ? `href="#/produkty/${K.esc(x.id)}"` : ''} style="--k:${k}"><i></i><img src="${DIR}${x.img}.webp" alt=""><span><b>${K.esc(x.t)}</b>${x.sub}</span></${tag}>`; }).join('')}</div>`;
    box.hidden = false; void box.offsetHeight; box.classList.add('up'); turn(box);
    box.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  };

  /* чуть-чуть повернуть пальцем или мышью; сама не крутится */
  const turn = box => {
    if (box._on) return; box._on = true;
    let from = null; const s = () => K.$('.pl-s', box), set = (x, y) => { const e = s(); if (e) { e.style.setProperty('--ry', x.toFixed(1) + 'deg'); e.style.setProperty('--rx', y.toFixed(1) + 'deg'); } };
    const lim = (v, m) => Math.max(-m, Math.min(m, v));
    box.addEventListener('pointerdown', e => { from = [e.clientX, e.clientY]; });
    box.addEventListener('pointermove', e => {
      const r = box.getBoundingClientRect();
      if (e.pointerType === 'mouse') set(lim(((e.clientX - r.left) / r.width - .5) * 30, 14), lim((.5 - (e.clientY - r.top) / r.height) * 12, 6));
      else if (from) set(lim((e.clientX - from[0]) / 6, 14), lim((from[1] - e.clientY) / 14, 6));
    });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(t => box.addEventListener(t, () => { from = null; set(0, 0); }));
  };
})();
