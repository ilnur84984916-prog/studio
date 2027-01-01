'use strict';
/* Погода по маршруту: дорога по дням, ночёвки, погода в пути. */

/* время «как на часах в городе» ↔ единое время */
function l2u(iso, off){ return Date.UTC(+iso.slice(0,4), +iso.slice(5,7)-1, +iso.slice(8,10), +iso.slice(11,13), +iso.slice(14,16)) - off*1000; }
function u2l(ms, off){ return new Date(ms+off*1000).toISOString().slice(0,16); }
function tomorrow8(){ var d = new Date(Date.now()+864e5); return d.getFullYear()+'-'+pad2(d.getMonth()+1)+'-'+pad2(d.getDate())+'T08:00'; }

var rt = stGet('wx_route_v4', null) || (function(){
  var old = stGet('wx_route', []) || [];                      /* маршрут из версии 3.3 */
  var f = old[0];
  return {dep:(f && f.date) ? f.date+'T'+(f.time||'08:00') : tomorrow8(), stops:old.map(function(s){ return {name:s.name, lat:s.lat, lon:s.lon}; })};
})();
function saveRt(){ stSet('wx_route_v4', rt); }

/* ---- дорога: два сервера, потом оценка ---- */
var legStore = stGet('wx_legs_v4', {});
function legKey(a, b){ return a.lat.toFixed(3)+','+a.lon.toFixed(3)+'>'+b.lat.toFixed(3)+','+b.lon.toFixed(3); }
/* точки на дороге примерно через каждые 2,5 часа */
function roadPoints(line, min){
  var n = Math.max(1, Math.min(6, Math.round(min/150))), cum = [0], i;
  for(i=1;i<line.length;i++) cum.push(cum[i-1]+km(line[i-1][0],line[i-1][1],line[i][0],line[i][1]));
  var all = cum[cum.length-1]||1, out = [];
  for(var k=1;k<=n;k++){
    var want = all*k/(n+1); i = 1;
    while(i<line.length-1 && cum[i]<want) i++;
    var f = (want-cum[i-1])/((cum[i]-cum[i-1])||1);
    out.push({f:k/(n+1), lat:+(line[i-1][0]+(line[i][0]-line[i-1][0])*f).toFixed(3), lon:+(line[i-1][1]+(line[i][1]-line[i-1][1])*f).toFixed(3)});
  }
  return out;
}
function getLeg(a, b){
  var k = legKey(a, b);
  if(legStore[k]) return Promise.resolve(legStore[k]);
  var path = a.lon+','+a.lat+';'+b.lon+','+b.lat+'?overview=simplified&geometries=geojson';
  function ask(host){
    return getJson(host+path, 7000).then(function(d){
      var r = d.routes && d.routes[0]; if(!r) throw new Error('нет дороги');
      var min = Math.round(r.duration/60);
      return {km:Math.round(r.distance/1000), min:min, est:false, pts:roadPoints(r.geometry.coordinates.map(function(p){ return [p[1],p[0]]; }), min)};
    });
  }
  return ask('https://router.project-osrm.org/route/v1/driving/')
    .catch(function(){ return ask('https://routing.openstreetmap.de/routed-car/route/v1/driving/'); })
    .then(function(l){ legStore[k] = l; stSet('wx_legs_v4', legStore); return l; })
    .catch(function(){
      var d = Math.round(km(a.lat,a.lon,b.lat,b.lon)*1.3), min = Math.round(d/70*60);
      return {km:d, min:min, est:true, pts:roadPoints([[a.lat,a.lon],[b.lat,b.lon]], min)};   /* оценку не запоминаем */
    });
}

/* ---- расписание: выезд → приезд → ночёвка → выезд ---- */
function planRoute(r, offs, legs){
  var H = 36e5, res = [{dep:l2u(r.dep, offs[0])}], drive = 0;
  for(var i=1;i<r.stops.length;i++){
    var s = r.stops[i], leg = legs[i], p = {};
    p.auto = Math.ceil((res[i-1].dep + leg.min*6e4)/3e5)*3e5;
    p.arr = s.arr ? l2u(s.arr, offs[i]) : p.auto;
    p.early = !!s.arr && p.arr < p.auto-15*6e4;
    drive += leg.min;
    if(i<r.stops.length-1){
      var loc = u2l(p.arr, offs[i]), h = +loc.slice(11,13);
      p.night = (s.night===true || s.night===false) ? s.night : (h>=17 || h<6 || drive>=540);
      if(s.dep) p.dep = l2u(s.dep, offs[i]);
      else if(p.night){
        var eight = l2u(loc.slice(0,10)+'T08:00', offs[i]);
        while(eight < p.arr+6*H) eight += 24*H;
        p.dep = (h<6) ? Math.min(eight, Math.ceil((p.arr+8*H)/H)*H) : eight;   /* приехали глубокой ночью — выспаться */
      } else p.dep = p.arr+H;
      p.badDep = p.dep < p.arr;
      if(p.night) drive = 0;
    }
    res.push(p);
  }
  return res;
}

