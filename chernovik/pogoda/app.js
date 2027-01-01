'use strict';
/* Экраны и нажатия. */
var VERSION = '5.1';
window.addEventListener('error', function(e){
  var el = $('errOverlay');
  el.style.display = 'block';
  el.textContent = 'Ошибка на странице: '+(e.message||'неизвестно')+' (нажмите, чтобы скрыть)';
  el.onclick = function(){ el.style.display = 'none'; };
});

/* ---- состояние ---- */
var cities = stGet('wx_cities_v2', null), homeId = stGet('wx_home', null);
if(!cities){
  cities = [{id:'55.79,49.12', name:'Казань', lat:55.7887, lon:49.1221}];
  homeId = cities[0].id;
  stSet('wx_cities_v2', cities); stSet('wx_home', homeId);
}
var geo = stGet('wx_geo', null) || {lat:null, lon:null, name:'', sub:''};
var geoState = 'idle';          /* idle | loading | ok | denied | off | slow */
var editing = false, cur = null, curDay = null, showPast = false;

function saveCities(){ stSet('wx_cities_v2', cities); }
function keepIds(){ return ['geo'].concat(cities.map(function(c){ return c.id; })); }
function geoCity(){ return geo.lat===null ? null : {id:'geo', name:geo.name||'Моё место', lat:geo.lat, lon:geo.lon}; }
function findCity(id){
  if(id==='geo') return geoCity();
  for(var i=0;i<cities.length;i++) if(cities[i].id===id) return cities[i];
  return null;
}
function allCities(){ var g = geoCity(); return (g?[g]:[]).concat(cities); }
function wide(){ return window.innerWidth>=900; }

/* ---- переходы: кнопка «назад» телефона работает как в обычном приложении ---- */
var view = 'list';
function depth(){ return (history.state && history.state.d) || 0; }
function go(st){ st.d = depth()+1; history.pushState(st, ''); render(st); }
function swap(st){ st.d = depth(); history.replaceState(st, ''); render(st); }
function back(){ if(depth()>0) history.back(); else swap({v:'city'}); }
var pend = null;
window.addEventListener('popstate', function(e){
  if(sheetOn){ sheetOn = false; $('sheet').classList.add('hidden'); var f = sheetFn; sheetFn = null; if(f) f(); if(!pend) return; }
  if(pend){ var s = pend; pend = null; s.d = depth(); history.replaceState(s, ''); return render(s); }
  render(e.state || {v:'city'});
});
/* нижняя панель: «Погода» — начало, остальные разделы — на шаг дальше, «назад» возвращает к погоде */
function jump(d, st){ var k = depth()-d; if(k>0){ pend = st; history.go(-k); } else if(k===0) swap(st); else go(st); }
function tab(v){ if(v==='city') jump(0, {v:'city'}); else jump(1, {v:v}); }
function showCity(id){ stSet('wx_last', id); swap({v:'city', id:depth()?id:null}); }
function showView(name){
  view = name;
  [['vList','list'],['vCity','city'],['vDay','day'],['vRoute','route'],['vCompare','compare'],['vModels','models'],['vSet','set']].forEach(function(p){ $(p[0]).classList.toggle('hidden', p[1]!==name); });
  if(name!=='city') stopFx();
  var t = {day:'city', models:'city', compare:'list'}[name] || name;
  document.querySelectorAll('#tabs button').forEach(function(b){ var on = b.getAttribute('data-tab')===t; b.classList.toggle('on', on); if(on) b.setAttribute('aria-current','page'); else b.removeAttribute('aria-current'); });
}
function render(st){
  var c = st.id ? findCity(st.id) : null;
  if(st.v==='city' && !c) c = findCity(stGet('wx_last', null)) || findCity(homeId) || allCities()[0];
  if(st.v!=='list' && editing) setEditing(false);
  if(st.v==='city' && c) return openCity(c);
  if(st.v==='day' && c && hitOf(c)){ cur = c; return openDay(st.date, st.h); }
  if(st.v==='models' && c) return openModels(c);
  if(st.v==='set'){ showView('set'); if(wide()) drawList(); return drawSettings(); }
  if(st.v==='route'){ showView('route'); if(wide()) renderList(); return drawRoute(); }
  if(st.v==='compare'){ showView('compare'); if(wide()) renderList(); return renderCompare(); }
  if(wide()){
    var last = findCity(stGet('wx_last', null)) || allCities()[0];
    if(last) return openCity(last);
  }
  showView('list'); renderList();
}
['backDay','backCmp','backMod'].forEach(function(id){ $(id).addEventListener('click', back); });
$('tabs').addEventListener('click', function(e){
  var b = e.target.closest('[data-tab]'); if(!b) return; var v = b.getAttribute('data-tab');
  if(view===v){ var s = document.querySelector('.view:not(.hidden):not(#vList) .scroll') || $('listBody'); return s.scrollTo({top:0, behavior:'smooth'}); }
  tab(v);
});
$('cmpBtn').addEventListener('click', function(){ if(view!=='compare') go({v:'compare'}); });

/* ---- подсказка внизу и окно с пояснением ---- */
var toastT = null;
function toast(text, btn, fn){
  var el = $('toast'); clearTimeout(toastT);
  el.innerHTML = '<span>'+esc(text)+'</span>'+(btn?'<button>'+btn+'</button>':'<span style="width:8px;height:44px;"></span>');
  el.classList.remove('hidden');
  if(btn) el.querySelector('button').onclick = function(){ el.classList.add('hidden'); fn(); };
  toastT = setTimeout(function(){ el.classList.add('hidden'); }, 6000);
}
var sheetOn = false, sheetFn = null;
function closeSheet(fn){ sheetFn = fn||null; history.back(); }
function sheet(html, btn, fn){
  var el = $('sheet');
  el.innerHTML = '<div class="sheet-in">'+html+'<button class="btn" id="shOk">'+btn+'</button></div>';
  el.classList.remove('hidden');
  if(!sheetOn){ sheetOn = true; var s = {}, k, o = history.state||{v:'city'}; for(k in o) s[k] = o[k]; s.d = depth()+1; history.pushState(s, ''); }
  el.onclick = function(e){ if(e.target===el) closeSheet(); };
  $('shOk').onclick = function(){ closeSheet(fn); };
}

