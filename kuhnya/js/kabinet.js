/* «Кабинеты»: хозяин видит сайт таким, каким его видит сотрудник, — те же разделы, тот же первый экран.
   Отдельного входа нет: берутся записи хозяина и отбираются по правам из хранилища (info) — тем же, по которым оно отвечает человеку.
   Открывается кнопкой «Кабинеты» или сразу адресом #/kab/<кто> (так ведёт Мастерская); <кто> — ключ человека в хранилище.
   Имён и кодов людей в коде нет. Только просмотр: ни ответы, ни история, ни пройденные подсказки отсюда не пишутся. */
(() => {
  const HEAVY = ['karta', 'zagotovka'], FRESH = 12 * 36e5, WHO = [['lyudi', /^бухгалтер/i], ['karta', /^завпроизводств/i]]; // чья должность в «кому» — по тому, что человеку открыто
  let info = null, back = null, seq = 0, going = false, now = null, asking = null, peeled = false; // back — всё своё, пока открыт чужой кабинет; going — он ещё открывается; now — кого просят адресом
  const me = () => K.store.source?.dom || K.store.source?.me || '', key = () => `kuhnya.dannye.${me()}.kabinety`;

  /* ---------- люди и права ---------- */
  const keep = o => {
    const v = o.rules?.виды || {}; info = { at: Date.now(), ver: K.VER, me: me(), owner: o.owner, ai: o.ai, people: o.people || {}, rest: o.rules?.обычно?.видят, see: Object.fromEntries(Object.entries(v).map(([k, r]) => [k, r.видят])), put: Object.fromEntries(Object.entries(v).map(([k, r]) => [k, r.пишут])) };
    try { K.store.disk().setItem(key(), JSON.stringify(info)); } catch (e) { /* спросим в следующий раз */ }
  };
  const read = () => { if (info?.me === me()) return info; info = null; try { const v = JSON.parse(K.store.disk().getItem(key())); if (v?.me === me()) info = v; } catch (e) { /* копии нет */ } return info; };
  const people = () => { const i = me() && read(); return i && i.owner === i.me ? Object.entries(i.people).filter(([k]) => k !== i.owner && k !== i.ai) : []; };
  const rule = k => { const i = read(); return i.see[k] === undefined ? i.rest : i.see[k]; };
  const whole = (who, k) => { const v = rule(k); return Array.isArray(v) ? v.includes(who) : ['все', 'люди'].includes(v); };
  const only = (who, recs) => {
    const zs = recs.filter(r => r.kind === 'zamech'), to = new Set(zs.filter(r => r.data?.мяч === who).map(r => r.data.кому)), job = WHO.filter(([k]) => whole(who, k)).map(x => x[1]);
    const note = r => r.data?.мяч !== info.owner && (to.size ? to.has(r.data?.кому) : job.some(q => q.test(r.data?.кому || ''))), his = new Set(zs.filter(note).map(r => r.id)); // что ещё решает хозяин, сотруднику не уходит
    return recs.filter(r => { const v = rule(r.kind); return whole(who, r.kind) || (v === 'список' && r.kind === 'zamech' && his.has(r.id)) || (v === 'автор' && (r.by === who || (r.by === info.ai && his.has(r.data?.замечание)))); });
  };
  /* люди и права меняются редко: спрашиваем раз в полдня и только у того, кому открыта вся кухня */
  const can = () => !!(back?.src || K.store.source)?.info && (!!back || K.store.has('svodka', 'blyudo'));
  /* early — записи ещё едут, и чей это вход, не знаем: чужой ответ не запоминаем */
  const look = (force, early) => {
    const src = back?.src || K.store.source, i = read(); if (!(early ? src?.info : can()) || (!force && i && i.ver === K.VER && Date.now() - i.at < FRESH)) return Promise.resolve();
    if (asking?.src === src) return asking.p; // второй раз о том же не спрашиваем
    const a = asking = { src }; a.p = (async () => {
      try { const o = await src.info(); if ((back?.src || K.store.source) !== src || (early && o.owner !== src.me)) return; keep(o); if (!back && K.cur.sec) { K.nav(); K.top(); } } catch (e) { /* в другой раз */ } finally { if (asking === a) asking = null; }
    })(); return a.p;
  };

  /* ---------- источник: записи хозяина, показанные как чужие ---------- */
  const no = async () => { throw Object.assign(new Error('prosmotr'), { code: 'prosmotr' }); };
  const eyes = who => { const b = back; return {
    me: who, view: true, dom: b.src.me, temp: b.src.temp, files: b.src.files, exit: true, may: async k => { const v = read()?.put?.[k]; return Array.isArray(v) ? v.includes(who) : ['все', 'люди'].includes(v); }, create: no, put: no, remove: no, file: id => b.src.file(id), photo: id => b.src.photo(id),
    async load(old, since, kinds) {
      if (kinds) { if (!kinds.every(k => whole(who, k))) return no(); return b.src.load(old, since, kinds); }
      const way = b.way = Promise.all([b.src.load(b.recs, since), look(true)]).then(([r]) => {
        const at = new Date().toISOString(); b.recs = r.recs || r; b.since = r.since || 0; b.at = at; b.offline = false; b.fresh = true; if (!since) { b.full = at; b.ver = K.VER; }
      }).finally(() => { if (b.way === way) b.way = null; });
      await way; return { recs: only(who, b.recs), since: b.since };
    },
  }; };

  /* ---------- войти и вернуться ---------- */
  const clean = () => { K.closeDialog(); K.pom?.hide(); K.cur = { sec: null, id: null }; K.$('#detail').hidden = true; K.$('#detail').innerHTML = ''; K.$('#scrim').hidden = true; K.$('#dock').hidden = true; document.body.classList.remove('with-detail', 'with-dock'); };
  const boxes = () => { for (const k of HEAVY) if (K.extra.box[k]?.recs.length) back.box[k] = { ...K.extra.box[k], busy: null }; }; // карты, скачанные в просмотре, пригодятся и дома
  const hold = () => { K.big(false); K.$('#top').innerHTML = K.$('#note').innerHTML = K.$('#bottom').innerHTML = K.$('#side').innerHTML = ''; K.$('#view').innerHTML = '<div class="empty"><b>Загружаю…</b></div>'; };
  /* o — открыли адресом: куда потом вернуться (n — номер шага, h — адрес, y — место), base — своего экрана в истории ещё нет, stay — это уже её экран (перезагрузка, «вперёд») */
  const enter = async (who, o) => {
    const s = K.store, late = !!s.busy, my = ++seq; if (s.source.me === who) return K.closeDialog();
    if (back) boxes(); else { K.log?.('кабинет', who); HEAVY.forEach(k => K.extra.kept(k)); back = { src: s.source, recs: s.recs, at: s.at, since: s.since, full: s.full, ver: s.ver, offline: s.offline, box: K.extra.box, st: K.st, n: o ? o.n : history.state?.n ?? K.step.n, h: o ? o.h : location.hash || '#/', y: o ? o.y : K.scroller().scrollTop }; history.scrollRestoration = 'manual'; } // место на своём экране помним сами: браузер ставит его позже и сбивает
    going = true; clean(); K.st = {}; K.extra.box = {}; s.busy = null; s.source = eyes(who); s.set(only(who, back.recs));
    for (const k of HEAVY) { if (!whole(who, k)) K.extra.of(k).read = true; else if (back.box[k]) K.extra.box[k] = { ...back.box[k], busy: null }; } // закрытое человеку не берём и с устройства
    bar();
    if (K.needKarta() && !K.extra.has('karta')) { hold(); await K.needKarta(); if (my !== seq || !back) return; }
    going = false;
    if (o?.base) history.replaceState(K.step = { k: 1, n: o.n, from: null, h: o.h }, '', o.h); // под её экраном — свой: «назад» ведёт туда, а не с сайта
    if (!o?.stay) history[o && !o.base ? 'replaceState' : 'pushState'](null, '', '#/' + K.first().id);
    K.route(true); K.scroller().scrollTop = 0; K.$('#view').focus({ preventScroll: true });
    if (late) { await s.refresh(); if (my === seq && back) K.soft(); } // зашли, пока ехали свежие данные, — довезти их и сюда
  };
  const home = () => {
    if (!back) return; seq++; going = false; boxes(); const b = back, s = K.store; back = null; clean();
    const take = () => { for (const k of ['at', 'since', 'full', 'ver', 'offline']) s[k] = b[k]; if (b.fresh) s.save(); };
    s.source = b.src; s.busy = null; K.st = b.st; K.extra.box = b.box; s.set(b.recs); take();
    /* вышли, пока ехали свежие данные, — они пригодятся и дома, заново не спрашиваем */
    if (b.way) { const p = s.busy = b.way.then(() => { if (s.source !== b.src || back) return 'vyshli'; s.set(b.recs); take(); K.soft(); }, e => e.code === 'pin' ? 'pin' : void (s.offline = true)).finally(() => { if (s.busy === p) s.busy = null; }); }
    bar(); K.log?.('кабинет', 'свой'); K.route(true); if (location.hash === b.h || (b.h === '#/' && !location.hash)) K.scroller().scrollTop = b.y; history.scrollRestoration = 'auto';
  };
  /* назад — ровно туда, где были: шагами браузера, поэтому и кнопка «назад» телефона выводит из чужого кабинета */
  const leave = () => {
    if (!back) return K.closeDialog(); K.closeDialog(); const b = back, d = (history.state?.n ?? 0) - b.n;
    if (d > 0) history.go(-d); setTimeout(() => { if (back === b) { history.replaceState(null, '', b.h); home(); } }, d > 0 ? 600 : 0);
  };
  addEventListener('popstate', () => { if (back && history.state?.k && history.state.n <= back.n) home(); });
  K.acts.kab = el => { const v = el.dataset.v; if (!v) return leave(); if (people().some(([k]) => k === v)) enter(v); };

  /* ---------- адрес #/kab/<кто> ---------- */
  const knows = who => people().some(([k]) => k === who);
  /* кого просят: адресом — или это её экран, записанный в истории браузера (перезагрузка, «вперёд», «назад» из другого кабинета). null — никого */
  const asked = () => {
    const m = /^#\/kab(?:\/([^/?]*).*)?$/.exec(K.addr()), k = history.state?.kab; if (m) { try { return { who: decodeURIComponent(m[1] || '') }; } catch (e) { return { who: '' }; } }
    return k && !going && k.who !== (back ? K.store.source.me : '') ? { who: k.who, was: k } : null;
  };
  const visit = async (a, t) => {
    const s = K.store, src = s.source, { who, was } = a, o = was ? { n: was.n, h: was.h, y: 0, stay: true } : K.step.n < 0 ? { n: 0, h: '#/', y: 0, base: true } : { n: K.step.n, h: K.step.h, y: K.scroller().scrollTop };
    if (!knows(who) && can()) { // прав ещё нет или человека в них нет — спросить; свежие записи уже в пути — войти с ними
      clean(); hold(); if (!(info && Date.now() - info.at < 6e4)) await look(true); if (knows(who)) await s.busy; if (now !== t || s.source !== src) return;
    }
    if (!knows(who)) { history.replaceState(null, '', '#/'); if (back) home(); else K.route(true); return; } // не хозяин или такого человека нет — обычная главная
    if (back && src.me === who) { K.closeDialog(); history.replaceState(null, '', '#/' + K.first().id); K.route(true); K.scroller().scrollTop = 0; return; }
    await enter(who, o);
  };
  /* спрашивает K.route перед каждым экраном: true — рисовать нечего, кабинет откроется сам */
  const door = () => {
    const a = asked(); if (!a) return going; if (now?.who === a.who) return true;
    const t = now = { who: a.who }; t.p = visit(a, t).finally(() => { if (now === t) now = null; }); return true;
  };
  const early = () => { const a = asked(); if (a && !knows(a.who)) look(true, true); };
  /* обёртку ссылки снимает скрипт замечаний и берёт из неё свой ключ: сменить адрес раньше — ключ пропадёт. Он выполняется до DOMContentLoaded; не дождались — открываем так */
  const peel = () => { if (peeled || !location.hash.startsWith('#zam=') || !asked()) return null; return new Promise(ok => { document.addEventListener('DOMContentLoaded', ok, { once: true }); setTimeout(ok, 5000); }); };
  document.addEventListener('DOMContentLoaded', () => { peeled = true; });

  /* ---------- вид ---------- */
  const bar = () => {
    let e = K.$('#kab'); if (!e) { e = document.createElement('div'); e.id = 'kab'; e.className = 'kab'; e.setAttribute('role', 'region'); e.setAttribute('aria-label', 'Просмотр чужого кабинета'); document.body.append(e); }
    e.hidden = !back; document.body.classList.toggle('kab-on', !!back); e.innerHTML = back ? `<span class="kab-t">${K.ic('eye')}<span>Просмотр</span></span>${K.seg('kab', [['', 'Мой'], ...people().map(([k, n]) => [k, K.esc(n)])], K.store.source.me)}` : '';
  };
  /* какие разделы увидит человек: на миг подставляем его записи и спрашиваем сами разделы */
  const opens = who => {
    const s = K.store, was = [s.kinds, K.extra.box], g = {}; only(who, back?.recs || s.recs).forEach(r => (g[r.kind] ||= []).push({ id: r.id, kind: r.kind, ...r.data }));
    try { s.kinds = g; K.extra.box = Object.fromEntries(HEAVY.map(k => [k, { recs: whole(who, k) ? [1] : [], idx: {}, read: true }])); return K.sections.filter(x => !x.foot && K.open(x)).map(x => x.short || x.title); } finally { [s.kinds, K.extra.box] = was; }
  };
  K.acts.kabs = () => {
    const cur = back ? K.store.source.me : '', row = (v, t, sub) => `<button type="button" class="kab-i" data-act="kab" data-v="${K.esc(v)}" ${v === cur ? 'aria-current="true"' : ''}>${K.ic(v ? 'eye' : 'home')}<span><b>${t}</b><small>${sub}</small></span>${v === cur ? '<em>сейчас</em>' : K.ic('next')}</button>`;
    K.dialog(`<div class="dlg-h"><h2>Кабинеты</h2><button type="button" class="ib" data-act="dlg-close" aria-label="Закрыть">${K.ic('x')}</button></div><div class="kab-l">${row('', 'Мой', 'Все разделы')}${people().map(([k, n]) => row(k, K.esc(n), K.esc(opens(k).join(', ')) || 'Пока ничего не открыто')).join('')}</div><p class="mut sm">Чужой кабинет — только посмотреть: ответы и отметки оттуда не отправляются.</p>`);
  };
  K.kab = { look, door, early, peel, opening: () => now?.p || null, mark: () => back ? { who: K.store.source.me, n: back.n, h: back.h } : undefined, on: () => !!back, btn: cls => !back && people().length ? `<button type="button" class="${cls}" data-act="kabs">${K.ic('eye')}<span>Кабинеты</span></button>` : '', home: cls => `<button type="button" class="${cls}" data-act="kab" data-v="">${K.ic('back')}<span>Вернуться к себе</span></button>` };
  const out = K.logout; K.logout = m => { now = null; going = false; if (back) { seq++; K.store.source = back.src; K.st = back.st; back = null; bar(); history.scrollRestoration = 'auto'; } info = null; return out(m); };
})();
