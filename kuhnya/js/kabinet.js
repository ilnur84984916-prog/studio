/* «Кабинеты»: хозяин видит сайт таким, каким его видит сотрудник, — те же разделы, тот же первый экран.
   Отдельного входа нет: берутся записи хозяина и отбираются по правам из хранилища (info) — тем же, по которым оно отвечает человеку.
   Имён и кодов людей в коде нет. Только просмотр: ни ответы, ни история, ни пройденные подсказки отсюда не пишутся. */
(() => {
  const HEAVY = ['karta', 'zagotovka'], FRESH = 12 * 36e5, WHO = [['lyudi', /^бухгалтер/i], ['karta', /^завпроизводств/i]]; // чья должность в «кому» — по тому, что человеку открыто
  let info = null, back = null, seq = 0; // back — всё своё, пока открыт чужой кабинет
  const me = () => K.store.source?.dom || K.store.source?.me || '', key = () => `kuhnya.dannye.${me()}.kabinety`;

  /* ---------- люди и права ---------- */
  const keep = o => {
    const v = o.rules?.виды || {}; info = { at: Date.now(), ver: K.VER, me: me(), owner: o.owner, ai: o.ai, people: o.people || {}, rest: o.rules?.обычно?.видят, see: Object.fromEntries(Object.entries(v).map(([k, r]) => [k, r.видят])) };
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
  const look = async force => {
    const src = back?.src || K.store.source, i = read(); if (!src?.info || !(back || K.store.has('svodka', 'blyudo')) || (!force && i && i.ver === K.VER && Date.now() - i.at < FRESH)) return;
    try { const o = await src.info(); if ((back?.src || K.store.source) !== src) return; keep(o); if (!back && K.cur.sec) { K.nav(); K.top(); } } catch (e) { /* в другой раз */ }
  };

  /* ---------- источник: записи хозяина, показанные как чужие ---------- */
  const no = async () => { throw Object.assign(new Error('prosmotr'), { code: 'prosmotr' }); };
  const eyes = who => { const b = back; return {
    me: who, view: true, dom: b.src.me, temp: b.src.temp, files: b.src.files, exit: true, may: async () => false, create: no, put: no, remove: no, file: id => b.src.file(id), photo: id => b.src.photo(id),
    async load(old, since, kinds) {
      if (kinds) { if (!kinds.every(k => whole(who, k))) return no(); return b.src.load(old, since, kinds); }
      const [r] = await Promise.all([b.src.load(b.recs, since), look(true)]), now = new Date().toISOString();
      b.recs = r.recs || r; b.since = r.since || 0; b.at = now; b.offline = false; b.fresh = true; if (!since) { b.full = now; b.ver = K.VER; }
      return { recs: only(who, b.recs), since: b.since };
    },
  }; };

  /* ---------- войти и вернуться ---------- */
  const clean = () => { K.closeDialog(); K.pom?.hide(); K.cur = { sec: null, id: null }; K.$('#detail').hidden = true; K.$('#detail').innerHTML = ''; K.$('#scrim').hidden = true; K.$('#dock').hidden = true; document.body.classList.remove('with-detail', 'with-dock'); };
  const boxes = () => { for (const k of HEAVY) if (K.extra.box[k]?.recs.length) back.box[k] = { ...K.extra.box[k], busy: null }; }; // карты, скачанные в просмотре, пригодятся и дома
  const enter = async who => {
    const s = K.store, late = !!s.busy, my = ++seq; if (s.source.me === who) return K.closeDialog();
    if (back) boxes(); else { K.log?.('кабинет', who); HEAVY.forEach(k => K.extra.kept(k)); back = { src: s.source, recs: s.recs, at: s.at, since: s.since, full: s.full, ver: s.ver, offline: s.offline, box: K.extra.box, st: K.st, n: history.state?.n ?? K.step.n, h: location.hash || '#/', y: K.scroller().scrollTop }; history.scrollRestoration = 'manual'; } // место на своём экране помним сами: браузер ставит его позже и сбивает
    clean(); K.st = {}; K.extra.box = {}; s.busy = null; s.source = eyes(who); s.set(only(who, back.recs));
    for (const k of HEAVY) { if (!whole(who, k)) K.extra.of(k).read = true; else if (back.box[k]) K.extra.box[k] = { ...back.box[k], busy: null }; } // закрытое человеку не берём и с устройства
    bar();
    if (K.needKarta() && !K.extra.has('karta')) { K.big(false); K.$('#top').innerHTML = K.$('#note').innerHTML = K.$('#bottom').innerHTML = K.$('#side').innerHTML = ''; K.$('#view').innerHTML = '<div class="empty"><b>Загружаю…</b></div>'; await K.needKarta(); if (my !== seq || !back) return; }
    history.pushState(null, '', '#/' + K.first().id); K.route(true); K.scroller().scrollTop = 0; K.$('#view').focus({ preventScroll: true });
    if (late) { await s.refresh(); if (my === seq && back) K.soft(); } // зашли, пока ехали свежие данные, — довезти их и сюда
  };
  const home = () => {
    if (!back) return; seq++; boxes(); const b = back, s = K.store; back = null; clean();
    s.source = b.src; s.busy = null; K.st = b.st; K.extra.box = b.box; s.set(b.recs); for (const k of ['at', 'since', 'full', 'ver', 'offline']) s[k] = b[k]; if (b.fresh) s.save();
    bar(); K.log?.('кабинет', 'свой'); K.route(true); if (location.hash === b.h || (b.h === '#/' && !location.hash)) K.scroller().scrollTop = b.y; history.scrollRestoration = 'auto';
  };
  /* назад — ровно туда, где были: шагами браузера, поэтому и кнопка «назад» телефона выводит из чужого кабинета */
  const leave = () => {
    if (!back) return K.closeDialog(); K.closeDialog(); const b = back, d = (history.state?.n ?? 0) - b.n;
    if (d > 0) history.go(-d); setTimeout(() => { if (back === b) { history.replaceState(null, '', b.h); home(); } }, d > 0 ? 600 : 0);
  };
  addEventListener('popstate', () => { if (back && history.state?.k && history.state.n <= back.n) home(); });
  K.acts.kab = el => { const v = el.dataset.v; if (!v) return leave(); if (people().some(([k]) => k === v)) enter(v); };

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
  K.kab = { look, on: () => !!back, btn: cls => !back && people().length ? `<button type="button" class="${cls}" data-act="kabs">${K.ic('eye')}<span>Кабинеты</span></button>` : '', home: cls => `<button type="button" class="${cls}" data-act="kab" data-v="">${K.ic('back')}<span>Вернуться к себе</span></button>` };
  const out = K.logout; K.logout = m => { if (back) { seq++; K.store.source = back.src; K.st = back.st; back = null; bar(); history.scrollRestoration = 'auto'; } info = null; return out(m); };
})();
