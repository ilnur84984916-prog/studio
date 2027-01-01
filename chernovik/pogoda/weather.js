'use strict';
/* Данные и расчёты: без рисования экранов. */

/* ---- хранилище (с запасным вариантом в памяти) ---- */
var memStore = {};
function stGet(k, fb){
  try { var v = localStorage.getItem(k); if(v!==null) return JSON.parse(v); } catch(e){}
  return (k in memStore) ? memStore[k] : fb;
}
function stSet(k, v){
  memStore[k] = v;
  try { localStorage.setItem(k, JSON.stringify(v)); } catch(e){}
}

/* ---- коды погоды WMO: [название, значок, группа] 1 ясно, 2 облака, 3 дождь, 4 снег, 5 гроза ---- */
var WMO = {
  0:['Ясно','☀️',1], 1:['Малооблачно','🌤️',1], 2:['Переменная облачность','⛅',1], 3:['Пасмурно','☁️',2],
  45:['Туман','🌫️',2], 48:['Туман с изморозью','🌫️',2],
  51:['Слабая морось','🌦️',3], 53:['Морось','🌦️',3], 55:['Сильная морось','🌧️',3],
  56:['Ледяная морось','🌧️',3], 57:['Сильная ледяная морось','🌧️',3],
  61:['Небольшой дождь','🌧️',3], 63:['Дождь','🌧️',3], 65:['Сильный дождь','🌧️',3],
  66:['Ледяной дождь','🌧️',3], 67:['Сильный ледяной дождь','🌧️',3],
  71:['Небольшой снег','🌨️',4], 73:['Снег','🌨️',4], 75:['Сильный снег','❄️',4], 77:['Снежная крупа','🌨️',4],
  80:['Небольшой ливень','🌦️',3], 81:['Ливень','🌧️',3], 82:['Сильный ливень','🌧️',3],
  85:['Снегопад','🌨️',4], 86:['Сильный снегопад','❄️',4],
  95:['Гроза','⛈️',5], 96:['Гроза с градом','⛈️',5], 99:['Сильная гроза с градом','⛈️',5]
};
var ICY = {56:1, 57:1, 66:1, 67:1};
function wOf(c){ return WMO[c] || ['—','🌡️',2]; }
function wDesc(c){ return wOf(c)[0]; }
function wGroup(c){ return wOf(c)[2]; }
function wIcon(c, night){
  if(night){
    if(c===0 || c===1) return '🌙';
    if(c===2) return '<span class="moonc">🌙<i>☁️</i></span>';
    if(c===51 || c===53 || c===80) return '🌧️';
  }
  return wOf(c)[1];
}

/* ---- мелочи ---- */
function pad2(n){ return (n<10?'0':'')+n; }
function cap(s){ return s.charAt(0).toUpperCase()+s.slice(1); }
function esc(s){ return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }
function T(x){ if(x===null || x===undefined || isNaN(x)) return '—'; var r = Math.round(x); return (r<0?'−':'')+Math.abs(r)+'°'; }
function num(x){ return String(Math.round(x*10)/10).replace('.',','); }
function hm(iso){ return iso ? iso.slice(11,16) : '—'; }
function windDir(deg){ return ['С','СВ','В','ЮВ','Ю','ЮЗ','З','СЗ'][Math.round(deg/45)%8]; }
function uvText(u){ return u>=11?'экстремальный':u>=8?'очень высокий':u>=6?'высокий':u>=3?'умеренный':'низкий'; }
function plural(n, a, b, c){ var m=Math.abs(n)%100, k=m%10; return (m>10&&m<20)?c:k===1?a:(k>1&&k<5)?b:c; }
function dateRu(iso, opt){ return new Date(iso.slice(0,10)+'T12:00').toLocaleDateString('ru-RU', opt); }
function dayShort(iso, today){ return iso===today ? 'Сегодня' : cap(dateRu(iso,{weekday:'short'}).replace('.','')); }
function dayFull(iso, today){
  var d = dateRu(iso,{day:'numeric',month:'long'});
  return (iso===today ? 'Сегодня' : cap(dateRu(iso,{weekday:'long'}))) + ', ' + d;
}
function fmtDur(min){ var h=Math.floor(min/60), m=Math.round(min%60); return ((h?h+' ч ':'')+(m?m+' мин':'')).trim() || '0 мин'; }
function km(aLat, aLon, bLat, bLon){
  var r=Math.PI/180, x = Math.pow(Math.sin((bLat-aLat)*r/2),2) + Math.cos(aLat*r)*Math.cos(bLat*r)*Math.pow(Math.sin((bLon-aLon)*r/2),2);
  return 12742*Math.atan2(Math.sqrt(x), Math.sqrt(1-x));
}

