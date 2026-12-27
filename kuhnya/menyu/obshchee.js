/* Общее для печатного меню и видеоменю. Данные кладёт программа до этого скрипта: window.МЕНЮ. Своих названий и цен здесь нет. */
window.ГОТОВО = false;
const Ф = (() => {
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  /* «1 шт», «300 г» не рвём на две строки. Сам текст тот же — обёртка только держит вместе */
  const имя = s => esc(s).replace(/\d+(?:[.,/]\d+)*\s?(?:шт|гр|г|мл|л|кг|см)(?![а-яё])\.?/gi, m => `<span style="white-space:nowrap">${m}</span>`);
  const есть = v => v !== null && v !== undefined && v !== '';
  /* без пробела в тысячах: так цену находит проверка, и в меню четыре цифры пишут слитно */
  const цена = v => есть(v) ? `${String(v).replace('.', ',')}\u00a0₽` : '';
  const МЕС = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
  const день = s => { const m = /^(\d{4})-(\d\d)-(\d\d)/.exec(s || ''); return m ? `${+m[3]} ${МЕС[m[2] - 1]} ${m[1]}` : String(s || ''); };
  const грузить = src => new Promise(ok => { const i = new Image(), t = setTimeout(() => ok(false), 8000); i.onload = () => { clearTimeout(t); ok(i.naturalWidth > 0); }; i.onerror = () => { clearTimeout(t); ok(false); }; i.src = src; });
  /* картинка не открылась — блюдо просто пойдёт строкой. В черновике картинок в данных нет: берём готовые рисунки по названию */
  const разделы = async М => {
    const л = (М.разделы || []).map(р => ({ имя: р.имя || '', строки: (р.строки || []).map(x => ({ ...x, фото: x.фото || (М.черновик ? RISUNKI.find(x.имя) : null) })) })).filter(р => р.строки.length);
    const адрес = f => /^(https?:|data:|\/)/.test(f) ? f : '../' + f, все = [...new Set(л.flatMap(р => р.строки.map(x => x.фото)).filter(Boolean))], ок = new Map(await Promise.all(все.map(async f => [f, await грузить(адрес(f))])));
    л.forEach(р => р.строки.forEach(x => { x.фото = x.фото && ок.get(x.фото) ? адрес(x.фото) : null; })); return л;
  };
  /* для печати: картинка размером с карточку и на белом — PDF в разы легче, его шлют с телефона. Чужая картинка не перерисуется — останется как есть */
  const легче = async (л, w = 560) => {
    const г = new Map(await Promise.all([...new Set(л.flatMap(р => р.строки.map(x => x.фото)).filter(Boolean))].map(async s => { try { const i = new Image(); i.src = s; await i.decode(); const k = Math.min(1, w / i.naturalWidth), c = document.createElement('canvas'); c.width = Math.round(i.naturalWidth * k); c.height = Math.round(i.naturalHeight * k); const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.imageSmoothingQuality = 'high'; x.drawImage(i, 0, 0, c.width, c.height); return [s, c.toDataURL('image/jpeg', .88)]; } catch (e) { return [s, s]; } })));
    л.forEach(р => р.строки.forEach(x => { if (x.фото) x.фото = г.get(x.фото); }));
  };
  const шрифты = async () => { try { await Promise.all(['400', '600', '700', '800'].flatMap(w => ['Меню', 'Menu 0', '₽'].map(t => document.fonts.load(`${w} 20px Golos`, t)))); await document.fonts.ready; } catch (e) { /* системный шрифт */ } };
  /* ровно: 9 строк по 7 — это 5 и 4, а не 7 и 2 */
  const поровну = (l, max) => { const k = Math.ceil(l.length / max), r = []; for (let i = 0, at = 0; i < k; i++) { const n = Math.ceil((l.length - at) / (k - i)); r.push(l.slice(at, at + n)); at += n; } return r; };
  const пусто = t => { document.body.innerHTML = `<p style="font:600 28px/1.4 Golos,sans-serif;text-align:center;padding:20vh 8vw">${t}</p>`; };
  return { esc, имя, легче, есть, цена, день, разделы, шрифты, поровну, пусто };
})();
