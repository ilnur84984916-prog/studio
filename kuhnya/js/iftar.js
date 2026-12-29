/* Ифтар: что и почём у соседей (iftar, кафе × год). Новые цены приходят новыми записями — здесь ничего менять не нужно.
   «За человека», «за сет» и «за блюдо» — разные цены: стоят отдельно и вместе не считаются. */
(() => {
  const ID = 'iftar', ZA = [['человека', 'За человека'], ['сет', 'За сет'], ['блюдо', 'За блюдо'], ['', 'Без отдельного предложения']], KAFE = ['кафе', 'кафе', 'кафе'];
  const st = () => K.st.iftar ||= { za: 'all', sort: 'цена', dir: 1 };
  const http = u => /^https?:\/\//.test(u || ''), za = r => ZA.some(z => z[0] && z[0] === r.за) ? r.за : '';
  const range = r => !K.has(r.цена_от) ? '' : !K.has(r.цена_до) ? `от ${K.rub(r.цена_от)}` : r.цена_от === r.цена_до ? K.rub(r.цена_от) : `${K.num(r.цена_от)}–${K.rub(r.цена_до)}`;
  const cost = r => range(r) || (za(r) ? 'цену не писали' : 'отдельной цены нет'), mid = r => !K.has(r.цена_от) ? null : K.has(r.цена_до) ? (r.цена_от + r.цена_до) / 2 : r.цена_от;
  const med = l => { const s = [...l].sort((a, b) => a - b), n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; };

  /* ближайший Рамадан — по мусульманскому календарю браузера; пока идёт месяц, сезон не меняется */
  let ram; const ramadan = () => {
    const now = K.iso(K.now()); if (ram?.now === now) return ram; ram = { now, d: null, y: K.now().getFullYear() + (K.now().getMonth() > 3 ? 1 : 0) };
    try { const f = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', { month: 'numeric', day: 'numeric' }); if (!/islamic/.test(f.resolvedOptions().calendar)) return ram;
      for (let i = -29, d = K.now(); i < 356; i++) { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate() + i, 12), p = Object.fromEntries(f.formatToParts(x).map(o => [o.type, o.value])); if (p.month === '9' && p.day === '1') { ram.d = K.iso(x); ram.y = x.getFullYear(); break; } }
    } catch (e) { /* календаря в браузере нет — покажем только год */ } return ram;
  };
  const past = r => r.год < ramadan().y;

  /* одно кафе — одна строка, годы внутри: свежий первым. Сеть узнаём так же, как в «Идеях» */
  const plain = s => String(s ?? '').toLowerCase().replace(/ё/g, 'е').split(/[^a-zа-я0-9]+/).filter(Boolean).join('-');
  const groups = () => { const g = {}; K.store.all('iftar').forEach(r => (g[K.nets()[r.сосед]?.id || plain(r.кафе) || r.id] ||= []).push(r)); return Object.entries(g).map(([id, l]) => { l.sort((a, b) => b.год - a.год || (mid(a) ?? 1e9) - (mid(b) ?? 1e9)); return { id, l, r: l[0], t: l[0].кафе || 'Кафе' }; }); };
  /* было → стало: разницу в процентах считаем, только если цена за одно и то же */
  const was = x => { const [r, ...o] = x.l; return o.map(p => { const same = za(p) === za(r) && K.has(mid(p)) && K.has(mid(r)) && p.год < r.год, d = same ? mid(r) / mid(p) - 1 : null; return `<span class="ifw">было ${p.год}: ${cost(p)}${range(p) && za(p) !== za(r) ? ` за ${za(p)}` : ''}${d !== null ? ` → стало ${r.год}: ${range(r)} ${Math.abs(d) < .005 ? '(так же)' : `(${K.signPct(d, 0)})`}` : ''}</span>`; }).join(''); };

  const PL = [[/(^|\.)(vk\.(com|ru)|vkontakte\.ru)$/, 'ВКонтакте'], [/(^|\.)instagram\.com$/, 'Инстаграм'], [/(^|\.)(t\.me|telegram\.me)$/, 'Телеграм'], [/(^|\.)2gis\.(ru|com)$/, '2ГИС'], [/(^|\.)yandex\.(ru|com)$/, 'Яндекс'], [/(^|\.)wa\.me$/, 'Ватсап']];
  const place = u => { try { const x = new URL(u), h = x.hostname.replace(/^www\./, ''), p = PL.find(([re]) => re.test(h)); return { t: p ? p[1] : 'Сайт', x: p ? decodeURIComponent(x.pathname).split('/').filter(Boolean)[0] || h : h }; } catch (e) { return { t: 'Сайт', x: '' }; } };
  /* две ссылки на одну площадку различаем именем страницы */
  const links = (l, cls = '') => { const u = [...new Set(l.flatMap(r => r.ссылки || []).filter(http))].map(h => ({ h, ...place(h) })); return u.map(o => `<a class="btn ghost ifl ${cls}" href="${K.esc(o.h)}" target="_blank" rel="noopener" aria-label="Открыть страницу: ${K.esc(o.t)} ${K.esc(o.x)}">${o.t}${u.filter(y => y.t === o.t).length > 1 && o.x ? ` <small>${K.esc(o.x)}</small>` : ''}</a>`).join(''); };
  const source = r => http(r.источник) ? `<a class="lnk" href="${K.esc(r.источник)}" target="_blank" rel="noopener">Источник</a>` : '';
  const year = r => past(r) ? `<span class="tag">цена ${r.год} года</span>` : `<span class="tag ok">${r.год} год</span>`;

  const rows = l => { const s = st(), v = K.sorter(l, x => s.sort === 'кафе' ? x.t : mid(x.r), s.dir); return s.sort === 'цена' ? v.sort((a, b) => past(a.r) - past(b.r)) : v; }; // сначала цены этого сезона
  const card = x => { const r = x.r; return `<article class="card ifc ${past(r) ? 'old' : ''}" data-row="${K.esc(x.id)}"><a href="#/${ID}/${encodeURIComponent(x.id)}"><b>${K.esc(x.t)}</b></a><p class="ifp"><b>${cost(r)}</b>${range(r) && za(r) ? `<span>за ${za(r)}</span>` : ''}${year(r)}</p>${was(x) ? `<p class="mut sm">${was(x)}</p>` : ''}${r.формат ? `<p class="iff">${K.esc(K.cap(r.формат))}</p>` : ''}
      ${r.входит ? `<p class="sm"><span class="mut">Входит:</span> ${K.txt(r.входит)}</p>` : ''}${r.условия ? `<p class="sm"><span class="mut">Условия:</span> ${K.txt(r.условия)}</p>` : ''}<div class="ifb">${links(x.l)}${source(r)}</div></article>`; };
  const table = l => { const s = st(); return `<div class="tw"><table class="tbl ift"><thead><tr>${K.th('if-sort', s, 'кафе', 'Кафе')}${K.th('if-sort', s, 'цена', 'Цена')}<th>Что входит</th><th>Условия</th><th>Открыть страницу</th></tr></thead><tbody>${l.map(x => { const r = x.r; return `<tr data-row="${K.esc(x.id)}" class="${past(r) ? 'old' : ''}"><td class="nm"><a href="#/${ID}/${encodeURIComponent(x.id)}">${K.esc(x.t)}</a><small>${K.esc(r.формат || '')}</small></td><td class="ifm"><b>${cost(r)}</b>${year(r)}${was(x) ? `<small>${was(x)}</small>` : ''}</td><td>${r.входит ? K.txt(r.входит) : '<span class="mut">не писали</span>'}</td><td>${r.условия ? K.txt(r.условия) : '<span class="mut">—</span>'}</td><td><div class="ifb">${links(x.l)}${source(r)}</div></td></tr>`; }).join('')}</tbody></table></div>`; };
  /* середина — отдельно по каждому году и только внутри своей единицы */
  const middle = l => { const y = {}; l.flatMap(x => x.l).filter(r => za(r) === za(l[0].r) && K.has(mid(r))).forEach(r => (y[r.год] ||= []).push(mid(r))); return Object.keys(y).sort().reverse().filter(k => y[k].length > 2).map(k => `${k}: обычно около ${K.rub(Math.round(med(y[k]) / 10) * 10)}, по ${K.count(y[k].length, KAFE)}`).join(' · '); };
  const part = ([k, t], all) => { const l = rows(all.filter(x => za(x.r) === k)); if (!l.length) return ''; const m = k ? middle(l) : ''; return `<section><h2 class="sub-h">${t} <small>${l.length}</small></h2>${m ? `<p class="mut sm ifa">${m}</p>` : ''}${K.isWide() ? table(l) : `<div class="grid">${l.map(card).join('')}</div>`}</section>`; };

  K.acts['if-za'] = el => { st().za = el.dataset.v; if (K.cur.id) K.go(ID); K.route(true); };
  K.acts['if-sort'] = el => { K.toggleSort(st(), el.dataset.v); K.stay(el); };
  K.inputs['if-order'] = el => { const [a, b] = el.value.split(':'), s = st(); s.sort = a; s.dir = +b; el.blur(); K.route(true); };

  const head = all => { const r = ramadan(), now = all.filter(x => !past(x.r)).length; return `<div class="note ifn">${K.ic('crescent')}<span><b>Рамадан-${r.y}${r.d ? ` — ориентировочно с ${K.dayLong(r.d)}` : ''}.</b> ${now ? `Цены этого сезона — у ${K.num(now)} из ${K.num(all.length)}. Бледным — прошлые годы.` : 'Цен этого сезона ещё нет: появятся здесь сами. Ниже — прошлые годы, это не сегодняшние цены.'}</span></div>`; };
  const one = (r, x) => `<div class="card ${past(r) ? 'old' : ''}"><h3>${r.год}${x.l.some(o => o.кафе !== r.кафе) ? ` — ${K.esc(r.кафе)}` : ''}</h3><p class="ifp"><b>${cost(r)}</b>${range(r) && za(r) ? `<span>за ${za(r)}</span>` : ''}${past(r) ? '<span class="tag">не сегодняшняя цена</span>' : ''}</p>${r.формат ? `<p>${K.esc(K.cap(r.формат))}</p>` : ''}
      ${(r.сеты || []).length ? `<div class="rows in">${r.сеты.map(s => `<div class="row"><span><b>${K.esc(s.имя || 'Сет')}</b>${s.входит ? `<small>${K.txt(s.входит)}</small>` : ''}</span>${K.has(s.цена) ? `<b>${K.rub(s.цена)}</b>` : ''}</div>`).join('')}</div>` : ''}
      ${r.входит ? `<p><span class="mut">Входит:</span> ${K.txt(r.входит)}</p>` : ''}${r.условия ? `<p><span class="mut">Условия:</span> ${K.txt(r.условия)}</p>` : ''}${(r.адреса || []).length ? `<p><span class="mut">Где:</span> ${r.адреса.map(K.esc).join('; ')}</p>` : ''}<p class="sm">${source(r)}${r.смотрели ? `<span class="mut"> · смотрели ${K.day(r.смотрели)}</span>` : ''}</p></div>`;

  K.ift = { all: groups, range, mid, past, za, links, source }; // «Собрать набор» ставит нашу цену между ними

  K.section({
    id: ID, title: 'Ифтар', icon: 'crescent', kinds: ['iftar'], group: 'Кухня', head: () => 'Ифтар у соседей', detailTitle: 'Ифтар',
    find: id => groups().find(x => x.id === id) || null, reset() { K.st.iftar = null; },
    render() {
      const s = st(), all = groups(), n = k => all.filter(x => za(x.r) === k).length, on = ZA.filter(z => z[0] && n(z[0])); if (s.za !== 'all' && !on.some(z => z[0] === s.za)) s.za = 'all';
      return `<div class="stack">${head(all)}<div class="bar if-bar">${on.length > 1 ? K.seg('if-za', [['all', 'Все'], ...on.map(([k, t]) => [k, `${t} <small>${n(k)}</small>`])], s.za) : ''}${K.isWide() ? '' : K.select('if-order', [['цена:1', 'сначала дешевле'], ['цена:-1', 'сначала дороже'], ['кафе:1', 'по названию']], `${s.sort}:${s.dir}`, 'Порядок')}</div>${ZA.filter(z => s.za === 'all' || z[0] === s.za).map(z => part(z, all)).join('')}</div>`;
    },
    detail: x => `<div class="card"><h2 class="d-name">${K.esc(x.t)}</h2>${was(x) ? `<p class="mut">${was(x)}</p>` : ''}<div class="ifb">${links(x.l) || '<span class="mut">Ссылок на их страницы пока нет</span>'}</div></div>${x.l.map(r => one(r, x)).join('')}`,
  });
})();