/* цвет по самой температуре: мороз синий, жара красная */
var TC = [[-30,122,111,240],[-12,86,140,245],[0,90,200,250],[10,120,215,140],[20,255,214,10],[28,255,149,0],[36,255,69,48]];
function tColor(t){
  if(t<=TC[0][0]) return 'rgb('+TC[0].slice(1).join(',')+')';
  for(var i=1;i<TC.length;i++) if(t<=TC[i][0]){
    var a=TC[i-1], b=TC[i], f=(t-a[0])/(b[0]-a[0]);
    return 'rgb('+[1,2,3].map(function(k){ return Math.round(a[k]+(b[k]-a[k])*f); }).join(',')+')';
  }
  return 'rgb('+TC[TC.length-1].slice(1).join(',')+')';
}

/* ---- запросы ---- */
function getJson(url, ms, tries){
  var ctrl = new AbortController(), t = setTimeout(function(){ ctrl.abort(); }, ms||12000);
  return fetch(url, {signal:ctrl.signal}).then(function(r){
    if(!r.ok){ var e = new Error('ответ '+r.status); e.status = r.status; throw e; }
    return r.json();
  }).then(function(j){ clearTimeout(t); return j; }, function(e){
    clearTimeout(t);
    if(tries && navigator.onLine!==false && (!e.status || e.status===429 || e.status>=500))
      return new Promise(function(ok){ setTimeout(ok, 1500); }).then(function(){ return getJson(url, ms, tries-1); });
    throw e;
  });
}

var FC = 'https://api.open-meteo.com/v1/forecast';
function apiUrl(list){
  return FC+'?latitude='+list.map(function(c){ return c.lat.toFixed(4); }).join(',')+'&longitude='+list.map(function(c){ return c.lon.toFixed(4); }).join(',')+
    '&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,wind_speed_10m,wind_gusts_10m,wind_direction_10m,surface_pressure,uv_index,visibility'+
    '&hourly=temperature_2m,apparent_temperature,weather_code,precipitation_probability,precipitation,wind_speed_10m,wind_gusts_10m,is_day,relative_humidity_2m,surface_pressure,visibility,uv_index'+
    '&daily=weather_code,temperature_2m_max,temperature_2m_min,apparent_temperature_max,apparent_temperature_min,sunrise,sunset,uv_index_max,precipitation_probability_max,precipitation_sum,snowfall_sum,wind_speed_10m_max,wind_gusts_10m_max,wind_direction_10m_dominant,relative_humidity_2m_mean'+
    '&minutely_15=precipitation&forecast_minutely_15=12&wind_speed_unit=ms&timezone=auto&forecast_days=10';
}

