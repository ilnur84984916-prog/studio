/* «Разобрать тарелку»: слои продуктов наклоном и глубиной в CSS, без 3D-библиотек.
   Картинки (img/plate) грузятся только по нажатию. Круг и таблица в карточке остаются. */
(() => {
  const DIR = 'img/plate/', MAX = 7;
  /* картинка по названию продукта (первое совпадение), иначе по его группе */
  const RULES = [
    [/колбас|салями|пепперон/, 'kolbasa'], [/сосис|сардел/, 'sosiski'], [/ветчин|бекон/, 'vetchina'],
    [/гренк|сухар|хлеб|лепешк|булоч|булк|батон|лаваш/, 'hleb'], [/бульон/, 'bulon'], [/борщ|солянк|суп|лагман пф|(^| )(уха|щи)( |$)/, 'sup'],
    [/компот|морс/, 'kompot'], [/(^| )вода/, 'voda'],
    [/томатн|кетчуп|соус для пицц|конкасс|аджик/, 'tomat_sous'], [/соев|терияки|устрич|уксус/, 'soevyi_sous'], [/майонез|сметан|йогурт|соус/, 'belyi_sous'],
    [/масло слив|маргарин|масло крест/, 'maslo_sliv'], [/масло|фритюр/, 'maslo_rast'],
    [/моцарел/, 'motsarella'], [/(^| )сыр( |$)|пармезан|сулугун|брынз|фетакс/, 'syr'], [/творог|творож/, 'moloko'], [/сливк|молок|кефир|катык/, 'moloko'], [/яйц|желток|(^| )бел(ок|ки)( |$)/, 'yaitso'],
    [/тефтел|котлет|фарш|зраз|люля/, 'farsh'], [/крыл|окороч|бедро|голен/, 'krylya'], [/печень/, 'myaso'],
    [/кур[иы]|индей|утк|цыпл|грудка/, 'ptitsa'], [/говяд|говди|телят|баран|(^| )мяс|гуляш/, 'myaso'], [/семг|рыб|лосос|минта|форел|скумбр|кревет|горбуш|сельд|(^| )кета( |$)|окун|краб/, 'ryba'],
    [/тест|пельмен|вареник|манты/, 'testo'], [/мука|дрожж|крахмал|разрыхл/, 'muka'],
    [/лапш|макарон|спагет|вермиш|(^| )паста/, 'makarony'], [/(^| )рис( |$)|плов/, 'ris'], [/греч|булгур|перлов|чечев|круп|пшен|овсян|геркул/, 'krupy'],
    [/горош|горох|кукуруз|фасол/, 'goroshek'], [/маслин|оливк/, 'maslini'], [/орех|миндал|кунжут|семеч|фисташ|арахис/, 'orehi'], [/изюм|кураг|чернослив|сухофр|финик/, 'suhofrukty'],
    [/перец (ч|мол|душ|горош)|специ|лавр|приправ|паприк|зира|хмели|орегано|куркум|горчиц/, 'spetsii'], [/соль|сахар|сода|ванил|пудр/, 'sol'], 
    [/перец|перц/, 'perets'], [/укроп|петруш|кинз|базилик|зелень|лук зел/, 'zelen'], [/салат[аы]?( |$)|айсберг|руккол|пекинск/, 'salat'],
    [/гриб|шампин|вешен/, 'griby'], [/морков/, 'morkov'], [/чеснок/, 'chesnok'], [/(^| )лук/, 'luk'], [/карто/, 'kartofel'], [/помид|черри|томат/, 'pomidor'], [/огур/, 'ogurets'], [/свекл/, 'svekla'], [/броккол|цветн/, 'brokkoli'], [/капуст/, 'kapusta'], [/кабач|цукин|баклаж/, 'kabachok'],
    [/яблок|лимон|ягод|клюкв|вишн|банан|апельс|персик|ананас/, 'frukty'],
  ];
  const GROUPS = [[/мяс/, 'myaso'], [/птиц/, 'ptitsa'], [/рыб/, 'ryba'], [/молоч|сыр|яйц/, 'syr'], [/колбас/, 'kolbasa'], [/овощ/, 'ovoshchi'], [/тест/, 'testo'], [/фрукт|ягод/, 'frukty']];
  const words = t => String(t || '').toLowerCase().replace(/ё/g, 'е').replace(/[^a-zа-я0-9]+/g, ' ').trim();
  const pic = x => { const n = words(x.имя), g = words(K.store.get(x.продукт)?.группа); return (RULES.find(r => r[0].test(n)) || GROUPS.find(r => r[0].test(g)) || [0, 'ostalnoe'])[1]; };
  /* пометки поваров («п/ф», «нов», дата) в крупной подписи мешают; полное название — в таблице ниже */
  const plain = t => K.cap(String(t || '').replace(/(^|\s)(п\/ф|нов|л)\.?(?=\s|$)/gi, ' ').replace(/\s\d{2}[ .]\d{2}[ .]\d{2,4}/g, '').replace(/\sМ$/, '').replace(/\s+/g, ' ').trim()).replace(/\\/g, '/').replace(/,(?=[а-яё])/gi, ', ').replace(/\//g, '/\u200b').replace(/(^|\s)([а-яё]{1,2})\/\u200b(?=[а-яё]{1,2}(\s|$))/gi, '$1$2/\u2060') || t;

  /* сверху самый дорогой; больше семи — семь самых дорогих и «остальное». Размер картинки — доля в деньгах или в весе порции */
  const grams = x => { const v = x.нетто ?? x.брутто, k = { г: 1, гр: 1, мл: 1, кг: 1000, л: 1000 }[String(x.ед || 'г').toLowerCase().replace('.', '')]; return K.has(v) && k ? v * k : null; };
  const layers = b => {
    const p = [...(b.состав || [])].sort((a, c) => (c.сумма ?? -1) - (a.сумма ?? -1)), sum = (l, f) => { const v = l.map(f).filter(K.has); return v.length ? v.reduce((s, x) => s + x, 0) : null; };
    const money = sum(p, x => x.сумма), weight = p.every(x => grams(x) !== null) ? sum(p, grams) : null; // хоть один вес неизвестен — доли веса не считаем
    const make = (l, o) => { const m = sum(l, x => x.сумма), g = sum(l, grams); return { ...o, m: money && m !== null ? m / money : null, g: weight && g !== null ? g / weight : null }; };
    const one = x => make([x], { t: plain(x.имя), id: K.store.get(x.продукт) ? x.продукт : null, img: pic(x), sub: [K.has(x.нетто ?? x.брутто) ? `${K.num(x.нетто ?? x.брутто, 1)}\u00a0${x.ед || 'г'}` : '', K.has(x.сумма) ? K.num(x.сумма, x.сумма < 10 ? 1 : 0) + '\u00a0₽' : 'нет цены'].filter(Boolean).join(' · ') });
    if (p.length <= MAX) return p.map(one);
    const r = p.slice(MAX), rub = sum(r, x => x.сумма);
    return [...p.slice(0, MAX).map(one), make(r, { t: 'Остальное', id: null, img: 'ostalnoe', sub: `${K.count(r.length, ['продукт', 'продукта', 'продуктов'])}${rub !== null ? ' · ' + K.num(rub, rub < 10 ? 1 : 0) + '\u00a0₽' : ''}` })];
  };
  /* площадь картинки растёт вместе с долей, но самая маленькая остаётся узнаваемой */
  const size = (L, by) => { const top = Math.max(...L.map(x => x[by] || 0)) || 1; return L.map(x => x[by] === null ? .62 : +(.62 + .58 * Math.sqrt(x[by] / top)).toFixed(2)); };
  const share = x => x === null ? '' : x < .01 ? '<\u00a01\u00a0%' : K.pct(x);
  const WORD = { m: ['По деньгам', 'Чем дороже в порции, тем крупнее'], g: ['По весу', 'Чем тяжелее в порции, тем крупнее'] };
  const scale = (box, L, by) => {
    const z = size(L, by); K.$$('.pl-l', box).forEach((e, i) => { e.style.setProperty('--z', z[i]); K.$('em', e).textContent = share(L[i][by]); });
    K.$$('.pl-by button', box).forEach(e => e.setAttribute('aria-pressed', e.dataset.v === by)); K.$('.pl-h', box).textContent = WORD[by][1];
  };
  K.acts['plate-by'] = el => { K.st.plateBy = el.dataset.v; const box = K.$('#plate'); if (box._L) scale(box, box._L, el.dataset.v); };

  const load = names => Promise.all([...new Set(names)].map(n => new Promise(ok => { const i = new Image(); i.onload = i.onerror = ok; i.src = `${DIR}${n}.webp`; })));

  /* маленькая картинка продукта для списков; грузится, только когда строка на экране. Хозтовары и упаковка — без картинки */
  K.pic = p => { const n = pic({ имя: p.имя, продукт: p.id }), no = n === 'ostalnoe' || /хоз|упак|посуд|инвент/i.test(p.группа || ''); return `<span class="pi" aria-hidden="true">${no ? '' : `<img src="${DIR}${n}.webp" alt="" loading="lazy" decoding="async" onerror="this.remove()">`}</span>`; };

  /* готовое блюдо: рисунок по названию, один на обе кухни. Нет рисунка — карточка как раньше, с кнопкой у состава */
  const DISH = [
    [/манты/, 'manty'], [/компот/, 'kompot_stakan'], [/(^| )морс( |$)/, 'mors'], [/бизнес ланч/, 'lanch'], [/^карт\S* пюре/, 'pyure'], [/треугольник/, 'treugolnik'], [/токмач|^лапша домашняя/, 'tokmach'], [/^плов/, 'plov'], [/губадия/, 'gubadiya'],
    [/^капуст(а яз|ный салат)/, 'kapustnyi'], [/оливье/, 'olivye'], [/^самса/, 'samsa'], [/^(куриная котлета|котлета куриная)/, 'kotleta_kur'], [/^татарский суп/, 'tatarskiy_sup'], [/^борщ/, 'borshch'], [/^сельдь под шубой/, 'seld_shuba'], [/^кыстыб/, 'kystybyi'], [/^рис отварной/, 'ris'], [/^лагман \d/, 'lagman'], [/^цезарь/, 'tsezar'],
    [/^паста с ветчиной/, 'pasta'], [/^тефтели/, 'tefteli'], [/горбуша/, 'gorbusha'], [/^свекла с/, 'svekla_orehi'], [/^запечен+ая телятина/, 'telyatina'], [/^солянка/, 'solyanka'], [/^макароны$/, 'makarony_garnir'], [/^(говяжья котлета|котлета говяж)/, 'kotleta_gov'], [/^пицца домашняя/, 'pizza_dom'], [/^гречка/, 'grechka'],
    [/^сметанник/, 'smetannik'], [/^пельмени с бульоном/, 'pelmeni_bulon'], [/^шашлыки? из кур/, 'shashlyk_kur'], [/^мясо по татарски$/, 'myaso_tat'], [/^королевская ватрушка/, 'vatrushka'],
  ];
  K.dishPic = b => { const n = words(b.имя), r = DISH.find(r => r[0].test(n)); return r ? `img/dish/${r[1]}.webp` : null; };
  const TXT = el => el.classList.contains('hd') ? ['Разобрать блюдо', 'Собрать блюдо'] : ['Разобрать тарелку', 'Собрать тарелку'];

  K.plate = {
    /* рисунок сверху карточки; разбирается, если есть из чего и движение не выключено */
    hero(b) {
      const src = K.dishPic(b); if (!src) return '';
      const im = `<img src="${src}" alt="" decoding="async" onerror="this.parentNode.classList.add('no')"><small>рисунок</small>`;
      return (b.состав || []).length > 1 && !K.calm() ? `<button type="button" class="hd pl-b" data-act="plate" data-v="${K.esc(b.id)}" aria-expanded="false">${im}<em>${K.ic('plate')}<span>Разобрать блюдо</span></em></button><div class="plate" id="plate" hidden></div>` : `<div class="hd">${im}</div>`;
    },
    /* при «Меньше движения» кнопки нет: те же данные — в круге и таблице */
    button: b => !K.dishPic(b) && (b.состав || []).length > 1 && !K.calm() ? `<button type="button" class="btn ghost full pl-b" data-act="plate" data-v="${K.esc(b.id)}" aria-expanded="false">${K.ic('plate')}<span>Разобрать тарелку</span></button><div class="plate" id="plate" hidden></div>` : '',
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
      el.setAttribute('aria-expanded', 'false'); label.textContent = TXT(el)[0]; box.classList.remove('up');
      setTimeout(() => { if (el.getAttribute('aria-expanded') === 'false') { box.hidden = true; el.classList.remove('off'); } }, 620);
      return;
    }
    const b = K.store.get(el.dataset.v), L = layers(b), n = L.length, dish = el.classList.contains('hd') && !el.classList.contains('no') ? K.dishPic(b) : null;
    el.disabled = true; label.textContent = 'Поднимаю…';
    await load([...L.map(x => x.img), 'tarelka']);
    el.disabled = false; if (!el.isConnected) return;
    el.setAttribute('aria-expanded', 'true'); label.textContent = TXT(el)[1]; el.classList.add('off');
    const can = ['m', 'g'].filter(k => L.some(x => x[k] !== null)), by = can.includes(K.st.plateBy) ? K.st.plateBy : can[0];
    box._L = L; box.style.setProperty('--n', n); box.classList.toggle('many', n > 6);
    /* i = 0 — верхний слой; k — номер снизу, от него высота и задержка */
    box.innerHTML = `${can.length > 1 ? `<div class="pl-by">${K.seg('plate-by', can.map(k => [k, WORD[k][0]]), by)}</div>` : ''}${can.length ? '<p class="pl-h"></p>' : ''}<div class="pl-s"><img class="pl-t" src="${DIR}tarelka.webp" alt="">${dish ? `<img class="pl-d" src="${dish}" alt="">` : ''}${L.map((x, i) => { const k = n - i, tag = x.id ? 'a' : 'div'; return `<${tag} class="pl-l" ${x.id ? `href="#/produkty/${K.esc(x.id)}"` : ''} style="--k:${k}"><i></i><img src="${DIR}${x.img}.webp" alt="" onerror="this.onerror=null;this.src='${DIR}ostalnoe.webp'"><span><b>${K.esc(x.t)}</b>${x.sub}<em></em></span></${tag}>`; }).join('')}</div>`;
    if (can.length) scale(box, L, by);
    box.hidden = false; void box.offsetHeight; box.classList.add('up'); turn(box);
    /* сначала складывается рисунок блюда, потом подвигаем экран — иначе он перескочит */
    setTimeout(() => { if (box.isConnected && !box.hidden) box.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, dish ? 430 : 0);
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