/* ---- погода в точках ---- */
var ptCache = {};
function fetchPoints(list){
  var need = list.filter(function(p){ var h = ptCache[posKey(p)]; return !h || Date.now()-h.ts > 30*60*1000; });
  if(!need.length) return Promise.resolve();
  return getJson(FC+'?latitude='+need.map(function(p){ return p.lat; }).join(',')+'&longitude='+need.map(function(p){ return p.lon; }).join(',')+
    '&hourly=temperature_2m,weather_code,precipitation_probability,precipitation,wind_gusts_10m,visibility,is_day&wind_speed_unit=ms&timezone=auto&forecast_days=16', 15000, 1)
  .then(function(j){ (Array.isArray(j)?j:[j]).forEach(function(d,i){ ptCache[posKey(need[i])] = {data:d, ts:Date.now()}; }); });
}
function wxAt(p, ms){
  var h = ptCache[posKey(p)]; if(!h) return null;
  var d = h.data, H = d.hourly, i = H.time.indexOf(u2l(Math.round(ms/36e5)*36e5, d.utc_offset_seconds).slice(0,13)+':00');
  if(i<0 || H.temperature_2m[i]===null) return {far:true};
  return {t:H.temperature_2m[i], c:H.weather_code[i], p:H.precipitation_probability[i]||0, mm:H.precipitation[i]||0, g:H.wind_gusts_10m[i]||0, v:H.visibility ? H.visibility[i] : null, night:H.is_day[i]===0};
}
/* что опасно за рулём */
function roadRisk(w){
  var out = [], g = wGroup(w.c);
  if(ICY[w.c] || (w.t<=1 && w.t>=-4 && g===3)) out.push('гололёд');
  if(g===4 && w.p>=30) out.push(w.mm>=1 || w.c===75 || w.c===86 ? 'сильный снег' : 'снег');
  if(g===5) out.push('гроза');
  if(g===3 && (w.c===65 || w.c===82 || w.mm>=4)) out.push('сильный дождь');
  if(w.v!==null && w.v<1500) out.push('видимость '+(w.v<1000 ? Math.round(w.v/100)*100+' м' : num(w.v/1000)+' км'));
  if(w.g>=17) out.push('порывы '+Math.round(w.g)+' м/с');
  return out;
}
function wxLine(w, title){
  if(!w) return '<div class="wx">'+title+': загрузка…</div>';
  if(w.far) return '<div class="wx">'+title+': дата дальше прогноза (он на 16 дней). Загляните ближе к поездке.</div>';
  var more = [wDesc(w.c)];
  if(w.p>=20) more.push('осадки '+w.p+'%');
  roadRisk(w).forEach(function(x){ if(x.indexOf('снег')<0 && x!=='гроза') more.push(x); });
  return '<div class="wx"><span class="wi">'+wIcon(w.c, w.night)+'</span><span class="wt">'+T(w.t)+'</span><span>'+title+'<br>'+more.join(' · ')+'</span></div>';
}

/* ---- экран ---- */
var rtLegs = [], rtRun = 0;
function $(id){ return document.getElementById(id); }

function drawRoute(){
  var n = rt.stops.length, html = '<div class="search-wrap" style="margin-top:8px;"><span class="search-icon">🔍</span>'+
    '<input class="search-input" id="rq" placeholder="'+(n?'Добавить город в маршрут':'Откуда выезжаете?')+'" aria-label="Добавить город" autocomplete="off">'+
    '<div class="suggestions hidden" id="rsg"></div></div>';
  if(!n) html += '<div class="hint">Добавьте города по порядку: откуда, через что, куда.<br><br>Укажите только время выезда. Приезд, ночёвки и погоду в дороге страница посчитает сама. Любое время можно поправить.</div>';
  if(n>1) html += '<div class="stop-card rt-total" id="rtTotal">Считаю дорогу…</div>';
  rt.stops.forEach(function(s, i){
    if(i) html += '<div class="leg" id="leg'+i+'">↓</div>';
    html += '<div class="stop-card"><div class="stop-head"><div class="stop-name">'+(i+1)+'. '+esc(s.name)+'</div>'+
      '<button data-a="up" data-i="'+i+'" aria-label="Выше"'+(i?'':' disabled')+'>▲</button>'+
      '<button data-a="dn" data-i="'+i+'" aria-label="Ниже"'+(i<n-1?'':' disabled')+'>▼</button>'+
      '<button class="del" data-a="del" data-i="'+i+'" aria-label="Убрать">✕</button></div>';
    if(i) html += '<div class="when"><label for="arr'+i+'">Приезд</label><input type="datetime-local" id="arr'+i+'" data-f="arr" data-i="'+i+'"><span id="arrM'+i+'"></span></div><div id="arrW'+i+'"></div>';
    if(i && i<n-1) html += '<div class="seg"><button data-a="night" data-i="'+i+'" id="ni'+i+'">🛏 Ночёвка</button><button data-a="pass" data-i="'+i+'" id="pa'+i+'">☕ Проездом</button></div>';
    if(i<n-1 || !i) html += '<div class="when"><label for="dep'+i+'">Выезд</label><input type="datetime-local" id="dep'+i+'" data-f="dep" data-i="'+i+'"><span id="depM'+i+'"></span></div><div id="depW'+i+'"></div>';
    html += '</div>';
  });
  if(n) html += '<div class="foot">Дороги: OpenStreetMap (OSRM), погода: Open-Meteo.<br>Время — местное в каждом городе, без пробок, границы и остановок.</div>';
  $('routeBody').innerHTML = html;
  bindSearch($('rq'), $('rsg'), function(r){
    rt.stops.push({name:r.name, lat:r.latitude, lon:r.longitude});
    var keep = $('routeBody'); saveRt(); drawRoute(); keep.scrollTop = keep.scrollHeight;
  });
  calcRoute();
}

