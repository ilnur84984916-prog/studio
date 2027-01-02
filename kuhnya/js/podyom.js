/* Подъём цен одной цепочкой: «утверждаю» → лист A3 → касса вечером → экраны → лист на баре.
   Ход ведёт сценарий (записи podyom), сайт его показывает и пишет только слова: podyom_da { номер, что }. В кассу сайт не ходит.
   Утверждает хозяин — и тот, кому хранилище разрешило писать podyom_da. Ему — без возврата цен, до 15 блюд и не больше 40 % на блюдо: остальное за хозяином.
   Пока касса не прошла, день новых цен не называем. */
(() => {
  const st = () => K.st.podyom ||= { busy: null, say: {} }, SCREENS = ['экран_1', 'экран_2', 'экран_3'], GO = ['лист', 'касса', 'агент', 'зал', 'стоп'];
  const at = s => K.has(s?.когда) ? +s.когда || Date.parse(s.когда) || 0 : 0, hm = t => t ? K.stamp(t) : '';
  const age = p => Math.max(0, ...Object.values(p.шаги || {}).map(at));
  /* у номера бывает и подъём, и возврат прежних цен; прогоны сценария «на пробу» не показываем */
  const list = n => K.store.all('podyom').filter(p => p.номер === n && !p.проба).sort((a, b) => age(b) - age(a)), run = n => list(n)[0] || null;
  const did = (p, k) => k === 'экраны' ? SCREENS.every(e => at(p?.шаги?.[e])) : !!at(p?.шаги?.[k]);
  /* слово принято, а самого подъёма ещё нет: студия готовит чистые файлы. Цены при этом прежние */
  const early = (n, off) => list(n).length ? null : K.store.all('podyom_da').find(r => r.номер === n && r.что === 'утверждаю' && r.принято && !r.отменено === !off) || null, yes = n => early(n), off = n => !yes(n) && early(n, true);
  /* цены этого номера уже действуют: касса поменяла их и назад не возвращали. Прежние выпуски шли без цепочки — им верим по статусу */
  const force = w => { const l = list(w.номер); return w.статус === 'утверждено' && !yes(w.номер) && !off(w.номер) && (!l.length || l.some(p => !p.возврат && did(p, 'касса') && p.шаг !== 'вернули')) && !l.some(p => p.возврат && did(p, 'касса')); };
  const since = w => { const p = list(w.номер).find(p => !p.возврат && did(p, 'касса')); return w.действует_с || (p ? K.iso(new Date(at(p.шаги.касса))) : w.с); };
  /* ждёт — нужно его слово; идёт — шаги; готово — ещё две недели на виду, чтобы было откуда вернуть цены */
  const phase = w => { const p = run(w.номер); if (w.статус === 'отменено' || off(w.номер)) return null; if (yes(w.номер)) return 'ждёт'; if (!p || p.шаг === 'вопрос') return w.статус === 'проба' ? 'ждёт' : null; return GO.includes(p.шаг) ? 'идёт' : p.шаг === 'готово' && Date.now() - at(p.шаги?.готово) < 14 * 864e5 ? 'готово' : null; };

  /* ---------- кто может нажимать ---------- */
  const TOP = 15, FAR = 40, own = () => K.store.has('dengi', 'rost_p'), me = () => K.store.source?.me;
  let may = null, asked = null; const known = () => asked === K.store.source && may !== null, can = () => own() || (known() && may);
  /* право спрашиваем один раз за вход, заново — по «Обновить» */
  const rights = async again => {
    const s = K.store.source; if (own() || !s?.may || (asked === s && !again)) return; if (asked !== s) may = null; asked = s;
    const r = await s.may('podyom_da').catch(() => null); if (asked !== s || K.store.source !== s) return; if (r === null) { if (may === null) asked = null; return; }
    may = r; if (again || !K.cur.sec) return; if (K.cur.sec.id === 'ceny') K.soft(); else if (K.cur.sec === K.sections[0]) K.note();
  };
  const over = w => { const l = rows(w), far = l.filter(x => x.было > 0 && Math.abs(x.стало - x.было) * 100 > FAR * x.было); return l.length > TOP ? `В подъёме больше ${TOP} блюд.` : far.length ? `Цена меняется больше чем на ${FAR} %: ${far.map(x => K.esc(x.имя)).join(', ')}.` : ''; };
  const boss = w => own() || (can() && !over(w)); // решать этот номер — ему
  /* на главной — только тому, кому об этом больше никто не скажет */
  const note = () => {
    if (own()) return ''; const l = K.store.all('volna').filter(w => { const r = sent(w.номер, 'утверждаю'); return phase(w) === 'ждёт' && !over(w) && !yes(w.номер) && !(r && !r.ответ); }); if (!l.length) return ''; rights();
    return can() ? `<div class="note">${K.ic('price')}<span>Новые цены ждут вашего «Утверждаю»: ${K.count(l.reduce((n, w) => n + rows(w).length, 0), K.BL)}.</span><a class="btn quiet" href="#/ceny">Открыть</a></div>` : '';
  };

  /* ---------- слова ---------- */
  const born = r => parseInt(String(r.id).split('_').at(-1).slice(0, -4), 36) || 0;
  const sent = (n, what) => K.store.all('podyom_da').filter(r => r.номер === n && r.что === what).sort((a, b) => born(b) - born(a))[0] || null;
  /* кнопка и всё, что с ней случилось: записываю → записано → ответ сценария */
  const btn = (n, what, text, cls = '') => {
    const key = `${n}:${what}`, s = st(), r = sent(n, what), wait = r && !r.ответ;
    if (s.busy === key) return `<button type="button" class="btn full ${cls}" disabled>Записываю…</button>`;
    if (wait) return `<p class="pd-s" role="status">${K.ic('clock')}<span><b>Записано${hm(born(r)) ? ' ' + hm(born(r)) : ''}</b><small>${r.взято ? 'Принято, выполняется.' : 'Ответа пока нет. Он появится здесь: нажмите «Обновить» чуть позже.'}</small></span></p>`;
    return `${r?.ответ ? `<p class="pd-s" role="status">${K.ic('note')}<span>${K.esc(r.ответ)}<small>${hm(born(r))}</small></span></p>` : ''}${s.say[key] ? `<p class="pd-s hot" role="alert">${K.ic('bang')}<span>${K.esc(s.say[key])}</span></p>` : ''}<button type="button" class="btn full ${cls}" data-act="${what === 'отмена' || what === 'вернуть' ? 'pd-ask' : 'pd-go'}" data-v="${key}">${text}</button>`;
  };
  const cut = v => { const i = v.indexOf(':'); return [+v.slice(0, i), v.slice(i + 1)]; }, wave = n => K.store.all('volna').find(w => w.номер === n);
  /* пока человек смотрит на лист и экраны, их не перерисовываем — меняем только низ карточки */
  const redraw = n => { const e = K.$(`#pd-${n}`), w = wave(n); if (!e || !w) return; if (e.dataset.step === mark(w)) K.paint(`#pd-${n} .pd-b`, foot(w)); else K.soft(); };
  const mark = w => { const p = run(w.номер); return JSON.stringify([phase(w), w.статус, p?.шаг, p?.шаги, p?.почему, yes(w.номер)?.id, !!off(w.номер)]); };
  const send = async v => {
    const [n, what] = cut(v), s = st(); if (s.busy) return; s.busy = v; delete s.say[v]; redraw(n);
    try { const r = await K.store.create('podyom_da', { номер: n, что: what }); if (what === 'утверждаю') keep(r.id); K.toast('Записано'); } catch (e) { s.say[v] = `Не записалось: ${K.why(e)}.`; s.busy = null; redraw(n); return; }
    s.busy = null; const was = mark(wave(n)); redraw(n);
    K.store.follow(() => sent(n, what)?.ответ || (wave(n) && mark(wave(n)) !== was), [6, 12, 25], () => redraw(n));
  };
  K.acts['pd-go'] = el => send(el.dataset.v);
  K.acts['pd-yes'] = el => { K.closeDialog(); send(el.dataset.v); };
  K.acts['pd-ask'] = el => {
    const v = el.dataset.v, [n, what] = cut(v), back = what === 'вернуть', l = rows(wave(n));
    K.dialog(`<div class="dlg-h"><h2>${back ? 'Точно вернуть прежние цены?' : `Отменить подъём № ${n}?`}</h2><button type="button" class="ib" data-act="dlg-close" aria-label="Закрыть">${K.ic('x')}</button></div>
      ${back ? `<p>Снова будет так — в кассе, на экранах и на листе:</p><ul class="cn-l">${l.map(x => `<li><span>${nm(x)}</span><b class="nw">${K.num(x.стало)} → ${K.rub(x.было)}</b></li>`).join('')}</ul>` : '<p>Цены останутся прежними. Понадобится поднять снова — студия заведёт новый номер.</p>'}
      <button type="button" class="btn ${back ? 'pd-hot' : ''}" data-act="pd-yes" data-v="${K.esc(v)}">${back ? 'Да, вернуть' : 'Да, отменить'}</button><button type="button" class="btn ghost" data-act="dlg-close">${back ? 'Оставить новые' : 'Не отменять'}</button>`);
  };

  /* ---------- карточка ---------- */
  const rows = w => { const p = run(w.номер); return (p && !p.возврат && p.список?.length ? p.список : w.строки) || []; };
  const nm = x => K.esc(x.имя).replace(/(\d) (?=(г|мл|шт|см)(?![а-яё]))/g, '$1\u00a0'); // «140 г» не рвём по строкам
  /* цена на сайте кафе = зал × штук в порции + упаковка (0 — без упаковки); нет поля — на сайте это не продают */
  const shelf = id => K.store.all('prays').flatMap(p => p.разделы || []).flatMap(r => r.строки || []).find(x => x.ид === id);
  const site = (x, p) => x && K.has(x.упаковка) && p > 0 ? p * (x.порция || 1) + x.упаковка : null;
  const siteName = x => `на сайте${x?.порция ? `, порция ${x.порция}\u00a0шт.` : ''}${x && x.упаковка === 0 ? '' : x?.порция ? ' с упаковкой' : ', с упаковкой'}`;
  const net = x => { const s = shelf(x.ид), was = x.сайт_было ?? site(s, x.было), now = x.сайт_стало ?? site(s, x.стало); return !(now > 0) ? '' : now === x.стало && (!was || was === x.было) ? '<small>на сайте столько же</small>' : `<small>${siteName(s)}: ${was > 0 ? `${K.num(was)} → ` : ''}${K.rub(now)}</small>`; };
  const big = w => `<ul class="pd-l">${rows(w).map(x => `<li><span>${nm(x)}${net(x)}</span><span class="nw"><s>${K.num(x.было)}</s>${K.ic('right')}<b>${K.rub(x.стало)}</b></span></li>`).join('')}</ul>`;
  const NAMES = { утверждено: ['Вы утвердили', 'Ваше слово'], лист: ['Лист A3 напечатан', 'Напечатать лист A3'], касса: ['Касса поменяла цены', 'Касса меняет цены'], экраны: ['Экраны в зале поменялись', 'Экраны в зале'], бар: ['Лист на баре поменяли', 'Поменять лист на баре'], готово: ['Готово', 'Готово'] };
  /* кто утвердил, пишет сценарий: шаги.утверждено.кто. Не написал — это был хозяин: раньше мог только он */
  const by = p => p?.шаги?.утверждено?.кто, mine = p => by(p) ? by(p) === me() : own(), said = p => mine(p) ? 'Вы утвердили' : own() ? 'Утверждено: завпроизводства' : 'Утверждено: руководитель';
  const ask = (...a) => can() ? btn(...a) : '';
  /* чьё «утверждаю», пока подъёма нет, в записи не видно: её дописывает сценарий. Свои нажатия помнит это устройство, чужую отмену отклонит сценарий */
  const KEY = 'kuhnya.utverdil', kept = () => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) { return []; } }, keep = id => { try { localStorage.setItem(KEY, JSON.stringify([...kept(), `${me()}:${id}`].slice(-20))); } catch (e) { /* до закрытия страницы обойдёмся */ } };
  const word = (who, you, done) => who === me() ? you : `${done}: ${own() ? 'завпроизводства' : 'руководитель'}`;
  const wait = (v, r) => { const n = v.номер, w = kept().includes(`${me()}:${r.id}`); return `<p class="pd-s" role="status">${K.ic('check')}<span><b>${w ? 'Вы утвердили' : 'Утверждено'}</b><small>${v.статус === 'утверждено' ? 'Лист и экраны готовы, пометки «ПРОБА» на них нет. Что дальше, появится здесь.' : 'Студия готовит лист и экраны без пометки «ПРОБА». Они появятся здесь.'}</small></span></p><p class="mut sm center">Касса поменяет цены вечером, после закрытия.${own() || w ? ' До этого можно отменить.' : ''}</p>${ask(n, 'отмена', 'Отменить подъём', 'quiet')}`; };
  /* какой шаг сейчас ждёт: после кассы экраны и лист идут рядом */
  const live = (p, k) => p.шаг === 'готово' || did(p, k) ? false : ({ лист: ['лист'], касса: ['касса'], агент: ['касса'], зал: ['экраны', 'бар'] }[p.шаг] || []).includes(k) || p.шаг === 'стоп' && Object.keys(NAMES).find(x => !did(p, x)) === k;
  const step = (w, p, k, i) => {
    const ok = did(p, k), now = live(p, k), stop = now && p.шаг === 'стоп', n = w.номер, when = k === 'экраны' ? Math.max(...SCREENS.map(e => at(p.шаги?.[e]))) : at(p.шаги?.[k]), clean = w.статус === 'утверждено', pdf = (w.файлы || []).find(f => f.что === 'pdf'); let in_ = '';
    if (stop) in_ = `<div class="pd-stop"><b>${{ касса: 'Касса не поменяла цены', экраны: 'Экраны не поменялись' }[k] || 'Дальше не пошло'}</b>${p.почему ? `<p>${K.esc(K.cap(p.почему))}</p>` : ''}</div>${ask(n, 'ещё', 'Повторить')}`;
    else if (now && k === 'лист') in_ = clean ? `<p>Напечатайте и положите на бар. Прежний лист пока висит: менять его после кассы.</p>${pdf ? K.fileBtn(pdf, 'Открыть лист A3', 'btn ghost full', K.ic('print')) : ''}${ask(n, 'лист', 'Лист лежит на баре')}` : '<p>Студия убирает с листа пометку «ПРОБА». Чистый лист появится здесь.</p>';
    else if (now && k === 'касса') in_ = `<p>${p.шаг === 'агент' ? 'Цены меняются прямо сейчас.' : 'Вечером, после 22:15. От вас ничего не нужно.'}</p>`;
    else if (now && k === 'экраны') in_ = `<div class="pd-e">${SCREENS.map((e, j) => `<span class="${at(p.шаги?.[e]) ? 'ok' : ''}">${K.ic(at(p.шаги?.[e]) ? 'check' : 'clock')}Экран ${j + 1}</span>`).join('')}</div>${Date.now() - at(p.шаги?.касса) > 30 * 6e4 ? `<p>Сами ещё не поменялись. Поставили ролики руками — отметьте.</p>${ask(n, 'экраны', 'Экраны поменяли', 'ghost')}` : '<p>Меняются сами.</p>'}`;
    else if (now && k === 'бар') in_ = `<p>Снимите старый лист и повесьте новый.</p>${ask(n, 'бар', 'Лист поменяли')}`;
    return `<li class="${ok ? 'ok' : stop ? 'stop' : now ? 'now' : ''}"${now ? ' aria-current="step"' : ''}><i>${ok ? K.ic('check') : stop ? K.ic('bang') : i + 1}</i><div><b>${ok && k === 'утверждено' ? said(p) : NAMES[k][ok ? 0 : 1]}</b>${ok && when ? `<small>${hm(when)}</small>` : ''}${in_}</div></li>`;
  };
  const path = (w, p) => `<ol class="pd-p">${Object.keys(NAMES).map((k, i) => step(w, p, k, i)).join('')}</ol>`;
  const TODO = { лист: 'ваш шаг: напечатать лист', касса: 'ждём вечера', агент: 'касса меняет цены', зал: 'экраны и лист на баре', стоп: 'ждёт вашего решения', готово: 'всё сделано' };

  /* низ карточки: всё, что меняется от нажатий */
  const foot = w => {
    const n = w.номер, p = run(n), ph = phase(w); if (yes(n)) return wait(w, yes(n));
    if (ph === 'ждёт' && !own() && !known()) return '<p class="mut sm center" role="status">Проверяю, кто утверждает…</p>';
    if (ph === 'ждёт' && !boss(w)) return `<p class="pd-s">${K.ic('note')}<span><b>Утверждает руководитель</b>${can() ? `<small>${over(w)}</small>` : ''}</span></p>`;
    if (ph === 'ждёт') return `${btn(n, 'утверждаю', `Утверждаю № ${n}`, 'pd-yes')}<p class="mut sm center">Касса поменяет цены вечером, после закрытия. До этого можно отменить.</p>${p && own() ? btn(n, 'отмена', 'Отменить подъём', 'quiet') : ''}`;
    const undo = p.возврат || !can() || !own() && (did(p, 'касса') || !mine(p)) ? '' : did(p, 'касса') ? btn(n, 'вернуть', 'Вернуть прежние цены', 'quiet') : p.шаг === 'агент' ? '' : btn(n, 'отмена', 'Отменить подъём', 'quiet');
    return `${path(w, p)}${undo ? `<div class="pd-u">${undo}</div>` : ''}`;
  };
  /* show — показ листа и экранов, more — ведомость и ваши файлы: их рисует раздел с меню */
  const card = (w, { show, more, note }) => {
    const n = w.номер, ph = phase(w), p = run(n), cnt = K.count(rows(w).length, K.BL), pic = (w.файлы || []).some(f => f.показ);
    if (ph === 'ждёт') return `<section class="card pd" id="pd-${n}" data-step="${K.esc(mark(w))}"><h2>Подъём № ${n} · ${yes(n) ? 'утверждён' : `ждёт ${boss(w) ? 'вашего слова' : 'решения'}`}</h2>${big(w)}${note}
      ${pic ? `<h3>Так будет в кафе</h3>${w.статус === 'утверждено' ? '' : `<p class="mut sm">Пометка «ПРОБА» ${yes(n) ? 'скоро уйдёт' : `уйдёт после ${boss(w) ? 'вашего слова' : 'утверждения'}`}.</p>`}${show}` : ''}${more}<div class="pd-b">${foot(w)}</div></section>`;
    return `<section class="card pd" id="pd-${n}" data-step="${K.esc(mark(w))}"><h2>${p.возврат ? 'Возврат прежних цен' : 'Подъём'} № ${n}</h2><p class="mut sm">${cnt} · ${own() || p.шаг !== 'стоп' ? TODO[p.шаг] : 'ждёт решения'}</p><div class="pd-w"><div class="pd-b">${foot(w)}</div>
      <div class="pd-r">${big(w)}${pic ? `<details data-k="pd-v${n}"><summary><b>Лист и экраны</b></summary>${show}</details>` : ''}${more}</div></div></section>`;
  };
  const TAG = { вопрос: ['проба', 'warm'], лист: ['идёт', 'warm'], касса: ['идёт', 'warm'], агент: ['идёт', 'warm'], зал: ['идёт', 'warm'], стоп: ['ждёт решения', 'warm'], готово: ['готово', 'ok'], отменён: ['отменён', ''], вернули: ['вернули прежние', ''] };
  const tag = w => { const p = run(w.номер), [t, c] = TAG[p?.шаг || (off(w.номер) ? 'отменён' : '')] || [w.статус, w.статус === 'утверждено' ? 'ok' : w.статус === 'проба' ? 'warm' : '']; return `<span class="tag ${c}">${K.esc(t)}</span>`; };
  /* в истории — только сделанное, со временем */
  const log = w => { const p = run(w.номер), l = p ? Object.keys(NAMES).filter(k => did(p, k)).map(k => [k === 'утверждено' ? said(p) : NAMES[k][0], k === 'экраны' ? Math.max(...SCREENS.map(e => at(p.шаги[e]))) : at(p.шаги[k])]).sort((a, b) => a[1] - b[1]) : []; if (p?.шаг === 'отменён' && p.отменил) l.push([word(p.отменил, 'Вы отменили', 'Отменено'), 0]); return l.length ? `<ul class="pd-h">${l.map(([t, v]) => `<li>${K.ic('check')}<span>${t}</span><small class="nw">${hm(v)}</small></li>`).join('')}</ul>` : ''; };

  K.podyom = { site, siteName, own, can, rights, note, force, since, phase, card, tag, log, done: w => list(w.номер).some(p => did(p, 'касса')) };
})();