/* ======== СПИСОК ======== */
function skyBg(c, day){
  var g = wGroup(c);
  if(g===5) return day ? 'linear-gradient(180deg,#3a3b4d,#5b5f76)' : 'linear-gradient(180deg,#0f1020,#282a3e)';
  if(g===4) return day ? 'linear-gradient(180deg,#46698f,#7698b8)' : 'linear-gradient(180deg,#22303f,#40546a)';
  if(g===3) return day ? 'linear-gradient(180deg,#3f546f,#647f9a)' : 'linear-gradient(180deg,#141b29,#2c3849)';
  if(g===2) return day ? 'linear-gradient(180deg,#3f6893,#6b93ba)' : 'linear-gradient(180deg,#131a2c,#2c3a55)';
  return day ? 'linear-gradient(180deg,#1f6fd0,#3f8fdf 60%,#64a9e8)' : 'linear-gradient(180deg,#050b1d,#17244a 70%,#22335e)';
}
function geoTag(){
  if(geoState==='loading') return geo.lat===null ? 'Определяю место…' : 'Моё место · уточняю…';
  if(geoState==='denied') return 'Нет разрешения — нажмите, покажу, как включить';
  if(geoState==='off') return geo.lat===null ? 'Телефон не дал место. Включите «Местоположение» и нажмите' : 'Последнее место — нажмите и потяните вниз, чтобы обновить';
  if(geoState==='slow') return geo.lat===null ? 'Не успел найти место — нажмите ещё раз' : 'Последнее известное место';
  return geo.lat===null ? 'Нажмите, чтобы определить' : 'Моё место'+(geo.sub?' · '+geo.sub:'');
}
function cardHtml(c, i){
  var isGeo = !c || c.id==='geo', h = c && hitOf(c), w = h && curOf(h), d = h && h.data, t = h ? todayIdx(d) : 0;
  var tag = isGeo ? esc(geoTag()) : '';
  if(!isGeo){
    if(c.id===homeId) tag = '🏡 Дом · сад';
    if(d && d.utc_offset_seconds !== -new Date().getTimezoneOffset()*60) tag += (tag?' · ':'')+'там сейчас '+nowIso(d).slice(11);
  }
  var sel = wide() && cur && c && c.id===cur.id && (view==='city'||view==='day');
  return '<div class="city-card'+(sel?' sel':'')+(c?'':' mini')+'" data-id="'+(isGeo?'geo':esc(c.id))+'" role="button"'+(w?' style="background:'+esc(bgOf(w.weather_code, w.is_day===1, w.temperature_2m, 'card'))+'"':'')+'>'+
    '<div class="cc-top"><div><div class="cc-name">'+esc(isGeo ? (geo.name||'Текущее место') : c.name)+'</div><div class="cc-tag">'+tag+'</div></div>'+
    '<div class="cc-temp">'+(w?T(w.temperature_2m):'')+'</div></div>'+
    '<div class="cc-bottom"><div>'+(w?wDesc(w.weather_code):c?'Загрузка…':'')+'</div><div class="cc-minmax">'+(w?'Макс. '+T(d.daily.temperature_2m_max[t])+'  Мин. '+T(d.daily.temperature_2m_min[t]):'')+'</div></div>'+
    (isGeo?'':'<div class="cc-edit"><button data-a="up" aria-label="Выше"'+(i?'':' disabled')+'>▲</button><button data-a="dn" aria-label="Ниже"'+(i<cities.length-1?'':' disabled')+'>▼</button><button data-a="home" class="'+(c.id===homeId?'on':'')+'" aria-label="Домашний город">🏡</button><button data-a="del" class="del" aria-label="Удалить">✕</button></div>')+'</div>';
}
function drawList(){
  var b = $('listBody'), top = b.scrollTop;
  b.innerHTML = cardHtml(geoCity(), 0)+cities.map(cardHtml).join('')+
    (cities.length?'':'<div class="hint">Добавьте город через поиск сверху.</div>')+
    (editing?'<div class="hint">▲▼ — порядок, 🏡 — домашний город (для него показываю сад), ✕ — убрать.</div>':'');
  b.classList.toggle('editing', editing);
  b.scrollTop = top;
}
function renderList(force){
  drawList();
  return loadMany(allCities(), force).then(function(){ saveCache(keepIds()); drawList(); }, function(){
    drawList();
    document.querySelectorAll('#listBody .cc-bottom div:first-child').forEach(function(e){ if(e.textContent==='Загрузка…') e.textContent = 'Нет связи'; });
    if(view==='list' || view==='set') toast('Нет связи — показываю последние данные', 'Ещё раз', function(){ renderList(true); });
  });
}
function setEditing(on){ editing = on; $('editBtn').textContent = on?'Готово':'Изм.'; drawList(); }
$('editBtn').addEventListener('click', function(){ setEditing(!editing); });
$('listBody').addEventListener('click', function(e){
  var card = e.target.closest('.city-card'); if(!card) return;
  var id = card.getAttribute('data-id'), b = e.target.closest('[data-a]');
  if(b){
    var a = b.getAttribute('data-a'), i = cities.findIndex(function(c){ return c.id===id; }), was = cities.slice(), wasHome = homeId;
    if(a==='up' && i>0) cities.splice(i-1, 0, cities.splice(i,1)[0]);
    if(a==='dn' && i<cities.length-1) cities.splice(i+1, 0, cities.splice(i,1)[0]);
    if(a==='home'){ homeId = homeId===id ? null : id; stSet('wx_home', homeId); }
    if(a==='del'){
      cities.splice(i,1); if(homeId===id){ homeId = null; stSet('wx_home', null); }
      toast('Убрано: '+was[i].name, 'Вернуть', function(){ cities = was; homeId = wasHome; stSet('wx_home', homeId); saveCities(); drawList(); });
    }
    saveCities(); drawList(); return;
  }
  if(editing) return;
  if(id==='geo'){
    if(geoState==='denied') return geoHelp();
    if(!geoCity()) return askGeo(true);
    if(geoState!=='loading') askGeo(false);
  }
  stSet('wx_last', id); if(wide()) showCity(id); else go({v:'city', id:id});
});

