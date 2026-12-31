/* Замечания, команда, обслуживание */
(() => {
  /* ---------- Замечания ---------- */
  const PAY = ['выплата', 'выплаты', 'выплат'], nPay = z => (z.выплаты || []).length;
  const age = z => K.has(z.с) ? Math.max(0, K.daysAgo(z.с)) : null;
  const ageTag = z => { const d = age(z); if (d === null) return ''; return `<span class="tag ${d > 7 ? 'hot' : d > 2 ? 'warm' : ''}">${d === 0 ? 'сегодня' : K.count(d, ['день', 'дня', 'дней'])}</span>`; };
  const live = z => z.статус !== 'ispravleno', buh = z => /^бухгалтер/i.test(z.кому || ''); // у кухни правка не в ПланФакте — и слова в подсказках другие
  const aged = (z, q) => { const t = ageTag(z); return !t ? '' : q ? `<span class="wq">${t}${K.vp('skolko_zhdyot')}</span>` : t.replace('<span', `<span${K.vh('skolko_zhdyot')}`); };
  /* у кого ход: код человека из данных в коде сайта не держим */
  const mine = z => live(z) && !!z.мяч && z.мяч === K.store.source?.me;
  const opts = z => (z.выбор || []).map(v => typeof v === 'string' ? v : v.текст || v.имя || '').filter(Boolean);
  const reply = z => K.store.all('otvet').filter(a => a.замечание === z.id).sort((a, b) => a.id < b.id ? -1 : 1).at(-1);
  const sending = z => mine(z) && reply(z)?.статус === 'ждёт';
  /* 0 — поправить, 1 — на проверке, 2 — сошлось. «Исправила» сразу видно как «на проверке» */
  const stage = z => !live(z) ? 2 : z.мяч === 'proverka' || z.статус === 'proverka' || (sending(z) && reply(z).ответ === 'Исправила') ? 1 : 0;
  const many = () => new Set(K.store.all('zamech').map(z => z.кому).filter(Boolean)).size > 1; // видны замечания разных людей — подписываем, чьё
  const ball = z => !live(z) ? 'исправлено' : stage(z) ? 'на проверке' : sending(z) ? 'ответ выполняется' : mine(z) ? 'ход за вами' : z.кому && many() ? `ждёт: ${String(z.кому).toLowerCase()}` : 'ждёт ответа';

  /* короткий заголовок: из данных, а если там обрезанное начало текста — первая мысль целиком, без обращения по имени */
  const ABBR = /(^|[\s(])(г|шт|руб|коп|ул|д|т|им|стр|см|мл|кг|уп|др|пр|ок)\.$/i;
  const plain = s => { const t = String(s || '').trim(), who = K.store.all('chelovek').map(x => x.имя).find(n => n && t.startsWith(n + ',')); return who ? K.cap(t.slice(who.length + 1).trim()) : t; };
  const title = z => {
    const h = String(z.заголовок || '').trim(); if (h && !/…$/.test(h) && h.length <= 110) return plain(h).replace(/([^.])\.$/, '$1');
    let t = plain(z.что || h);
    for (const m of t.matchAll(/[.!?](?=\s+[«"А-ЯЁA-Z\d])/g)) { const c = t.slice(0, m.index + 1); if (c.length > 20 && !ABBR.test(c)) { t = c; break; } }
    const c = t.search(/:\s/); if (c > 24 && t.length > 90) t = t.slice(0, c);
    return K.brief(t.replace(/\.$/, ''), 130);
  };
  /* остальной текст — без того, что уже сказано в заголовке */
  const full = z => { const t = plain(z.что), h = title(z); return t.startsWith(h) ? K.cap(t.slice(h.length).replace(/^[.:;\s]+/, '')) : t; };
  const copy = (v, t) => `<button type="button" class="cp" data-act="copy" data-v="${K.esc(v)}" aria-label="Скопировать ${t}">${K.ic('copy')}<span>${K.esc(v)}</span></button>`;

  /* «Сейчас → Должно быть»: показываем только то, что отличается */
  const keysOf = z => { const now = z.сейчас || {}, need = z.надо || {}, ch = Object.keys(need).filter(k => need[k] !== now[k]); return { now, need, ch, same: Object.keys(now).filter(k => !ch.includes(k)) }; };
  const val = v => { const m = String(v ?? '').replace(/[\s\u00a0]/g, '').replace(',', '.').match(/^(\d+(?:\.\d+)?)(₽|ч|кг|г|шт\.?|мл|л)?$/); return m ? { n: +m[1], u: m[2] || '' } : null; };
  const tiles = (z, big, q = '') => {
    const { now, need, ch } = keysOf(z); if (!ch.length) return '';
    return (big ? ch : ch.slice(0, 1)).map((k, i) => { const a = now[k], b = need[k], x = val(a), y = val(b), d = x && y && x.u === y.u ? Math.abs(x.n - y.n) : 0, name = /^сумма$/i.test(k) ? '' : ` · ${K.esc(k.toLowerCase())}`, long = Math.max(String(a ?? '').length, String(b ?? '').length) > 14 ? ' long' : '';
      return `<div class="fx-t${big ? ' big' : ''}${long}" data-pa><div class="now"><small>Сейчас${name}${i ? '' : q}</small><b>${K.has(a) ? K.txt(a) : '—'}</b></div><span class="fx-a">${big && d ? `<small>разница</small><b>${K.num(d, 2)}${x.u ? '\u00a0' + x.u : ''}</b>` : ''}${K.ic('right')}</span><div class="need"><small>Должно быть</small><b>${K.has(b) ? K.txt(b) : '—'}</b></div></div>`; }).join('');
  };
  const PATH = [['bang', 'Поправить'], ['clock', 'На проверке'], ['check', 'Сошлось']];
  const path = z => { const n = stage(z); return `<ol class="fx-p">${PATH.map(([i, t], k) => `<li class="${k === n ? 'on s' + n : k < n ? 'was' : ''}" ${k === n ? 'aria-current="step"' : ''}><i>${K.ic(k < n ? 'check' : i)}</i>${t}</li>`).join('')}</ol>`; };

  /* кнопки — только у того, за кем ход: ответ из списка либо «Исправила» и «Вопрос». Задали вопрос — ответить текстом */
  const buttons = (z, q = true) => { const o = opts(z), w = (x, key) => q ? `<span class="wq" data-pa>${x}${key}</span>` : x, b = (v, i, cls, act = 'z-answer') => `<button type="button" class="btn ${cls}" data-act="${act}" data-v="${K.esc(z.id)}" data-i="${i}">${v}</button>`;
    if (o.length) return o.map((v, i) => b(K.esc(v) + (/^(отправить|вернуть)/i.test(v) ? '…' : ''), i, i ? 'ghost' : '')).join('');
    return z.вопрос ? b('Ответить', 'Ответ', '', 'z-text') : w(b(K.ic('check') + 'Исправила', 'Исправила', '', 'z-done'), buh(z) ? K.vp('ispravila') : K.vp('ispravila_kuhnya')) + w(b('Вопрос', 'Вопрос', 'ghost', 'z-text'), K.vp('vopros')); };
  const answer = z => {
    const o = opts(z), a = reply(z); if (!live(z) || stage(z)) return '';
    if (!mine(z)) return o.length ? `<div class="card"><h3>Варианты ответа</h3><ul class="opts">${o.map(v => `<li>${K.esc(v)}</li>`).join('')}</ul><p class="mut sm">Выбирает тот, за кем ход.</p></div>` : '';
    if (sending(z)) return `<div class="card soft"><h3>Ответ «${K.esc(a.ответ)}» записан</h3><p class="wait">${K.ic('refresh')}<span>Выполняется — обычно несколько секунд.</span></p></div>`;
    return `<div class="card soft"><h3>${o.length ? 'Ваше решение' : z.вопрос ? 'Ваш ответ' : 'Когда поправите'}</h3>${a?.статус === 'ошибка' ? `<p class="sm">Ответ «${K.esc(a.ответ)}» не выполнился${a.почему ? ': ' + K.esc(a.почему) : ''}. Можно ответить ещё раз.</p>` : ''}<div class="ans">${buttons(z)}</div></div>`;
  };
  const closeB = `<button type="button" class="ib" data-act="dlg-close" aria-label="Закрыть">${K.ic('x')}</button>`;
  /* «Отправить» — сообщение живому человеку, поэтому сначала подтверждение */
  K.acts['z-answer'] = el => {
    const z = K.store.get(el.dataset.v), v = opts(z)[+el.dataset.i], go = /^отправить/i.test(v), back = /^вернуть/i.test(v);
    if (!go && !back) return say(el, z, v);
    K.dialog(`<div class="dlg-h"><h2>${go ? 'Отправить сообщение?' : 'Вернуть?'}</h2>${closeB}</div>
      <p>${z.кому ? `<b>${K.esc(z.кому)}.</b> ` : ''}${K.txt(z.что || title(z))}</p><p class="mut sm">${go ? 'Сообщение придёт человеку сразу.' : 'Ответ запишется сразу, отменить его здесь нельзя.'}</p>
      <button type="button" class="btn" data-act="z-yes" data-v="${K.esc(z.id)}" data-i="${el.dataset.i}">${go ? 'Да, отправить' : 'Да, вернуть'}</button><button type="button" class="btn ghost" data-act="dlg-close">${go ? 'Не отправлять' : 'Отмена'}</button>`);
  };
  K.acts['z-yes'] = el => { const z = K.store.get(el.dataset.v); say(el, z, opts(z)[+el.dataset.i]); };
  K.acts['z-done'] = el => say(el, K.store.get(el.dataset.v), 'Исправила');
  K.acts['z-text'] = el => { const z = K.store.get(el.dataset.v), q = el.dataset.i === 'Вопрос'; K.dialog(`<div class="dlg-h"><h2>${q ? 'Вопрос' : 'Ответ'}</h2>${closeB}</div><p class="mut">${K.txt(title(z))}</p><label class="fld">${q ? 'Что непонятно' : 'Что ответить'}<textarea id="z-t" rows="4" maxlength="600"></textarea></label><button type="button" class="btn" data-act="z-send" data-v="${K.esc(z.id)}" data-i="${K.esc(el.dataset.i)}">Отправить</button>`); K.$('#z-t').focus(); };
  K.acts['z-send'] = el => { const t = K.$('#z-t').value.trim(); if (!t) { K.toast('Напишите пару слов'); K.$('#z-t').focus(); return; } say(el, K.store.get(el.dataset.v), el.dataset.i, t); };
  const say = async (el, z, v, text) => {
    if (sending(z)) return; el.disabled = true; const done = v === 'Исправила';
    try {
      const { id } = await K.store.create('otvet', { замечание: z.id, ответ: v, ...(text ? { текст: text } : {}), статус: 'ждёт' });
      K.closeDialog(); K.soft(); K.toast(done ? 'Записано. Проверка — обычно 10–15 минут' : `Ответ «${v}» записан`);
      K.store.follow(() => (K.store.get(id)?.статус || 'ждёт') !== 'ждёт', [6, 10, 25], () => { const a = K.store.get(id); K.soft(); if (a?.статус === 'ошибка') K.toast(`Не вышло${a.почему ? ': ' + a.почему : ''}`); else if (!done) K.toast(a?.статус === 'готово' ? `Готово: «${v}»` : 'Ответ ещё выполняется — нажмите «Обновить» чуть позже'); });
    } catch (e) { el.disabled = false; K.toast('Не записалось: ' + K.why(e)); }
  };

  const zf = () => K.st.zam ||= { who: 'all' };
  K.acts['z-who'] = el => { zf().who = el.dataset.v; K.route(true); };
  const closed = z => typeof z.закрыто === 'string' ? `закрыто ${K.day(z.закрыто)}` : z.закрыто?.когда ? `закрыто ${K.day(z.закрыто.когда)}` : 'закрыто';
  /* о ком и за какой день; если это не про человека — где искать */
  const about = z => { const d = z.дни || []; return z.человек ? `${z.человек}${d.length ? ' · ' + (d.length > 1 ? `${K.day(d[0])} и ещё ${d.length - 1}` : K.dayLong(d[0])) : ''}` : ''; };
  const step1 = z => { const s = (z.шаги || [])[0]; return s && !keysOf(z).ch.length ? `<p class="fx-s"><span>Что сделать</span>${K.txt(K.brief(s, 170))}</p>` : ''; };
  const aboutNow = z => buh(z) ? K.vp('seychas') : K.vp('seychas_kuhnya');
  const zcard = (z, i) => { const q = i === 0, h = `#/zamech/${K.esc(z.id)}`, o = opts(z), act = mine(z) && !sending(z) && !stage(z);
    return `<article class="card z" data-row="${K.esc(z.id)}"><a href="${h}"><b>${K.txt(title(z))}</b>${about(z) ? `<small>${K.esc(about(z))}</small>` : ''}</a>${tiles(z, false, q ? aboutNow(z) : '')}${step1(z)}<p class="meta">${z.статус === 'novoe' ? '<span class="tag ok">новое</span>' : ''}${aged(z, q)}${mine(z) && !sending(z) ? '' : `<span class="tag">${ball(z)}</span>`}${zf().who === 'all' && z.кому && many() && mine(z) ? `<span class="tag">${K.esc(z.кому)}</span>` : ''}${nPay(z) > 1 ? `<span class="tag">${K.count(nPay(z), PAY)}</span>` : ''}<a class="lnk" href="${h}">Подробнее</a></p>${act ? `<div class="ans">${o.length > 2 ? `<a class="btn ghost" href="${h}">Выбрать ответ</a>` : buttons(z, q)}</div>` : ''}</article>`; };
  const zline = z => `<a class="card z1" data-row="${K.esc(z.id)}" href="#/zamech/${K.esc(z.id)}"><i class="${stage(z) === 2 ? 'ok' : 'svr'}">${K.ic(stage(z) === 2 ? 'check' : 'clock')}</i><span><b>${K.txt(title(z))}</b><small>${[K.esc(about(z)), stage(z) === 2 ? closed(z) : ball(z)].filter(Boolean).join(' · ')}</small></span>${K.ic('next')}</a>`;

  /* как закроется: строка из данных; если её нет — только то, что знаем точно */
  const how = z => z.закроется || (mine(z) && opts(z).length ? '' : opts(z).length ? 'После ответа замечание закроется само' + (nPay(z) > 1 ? ' — сразу по всем выплатам.' : '.') : !buh(z) ? '' : mine(z) ? 'Поправьте в ПланФакте и нажмите «Исправила»: сверю, обычно за 10–15 минут. Не нажмёте — закроется само при следующей сверке.' : stage(z) ? 'Сверяю с ПланФактом. Сошлось — закроется само.' : 'Когда бухгалтер поправит и нажмёт «Исправила», программа сверит с ПланФактом и закроет.');
  /* сама программа: ссылки прямо на операцию у ПланФакта пока нет. Кнопка «Показать в ПланФакте» помощника встанет в этот же ряд */
  const pf = (hint = '') => `<div class="pf"><a class="btn ghost" href="https://app.planfact.io/" target="_blank" rel="noopener">${K.ic('out')}Открыть ПланФакт</a>${hint ? `<small>${hint}</small>` : ''}</div>`;
  /* верх карточки — общий с «Людьми и часами»: что поправить, было → надо, операция, что сделать, кнопки, путь */
  const fixCard = (z, who = '') => {
    const { now, same } = keysOf(z), t = full(z), s = z.шаги || [], n = stage(z), pick = mine(z) && opts(z).length > 0; // ждёт решения, а не правки
    return `<div class="card fx"><p class="tags">${n === 2 ? `<span class="tag ok">${closed(z)}</span>` : n === 1 ? `<span class="wq"><span class="tag st svr">${K.ic('clock')}На проверке</span>${buh(z) ? K.vp('proverka') : K.vp('proverka_kuhnya')}</span>` : `${pick ? `<span class="tag st warm">${K.ic('q')}Ждёт вашего решения</span>` : `<span class="tag st hot">${K.ic('bang')}Поправить</span>`}${mine(z) ? '' : `<span class="tag">${ball(z)}</span>`}${aged(z, true)}`}${z.кому && many() && mine(z) && opts(z).length ? `<span class="tag">${K.esc(z.кому)}</span>` : ''}</p>
        <h2 class="d-name z-name">${K.txt(title(z))}</h2>${who || (about(z) ? `<p class="mut">${K.esc(about(z))}</p>` : '')}${tiles(z, true, n < 2 ? aboutNow(z) : '')}${t ? `<p class="fx-w">${K.txt(t)}</p>` : ''}${same.length ? `<dl class="fx-k">${same.map(k => `<div><dt>${K.esc(k)}</dt><dd>${K.has(now[k]) ? K.txt(now[k]) : '—'}</dd></div>`).join('')}</dl>` : ''}
        ${z.вопрос ? `<p class="fx-q"><b>Вопрос:</b> ${K.txt(z.вопрос)}</p>` : ''}${z.ответ ? `<p class="sm">Ответ: <b>${K.esc(z.ответ)}</b></p>` : ''}${z.проверка ? `<p class="fx-q">${K.txt(z.проверка)}</p>` : ''}${z.где ? `<p class="mut sm">Где: ${K.txt(z.где)}</p>` : ''}</div>
      ${nPay(z) ? `<div class="card"><h3>${nPay(z) > 1 ? K.count(nPay(z), PAY) : 'Операция'}${K.vp('operaciya')}</h3><p class="mut sm">Нажмите — скопируется.</p><ul class="pays">${z.выплаты.map(v => `<li>${v.операция ? copy(String(v.операция), 'номер операции') : ''}${v.дата ? copy(K.parse(v.дата).toLocaleDateString('ru-RU'), 'дату') : ''}${K.has(v.сумма) ? copy(String(v.сумма), 'сумму') : ''}${v.комментарий ? `<small class="mut">${K.esc(v.комментарий)}</small>` : ''}</li>`).join('')}</ul>${pf('Операции → поиск по сумме, дата рядом')}</div>` : ''}
      ${s.length ? `<div class="card"><h3>Что сделать</h3>${s.length > 1 ? `<ol class="stepsl">${s.map(x => `<li>${K.txt(x)}</li>`).join('')}</ol>` : `<p>${K.txt(s[0])}</p>`}${!nPay(z) && buh(z) && n < 2 && /планфакт/i.test([z.что, z.где, ...s].join(' ')) ? pf() : ''}</div>` : ''}
      ${answer(z)}${pick ? how(z) ? `<div class="card how"><h3>Как закроется${buh(z) ? K.vp('zakroetsya') : K.vp('zakroetsya_kuhnya')}</h3><p>${K.txt(how(z))}</p></div>` : '' : `<div class="card"><h3>Путь поправки${n > 1 ? '' : buh(z) ? K.vp('zakroetsya') : K.vp('zakroetsya_kuhnya')}</h3>${path(z)}${n < 2 && how(z) ? `<p class="mut sm">${K.txt(how(z))}</p>` : ''}</div>`}`;
  };
  K.fix = { live, stage, title, copy, card: fixCard, path, buh, wait: z => mine(z) && !sending(z) && !stage(z) };

  K.section({
    id: 'zamech', title: 'Замечания', icon: 'note', kinds: ['zamech'], group: 'Люди и порядок', detailTitle: 'Замечание', get tab() { return !K.store.has('blyudo'); },
    badge: () => K.store.all('zamech').filter(z => mine(z) && !sending(z) && !stage(z)).length,
    render() {
      const every = K.store.all('zamech'), who = [...new Set(every.map(z => z.кому).filter(Boolean))]; if (!who.includes(zf().who)) zf().who = 'all';
      const all = every.filter(z => zf().who === 'all' || z.кому === zf().who).sort((a, b) => (age(b) ?? 0) - (age(a) ?? 0)), n = w => every.filter(z => live(z) && (w === 'all' || z.кому === w)).length;
      const you = all.filter(z => mine(z) && !sending(z) && !stage(z)), chk = all.filter(z => live(z) && (stage(z) === 1 || sending(z))), oth = all.filter(z => live(z) && !you.includes(z) && !chk.includes(z)), fin = all.filter(z => !live(z));
      const part = (t, l, f, cls = 'grid', q = '') => l.length ? `<section><h2 class="sh">${t} <small>${l.length}</small>${q}</h2><div class="${cls}">${l.map(f).join('')}</div></section>` : '';
      return `<div class="stack">${who.length > 1 ? `<div class="bar">${K.seg('z-who', [['all', `Все <small>${n('all')}</small>`], ...who.map(w => [w, `${K.esc(w)} <small>${n(w)}</small>`])], zf().who)}</div>` : ''}${you.length || oth.length ? '' : K.empty('Всё поправлено', chk.length ? 'Осталось дождаться проверки.' : 'Открытых замечаний нет.')}
        ${part('Ждут вас', you, zcard, 'grid', you.some(z => !opts(z).length) ? K.vp('zhdut') : K.vp('zhdut_reshenie'))}${part('Ждут других', oth, (z, i) => zcard(z, you.length ? -1 : i))}${part('На проверке', chk, zline, 'grid', chk.some(buh) ? K.vp('proverka') : K.vp('proverka_kuhnya'))}${fin.length ? `<details class="fin"><summary>Исправлено <small>${fin.length}</small></summary><div class="grid">${fin.map(zline).join('')}</div></details>` : ''}</div>`;
    },
    detail: z => fixCard(z),
  });

  /* ---------- Команда ---------- */
  const SQ = { да: ['ok', '✓', 'сделано'], нет: ['no', '', 'не отмечено'], ждёт: ['wait', '…', 'ждёт'], проблема: ['prob', '!', 'есть вопрос'] };
  const sq = m => `<span class="sqs">${(m || []).slice(-8).map(([d, v]) => { const q = SQ[v] || SQ.нет; return `<i class="sq ${q[0]}" data-tip="${K.esc(K.day(d) + ': ' + q[2])}" role="img" aria-label="${K.esc(K.day(d) + ': ' + q[2])}">${q[1]}</i>`; }).join('')}</span>`;
  K.section({
    id: 'komanda', title: 'Команда', icon: 'users', kinds: ['chelovek'], group: 'Люди и порядок', detailTitle: 'Сотрудник',
    render: () => `<div class="stack"><p class="mut">Регулярные дела за 30 дней.</p><div class="grid">${K.store.all('chelovek').map(h => `<a class="card man" data-row="${K.esc(h.id)}" href="#/komanda/${K.esc(h.id)}">${K.ring(h.сделано || 0, h.всего || 0, h.всего ? {} : { big: '—' })}<span><b>${K.esc(h.имя)}</b>${h.всего ? '' : '<small>задач за 30 дней не было</small>'}${(h.упускает || []).length ? `<small>Чаще упускает: ${K.esc(h.упускает.slice(0, 2).map(x => K.brief(x, 60)).join('; '))}${h.упускает.length > 2 ? ` и ещё ${h.упускает.length - 2}` : ''}</small>` : h.всего ? '<small>Всё вовремя</small>' : ''}${(h.ждёт || []).length ? `<em>Ждёт от вас: ${h.ждёт.length}</em>` : ''}</span></a>`).join('')}</div></div>`,
    detail(h) {
      const d = K.store.all('delo').filter(x => x.кто === h.id);
      return `<div class="card man big-m">${K.ring(h.сделано || 0, h.всего || 0, h.всего ? {} : { big: '—' })}<span><b>${K.esc(h.имя)}</b><small>${h.всего ? `Сделано ${h.сделано} из ${h.всего} за 30 дней` : 'Задач за 30 дней не было'}</small></span></div>
        ${(h.ждёт || []).length ? `<div class="card miss warm"><h3>Ждёт от вас</h3><ul>${h.ждёт.map(x => `<li>${K.esc(K.brief(x, 160))}</li>`).join('')}</ul></div>` : ''}
        ${(h.упускает || []).length ? `<div class="card"><h3>Чаще упускает</h3><ul class="dotl">${h.упускает.map(x => `<li>${K.esc(K.brief(x, 160))}</li>`).join('')}</ul></div>` : ''}
        ${d.length ? `<div class="card"><h3>Регулярные дела</h3><div class="jobs">${d.map(x => `<details><summary><span><b>${K.esc(K.brief(x.имя))}</b><small>${K.esc(x.повтор || '')}</small></span>${sq(x.отметки)}</summary><div class="rep">${K.brief(x.имя) !== x.имя ? `<p class="pre">${K.esc(x.имя.replace(/\{[^}]*\}\s*[—–-]?\s*/g, ''))}</p>` : ''}${x.отчёт?.текст ? `<small>Последний отчёт, ${K.day(x.отчёт.когда)}</small><p class="pre">${K.esc(x.отчёт.текст)}</p>` : '<p class="mut">Отчётов пока нет.</p>'}</div></details>`).join('')}</div>
          <p class="leg">${Object.values(SQ).map(q => `<span><i class="sq ${q[0]}">${q[1]}</i>${q[2]}</span>`).join('')}</p></div>` : ''}`;
    },
  });

  /* ---------- Обслуживание ---------- */
  const ST = { pora: ['пора', 'hot', 'flag'], net_daty: ['когда делали?', '', 'q'], skoro: ['скоро', 'warm', 'clock'], ok: ['в порядке', 'ok', 'check'] };
  const order = o => Object.keys(ST).indexOf(o.состояние);
  const done = o => K.store.all('sdelano').filter(x => x.работа === o.id).sort((a, b) => a.дата < b.дата ? 1 : -1);
  const fresh = o => { const d = done(o)[0]; return d && (!o.было || d.дата > o.было) ? d : null; };
  const man = id => K.store.get(id)?.имя;
  const doer = o => o.отвечает || man(o.кто); // «Команда» открыта не всем, поэтому имя приходит и в самой работе
  const state = o => { const f = fresh(o), s = ST[o.состояние] || ST.net_daty; return f ? `<span class="tag ok">отмечено ${K.day(f.дата)}</span>` : `<span class="tag st ${s[1]}">${K.ic(s[2])}${s[0]}</span>`; };
  const btn = (o, cls = '') => `<button type="button" class="btn ${fresh(o) || o.состояние === 'ok' ? 'ghost' : ''} ${cls}" data-act="obs-done" data-v="${K.esc(o.id)}">${o.состояние === 'net_daty' && !fresh(o) ? 'Указать дату' : 'Сделано'}</button>`;
  const when = o => { if (!o.следующее) return K.ND; const n = -K.daysAgo(o.следующее); return `${K.day(o.следующее)}<small class="mut"> · ${n > 0 ? `через ${K.count(n, ['день', 'дня', 'дней'])}` : n === 0 ? 'сегодня' : `${K.count(-n, ['день', 'дня', 'дней'])} назад`}</small>`; };

  K.acts['obs-done'] = el => {
    const o = K.store.get(el.dataset.v), t = K.iso(K.now());
    K.dialog(`<div class="dlg-h"><h2>${K.esc(o.имя)}</h2><button type="button" class="ib" data-act="dlg-close" aria-label="Закрыть">${K.ic('x')}</button></div>
      <label class="fld">Когда сделали<input type="date" id="obs-d" value="${o.состояние === 'net_daty' ? '' : t}" max="${t}"></label>
      ${K.store.source?.files ? '<label class="fld">Фото, если есть<input type="file" id="obs-f" accept="image/*"></label>' : ''}
      <button type="button" class="btn" data-act="obs-save" data-v="${K.esc(o.id)}">${K.ic('check')} Сохранить</button>`);
  };
  K.acts['obs-save'] = async el => {
    const d = K.$('#obs-d').value, f = K.$('#obs-f')?.files[0] || null;
    if (!d || d > K.iso(K.now())) { K.toast(d ? 'Дата ещё не наступила' : 'Выберите дату'); K.$('#obs-d').focus(); return; }
    el.disabled = true; if (f) K.toast('Отправляю фото…');
    try {
      const job = el.dataset.v; await K.store.create('sdelano', { работа: job, дата: d, фото: null }, f); K.closeDialog(); K.route(true); K.toast('Записано. Новый срок появится через несколько секунд');
      K.store.follow(() => String(K.store.get(job)?.было || '') >= d, [8, 12, 25], ok => { K.soft(); if (ok) K.toast('Срок пересчитан'); });
    }
    catch (e) { el.disabled = false; K.toast('Не записалось: ' + K.why(e)); }
  };

  K.section({
    id: 'obsluzh', title: 'Обслуживание', icon: 'wrench', kinds: ['obsluzh'], group: 'Люди и порядок', detailTitle: 'Работа',
    badge: () => K.store.all('obsluzh').filter(o => o.состояние === 'pora' && !fresh(o)).length,
    render() {
      const l = [...K.store.all('obsluzh')].sort((a, b) => order(a) - order(b) || String(a.следующее).localeCompare(String(b.следующее))), n = s => l.filter(o => o.состояние === s).length;
      const sum = `<section class="card sum">${K.ring(n('ok'), l.length)}<ul>${Object.entries(ST).filter(([k]) => n(k)).map(([k, s]) => `<li><b>${n(k)}</b> <span class="tag st ${s[1]}">${K.ic(s[2])}${s[0]}</span></li>`).join('')}</ul></section>`;
      return `<div class="stack">${sum}${K.isWide() ? `<div class="tw"><table class="tbl"><thead><tr><th>Работа</th><th>Состояние</th><th class="w1">Как часто</th><th class="w2">Было</th><th>Следующее</th><th class="w3">Отвечает</th><th></th></tr></thead><tbody>${l.map(o => `<tr data-row="${K.esc(o.id)}"><td class="nm"><a href="#/obsluzh/${K.esc(o.id)}">${K.esc(o.имя)}</a></td><td>${state(o)}</td><td class="w1">${K.esc(o.повтор || '')}</td><td class="w2">${o.было ? K.day(o.было) : K.ND}</td><td>${when(o)}</td><td class="w3">${K.esc(doer(o) || '—')}</td><td class="r">${btn(o)}</td></tr>`).join('')}</tbody></table></div>`
        : `<div class="grid">${l.map(o => `<article class="card ob" data-row="${K.esc(o.id)}"><a href="#/obsluzh/${K.esc(o.id)}"><b>${K.esc(o.имя)}</b>${state(o)}<small>${K.esc(o.повтор || '')}${doer(o) ? ' · ' + K.esc(doer(o)) : ''}</small><small>Следующее: ${when(o)}</small></a>${btn(o)}</article>`).join('')}</div>`}</div>`;
    },
    detail: o => `<div class="card"><h2 class="d-name">${K.esc(o.имя)}</h2><p class="tags">${state(o)}</p><div class="facts"><div><small>Как часто</small><b>${K.esc(o.повтор || '—')}</b></div><div><small>Отвечает</small><b>${K.esc(doer(o) || '—')}</b></div><div><small>Было</small><b>${o.было ? K.day(o.было) : K.ND}</b></div><div><small>Следующее</small><b>${o.следующее ? K.day(o.следующее) : K.ND}</b></div></div>${btn(o, 'full')}</div>
      ${done(o).length ? `<div class="card"><h3>Отметки с сайта</h3><ul class="dotl">${done(o).map(x => `<li>${K.day(x.дата)}${/^https?:\/\//.test(x.фото || '') ? ` · <a class="lnk" href="${K.esc(x.фото)}" target="_blank" rel="noopener">фото</a>` : x.фото && K.store.source?.photo ? ` · <button type="button" class="lnk" data-act="photo" data-v="${K.esc(x.фото)}">фото</button>` : ''}</li>`).join('')}</ul></div>` : ''}`,
  });
})();
