/* «Карта на кухню»: крупно, сколько чего положить. Для повара: планшет или телефон, мокрые руки, смотрят с метра.
   Берёт только записи karta (kb_ — блюдо, kf_ — заготовка), в них одни веса. Считает nabor-raschet.js (нбКарточка).
   Адрес помнит весь путь: #/karta/kb_1@50,kf_2@13000 — блюдо на 50 порций, внутри заготовка на 13 кг. Поэтому «назад» и перезагрузка возвращают туда же. */
(() => {
  const ID = 'karta', PORTIONS = [1, 10, 50], KILOS = [1000, 5000, 10000], RECENT = 6;
  const all = () => K.extra.of('karta').idx;
  const view = () => K.store.source?.view; // в чужом кабинете — чисто, как на новом устройстве, и свою память не трогаем
  const get = (k, z) => { if (view()) return K.st.kmem?.[k] ?? z; try { return JSON.parse(localStorage.getItem('kuhnya.karta.' + k)) ?? z; } catch (e) { return z; } };
  const put = (k, v) => { if (view()) { (K.st.kmem ||= {})[k] = v; return; } try { localStorage.setItem('kuhnya.karta.' + k, JSON.stringify(v)); } catch (e) { /* не запомнили */ } };
  const st = () => K.st.karta ||= { q: '', at: '', path: [], y: {}, ask: null };

  /* ---------- блюда ---------- */
  let memo; const dishes = () => {
    const x = all(); if (memo?.x === x) return memo.l;
    const l = Object.entries(x).filter(([, d]) => d.вид !== 'заготовка').map(([id, d]) => { const g = K.grp(d.кухня, d.группа || ''); return { id, t: K.cap(d.имя), k: d.кухня, g, s: K.sectOf({ группа: g }).id }; }).sort((a, b) => a.t.localeCompare(b.t, 'ru'));
    memo = { x, l }; return l;
  };
  const kits = () => { const h = new Set(dishes().map(d => d.k)); return Object.keys(K.KUH).filter(k => h.has(k)); };
  const kit = () => { const k = kits(), v = get('kuhnya', ''); return k.includes(v) ? v : k[0]; };
  const mine = () => dishes().filter(d => d.k === kit());

  /* ---------- путь ---------- */
  const parse = id => String(id || '').split(',').filter(Boolean).map(s => { const [k, n] = s.split('@'); return { id: k, n: +n > 0 ? +n : null }; });
  const join = p => p.map(x => x.id + (x.n ? '@' + x.n : '')).join(',');
  const zag = id => all()[id]?.вид === 'заготовка', weight = id => /^(г|мл)$/.test(all()[id]?.ед || '');
  const start = id => zag(id) ? weight(id) ? 1000 : all()[id].выход || 1 : 1;
  const last = () => st().path.at(-1), key = () => join(st().path);

  /* отметки «положил» — у каждого количества свои: стало порций больше — веса другие, старые галочки не обманут */
  const marks = () => { if (view()) return K.st.kmarks || {}; try { return JSON.parse(sessionStorage.getItem('kuhnya.karta.metki')) || {}; } catch (e) { return {}; } };
  const setMarks = m => { if (view()) { K.st.kmarks = m; return; } try { sessionStorage.setItem('kuhnya.karta.metki', JSON.stringify(m)); } catch (e) { K.st.kmarks = m; } };

  /* карта заведена на весь противень: сколько порций выходит, говорит человек — до этого не умножаем */
  const yields = id => +get('vyhod', {})[id] || 0;
  const blocked = id => !!all()[id]?.внимание && !yields(id);
  const calc = (id, n) => { const y = all()[id]?.внимание ? yields(id) : 0; return нбКарточка(all(), id, all()[id]?.внимание ? (y ? n / y : 1) : n); };

  const units = s => s.replace(/^([\d,]+) порция$/, (m, n) => `${n} ${/,/.test(n) ? 'порции' : K.plural(+n, ['порция', 'порции', 'порций'])}`).replace(/ (?=\S+$)/, '\u00a0');
  const row = (r, i, path, done) => {
    const go = r.карта && `${path},${r.карта}@${r.нужно}`, v = `${path}#${i}`, on = done.has(i), t = K.esc(K.cap(String(r.имя || '').replace(/^[-–—\s]+/, '')));
    return `<li class="kr ${on ? 'done' : ''} ${go ? 'go' : ''}"><button type="button" class="kr-c" data-act="kk-mark" data-v="${K.esc(v)}" aria-pressed="${on}" aria-label="Отметить: ${t}">${K.ic('check')}</button>
      <button type="button" class="kr-b" data-act="${go ? 'kk-open' : 'kk-mark'}" data-v="${K.esc(go || v)}" ${go ? `aria-label="${t}, ${units(r.сколько)}: открыть рецепт"` : 'tabindex="-1"'}><span class="kr-t">${t}${go ? '<small>открыть рецепт</small>' : r.заготовка ? '<small>заготовка, рецепта пока нет</small>' : ''}</span><span class="kr-n"><b>${units(r.сколько)}</b>${r.чистить ? `<small>после чистки ${units(r.чисто)}</small>` : ''}</span>${go ? K.ic('next') : ''}</button></li>`;
  };
  const list = (c, path) => { const done = new Set(marks()[path] || []); return `<ul class="kk-l">${c.строки.map((r, i) => row(r, i, path, done)).join('')}</ul>`; };

  /* в карте одна строка, и это заготовка: рецепт показываем сразу под ней, без лишнего нажатия */
  const body = () => {
    const x = last(), c = calc(x.id, x.n), p = key(); if (c.пусто) return '<p class="kk-0">Состава в этой карте пока нет.</p>';
    const one = c.строки.length === 1 && c.строки[0].карта ? c.строки[0] : null; if (!one) return list(c, p);
    const inner = нбКарточка(all(), one.карта, one.нужно); if (!inner || inner.пусто) return list(c, p);
    return `<p class="kk-one">${K.esc(K.cap(one.имя))} — всего <b>${units(one.сколько)}</b>. Положить:</p>${list(inner, `${p},${one.карта}@${one.нужно}`)}`;
  };
  const progress = () => { const x = last(), c = calc(x.id, x.n), one = c.строки.length === 1 && c.строки[0].карта, p = one ? `${key()},${one}@${c.строки[0].нужно}` : key(), n = (one ? нбКарточка(all(), one, c.строки[0].нужно)?.строки : c.строки)?.length || 0, m = (marks()[p] || []).length; return m ? `<span>Отмечено ${m} из ${n}</span><button type="button" class="btn ghost" data-act="kk-clear" data-v="${K.esc(p)}">${K.ic('again')} Начать заново</button>` : '<span class="mut">Положили — нажмите на строку, она отметится.</span>'; };

  /* ---------- сколько ---------- */
  const inKg = id => zag(id) && weight(id), shown = x => String(inKg(x.id) ? Math.round(x.n) / 1000 : x.n).replace('.', ',');
  const amount = () => {
    const x = last(), z = zag(x.id), kg = inKg(x.id), off = blocked(x.id), u = kg ? (all()[x.id].ед === 'мл' ? 'л' : 'кг') : z ? all()[x.id].ед || 'шт' : '', pre = kg ? KILOS : PORTIONS;
    return `<div class="kk-n ${off ? 'off' : ''}"><span class="kk-q">${z ? 'Сколько нужно' : 'Сколько порций'}</span><div class="kk-p" role="group">${pre.map(v => `<button type="button" data-act="kk-n" data-v="${v}" aria-pressed="${x.n === v}" ${off ? 'disabled' : ''}>${kg ? v / 1000 : v}${u ? `\u00a0${u}` : ''}</button>`).join('')}</div>
      <div class="kk-s"><button type="button" data-act="kk-n" data-v="-" aria-label="Меньше" ${off ? 'disabled' : ''}>${K.ic('minus')}</button><label><input type="text" inputmode="${kg ? 'decimal' : 'numeric'}" maxlength="7" value="${shown(x)}" data-input="kk-num" autocomplete="off" aria-label="${z ? 'Сколько нужно' : 'Сколько порций'}" ${off ? 'disabled' : ''}>${u ? `<span>${u}</span>` : ''}</label><button type="button" data-act="kk-n" data-v="+" aria-label="Больше" ${off ? 'disabled' : ''}>${K.ic('plus')}</button></div></div>`;
  };
  const warn = () => {
    const x = last(), d = all()[x.id], y = yields(x.id), s = st(); if (!d.внимание) return '';
    if (y && s.ask !== x.id) return `<div class="kk-w"><span>Из этой карты выходит ${K.count(y, ['порция', 'порции', 'порций'])} — так указали на этом устройстве.</span><button type="button" class="lnk" data-act="kk-ask">Изменить</button></div>`;
    return `<div class="kk-w ask"><b>${K.esc(d.внимание)}.</b><label>Сколько порций из этого выходит?<input type="text" inputmode="numeric" maxlength="4" id="kk-y" value="${y || ''}" autocomplete="off"></label><button type="button" class="btn" data-act="kk-yes">Подтвердить</button><small>Пока не подтвердили, ниже вес всей карты — без умножения.</small></div>`;
  };

  const card = () => {
    const s = st(), x = last(), d = all()[x.id], up = s.path.at(-2), c = calc(x.id, x.n);
    return `<div class="kk"><div class="kk-a"><div class="kk-h"><button type="button" class="btn ghost kk-back" data-act="kk-back">${K.ic('back')} ${up ? K.esc(K.cap(all()[up.id]?.имя || 'Назад')) : 'Все блюда'}</button>${K.pomBtn()}</div>
        <h1>${K.esc(K.cap(d.имя))}</h1>${zag(x.id) ? '<p class="mut kk-k">Заготовка</p>' : d.кухня ? `<p class="mut kk-k">${K.KUH[d.кухня] || ''}</p>` : ''}
        ${c.проверено === false ? '<p class="kk-w thin">Черновик: веса ещё не проверил повар</p>' : ''}${warn()}${amount()}<div class="kk-e" id="kk-e">${progress()}</div></div>
      <div class="kk-r" id="kk-r">${body()}</div></div>`;
  };

  /* ---------- выбор ---------- */
  const big = (d, sub) => `<a class="kk-d" href="#/${ID}/${encodeURIComponent(d.id)}"><b>${K.esc(d.t)}</b>${sub ? `<small>${K.esc(sub)}</small>` : ''}${K.ic('next')}</a>`;
  const tiles = () => { const g = {}; mine().forEach(d => { g[d.s] = (g[d.s] || 0) + 1; }); return K.SECT.filter(x => g[x.id]).map(({ id, t }) => `<a class="tile kk-t" href="#/${ID}/r-${id}"><img src="img/menu/${id}.webp" alt="" width="56" height="56" loading="lazy" decoding="async" onerror="this.remove()"><span><b>${t}</b><small class="nw">${K.count(g[id], ['карта', 'карты', 'карт'])}</small></span></a>`).join(''); };
  const found = () => {
    const s = st(), q = s.q.trim();
    if (q) {
      const a = mine().filter(d => K.match(`${d.t} ${d.g}`, q)), z = q.length < 2 ? [] : Object.entries(all()).filter(([, d]) => d.вид === 'заготовка' && K.match(d.имя, q)).map(([id, d]) => ({ id, t: K.cap(d.имя) })).sort((x, y) => x.t.localeCompare(y.t, 'ru'));
      return (a.length ? `<div class="kk-g">${a.map(d => big(d)).join('')}</div>` : '') + (z.length ? `<h2 class="sub-h">Заготовки <small>${z.length}</small></h2><div class="kk-g">${z.map(d => big(d)).join('')}</div>` : '') || K.empty('Ничего не нашлось', `Попробуйте другое слово${kits().length > 1 ? ' или другую кухню' : ''}.`);
    }
    if (s.at) { const l = mine().filter(d => d.s === s.at), g = {}; l.forEach(d => (g[d.g] ||= []).push(d)); const e = Object.entries(g); return l.length ? e.map(([t, x]) => `${e.length > 1 ? `<h2 class="sub-h">${K.esc(K.grpShort(t, [kit()]))} <small>${x.length}</small></h2>` : ''}<div class="kk-g">${x.map(d => big(d)).join('')}</div>`).join('') : K.empty('В этой кухне таких карт нет', 'Вернитесь ко всем группам.'); }
    const r = get('nedavno', []).map(i => dishes().find(d => d.id === i)).filter(d => d?.k === kit());
    return `${r.length ? `<h2 class="sub-h">Недавние</h2><div class="kk-g">${r.map(d => big(d)).join('')}</div><h2 class="sub-h">Все группы</h2>` : ''}<div class="tiles">${tiles()}</div>`;
  };
  const pick = () => {
    const s = st(), b = K.extra.of('karta'), ks = kits();
    if (!b.recs.length) return b.fresh ? K.empty('Карт пока нет', 'Они появятся, когда в хранилище придут веса.') : b.offline ? K.empty('Нет связи', 'Карты ещё ни разу не загружались на это устройство. Нажмите «Обновить», когда появится интернет.') : '<div class="empty"><b>Загружаю карты…</b></div>';
    return `<div class="stack kk-m">${b.offline ? `<div class="note">${K.ic('clock')}<span>Нет связи. Карты — от ${K.stamp(b.at)}, пользоваться можно.</span></div>` : ''}${s.at ? `<div class="crumb"><a class="btn ghost" href="#/${ID}">${K.ic('back')} Все группы</a><b>${K.SECT.find(x => x.id === s.at)?.t || ''}</b></div>` : ''}
      <div class="bar">${ks.length > 1 ? K.seg('kk-kit', ks.map(k => [k, K.KUH[k]]), kit()) : ''}${K.searchBox('kk-q', s.q, 'Найти блюдо')}</div><div id="kk-f">${found()}</div></div>`;
  };

  /* ---------- нажатия ---------- */
  let was; // что на экране сейчас: другой адрес — рисуем заново
  const hash = p => `#/${ID}/${join(p)}`;
  /* другое количество — тот же экран: адрес меняем на месте, «назад» по порциям не ходит */
  const set = (n, typed) => {
    const x = last(); n = inKg(x.id) ? Math.round(n) : Math.round(n * 100) / 100; if (!(n > 0) || n > 1e7) return; x.n = n;
    const h = hash(st().path); K.step = { ...K.step, h }; try { history.replaceState(K.step, '', h); } catch (e) { /* адрес не сменился — не беда */ } was = key();
    K.paint('#kk-r', body()); K.paint('#kk-e', progress()); K.$$('.kk-p button').forEach(b => b.setAttribute('aria-pressed', +b.dataset.v === n)); if (!typed) K.$('[data-input=kk-num]').value = shown(x);
  };
  K.acts['kk-n'] = el => { const x = last(), v = el.dataset.v, s = inKg(x.id) ? x.n < 1000 || (v === '-' && x.n === 1000) ? 100 : x.n < 10000 || (v === '-' && x.n === 10000) ? 500 : 1000 : 1; set(v === '+' ? x.n + s : v === '-' ? Math.max(inKg(x.id) ? 100 : 1, x.n - s) : +v); };
  K.inputs['kk-num'] = el => { const v = +el.value.replace(',', '.').replace(/\s/g, ''); if (v > 0) set(inKg(last().id) ? v * 1000 : v, true); };
  document.addEventListener('focusout', e => { if (e.target.dataset?.input === 'kk-num') e.target.value = shown(last()); });
  document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'kk-y') K.acts['kk-yes'](); else if (e.key === 'Enter' && e.target.dataset?.input === 'kk-num') e.target.blur(); });
  K.acts['kk-mark'] = el => { const [p, i] = el.dataset.v.split('#'), m = marks(), s = new Set(m[p] || []); s.has(+i) ? s.delete(+i) : s.add(+i); s.size ? m[p] = [...s] : delete m[p]; setMarks(m); const li = el.closest('.kr'), on = s.has(+i); li.classList.toggle('done', on); K.$('.kr-c', li).setAttribute('aria-pressed', on); K.paint('#kk-e', progress()); };
  K.acts['kk-clear'] = el => { const m = marks(); Object.keys(m).filter(k => k === el.dataset.v || k.startsWith(el.dataset.v + ',')).forEach(k => delete m[k]); setMarks(m); K.paint('#kk-r', body()); K.paint('#kk-e', progress()); };
  K.acts['kk-open'] = el => { st().y[key()] = K.scroller().scrollTop; location.hash = `#/${ID}/${el.dataset.v}`; };
  K.acts['kk-back'] = () => { const p = st().path.slice(0, -1); K.back(p.length ? hash(p) : `#/${ID}${st().at ? '/r-' + st().at : ''}`); };
  K.acts['kk-ask'] = () => { st().ask = last().id; K.route(true); K.$('#kk-y').focus(); };
  K.acts['kk-yes'] = () => { const v = Math.round(+K.$('#kk-y').value.trim().replace(',', '.')); if (!(v > 0)) { K.toast('Впишите число порций'); K.$('#kk-y').focus(); return; } put('vyhod', { ...get('vyhod', {}), [last().id]: v }); st().ask = null; K.route(true); };
  K.acts['kk-kit'] = el => { put('kuhnya', el.dataset.v); K.route(true); };
  K.inputs['kk-q'] = el => { st().q = el.value; K.paint('#kk-f', found()); };

  K.section({
    id: ID, title: 'Карта на кухню', icon: 'pot', group: 'Кухня', when: () => K.extra.has('karta') || K.store.has('blyudo'),
    get short() { return K.store.has('blyudo') ? '' : 'Карты'; }, start: () => !K.store.has('blyudo'), get tab() { return !K.store.has('blyudo'); }, // у кого нет меню блюд, тот начинает с карт, и они внизу под пальцем
    enter(id) {
      const s = st(), first = K.cur.sec?.id !== ID; if (first) { s.q = ''; s.tried = false; }
      if (!id || id.startsWith('r-')) { s.path = []; s.at = id ? id.slice(2) : ''; }
      else {
        K.extra.kept('karta'); const p = parse(id); s.path = p.every(x => all()[x.id]) ? p.map(x => ({ id: x.id, n: x.n || start(x.id) })) : [];
        if (s.path.length === 1 && !zag(p[0].id)) put('nedavno', [p[0].id, ...get('nedavno', []).filter(i => i !== p[0].id)].slice(0, RECENT));
        if (!s.path.length && K.extra.of('karta').fresh) K.toast('Такой карты сейчас нет');
      }
      if (s.path.length && location.hash !== hash(s.path)) try { history.replaceState(history.state, '', hash(s.path)); } catch (e) { /* останется короткий адрес */ }
      const now = s.path.length ? key() : 'r-' + s.at, other = first || now !== was; was = now; return other;
    },
    big: () => st().path.length > 0,
    render: () => st().path.length ? card() : pick(),
    after() {
      const y = st().path.length && st().y[key()]; if (y) Promise.resolve().then(() => { K.scroller().scrollTop = y; });
      const b = K.extra.of('karta'), s = st(); if (s.tried || b.fresh) return; s.tried = true; K.extra.need('karta').then(() => { if (K.cur.sec?.id === ID && !document.activeElement?.matches('#view input')) K.route(true); });
    },
    again: () => K.extra.need('karta', true),
  });
})();
