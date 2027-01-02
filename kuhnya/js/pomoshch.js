/* «Помощь»: кнопка «?» вверху каждого раздела, тихое приглашение при первом заходе и раздел со всеми проходами.
   Тексты — K.POM в podskazki.js, ключи те же; показ — provedi.js. Что пройдено, помнит это устройство, у каждого человека своё. */
(() => {
  const ID = 'pomoshch', KEY = 'kuhnya.pomosh', OFF = 'kuhnya.pomosh.net', vis = K.prov.vis, me = () => K.store.source?.me || '';
  const all = s => K.$$(s).filter(e => e.getBoundingClientRect().width), kids = (...s) => () => s.map(vis).filter(Boolean);
  const titled = t => () => K.$$('#view h2, #view h3').find(e => e.textContent.trim().startsWith(t))?.closest('section, .card');
  const table = () => K.isWide();

  /* места на экране: по порядку шагов. Строка — первое видимое, функция — одно место или несколько рядом */
  const MESTA = {
    glavnaya: { dela: '#view .rs-home .rs', segodnya: '#view .h-today', koltsa: '#view .h-rings', rost: '#view .h-grow', nedelya: '#view .h-week', knopka: '#top [data-act=pom]' },
    rost: { reshit: '#view .rs-dec .rs', idut: '#view .rs-go .rs', delo: '#view .rs-my .rs', otvet: () => vis('#view .rs-my .rs-b'), kassa: '#view .rs-my .rs-kv', zakryto: '#view .rs-f summary', vykl: '#view .rs-off' },
    menu: { otbor: '#view .m-bar', razdely: '#m-tiles', vnutri: () => vis('#m-list [data-row]') ? null : vis('#m-tiles .tile'), bludo: '#m-list [data-row]', pechat: () => vis('#m-sets button')?.parentElement || vis('#m-list .cb') },
    produkty: { poisk: '#view .bar', tsena: () => table() ? all('#p-list tbody tr:first-child td').slice(2, 4) : vis('#p-list .row .r'), stolbcy: '#p-list thead', kartochka: '#p-list [data-row]' },
    podorozhalo: { mesyatsy: '#view .two section.card', gruppy: '#view .hbars', tovary: '#g-list', somnenie: '#g-list + section' },
    zakupki: { mesyatsy: '#view .zh', gruppa: '#view .zg', ranshe: () => all('#view [data-act=zk-move]').find(e => e.dataset.v === '1'), poisk: '#view .search' },
    pribyl: { period: '#view .bar', kategorii: '#view .cats .cat', kuchki: kids('#view .pile h2', '#view .pile .do'), proverit: titled('Сначала проверить') },
    menuvideo: { dejstvuet: '#view .cn-n', stroka: '#view .mv [data-row]', spisok: () => vis('#view .mv [data-row]') ? null : vis('#view .mv details.even summary'), novinka: '#view [data-act=mv-new]', poryadok: '#view [data-act=mv-order]' },
    ceny: { podyom: '#view .pd', seychas: titled('Сейчас в кафе'), prezhnie: titled('Прежние меню'), kassa: titled('Поднять в кассе'), tseny: () => vis('#cn-list')?.closest('section'), kak: titled('Как поднять цены') },
    volny: { tsel: '#view .vn-goal', volny: '#view .vn-l .vn-w', dalshe: '#view .vn-go', otstaem: '#view .vn-lag' },
    volny_blyudo: { tsena: '#view .vn-n', sosedi: '#view .vn-near', dast: '#view .vn-gain', istoriya: '#view .vn-x > a', knopki: '#dock .vn-dk' },
    volny_istoriya: { vyvod: '#view .vn-v', grafik: () => vis('#view .chart')?.closest('.card') },
    volny_itog: { skolko: '#view .vn-sum', zametki: '#view .vn-wn', spisok: '#view .vn-zz', utverdit: '#view [data-act=vn-ok]' },
    idei: { vkladki: '#view .bar .seg', otbor: '#view .id-f', vid: '#view .id-v .seg', novoe: '#view [data-act=id-novoe]', kartochka: '#view .idc, #view [id=id-list] a.row[data-row]', novinki: '#view .idc [data-act=id-new]' },
    sosedi: { vkladki: '#view .bar .seg', nachat: '#view .rk-go', otbor: '#view .rk-f', stroka: '#view .rk-l .rk', vyvod: '#view .rk-l .rk .rk-v' },
    iftar: { sezon: '#view .ifn', vkladki: '#view .if-bar .seg', kafe: '#view .ifc, #view .ift tbody tr' },
    nabor: { gosti: '#view .ns-top', blyuda: '#view .ns-d', tsena: '#ns-price', zakupka: '#view .ns-buy', konec: '#view .ns-end .ns-do' },
    nabor_polka: { novyi: '#view [data-act=ns-new]', nabor: '#view .ns-card' },
    karta: { kuhnya: '#view .kk-m .seg', poisk: '#view .kk-m .search', nedavnie: () => { const h = K.$$('#kk-f h2').find(e => e.textContent.trim() === 'Недавние'); return h && [h, h.nextElementSibling]; }, gruppy: '#kk-f .tiles' },
    karta_blyudo: { protiven: '#view .kk-w.ask', porcii: '#view .kk-n:not(.off)', ves: '#view .kr .kr-n', galochka: '#view .kr:not(.go)', zagotovka: '#view .kr.go', nazad: '#view .kk-back' },
    progress: { nedelya: '#view .steps', gruppa: '#view [data-act=pg-group]', proshlye: '#view .weeks' },
    lyudi: {
      popravit: '#view .ly-fix', znaki: '#view .lg summary', chelovek: () => vis('.lt tbody th') || vis('#view .ly .ly-t'),
      den: () => { const w = vis('.lt-w'); if (!w) return null; const l = K.$('thead .n', w).getBoundingClientRect().right, r = K.$('thead .s', w).getBoundingClientRect().left; return all('.lt tbody tr:first-child .has, .lt tbody tr:nth-child(2) .has').filter(e => { const b = e.getBoundingClientRect(); return b.left >= l && b.right <= r + 1; }).at(-1); },
      poloska: '#view .ly .strip', ostalos: '.lt thead .s4',
    },
    roli: { mesyats: '#view .ly-bar .mst', dolya: '#view .rl-all', rol: '#view .rl .rl-r', derzhat: '#view .rl-keep' },
    komanda: { chelovek: '#view .man', zhdyot: '#view .man em' },
    obsluzh: { schyot: '#view .sum', rabota: '#view tbody tr, #view .ob', sdelano: '#view [data-act=obs-done]' },
  };
  /* на каком экране человек сейчас: у карты на кухню и у набора по два экрана, у подъёма цен четыре — у каждого своя помощь */
  const key = () => { const s = K.cur.sec?.id; return s === 'karta' && vis('#view .kk') ? 'karta_blyudo' : s === 'nabor' && !vis('#view .ns') ? 'nabor_polka' : s === 'volny' ? vis('#view .vn-d') ? 'volny_blyudo' : vis('#view .vn-y') ? 'volny_istoriya' : vis('#view .vn-i') ? 'volny_itog' : s : s; };
  const plan = k => Object.entries(K.POM[k]?.шаги || {}).map(([i, t]) => { const q = MESTA[k][i]; return { t: t.просто && !K.store.has('blyudo') ? { ...t, ...(typeof t.просто === 'string' ? { что: t.просто } : t.просто) } : t, el: typeof q === 'string' ? () => vis(q) : q }; }).filter(s => [s.el()].flat().filter(Boolean).length);

  /* ---------- что уже показано ---------- */
  let mem = null; const read = () => { if (mem) return mem; try { mem = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { mem = {}; } return mem; };
  const put = (k, v) => { if (K.store.source?.view) return; read()[`${me()}:${k}`] = v; try { localStorage.setItem(KEY, JSON.stringify(mem)); } catch (e) { /* до закрытия страницы помним и так */ } };
  const got = k => read()[`${me()}:${k}`], asks = () => { try { return localStorage.getItem(OFF) !== '1'; } catch (e) { return false; } };
  const done = (k, whole) => { if (whole) put(k, 'da'); else if (got(k) !== 'da') put(k, 'net'); if (K.cur.sec?.id === ID) K.route(true); };

  const word = () => matchMedia('(min-width: 640px)').matches ? '«Помощь»' : '«?»'; // на узком экране у кнопки только знак

  /* ---------- приглашение: не затемняет, не мешает нажимать; дважды не ответили — больше не показывается ---------- */
  let at = null; // раздел, в котором уже спросили за этот заход
  const box = () => { let e = K.$('#pz'); if (!e) { e = document.createElement('section'); e.id = 'pz'; e.className = 'pz'; e.hidden = true; e.setAttribute('aria-label', 'Помощь по разделу'); document.body.append(e); } return e; };
  const hide = () => { const e = K.$('#pz'); if (e) e.hidden = true; document.body.classList.remove('pz-on'); };
  const moved = () => { const k = key(); if (at && at !== k) { at = null; hide(); } else if (K.cur.id || !K.$('#dock').hidden) hide(); };
  const invite = () => {
    const k = key(), v = got(k); if (K.store.source?.view || !K.POM[k] || at === k || !asks() || v === 'da' || v === 'net' || (k === 'zamech' && K.prov.seen()) || !K.$('#dock').hidden) return;
    const l = K.prov.plan(k); if (l.length < 2) return;
    at = k; put(k, v === 1 ? 'net' : 1);
    box().innerHTML = `<p class="pz-h"><i aria-hidden="true">?</i><b>${k === 'karta_blyudo' ? 'Впервые открыли карту?' : 'Впервые в этом разделе?'}</b></p><p>Покажу за ${K.count(l.length, ['шаг', 'шага', 'шагов'])}, что здесь где</p><div><button type="button" class="btn" data-act="pom">Показать</button><button type="button" class="btn ghost" data-act="pom-no">Не надо</button></div>`;
    box().hidden = false; document.body.classList.add('pz-on');
  };
  K.acts['pom-no'] = () => { put(key(), 'net'); hide(); K.toast(`Хорошо. Понадобится — ${word()} вверху`); };
  K.acts.pom = () => { const k = key(); hide(); at = k; if (!K.POM[k] || !K.prov.plan(k).length) return K.go(ID); K.prov.start(k); };
  K.pomBtn = (cls = 'btn ghost') => `<button type="button" class="${cls} pm-b" data-act="pom" aria-label="Помощь: провести по этому экрану">${K.ic('help')}<span class="wide">Помощь</span></button>`;
  K.pom = { key, plan, done, hide, moved, invite, word, any: () => Object.entries(read()).some(([k, v]) => k.startsWith(me() + ':') && v === 'da') };

  /* ---------- раздел ---------- */
  const item = s => { const ok = got(s.id) === 'da'; return `<button type="button" class="pm-i" data-act="pom-go" data-v="${s.id}"><span class="pm-p">${K.ic(s.icon)}</span><span class="pm-t"><b>${s.title}</b><small>${K.POM[s.id].о}</small></span>${ok ? `<span class="pm-ok">${K.ic('check')}пройдено</span>` : ''}${K.ic('next')}</button>`; };
  const sw = (act, on, t, s) => `<button type="button" class="pm-w" role="switch" data-act="${act}" aria-checked="${on}"><span><b>${t}</b><small>${s}</small></span><i aria-hidden="true">${on ? K.ic('check') : ''}</i></button>`;
  const list = () => K.sections.filter(s => K.POM[s.id] && K.open(s));
  K.acts['pom-go'] = el => { const s = K.sections.find(x => x.id === el.dataset.v); at = s.id; s.reset?.(); if (s.id !== 'zamech') K.go(s.id); K.prov.start(s.id); };
  K.acts['pom-off'] = () => { const on = asks(); try { on ? localStorage.setItem(OFF, '1') : localStorage.removeItem(OFF); } catch (e) { /* не запомнили */ } K.route(true); K.$('[data-act=pom-off]')?.focus({ preventScroll: true }); };
  K.acts['pom-q'] = () => { K.acts.podsk(); K.route(true); K.$('[data-act=pom-q]')?.focus({ preventScroll: true }); };
  K.section({
    id: ID, title: 'Помощь', icon: 'help', foot: true, when: () => list().length > 0,
    render() {
      const l = list(), g = [...new Set(l.map(s => s.group || ''))].map(t => [t, l.filter(s => (s.group || '') === t)]), n = g.length > 1 && l.length > 5; if (n && !g[0][0]) g.splice(0, 2, ['', [...g[0][1], ...g[1][1]]]); // «Главная» — вместе с кухней, а не одна в строке
      const part = x => `<div class="card pm-g">${x.map(item).join('')}</div>`;
      return `<div class="stack pm"><p class="mut">Нажмите на раздел — проведу по нему по шагам. То же самое — кнопка ${word()} вверху каждого раздела.</p>${n ? g.map(([t, x]) => `<section>${t ? `<h2 class="sub-h">${t}</h2>` : ''}${part(x)}</section>`).join('') : part(l)}
        <section class="card pm-s">${K.store.has('lyudi', 'zamech') ? sw('pom-q', document.documentElement.dataset.podsk !== '0', 'Знаки «?» рядом со словами', 'Нажали — что это и что делать') : ''}${sw('pom-off', asks(), 'Приглашать в новых разделах', 'Маленькая карточка внизу, один-два раза')}</section></div>`;
    },
  });
})();