/* ---- откуда прогноз: основа — Open-Meteo «лучшая модель для места», поверх — выбранная служба ---- */
var SOURCES = {
  mix:  {name:'Смесь (советую)', model:'ecmwf_ifs025', txt:'Среднее Германии и Европы. В Казани на 3–5 дней вперёд ошибается меньше остальных'},
  icon: {name:'Германия', model:'icon_seamless', txt:'Метеослужба DWD. Из отдельных служб в Казани точнее всех на завтра'},
  ecmwf:{name:'Европа', model:'ecmwf_ifs025', txt:'Центр ECMWF, на нём держится большинство прогнозов мира'},
  gfs:  {name:'США', model:'gfs_seamless', txt:'Служба NOAA. В Казани ошибается чаще остальных трёх'}
};
var SRC = stGet('wx_src', 'mix'); if(!SOURCES[SRC]) SRC = 'mix';
var TEMPS = ['temperature_2m','apparent_temperature','temperature_2m_max','temperature_2m_min','apparent_temperature_max','apparent_temperature_min'];
function at(list){ return '?latitude='+list.map(function(c){ return c.lat.toFixed(4); }).join(',')+'&longitude='+list.map(function(c){ return c.lon.toFixed(4); }).join(','); }
function overUrl(list, src){
  return FC+at(list)+'&hourly=temperature_2m,apparent_temperature'+(src==='mix'?'':',weather_code,precipitation_probability,precipitation,wind_speed_10m,wind_gusts_10m')+
    '&daily=temperature_2m_max,temperature_2m_min,apparent_temperature_max,apparent_temperature_min'+(src==='mix'?'':',precipitation_probability_max,precipitation_sum,snowfall_sum,wind_speed_10m_max,wind_gusts_10m_max,wind_direction_10m_dominant')+
    '&models='+SOURCES[src].model+'&wind_speed_unit=ms&timezone=auto&forecast_days=10';
}
/* накладывает прогноз службы на основу; чего у службы нет (дальние дни) — остаётся из основы */
function overlay(d, o, mix){
  var i = d.hourly.time.indexOf(d.current.time.slice(0,13)+':00'), F = ['temperature_2m','apparent_temperature','wind_speed_10m','wind_gusts_10m'], was = F.map(function(k){ return d.hourly[k][i]; });
  ['hourly','daily'].forEach(function(part){
    var A = d[part], B = o[part];
    Object.keys(B).forEach(function(k){
      if(k==='time' || !A[k]) return;
      B[k].forEach(function(v, n){
        if(v===null || v===undefined || A.time[n]!==B.time[n]) return;
        A[k][n] = mix && TEMPS.indexOf(k)>-1 && A[k][n]!==null ? (A[k][n]+v)/2 : v;
      });
    });
  });
  if(i<0) return;
  F.forEach(function(k, n){ var x = d.current[k]+d.hourly[k][i]-was[n]; if(!isNaN(x)) d.current[k] = n>1 ? Math.max(0,x) : x; });
  if(!mix) d.current.weather_code = d.hourly.weather_code[i];
}
/* ---- четыре службы рядом ---- */
var MODELS = [['icon_seamless','Герм.'],['ecmwf_ifs025','Европа'],['gfs_seamless','США'],['ukmo_seamless','Брит.']], modCache = {};
function fetchModels(c){
  var k = posKey(c), h = modCache[k];
  if(h && Date.now()-h.ts < 30*60*1000) return Promise.resolve(h.data);
  return getJson(FC+at([c])+'&daily=temperature_2m_max,precipitation_sum&models='+MODELS.map(function(m){ return m[0]; }).join(',')+'&timezone=auto&forecast_days=10', 12000, 1)
    .then(function(d){ modCache[k] = {data:d, ts:Date.now()}; return d; });
}

/* погода хранится в телефоне вместе с настоящим временем получения */
var FRESH = 10*60*1000;
var cache = stGet('wx_data_v4', {});
var flying = {};
function posKey(c){ return c.lat.toFixed(2)+','+c.lon.toFixed(2); }
function hitOf(c){
  var h = cache[c.id];
  return (h && h.pos===posKey(c) && h.data && h.data.daily && todayIdx(h.data)>-1) ? h : null;
}
function isFresh(c){ var h = hitOf(c); return !!h && h.src===SRC && Date.now()-h.ts < FRESH; }
function saveCache(keep){
  Object.keys(cache).forEach(function(id){ if(keep.indexOf(id)<0) delete cache[id]; });
  stSet('wx_data_v4', cache);
}
/* один запрос сразу на все города, которым пора обновиться */
function loadMany(list, force){
  var need = list.filter(function(c){ return force || !isFresh(c); });
  var ask = need.filter(function(c){ return !flying[c.id+posKey(c)]; });
  if(ask.length){
    var src = SRC, p = Promise.all([getJson(apiUrl(ask), 12000, 1), getJson(overUrl(ask, src), 6000, 0).catch(function(){ return null; })]).then(function(r){
      var arr = [].concat(r[0]), ov = r[1] ? [].concat(r[1]) : [];
      ask.forEach(function(c, i){
        if(!arr[i] || !arr[i].daily) return;
        var ok = !!(ov[i] && ov[i].hourly); if(ok) overlay(arr[i], ov[i], src==='mix');
        cache[c.id] = {data:arr[i], ts:Date.now(), pos:posKey(c), src:src, used:ok?src:'auto'};
      });
    });
    ask.forEach(function(c){
      var k = c.id+posKey(c);
      flying[k] = p; p.then(function(){ delete flying[k]; }, function(){ delete flying[k]; });
    });
  }
  return Promise.all(need.map(function(c){ return flying[c.id+posKey(c)]; }));
}

