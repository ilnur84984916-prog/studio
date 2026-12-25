/* Замечания, команда, обслуживание */
(() => {
  /* ---------- Замечания ---------- */
  const age = z => K.has(z.с) ? Math.max(0, K.daysAgo(z.с)) : null;
  const ageTag = z => { const d = age(z); if (d === null) return ''; return `<span class="tag ${d > 7 ? 'hot' : d > 2 ? 'warm' : ''}">${d === 0 ? 'сегодня' : K.count(d, ['день', 'дня', 'дней'])}</span>`; };
  /* у кого ход: код человека из данных в коде сайта не держим */
  const ball = z => z.статус === 'ispravleno' ? 'исправлено' : z.мяч === 'proverka' || z.статус === 'proverka' ? 'на проверке' : z.мяч && z.мяч === K.store.source?.me ? 'ход за вами' : z.кому ? `ждёт: ${String(z.кому).toLowerCase()}` : 'ждёт ответа';
  const mine = z => z.статус !== 'ispravleno' && !!z.мяч && z.мяч === K.store.source?.me;
  const opts = z => (z.выбор || []).map(v => typeof v === 'string' ? v : v.текст || v.имя || '').filter(Boolean);
  const reply = z => K.store.all('otvet').filter(a => a.замечание === z.id).sort((a, b) => a.id < b.id ? -1 : 1).at(-1);
  const sending = z => mine(z) && reply(z)?.статус === 'ждёт';
  /* заголовок — это начало текста: второй раз его не показываем */
  const title = z => { const t = String(z.что || ''), h = String(z.заголовок || ''); return /…$/.test(h) && t.startsWith(h.slice(0, -1).trim()) && t.length < 180 ? t : h; };
  const rest = z => { const t = String(z.что || ''), h = title(z); return h && t.startsWith(h) ? t.slice(h.length).trim() : t; };
  const zf = () => K.st.zam ||= { who: 'all' };
  K.acts['z-who'] = el => { zf().who = el.dataset.v; K.route(true); };
  const nPay = z => (z.выплаты || []).length;
  const PAY = ['выплата', 'выплаты', 'выплат'];
  const SEC = [
    ['Новое сегодня', z => z.статус === 'novoe'], ['Висит', z => !['novoe', 'proverka', 'ispravleno'].includes(z.статус)],
    ['На проверке', z => z.статус === 'proverka'], ['Исправлено', z => z.статус === 'ispravleno'],
  ];
  const closed = z => typeof z.закрыто === 'string' ? `закрыто ${K.day(z.закрыто)}` : z.закрыто?.когда ? `закрыто ${K.day(z.закрыто.когда)}` : 'закрыто';
  const zcard = z => `<a class="card z" data-row="${K.esc(z.id)}" href="#/zamech/${K.esc(z.id)}"><b>${K.txt(title(z))}</b>${rest(z) ? `<p class="clip">${K.txt(rest(z))}</p>` : ''}<span class="meta">${z.статус === 'ispravleno' ? `<span class="tag ok">${closed(z)}</span>` : `${ageTag(z)}<span class="tag ${mine(z) ? 'ok' : ''}">${sending(z) ? 'ответ выполняется' : ball(z)}</span>${zf().who === 'all' && z.кому ? `<span class="tag">${K.esc(z.кому)}</span>` : ''}`}${nPay(z) > 1 ? `<span class="tag">${K.count(nPay(z), PAY)} · закроются ${(z.выбор || []).length ? 'одним ответом' : 'вместе'}</span>` : ''}</span></a>`;
  const copy = (v, t) => `<button type="button" class="cp" data-act="copy" data-v="${K.esc(v)}" aria-label="Скопировать ${t}">${K.ic('copy')}<span>${K.esc(v)}</span></button>`;

  /* как закроется: строка из данных; если её нет — только то, что знаем точно */
  const how = z => z.закроется || (mine(z) ? '' : (z.выбор || []).length ? 'После ответа замечание закроется само' + (nPay(z) > 1 ? ' — сразу по всем выплатам.' : '.') : /^бухгалтер/i.test(z.кому || '') ? 'Исправьте в ПланФакте — замечание исчезнет само. Нажмёте «✅ Исправила» — проверю за 10–15 минут.' : '');

  /* ответ на замечание: кнопки — только у того, за кем ход */
  const answer = z => {
    const o = opts(z), a = reply(z); if (!o.length || z.статус === 'ispravleno') return '';
    if (!mine(z)) return `<div class="card"><h3>Варианты ответа</h3><ul class="opts">${o.map(v => `<li>${K.esc(v)}</li>`).join('')}</ul><p class="mut sm">Выбирает тот, за кем ход.</p></div>`;
    if (sending(z)) return `<div class="card soft"><h3>Ответ «${K.esc(a.ответ)}» записан</h3><p class="wait">${K.ic('refresh')}<span>Выполняется — обычно несколько секунд.</span></p></div>`;
    return `<div class="card soft"><h3>Ваше решение</h3>${a?.статус === 'ошибка' ? `<p class="sm">Ответ «${K.esc(a.ответ)}» не выполнился${a.почему ? ': ' + K.esc(a.почему) : ''}. Можно ответить ещё раз.</p>` : ''}<div class="ans">${o.map((v, i) => `<button type="button" class="btn ${i ? 'ghost' : ''}" data-act="z-answer" data-v="${K.esc(z.id)}" data-i="${i}">${K.esc(v)}${/^(отправить|вернуть)/i.test(v) ? '…' : ''}</button>`).join('')}</div></div>`;
  };
  /* «Отправить» — сообщение живому человеку, поэтому сначала подтверждение */
  K.acts['z-answer'] = el => {
    const z = K.store.get(el.dataset.v), v = opts(z)[+el.dataset.i], go = /^отправить/i.test(v), back = /^вернуть/i.test(v);
    if (!go && !back) return say(el, z, v);
    K.dialog(`<div class="dlg-h"><h2>${go ? 'Отправить сообщение?' : 'Вернуть?'}</h2><button type="button" class="ib" data-act="dlg-close" aria-label="Закрыть">${K.ic('x')}</button></div>
      <p>${z.кому ? `<b>${K.esc(z.кому)}.</b> ` : ''}${K.txt(title(z))}</p><p class="mut sm">${go ? 'Сообщение придёт человеку сразу.' : 'Ответ запишется сразу, отменить его здесь нельзя.'}</p>
      <button type="button" class="btn" data-act="z-yes" data-v="${K.esc(z.id)}" data-i="${el.dataset.i}">${go ? 'Да, отправить' : 'Да, вернуть'}</button><button type="button" class="btn ghost" data-act="dlg-close">${go ? 'Не отправлять' : 'Отмена'}</button>`);
  };
  K.acts['z-yes'] = el => { const z = K.store.get(el.dataset.v); say(el, z, opts(z)[+el.dataset.i]); };
  const say = async (el, z, v) => {
    if (sending(z)) return; el.disabled = true;
    try {
      const { id } = await K.store.create('otvet', { замечание: z.id, ответ: v, статус: 'ждёт' });
      K.closeDialog(); K.soft(); K.toast(`Ответ «${v}» записан`);
      K.store.follow(() => (K.store.get(id)?.статус || 'ждёт') !== 'ждёт', [6, 10, 25], () => { const a = K.store.get(id); K.soft(); K.toast(a?.статус === 'готово' ? `Готово: «${v}»` : a?.статус === 'ошибка' ? `Не вышло${a.почему ? ': ' + a.почему : ''}` : 'Ответ ещё выполняется — нажмите «Обновить» чуть позже'); });
    } catch (e) { el.disabled = false; K.toast('Не записалось: ' + K.why(e)); }
  };

  K.section({
    id: 'zamech', title: 'Замечания', icon: 'note', kinds: ['zamech'], group: 'Люди и порядок', detailTitle: 'Замечание',
    badge: () => K.store.all('zamech').filter(z => mine(z) && !sending(z)).length || K.store.all('zamech').filter(z => z.статус === 'novoe').length,
    render() {
      const every = K.store.all('zamech'), who = [...new Set(every.map(z => z.кому).filter(Boolean))], live = z => z.статус !== 'ispravleno';
      if (!who.includes(zf().who)) zf().who = 'all';
      const all = every.filter(z => zf().who === 'all' || z.кому === zf().who), open = all.filter(live), n = w => every.filter(z => live(z) && (w === 'all' || z.кому === w)).length;
      return `<div class="stack">${who.length > 1 ? `<div class="bar">${K.seg('z-who', [['all', `Все <small>${n('all')}</small>`], ...who.map(w => [w, `${K.esc(w)} <small>${n(w)}</small>`])], zf().who)}</div>` : ''}${open.length ? '' : K.empty('Всё поправлено', 'Открытых замечаний нет.')}${SEC.map(([t, f]) => { const l = all.filter(f).sort((a, b) => (age(b) ?? 0) - (age(a) ?? 0)); return l.length ? `<section><h2 class="sh">${t} <small>${l.length}</small></h2><div class="grid">${l.map(zcard).join('')}</div></section>` : ''; }).join('')}</div>`;
    },
    detail(z) {
      const now = z.сейчас || {}, need = z.надо || {}, keys = [...new Set([...Object.keys(now), ...Object.keys(need)])], fixed = z.статус === 'ispravleno';
      const side = (o, other, cls) => `<dl class="${cls}">${keys.map(k => { const v = k in o ? o[k] : now[k], ch = k in need && need[k] !== now[k]; return `<div class="${ch ? 'ch' : ''}"><dt>${K.esc(k)}</dt><dd>${K.has(v) ? K.esc(v) : '—'}</dd></div>`; }).join('')}</dl>`;
      return `<div class="card"><h2 class="d-name z-name">${K.txt(title(z))}</h2>${rest(z) ? `<p>${K.txt(rest(z))}</p>` : ''}<p class="tags">${fixed ? `<span class="tag ok">${closed(z)}</span>` : `${ageTag(z)}<span class="tag ${mine(z) ? 'ok' : ''}">${ball(z)}</span>`}${z.кому ? `<span class="tag">${K.esc(z.кому)}</span>` : ''}</p>
          ${z.где ? `<p class="mut sm">Где: ${K.txt(z.где)}</p>` : ''}${z.ответ ? `<p class="sm">Ответ: <b>${K.esc(z.ответ)}</b></p>` : ''}${z.проверка ? `<p class="sm">Проверка: ${K.esc(z.проверка)}</p>` : ''}</div>
        ${answer(z)}
        ${keys.length ? `<div class="card cmp"><div><h3>Сейчас</h3>${side(now, need, 'now')}</div><div><h3>Должно быть</h3>${side(need, now, 'need')}</div></div>` : ''}
        ${(z.шаги || []).length ? `<div class="card"><h3>Что нажать</h3><ol class="stepsl">${z.шаги.map(s => `<li>${K.txt(s)}</li>`).join('')}</ol></div>` : ''}
        ${nPay(z) ? `<div class="card"><h3>${nPay(z) > 1 ? K.count(nPay(z), PAY) : 'Операция'}</h3><p class="mut sm">Нажмите — скопируется.</p><ul class="pays">${z.выплаты.map(v => `<li>${v.дата ? copy(K.parse(v.дата).toLocaleDateString('ru-RU'), 'дату') : ''}${K.has(v.сумма) ? copy(String(v.сумма), 'сумму') : ''}${v.операция ? copy(String(v.операция), 'номер операции') : ''}${v.комментарий ? `<small class="mut">${K.esc(v.комментарий)}</small>` : ''}</li>`).join('')}</ul></div>` : ''}
        ${!fixed && how(z) ? `<div class="card how"><h3>Как закроется</h3><p>${K.txt(how(z))}</p></div>` : ''}`;
    },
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
      return `<div class="stack">${sum}${K.isWide() ? `<div class="tw"><table class="tbl"><thead><tr><th>Работа</th><th>Состояние</th><th class="w1">Как часто</th><th class="w2">Было</th><th>Следующее</th><th class="w3">Отвечает</th><th></th></tr></thead><tbody>${l.map(o => `<tr data-row="${K.esc(o.id)}"><td class="nm"><a href="#/obsluzh/${K.esc(o.id)}">${K.esc(o.имя)}</a></td><td>${state(o)}</td><td class="w1">${K.esc(o.повтор || '')}</td><td class="w2">${o.было ? K.day(o.было) : K.ND}</td><td>${when(o)}</td><td class="w3">${K.esc(man(o.кто) || '—')}</td><td class="r">${btn(o)}</td></tr>`).join('')}</tbody></table></div>`
        : `<div class="grid">${l.map(o => `<article class="card ob" data-row="${K.esc(o.id)}"><a href="#/obsluzh/${K.esc(o.id)}"><b>${K.esc(o.имя)}</b>${state(o)}<small>${K.esc(o.повтор || '')}${man(o.кто) ? ' · ' + K.esc(man(o.кто)) : ''}</small><small>Следующее: ${when(o)}</small></a>${btn(o)}</article>`).join('')}</div>`}</div>`;
    },
    detail: o => `<div class="card"><h2 class="d-name">${K.esc(o.имя)}</h2><p class="tags">${state(o)}</p><div class="facts"><div><small>Как часто</small><b>${K.esc(o.повтор || '—')}</b></div><div><small>Отвечает</small><b>${K.esc(man(o.кто) || '—')}</b></div><div><small>Было</small><b>${o.было ? K.day(o.было) : K.ND}</b></div><div><small>Следующее</small><b>${o.следующее ? K.day(o.следующее) : K.ND}</b></div></div>${btn(o, 'full')}</div>
      ${done(o).length ? `<div class="card"><h3>Отметки с сайта</h3><ul class="dotl">${done(o).map(x => `<li>${K.day(x.дата)}${/^https?:\/\//.test(x.фото || '') ? ` · <a class="lnk" href="${K.esc(x.фото)}" target="_blank" rel="noopener">фото</a>` : x.фото && K.store.source?.photo ? ` · <button type="button" class="lnk" data-act="photo" data-v="${K.esc(x.фото)}">фото</button>` : ''}</li>`).join('')}</ul></div>` : ''}`,
  });
})();
