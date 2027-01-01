'use strict';
/* Темы, настройки, окна с подробностями, сверка прогнозов. */

/* ======== ТЕМЫ ======== */
var THEMES = [
  {id:'sky',   name:'Небо',     txt:'Как на айфоне: живое небо',       bar:'#0c1226'},
  {id:'light', name:'Светлая',  txt:'Видно на солнце, крупно',         bar:'#e9f0f8'},
  {id:'night', name:'Ночь',     txt:'Чёрная: не слепит в темноте',      bar:'#000000'},
  {id:'land',  name:'Пейзаж',   txt:'Рисунок меняется с погодой',      bar:'#10203a'}
];
var THEME = stGet('wx_theme', 'sky');
if(!THEMES.some(function(t){ return t.id===THEME; })) THEME = 'sky';
function applyTheme(){
  document.documentElement.dataset.theme = THEME;
  var m = document.querySelector('meta[name=theme-color]');
  m.content = THEMES.filter(function(t){ return t.id===THEME; })[0].bar;
}
applyTheme();

/* какой рисунок подходит к погоде; зима — по морозу */
function picOf(code, day, temp){
  var g = wGroup(code), w = temp<=0;
  if(g===5) return ['storm', !day];
  if(g===4) return ['snow', !day];
  if(g===3) return [w?'w-clouds':'rain', !day];
  if(g===2 || (code===2 && !day)) return [w?'w-clouds':'clouds', !day];
  if(!day) return [w?'w-night':'night', false];
  return [w?'w-clear':'clear', false];
}
var GROUND = {snow:'#34475f', 'w-clear':'#1f3f6b', 'w-clouds':'#33455c', 'w-night':'#0a1530', night:'#050c22', storm:'#1b1330', rain:'#0f2c38', clouds:'#1c2a35', clear:'#0c3350'};
function landBg(code, day, temp, kind){
  var p = picOf(code, day, temp), a = p[1] ? 'rgba(4,9,26,0.6)' : kind==='card' ? 'rgba(8,20,46,0.5)' : kind==='day' ? 'rgba(8,20,46,0.34)' : 'rgba(8,20,46,0.06)', u = (kind==='card'?'linear-gradient(90deg, rgba(6,16,38,0.5), transparent 45%, transparent 60%, rgba(6,16,38,0.45)), ':'')+'linear-gradient('+a+','+a+'), url("pics/'+p[0]+'.webp") ';
  if(kind!=='city') return u+'50% '+(kind==='card'?'84%':'100%')+' / cover no-repeat '+GROUND[p[0]];
  /* экран города: линия холмов стоит сразу под температурой, ниже рисунок уходит в ровный цвет */
  var g = p[1] ? '#0a1222' : GROUND[p[0]];
  return 'linear-gradient(to bottom, transparent calc(262px + var(--w)*0.24), '+g+' calc(262px + var(--w)*0.44)), '+u+'0 calc(262px - var(--w)*1.02) / 100% auto no-repeat '+g;
}
var LIGHT = ['', ['#cfe6ff','#f3f9ff'], ['#dde5ee','#f4f7fa'], ['#d0dfec','#f0f5f9'], ['#dfeaf6','#f7fafd'], ['#ddd6ee','#f5f2fa']];
/* фон экрана или карточки города в выбранной теме */
function bgOf(code, day, temp, kind){
  var g = wGroup(code);
  if(THEME==='land') return landBg(code, day, temp, kind);
  if(THEME==='night') return kind==='card' ? '#141519' : '#000';
  if(THEME==='light') return 'linear-gradient('+(kind==='card'?'105deg':'180deg')+','+(day?LIGHT[g][0]:'#d3daec')+','+LIGHT[g][1]+')';
  return kind==='day' ? dayBg(code) : skyBg(code, day);
}