/* ======== ТЕКУЩЕЕ МЕСТО ======== */
function geoHelp(){
  sheet('<h3>Как разрешить место</h3><p><b>Значок на главном экране:</b> подержите его → «О приложении» → «Разрешения» → «Местоположение» → «Разрешить».</p>'+
    '<p><b>В Chrome:</b> ⋮ → «Настройки» → «Настройки сайтов» → «Местоположение» → найдите эту страницу → «Разрешить».</p><p>Потом вернитесь и нажмите кнопку.</p>', 'Проверить ещё раз', function(){ askGeo(true); });
}
var geoWant = false;
function askGeo(openAfter){
  geoWant = geoWant || !!openAfter;
  if(geoState==='loading') return;
  if(!navigator.geolocation){ geoState = 'off'; drawList(); return; }
  geoState = 'loading'; drawList();
  function fail(e){ geoState = e.code===1 ? 'denied' : e.code===2 ? 'off' : 'slow'; geoWant = false; drawList(); }
  /* сначала быстро, по сети и вышкам; не вышло — по спутникам (в помещении бывает долго) */
  navigator.geolocation.getCurrentPosition(gotGeo, function(e){
    if(e.code===1) return fail(e);
    navigator.geolocation.getCurrentPosition(gotGeo, fail, {timeout:20000, enableHighAccuracy:true, maximumAge:60000});
  }, {timeout:7000, enableHighAccuracy:false, maximumAge:300000});
}
function gotGeo(pos){
  var la = pos.coords.latitude, lo = pos.coords.longitude, moved = geo.lat===null || km(geo.lat, geo.lon, la, lo)>1;
  function done(p){
    if(p || moved) geo = {lat:la, lon:lo, name:p?p.name:'Моё место', sub:p?p.sub:''};
    stSet('wx_geo', geo); geoState = 'ok';
    var open = geoWant && view==='list'; geoWant = false;
    if(open){ stSet('wx_last','geo'); go({v:'city', id:'geo'}); }
    else if(view==='city' && cur && cur.id==='geo' && moved) openCity(geoCity());
    else renderList();
  }
  if(!moved && geo.name && geo.name!=='Моё место') return done(null);
  placeName(la, lo).then(done);
}

/* ======== ГОРОД ======== */
function setSky(c, day, t){ $('vCity').style.background = bgOf(c, day, t, 'city'); $('vCity').classList.toggle('day-sky', day); }
function openCity(c, force){
  var other = !cur || cur.id!==c.id || view!=='city';
  cur = c; stSet('wx_last', c.id); showView('city');
  if(other) $('cityBody').scrollTop = 0;
  if(wide()) drawList();
  if(hitOf(c)) renderCity(c); else $('cityBody').innerHTML = '<div class="loading">Загружаю погоду…</div>';
  if(!force && isFresh(c)) return Promise.resolve();
  $('vCity').classList.add('spin');
  return loadMany([c], force).then(function(){
    saveCache(keepIds());
    if(cur===c && view==='city') renderCity(c);
    if(wide()) drawList();
  }, function(e){
    if(cur!==c || view!=='city') return;
    if(hitOf(c)) return renderCity(c, true);
    $('cityBody').innerHTML = '<div class="errbox">Не удалось загрузить погоду: '+(navigator.onLine===false?'нет интернета':'сервис не ответил')+'.<button class="btn" id="retry">Повторить</button></div>';
    $('retry').onclick = function(){ openCity(c, true); };
  }).then(function(){ $('vCity').classList.remove('spin'); });
}