function calcRoute(){
  var run = ++rtRun, st = rt.stops;
  if(!st.length) return;
  fillRoute();
  Promise.all([
    fetchPoints(st).catch(function(){ return 'нет погоды'; }),
    Promise.all(st.map(function(s, i){ return i ? getLeg(st[i-1], s) : null; }))
  ]).then(function(r){
    if(run!==rtRun) return;
    rtLegs = r[1]; fillRoute(r[0]);
    var pts = []; rtLegs.forEach(function(l){ if(l) pts = pts.concat(l.pts); });
    if(!pts.length) return;
    return fetchPoints(pts).then(function(){ if(run===rtRun) fillRoute(r[0]); });
  }).catch(function(){ if(run===rtRun) fillRoute('нет погоды'); });
}
function offOf(s){ var h = ptCache[posKey(s)]; return h ? h.data.utc_offset_seconds : -new Date().getTimezoneOffset()*60; }
function dayTime(iso){ return dateRu(iso,{weekday:'short',day:'numeric',month:'short'}).replace(/\./g,'')+', '+iso.slice(11,16); }

/* обновляет цифры, не трогая поле, которое сейчас правят */
function fillRoute(err){
  var st = rt.stops, n = st.length;
  if(!$('dep0')) return;
  var offs = st.map(offOf), ready = n===1 || (rtLegs.length===n && rtLegs.every(function(l,i){ return !i || l; }));
  function put(id, iso){ var e = $(id); if(e && e!==document.activeElement) e.value = iso; }
  function wx(s, ms, title){ return err && !ptCache[posKey(s)] ? '<div class="wx">Погода не загрузилась — потяните экран вниз.</div>' : wxLine(wxAt(s, ms), title); }
  put('dep0', rt.dep);
  var past = l2u(rt.dep, offs[0]) < Date.now()-12*36e5;
  $('depW0').innerHTML = past ? '<div class="alert">Дата выезда уже прошла.<button class="btn" data-a="reset" data-i="0">Поставить завтра, 08:00</button></div>' : wx(st[0], l2u(rt.dep, offs[0]), 'При выезде');
  if(!ready || n<2) return;
  var plan = planRoute(rt, offs, rtLegs), worst = '', sumKm = 0, sumMin = 0, est = false;
  for(var i=1;i<n;i++){
    var p = plan[i], s = st[i], leg = rtLegs[i], far = p.arr-Date.now() > 7*864e5;
    sumKm += leg.km; sumMin += leg.min; est = est || leg.est;
    put('arr'+i, u2l(p.arr, offs[i]));
    $('arrM'+i).innerHTML = s.arr ? '<button class="mode" data-a="autoArr" data-i="'+i+'">вернуть авто</button>' : '<span class="mode">авто</span>';
    $('arrW'+i).innerHTML = (p.early ? '<div class="alert">⚠️ Не успеть: по дороге выходит '+dayTime(u2l(p.auto, offs[i]))+'.</div>' : '')+
      wx(s, p.arr, 'К приезду'+(far?' (ориентировочно)':''));
    if(i<n-1){
      $('ni'+i).className = p.night?'on':''; $('pa'+i).className = p.night?'':'on';
      put('dep'+i, u2l(p.dep, offs[i]));
      $('depM'+i).innerHTML = s.dep ? '<button class="mode" data-a="autoDep" data-i="'+i+'">вернуть авто</button>' : '<span class="mode">авто</span>';
      $('depW'+i).innerHTML = (p.badDep ? '<div class="alert">⚠️ Выезд раньше приезда — поправьте или верните авто.</div>' : '')+wx(s, p.dep, 'К выезду');
    }
    /* дорога */
    var h = '↓ '+leg.km+' км · '+fmtDur(leg.min)+' за рулём'+(leg.est?' (оценка по прямой)':''), cells = '', risks = [];
    leg.pts.forEach(function(q){
      var ms = plan[i-1].dep + q.f*leg.min*6e4, w = wxAt(q, ms); if(!w || w.far) return;
      var at = u2l(ms, offs[i-1]).slice(11,16), rk = roadRisk(w);
      cells += '<div class="rp'+(rk.length?' bad':'')+'">'+at+'<b>'+wIcon(w.c, w.night)+' '+T(w.t)+'</b>'+Math.round(q.f*leg.km)+' км</div>';
      if(rk.length) risks.push('около '+at+' — '+rk.join(', '));
    });
    if(cells) h += '<div class="road">'+cells+'</div>';
    if(risks.length && !worst) worst = st[i-1].name+' → '+s.name+', '+risks[0];
    if(risks.length) h += '<div class="alert">⚠️ В дороге '+risks.slice(0,3).join('; ')+(risks.length>3?' и ещё '+(risks.length-3)+' '+plural(risks.length-3,'участок','участка','участков'):'')+'.</div>';
    if(leg.min>720) h += '<div class="alert">⚠️ '+fmtDur(leg.min)+' без ночёвки — это слишком долго для одного дня.<button class="btn" data-a="split" data-i="'+i+'">+ Добавить ночёвку на полпути</button></div>';
    $('leg'+i).innerHTML = h;
  }
  var end = plan[n-1].arr, nights = plan.filter(function(p){ return p.night; }).length;
  $('rtTotal').innerHTML = '<b>'+sumKm+' км · '+fmtDur(sumMin)+' за рулём, без пробок</b><br>Приезд в '+esc(st[n-1].name)+': '+dayTime(u2l(end, offs[n-1]))+(nights?' · '+nights+' '+plural(nights,'ночёвка','ночёвки','ночёвок'):'')+
    (worst?'<div class="alert">⚠️ '+esc(worst)+'</div>':'')+(est?'<div class="note">Сервис дорог не ответил — часть расстояний посчитана по прямой с запасом.</div>':'')+
    '<a class="btn ya" target="_blank" rel="noopener" href="'+yaLink(st)+'">Яндекс Карты: время с пробками</a>';
}
function yaLink(st){ return 'https://yandex.ru/maps/?rtext='+st.map(function(s){ return (+s.lat).toFixed(5)+','+(+s.lon).toFixed(5); }).join('~')+'&rtt=auto'; }