/* ---- «сейчас» в городе: по его часам, даже если данные получены давно ---- */
function nowIso(d){ return new Date(Date.now()+d.utc_offset_seconds*1000).toISOString().slice(0,16); }
function hourIdx(d){ return d.hourly.time.indexOf(nowIso(d).slice(0,13)+':00'); }
function todayIdx(d){ return d.daily.time.indexOf(nowIso(d).slice(0,10)); }
function curOf(hit){
  var d = hit.data, i = hourIdx(d);
  if(Date.now()-hit.ts < 60*60*1000 || i<0) return d.current;
  var c = {}, k; for(k in d.current) c[k] = d.current[k];
  ['temperature_2m','apparent_temperature','weather_code','wind_speed_10m','wind_gusts_10m','is_day','relative_humidity_2m','surface_pressure','visibility'].forEach(function(n){ if(d.hourly[n]) c[n] = d.hourly[n][i]; });
  return c;
}

/* ---- какая погода у дня: по часам 8–20 ---- */
function repCode(d, i){
  var date = d.daily.time[i], dry = [], wet = [], fog = 0;
  d.hourly.time.forEach(function(t, k){
    if(t.slice(0,10)!==date) return;
    var h = +t.slice(11,13), c = d.hourly.weather_code[k];
    if(h<8 || h>20 || c===null) return;
    if(c>=51) wet.push(c); else { if(c>=45) fog++; dry.push(c>3?3:c); }
  });
  if(!dry.length && !wet.length) return d.daily.weather_code[i];
  if(wet.length>=2 || !dry.length){
    var cnt = {}, best = wet[0];
    wet.forEach(function(c){ cnt[c] = (cnt[c]||0)+1; });
    wet.forEach(function(c){ if(cnt[c]>cnt[best] || (cnt[c]===cnt[best] && c<best)) best = c; });
    return best;
  }
  if(fog > dry.length/2) return 45;
  /* середина ряда «ясно … пасмурно», а не самый частый час: 8 солнечных часов из 13 — день солнечный */
  dry.sort(function(a,b){ return a-b; });
  return dry[Math.floor((dry.length-1)/2)];
}

/* ---- осадки промежутками ---- */
function wetKind(h, i){
  var c = h.weather_code[i], p = h.precipitation_probability[i], mm = h.precipitation[i]||0;
  if(!((c>=51 && (p===null || p>=30)) || (p>=55 && mm>=0.1))) return '';
  var g = wGroup(c);
  if(g===5) return 'гроза';
  if(g===4 || (c<51 && h.temperature_2m[i]<=0.5)) return 'снег';
  return ICY[c] ? 'ледяной дождь' : 'дождь';
}
function wetSpans(d, from, to){
  var out = [], s = null, h = d.hourly;
  for(var i=from;i<to && i<h.time.length;i++){
    var k = wetKind(h, i);
    if(!k) continue;
    if(s && i-s.b<=2){ s.b = i; } else { s = {a:i, b:i, kinds:{}, mm:0, top:0}; out.push(s); }
    s.kinds[k] = 1; s.mm += h.precipitation[i]||0; s.top = Math.max(s.top, h.precipitation[i]||0);
  }
  out.forEach(function(s){
    var k = s.kinds;
    if(k['гроза']) s.name = 'дождь с грозой';
    else if(k['ледяной дождь']) s.name = 'ледяной дождь';
    else if(k['снег'] && k['дождь']) s.name = 'снег с дождём';
    else {
      var snow = !!k['снег'];
      s.name = (s.top>=(snow?1:2.5) ? 'сильный ' : s.top<0.3 ? 'небольшой ' : '') + (snow?'снег':'дождь');
    }
  });
  return out;
}
/* ---- что надеть: по самому холодному «ощущается» за ближайшие 12 часов ---- */
function wear(hit){
  var h = hit.data.hourly, i0 = hourIdx(hit.data); if(i0<0) return '';
  var t = Math.min.apply(null, h.apparent_temperature.slice(i0, i0+12)), sp = wetSpans(hit.data, i0, i0+12), n = sp.map(function(s){ return s.name; }).join(' ');
  var a = t<=-25 ? 'Самое тёплое, лицо закрыть' : t<=-12 ? 'Зимняя куртка, шапка, варежки' : t<=-2 ? 'Зимняя куртка и шапка' : t<=7 ? 'Тёплая куртка' : t<=14 ? 'Лёгкая куртка' : t<=19 ? 'Кофта или рубашка' : 'Лёгкая одежда';
  return a+(/дожд/.test(n) ? ', зонт' : '')+(/ледян/.test(n) ? ', нескользкая обувь' : '')+'.';
}

