/* Раздел «Избранное»: сохранённые места из гида и с дороги, частые маршруты */
(() => {
  const { $ } = App, { esc } = Karta;
  const word = n => n ? `· ${n}` : '';
  function places() {
    const g = Mesta.favs(), r = Doroga.favs(); $('favN').textContent = word(g.length + r.length);
    $('favs').innerHTML = g.map(p => { const s = Mesta.state(p); return `<div class="row" data-i="${p.i}"><button class="rb" data-open><span class="ico${p.top ? ' star' : ''}">${p.em}</span><span class="rt"><b>${esc(p.n)}</b><small>${esc(p.c)}${s ? ' · ' + s : ''}</small><span class="tags">${Mesta.rate(p)}${Mesta.halal(p)}${Mesta.far(p)}</span></span></button>${Mesta.heart(p)}</div>`; }).join('')
      + r.map(p => `<div class="row" data-id="${esc(p.id)}"><button class="rb" data-open><span class="ico">${Doroga.EMO[p.cat]}</span><span class="rt"><b>${esc(p.name)}</b><small>${esc(p.addr || 'с дороги')}</small><span class="tags">${Doroga.badge(p)}</span></span></button>${Doroga.heart(p)}</div>`).join('')
      || '<div class="empty"><b>Пока пусто</b>Нажмите ♡ на карточке в «Местах» или на точке в дороге — она появится здесь.</div>';
  }
  function routes() {
    $('favR').innerHTML = Doroga.routes().map((r, i) => `<div class="row"><button class="rb" data-r="${i}"><span class="ico">🚗</span><span class="rt"><b>${esc(Doroga.title(r))}</b></span></button><button class="fav was${r.pin ? ' on' : ''}" data-p="${i}" aria-label="${r.pin ? 'Открепить' : 'Закрепить'} маршрут" aria-pressed="${!!r.pin}">${r.pin ? '★' : '☆'}</button><button class="fav del" data-d="${i}" aria-label="Убрать маршрут">✕</button></div>`).join('')
      || '<div class="empty"><b>Маршрутов ещё нет</b>Постройте маршрут в разделе «В дорогу» — он сохранится сам.</div>';
  }
  $('favs').onclick = e => {
    const row = e.target.closest('.row'); if (!row) return;
    const g = row.dataset.i !== undefined, p = g ? P[row.dataset.i] : row.p || (row.p = Doroga.favs().find(x => x.id === row.dataset.id)); if (!p) return;
    /* убрали сердечко — строка остаётся до ухода из раздела, чтобы можно было вернуть */
    if (e.target.closest('.fav')) { (g ? Mesta : Doroga).flip(p); $('favN').textContent = word(Mesta.favs().length + Doroga.favs().length); } else (g ? Mesta : Doroga).open(p);
  };
  $('favR').onclick = e => {
    const d = (e.target.closest('button') || {}).dataset; if (!d) return;
    if (d.p) { Doroga.pinRoute(+d.p); routes(); App.toast(e.target.textContent === '☆' ? 'Закрепил: будет первым' : 'Открепил'); }
    else if (d.d) { Doroga.dropRoute(+d.d); routes(); App.toast('Маршрут убран'); }
    else if (d.r) App.go('doroga', () => { scrollTo(0, 0); Doroga.run(+d.r); });
  };
  App.enter.izbrannoe = () => { places(); routes(); };
})();
