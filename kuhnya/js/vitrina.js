/* Просмотр файлов прямо на сайте: лист меню — картинкой с увеличением, ролик для телевизора — видео.
   Сами файлы лежат в хранилище (в открытом коде их нет): первый раз приходят по связи, дальше берутся с устройства. */
(() => {
  const NAME = 'kfiles', mem = new Map(), box = () => window.caches ? caches.open(NAME).catch(() => null) : Promise.resolve(null), key = id => 'https://kfiles.local/' + encodeURIComponent(id); let line = Promise.resolve();
  const load = async id => {
    const c = await box(), kept = await c?.match(key(id)).catch(() => null); if (kept) return URL.createObjectURL(await kept.blob());
    if (!K.store.source?.file) throw Object.assign(new Error('net'), { code: 'net' });
    const b = await K.store.source.file(id); c?.put(key(id), new Response(b, { headers: { 'Content-Type': b.type } })).catch(() => {}); return URL.createObjectURL(b);
  };
  /* по одному: на слабой связи файлы не мешают друг другу */
  const media = id => { if (!mem.has(id)) { const p = line.then(() => load(id)); line = p.catch(() => {}); mem.set(id, p); p.catch(() => mem.delete(id)); } return mem.get(id); };
  /* PDF для печати. Диск открыт только хозяину: ему — ссылка. Остальным файл приходит из хранилища, сохраняется на устройстве и тут же открывается */
  K.fileBtn = (f, t, cls = 'btn quiet', ic = '') => K.podyom.own() && /^https:\/\//.test(f.ссылка || '') ? `<a class="${cls}" href="${K.esc(f.ссылка)}" target="_blank" rel="noopener">${ic}${K.esc(t)}</a>` : !K.podyom.own() && f.файл?.ид ? `<button type="button" class="${cls}" data-act="vt-file" data-v="${K.esc(f.файл.ид)}" data-name="${K.esc(f.имя)}">${ic}${K.esc(t)}</button>` : '';
  K.acts['vt-file'] = async el => {
    const { v: id, name } = el.dataset, was = el.innerHTML; el.disabled = true; el.textContent = 'Загружаю…';
    if (!mem.has(id)) { const p = load(id); mem.set(id, p); p.catch(() => mem.delete(id)); } // человек ждёт — мимо очереди картинок
    try { const a = document.createElement('a'); a.href = await mem.get(id); a.download = name; document.body.append(a); a.click(); a.removeAttribute('download'); a.remove(); a.target = '_blank'; a.rel = 'noopener'; a.className = el.className; a.innerHTML = was; if (el.isConnected) el.replaceWith(a); K.toast('Лист сохранён в «Загрузках»'); }
    catch (e) { el.disabled = false; el.innerHTML = was; K.toast('Не открылось: ' + K.why(e)); }
  };
  K.mediaForget = () => { mem.forEach(p => p.then(u => URL.revokeObjectURL(u), () => {})); mem.clear(); window.caches?.delete(NAME).catch(() => {}); };
  /* с устройства убираем то, чего в записях больше нет */
  K.mediaKeep = async ids => { const c = await box(), on = new Set(ids.map(key)); for (const r of await c?.keys() || []) if (!on.has(r.url)) c.delete(r); };

  /* f: { показ: { ид, тип, ш, в }, ссылка }, t — подпись, s — пояснение, open — слова на ссылке */
  K.tile = (f, t, s, open, cls = '') => { const p = f.показ; return `<figure class="vt ${cls}">${p ? `<div class="vt-b" data-media="${K.esc(p.ид)}" data-tip="${K.esc(p.тип)}" data-name="${K.esc(t)}" style="aspect-ratio:${+p.ш || 16}/${+p.в || 9}"><span class="mut sm">Загружаю…</span></div>` : ''}
      <figcaption><span><b>${K.esc(t)}</b>${s ? `<small>${K.esc(s)}</small>` : ''}</span>${K.fileBtn(f, open)}</figcaption></figure>`; };
  const put = async e => {
    if (e.dataset.on) return; e.dataset.on = 1;
    try {
      const u = await media(e.dataset.media); if (!e.isConnected) return;
      e.innerHTML = e.dataset.tip.startsWith('video') ? `<video src="${u}" muted loop playsinline controls preload="auto" aria-label="${K.esc(e.dataset.name)}"></video>` : `<button type="button" data-act="vt-zoom" aria-label="Увеличить: ${K.esc(e.dataset.name)}"><img src="${u}" alt="${K.esc(e.dataset.name)}"></button>`;
      const v = e.querySelector('video'); if (v) { v.muted = true; if (!K.calm()) v.play().catch(() => {}); }
    } catch (x) { delete e.dataset.on; if (e.isConnected) e.innerHTML = `<button type="button" class="btn ghost" data-act="vt-again">Не открылось: ${K.why(x)}. Повторить</button>`; }
  };
  /* грузим то, до чего долистали; ролик за краем экрана стоит */
  let eye = null;
  K.tiles = root => {
    eye?.disconnect(); eye = new IntersectionObserver(l => l.forEach(({ target: e, isIntersecting: on }) => { const v = e.querySelector('video'); if (on) { if (!e.dataset.on) put(e); else if (v?.paused && !v.dataset.hand && !K.calm()) v.play().catch(() => {}); } else if (v && !v.paused) v.pause(); }), { rootMargin: '200px' });
    K.$$('[data-media]', root).forEach(e => eye.observe(e));
  };
  K.acts['vt-again'] = el => { const e = el.closest('[data-media]'); e.innerHTML = '<span class="mut sm">Загружаю…</span>'; put(e); };

  /* лист во весь экран: нажать — ближе к этому месту, ещё раз — целиком; двигать пальцем или мышью */
  let k = 1;
  const zoom = (to, fx = .5, fy = .5) => { const b = K.$('.vz-b'), i = K.$('.vz-b img'); if (!b) return; k = Math.min(6, Math.max(1, to)); i.style.width = k * 100 + '%'; b.scrollLeft = i.offsetWidth * fx - b.clientWidth / 2; b.scrollTop = i.offsetHeight * fy - b.clientHeight / 2; K.$('.vz [data-v="-1"]').disabled = k <= 1; K.$('.vz [data-v="1"]').disabled = k >= 6; };
  K.acts['vt-zoom'] = el => {
    const i = el.querySelector('img'), d = K.dialog(`<div class="vz"><div class="vz-h"><b>${K.esc(i.alt)}</b><button type="button" class="ib" data-act="vt-step" data-v="-1" aria-label="Мельче">−</button><button type="button" class="ib" data-act="vt-step" data-v="1" aria-label="Крупнее">+</button><button type="button" class="ib" data-act="dlg-close" aria-label="Закрыть">${K.ic('x')}</button></div><div class="vz-b"><img src="${i.src}" alt="${K.esc(i.alt)}" draggable="false"></div></div>`);
    d.classList.add('full'); d.addEventListener('close', () => d.classList.remove('full'), { once: true }); zoom(1);
    const b = K.$('.vz-b'); let s = null, far = false;
    b.onpointerdown = e => { far = false; s = { x: e.clientX, y: e.clientY, l: b.scrollLeft, t: b.scrollTop, m: e.pointerType === 'mouse' }; };
    b.onpointermove = e => { if (!s) return; if (Math.hypot(e.clientX - s.x, e.clientY - s.y) > 8) far = true; if (s.m && far) { b.scrollLeft = s.l - e.clientX + s.x; b.scrollTop = s.t - e.clientY + s.y; } };
    b.onpointerup = b.onpointercancel = b.onpointerleave = () => { s = null; };
    b.onclick = e => { if (far || e.target.tagName !== 'IMG') return; const r = e.target.getBoundingClientRect(); zoom(k > 1 ? 1 : innerWidth < 700 ? 3.5 : 2, (e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height); };
  };
  K.acts['vt-step'] = el => { const b = K.$('.vz-b'), i = K.$('.vz-b img'); zoom(k * (el.dataset.v > 0 ? 1.5 : 1 / 1.5), (b.scrollLeft + b.clientWidth / 2) / i.offsetWidth, (b.scrollTop + b.clientHeight / 2) / i.offsetHeight); };
})();