/* плитка; с ключом — нажимается и открывает окно с графиком */
function gc(t, v, s, key){ var g = key?'button':'div'; return '<'+g+' class="gcard'+(key?' tap" data-info="'+key:'')+'"><div class="gt">'+t+'</div><div class="gv">'+v+'</div>'+(s?'<div class="gs">'+s+'</div>':'')+'</'+g+'>'; }
function updText(ts, failed){
  var d = new Date(ts), t = pad2(d.getHours())+':'+pad2(d.getMinutes()), old = Date.now()-ts > 60*60*1000;
  if(d.toDateString()!==new Date().toDateString()) t = d.toLocaleDateString('ru-RU',{day:'numeric',month:'long'})+', '+t;
  return (failed||old) ? '<button class="updated stale" data-go="refresh">'+(failed?'Нет связи · ':'')+'данные от '+t+'<b>⟳</b></button>' : '<button class="updated" data-go="refresh" aria-label="Обновить">Обновлено в '+t+'<b>⟳</b></button>';
}
function rainCard(d){
  var r = rain2h(d); if(!r) return '';
  if(r.a<0) return '';            /* сухо — об этом скажет сводка */
  var mx = Math.max.apply(null, r.v), end = r.b>=r.v.length-1;
  return '<div class="card"><div class="card-label">Осадки в ближайшие 2 часа</div><div class="rainbars">'+
    r.v.map(function(x){ return '<div class="rainbar'+(x<0.05?' dry':'')+'" style="height:'+(x<0.05?3:Math.max(6,Math.round(x/mx*44)))+'px"></div>'; }).join('')+
    '</div><div class="rainlabels"><span>'+r.t[0]+'</span><span>'+r.t[Math.floor(r.t.length/2)]+'</span><span>'+r.t[r.t.length-1]+'</span></div>'+
    '<div class="raintext">'+(r.a===0?r.name+' идёт сейчас':r.name+' примерно с '+r.t[r.a])+(end?'':', закончится около '+r.t[r.b+1])+'</div></div>';
}
/* карта осадков Яндекса; место — с точностью около километра */
function rainMap(c){ return 'https://yandex.ru/pogoda/ru/maps/nowcast?lat='+(+c.lat).toFixed(2)+'&lon='+(+c.lon).toFixed(2)+'&z=9'; }
function renderCity(c, failed){
  var hit = hitOf(c); if(!hit) return;
  var d = hit.data, w = curOf(hit), day = w.is_day===1, t0 = todayIdx(d), h = d.hourly, D = d.daily, i0 = Math.max(0, hourIdx(d)), i;
  setSky(w.weather_code, day, w.temperature_2m); startFx(w.weather_code, day);
  var s = summary(hit), order = allCities();

  /* по часам, со вставками восхода и заката */
  var hs = '', suns = {};
  D.sunrise.forEach(function(x){ if(x) suns[x.slice(0,13)] = ['Восход', x, '🌅']; });
  D.sunset.forEach(function(x){ if(x) suns[x.slice(0,13)] = ['Закат', x, '🌇']; });
  for(i=i0;i<Math.min(i0+25, h.time.length);i++){
    var now = i===i0, pp = h.precipitation_probability[i], sun = suns[h.time[i].slice(0,13)];
    hs += '<div class="hcell" role="button" data-h="'+i+'"><div class="t">'+(now?'Сейчас':h.time[i].slice(11,16))+'</div><div class="ic">'+(now?wIcon(w.weather_code,!day):wIcon(h.weather_code[i], h.is_day[i]===0))+'</div>'+
      '<div class="pp">'+(pp>=15?pp+'%':'')+'</div><div class="tp">'+T(now?w.temperature_2m:h.temperature_2m[i])+'</div></div>';
    if(sun && (!now || sun[1]>nowIso(d))) hs += '<div class="hcell"><div class="t">'+hm(sun[1])+'</div><div class="ic">'+sun[2]+'</div><div class="pp"></div><div class="tp sm">'+sun[0]+'</div></div>';
  }
  /* 10 дней */
  var mx = D.temperature_2m_max, mn = D.temperature_2m_min, gMax = Math.max.apply(null, mx.slice(t0)), gMin = Math.min.apply(null, mn.slice(t0)), span = (gMax-gMin)||1, ds = '';
  for(i=t0;i<D.time.length;i++){
    var l = (mn[i]-gMin)/span*100, wd = Math.max((mx[i]-mn[i])/span*100, 6), p = D.precipitation_probability_max[i];
    ds += (i>t0?'<div class="divider"></div>':'')+'<div class="drow" role="button" data-date="'+D.time[i]+'"><div>'+dayShort(D.time[i], D.time[t0])+'</div><div class="di">'+wIcon(repCode(d,i))+'</div><div class="dpp">'+(p>=20?p+'%':'')+'</div>'+
      '<div class="btrack"><div class="bfill" style="left:'+Math.min(l,94)+'%;width:'+wd+'%;background:linear-gradient(90deg,'+tColor(mn[i])+','+tColor(mx[i])+')"></div></div><div class="dmin">'+T(mn[i])+'</div><div class="dmax">'+T(mx[i])+'</div><div class="dchev">›</div></div>';
  }
  var uvM = Math.round(D.uv_index_max[t0]||0), vis = (w.visibility||0)/1000, dT = w.apparent_temperature-w.temperature_2m, snow = D.snowfall_sum ? D.snowfall_sum[t0]||0 : 0;
  var body = $('cityBody'), strip = body.querySelector('.hstrip'), sx = strip ? strip.scrollLeft : 0, same = body.dataset.id===c.id, keep = slots[c.id]||{}, prs = Math.round((w.surface_pressure||0)*0.75006), nrm = normMm(d.elevation);
  body.dataset.id = c.id;
  var wr = wear(hit);
  body.innerHTML = '<div class="hero" role="button" data-go="today"><div class="hero-city">'+esc(c.name)+'</div><div class="hero-temp">'+T(w.temperature_2m)+'</div><div class="hero-desc">'+wDesc(w.weather_code)+'</div>'+
    '<div class="hero-minmax">Ощущается '+T(w.apparent_temperature)+' · днём '+T(mx[t0])+' · ночью '+T(mn[t0])+'</div>'+updText(hit.ts, failed)+
    (order.length>1?'<div class="dots">'+order.map(function(x){ return '<i'+(x.id===c.id?' class="on"':'')+'></i>'; }).join('')+'</div>':'')+'</div>'+
    (s.text?'<div class="card sum" role="button" data-go="today">'+s.text+(wr?'<span class="warn">🧥 '+wr+'</span>':'')+s.warn.map(function(x){ return '<span class="warn">'+x+'</span>'; }).join('')+'</div>':'')+
    rainCard(d)+'<div id="gardenTop">'+(keep.gardenTop||'')+'</div>'+
    '<div class="card"><div class="card-label">По часам</div><div class="hstrip">'+hs+'</div></div>'+
    '<a class="card row" id="rainMap" href="'+rainMap(c)+'" target="_blank" rel="noopener noreferrer"><span>🌧️ Осадки сейчас<small>Карта Яндекса: где идёт дождь или снег</small></span><span class="dchev">↗</span></a>'+
    '<div id="marineSlot">'+(keep.marineSlot||'')+'</div>'+
    '<div class="card"><div class="card-label">10 дней</div>'+ds+'</div>'+
    '<button class="card row" data-go="models"><span>Можно ли верить прогнозу<small>Сверка четырёх метеослужб</small></span><span class="dchev">›</span></button>'+
    '<div id="gardenSlot">'+(keep.gardenSlot||'')+'</div>'+
    '<div class="grid">'+
    gc('Ощущается как', T(w.apparent_temperature), dT<-1?'Холоднее из-за ветра':dT>1?'Теплее из-за влажности':'Как на термометре', 'feels')+
    gc('Ветер', Math.round(w.wind_speed_10m)+' <small>м/с, '+windDir(w.wind_direction_10m)+'</small>', cap(windWord(w.wind_speed_10m))+', порывы до '+Math.round(w.wind_gusts_10m), 'wind')+
    gc('Осадки сегодня', (D.precipitation_probability_max[t0]||0)+'%', snow>=0.5?'Снега выпадет '+num(snow)+' см':'Сумма: '+num(D.precipitation_sum[t0]||0)+' мм', 'rain')+
    gc('Давление', prs ? prs+' <small>мм</small>' : '—', prs ? (prs>nrm+5?'Выше обычного':prs<nrm-5?'Ниже обычного':'Обычное') : '', 'press')+
    gc('Влажность', w.relative_humidity_2m+'%', w.relative_humidity_2m>=85?'Сыро':w.relative_humidity_2m<35?'Сухо':'Обычная', 'hum')+
    gc('Видимость', (vis>=10?Math.round(vis):num(vis))+' <small>км</small>', vis>=10?'Отличная':vis>=4?'Нормальная':vis>=1?'Плохая':'Очень плохая', 'vis')+
    gc('Восход', hm(D.sunrise[t0]), 'Закат: '+hm(D.sunset[t0]), 'sun')+
    gc('УФ-индекс', String(uvM), cap(uvText(uvM))+' сегодня', 'uv')+
    '<div id="airSlot" style="display:contents">'+(keep.airSlot||'')+'</div></div>'+
    '<div class="foot">Источник: '+(SOURCES[hit.used]?SOURCES[hit.used].name.replace(' (советую)',''):'основной')+(hit.used==='auto'?' (выбранный не ответил)':'')+'. Сменить — в «Настройках».</div>';
  function slot(id, html){ (slots[c.id] = slots[c.id]||{})[id] = html; if(cur===c && view==='city' && $(id)) $(id).innerHTML = html; }
  if(same && sx) body.querySelector('.hstrip').scrollLeft = sx;

  if(c.id===homeId) fetchGarden(c).then(function(g){
    if(!g.daily) return;
    var it = gardenItems(g), hot = it.filter(function(x){ return x[2]; }), rest = it.filter(function(x){ return !x[2]; });
    function box(t, l){ return l.length ? '<div class="card"><div class="card-label">'+t+'</div><div style="padding:4px 0 8px;">'+l.map(function(x){ return '<div class="garden-item"><div class="gi">'+x[0]+'</div><div>'+x[1]+'</div></div>'; }).join('')+'</div></div>' : ''; }
    slot('gardenTop', box('В саду пора', hot)); slot('gardenSlot', hot.length ? '' : box('Сад', rest));
  }).catch(function(){}); else { slot('gardenTop',''); slot('gardenSlot',''); }
  fetchMarine(c).then(function(m){
    if(!m) return slot('marineSlot','');
    var wt = m.current.sea_surface_temperature, wv = m.current.wave_height, b = beachScore(wt, wv, d, t0);
    slot('marineSlot', '<button class="card sea tap" data-info="sea"><div class="card-label">Море</div><div class="pad"><b>'+swimVerdict(wt, wv)+'</b></div><div class="grid inner">'+gc('Вода', num(wt)+'°', '')+gc('Волны', wv===null?'—':num(wv)+' <small>м</small>', '')+'</div><div class="pad">Для пляжа: '+b.s+' из 10. '+b.lbl+'.</div></button>');
  });
  fetchAir(c).then(function(a){
    if(!a || a.european_aqi===null || a.european_aqi===undefined) return;
    slot('airSlot', '<button class="gcard tap" data-info="air" style="grid-column:1/-1;min-height:0"><div class="gt">Воздух</div><div class="gv">'+airText(a.european_aqi)+'</div><div class="gs">Индекс '+Math.round(a.european_aqi)+' (до 40 — хорошо)'+(a.pm2_5!==null?' · мелкая пыль '+num(a.pm2_5)+' мкг/м³':'')+'</div></button>');
  });
}
var slots = {};
$('cityBody').addEventListener('click', function(e){
  var hit = cur && hitOf(cur), t = e.target; if(!hit) return;
  if(t.closest('#rainMap')){ if(navigator.onLine===false){ e.preventDefault(); toast('Нет интернета — карта не откроется'); } return; }
  var d = hit.data, r = t.closest('.drow'), c = t.closest('[data-h]'), b = t.closest('[data-info]'), g = t.closest('[data-go]');
  if(r) return go({v:'day', id:cur.id, date:r.getAttribute('data-date')});
  if(c){ var i = +c.getAttribute('data-h'); return go({v:'day', id:cur.id, date:d.hourly.time[i].slice(0,10), h:i}); }
  if(b){ var i0 = Math.max(0, hourIdx(d)), ids = []; for(var k=i0;k<Math.min(i0+24, d.hourly.time.length);k++) ids.push(k); return openInfo(b.getAttribute('data-info'), d, ids, cur.name+', ближайшие 24 часа'); }
  if(g && g.getAttribute('data-go')==='refresh') return openCity(cur, true);
  if(g) go(g.getAttribute('data-go')==='models' ? {v:'models', id:cur.id} : {v:'day', id:cur.id, date:d.daily.time[todayIdx(d)]});
});