/* ======== НАСТРОЙКИ ======== */
function drawSettings(){
  var c = cur || findCity(stGet('wx_last', null)) || allCities()[0], h = c && hitOf(c), w = h && curOf(h);
  var t = w ? T(w.temperature_2m) : '−5°', nm = c ? esc(c.name) : 'Казань', code = w ? w.weather_code : 71, day = w ? w.is_day===1 : true, tmp = w ? w.temperature_2m : -5, keep = THEME;
  var html = '<h2 class="sec">Тема</h2><div class="themes">'+THEMES.map(function(x){
    THEME = x.id; var bg = bgOf(code, x.id==='night' ? false : day, tmp, x.id==='land' ? 'card' : 'city'); THEME = keep;
    return '<button class="th'+(x.id===keep?' on':'')+'" data-theme-id="'+x.id+'" aria-pressed="'+(x.id===keep)+'"><span class="th-p" data-theme="'+x.id+'" style="background:'+esc(bg)+'"><i>'+nm+'</i><b>'+t+'</b><u></u><u></u></span>'+
      '<span class="th-n">'+(x.id===keep?'✓ ':'')+x.name+'</span><span class="th-t">'+x.txt+'</span></button>';
  }).join('')+'</div>';
  html += '<h2 class="sec">Откуда прогноз</h2><div class="card">'+Object.keys(SOURCES).map(function(k, i){
    var s = SOURCES[k];
    return (i?'<div class="divider"></div>':'')+'<button class="opt" data-src="'+k+'" aria-pressed="'+(k===SRC)+'"><span class="rad'+(k===SRC?' on':'')+'"></span><span><b>'+s.name+'</b><small>'+s.txt+'</small></span></button>';
  }).join('')+'</div><button class="btn" id="toModels">Сверить прогнозы между собой ›</button>';
  html += '<h2 class="sec">Ещё</h2><div class="card"><button class="opt" id="animSw" aria-pressed="'+animOn+'"><span class="sw'+(animOn?' on':'')+'"></span><span><b>Живой фон</b><small>Снег, дождь и звёзды двигаются. Работает в темах «Небо» и «Пейзаж»</small></span></button></div>'+
    '<div class="foot">Погода: Open-Meteo. Место и дороги: OpenStreetMap, BigDataCloud, OSRM.<br>Рисунки: ChatGPT. Версия '+VERSION+'</div>';
  $('setBody').innerHTML = html;
}
$('setBody').addEventListener('click', function(e){
  var t = e.target.closest('[data-theme-id]'), s = e.target.closest('[data-src]');
  if(t){ THEME = t.getAttribute('data-theme-id'); stSet('wx_theme', THEME); applyTheme(); drawSettings(); if(wide()) drawList(); return; }
  if(s){
    SRC = s.getAttribute('data-src'); stSet('wx_src', SRC); drawSettings();
    toast('Прогноз: '+SOURCES[SRC].name); renderList(true); return;
  }
  if(e.target.closest('#animSw')){ animOn = !animOn; stSet('wx_anim', animOn); drawSettings(); return; }
  if(e.target.closest('#toModels')){ var c = cur || findCity(stGet('wx_last', null)) || allCities()[0]; if(c) go({v:'models', id:c.id}); }
});