$('routeBody').addEventListener('click', function(e){
  var b = e.target.closest('[data-a]'); if(!b) return;
  var i = +b.getAttribute('data-i'), a = b.getAttribute('data-a'), st = rt.stops, s = st[i], redraw = false;
  /* порядок поменялся — ручные времена соседей больше не верны */
  function clean(){ st.forEach(function(x){ delete x.arr; delete x.dep; }); redraw = true; }
  if(a==='up' && i>0){ st.splice(i-1, 0, st.splice(i,1)[0]); clean(); }
  else if(a==='dn' && i<st.length-1){ st.splice(i+1, 0, st.splice(i,1)[0]); clean(); }
  else if(a==='del'){
    var was = JSON.stringify(rt); st.splice(i,1); redraw = true;
    toast('Убрано: '+s.name, 'Вернуть', function(){ rt = JSON.parse(was); saveRt(); drawRoute(); });
  }
  else if(a==='night' || a==='pass'){ s.night = a==='night'; delete s.dep; }
  else if(a==='autoArr') delete s.arr;
  else if(a==='autoDep') delete s.dep;
  else if(a==='reset'){ rt.dep = tomorrow8(); st.forEach(function(x){ delete x.arr; delete x.dep; }); }
  else if(a==='split'){
    var mid = rtLegs[i].pts[Math.floor(rtLegs[i].pts.length/2)];
    b.textContent = 'Ищу город…'; b.disabled = true;
    placeName(mid.lat, mid.lon).then(function(p){
      st.splice(i, 0, {name:p ? p.name : 'Полпути', lat:mid.lat, lon:mid.lon, night:true}); saveRt(); drawRoute();
    });
    return;
  }
  saveRt();
  if(redraw){ rtLegs = []; drawRoute(); } else fillRoute();
});
$('routeBody').addEventListener('change', function(e){
  var f = e.target.getAttribute('data-f'), i = +e.target.getAttribute('data-i'), v = e.target.value;
  if(!f) return;
  if(f==='dep' && i===0){ if(v) rt.dep = v; }
  else if(v) rt.stops[i][f] = v; else delete rt.stops[i][f];
  saveRt(); fillRoute();
});