/* ---- сводка словами на ближайшие сутки ---- */
function summary(hit){
  var d = hit.data, h = d.hourly, i0 = hourIdx(d), di = todayIdx(d);
  if(i0<0 || di<0) return {text:'', warn:[]};
  var base = d.daily.time[di], end = Math.min(i0+24, h.time.length), parts = [], warn = [];
  var spans = wetSpans(d, i0, end);
  if(!spans.length) parts.push('В ближайшие сутки без осадков.');
  spans.slice(0,2).forEach(function(s){
    var tillEnd = s.b>=end-1, e = h.time[s.b+1]||'', da = h.time[s.a].slice(0,10), de = e.slice(0,10), from = s.a===i0 ? base : da;
    var to = tillEnd ? ', надолго' : ' до '+e.slice(11,16)+(de!==from ? ' завтра' : '');
    if(s.a===i0) parts.push('Сейчас '+s.name+to+'.');
    else parts.push(cap(s.name)+(da===base?' сегодня':' завтра')+' с '+h.time[s.a].slice(11,16)+to+'.');
  });
  var mx = d.daily.temperature_2m_max, mn = d.daily.temperature_2m_min, hour = +h.time[i0].slice(11,13);
  var night = Math.min.apply(null, h.temperature_2m.slice(i0, Math.min(i0+(hour<8?24+8-hour:32-hour), h.time.length)));
  if(hour<15) parts.push('Днём до '+T(mx[di])+', ночью '+T(night)+'.');
  else parts.push('Ночью '+T(night)+(di+1<mx.length ? ', завтра днём '+T(mx[di+1]) : '')+'.');
  if(di+1<mx.length){
    var dt = Math.round(mx[di+1])-Math.round(mx[di]);
    if(Math.abs(dt)>=4) parts.push('Завтра '+(dt>0?'теплее':'холоднее')+' на '+Math.abs(dt)+'°.');
  }
  var gust = 0, gi = i0, ice = false, fog = false, low = 99, high = -99, wetWarm = false;
  for(var i=i0;i<end;i++){
    var t = h.temperature_2m[i], c = h.weather_code[i];
    if(h.wind_gusts_10m[i]>gust){ gust = h.wind_gusts_10m[i]; gi = i; }
    if(ICY[c]) ice = true;
    if((h.precipitation[i]||0)>=0.1 && t>0) wetWarm = true;
    if(wetWarm && t<=-1) ice = true;
    if((c===45 || c===48) && i<i0+14) fog = true;
    low = Math.min(low, t); high = Math.max(high, t);
  }
  if(ice) warn.push('🧊 Возможен гололёд.');
  if(gust>=15) warn.push('💨 Порывы ветра до '+Math.round(gust)+' м/с, сильнее всего около '+h.time[gi].slice(11,16)+'.');
  if(fog) warn.push('🌫️ Ожидается туман.');
  if(low<=-25) warn.push('🥶 Сильный мороз: до '+T(low)+'.');
  if(high>=32) warn.push('🥵 Жара: до '+T(high)+'.');
  return {text:parts.join(' '), warn:warn};
}

/* ---- осадки на 2 часа по 15 минут ---- */
function rain2h(d){
  var m = d.minutely_15; if(!m || !m.time) return null;
  var n = nowIso(d), s = 0;
  while(s<m.time.length && m.time[s] <= n) s++;
  s = Math.max(0, s-1);
  var v = m.precipitation.slice(s, s+8), t = m.time.slice(s, s+8);
  if(v.length<4 || m.time[m.time.length-1] < n) return null;
  var i = hourIdx(d), snow = i>-1 && (wGroup(d.hourly.weather_code[i])===4 || d.hourly.temperature_2m[i]<=0.5);
  var a = -1, b = -1; v.forEach(function(x,k){ if((x||0)>=0.05){ if(a<0) a = k; b = k; } });
  return {v:v.map(function(x){ return x||0; }), t:t.map(function(x){ return x.slice(11,16); }), a:a, b:b, name:snow?'Снег':'Дождь'};
}