/* ======== СВЕРКА ПРОГНОЗОВ ======== */
function agree(list){
  var a = list.filter(function(x){ return x!==null && x!==undefined; });
  if(a.length<2) return null;
  var hi = Math.max.apply(null,a), lo = Math.min.apply(null,a), s = Math.round(hi)-Math.round(lo);
  return {hi:hi, lo:lo, k:s<=3?0:s<=6?1:2};
}
var AGREE = [['ok','✓ сходятся'],['mid','≈ немного расходятся'],['bad','✕ спорят']];
function openModels(c){
  cur = c; showView('models'); if(wide()) drawList();
  $('modNavTitle').textContent = c.name;
  $('modBody').innerHTML = '<div class="loading">Спрашиваю четыре метеослужбы…</div>';
  fetchModels(c).then(function(d){
    if(view!=='models' || cur!==c) return;
    var D = d.daily, days = D.time.map(function(x, i){
      var mx = MODELS.map(function(m){ return D['temperature_2m_max_'+m[0]][i]; }), mm = MODELS.map(function(m){ return D['precipitation_sum_'+m[0]][i]; });
      return {date:x, mx:mx, mm:mm, a:agree(mx), wet:mm.filter(function(v){ return v>=0.3; }).length, n:mm.filter(function(v){ return v!==null && v!==undefined; }).length};
    });
    var first = days.filter(function(x){ return x.a && x.a.k>0; })[0], lead = 0;
    while(lead<days.length && days[lead].a && days[lead].a.k===0) lead++;
    var txt = lead===0 && first ? '' : 'Ближайшие '+lead+' '+plural(lead,'день','дня','дней')+' все службы говорят почти одно и то же — прогнозу можно верить. ';
    if(lead===1) txt = 'На сегодня все службы говорят почти одно и то же. ';
    if(first) txt += cap(dayFull(first.date, D.time[0]))+': мнения расходятся, днём от '+T(first.a.lo)+' до '+T(first.a.hi)+'.';
    $('modBody').innerHTML = '<div class="card sum">'+txt+'</div><div class="card mt"><div class="mr mh"><div>День</div>'+MODELS.map(function(m){ return '<div>'+m[1]+'</div>'; }).join('')+'</div>'+
      days.map(function(x){
        return '<div class="divider"></div><button class="mr" data-date="'+x.date+'"><div>'+dayShort(x.date, D.time[0])+'<small>'+dateRu(x.date,{day:'numeric',month:'short'}).replace('.','')+'</small></div>'+
          x.mx.map(function(v, k){ var w = x.mm[k]; return '<div>'+(v===null||v===undefined?'—':'<b>'+T(v)+'</b>')+'<small>'+(w>=0.3?(v<=0?'❄ ':'💧')+num(w):'')+'</small></div>'; }).join('')+
          (x.a?'<div class="ag '+AGREE[x.a.k][0]+'">'+AGREE[x.a.k][1]+(x.wet && x.wet<x.n?' · осадки обещают '+x.wet+' из '+x.n:x.wet?' · осадки обещают все':'')+'</div>':'<div class="ag">данные только одной службы</div>')+'</button>';
      }).join('')+'</div>'+
      '<div class="card sum"><b>Кто точнее в Казани.</b> Проверка за октябрь–декабрь 2026 по термометру аэропорта, средняя ошибка за 1 и за 5 суток:'+
      '<table class="acc"><tr><td>Смесь (Германия + Европа)</td><td>1,0°</td><td>1,7°</td></tr><tr><td>Германия</td><td>1,0°</td><td>1,8°</td></tr><tr><td>Европа</td><td>1,2°</td><td>1,8°</td></tr><tr><td>Британия</td><td>1,2°</td><td>2,2°</td></tr><tr><td>США</td><td>1,9°</td><td>2,5°</td></tr></table></div>'+
      '<button class="btn" id="toSrc">Выбрать источник ›</button><div class="foot">Цифры в таблице — самая высокая температура за день и осадки, мм.<br>Германия — DWD ICON, Европа — ECMWF, США — NOAA GFS, Британия — Met Office.</div>';
    $('toSrc').onclick = function(){ tab('set'); };
  }, function(){
    if(view==='models') $('modBody').innerHTML = '<div class="errbox">Службы не ответили. Проверьте интернет.<button class="btn" id="mRetry">Повторить</button></div>', $('mRetry').onclick = function(){ openModels(c); };
  });
}
$('modBody').addEventListener('click', function(e){ var b = e.target.closest('[data-date]'); if(b && cur) go({v:'day', id:cur.id, date:b.getAttribute('data-date')}); });

