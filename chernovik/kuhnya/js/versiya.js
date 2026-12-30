/* Версия: какая открыта, нет ли на сайте новее, и обновление — одинаково в браузере и в приложении на телефоне.
   Сравниваем с кодом, который работает сейчас (K.VER), а не с запомненным номером: у браузера и приложения на одном телефоне
   память общая, и приложение считало бы себя новым, хотя обновился только браузер.
   Проверяем при открытии, при возвращении на экран и по кнопке «Обновить». */
(() => {
  const SEEN = 'kuhnya.versiya', TRY = 'kuhnya.obnovlenie', PAUSE = 10 * 60e3;
  let site = '', date = '', state = '', busy = null, touched = false, wait = false, last = 0;
  const get = (d, k) => { try { return window[d].getItem(k); } catch (e) { return null; } }, put = (d, k, v) => { try { v === null ? window[d].removeItem(k) : window[d].setItem(k, v); } catch (e) { /* не запомнили */ } };
  const tried = () => { try { return JSON.parse(get('sessionStorage', TRY)); } catch (e) { return null; } };

  /* набранный ответ, приложенное фото и отмеченные блюда обновление стёрло бы — тогда ждём */
  const hands = () => !!K.st.menu?.sel?.size || !!K.dirty?.() || K.$$('textarea, input[type=text], input[type=password], input[type=file]').some(e => e.type === 'file' ? e.files.length : e.value.trim() && e.value !== e.defaultValue);
  const later = () => touched || hands() || K.$('#dlg').open;

  const inside = () => {
    const s = { ask: 'проверяю…', load: 'обновляю…', net: 'нет связи — не проверено' }[state] || (!site ? '' : site === K.VER ? 'последняя' + (date ? ', от ' + date : '') : `есть новая ${K.esc(site)} — нажмите`);
    return `${K.ic('refresh')}<span>Версия ${K.VER}${s ? `<small>${s}</small>` : ''}</span>`;
  };
  K.verBtn = cls => `<button type="button" class="ver ${cls}" data-act="ver">${inside()}</button>`;
  K.verNote = () => wait ? `<div class="note">${K.ic('refresh')}<span>Есть новая версия — ${K.esc(site)}.</span><button type="button" class="btn quiet" data-act="ver">Обновить</button></div>` : '';
  const draw = () => { K.$$('.ver').forEach(e => { e.innerHTML = inside(); }); if (K.cur.sec) K.note(); };

  /* сначала скачиваем всю новую версию в запас приложения и только потом перезапускаемся: на слабой связи не останется половина старого */
  const pull = async () => {
    const sw = navigator.serviceWorker; if (!sw?.controller) return true;
    const reg = await sw.getRegistration(); if (!reg) return true;
    await reg.update().catch(() => {});
    const w = reg.installing || reg.waiting;
    if (w) { await new Promise(ok => { const f = () => { if (w.state === 'activated' || w.state === 'redundant') ok(); }; w.addEventListener('statechange', f); setTimeout(ok, 6e4); f(); }); if (w.state === 'activated') return true; }
    return new Promise(ok => { const c = new MessageChannel(); setTimeout(() => ok(false), 6e4); c.port1.onmessage = e => ok(!!e.data?.ok); (reg.active || sw.controller).postMessage({ delo: 'obnovit' }, [c.port2]); });
  };
  const fresh = async hand => {
    const t = tried(), again = t && t.ver === site && Date.now() - t.at < PAUSE; // уже перезапускались ради неё — по кругу не ходим
    if (!hand && (again || later())) { wait = true; return; }
    if (hand && hands()) { wait = true; K.toast('Сначала отправьте или сотрите набранное — при обновлении оно пропадёт'); return; }
    state = 'load'; draw();
    const ok = await pull().catch(() => false); state = 'ok';
    if (!ok) { wait = true; if (hand) K.toast('Новая версия не скачалась — связь слабая. Попробуйте ещё раз'); return; }
    if (!hand && later()) { wait = true; return; }
    state = 'load'; put('sessionStorage', TRY, JSON.stringify({ ver: site, at: Date.now() })); location.reload();
  };
  const check = hand => {
    if (busy) return busy;
    if (!hand) touched = false; last = Date.now(); state = 'ask'; draw();
    return busy = (async () => {
      try {
        const r = await fetch('js/nastroyki.js?proverka=' + Date.now(), { cache: 'no-store', signal: AbortSignal.timeout?.(3e4) }), m = r.ok && /K\.VER = '([^']+)'/.exec(await r.text());
        if (!m) throw new Error('нет номера'); const d = r.headers.get('last-modified'); site = m[1]; date = d ? K.stamp(d) : ''; state = 'ok';
      } catch (e) { state = 'net'; }
      if (state === 'ok') { if (site === K.VER) wait = false; else await fresh(hand); }
    })().finally(() => { busy = null; draw(); });
  };
  K.verCheck = check;
  K.acts.ver = async () => { await busy; await check(true); if (state === 'net') K.toast('Нет связи — проверить версию не получилось'); else if (site === K.VER) K.toast(`Версия ${K.VER} — последняя`); };

  /* после обновления — один раз сказать, что оно прошло */
  K.verStart = () => {
    const was = get('localStorage', SEEN), t = tried(), old = 'v:' + location.pathname;
    if (t?.ver === K.VER || (was ? was !== K.VER : get('localStorage', old))) { K.toast(`Обновилось: версия ${K.VER}`); K.log?.('обновилось', K.VER, was || ''); }
    if (t?.ver === K.VER) put('sessionStorage', TRY, null);
    put('localStorage', SEEN, K.VER); put('localStorage', old, null);
  };

  for (const e of ['pointerdown', 'keydown']) addEventListener(e, () => { touched = true; }, true);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
  addEventListener('pageshow', e => { if (e.persisted) check(); });
  addEventListener('focus', () => { if (Date.now() - last > PAUSE) check(); });
  addEventListener('online', () => { if (state === 'net') check(); });
  /* ждали, пока человек закончит: перешёл на другой экран — обновляемся на нём */
  addEventListener('hashchange', () => setTimeout(() => { if (wait && !busy) { touched = false; busy = fresh().finally(() => { busy = null; draw(); }); } }, 50));
  check();
})();