/* ---- сад: летом полив и заморозки, зимой — снег и мороз ---- */
var gardenCache = {};
function fetchGarden(c){
  var k = posKey(c), hit = gardenCache[k];
  if(hit && Date.now()-hit.ts < 30*60*1000) return Promise.resolve(hit.data);
  return getJson(FC+'?latitude='+c.lat+'&longitude='+c.lon+'&daily=temperature_2m_min,temperature_2m_max,precipitation_sum,snowfall_sum&past_days=7&forecast_days=4&timezone=auto', 12000, 1)
    .then(function(d){ gardenCache[k] = {data:d, ts:Date.now()}; return d; });
}
function sumOf(a, from, to){ var s = 0; for(var i=from;i<to && i<a.length;i++) s += a[i]||0; return s; }
function gardenItems(g){
  var D = g.daily, n = D.time.length, out = [], lo = 99, loDay = '', hi = -99, avg = 0, i;
  for(i=0;i<n;i++) avg += (D.temperature_2m_min[i]+D.temperature_2m_max[i])/2/n;
  for(i=7;i<n;i++){
    if(D.temperature_2m_min[i]<lo){ lo = D.temperature_2m_min[i]; loDay = D.time[i]; }
    hi = Math.max(hi, D.temperature_2m_max[i]);
  }
  var day = loDay ? dateRu(loDay,{weekday:'long',day:'numeric',month:'long'}) : '';
  if(avg<3){
    var was = Math.round(sumOf(D.snowfall_sum,0,7)), will = Math.round(sumOf(D.snowfall_sum,7,n));
    out.push(['❄️','Сад спит — поливать и укрывать рассаду сейчас не нужно.']);
    if(was>=10 || will>=8) out.push(['🏔️',(was>=10?'За неделю выпало около '+was+' см снега':'')+(was>=10&&will>=8?', ещё ':'')+(will>=8?(was>=10?'':'В ближайшие дни выпадет ')+'около '+will+' см':'')+'. Стряхните снег с теплицы и веток.', 1]);
    if(lo<=-20) out.push(['🥶','Мороз до '+T(lo)+' ('+day+') — проверьте, укрыты ли розы и молодые посадки.', 1]);
    if(hi>=2 && was>=5) out.push(['💧','Оттепель до '+T(hi)+': мокрый снег тяжёлый, уберите его с крыши теплицы.', 1]);
    return out;
  }
  if(lo<=2) out.push(['🥶','<b>Возможны заморозки</b> — '+day+', до '+T(lo)+'. Укройте теплицу и рассаду.', 1]);
  var past = sumOf(D.precipitation_sum,0,7), next = sumOf(D.precipitation_sum,7,n);
  out.push(['💧', next>=10 ? 'В ближайшие дни ожидается около '+Math.round(next)+' мм дождя — полив можно отложить.'
    : past>=15 ? 'За неделю выпало около '+Math.round(past)+' мм — полив можно пропустить.'
    : past>=5 ? 'За неделю около '+Math.round(past)+' мм осадков — полив умеренный.'
    : 'За неделю почти без дождей ('+Math.round(past)+' мм) — земля сухая, нужен полив.']);
  if(D.temperature_2m_max[7]>=28) out.push(['🌡️','Сегодня до '+T(D.temperature_2m_max[7])+' — в теплице ещё жарче. Откройте форточки и двери.', 1]);
  return out;
}

