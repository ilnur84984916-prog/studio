/* Заставка «Чай у окна»: утром за окном светает, днём солнце, вечером загорается лампа.
   Показывается после PIN и один раз за утро, день и вечер. Данные в это время уже загружаются; касание убирает её сразу. */
(() => {
  const DIR = 'img/zast/', KEY = 'kuhnya.zastavka', SHOW = 1300, OUT = 220, LATE = 700;
  const WORD = { utro: 'Доброе утро!', den: 'Добрый день!', vecher: 'Добрый вечер!' }, BEFORE = { utro: 'vecher', den: 'utro', vecher: 'den' };
  const part = d => { const h = d.getHours(); return h >= 4 && h < 11 ? 'utro' : h >= 11 && h < 17 ? 'den' : 'vecher'; };
  /* ночь после полуночи — ещё вчерашний вечер */
  const mark = d => { const x = new Date(d); if (x.getHours() < 4) x.setDate(x.getDate() - 1); return `${K.iso(x)} ${part(d)}`; };
  const seen = () => { try { return localStorage.getItem(KEY); } catch (e) { return null; } }, keep = v => { try { localStorage.setItem(KEY, v); } catch (e) { /* покажем ещё раз */ } };
  const load = names => Promise.all(names.map(n => new Promise((ok, no) => { const i = new Image(); i.onload = ok; i.onerror = no; i.src = `${DIR}${n}.webp`; })));

  /* after — сразу после PIN; empty — показать пока нечего, держим до прихода данных. Возвращает «данные пришли» */
  K.zastavka = ({ after, empty }) => {
    const d = K.now(), now = part(d), was = BEFORE[now], t0 = Date.now(); let ready = !empty, box = null, timer = 0, gone = false;
    const close = fast => { if (gone) return; gone = true; clearTimeout(timer); if (!box) return; box.classList.add(fast === true ? 'fast' : 'out'); setTimeout(() => box.remove(), fast === true ? 90 : OUT); };
    const plan = () => { clearTimeout(timer); if (box) timer = setTimeout(close, Math.max(0, SHOW - (Date.now() - box._t))); };
    if (!K.calm() && (after || seen() !== mark(d))) load([was, now, 'par']).then(() => {
      /* картинки пришли поздно, а экран уже открыт — не закрываем его, покажем в следующий раз */
      if (gone || (ready && !after && Date.now() - t0 > LATE)) return;
      keep(mark(d)); box = document.createElement('div'); box.className = `zst ${now}`; box.setAttribute('aria-hidden', 'true'); box._t = Date.now();
      box.innerHTML = `<div class="zst-s"><img class="w" src="${DIR}${was}.webp" alt=""><img class="n" src="${DIR}${now}.webp" alt=""><img class="p" src="${DIR}par.webp" alt=""></div><b>Сады</b><span>${WORD[now]}</span><small>Загружаю данные…</small>`;
      box.addEventListener('pointerdown', () => { if (ready) close(true); }); document.body.append(box);
      if (ready) plan(); else timer = setTimeout(() => box.classList.add('wait'), 1800);
    }).catch(() => { /* без заставки сайт открывается как обычно */ });
    return () => { ready = true; plan(); };
  };
  /* остальные картинки — когда сайт уже открыт и свободен: в следующий раз заставка появится сразу */
  K.zastavkaAhead = () => { if (!K.calm()) setTimeout(() => load(Object.keys(WORD).concat('par')).catch(() => {}), 4000); };
})();
