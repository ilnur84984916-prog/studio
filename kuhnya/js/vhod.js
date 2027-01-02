/* Вход по PIN и связь с хранилищем. K.connect() отдаёт источник данных для K.store.
   PIN лежит только в браузере: насовсем — если человек поставил галочку, иначе до закрытия вкладки. */
(() => {
  const KEY = 'kuhnya.vhod', WAIT = 90000, PAGE = 500, SIDE = 1600;
  const DISKS = ['localStorage', 'sessionStorage'];
  const fail = code => Object.assign(new Error(code), { code });

  const read = () => {
    for (const d of DISKS) try { const v = JSON.parse(window[d].getItem(KEY)); if (v?.pin && v.me) return { ...v, temp: d === 'sessionStorage' }; } catch (e) { /* нет записи */ }
    return null;
  };
  const wipe = () => DISKS.forEach(d => { try { window[d].removeItem(KEY); } catch (e) { /* нечего */ } });
  const keep = (v, always) => { wipe(); try { window[DISKS[always ? 0 : 1]].setItem(KEY, JSON.stringify(v)); } catch (e) { /* спросим PIN в следующий раз */ } };

  /* text/plain — иначе браузер шлёт предварительный запрос, а пересылка на него не отвечает.
     Ответ бывает и через 30 секунд, поэтому ждём долго */
  const call = async (pin, action, body = {}, keepalive = false) => {
    const stop = new AbortController(), t = setTimeout(() => stop.abort(), WAIT);
    let o;
    try {
      const r = await fetch(K.API, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify({ ...body, pin, action }), signal: stop.signal, keepalive, credentials: 'omit', referrerPolicy: 'no-referrer' });
      o = await r.json();
    } catch (e) { throw fail('net'); } finally { clearTimeout(t); }
    if (!o?.ok) throw fail(o?.error || 'server');
    return o;
  };

  /* запись приходит плоской ({id, kind, …поля}) или с полями в data — сайту всё равно. by — чей ответ: нужно «Кабинетам» */
  const norm = ({ id, kind, _u, _by, _del, data, ...rest }) => ({ id, kind, ...(kind === 'otvet' && _by ? { by: _by } : {}), data: data && typeof data === 'object' && !Array.isArray(data) ? { ...rest, ...data } : rest });

  const base64 = blob => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result.split(',')[1]); r.onerror = () => no(fail('big')); r.readAsDataURL(blob); });
  /* фото с телефона уменьшаем: быстрее уходит и не занимает место */
  const shrink = async f => {
    try {
      const im = await createImageBitmap(f), k = Math.min(1, SIDE / Math.max(im.width, im.height)), c = document.createElement('canvas');
      c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
      const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height);
      const b = await new Promise(ok => c.toBlob(ok, 'image/jpeg', .82)); if (b) return b;
    } catch (e) { /* формат браузеру незнаком — отправим как есть */ }
    if (f.size > 1e7) throw fail('big');
    return f;
  };

  /* историю действий сайт только пишет; качать её на телефон незачем */
  const kinds = () => [...new Set(['svodka', 'blyudo', 'dengi', 'produkt', 'korzina', 'nedelya', 'chelovek', 'delo', 'zamech', 'obsluzh', 'pechat', 'sdelano', 'otvet', 'menyu', 'cena', 'rolik', 'sosed', 'sosed_cena', 'ideya', 'iftar', 'nabor', 'soobshchenie', ...K.sections.flatMap(s => s.kinds || [])])];

  const PRE = { pechat: 'r', sdelano: 's', otvet: 'a', rolik: 'v', menyu: 'm', soobshchenie: 'x', ideya: 'i', nabor: 'nb', podyom_da: 'pda', rost_n: 'rn' }, newId = kind => `${PRE[kind] || kind}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6).padEnd(4, '0')}`;
  const source = ({ pin, me, temp }, voshli) => {
    const tries = {}; // повтор после обрыва идёт под тем же номером, чтобы запись не задвоилась
    return {
      me, temp, voshli, files: true, exit: true,
      /* only — тяжёлые виды по одному (K.extra); без него — всё, что нужно остальному сайту */
      async load(old, since, only) {
        const kinds_ = only || kinds();
        const map = new Map(since ? old.map(r => [r.id, r]) : []), seen = new Map();
        for (let from = since || 0, whole = false; ;) {
          const o = await call(pin, 'get', whole ? { since: from, kinds: kinds_ } : { since: from, limit: PAGE, kinds: kinds_ });
          let fresh = 0;
          for (const r of o.records || []) {
            if (seen.get(r.id) === r._u) continue;
            seen.set(r.id, r._u); fresh++; r._del ? map.delete(r.id) : map.set(r.id, norm(r));
          }
          if (!o.more) return { recs: [...map.values()], since: o.serverTime || from };
          // записи последних ~15 секунд сервер отдаёт повторно; большую свежую пачку порциями не пройти — берём остаток разом
          if (whole) throw fail('server');
          whole = !fresh; from = Math.max(from, o.serverTime || 0);
        }
      },
      async create(kind, data, file) {
        const key = JSON.stringify([kind, data]), id = tries[key] ||= newId(kind), more = {};
        if (file) { const b = await shrink(file); more.фото = (await call(pin, 'file', { name: `${id}.${b.type === 'image/jpeg' ? 'jpg' : (file.name.split('.').pop() || 'img')}`, mime: b.type || 'application/octet-stream', data: await base64(b) })).file.id; }
        const o = await call(pin, 'put', { records: [{ id, kind, data: { ...data, ...more } }] });
        if (o.full) throw fail('full');
        if (!o.saved?.some(s => s.id === id)) throw fail('prava');
        delete tries[key];
        return { id, data: more };
      },
      /* номера новым записям даём один раз: повтор после обрыва не заведёт блюда дважды */
      async put(kind, list) {
        list.forEach((r, i) => { r.id ||= tries[JSON.stringify([kind, r.data])] ||= newId(kind) + i.toString(36); });
        for (let i = 0; i < list.length; i += 100) {
          const l = list.slice(i, i + 100), o = await call(pin, 'put', { records: l.map(({ id, data }) => ({ id, kind, data })) }), got = new Set((o.saved || []).map(s => s.id));
          if (o.full) throw fail('full'); if (l.some(r => !got.has(r.id))) throw fail('prava');
        }
        list.forEach(r => { delete tries[JSON.stringify([kind, r.data])]; }); return list;
      },
      async remove(kind, id) { const o = await call(pin, 'put', { records: [{ id, kind, _del: true }] }); if (!o.saved?.some(s => s.id === id)) throw fail('prava'); },
      /* разрешено ли сайту создавать записи этого вида: правила ведут не здесь */
      async may(kind) { const o = await call(pin, 'info'), r = o.rules || {}, p = r.виды?.[kind]?.пишут ?? r.обычно?.пишут; return Array.isArray(p) ? p.includes(me) : p === 'хозяин' ? o.owner === me : ['все', 'люди'].includes(p); },
      info: () => call(pin, 'info'), // люди и права — для «Кабинетов» хозяина
      async log(id, data, leaving) { const o = await call(pin, 'put', { records: [{ id, kind: 'istoriya', data }] }, !!leaving); if (o.full) throw fail('full'); if (!o.saved?.some(s => s.id === id)) throw fail('prava'); },
      /* файл для просмотра на странице: лист меню, ролик или PDF для печати */
      async file(id) { const o = await call(pin, 'fileget', { file: id }); if (!/^(image\/(webp|jpeg|png)|video\/mp4|application\/pdf)$/.test(o.mime || '')) throw fail('server'); const s = atob(o.data), b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); return new Blob([b], { type: o.mime }); },
      async photo(id) { const o = await call(pin, 'fileget', { file: id }); if (!/^image\//.test(o.mime || '')) throw fail('server'); return `data:${o.mime};base64,${o.data}`; },
    };
  };

  /* установка на телефон: кнопка есть, только когда браузер готов поставить сайт приложением */
  K.isApp = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  K.installBtn = cls => window.__install && !K.isApp() ? `<button type="button" class="${cls}" data-act="install">${K.ic('phone')}<span>${cls === 'nb' ? 'Установить' : 'Установить как приложение'}</span></button>` : '';
  K.installReady = () => { const d = K.$('.login .inst'); if (d) d.innerHTML = K.installBtn('btn ghost full'); else if (K.cur.sec) K.nav(); };
  K.acts.install = async () => {
    const e = window.__install; if (!e) return; window.__install = null; K.closeDialog();
    e.prompt(); const { outcome } = await e.userChoice; K.toast(outcome === 'accepted' ? 'Устанавливается — значок «Кухня» появится на экране телефона' : 'Не установлено. Можно вернуться к этому позже'); K.installReady();
  };

  const SAY = { pin: 'Код не подошёл. Проверьте и введите ещё раз.', net: 'Нет связи. Проверьте интернет и попробуйте ещё раз.' };
  const ask = msg => new Promise(done => {
    K.$('#shell').classList.add('blank'); K.$('#view').className = 'view'; K.$('#note').innerHTML = ''; document.title = 'Вход — Платформа кухни';
    K.$('#view').innerHTML = `<form class="card login" id="login"><svg class="logo" viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="12"/><path d="M16 4a12 12 0 0 1 12 12"/></svg>
      <h1>Платформа кухни</h1>
      <label class="fld">Ваш код<input type="password" id="pin" inputmode="numeric" autocomplete="current-password" maxlength="64" required></label>
      <label class="chk"><input type="checkbox" id="keep" ${K.isApp() ? 'checked' : ''}><span>Больше не спрашивать на этом устройстве</span></label>
      <p class="say" id="say" role="alert">${K.esc(msg || '')}</p>
      <button type="submit" class="btn full" id="go">Войти</button><div class="inst">${K.installBtn('btn ghost full')}</div>${K.verBtn('')}</form>`;
    const f = K.$('#login'), inp = K.$('#pin'), say = K.$('#say'), go = K.$('#go');
    inp.focus({ preventScroll: true });
    f.onsubmit = async e => {
      e.preventDefault(); const pin = inp.value.trim(); if (!pin || go.disabled) return;
      go.disabled = true; go.textContent = 'Проверяю…'; say.textContent = '';
      const slow = setTimeout(() => { say.textContent = 'Сервер отвечает дольше обычного — подождите, до полутора минут.'; }, 8000);
      try {
        const { me } = await call(pin, 'ping'), always = K.$('#keep').checked;
        clearTimeout(slow); keep({ pin, me }, always); done(source({ pin, me, temp: !always }, true));
      } catch (err) {
        clearTimeout(slow); say.textContent = SAY[err.code] || 'Хранилище не отвечает. Попробуйте чуть позже.';
        go.disabled = false; go.textContent = 'Войти'; if (err.code === 'pin') inp.select();
      }
    };
  });

  K.connect = async msg => { if (!K.API) return null; const v = read(); return v ? source(v) : ask(msg); };

  /* выход стирает на устройстве и PIN, и копию данных */
  K.logout = msg => {
    K.logEnd?.(); K.mediaForget?.(); K.store.forget(); K.store.source = null; wipe(); K.closeDialog();
    K.cur = { sec: null, id: null }; K.$('#detail').hidden = true; K.$('#detail').innerHTML = ''; K.$('#scrim').hidden = true; K.$('#dock').hidden = true; K.big(false); K.$('#top').innerHTML = '';
    document.body.classList.remove('with-detail', 'with-dock'); K.start(msg);
  };
  K.acts['exit-yes'] = () => K.logout();
  K.acts.exit = () => K.dialog(`<div class="dlg-h"><h2>Выйти?</h2><button type="button" class="ib" data-act="dlg-close" aria-label="Закрыть">${K.ic('x')}</button></div>
    <p>На этом устройстве сотрутся код и копия данных. В хранилище всё останется.</p><button type="button" class="btn" data-act="exit-yes">Выйти</button><button type="button" class="btn ghost" data-act="dlg-close">Остаться</button>`);
  K.exitBtn = cls => K.store.source?.view ? K.kab.home(cls) : K.store.source?.exit ? `<button type="button" class="${cls}" data-act="exit" title="Выйти">${K.ic('exit')}<span>Выйти</span></button>` : '';

  K.acts.photo = async el => {
    K.dialog(`<div class="dlg-h"><h2>Фото</h2><button type="button" class="ib" data-act="dlg-close" aria-label="Закрыть">${K.ic('x')}</button></div><div id="ph"><p class="mut">Загружаю…</p></div>`);
    let h; try { h = `<img class="ph" src="${K.esc(await K.store.source.photo(el.dataset.v))}" alt="Фото к отметке">`; } catch (e) { h = `<p>Не открылось: ${K.why(e)}.</p>`; }
    const b = K.$('#ph'); if (b) b.innerHTML = h;
  };
})();
