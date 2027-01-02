/* Данные. В коде сайта нет ни чисел, ни имён: всё приходит из хранилища после входа.
   Источник — объект { me, demo?, files?, temp?, load(записи, since), create(kind, data, file) }.
   load() отдаёт { recs, since } — записи {id, kind, data} и метку, с которой спрашивать новое; можно просто массив.
   Обновление — при открытии и по кнопке, без таймера. */
K.store = {
  source: null, recs: [], idx: {}, kinds: {}, at: null, since: 0, full: null, ver: null, offline: false, busy: null,

  set(recs) {
    this.recs = recs; this.idx = {}; this.kinds = {}; const cakes = K.cakes(recs);
    for (const r of recs) {
      if (!r || !r.id || !r.kind) continue;
      const x = { id: r.id, kind: r.kind, ...(r.data || {}) };
      if (r.kind === 'blyudo') { x.имя = K.cap(x.имя); x.группа = K.grp(x.кухня, x.группа); x.группа = K.bake(x, cakes); x.раздел = K.sectOf(x).id; if (x.состав) x.состав = x.состав.map(p => ({ ...p, имя: K.cap(p.имя) })); } // в таблице повара пишут и так, и так
      this.idx[r.id] = x; (this.kinds[r.kind] ||= []).push(x);
    }
    this.till();
  },
  /* «цена» блюда бывает средней за несколько месяцев, в которые её поднимали. Пока у блюда нет «цена_от» (дата настоящей цены), берём ценник из последнего месяца продаж.
     Ценник не целый — цену меняли посреди этого месяца, какой она стала, не видно: оставляем как есть */
  till() {
    const last = {}, fix = (x, p) => { x.цена_была = x.цена ?? null; x.цена = p; if (K.has(x.доля) && K.has(x.себестоимость)) { x.доля = x.себестоимость / x.цена; if (x.доля < .35) x.дорогое = false; } };
    /* кому продажи не открыты, у того верная цена — последняя в истории цен меню */
    if (!this.has('dengi')) for (const h of this.all('hod_cen')) { const x = this.idx[h.блюдо || h.id.replace(/^h_/, 'b_')], p = (h.цены || []).at(-1)?.[1]; if (x?.kind === 'blyudo' && !x.цена_от && p > 0 && Number.isInteger(p) && x.цена !== p) fix(x, p); }
    for (const d of this.all('dengi')) { if (!d.с || !d.по || d.с.slice(0, 7) !== d.по.slice(0, 7)) continue; const b = d.блюдо || d.id.replace(/^d_([^_]+).*$/, 'b_$1'); if (!last[b] || last[b].по < d.по) last[b] = d; }
    for (const [id, d] of Object.entries(last)) {
      const x = this.idx[id]; if (!x || x.kind !== 'blyudo' || x.цена_от || !(d.ценник > 0) || !Number.isInteger(d.ценник)) continue;
      x.цена_за = [d.с, d.по]; if (x.цена !== d.ценник) fix(x, d.ценник);
    }
  },
  all(kind) { return this.kinds[kind] || []; },
  get(id) { return this.idx[id]; },
  has(...kinds) { return kinds.some(k => this.all(k).length); },

  /* последние данные остаются в браузере, чтобы открыть сайт без связи; без «не спрашивать» — только до закрытия вкладки */
  disk() { return this.source?.temp ? sessionStorage : localStorage; },
  cacheKey() { return 'kuhnya.dannye.' + (this.source?.me || ''); },
  save() { if (this.source?.view) return; try { this.disk().setItem(this.cacheKey(), JSON.stringify({ at: this.at, since: this.since, full: this.full, ver: this.ver, recs: this.recs })); } catch (e) { /* не поместилось — работаем без копии */ } },
  restore() {
    if (this.source?.view) return false; // чужой кабинет живёт только на экране
    try { const c = JSON.parse(this.disk().getItem(this.cacheKey())); if (c?.recs) { this.set(c.recs); this.at = c.at; this.since = c.since || 0; this.full = c.full || null; this.ver = c.ver || null; return true; } } catch (e) { /* копии нет */ }
    return false;
  },
  forget() {
    try { for (const d of [localStorage, sessionStorage]) Object.keys(d).filter(k => k.startsWith('kuhnya.dannye.')).forEach(k => d.removeItem(k)); } catch (e) { /* нечего */ }
    K.extra.box = {}; this.set([]); this.at = this.full = this.ver = null; this.since = 0; this.offline = false; this.busy = null;
  },

  /* новый запрос не уходит, пока не вернулся прежний. Ответ 'pin' — вход больше не действует, 'vyshli' — человек уже вышел */
  refresh() {
    if (!this.source) return Promise.resolve();
    if (this.busy) return this.busy;
    const p = this.busy = this.pull().finally(() => { if (this.busy === p) this.busy = null; });
    return p;
  },
  async pull() {
    const src = this.source, now = new Date().toISOString();
    const t0 = Date.now(), all = !this.since || !this.full || this.ver !== K.VER || Date.now() - Date.parse(this.full) > 7 * 864e5; // раз в неделю и после обновления сайта — всё заново: новая версия может спрашивать виды записей, которых прежняя не знала
    try {
      const r = await src.load(this.recs, all ? 0 : this.since);
      if (this.source !== src) return 'vyshli';
      this.set(r.recs || r); this.since = r.since || 0; if (all) { this.full = now; this.ver = K.VER; }
      this.at = now; this.offline = false; this.save(); K.log?.('данные', `пришли за ${((Date.now() - t0) / 1000).toFixed(1)} с`, all ? 'все' : 'новое');
    } catch (e) {
      if (this.source !== src) return 'vyshli';
      if (e.code === 'pin') return 'pin';
      console.warn('Хранилище не ответило', e); this.offline = true; K.log?.('данные', 'не пришли: ' + (e.code || e.message), `ждали ${Math.round((Date.now() - t0) / 1000)} с`);
      if (!this.recs.length) this.restore();
    }
  },
  /* После своей записи ответ сервера приходит через секунды: заглядываем не больше трёх раз, дальше — по кнопке «Обновить». */
  async follow(ready, waits, done) {
    const src = this.source;
    for (const s of waits) {
      await new Promise(ok => setTimeout(ok, s * 1000));
      if (this.source !== src || await this.refresh()) return;
      if (ready()) break;
    }
    done(!!ready());
  },
  async create(kind, data, file) {
    const src = this.source, r = await src.create(kind, data, file);
    if (this.source !== src) return r;
    this.set([...this.recs, { id: r.id, kind, data: { ...data, ...(r.data || {}) } }]); this.save();
    return r;
  },
  /* правка и пачка новых: list = [{ id?, data }], запись уходит целиком. Без id — новая */
  async put(kind, list) {
    const src = this.source, l = await src.put(kind, list); if (this.source !== src) return;
    const m = new Map(this.recs.map(r => [r.id, r])); l.forEach(r => m.set(r.id, { id: r.id, kind, data: r.data })); this.set([...m.values()]); this.save();
  },
  async remove(kind, id) {
    const src = this.source; await src.remove(kind, id); if (this.source !== src) return;
    this.set(this.recs.filter(r => r.id !== id)); this.save();
  },
};

