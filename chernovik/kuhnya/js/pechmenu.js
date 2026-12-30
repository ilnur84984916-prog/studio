/* «Меню и видео»: меню для гостей (menyu), новинки, заказ PDF и видеоменю (rolik).
   Собирает программа на сервере; сайт только правит список и просит. Цена блюда из кассы — всегда из blyudo, здесь её не вписать. */
(() => {
  const ID = 'menuvideo', HOUR = 36e5, READY = ['zaplanirovano', 'podnyato'];
  const st = () => K.st.mv ||= { kitchen: null, draft: null, order: null };
  const kits = () => { const h = new Set(K.store.all('blyudo').map(b => b.кухня)); return Object.keys(K.KUH).filter(k => h.has(k)); };
  const kit = () => { const s = st(), k = kits(); return s.kitchen = k.includes(s.kitchen) ? s.kitchen : k[0]; };
  const num = x => K.has(x.порядок) ? +x.порядок : 1e9;
  const sorted = l => { const top = {}; l.forEach(x => { top[x.раздел] = Math.min(top[x.раздел] ?? 1e9, num(x)); }); return [...l].sort((a, b) => top[a.раздел] - top[b.раздел] || (a.раздел === b.раздел ? 0 : a.раздел < b.раздел ? -1 : 1) || num(a) - num(b)); };
  const items = (k = kit()) => sorted(K.store.all('menyu').filter(x => x.кухня === k));
  const dishes = k => K.store.all('blyudo').filter(b => b.кухня === k);
  const price = x => x.блюдо ? K.store.get(x.блюдо)?.цена ?? null : x.цена ?? null;
  const drawn = src => /^img\/dish\//.test(src || '');
  const ok = u => /^https?:\/\//.test(u || '');
  const strip = ({ id, kind, ...d }) => d;
  const today = () => K.iso(K.now());
  /* почему блюда сейчас нет в готовом меню */
  const off = x => x.скрыто ? 'скрыто' : x.с && x.с > today() ? `с ${K.day(x.с)}` : x.по && x.по < today() ? `было по ${K.day(x.по)}` : '';

  /* ---------- новые, утверждённые цены ---------- */
  const raised = c => { const v = c.варианты?.[c.выбран]; return v && typeof v === 'object' ? v.цена : v; };
  const raises = k => K.store.all('cena').filter(c => READY.includes(c.статус) && K.store.get(c.блюдо)?.кухня === k);

  /* ---------- заказы ---------- */
  const WHAT = { pdf: ['PDF меню', 'около минуты', [15, 15, 15, 20, 25, 30, 60, 60]], videomenu: ['Видеоменю', '2–4 минуты', [25, 30, 30, 30, 30, 40, 40, 60, 60, 60]] };
  const born = r => { const t = Date.parse(r.взято || r.когда || ''); return t || parseInt(String(r.id).split('_')[1]?.slice(0, -4), 36) || 0; };
  const jobs = (k, what) => K.store.all('rolik').filter(r => r.что === what && r.кухня === k).sort((a, b) => born(b) - born(a));
  const lost = r => r.статус === 'delaem' && Date.now() - born(r) > HOUR, busy = r => r?.статус === 'delaem' && !lost(r);
  /* блюда, чья цена в последнем готовом PDF уже не та */
  const stale = k => {
    const r = lastPdf(k); if (!r) return [];
    const wait = r.цены === 'novye' ? Object.fromEntries(raises(k).map(c => [c.блюдо, raised(c)])) : {};
    return Object.entries(r.снимок).map(([id, was]) => { const x = K.store.get(id); if (!x || x.скрыто) return null; const b = x.kind === 'blyudo' ? x.id : x.блюдо, now = x.kind === 'blyudo' ? x.цена : price(x); return K.has(now) && K.has(was?.ц) && +now !== +was.ц && !(b && +wait[b] === +was.ц) ? { имя: x.имя, было: +was.ц, стало: +now } : null; }).filter(Boolean);
  };
  /* сборка на сервере берёт цену из записи блюда, а там пока средняя: в PDF и видео встала бы не цена кассы. Поэтому черновик и обе кнопки «Собрать» спрятаны (Ильнур, 29.12); разработка поправит записи — вернутся сами */
  const behind = k => dishes(k).some(b => 'цена_была' in b);
  /* последний PDF — пробный черновик, а настоящее меню лежит в «Меню для гостей»: старые цены в нём не повод для тревоги на главной */
  const lastPdf = k => jobs(k, 'pdf').find(x => x.статус === 'gotovo' && x.снимок), trial = k => !!(K.pricesReady(k) && lastPdf(k)?.черновик);
  K.menuOld = () => kits().filter(k => !behind(k) && !trial(k)).map(k => { const n = stale(k).length, now = busy(jobs(k, 'pdf')[0]); return n ? `<div class="note">${K.ic('file')}<span>${kits().length > 1 ? `<b>${K.KUH[k]}.</b> ` : ''}В меню старые цены: ${K.count(n, K.BL)}.</span>${now ? '<span class="mut">собирается…</span>' : `<button type="button" class="btn quiet" data-act="mv-old" data-v="${k}">Обновить меню</button>`}</div>` : ''; }).join('');

  const diff = l => (l || []).map(([n, a, b]) => `<li><span>${K.esc(n)}</span><b>${K.has(a) && K.has(b) ? `${K.num(a)} → ${K.rub(b)}` : K.has(b) ? `новое · ${K.rub(b)}` : 'убрали'}</b></li>`).join('');
  const old = k => {
    const l = stale(k), real = trial(k), r = lastPdf(k); if (!l.length) return '';
    return `<details class="card soft mvs" data-k="stale"><summary>${real ? `В черновике от ${K.day(String(r.когда || '').slice(0, 10))} старые цены` : 'В меню старые цены'}: ${K.count(l.length, K.BL)}</summary>${real ? '<p class="sm">Это пробный PDF, гостям его не показывайте. В настоящем меню цены верные, оно в разделе «Меню для гостей».</p>' : ''}<ul class="mvd">${diff(l.map(x => [x.имя, x.было, x.стало]))}</ul></details>`;
  };
  const names = l => (l || []).map(x => typeof x === 'string' ? x : Array.isArray(x) ? x[0] : x?.имя).filter(Boolean);
  const job = r => {
    const [t, how] = WHAT[r.что] || ['Заказ', ''], note = [r.цены === 'novye' ? 'новые цены' : '', r.черновик ? 'черновик, названия из кассы' : '', r.шаблон === 'zapasnoy' ? 'простой вид' : ''].filter(Boolean).join(' · ');
    if (busy(r)) { const p = Math.max(3, Math.min(99, +r.процент || 0)); return `<div class="mvj"><b>${t}</b><small>Собирается${K.has(r.процент) ? `: ${K.num(p)} %` : ''}. Обычно ${how} — страницу можно закрыть.</small><i class="pb big-pb" role="progressbar" aria-valuenow="${p}" aria-valuemin="0" aria-valuemax="100"><i style="width:${p}%"></i></i></div>`; }
    if (lost(r)) return `<div class="mvj"><b>${t}</b><small>Не ответили больше часа. Нажмите «Собрать» ещё раз.</small></div>`;
    if (r.статус !== 'gotovo') return `<div class="mvj"><b>${t}</b><small>Не вышло${r.почему ? ': ' + K.esc(r.почему) : ''}. Можно нажать ещё раз.</small></div>`;
    const no = names(r.без_цены);
    return `<div class="mvj done"><b>${t}</b><small>${[r.когда ? K.stamp(r.когда) : '', note].filter(Boolean).join(' · ')}</small>${ok(r.ссылка) ? `<a class="btn" href="${K.esc(r.ссылка)}" target="_blank" rel="noopener">Открыть</a>` : ''}
      ${r.изменилось?.length ? `<details data-k="ch-${K.esc(r.id)}"><summary>Что изменилось · ${r.изменилось.length}</summary><ul class="mvd">${diff(r.изменилось)}</ul></details>` : r.изменилось ? '<small>Цены и состав — как в прошлый раз.</small>' : ''}
      ${no.length ? `<details data-k="no-${K.esc(r.id)}"><summary>Не попали: нет цены · ${no.length}</summary><p class="sm mut">${K.esc(no.join(', '))}</p></details>` : ''}</div>`;
  };
  const board = k => { const l = Object.keys(WHAT).map(w => jobs(k, w)[0]).filter(Boolean); return l.length ? `<section class="card mvb">${l.map(job).join('')}</section>` : ''; };

  /* пока собирается — заглядываем редко и недолго; закрыли страницу — узнаем при следующем открытии */
  let looking = null;
  const watch = async () => {
    const now = () => K.store.all('rolik').filter(busy), src = K.store.source; if (looking || !now().length || !src) return;
    const ids = looking = now().map(r => r.id); let last = '';
    const draw = () => { const v = JSON.stringify(ids.map(i => [K.store.get(i)?.статус, K.store.get(i)?.процент])); if (v !== last) { last = v; if ([ID, K.sections[0].id].includes(K.cur.sec?.id)) K.soft(); } };
    await K.store.follow(() => { draw(); return !now().length; }, WHAT[now().some(r => r.что === 'videomenu') ? 'videomenu' : 'pdf'][2], () => {
      const l = ids.map(i => K.store.get(i)).filter(Boolean); looking = null; draw();
      const d = l.find(r => r.статус === 'gotovo'), n = l.find(r => r.статус === 'ne_vyshlo'); if (d) K.toast(`${WHAT[d.что][0]} — готово`); else if (n) K.toast('Не вышло' + (n.почему ? ': ' + n.почему : '')); else if (l.length) K.toast('Ещё собирается — загляните позже и нажмите «Обновить»');
    });
    looking = null;
  };
  const order = async (el, what, prices, screen) => {
    const k = kit(); if (busy(jobs(k, what)[0])) { K.closeDialog(); K.toast('Уже собирается'); return; }
    if (el) el.disabled = true;
    try { await K.store.create('rolik', { что: what, кухня: k, цены: prices, ...(what === 'videomenu' ? { экран: screen } : {}), статус: 'delaem' }); K.closeDialog(); K.route(true); K.toast(`${WHAT[what][0]}: собираю, обычно ${WHAT[what][1]}`); watch(); }
    catch (e) { if (el) el.disabled = false; K.toast('Не отправилось: ' + K.why(e)); }
  };
  const head = t => `<div class="dlg-h"><h2>${t}</h2><button type="button" class="ib" data-act="dlg-close" aria-label="Закрыть">${K.ic('x')}</button></div>`;
  const pick = (name, list) => `<div class="pick">${list.map(([v, t, s], i) => `<label><input type="radio" name="${name}" value="${v}" ${i ? '' : 'checked'}><span><b>${t}</b>${s ? `<small>${s}</small>` : ''}</span></label>`).join('')}</div>`;
  const chosen = n => K.$(`#dlg input[name=${n}]:checked`)?.value;
  const ask = (what, el) => {
    const k = kit(), n = raises(k).length; if (behind(k)) return;
    if (what === 'pdf' && !n) return order(el, what, 'seichas');
    K.dialog(`${head(what === 'pdf' ? 'Собрать PDF' : 'Собрать видеоменю')}${n ? `<h3>Цены</h3>${pick('mvp', [['seichas', 'Как сейчас', 'из кассы'], ['novye', 'Новые, утверждённые', `изменятся у ${K.num(n)} ${K.plural(n, ['блюда', 'блюд', 'блюд'])}`]])}` : ''}
      ${what === 'videomenu' ? `<h3>Экран</h3>${pick('mve', [['1920x1080', 'Телевизор', 'лежит горизонтально'], ['1080x1920', 'Вертикальный экран', 'стоит или повёрнут'], ['3840x2160', 'Телевизор 4K', 'файл больше, собирается дольше']])}` : ''}
      <button type="button" class="btn" data-act="mv-go" data-v="${what}">Собрать</button>`);
  };
  K.acts['mv-pdf'] = el => ask('pdf', el); K.acts['mv-video'] = el => ask('videomenu', el);
  K.acts['mv-go'] = el => order(el, el.dataset.v, chosen('mvp') || 'seichas', chosen('mve') || '1920x1080');
  K.acts['mv-old'] = el => { const s = st(); s.kitchen = el.dataset.v; s.order = null; if (K.cur.sec?.id !== ID) K.go(ID); setTimeout(() => ask('pdf'), 60); };
  K.acts['mv-kitchen'] = el => { const s = st(); s.kitchen = el.dataset.v; s.order = null; if (K.cur.id) K.go(ID); K.route(true); };

  /* ---------- список ---------- */
  const thumb = x => `<span class="pi mvp">${x.фото ? `<img src="${K.esc(x.фото)}" alt="" loading="lazy" decoding="async" onerror="this.remove()">` : ''}</span>`;
  const tags = x => `${x.новинка ? '<span class="tag ok">новинка</span>' : ''}${off(x) ? `<span class="tag warm">${off(x)}</span>` : ''}${drawn(x.фото) ? '<span class="tag">рисунок</span>' : ''}`;
  const cost = x => { const p = price(x); return `<b>${K.has(p) ? K.rub(p) : '<span class="nd">нет цены</span>'}</b><small>${x.блюдо ? K.store.get(x.блюдо) ? 'из кассы' : 'нет в кассе' : 'вписана'}</small>`; };
  const row = x => `<a class="row mvr ${off(x) ? 'dim' : ''}" data-row="${K.esc(x.id)}" href="#/${ID}/${K.esc(x.id)}">${thumb(x)}<span><b>${K.esc(x.имя)}</b><small>${[x.вес, x.описание].filter(Boolean).map(K.esc).join(' · ')}</small>${tags(x) ? `<span class="mvt">${tags(x)}</span>` : ''}</span><span class="r">${cost(x)}</span></a>`;
  const moveRow = (x, i, l) => `<div class="row mvr"><span><b>${K.esc(x.имя)}</b></span>${arrows('row', x.id, i, l.length, x.имя)}</div>`;
  const arrows = (w, v, i, n, t) => `<span class="ud"><button type="button" class="ib" data-act="mv-move" data-w="${w}" data-v="${K.esc(v)}" data-d="-1" ${i ? '' : 'disabled'} aria-label="${K.esc(t)}: выше">${K.ic('up')}</button><button type="button" class="ib" data-act="mv-move" data-w="${w}" data-v="${K.esc(v)}" data-d="1" ${i < n - 1 ? '' : 'disabled'} aria-label="${K.esc(t)}: ниже">${K.ic('down')}</button></span>`;
  const bySect = l => { const g = new Map(); l.forEach(x => g.set(x.раздел || 'Без раздела', [...(g.get(x.раздел || 'Без раздела') || []), x])); return [...g]; };
  /* пока меню не составлено — то, что есть в кассе, в порядке разделов сайта */
  const fromTill = k => { const at = b => K.SECT.findIndex(s => s.id === b.раздел); return [...dishes(k)].sort((a, b) => at(a) - at(b) || (a.группа < b.группа ? -1 : a.группа > b.группа ? 1 : 0) || a.имя.localeCompare(b.имя, 'ru')).map((b, i) => ({ кухня: k, раздел: K.SECT.find(s => s.id === b.раздел)?.t || 'Прочее', порядок: (i + 1) * 10, имя: b.имя, описание: '', вес: '', блюдо: b.id, цена: null, фото: K.dishPic(b), новинка: false, с: null, по: null, скрыто: false })); };
  const lone = (k, l) => { const h = new Set(l.map(x => x.блюдо)); return dishes(k).filter(b => !h.has(b.id)); };

  const list = k => {
    const l = items(k), s = st();
    if (!l.length) {
      const d = fromTill(k); return `<section class="card soft">${K.pricesReady(k) ? '<h3>Здесь — список блюд из кассы</h3><p>Настоящее меню, как на стойке и на экранах, — в разделе <a href="#/ceny">«Меню для гостей»</a>: там и файлы, и подъём цен.</p>' : `<h3>Меню «${K.KUH[k]}» ещё не составлено</h3><p>${behind(k) ? '' : 'PDF и видео уже можно собрать: выйдет черновик, названия — как в кассе. '}Пришлёте своё меню в тему студии — названия, порядок и вес возьмём из него.</p>`}</section>
        ${bySect(d).map(([t, x]) => `<details class="card even" data-k="s-${K.esc(t)}"><summary><b>${K.esc(t)}</b> <small class="mut">${K.count(x.length, K.BL)}</small></summary><div class="rows in cols">${x.map(y => `<div class="row mvr">${thumb(y)}<span><b>${K.esc(y.имя)}</b>${drawn(y.фото) ? '<span class="mvt"><span class="tag">рисунок</span></span>' : ''}</span><span class="r">${cost(y)}</span></div>`).join('')}</div></details>`).join('')}`;
    }
    if (s.order) { const m = new Map(l.map(x => [x.id, x])), o = bySect(s.order.map(i => m.get(i)).filter(Boolean)); return `<section class="card soft"><p>Стрелками поставьте разделы и блюда как нужно, потом сохраните.</p></section>${o.map(([t, x], i) => `<section class="card"><h2 class="mvh"><span>${K.esc(t)}</span>${arrows('sect', t, i, o.length, t)}</h2><div class="rows in">${x.map(moveRow).join('')}</div></section>`).join('')}`; }
    const extra = lone(k, l);
    return `${bySect(l).map(([t, x]) => `<section class="card"><h2>${K.esc(t)} <small>${x.length}</small></h2><div class="rows in cols">${x.map(row).join('')}</div></section>`).join('')}
      ${extra.length ? `<details class="card even" data-k="lone"><summary><b>В кассе есть, в меню нет</b> <small class="mut">${K.count(extra.length, K.BL)}</small></summary><div class="rows in cols">${extra.map(b => `<div class="row mvr"><span><b>${K.esc(b.имя)}</b><small>${K.rub(b.цена)}</small></span><button type="button" class="btn ghost" data-act="mv-take" data-v="${K.esc(b.id)}">Добавить</button></div>`).join('')}</div></details>` : ''}`;
  };

  /* ---------- порядок ---------- */
  K.acts['mv-order'] = () => { st().order = items().map(x => x.id); if (K.cur.id) K.go(ID); K.route(true); };
  K.acts['mv-order-no'] = () => { st().order = null; K.route(true); };
  K.acts['mv-move'] = el => {
    const s = st(), { w, v } = el.dataset, d = +el.dataset.d, m = new Map(items().map(x => [x.id, x])), g = bySect(s.order.map(i => m.get(i)).filter(Boolean));
    const l = w === 'sect' ? g : g.find(([, x]) => x.some(y => y.id === v))[1], i = l.findIndex(x => (w === 'sect' ? x[0] : x.id) === v); if (!l[i + d]) return;
    [l[i], l[i + d]] = [l[i + d], l[i]]; s.order = g.flatMap(([, x]) => x.map(y => y.id));
    const y = el.getBoundingClientRect().top; K.route(true);
    const n = K.$$(`#view [data-act=mv-move][data-w=${w}][data-d="${d}"]`).find(b => b.dataset.v === v); if (n) { K.scroller().scrollTop += n.getBoundingClientRect().top - y; (n.disabled ? n.parentNode.querySelector('button:not([disabled])') : n)?.focus({ preventScroll: true }); }
  };
  K.acts['mv-order-ok'] = async el => {
    const ch = st().order.map((id, i) => [K.store.get(id), (i + 1) * 10]).filter(([x, n]) => x && +x.порядок !== n).map(([x, n]) => ({ id: x.id, data: { ...strip(x), порядок: n } }));
    if (!await save(el, ch)) return; st().order = null; K.route(true); K.toast('Порядок сохранён');
  };

  /* ---------- запись ---------- */
  const save = async (el, recs) => { if (!recs.length) return true; el.disabled = true; try { await K.store.put('menyu', recs); return true; } catch (e) { el.disabled = false; K.toast('Не сохранилось: ' + K.why(e)); return false; } };
  const last = k => Math.max(0, ...items(k).map(x => +x.порядок || 0));
  /* новое блюдо встаёт в конец своего раздела */
  const place = (k, sect) => { const l = items(k), i = l.map(x => x.раздел).lastIndexOf(sect); if (i < 0) return last(k) + 10; const a = +l[i].порядок || 0, b = l[i + 1] ? +l[i + 1].порядок : a + 20; return b > a ? (a + b) / 2 : a + 1; };
  K.acts['mv-take'] = async el => { const k = kit(), x = fromTill(k).find(y => y.блюдо === el.dataset.v); x.порядок = place(k, x.раздел); if (await save(el, [{ data: x }])) { K.route(true); K.toast('Добавлено в меню'); } };
  /* одна новинка в пустом меню — и PDF вышел бы из одного блюда: сначала заводим список */
  K.acts['mv-fill'] = async el => { const k = kit(), l = fromTill(k); el.textContent = 'Завожу…'; if (await save(el, l.map(data => ({ data })))) { K.closeDialog(); K.route(true); K.toast(`Готово: ${K.count(l.length, K.BL)} в меню`); } else el.textContent = 'Попробовать ещё раз'; };
  K.acts['mv-new'] = () => {
    const k = kit(); if (items(k).length) { st().draft = null; K.go(ID, 'novoe'); return; }
    K.dialog(`${head('Сначала — список меню')}<p>Меню «${K.KUH[k]}» пока пустое. Если добавить в него одну новинку, в PDF попадёт только она.</p><p class="mut sm">Заведём все блюда из кассы (${K.num(dishes(k).length)}) — потом их можно править, скрывать и добавлять новинки. Если скоро пришлёте своё меню, лучше подождать его.</p>
      <button type="button" class="btn" data-act="mv-fill">Завести из кассы</button><button type="button" class="btn ghost" data-act="dlg-close">Подожду</button>`);
  };

  /* ---------- карточка: правка и новинка ---------- */
  const EMPTY = { раздел: '', имя: '', описание: '', вес: '', блюдо: null, цена: null, фото: null, новинка: true, с: null, по: null, скрыто: false };
  const NEWS = '+ Новый раздел…';
  /* набранное, но не сохранённое, переживает «Обновить» */
  const form = x => ({ ...x, ...(st().draft?.id === x.id ? st().draft.v : {}) });
  const card = rec => {
    const fresh = rec.id === 'novoe', x = form(rec), k = fresh ? kit() : rec.кухня, b = x.блюдо && K.store.get(x.блюдо), sects = [...new Set([...items(k).map(y => y.раздел), ...(x.раздел && x.раздел !== NEWS ? [x.раздел] : [])])].filter(Boolean);
    const inp = (n, t, v, a = '') => `<label class="fld">${t}<input data-input="mv-f" data-n="${n}" value="${K.esc(v ?? '')}" ${a}></label>`, chk = (n, t) => `<label class="chk"><input type="checkbox" data-input="mv-f" data-n="${n}" ${x[n] ? 'checked' : ''}><span>${t}</span></label>`;
    const used = new Set(items(k).filter(y => y.id !== rec.id).map(y => y.блюдо)), till = dishes(k).filter(y => !used.has(y.id)).sort((p, q) => p.имя.localeCompare(q.имя, 'ru'));
    return `<div class="card mvf"><h2 class="d-name">${fresh ? 'Новинка' : K.esc(rec.имя)}</h2><p class="mut">${K.KUH[k]}</p>
      ${inp('имя', 'Название в меню', x.имя, 'type="text" maxlength="80" autocomplete="off"')}
      <label class="fld">Раздел<select data-input="mv-f" data-n="раздел">${x.раздел ? '' : '<option value="" selected disabled>выберите</option>'}${[...sects, NEWS].map(s => `<option ${s === x.раздел ? 'selected' : ''}>${K.esc(s)}</option>`).join('')}</select></label>
      ${x.раздел === NEWS ? inp('новый', 'Как назвать раздел', x.новый, 'type="text" maxlength="40" autocomplete="off"') : ''}
      ${b ? `<div class="fld">Цена<p class="mvc"><b>${K.rub(b.цена)}</b> <small class="mut">из кассы, здесь не меняется</small></p></div>` : inp('цена', 'Цена, ₽', x.цена, 'type="number" inputmode="numeric" min="1" step="1"')}
      <label class="fld">Блюдо в кассе<select data-input="mv-f" data-n="блюдо"><option value="">ещё не заведено в кассу</option>${till.map(y => `<option value="${K.esc(y.id)}" ${y.id === x.блюдо ? 'selected' : ''}>${K.esc(y.имя)}${K.has(y.цена) ? ` · ${K.num(y.цена)} ₽` : ''}</option>`).join('')}</select></label>
      ${inp('вес', 'Вес или объём', x.вес, 'type="text" maxlength="30" placeholder="300/20 г" autocomplete="off"')}
      <label class="fld">Описание<textarea data-input="mv-f" data-n="описание" rows="2" maxlength="200">${K.esc(x.описание || '')}</textarea></label>
      <div class="fld">Фото<div class="mvph">${x.фото ? `<img src="${K.esc(x.фото)}" alt=""><small class="mut">${drawn(x.фото) ? 'рисунок' : 'фото'}</small>` : '<small class="mut">без картинки</small>'}<button type="button" class="btn ghost" data-act="mv-pics">${x.фото ? 'Заменить' : 'Выбрать'}</button></div>${fresh ? '' : `<div id="mv-draw">${draws(rec)}</div>`}</div>
      ${chk('новинка', 'Отметить «новинка»')}
      <div class="two-d">${inp('с', 'Показывать с', x.с, 'type="date"')}${inp('по', 'по', x.по, 'type="date"')}</div>
      ${chk('скрыто', 'Скрыть: в меню не попадёт')}
      <button type="button" class="btn full" data-act="mv-save" data-v="${K.esc(rec.id)}">${fresh ? 'Добавить в меню' : 'Сохранить'}</button></div>`;
  };
  K.inputs['mv-f'] = el => {
    const n = el.dataset.n, s = st(), id = K.cur.id || 'novoe'; if (s.draft?.id !== id) s.draft = { id, v: {} };
    s.draft.v[n] = el.type === 'checkbox' ? el.checked : n === 'цена' ? (el.value === '' ? null : +el.value) : ['с', 'по', 'блюдо'].includes(n) ? el.value || null : el.value;
    if (['раздел', 'блюдо'].includes(n)) K.redrawDetail();
  };
  K.acts['mv-save'] = async el => {
    const id = el.dataset.v, fresh = id === 'novoe', rec = fresh ? { ...EMPTY, id } : K.store.get(id), { новый, ...x } = form(rec), k = fresh ? kit() : rec.кухня, d = { ...strip(x), кухня: k };
    d.имя = String(d.имя || '').trim(); d.раздел = (d.раздел === NEWS ? String(новый || '') : d.раздел || '').trim(); d.вес = (d.вес || '').trim(); d.описание = (d.описание || '').trim(); if (d.блюдо) d.цена = null;
    const no = !d.имя ? 'Впишите название' : !d.раздел ? 'Выберите раздел' : !d.блюдо && !(d.цена > 0) ? 'Впишите цену: в кассе этого блюда нет' : d.с && d.по && d.с > d.по ? 'Дата «по» раньше даты «с»' : ''; if (no) { K.toast(no); return; }
    if (fresh || d.раздел !== rec.раздел) d.порядок = place(k, d.раздел);
    if (!await save(el, [{ ...(fresh ? {} : { id }), data: d }])) return;
    st().draft = null; if (K.$('#dlg').open) K.closeDialog(); document.activeElement?.blur(); K.go(ID); K.route(true); K.toast(fresh ? 'Новинка в меню' : 'Сохранено');
  };

  /* картинки: готовые рисунки. Просьба нарисовать и своё фото — когда хранилище разрешит сайту писать студии */
  const pics = () => [...new Set([...K.DISHES.map(d => `img/dish/${d[1]}.webp`), ...K.store.all('menyu').map(x => x.фото).filter(Boolean)])];
  K.acts['mv-pics'] = () => K.dialog(`${head('Картинка блюда')}<div class="mvg"><button type="button" data-act="mv-pic" data-v="">без картинки</button>${pics().map(p => `<button type="button" data-act="mv-pic" data-v="${K.esc(p)}" aria-label="Выбрать картинку"><img src="${K.esc(p)}" alt="" loading="lazy"></button>`).join('')}</div>`);
  K.acts['mv-pic'] = el => { const s = st(), id = K.cur.id || 'novoe'; if (s.draft?.id !== id) s.draft = { id, v: {} }; s.draft.v.фото = el.dataset.v || null; K.closeDialog(); K.redrawDetail(); };
  let may = null;
  const asked = x => K.store.all('soobshchenie').some(m => m.меню === x.id && m.что === 'foto' && m.статус !== 'gotovo');
  const draws = x => asked(x) ? '<p class="mut sm">Просьба о картинке отправлена.</p>' : may ? `<button type="button" class="btn ghost" data-act="mv-draw" data-v="${K.esc(x.id)}">${K.ic('image')} Нарисовать фото</button>` : '<p class="mut sm">Нужен новый рисунок или есть своё фото — напишите в тему студии, поставим.</p>';
  K.acts['mv-draw'] = async el => { const x = K.store.get(el.dataset.v); el.disabled = true; try { await K.store.create('soobshchenie', { что: 'foto', меню: x.id, кухня: x.кухня, текст: `Нарисовать фото: ${x.имя}`, статус: 'zhdyot' }); K.redrawDetail(); K.toast('Просьба ушла в студию'); } catch (e) { el.disabled = false; K.toast('Не отправилось: ' + K.why(e)); } };
  const rights = async () => { if (may !== null || !K.store.source?.may) return; may = false; may = await K.store.source.may('soobshchenie').catch(() => null); const d = K.$('#mv-draw'), x = K.cur.id && K.store.get(K.cur.id); if (may && d && x) d.innerHTML = draws(x); };

  K.dirty = () => { const s = K.st.mv; return !!s && (!!s.order || !!(s.draft && Object.keys(s.draft.v).length)); };
  K.section({
    id: ID, title: 'Меню и видео', icon: 'film', kinds: ['blyudo'], group: 'Кухня', detailTitle: 'Блюдо в меню',
    detail: card, find: id => { if (id === 'novoe') return items().length ? { ...EMPTY, id } : null; const r = K.store.get(id); return r?.kind === 'menyu' ? r : null; }, afterDetail: rights,
    reset() { const s = st(); s.order = null; s.draft = null; },
    render() {
      const k = kit(), s = st(), n = items(k).length, ks = kits(), hold = behind(k), b = (act, w, ic, t) => { const on = busy(jobs(k, w)[0]); return `<button type="button" class="btn" data-act="${act}" ${on ? 'disabled' : ''}>${K.ic(ic)} ${on ? 'Собирается…' : t}</button>`; };
      if (s.order) return `<div class="stack mv">${list(k)}</div>`;
      return `<div class="stack mv">${K.pricesReady(k)}<div class="bar">${ks.length > 1 ? K.seg('mv-kitchen', ks.map(q => [q, K.KUH[q]]), k) : ''}${hold ? '' : `<div class="mvgo">${b('mv-pdf', 'pdf', 'file', 'Собрать PDF')}${b('mv-video', 'videomenu', 'film', 'Собрать видеоменю')}</div>`}</div>
        ${hold ? K.pricesReady(k) ? '' : '<p class="mut sm">PDF и видеоменю пока спрятаны: программа ставит в них средние цены, а не цены кассы.</p>' : trial(k) ? board(k) + old(k) : old(k) + board(k)}
        <div class="mvgo thin"><button type="button" class="btn ghost" data-act="mv-new">+ Новинка</button>${n ? '<button type="button" class="btn ghost" data-act="mv-order">Порядок</button>' : ''}</div>${list(k)}</div>`;
    },
    dock: () => st().order ? '<button type="button" class="btn" data-act="mv-order-ok">Сохранить порядок</button><button type="button" class="btn quiet" data-act="mv-order-no">Отмена</button>' : '',
    after: () => { watch(); },
  });
  K.menuWatch = watch;
})();