/* ======== ДЕНЬ ======== */
function dayBg(c){
  return ['', 'linear-gradient(180deg,#0d63c9,#2f8ade 55%,#0a4a9e)', 'linear-gradient(180deg,#1e4976,#356fa8 55%,#163657)', 'linear-gradient(180deg,#173a5e,#2a5d94 55%,#10294a)',
    'linear-gradient(180deg,#1d4e89,#2d6fb5 55%,#153a66)', 'linear-gradient(180deg,#2b1f4e,#4a2f7a 55%,#1a1330)'][wGroup(c)];
}
function hoursOf(d, date){ var a = []; d.hourly.time.forEach(function(t,i){ if(t.slice(0,10)===date) a.push(i); }); return a; }
function hourRow(d, i){
  var h = d.hourly, p = h.precipitation_probability[i], mm = h.precipitation[i]||0, c = h.weather_code[i];
  return '<div class="hrow"><div class="ht">'+h.time[i].slice(11,16)+'</div><div class="hi">'+wIcon(c, h.is_day[i]===0)+'</div><div class="hd">'+wDesc(c)+
    '<small>ощущается '+T(h.apparent_temperature[i])+' · ветер '+Math.round(h.wind_speed_10m[i])+' м/с</small></div>'+
    '<div class="hp'+(p<15?' z':'')+'">'+(p===null?'—':p+'%')+(mm>=0.1?'<small>'+num(mm)+' мм</small>':'')+'</div><div class="htmp">'+T(h.temperature_2m[i])+'</div></div>';
}
function openDay(date, hour){
  var hit = hitOf(cur), d = hit.data, D = d.daily, idx = D.time.indexOf(date), t0 = todayIdx(d);
  if(idx<t0) idx = t0;
  date = D.time[idx];
  if(curDay!==date) showPast = false;
  curDay = date; showView('day'); if(wide()) drawList();
  var code = repCode(d, idx), all = hoursOf(d, date), i0 = hourIdx(d), left = (idx===t0 && !showPast) ? all.filter(function(i){ return i>=i0; }) : all;
  $('vDay').style.background = bgOf(code, true, (D.temperature_2m_max[idx]+D.temperature_2m_min[idx])/2, 'day');
  $('dayNavTitle').textContent = cur.name;
  $('dayChips').innerHTML = chipsHtml(D.time.slice(t0), date);
  var on = $('dayChips').querySelector('.on'); $('dayChips').scrollLeft = on.offsetLeft-$('dayChips').clientWidth/2+28;
  var uv = Math.round(D.uv_index_max[idx]||0), hum = D.relative_humidity_2m_mean && D.relative_humidity_2m_mean[idx], snow = D.snowfall_sum ? D.snowfall_sum[idx]||0 : 0;
  var spans = wetSpans(d, all[0], all[all.length-1]+1).map(function(s){
    return s.name+(s.a===all[0]&&s.b===all[all.length-1] ? ' весь день' : (s.a===all[0]?' с ночи':' с '+d.hourly.time[s.a].slice(11,16))+(s.b===all[all.length-1]?' и до полуночи':' до '+pad2(+d.hourly.time[s.b].slice(11,13)+1)+':00')); });
  $('dayBody').innerHTML = '<div class="dayhero"><div class="dh-date">'+dayFull(date, D.time[t0])+'</div><div class="dh-desc">'+wIcon(code)+' '+wDesc(code)+'</div>'+
    '<div class="dh-mm">'+T(D.temperature_2m_max[idx])+' <span>/ '+T(D.temperature_2m_min[idx])+'</span></div></div>'+
    '<div class="card sum">'+(spans.length?cap(spans.slice(0,3).join(', '))+'.':'Без осадков.')+(idx-t0>=7?' <span style="opacity:.8">День далёкий, прогноз примерный.</span>':'')+'</div>'+
    '<div class="card"><div class="card-label">График дня</div><div class="leg2 pad0"><span><i class="k0"></i>Температура</span><span><i class="kb"></i>Вероятность осадков</span></div><div class="readout" id="ro"></div><div id="chartBox"></div></div>'+
    '<div class="card"><div class="card-label">По часам</div>'+(idx===t0&&left.length<all.length?'<button class="link" id="pastBtn">Показать прошедшие часы</button>':'')+
    left.map(function(i){ return hourRow(d,i); }).join('<div class="divider"></div>')+'</div>'+
    '<div id="dayMarine"></div><div class="grid">'+
    gc('Осадки', (D.precipitation_probability_max[idx]||0)+'%', snow>=0.5?'Снега '+num(snow)+' см':'За день '+num(D.precipitation_sum[idx]||0)+' мм', 'rain')+
    gc('Ветер', Math.round(D.wind_speed_10m_max[idx])+' <small>м/с, '+windDir(D.wind_direction_10m_dominant[idx])+'</small>', 'Порывы до '+Math.round(D.wind_gusts_10m_max[idx])+' м/с', 'wind')+
    gc('Ощущается как', T(D.apparent_temperature_max[idx]), 'Ночью '+T(D.apparent_temperature_min[idx]), 'feels')+
    gc('Восход', hm(D.sunrise[idx]), 'Закат: '+hm(D.sunset[idx]), 'sun')+
    gc('УФ-индекс', String(uv), cap(uvText(uv)), 'uv')+
    gc('Влажность', hum===null||hum===undefined?'—':Math.round(hum)+'%', 'Средняя за день', 'hum')+
    '</div><div class="foot">Погода: Open-Meteo</div>';
  $('dayBody').scrollTop = 0;
  drawChart(d, all, hour>=all[0] && hour<=all[all.length-1] ? hour : idx===t0 ? i0 : -1);
  $('dayBody').onclick = function(e){ var b = e.target.closest('[data-info]'); if(b) openInfo(b.getAttribute('data-info'), d, all, dayFull(date, D.time[t0])); };
  if($('pastBtn')) $('pastBtn').onclick = function(){ showPast = true; openDay(date); };
  var c = cur;
  fetchMarine(c).then(function(m){
    if(cur!==c || curDay!==date || !m || !m.daily || !$('dayMarine')) return;
    var k = m.daily.time.indexOf(date); if(k<0) return;
    var wt = m.daily.sea_surface_temperature_max[k], wv = m.daily.wave_height_max[k]; if(wt===null) return;
    $('dayMarine').innerHTML = '<div class="card"><div class="card-label">Море в этот день</div><div class="grid inner">'+gc('Вода', num(wt)+'°', '')+gc('Волны до', wv===null?'—':num(wv)+' <small>м</small>', '')+'</div><div class="pad">'+swimVerdict(wt, wv)+'</div></div>';
  });
}
$('dayChips').addEventListener('click', function(e){ var b = e.target.closest('.chip'); if(b) swap({v:'day', id:cur.id, date:b.getAttribute('data-date')}); });