/* Рецепты заготовок и карты для кухни: их много, а нужны они на двух страницах. Грузятся при открытии этих страниц и по «Обновить»,
   лежат на устройстве отдельной копией — карта открывается и без связи */
K.extra = {
  box: {},
  of(kind) { return this.box[kind] ||= { recs: [], idx: {}, since: 0, full: null, at: null, fresh: false, offline: false, busy: null, read: false }; },
  key(kind) { return `kuhnya.dannye.${K.store.source?.dom || K.store.source?.me || ''}.${kind}`; },
  put(b, recs) { b.recs = recs; b.idx = Object.fromEntries(recs.map(r => [r.id, r.data])); },
  /* копия с устройства — сразу, до ответа хранилища */
  kept(kind) {
    const b = this.of(kind); if (b.read || !K.store.source) return b; b.read = true;
    try { const c = JSON.parse(K.store.disk().getItem(this.key(kind))); if (c?.recs) { this.put(b, c.recs); b.since = c.ver === K.VER ? c.since || 0 : 0; b.full = c.full; b.at = c.at; } } catch (e) { /* копии нет */ } return b;
  },
  has(kind) { return this.kept(kind).recs.length > 0; },
  need(kind, again) {
    const b = this.kept(kind), src = K.store.source; if (!src || (b.fresh && !again)) return Promise.resolve(b);
    return b.busy ||= (async () => {
      const all = !b.since || !b.full || Date.now() - Date.parse(b.full) > 7 * 864e5, now = new Date().toISOString();
      try {
        const r = await src.load(b.recs, all ? 0 : b.since, [kind]); if (K.store.source !== src) return b;
        this.put(b, (r.recs || r).filter(x => x.kind === kind)); b.since = r.since || 0; if (all) b.full = now; b.at = now; b.fresh = true; b.offline = false;
        try { K.store.disk().setItem(this.key(kind), JSON.stringify({ recs: b.recs, since: b.since, full: b.full, at: b.at, ver: K.VER })); } catch (e) { /* не поместилось — без копии */ }
      } catch (e) { if (K.store.source === src) b.offline = true; }
      return b;
    })().finally(() => { b.busy = null; });
  },
};

/* почему не записалось — человеческими словами */
K.why = e => ({ pin: 'код больше не действует — выйдите и войдите заново', full: 'в хранилище кончилось место', prava: 'на это нет прав', big: 'фото слишком большое', prosmotr: 'вы только смотрите чужой кабинет' }[e?.code] || 'нет связи. Попробуйте ещё раз');

/* частые выборки */
K.dish = {
  /* деньги лежат отдельной записью: d_N ↔ b_N, либо поле «блюдо» */
  money(id) {
    if (K.dish._src !== K.store.idx) {
      K.dish._src = K.store.idx; K.dish._m = {};
      for (const d of K.store.all('dengi')) { const b = d.блюдо || d.id.replace(/^d_([^_]+).*$/, 'b_$1'); (K.dish._m[b] ||= []).push(d); }
      Object.values(K.dish._m).forEach(l => l.sort((a, b) => a.по < b.по ? 1 : a.по > b.по ? -1 : 0)); // свежая выгрузка первой
    }
    return K.dish._m[id] || [];
  },
  /* несколько выгрузок вместе: порции и деньги складываются, оценка — из последней. days — сколько дней во всех выбранных */
  sum(ms, days) {
    if (!days || !ms.length) return ms[0];
    const add = f => ms.every(m => K.has(m[f])) ? ms.reduce((a, m) => a + m[f], 0) : null, n = add('продано'), p = add('прибыль');
    return { ...ms[0], с: ms.at(-1).с, продано: n, выручка: add('выручка'), прибыль: p, в_месяц: n === null ? null : n / days * 30.4, с_порции: p === null || !n ? null : p / n };
  },
  left: b => K.has(b.цена) && K.has(b.себестоимость) ? b.цена - b.себестоимость : null,
  share: b => K.has(b.доля) ? b.доля : K.has(b.цена) && b.цена > 0 && K.has(b.себестоимость) ? b.себестоимость / b.цена : null,
};