/* ---- море ---- */
var marineCache = {};
function fetchMarine(c){
  var k = posKey(c), hit = marineCache[k];
  if(hit && Date.now()-hit.ts < 30*60*1000) return Promise.resolve(hit.data);
  return getJson('https://marine-api.open-meteo.com/v1/marine?latitude='+c.lat+'&longitude='+c.lon+
    '&current=sea_surface_temperature,wave_height&daily=wave_height_max,sea_surface_temperature_max&timezone=auto&forecast_days=10', 12000, 1)
  .then(function(d){
    var t = d.current && d.current.sea_surface_temperature;
    if(t===null || t===undefined) d = null;
    marineCache[k] = {data:d, ts:Date.now()};
    return d;
  }, function(e){
    if(e.status===400){ marineCache[k] = {data:null, ts:Date.now()}; }   /* точка на суше; сбой сети не запоминаем */
    return null;
  });
}
function swimVerdict(t, wave){
  var a = t>=25?'Вода тёплая — отлично для купания':t>=22?'Комфортно для купания':t>=19?'Прохладно, но купаться можно':t>=16?'Холодно — только закалённым':'Слишком холодно для купания';
  if(wave===null || wave===undefined) return a+'.';
  return a+', '+(wave<0.3?'море спокойное':wave<0.8?'небольшие волны':wave<1.5?'заметные волны — осторожнее с детьми':'сильные волны — купаться опасно')+'.';
}
function beachScore(wt, wv, d, i){
  var s = 10, pp = d.daily.precipitation_probability_max[i]||0, c = repCode(d,i), g = wGroup(c), a = d.daily.temperature_2m_max[i];
  s -= pp>=60?3:pp>=40?2:pp>=20?1:0;
  s -= (g===3||g===5)?2:c===3?1:0;
  s -= a<18?5:a<23?2:a<26?1:0;
  s -= wt<16?6:wt<20?4:wt<22?2:wt<24?1:0;
  if(wv!==null && wv!==undefined) s -= wv>=1.5?4:wv>=0.8?2:wv>=0.4?1:0;
  s = Math.max(1, Math.min(10, s));
  return {s:s, lbl:s>=8?'Отличный пляжный день':s>=6?'Хороший день для пляжа':s>=4?'Так себе — смотрите по погоде':'Не пляжный день'};
}

/* ---- воздух ---- */
var airCache = {};
function fetchAir(c){
  var k = posKey(c), hit = airCache[k];
  if(hit && Date.now()-hit.ts < 30*60*1000) return Promise.resolve(hit.data);
  return getJson('https://air-quality-api.open-meteo.com/v1/air-quality?latitude='+c.lat+'&longitude='+c.lon+'&current=european_aqi,pm2_5&hourly=european_aqi&forecast_days=3&timezone=auto', 12000)
    .then(function(d){ var a = {european_aqi:d.current.european_aqi, pm2_5:d.current.pm2_5, hourly:d.hourly, off:d.utc_offset_seconds}; airCache[k] = {data:a, ts:Date.now()}; return a; }, function(){ return null; });
}
function airText(q){ return q<=20?'Чистый':q<=40?'Хороший':q<=60?'Средний':q<=80?'Плохой':q<=100?'Очень плохой':'Опасный'; }

/* ---- поиск города и название места ---- */
function searchCity(q){
  return getJson('https://geocoding-api.open-meteo.com/v1/search?name='+encodeURIComponent(q)+'&count=8&language=ru&format=json', 8000, 1)
    .then(function(d){ return d.results || []; });
}
var AREA = /(район|округ|поселение|улус|область|край|республика|муниципалитет)( |$)/i;
/* сначала Photon (знает сёла), вне России и при сбое — BigDataCloud (по-русски) */
function placeName(lat, lon){
  var ph = getJson('https://photon.komoot.io/reverse?lat='+lat+'&lon='+lon+'&limit=1', 6000).then(function(j){
    var p = j.features && j.features[0] && j.features[0].properties; if(!p) return null;
    var n = p.city || (p.osm_key==='place' && p.name) || p.district || p.locality;
    return (n && /[а-яё]/i.test(n)) ? {name:n, sub:p.city && p.district && p.district!==n ? p.district : (p.county && p.county!==n && !/городской округ/i.test(p.county) ? p.county : '')} : null;
  }).catch(function(){ return null; });
  var bd = getJson('https://api.bigdatacloud.net/data/reverse-geocode-client?latitude='+lat+'&longitude='+lon+'&localityLanguage=ru', 6000).then(function(j){
    var c = j.city, l = j.locality;
    if(c && !AREA.test(c)) return {name:c, sub:l && l!==c ? l : ''};
    if(l && !AREA.test(l)) return {name:l, sub:c||''};
    return (c||l||j.principalSubdivision) ? {name:c||l||j.principalSubdivision, sub:''} : null;
  }).catch(function(){ return null; });
  return Promise.all([ph, bd]).then(function(r){ return r[0] || r[1]; });
}
