/* Запуск. Источник данных отдаёт K.connect() — после входа по PIN (vhod.js). msg — что сказать на экране входа. */
K.start = async msg => {
  K.themeColor();
  const src = window.KUHNYA_ISTOCHNIK || await K.connect?.(msg);
  if (!src) {
    K.$('#shell').classList.add('blank');
    K.$('#view').innerHTML = K.empty('Хранилище ещё не подключено', 'Как только оно появится, здесь будет вход и все данные.');
    return;
  }
  K.store.source = src; K.logStart?.(); K.verStart(); K.kab.early();
  const old = K.store.restore(), have = (old && K.store.recs.length) || K.extra.has('karta'), came = K.zastavka({ after: src.voshli, empty: !have }); src.voshli = false; const peel = K.kab.peel();
  if (peel) { K.$('#view').innerHTML = '<div class="empty"><b>Загружаю…</b></div>'; await peel; }
  if (have) { K.$('#shell').classList.remove('blank'); K.route(true); } else K.$('#view').innerHTML = '<div class="empty"><b>Загружаю…</b></div>';
  const end = await K.store.refresh();
  if (end || !K.store.recs.length) came();
  if (end === 'vyshli') return;
  if (end === 'pin') { K.logout('Этот код больше не действует. Введите новый.'); return; }
  await K.needKarta(); // кто видит карты, но не блюда, — начинает с них
  if (!K.store.recs.length && !K.extra.has('karta') && !K.kab.on()) {
    K.$('#shell').classList.add('blank');
    K.$('#view').innerHTML = K.store.offline
      ? K.empty('Нет связи', 'Проверьте интернет и нажмите «Попробовать ещё раз».') + '<p class="center"><button type="button" class="btn" data-act="restart">Попробовать ещё раз</button></p>'
      : K.empty('Данных пока нет', 'Вход выполнен. Экраны появятся, когда в хранилище придут первые записи.') + '<p class="center"><button type="button" class="btn" data-act="restart">Обновить</button></p>';
    return;
  }
  K.$('#shell').classList.remove('blank');
  K.route(true); const way = K.kab.opening(); way ? way.finally(came) : came(); K.zastavkaAhead(); K.kab.look();
};
K.acts.restart = () => K.start();
if ('serviceWorker' in navigator) addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => { /* без него сайт работает, только не открывается без связи */ }));
K.start();