/* два графика друг под другом с общей осью часов: линия температуры и столбики вероятности */
function drawChart(d, ids, nowI){
  var box = $('chartBox'), W = Math.max(280, box.clientWidth), n = ids.length, L = 14, R = 14, h = d.hourly, A = 26, B = 96, C = 124, E = 170, H = 192;
  if(n<2) return;
  var t = ids.map(function(i){ return h.temperature_2m[i]; }), p = ids.map(function(i){ return h.precipitation_probability[i]||0; });
  var hi = Math.max.apply(null,t), lo = Math.min.apply(null,t), sp = Math.max(hi-lo, 4), mid = (hi+lo)/2, step = (W-L-R)/n;
  function X(k){ return L+step*(k+0.5); }
  function Y(v){ return (A+B)/2-(v-mid)/sp*(B-A); }
  var g = '', line = 'M'+X(0)+' '+Y(t[0]), k;
  for(k=1;k<n;k++){ var cx = (X(k-1)+X(k))/2; line += ' C'+cx+' '+Y(t[k-1])+' '+cx+' '+Y(t[k])+' '+X(k)+' '+Y(t[k]); }
  for(k=0;k<n;k+=6) g += '<line x1="'+X(k)+'" x2="'+X(k)+'" y1="'+(A-8)+'" y2="'+E+'" class="gl"/><text x="'+X(k)+'" y="'+(H-6)+'" text-anchor="'+(k?'middle':'start')+'">'+h.time[ids[k]].slice(11,16)+'</text>';
  g += '<line x1="'+L+'" x2="'+(W-R)+'" y1="'+E+'" y2="'+E+'" class="ax"/>';
  p.forEach(function(v,k){ if(v<1) return; var bh = Math.max(2, v/100*(E-C)), bw = Math.min(step-2, 24), x = X(k)-bw/2, r = Math.min(4, bw/2, bh);
    g += '<path d="M'+x+' '+E+'v'+-(bh-r)+'q0 '+-r+' '+r+' '+-r+'h'+(bw-2*r)+'q'+r+' 0 '+r+' '+r+'v'+(bh-r)+'z" class="pb"/>'; });
  function lab(k, y, txt){ return '<text class="v" x="'+Math.max(L+14, Math.min(W-R-14, X(k)))+'" y="'+y+'" text-anchor="middle">'+txt+'</text>'; }
  var kh = t.indexOf(hi), kl = t.indexOf(lo), pm = Math.max.apply(null,p), kp = p.indexOf(pm);
  g += '<path d="'+line+'" class="l0"/>'+lab(kh, Y(hi)-9, T(hi))+(Math.round(hi)!==Math.round(lo)?lab(kl, Y(lo)+18, T(lo)):'');
  if(pm>=20) g += lab(kp, E-pm/100*(E-C)-5, pm+'%');
  box.innerHTML = '<svg class="chart" width="'+W+'" height="'+H+'" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="Температура от '+T(lo)+' до '+T(hi)+', вероятность осадков до '+pm+'%">'+g+
    '<g id="cur"><line y1="'+(A-8)+'" y2="'+E+'" class="cl"/><circle class="cd" r="5"/></g></svg>';
  function pick(k){
    k = Math.max(0, Math.min(n-1, k)); var i = ids[k];
    $('cur').firstChild.setAttribute('x1', X(k)); $('cur').firstChild.setAttribute('x2', X(k)); $('cur').firstChild.setAttribute('y1', Y(t[k]));
    $('cur').lastChild.setAttribute('cx', X(k)); $('cur').lastChild.setAttribute('cy', Y(t[k]));
    $('ro').innerHTML = '<b>'+h.time[i].slice(11,16)+'</b> · '+T(t[k])+' · '+wDesc(h.weather_code[i]).toLowerCase()+' · осадки '+p[k]+'%';
  }
  pick(nowI>-1 ? ids.indexOf(nowI) : Math.min(14, n-1));
  var svg = box.firstChild;
  ['pointerdown','pointermove'].forEach(function(ev){ svg.addEventListener(ev, function(e){ pick(Math.floor((e.clientX-svg.getBoundingClientRect().left-L)/step)); }); });
}

