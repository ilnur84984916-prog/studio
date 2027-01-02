/* «Дела роста»: касса заметила, что блюдо перестали готовить или стали меньше брать. Находит, отправляет и закрывает дела сценарий (rost, rost_p);
   сайт их показывает и пишет одно — нажатие rost_n { номер, а, текст? }. Ответ сценария приходит в ту же запись: учтено и итог.
   Хозяину — «Дела роста»: решить, что в работе, закрыто. Завпроизводства — «Мои дела»: карточка и две кнопки, без денег.
   Записей нет — раздела нет нигде. */
(() => {
  const ID = 'rost', WAIT = 20e3, LOOK = [2, 3, 4, 5, 9, 15], NO = [['1', 'Нет продукта'], ['2', 'Дорого выходит'], ['3', 'Гости не берут']];
  const own = () => K.store.has('rost_p', 'dengi'), view = () => !!K.store.source?.view; // предложения и деньги приходят только хозяину
  const num = x => x.номер ?? +String(x.id).split('_')[1], st = () => K.st.rost ||= { go: {}, say: {}, text: {} };

  /* ---------- записи ---------- */
  const ST = { 'к отправке': 'send', 'касса проверяет': 'check', 'не может': 'cant', 'не вышло': 'fail', закрыто: 'done', снято: 'off' };
  const at = x => { const s = String(x.состояние || '').trim().toLowerCase(); return /^у\s/.test(s) ? x.взято ? 'work' : 'new' : ST[s] || ''; }; // «у кого дело» — с именем, поэтому само слово в коде не пишем
  const by = l => l.sort((a, b) => num(a) - num(b)), deals = (...w) => by(K.store.all('rost').filter(x => w.includes(at(x)))), last = l => l.sort((a, b) => String(b.закрыто || '').localeCompare(String(a.закрыто || '')) || num(b) - num(a));
  const offers = () => K.store.all('rost_p').filter(x => num(x) > 0), wait = () => offers().filter(x => x.состояние === 'ждёт').sort((a, b) => (b.потеря || 0) - (a.потеря || 0)), off = () => K.store.all('rost_p').find(x => num(x) === 0)?.выкл === true;
  const LIVE = ['new', 'work', 'check', 'cant', 'fail'], any = () => own() ? offers().length + K.store.all('rost').length > 0 : deals(...LIVE, 'done').length > 0; // «к отправке» и «снято» завпроизводства не видит
  const turn = () => own() ? wait().length + deals('cant', 'fail').length : deals('new').length;

  /* ---------- нажатия ----------
     ключ — чьё дело: d:5 — дело, p:5 — предложение, s:0 — выключатель. acts — что сейчас можно нажать: ответ на кнопку, которой уже нет, не ждём */
  const born = r => parseInt(String(r.id).split('_').at(-1).slice(0, -4), 36) || 0;
  const note = (key, acts) => K.store.all('rost_n').filter(r => String(r.номер) === key.slice(2) && acts.includes(String(r.а))).sort((a, b) => born(b) - born(a))[0];
  const OFFER = {
    p: x => x.состояние === 'ждёт' ? ['o', 'e', 'd', 'z'] : [], s: () => off() ? ['w'] : ['v'],
    d: x => { const q = at(x); return own() ? q === 'cant' || q === 'fail' ? ['p', 's', 't'] : ['send', 'new', 'work', 'check'].includes(q) ? ['s'] : [] : q === 'new' ? ['b', 'x', '1', '2', '3'] : q === 'work' ? ['g', 'x', '1', '2', '3'] : []; },
  };
  const find = key => key[0] === 's' ? {} : K.store.all(key[0] === 'p' ? 'rost_p' : 'rost').find(x => String(num(x)) === key.slice(2)), acts = key => { const x = find(key); return x ? OFFER[key[0]](x) : []; };
  /* «Записываю…» — пока сценарий не ответил; 20 секунд прошло — просим нажать снова */
  const state = key => {
    const s = st(), a = acts(key), r = note(key, a), g = s.go[key]; if (view()) return {};
    if (g && !a.includes(g.a)) delete s.go[key]; else if (g?.id && K.store.get(g.id)?.учтено) delete s.go[key]; else if (g) return { [Date.now() - g.t0 < WAIT ? 'busy' : 'late']: true };
    if (r && !r.учтено) { const t0 = Math.min(born(r), Date.now()); if (Date.now() - t0 >= WAIT) return { late: true }; const n = s.go[key] = { a: String(r.а), id: r.id, t0 }; setTimeout(() => watch(key, n)); return { busy: true }; } // страницу открыли заново, а ответа ещё нет
    return { was: r?.итог || '' };
  };
  const over = (key, g) => !!(g.id && K.store.get(g.id)?.учтено) || !acts(key).includes(g.a);
  const tick = g => setTimeout(draw, Math.max(0, g.t0 + WAIT - Date.now()) + 60);
  const watch = (key, g) => { tick(g); return K.store.follow(() => over(key, g), LOOK, ok => { if (ok) { const r = g.id && K.store.get(g.id), s = st(); if (s.go[key] === g) delete s.go[key]; delete s.text[key + g.a]; K.toast(r?.итог || 'Записано'); } draw(); }); };
  const press = async (key, a, text) => {
    const s = st(), old = s.go[key]; if (view() || !acts(key).includes(a) || (old && Date.now() - old.t0 < WAIT)) return; // второе нажатие подряд — та же запись
    K.closeDialog(); delete s.say[key];
    if (old?.fly && old.a === a) { old.t0 = Date.now(); tick(old); return draw(key); } // прежний запрос ещё в пути: ждём его, второй не шлём
    const g = s.go[key] = { a, t0: Date.now(), fly: true }, n = key[0] === 's' ? 0 : num(find(key)); if (text) s.text[key + a] = text; draw(key); tick(g);
    const prev = note(key, [a]);
    try {
      if (prev && !prev.учтено) { await K.store.refresh(); if (K.store.get(prev.id)?.учтено || !acts(key).includes(a)) g.id = prev.id; } // прошлое нажатие могло уже записаться
      if (!g.id) g.id = (await K.store.create('rost_n', { номер: n, а: a, ...(text ? { текст: text } : {}) })).id;
    } catch (e) {
      /* ответ мог потеряться по дороге, а запись — дойти: посмотреть, прежде чем просить нажать снова */
      if (e.code !== 'pin') await K.store.refresh(); const r = note(key, [a]);
      if (r && r.id !== prev?.id && born(r) >= g.t0 - 1000) g.id = r.id; else { if (s.go[key] === g) delete s.go[key]; s.say[key] = `Не записалось: ${K.why(e)}.`; return draw(key); }
    }
    g.fly = false; if (s.go[key] === g) watch(key, g);
  };
  K.acts['rs-go'] = el => { const [k, n, a] = el.dataset.v.split(':'); press(`${k}:${n}`, a); };

  /* ---------- окна ---------- */
  const head = t => `<div class="dlg-h"><h2>${t}</h2><button type="button" class="ib" data-act="dlg-close" aria-label="Закрыть">${K.ic('x')}</button></div>`, cap = x => `<p class="mut">${K.txt(x.что || x.имя)}</p>`;
  const ASK = { x: ['Что мешает', 'Напишите в двух словах', 'Отправить'], g: ['Сделала', 'В чём было дело и что поменяли?', 'Готово'], e: ['Поправить', 'Новый заголовок', 'Сохранить'] };
  const ask = (key, a) => {
    const x = find(key), [t, l, b] = ASK[a]; if (!x || view()) return;
    K.dialog(`${head(t)}${cap(x)}<label class="fld">${l}<textarea id="rs-t" rows="${a === 'e' ? 3 : 4}" maxlength="${a === 'e' ? 160 : 600}">${K.esc(st().text[key + a] ?? (a === 'e' ? x.что : ''))}</textarea></label><button type="button" class="btn" data-act="rs-send" data-v="${key}:${a}">${b}</button>`);
    const f = K.$('#rs-t'); f.focus(); f.setSelectionRange(f.value.length, f.value.length);
  };
  K.acts['rs-ask'] = el => { const [k, n, a] = el.dataset.v.split(':'); ask(`${k}:${n}`, a); };
  K.acts['rs-send'] = el => {
    const [k, n, a] = el.dataset.v.split(':'), key = `${k}:${n}`, t = K.$('#rs-t').value.replace(/\s+/g, ' ').trim(), same = a === 'e' && t === String(find(key)?.что || '').trim();
    if (!t || same) { K.toast(same ? 'Заголовок тот же — поправьте его' : 'Напишите пару слов'); K.$('#rs-t').focus(); return; } press(key, a, t);
  };
  K.acts['rs-no'] = el => { const key = el.dataset.v, x = find(key); if (!x || view()) return; K.dialog(`${head('Что мешает?')}${cap(x)}${NO.map(([a, t]) => `<button type="button" class="btn ghost" data-act="rs-go" data-v="${key}:${a}">${t}</button>`).join('')}<button type="button" class="btn ghost" data-act="rs-ask" data-v="${key}:x">Другое…</button>`); };
  K.acts['rs-off'] = el => { const key = el.dataset.v, x = find(key); if (!x || view()) return; K.dialog(`${head('Снять это дело?')}${cap(x)}<p class="mut sm">Делать его больше не нужно, проверять касса не будет.</p><button type="button" class="btn" data-act="rs-go" data-v="${key}:s">Да, снять</button><button type="button" class="btn ghost" data-act="dlg-close">Оставить</button>`); };

  /* ---------- карточка ---------- */
  const b = (key, a, t, cls = '', act = 'rs-go') => `<button type="button" class="btn ${cls}" data-act="${act}" data-v="${key}${a ? ':' + a : ''}" ${view() ? 'disabled' : ''}>${t}</button>`;
  /* низ карточки: кнопки или что с нажатием */
  const foot = (key, html, cls = '') => {
    const s = state(key), say = st().say[key]; if (s.busy) return `<div class="rs-b"><p class="rs-s" role="status" tabindex="-1">${K.ic('refresh')}<span>Записываю…</span></p></div>`;
    return `${s.late || say ? `<p class="rs-s warm" role="alert">${K.ic('bang')}<span>${s.late ? 'Ещё не записалось, нажмите снова.' : K.esc(say)}</span></p>` : s.was ? `<p class="rs-s" role="status">${K.ic('check')}<span>${K.txt(s.was)}</span></p>` : ''}<div class="rs-b ${cls}">${html}</div>`;
  };
  /* блюдо: хозяину — его карточка, завпроизводства — карта на кухню, если она есть. Ищем по коду кассы, не нашли — по названию той же кухни */
  const low = s => String(s ?? '').toLowerCase().replace(/ё/g, 'е').replace(/\s+/g, ' ').trim();
  const places = x => {
    const cards = K.extra.of('karta').idx, codes = [x.коды ?? []].flat().map(c => String(c).replace(/^[a-z]+_/i, '')), kb = Object.entries(cards).filter(([, d]) => d.вид !== 'заготовка').map(([id, d]) => ({ id, ...d })), all = own() ? K.store.all('blyudo') : kb, pre = own() ? 'b_' : 'kb_';
    const l = codes.map(c => all.find(d => d.id === pre + c)).filter(Boolean), f = l.length ? l : all.filter(d => low(d.имя) === low(x.имя) && (!x.кухня || d.кухня === x.кухня)).slice(0, 1);
    return [...new Map(f.map(d => [low(d.имя), { t: K.cap(d.имя), h: `#/${own() ? 'menu' : 'karta'}/${encodeURIComponent(d.id)}` }])).values()];
  };
  const title = x => {
    const t = String(x.что || x.имя || ''), p = places(x), i = p.length === 1 && x.имя ? low(t).indexOf(low(x.имя)) : -1;
    if (i >= 0 && low(t).length === t.length) return `<h3>${K.txt(t.slice(0, i))}<a class="lnk" href="${p[0].h}">${K.txt(t.slice(i, i + String(x.имя).trim().length))}</a>${K.txt(t.slice(i + String(x.имя).trim().length))}</h3>`;
    return `<h3>${K.txt(t)}</h3>${p.length ? `<p class="rs-l">${p.slice(0, 4).map(d => `<a class="lnk" href="${d.h}">${K.esc(d.t)}</a>`).join('')}</p>` : ''}`;
  };
  const TAG = { send: ['', 'clock', 'к отправке'], new: ['warm', 'clock', 'ещё не взято'], work: ['', 'again', 'в работе'], check: ['svr', 'clock', 'касса проверяет'], cant: ['warm', 'bang', 'не может'], fail: ['warm', 'bang', 'не вышло'] };
  const tags = (x, q) => `<p class="tags">${K.KUH[x.кухня] ? `<span class="tag">${K.KUH[x.кухня]}</span>` : ''}${q ? `<span class="tag st ${q[0]}">${K.ic(q[1])}${q[2]}</span>` : ''}</p>`;
  let shown = {}; const hint = k => shown[k] ? '' : (shown[k] = true, K.vp(k)); // «?» — один на экран, у первого такого места
  const facts = x => x.готово || x.слова ? `<dl class="rs-k">${x.готово ? `<div><dt>${K.ic('aim')}Как поймём</dt><dd>${K.txt(x.готово)}</dd></div>` : ''}${x.слова ? `<div class="rs-kv"><dt>${K.ic('calc')}Касса видит${hint('kassa_vidit')}</dt><dd>${K.txt(x.слова)}</dd></div>` : ''}</dl>` : '';
  const said = (x, me) => [x.причина && [me ? 'Вы ответили' : 'Что мешает', x.причина], x.ответ && [me ? 'Вы написали' : 'Что поменяли', x.ответ]].filter(Boolean).map(([t, v]) => `<p class="rs-a"><small>${t}</small>${K.txt(v)}</p>`).join('');
  const day = d => /^\d{4}-\d\d-\d\d/.test(d || '') ? K.day(d) : '', dates = x => [['отправлено', x.отправлено], ['взято', x.взято], ['сделано', x.сделано], ['перенесено', x.перенесено]].filter(([, d]) => day(d)).map(([t, d]) => `<span>${t} ${day(d)}</span>`).join(' · ');
  const card = (key, x, tag, mid, low) => `<article class="card rs" data-rs="${key}">${tags(x, tag)}${title(x)}${x.зачем ? `<p class="rs-w">${K.txt(x.зачем)}</p>` : ''}${mid}${low}</article>`;

  const offer = x => { const k = `p:${num(x)}`; return card(k, x, null, `${K.has(x.потеря) ? `<p class="rs-m"><b>${K.rub(Math.abs(x.потеря))}</b> в рабочий день — на столько меньше продаж.${hint('poterya')}<small>Это выручка, не прибыль.</small></p>` : ''}${facts(x)}`, foot(k, b(k, 'o', 'Отправить') + b(k, 'e', 'Поправить', 'ghost', 'rs-ask') + b(k, 'd', 'Другое', 'ghost') + b(k, 'z', 'Не надо', 'ghost'), 'four')); };
  const stuck = x => { const k = `d:${num(x)}`; return card(k, x, TAG[at(x)], said(x) + facts(x), foot(k, b(k, 'p', 'Ещё 2 недели') + b(k, 't', 'Поговорю сам', 'ghost') + b(k, 's', 'Снять', 'ghost'), 'three')); };
  const going = x => { const k = `d:${num(x)}`; return card(k, x, TAG[at(x)], said(x) + facts(x) + (dates(x) ? `<p class="mut sm">${dates(x)}</p>` : ''), foot(k, b(k, '', 'Снять', 'quiet', 'rs-off'), 'one')); };
  const mine = x => {
    const k = `d:${num(x)}`, q = at(x), no = b(k, '', 'Не могу', 'ghost', 'rs-no');
    if (q === 'cant' || q === 'fail') return card(k, x, q === 'fail' ? ['', 'clock', 'пока не вышло'] : ['', 'clock', 'ответ отправлен'], said(x, true) + facts(x), '<p class="rs-s"><span>Дальше решит руководитель.</span></p>');
    if (q === 'check') return card(k, x, TAG.check, facts(x) + said(x, true), `<p class="rs-s">${K.ic('check')}<span>${day(x.сделано) ? `Сделано ${day(x.сделано)}. ` : ''}Дальше проверит касса.</span></p>`);
    return card(k, x, q === 'new' ? ['ok', 'flag', 'новое'] : ['', 'again', `в работе${day(x.взято) ? ` с ${day(x.взято)}` : ''}`], facts(x), foot(k, (q === 'new' ? b(k, 'b', 'Беру') : x.вид === 'меньше берут' ? b(k, 'g', 'Сделала', '', 'rs-ask') : b(k, 'g', 'Сделала')) + no));
  };
  const grid = (l, f) => `<div class="rs-g">${l.map(f).join('')}</div>`, part = (cls, t, l, f) => l.length ? `<section class="${cls}"><h2 class="sh">${t} <small>${l.length}</small></h2>${grid(l, f)}</section>` : '';
  const row = x => `<div class="card z1"><i class="${at(x) === 'off' ? 'rs-x' : ''}">${K.ic(at(x) === 'off' ? 'minus' : 'check')}</i><span><b>${K.txt(x.что || x.имя)}</b><small>${[own() && K.KUH[x.кухня], `${at(x) === 'off' ? 'снято' : 'закрыто'}${day(x.закрыто) ? ' ' + day(x.закрыто) : ''}`, x.слова && K.txt(x.слова)].filter(Boolean).join(' · ')}</small></span></div>`;
  const fin = (t, l, open) => l.length ? `<details class="fin rs-f" data-k="rs-fin" ${open ? 'open' : ''}><summary>${t} <small>${l.length}</small></summary>${grid(l, row)}</details>` : '';

  /* ---------- экраны ---------- */
  const order = ['new', 'work', 'check', 'fail', 'cant'], my = () => deals(...LIVE).sort((a, b) => order.indexOf(at(a)) - order.indexOf(at(b)));
  const hers = () => { const l = my(); return `<div class="stack rs-my">${l.length ? grid(l, mine) : K.empty('Сейчас дел нет', 'Появится новое — будет здесь и первым на главной.')}${fin('Сделано', last(deals('done')))}</div>`; };
  const boss = () => {
    const w = wait(), c = deals('cant', 'fail'), go = deals('send', 'new', 'work', 'check'), f = last(deals('done', 'off')), n = f.filter(x => at(x) === 'done').length, stop = off(), who = K.cap(K.store.all('rost').find(x => /^у\s/i.test(x.состояние || ''))?.состояние || 'В работе');
    return `<div class="stack"><p class="rs-sum">Сделано <b>${n}</b>${c.length ? ` · стоит на месте <b>${c.length}</b>` : go.length ? ' · остальные идут' : ''}</p>
      ${w.length + c.length ? `<section class="rs-dec"><h2 class="sh">Решить <small>${w.length + c.length}</small></h2><div class="rs-g">${c.map(stuck).join('')}${w.map(offer).join('')}</div></section>` : '<p class="mut rs-0">Решать сейчас нечего.</p>'}
      ${part('rs-go', who, go, going)}${fin('Закрыто', f, f.length < 5)}
      <div class="rs-off" data-rs="s:0">${foot('s:0', `<span class="mut">${stop ? 'Новые дела не ищутся.' : 'Новые дела ищутся сами.'}</span>${b('s:0', stop ? 'w' : 'v', stop ? 'Включить' : 'Остановить', 'quiet')}`, 'tog')}</div></div>`;
  };
  const body = () => { shown = {}; return own() ? boss() : hers(); };
  /* главная завпроизводства: открытые дела — первыми */
  const home = () => { shown = {}; const l = own() ? [] : my(); return l.length ? `<section class="rs-home" id="rs-home"><h2 class="sh">Мои дела</h2>${grid(l, mine)}</section>` : ''; };

  /* перерисовать только дела: на главной кружки и списки не дёргаются. key — поставить фокус туда, где была кнопка */
  const draw = key => {
    const s = K.cur.sec?.id, h = K.$('#rs-home'), v = K.$('#rs'), was = (v && K.$$('details[data-k]', v).map(d => [d.dataset.k, d.open])) || []; if (!K.store.source || !K.cur.sec) return;
    if (s === ID && v) { if (!any()) return K.route(true); v.innerHTML = body(); was.forEach(([k, o]) => { const d = K.$(`details[data-k=${k}]`, v); if (d) d.open = o; }); } else if (h) h.outerHTML = home();
    K.nav(); if (typeof key === 'string') K.$(`#view [data-rs="${key}"] :is(.rs-s[tabindex], .btn)`)?.focus({ preventScroll: true });
  };
  /* карты тяжёлые: завпроизводства они нужны для ссылок с названий — берём один раз и не задерживая экран */
  let tried = null; const cards = () => { const src = K.store.source; if (own() || tried === src || !my().length || K.extra.of('karta').fresh) return; tried = src; const had = K.extra.has('karta'); K.extra.need('karta').then(() => { if (!had && K.store.source === src && K.extra.has('karta') && !K.$('#dlg').open) draw(); }); };

  K.section({
    id: ID, get title() { return own() ? 'Дела роста' : 'Мои дела'; }, icon: 'sprout', group: '', kinds: ['rost', 'rost_p', 'rost_n'], when: any, get tab() { return !own(); }, badge: turn,
    render: () => `<div id="rs">${body()}</div>`, after: cards,
  });
  K.rost = { home, after: cards, line: () => { const n = own() ? turn() : 0, g = own() ? deals('send', 'new', 'work', 'check').length : 0; return n ? `решить ${n}` : g ? `в работе ${g}` : ''; } };
})();