/* ======== ОКНА С ПОДРОБНОСТЯМИ ======== */
function normMm(el){ return 760*Math.pow(1-2.25577e-5*(el||0), 5.25588); }        /* обычное давление на этой высоте */
var INFO = {
  feels:{t:'Ощущается как', s:[['apparent_temperature','Ощущается'],['temperature_2m','На термометре']], f:T},
  wind: {t:'Ветер', s:[['wind_speed_10m','Ветер'],['wind_gusts_10m','Порывы']], f:function(v){ return Math.round(v)+' м/с'; }, zero:1},
  rain: {t:'Осадки', s:[['precipitation_probability','Вероятность осадков']], f:function(v){ return Math.round(v)+'%'; }, zero:1, top:100, bar:1},
  hum:  {t:'Влажность', s:[['relative_humidity_2m','Влажность']], f:function(v){ return Math.round(v)+'%'; }},
  press:{t:'Давление', s:[['surface_pressure','Давление']], m:0.75006, f:function(v){ return Math.round(v)+' мм'; }, span:6},
  uv:   {t:'Ультрафиолет', s:[['uv_index','УФ-индекс']], f:function(v){ return String(Math.round(v)); }, zero:1, top:6, bar:1},
  vis:  {t:'Видимость', s:[['visibility','Видимость']], m:0.001, f:function(v){ return (v>=10?Math.round(v):num(v))+' км'; }, zero:1}
};
function windWord(v){ return v<4?'слабый':v<8?'умеренный':v<14?'сильный':'очень сильный'; }
/* одна строка «что это значит для вас» */
function infoSay(key, d, ids){
  var h = d.hourly, I = INFO[key], v = ids.map(function(i){ return (h[I.s[0][0]][i]||0)*(I.m||1); }), hi = Math.max.apply(null,v), lo = Math.min.apply(null,v), at = function(x){ return h.time[ids[v.indexOf(x)]].slice(11,16); };
  if(key==='feels'){
    var dif = Math.round(ids.reduce(function(s,i){ return s+h.temperature_2m[i]-h.apparent_temperature[i]; },0)/ids.length);
    return 'Холоднее всего около '+at(lo)+': '+T(lo)+'. '+(dif>=2?'Из-за ветра и влажности кажется холоднее термометра в среднем на '+dif+'°.':dif<=-2?'Кажется теплее термометра в среднем на '+(-dif)+'°.':'Почти как на термометре.');
  }
  if(key==='wind'){ var g = ids.map(function(i){ return h.wind_gusts_10m[i]||0; }), gm = Math.max.apply(null,g); return 'Ветер '+windWord(hi)+'. Самые сильные порывы около '+h.time[ids[g.indexOf(gm)]].slice(11,16)+', до '+Math.round(gm)+' м/с. '+(gm>=15?'Уберите то, что может унести, и не ставьте машину под деревья.':'Опасными считают порывы от 15 м/с.'); }
  if(key==='rain'){
    var mm = ids.reduce(function(s,i){ return s+(h.precipitation[i]||0); },0), sp = wetSpans(d, ids[0], ids[ids.length-1]+1);
    return (sp.length ? cap(sp.slice(0,3).map(function(s){ return s.name+' с '+h.time[s.a].slice(11,16)+' до '+pad2((+h.time[s.b].slice(11,13)+1)%24)+':00'; }).join(', '))+'. ' : 'Заметных осадков не ожидается. ')+'Всего '+num(mm)+' мм воды'+(mm>=0.5 && h.temperature_2m[ids[v.indexOf(hi)]]<=0?' — это около '+Math.round(mm)+' см свежего снега':'')+'.';
  }
  if(key==='hum') return hi>=90?'Сыро: возможны туман и изморозь.':lo<35?'Воздух сухой.':'Обычная влажность.';
  if(key==='press'){ var ch = Math.round(v[v.length-1]-v[0]), nr = Math.round(normMm(d.elevation)); return 'Обычное для этой высоты — около '+nr+' мм. За это время '+(Math.abs(ch)<2?'почти не изменится.':(ch>0?'вырастет':'упадёт')+' на '+Math.abs(ch)+' мм'+(Math.abs(ch)>=8?' — это резкий скачок.':', плавно.')); }
  if(key==='uv') return hi<3?'Защита от солнца не нужна.':'Сильнее всего около '+at(hi)+', уровень '+uvText(Math.round(hi))+'. '+(hi>=6?'Нужны крем, кепка и тень в середине дня.':'При долгой прогулке пригодится крем.');
  if(key==='vis') return lo<1?'Около '+at(lo)+' видно меньше километра — за рулём опасно.':lo<4?'Около '+at(lo)+' видимость падает до '+I.f(lo)+': в дороге включите противотуманные фары.':'Для дороги видимость хорошая.';
  return '';
}
function openInfo(key, d, ids, name){
  if(key==='sun') return sunInfo(d);
  if(key==='air') return airInfo();
  if(key==='sea') return seaInfo();
  var I = INFO[key], h = d.hourly;
  if(!I || !h[I.s[0][0]]) return toast('Эти данные появятся после обновления');
  sheet('<h3>'+I.t+'</h3><p class="sub">'+esc(name)+'</p>'+legend(I)+'<div class="readout" id="iro"></div><div id="ibox"></div><p>'+infoSay(key, d, ids)+'</p>', 'Понятно');
  plot($('ibox'), $('iro'), ids.map(function(i){ return h.time[i]; }), I.s.map(function(s){ return ids.map(function(i){ var v = h[s[0]][i]; return v===null||v===undefined?null:v*(I.m||1); }); }), I);
}
function legend(I){ return I.s.length<2 ? '' : '<div class="leg2">'+I.s.map(function(s, k){ return '<span><i class="k'+k+'"></i>'+s[1]+'</span>'; }).join('')+'</div>'; }