/* ======== ПОИСК ======== */
function bindSearch(inp, box, onPick){
  var tm = null, run = 0, found = [];
  function hide(){ box.classList.add('hidden'); }
  function say(t){ box.innerHTML = '<div class="sg-item">'+t+'</div>'; box.classList.remove('hidden'); }
  function pick(i){ var r = found[i]; if(!r) return; hide(); inp.value = ''; inp.blur(); found = []; onPick(r); }
  function find(){
    var q = inp.value.trim(), my = ++run; if(q.length<2) return hide();
    searchCity(q).then(function(r){
      if(my!==run) return; found = r;
      if(!r.length) return say('Не нашёл «'+esc(q)+'». Проверьте название.');
      box.innerHTML = r.map(function(x,i){ return '<div class="sg-item" data-i="'+i+'"><div>'+esc(x.name)+'</div><div class="sg-sub">'+esc([x.admin2,x.admin1,x.country].filter(function(v,k,a){ return v && a.indexOf(v)===k && v!==x.name; }).join(', '))+'</div></div>'; }).join('');
      box.classList.remove('hidden');
    }, function(){ if(my===run) say('Поиск не ответил — проверьте интернет.'); });
  }
  inp.addEventListener('input', function(){ clearTimeout(tm); found = []; tm = setTimeout(find, 300); });
  inp.addEventListener('keydown', function(e){ if(e.key==='Enter'){ e.preventDefault(); if(found.length) pick(0); else find(); } });
  box.addEventListener('click', function(e){ var b = e.target.closest('[data-i]'); if(b) pick(+b.getAttribute('data-i')); });
  document.addEventListener('click', function(e){ if(!inp.parentNode.contains(e.target)) hide(); });
}
bindSearch($('q'), $('sg'), function(r){
  var id = r.latitude.toFixed(2)+','+r.longitude.toFixed(2);
  if(!findCity(id)){ cities.push({id:id, name:r.name, lat:r.latitude, lon:r.longitude}); saveCities(); }
  stSet('wx_last', id); if(wide()) showCity(id); else go({v:'city', id:id});
});

