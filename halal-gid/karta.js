/* Общая карта для разделов «Места» и «В дорогу».
   Сразу показывает обычную карту OpenStreetMap, потом сама меняет её на карту с русскими названиями.
   Не вышло (старый телефон, нет сети, сервер недоступен) — остаётся обычная. */
const Karta = (() => {
  const here = new URL('.', document.currentScript.src).href;
  const load = (tag, a) => new Promise((ok, no) => { const e = Object.assign(document.createElement(tag), a); e.onload = ok; e.onerror = no; document.head.appendChild(e); });
  const RU = ['coalesce', ['get', 'name:ru'], ['get', 'name:en'], ['get', 'name_int'], ['get', 'name:latin'], ['get', 'name']];
  function webgl() { try { return !!document.createElement('canvas').getContext('webgl2'); } catch (e) { return false; } }
  let libs = null; // библиотека большая: на обе карты загружаем один раз
  const gllib = () => libs = libs || (async () => { load('link', { rel: 'stylesheet', href: here + 'lib/maplibre-gl.css' }); await load('script', { src: here + 'lib/maplibre-gl.js' }); await load('script', { src: here + 'lib/leaflet-maplibre-gl.js' }); })();
  /* тёмная карта — в цвет приложения: синяя вода, зелёная суша, светлые подписи */
  const tint = l => { const s = l['source-layer'], p = l.paint = l.paint || {};
    if (l.type === 'background') p['background-color'] = '#0F343F';
    else if (l.type === 'fill' && !p['fill-pattern']) { p['fill-color'] = s === 'water' ? '#0C4F74' : s === 'building' ? '#184753' : s === 'transportation' ? '#2B6373' : '#14463F'; delete p['fill-outline-color']; }
    else if (l.type === 'line') p['line-color'] = s === 'waterway' ? '#0C4F74' : s === 'boundary' ? '#56808C' : '#33707F';
    else if (l.type === 'symbol') { p['text-color'] = '#CFDEE1'; p['text-halo-color'] = '#0B2A33'; p['text-halo-width'] = 1.2; if (l.layout) l.layout['text-transform'] = 'none'; } };
  async function russian(map, raster, dark) {
    if (!webgl() || !navigator.onLine || (navigator.connection && navigator.connection.saveData)) return;
    try {
      const r = await fetch('https://tiles.openfreemap.org/styles/' + (dark ? 'dark' : 'liberty'), { signal: AbortSignal.timeout(9000) });
      if (!r.ok) return;
      const style = await r.json();
      style.layers.forEach(l => { const t = l.layout && l.layout['text-field']; if (t && /name/.test(JSON.stringify(t))) l.layout['text-field'] = RU; if (dark) tint(l); });
      await gllib();
      const gl = L.maplibreGL({ style, interactive: false, attributionControl: false }).addTo(map);
      const m = gl.getMaplibreMap(); let ready = false;
      const back = () => { if (!ready) { ready = true; map.removeLayer(gl); } };
      m.once('load', () => { if (ready) return; ready = true; map.removeLayer(raster); map.attributionControl.addAttribution('OpenFreeMap © OpenMapTiles © OpenStreetMap'); map.getContainer().dataset.karta = 'ru'; });
      setTimeout(back, 20000);
    } catch (e) { libs = null; /* остаётся обычная карта */ }
  }
  function make(id, center, zoom, snap = 1) {
    const dark = document.documentElement.dataset.look === '2';
    const map = L.map(id, { zoomControl: false, tap: false, maxZoom: 19, zoomSnap: snap }).setView(center, zoom);
    map.attributionControl.setPrefix(false);
    L.control.zoom({ position: 'bottomright', zoomInTitle: 'Ближе', zoomOutTitle: 'Дальше' }).addTo(map);
    const raster = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, crossOrigin: true, className: dark ? 'darkt' : '', attribution: '© OpenStreetMap' }).addTo(map);
    setTimeout(() => russian(map, raster, dark), 50);
    return map;
  }
  /* Навигатор: на Android — сразу приложение, нет его — Яндекс Карты в браузере */
  function nav(lat, lon) {
    const web = `https://yandex.ru/maps/?rtext=~${lat},${lon}&rtt=auto`, q = `build_route_on_map?lat_to=${lat}&lon_to=${lon}`;
    if (/Android/i.test(navigator.userAgent)) return `intent://${q}#Intent;scheme=yandexnavi;package=ru.yandex.yandexnavi;S.browser_fallback_url=${encodeURIComponent(web)};end`;
    return web;
  }
  const org = (name, lat, lon) => `https://yandex.ru/maps/?ll=${lon},${lat}&z=17&text=${encodeURIComponent(name)}`;
  const km = (a, b, c, d) => { const r = Math.PI / 180, h = Math.sin((c - a) * r / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin((d - b) * r / 2) ** 2; return 12742 * Math.asin(Math.sqrt(h)); };
  const dist = d => d < 1 ? Math.max(10, Math.round(d * 100) * 10) + ' м' : (d < 10 ? d.toFixed(1).replace('.', ',') : Math.round(d)) + ' км';
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const store = { get: (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } } };
  const geo = () => new Promise(ok => { if (!navigator.geolocation) return ok(null); navigator.geolocation.getCurrentPosition(p => ok([p.coords.latitude, p.coords.longitude]), () => ok(null), { timeout: 12000, maximumAge: 60000, enableHighAccuracy: true }); });
  async function share(title, text, url, toast) {
    if (navigator.share) { try { await navigator.share({ title, text, url }); } catch (e) { } return; }
    try { await navigator.clipboard.writeText(text + '\n' + url); toast('Скопировано — вставьте в сообщение'); } catch (e) { prompt('Скопируйте:', text + ' ' + url); }
  }
  /* «Установить»: Chrome сам говорит, когда страницу можно поставить как приложение */
  function install(btns) { const btn = { set hidden(v) { btns.forEach(b => { b.hidden = v; }); }, set onclick(f) { btns.forEach(b => { b.onclick = f; }); } };
    let ev; if (matchMedia('(display-mode: standalone)').matches) return;
    addEventListener('beforeinstallprompt', e => { e.preventDefault(); ev = e; btn.hidden = false; });
    addEventListener('appinstalled', () => { btn.hidden = true; });
    btn.onclick = async () => { if (!ev) return; ev.prompt(); await ev.userChoice; ev = null; btn.hidden = true; };
  }
  return { make, nav, org, km, dist, esc, store, geo, share, install };
})();