/* общий график окна: одна ось, до двух линий или столбики */
function plot(box, ro, times, S, I){
  var W = Math.max(260, box.clientWidth), H = 176, A = 24, E = 146, L = 16, R = 16, n = times.length, step = (W-L-R)/n, all = [], g = '';
  S.forEach(function(s){ s.forEach(function(v){ if(v!==null) all.push(v); }); });
  if(n<2 || !all.length){ box.innerHTML = '<p>Нет данных по часам.</p>'; return; }
  var hi = Math.max.apply(null,all), lo = Math.min.apply(null,all);
  if(I.zero){ lo = 0; hi = Math.max(hi, I.top||4); } else { var need = (I.span||5)-(hi-lo); if(need>0){ hi += need/2; lo -= need/2; } }
  function X(k){ return L+step*(k+0.5); }
  function Y(v){ return E-6-(v-lo)/(hi-lo)*(E-6-A); }
  times.forEach(function(t, k){ if(+t.slice(11,13)%6===0) g += '<line class="gl" x1="'+X(k)+'" x2="'+X(k)+'" y1="'+(A-8)+'" y2="'+E+'"/><text x="'+Math.max(L+16,Math.min(W-R-16,X(k)))+'" y="'+(H-10)+'" text-anchor="middle">'+t.slice(11,16)+'</text>'; });
  g += '<line class="ax" x1="'+L+'" x2="'+(W-R)+'" y1="'+E+'" y2="'+E+'"/>';
  function lab(k, v, up){ return '<text class="v" x="'+Math.max(L+18,Math.min(W-R-18,X(k)))+'" y="'+(Y(v)+(up?-9:18))+'" text-anchor="middle">'+I.f(v)+'</text>'; }
  for(var s=S.length-1;s>=0;s--){
    var v = S[s], path = '';
    if(I.bar) v.forEach(function(x, k){ if(!x) return; var bh = Math.max(2, E-Y(x)), bw = Math.min(step-2, 24), r = Math.min(4, bw/2, bh); g += '<path class="pb" d="M'+(X(k)-bw/2)+' '+E+'v'+-(bh-r)+'q0 '+-r+' '+r+' '+-r+'h'+(bw-2*r)+'q'+r+' 0 '+r+' '+r+'v'+(bh-r)+'z"/>'; });
    else { v.forEach(function(x, k){ if(x!==null) path += (path?'L':'M')+X(k).toFixed(1)+' '+Y(x).toFixed(1); }); g += '<path class="l'+s+'" d="'+path+'"/>'; }
  }
  var f = S[0].map(function(x){ return x===null?-Infinity:x; }), mx = Math.max.apply(null,f), mn = Math.min.apply(null,S[0].filter(function(x){ return x!==null; }));
  if(mx>0 || !I.zero) g += lab(f.indexOf(mx), mx, true);
  if(!I.zero && S.length<2 && I.f(mx)!==I.f(mn)) g += lab(S[0].indexOf(mn), mn, false);
  box.innerHTML = '<svg class="chart" width="'+W+'" height="'+H+'" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="'+I.t+': от '+I.f(mn)+' до '+I.f(mx)+'">'+g+'<line class="cl" y1="'+(A-8)+'" y2="'+E+'"/></svg>';
  var svg = box.firstChild, line = svg.querySelector('.cl');
  function pick(k){
    k = Math.max(0, Math.min(n-1, k)); line.setAttribute('x1', X(k)); line.setAttribute('x2', X(k));
    ro.innerHTML = '<b>'+times[k].slice(11,16)+'</b>'+S.map(function(v, s){ return ' · '+(S.length>1?I.s[s][1].toLowerCase()+' ':'')+(v[k]===null?'—':I.f(v[k])); }).join('');
  }
  pick(0);
  ['pointerdown','pointermove'].forEach(function(ev){ svg.addEventListener(ev, function(e){ pick(Math.floor((e.clientX-svg.getBoundingClientRect().left-L)/step)); }); });
}
function rowsHtml(rows){ return '<table class="acc">'+rows.map(function(r){ return '<tr>'+r.map(function(x){ return '<td>'+x+'</td>'; }).join('')+'</tr>'; }).join('')+'</table>'; }
function mins(iso){ return +iso.slice(11,13)*60+(+iso.slice(14,16)); }
function sunInfo(d){
  var D = d.daily, t0 = Math.max(0, todayIdx(d)), len = function(i){ return mins(D.sunset[i])-mins(D.sunrise[i]); }, n = D.time.length-1, ch = len(n)-len(t0);
  sheet('<h3>Солнце</h3><p>Сегодня светло '+fmtDur(len(t0))+'. К '+dateRu(D.time[n],{day:'numeric',month:'long'})+' день станет '+(ch>=0?'длиннее':'короче')+' на '+Math.abs(ch)+' мин.</p>'+
    rowsHtml([['','Восход','Закат']].concat(D.time.slice(t0).map(function(x, k){ var i = k+t0; return [dayShort(x, D.time[t0])+' '+(k?+x.slice(8,10):''), hm(D.sunrise[i]), hm(D.sunset[i])]; }))), 'Понятно');
}
function seaInfo(){
  fetchMarine(cur).then(function(m){
    if(!m) return; var D = m.daily;
    sheet('<h3>Море по дням</h3><p class="sub">'+esc(cur.name)+'</p>'+rowsHtml([['','Вода','Волны до']].concat(D.time.map(function(x, i){ var t = D.sea_surface_temperature_max[i], w = D.wave_height_max[i]; return [dayShort(x, D.time[0])+' '+(i?+x.slice(8,10):''), t===null?'—':num(t)+'°', w===null?'—':num(w)+' м']; })))+
      '<p>Купаться комфортно от +22°. Волны выше 0,8 м уже опасны для детей.</p>', 'Понятно');
  });
}
function airInfo(){
  fetchAir(cur).then(function(a){
    if(!a || !a.hourly) return; var n = nowIso({utc_offset_seconds:a.off}).slice(0,13)+':00', i0 = Math.max(0, a.hourly.time.indexOf(n)), t = a.hourly.time.slice(i0, i0+24), v = a.hourly.european_aqi.slice(i0, i0+24), I = {t:'Индекс воздуха', s:[['x','Индекс']], f:function(x){ return String(Math.round(x)); }, zero:1, top:40, bar:1};
    sheet('<h3>Воздух</h3><p class="sub">'+esc(cur.name)+'</p><div class="readout" id="iro"></div><div id="ibox"></div><p>До 20 — чистый, до 40 — хороший, до 60 — средний, выше — плохой: окна лучше закрыть.</p>', 'Понятно');
    plot($('ibox'), $('iro'), t, [v], I);
  });
}