/* ======== ЖИВОЙ ФОН ======== */
var animOn = stGet('wx_anim', true), fxRAF = null, fxNow = '';
var fxCtx = $('fx').getContext('2d', {willReadFrequently:true});
function stopFx(){ if(fxRAF) cancelAnimationFrame(fxRAF); fxRAF = null; fxNow = ''; $('vCity').classList.remove('clouds'); var c = $('fx'); c.style.display = 'none'; fxCtx.clearRect(0,0,c.width,c.height); }
function startFx(code, day){
  var g = wGroup(code), pic = THEME==='land', mode = !animOn || (THEME!=='sky' && !pic) ? '' : g===3?'rain':g===5?'storm':g===4?'snow':pic?'':(!day && g===1)?'stars':(g===2 || code===2)?'clouds':'';
  if(mode && fxNow===mode) return;
  stopFx(); if(!mode) return; fxNow = mode;
  if(mode==='clouds') return $('vCity').classList.add('clouds');          /* облака стоят: батарея цела */
  var cv = $('fx'); cv.style.display = ''; var dpr = Math.min(window.devicePixelRatio||1, 1.5), W = cv.clientWidth, H = cv.clientHeight, x = fxCtx, P = [], t = 0, flash = 0, last = 0;
  cv.width = W*dpr; cv.height = H*dpr; x.scale(dpr,dpr);
  var R = Math.random, n = {rain:70, storm:90, snow:55, stars:70}[mode];
  for(var i=0;i<n;i++) P.push({x:R()*W, y:R()*H, r:1.2+R()*2.2, l:8+R()*10, v:R(), ph:R()*6.28});
  (function frame(now){
    fxRAF = requestAnimationFrame(frame);
    if(document.hidden || (now && now-last<30)) return;
    last = now||0; t += 2; x.clearRect(0,0,W,H);
    if(mode==='rain'||mode==='storm'){
      x.strokeStyle = 'rgba(200,225,255,0.35)'; x.lineWidth = 1.2; x.beginPath();
      P.forEach(function(p){ x.moveTo(p.x,p.y); x.lineTo(p.x-2,p.y+p.l); p.y += 18+p.v*14; p.x -= 1.4; if(p.y>H){ p.y = -12; p.x = R()*(W+30); } }); x.stroke();
      if(mode==='storm'){ if(flash>0){ x.fillStyle = 'rgba(255,255,255,'+flash*0.05+')'; x.fillRect(0,0,W,H); flash--; } else if(R()<0.006) flash = 5; }
    } else if(mode==='snow'){
      x.fillStyle = 'rgba(255,255,255,0.75)';
      P.forEach(function(p){ x.beginPath(); x.arc(p.x+Math.sin(t*0.02+p.ph)*12, p.y, p.r, 0, 6.28); x.fill(); p.y += 1.2+p.v*2.2; if(p.y>H){ p.y = -6; p.x = R()*W; } });
    } else if(mode==='stars'){
      P.forEach(function(p){ x.fillStyle = 'rgba(255,255,255,'+(0.3+0.5*Math.abs(Math.sin(t*(0.01+p.v*0.02)+p.ph))).toFixed(2)+')'; x.beginPath(); x.arc(p.x, p.y*0.75, p.r*0.5, 0, 6.28); x.fill(); });
    }
  })();
}
if(navigator.getBattery) navigator.getBattery().then(function(b){ if(b.level<0.2 && !b.charging){ animOn = false; stopFx(); } }).catch(function(){});
/* ======== ЖЕСТЫ: вниз — обновить, вбок — соседний город или день ======== */
function gestures(el, onPull, onSide){
  var x0 = 0, y0 = 0, on = false, top = false, tip = null;
  el.addEventListener('touchstart', function(e){
    on = e.touches.length===1 && !e.target.closest('input'); top = el.scrollTop<=0;
    x0 = e.touches[0].clientX; y0 = e.touches[0].clientY;
    el.dataset.skip = e.target.closest('.hstrip,.chart,.road') ? '1' : '';
  }, {passive:true});
  el.addEventListener('touchmove', function(e){
    if(!on || !top || !onPull) return;
    var dy = e.touches[0].clientY-y0, dx = Math.abs(e.touches[0].clientX-x0);
    if(dy>25 && dy>dx*1.5 && !tip){ tip = document.createElement('div'); tip.className = 'ptr'; el.prepend(tip); }
    if(tip) tip.textContent = dy>80 ? '⟳ Отпустите — обновлю' : '↓ Потяните, чтобы обновить';
  }, {passive:true});
  function end(e){
    if(!on) return; on = false;
    var dx = e.changedTouches[0].clientX-x0, dy = e.changedTouches[0].clientY-y0;
    if(tip){ tip.remove(); tip = null; if(e.type==='touchend' && dy>80) onPull(); return; }
    if(e.type==='touchend' && onSide && !el.dataset.skip && Math.abs(dx)>70 && Math.abs(dx)>Math.abs(dy)*2) onSide(dx<0?1:-1);
  }
  el.addEventListener('touchend', end); el.addEventListener('touchcancel', end);
}
gestures($('listBody'), function(){ if(geoState!=='denied') askGeo(false); renderList(true); });
gestures($('cityBody'), function(){ if(cur){ if(cur.id==='geo') askGeo(false); openCity(cur, true); } }, function(k){
  var a = allCities(), i = a.findIndex(function(c){ return c.id===cur.id; })+k; if(a[i]) showCity(a[i].id);
});
gestures($('dayBody'), null, function(k){
  var h = hitOf(cur); if(!h) return; var a = h.data.daily.time, i = a.indexOf(curDay)+k; if(a[i] && i>=todayIdx(h.data)) swap({v:'day', id:cur.id, date:a[i]});
});
gestures($('routeBody'), function(){ ptCache = {}; drawRoute(); });
gestures($('modBody'), function(){ modCache = {}; if(cur) openModels(cur); });
gestures($('cmpBody'), function(){ loadMany(allCities(), true).then(renderCompare, renderCompare); });

/* на компьютере полосы листаются колёсиком */
document.addEventListener('wheel', function(e){
  var s = e.target.closest && e.target.closest('.hstrip,.chips'); if(!s || Math.abs(e.deltaX)>Math.abs(e.deltaY)) return;
  var x = s.scrollLeft; s.scrollLeft += e.deltaY; if(s.scrollLeft!==x) e.preventDefault();
}, {passive:false});

/* ======== СВЕЖЕСТЬ: вернулись на страницу — погода обновляется сама ======== */
function refresh(){
  if(document.hidden) return;
  if(view==='list'){ if(!editing) renderList(); }
  else if(view==='city' && cur){ if(!isFresh(cur)) openCity(cur); else renderCity(cur); if(wide()) renderList(); }
}
document.addEventListener('visibilitychange', refresh);
window.addEventListener('online', refresh);
setInterval(refresh, 5*60*1000);
var rsT = null, rsW = window.innerWidth;
window.addEventListener('resize', function(){
  clearTimeout(rsT); if(window.innerWidth===rsW) return;      /* клавиатура меняет только высоту */
  rsT = setTimeout(function(){ rsW = window.innerWidth; stopFx(); render(history.state || {v:'city'}); }, 200);
});

/* ======== СТАРТ ======== */
if('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(function(){});
if(history.state && history.state.v) render(history.state);            /* страницу обновили — остаёмся, где были */
else {
  history.replaceState({v:'city', d:0}, '');
  render({v:'city'});
}
renderList();
askGeo(false);