/* ======== СРАВНЕНИЕ ГОРОДОВ: один день, все города ======== */
var cmpDay = 0;
function renderCompare(){
  var list = allCities(), body = $('cmpBody');
  if(!list.length){ $('cmpChips').innerHTML = ''; body.innerHTML = '<div class="hint">Сначала добавьте города в список.</div>'; return; }
  function draw(err){
    var any = list.map(hitOf).filter(Boolean)[0];
    if(!any){ body.innerHTML = '<div class="loading">'+(err?'Нет связи':'Загрузка…')+'</div>'; return; }
    var t0 = todayIdx(any.data), days = any.data.daily.time.slice(t0); cmpDay = Math.min(cmpDay, days.length-1);
    var date = days[cmpDay], sx = $('cmpChips').scrollLeft;
    $('cmpChips').innerHTML = chipsHtml(days, date); $('cmpChips').scrollLeft = sx;
    body.innerHTML = '<div class="card">'+list.map(function(c, n){
      var h = hitOf(c), d = h && h.data, i = d ? d.daily.time.indexOf(date) : -1;
      if(i<0) return (n?'<div class="divider"></div>':'')+'<div class="cr"><div><b>'+esc(c.name)+'</b><small>'+(err?'нет связи':'загрузка…')+'</small></div></div>';
      var p = d.daily.precipitation_probability_max[i]||0, code = repCode(d,i);
      return (n?'<div class="divider"></div>':'')+'<button class="cr" data-id="'+esc(c.id)+'" data-date="'+date+'"><div><b>'+esc(c.name)+'</b><small>'+wDesc(code)+(p>=20?' · осадки '+p+'%':'')+'</small></div><span class="di">'+wIcon(code)+'</span><span class="ct">'+T(d.daily.temperature_2m_max[i])+'<small>'+T(d.daily.temperature_2m_min[i])+'</small></span><span class="dchev">›</span></button>';
    }).join('')+'</div><div class="foot">Выберите день сверху. Нажмите на город, чтобы открыть его по часам.</div>';
  }
  draw(); loadMany(list).then(function(){ saveCache(keepIds()); if(view==='compare') draw(); }, function(){ if(view==='compare') draw(true); });
}
function chipsHtml(days, date){
  return days.map(function(x, k){ return '<button class="chip'+(x===date?' on':'')+'" data-k="'+k+'" data-date="'+x+'">'+(k?cap(dateRu(x,{weekday:'short'}).replace('.','')):'Сег.')+'<b>'+(+x.slice(8,10))+'</b></button>'; }).join('');
}
$('cmpChips').addEventListener('click', function(e){ var b = e.target.closest('.chip'); if(b){ cmpDay = +b.getAttribute('data-k'); renderCompare(); } });
$('cmpBody').addEventListener('click', function(e){ var c = e.target.closest('.cr[data-id]'); if(c) go({v:'day', id:c.getAttribute('data-id'), date:c.getAttribute('data-date')}); });
