// 🕌 Кыйбла: экран. Расчёт — namaz.js (без сети), пояс по координатам — tz.js, склонение компаса — magnit.js, карта — maplibre-gl.js.
'use strict';
const $ = (i) => document.getElementById(i), Н = window.Намаз, МСК = 'Europe/Moscow', МИН = 60000;
const э = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const КЛЮЧ = 'kyibla1';
const НАЧАЛО = { н: { метод: 'авто', кратность: 2, утро: 90, тахаджуд: [30, 25, 20], высота: false, хиджра: 0, тема: 'авто', поправки: {} },
  места: [{ имя: 'Казань', lat: 55.7903, lon: 49.1125, регион: 'Татарстан' }, { имя: 'Сая', lat: 56.054, lon: 49.178, регион: 'Татарстан' }, { имя: 'Кобулети', lat: 41.8214, lon: 41.7792, регион: 'Грузия' }],
  где: { вид: 'место', имя: 'Казань', lat: 55.7903, lon: 49.1125, регион: 'Татарстан' }, карта: 'kaaba' };
let С = JSON.parse(JSON.stringify(НАЧАЛО));
try { const x = JSON.parse(localStorage.getItem(КЛЮЧ) || 'null'); if (x) С = { ...С, ...x, н: { ...С.н, ...(x.н || {}) } }; } catch (e) { /* первый запуск */ }
if (!С.н.поправкиПо) С.н.поправкиПо = { дум: { ...С.н.поправки }, грузия: { ...С.н.поправки }, лига: { ...С.н.поправки } };
for (const к of [...Object.keys(Н.МЕТОДЫ), 'таблица']) С.н.поправкиПо[к] ||= {};      // у таблицы поправки свои: прежние подгоняли расчёт
const сохранить = () => { try { localStorage.setItem(КЛЮЧ, JSON.stringify(С)); } catch (e) { /* память закрыта — работаем без неё */ } };
const теперь = () => Date.now();

let тостТ = 0;
function тост(s) { const т = $('tost'); т.textContent = s; т.classList.add('on'); clearTimeout(тостТ); тостТ = setTimeout(() => т.classList.remove('on'), 2600); }

// ---------- место
const поясМеста = (м) => { try { return window.tzlookup(м.lat, м.lon) || МСК; } catch (e) { return МСК; } };
function рядом(lat, lon) {
  let л = null;
  for (const г of window.ГОРОДА) { const км = Н.километры({ lat, lon }, г); if (!л || км < л.км) л = { ...г, км }; }
  return л;
}
const имяРядом = (lat, lon) => { const г = рядом(lat, lon); return г && г.км < 6 ? г.имя : г && г.км < 60 ? 'Рядом: ' + г.имя : lat.toFixed(2) + ', ' + lon.toFixed(2); };
function поставитьМесто(м, тихо) {
  С.где = { ...м, пояс: м.пояс || поясМеста(м) };
  сохранить(); посчитать(); карта.место(!тихо); халяль.место();
}

let слежу = null, имяОт = null, сеансGPS = 0, статусGPS = 'ищу';
const ОШИБКИ_GPS = { 1: 'Доступ к GPS закрыт. Разрешите геолокацию в браузере', 2: 'GPS недоступен. Проверьте геолокацию на телефоне', 3: 'GPS не успел определить место. Попробуйте ещё раз', нет: 'GPS недоступен в этом браузере' };
function статусМеста() {
  const г = С.где;
  if (г.вид !== 'gps') return 'выбрано вручную';
  if (статусGPS === 'нашёл') return 'GPS' + (г.точность != null ? ', ±' + г.точность + ' м' : '');
  if (статусGPS === 'ищу') return 'ищу место, пока показываю ' + г.имя;
  if (!г.gpsВ) return ОШИБКИ_GPS[статусGPS] + '. Пока показываю ' + г.имя;
  const дата = new Intl.DateTimeFormat('ru-RU', { timeZone: пояс, day: 'numeric', month: 'short' }).format(г.gpsВ);
  return 'GPS молчит, место от ' + дата + ', ' + ч(г.gpsВ, пояс) + '. ' + ОШИБКИ_GPS[статусGPS];
}
function показатьМесто() {
  const статус = статусМеста(), п = $('mestoStatus');
  $('mestoIm').textContent = С.где.имя || 'Место';
  if (п.textContent !== статус) п.textContent = статус;
  $('gpsI').textContent = С.где.вид === 'gps' ? статус : 'Само найдёт место, пояс и время';
  карта.подпись(); халяль.где();
}
function стопGPS() {
  сеансGPS++; имяОт = null;
  if (слежу != null) navigator.geolocation.clearWatch(слежу);
  слежу = null;
}
function gpsВкл(сразуСказать) {
  стопGPS(); const сеанс = сеансGPS;
  С.где = { ...С.где, вид: 'gps' }; сохранить();
  статусGPS = 'ищу'; показатьМесто();
  if (!navigator.geolocation) { статусGPS = 'нет'; показатьМесто(); return; }
  слежу = navigator.geolocation.watchPosition((п) => {
    const к = п.coords, было = С.где, lat = к.latitude, lon = к.longitude;
    if (сеанс !== сеансGPS) return;
    const первый = статусGPS !== 'нашёл', сдвиг = Н.километры({ lat, lon }, было) * 1000;
    const точное = { gpsВ: п.timestamp || теперь(), точность: к.accuracy == null ? null : Math.round(к.accuracy), alt: к.altitude == null ? null : Math.round(к.altitude) };
    статусGPS = 'нашёл';
    if (!первый && сдвиг < 25) {
      const высота = С.н.высота && точное.alt !== было.alt;
      Object.assign(было, точное); сохранить();
      if (высота) посчитать(); else показатьМесто();
      return;
    }
    const далеко = !имяОт || Н.километры({ lat, lon }, имяОт) > 2;
    поставитьМесто({ вид: 'gps', ...точное, lat, lon, имя: далеко ? имяРядом(lat, lon) : было.имя,
      регион: далеко ? регионРядом({ lat, lon }) : было.регион }, сдвиг < 3000 && !первый);
    if (далеко) узнатьИмя(lat, lon);
    if (сразуСказать) { сразуСказать = false; тост('Место определено'); }
  }, (e) => {
    if (сеанс !== сеансGPS) return;
    if (e.code === 1) стопGPS();
    статусGPS = ОШИБКИ_GPS[e.code] ? e.code : 2; показатьМесто();
  }, { enableHighAccuracy: true, maximumAge: 0, timeout: 30000 });
}
function gpsВыкл() { стопGPS(); if (С.где.вид === 'gps') С.где.вид = 'место'; delete С.где.gpsВ; сохранить(); }

const сеть = async (адрес, мс) => { const c = new AbortController(), т = setTimeout(() => c.abort(), мс || 7000); try { const о = await fetch(адрес, { signal: c.signal }); if (!о.ok) throw new Error(о.status); return await о.json(); } finally { clearTimeout(т); } };
async function узнатьИмя(lat, lon) {
  const запрос = { lat, lon }, место = С.где;
  имяОт = запрос;
  try {
    const о = await сеть('https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=13&accept-language=ru&lat=' + lat + '&lon=' + lon);
    const а = о.address || {}, имя = а.village || а.hamlet || а.town || а.city || а.municipality || а.suburb || о.name;
    if (имяОт === запрос && (С.где === место || (С.где.вид === 'gps' && Н.километры(запрос, С.где) < 3))) {
      if (имя) С.где.имя = имя;
      С.где.регион = регионАдреса(а) || С.где.регион;
      сохранить(); рисовать();
    }
  } catch (e) { if (имяОт === запрос) имяОт = null; }
}
const норм = (s) => (s || '').trim().toLowerCase().replace(/ё/g, 'е').replace(/\s+/g, ' ');
const регионАдреса = (а) => а.state || а.region || а.province || а.country;
function регионРядом(м) {
  const г = рядом(м.lat, м.lon);
  if (г && г.км < 60 && поясМеста(г) === поясМеста(м)) return г.регион;
  const метод = Н.методПоПоясу(поясМеста(м));
  return метод === 'лига' ? '' : Н.МЕТОДЫ[метод].где;
}
const подписьМеста = (м) => (м.регион || 'Регион неизвестен') + ' · ' + Math.round(м.км ?? Н.километры(С.где, м)).toLocaleString('ru-RU') + ' км';
function результаты(q, сетью = []) {
  const н = норм(q), подходит = (м) => норм(м.имя).includes(н);
  const свои = С.места.filter(подходит).map((м) => ({ ...м, свои: true, регион: м.регион || регионРядом(м) }));
  const все = [...свои, ...window.ГОРОДА.filter(подходит), ...сетью].filter((м) => м.имя && Number.isFinite(м.lat) && Number.isFinite(м.lon));
  const точные = все.filter(подходит);
  const ряд = (точные.length ? точные : все).map((м) => ({ ...м, км: Н.километры(С.где, м) })).sort((a, b) => +!!b.свои - +!!a.свои || a.км - b.км);
  const итог = [], ключРегиона = (s) => норм(s).replace(/^республика /, '').replace(/ \(.*\)$/, '');
  const повтор = (a, b) => {
    if (норм(a.имя) !== норм(b.имя)) return false;
    const r = ключРегиона(a.регион), s = ключРегиона(b.регион);
    if (r && r === s) return true;
    return (!r || !s || r === норм(b.страна) || s === норм(a.страна)) && Н.километры(a, b) < 4;
  };
  for (const м of ряд) if (!итог.some((x) => повтор(x, м))) итог.push(м);
  return итог;
}
async function искать(q) {
  try {
    const о = await сеть('https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=7&accept-language=ru&q=' + encodeURIComponent(q));
    return о.map((x) => {
      const [имя, ...части] = (x.display_name || '').split(', ');
      const регион = регионАдреса(x.address || {}) || части.find((ч) => /область$|край$|^республика /i.test(ч)) || части.at(-1);
      return { имя: x.name || имя, lat: parseFloat(x.lat), lon: parseFloat(x.lon), регион, страна: x.address?.country };
    });
  } catch (e) { /* второй справочник */ }
  try {
    const о = await сеть('https://photon.komoot.io/api/?limit=7&q=' + encodeURIComponent(q));
    return о.features.map((f) => ({ имя: f.properties.name, lat: f.geometry.coordinates[1], lon: f.geometry.coordinates[0], регион: регионАдреса(f.properties), страна: f.properties.country }));
  } catch (e) { throw new Error('нет связи'); }
}

// ---------- время
const ИМЕНА = { моё: ['Иртәнге', 'утренний, мой', 'утреннего'], зухр: ['Зухр', 'Өйлә', 'Зухра'], аср: ['Аср', 'Икенде', 'Асра'], магриб: ['Магриб', 'Ахшам', 'Магриба'], иша: ['Иша', 'Ястү', 'Иши'] };
const ХИДЖРА = ['мухаррама', 'сафара', 'раби аль-авваля', 'раби ас-сани', 'джумада аль-уля', 'джумада ас-сани', 'раджаба', 'шаабана', 'рамадана', 'шавваля', 'зуль-каада', 'зуль-хиджжа'];
let дни = [], деньВид = 0, деньСам = true, пояс = МСК, dayKey = '';
const форматы = {};
const ч = (t, п) => (t == null ? '—' : (форматы[п] = форматы[п] || new Intl.DateTimeFormat('ru-RU', { timeZone: п, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })).format(new Date(t)));
const другойПояс = () => Н.смещение(пояс, теперь()) !== 180;
const методСейчас = () => !С.н.метод || С.н.метод === 'авто' ? Н.методПоПоясу(пояс) : Object.hasOwn(Н.МЕТОДЫ, С.н.метод) ? С.н.метод : 'лига';
const НАЗВАНИЯ = { дум: 'ДУМ РТ', грузия: 'Грузия', лига: 'Мусульманская лига' };

// Татарстан: вместо расчёта — официальная таблица ДУМ РТ района, как в мечети (решил Ильнур 01.01.2027). Нет таблицы на этот год — остаётся расчёт.
const таблица = (() => {
  const Т = window.ДУМРТ || { районы: [], годы: {} }, К = ['фаджр', 'восход', 'зенит', 'зухр', 'аср', 'магриб', 'иша'], готовые = {};
  let районы = null, был = null;
  const кольцо = (п) => { let x = 0, y = 0; const т = []; for (let i = 0; i < п.length; i += 2) т.push([x += п[i], y += п[i + 1]]); return т; };
  function район(г) {
    if (был && был.lat === г.lat && был.lon === г.lon) return был.р;
    районы ||= Т.районы.map(([имя, пункт, к]) => { const кольца = к.map(кольцо), т = кольца.flat(), xs = т.map((a) => a[0]), ys = т.map((a) => a[1]); return { имя, пункт, кольца, рамка: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] }; });
    const x = г.lon * 1000, y = г.lat * 1000;
    const р = районы.find((р) => {
      if (x < р.рамка[0] || y < р.рамка[1] || x > р.рамка[2] || y > р.рамка[3]) return false;
      let в = false;
      for (const т of р.кольца) for (let i = 1; i < т.length; i++) { const [x1, y1] = т[i - 1], [x2, y2] = т[i]; if ((y1 > y) !== (y2 > y) && x < (x2 - x1) * (y - y1) / (y2 - y1) + x1) в = !в; }
      return в;
    }) || null;
    был = { lat: г.lat, lon: г.lon, р }; return р;
  }
  // M — «как вчера», A…Y — от −12 до +12 минут, Z и четыре цифры — время целиком
  const раскрыть = (s) => { const т = []; let м = 0; for (let i = 0; i < s.length; i++) { if (s[i] === 'Z') { м = +s.slice(i + 1, i + 5); i += 4; } else м += s.charCodeAt(i) - 77; т.push(м); } return т; };
  function столбцы(год, пункт) { const s = Т.годы[год]?.[пункт]; return s && (готовые[год + пункт] ||= s.split(' ').map(раскрыть)); }
  function поверх(д, г) {
    const р = район(г); if (!р) return д;
    const дата = new Date(д.д0), год = дата.getUTCFullYear(), т = столбцы(год, р.пункт); if (!т) return { ...д, район: р.имя };
    const i = Math.round((д.д0 - Date.UTC(год, 0, 1)) / 864e5), м = Object.fromEntries(К.map((к, j) => [к, т[j][i]])), п = С.н.поправкиПо.таблица;
    if (м.фаджр > м.восход) м.фаджр -= 1440;                                   // начало мая: Фаджр ещё до полуночи
    const лето = { фаджр: м.восход - м.фаджр <= 121 && Math.abs(дата.getUTCMonth() - 5.5) < 2, иша: м.иша - м.магриб <= 91 };
    const в = Object.fromEntries(К.map((к) => [к, д.д0 + (м[к] - 180 + (Number(п[к]) || 0)) * МИН]));
    if (С.н.кратность === 1 && д.аср != null) в.аср = д.аср + ((Number(п.аср) || 0) - (Number(С.н.поправкиПо.дум.аср) || 0)) * МИН;      // в таблице Аср по Ханафи, «одна тень» — из расчёта
    const моё = в.восход - (С.н.утро ?? 90) * МИН;
    return { ...д, ...в, лето, моё, тахаджуд: С.н.тахаджуд.map((x) => моё - x * МИН), таблица: год, район: р.имя };
  }
  return { район, поверх };
})();
const чьиПоправки = () => (день(0)?.таблица ? 'таблица' : методСейчас());

function посчитать() {
  const г = С.где, t = теперь(); пояс = г.пояс || поясМеста(г);
  const н = { ...С.н, поправки: С.н.поправкиПо[методСейчас()], высотаМ: С.н.высота && г.alt > 0 ? г.alt : 0 };
  дни = [-1, 0, 1, 2].map((k) => Н.день(Н.датаМеста(t, пояс, k), г.lat, г.lon, пояс, н));
  if (методСейчас() === 'дум') дни = дни.map((д) => таблица.поверх(д, г));
  const ключ = Н.датаМеста(t, пояс) + пояс; if (ключ !== dayKey) деньСам = true; dayKey = ключ; рисовать();
}
const день = (k) => дни[k + 1];

function хиджра(д0) {
  try {
    const п = {}; for (const x of new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', { timeZone: 'UTC', day: 'numeric', month: 'numeric', year: 'numeric' }).formatToParts(new Date(д0 + (С.н.хиджра || 0) * 864e5))) п[x.type] = parseInt(x.value, 10);
    return п.month >= 1 && п.month <= 12 ? п.day + ' ' + ХИДЖРА[п.month - 1] + ' ' + п.year : '';
  } catch (e) { return ''; }
}

function полярный(д) {
  if (д.восход != null && д.магриб != null) return '';
  if (д.восход != null) return 'не заходит';
  if (д.магриб != null) return 'не восходит';
  const г = С.где, глубина = С.н.высота && г.alt > 0 ? 0.0347 * Math.sqrt(г.alt) : 0;
  return Н.солнцеВысоко(д.зенит, г.lat, г.lon) >= -0.833 - глубина ? 'не заходит' : 'не восходит';
}
function рисовать() {
  if (!дни.length) return;
  const t = теперь(), сегодня = день(0), два = другойПояс(), с = Н.сейчас(t, дни), полюс = полярный(сегодня);
  if (деньСам) деньВид = сегодня.иша != null && t >= сегодня.иша && !полюс ? 1 : 0;
  const д = день(деньВид);
  показатьМесто();
  $('chasy').innerHTML = два
    ? '<div><span>Москва, GMT+3</span><b>' + ч(t, МСК) + '</b></div><div class="tut"><span>Здесь, ' + Н.поясТекст(Н.смещение(пояс, t)) + '</span><b>' + ч(t, пояс) + '</b></div>'
    : '<div class="tut"><span>Сейчас по Москве, GMT+3</span><b>' + ч(t, МСК) + '</b></div>';
  const сл = с.след, ид = с.идёт;
  $('vremya').classList.toggle('polus', !!полюс);
  if (полюс) {
    $('gPodpis').textContent = 'Солнце сегодня ' + полюс;
    $('gKogda').textContent = 'Время возьмите у местной мечети';
  } else if (сл && сл.к === 'моё' && сегодня.фаджр != null && t >= сегодня.фаджр && t < сегодня.моё) {
    $('gPodpis').innerHTML = 'Фаджр ' + (сегодня.таблица ? 'по таблице ' : '') + 'вошёл в <b>' + ч(сегодня.фаджр, пояс) + '</b>, до моего утреннего';
    $('gKogda').innerHTML = ИМЕНА[сл.к][0] + ' в <b>' + ч(сл.t, пояс) + '</b>' + (два ? ', по Москве ' + ч(сл.t, МСК) : '');
  } else if (ид && ид.к === 'моё') {
    const фаджр = дни.find((день) => день.моё === ид.t)?.фаджр;
    $('gPodpis').innerHTML = фаджр != null && t < фаджр ? 'Моё время наступило, Фаджр ещё не вошёл' : 'Идёт <b>утренний</b>, до восхода';
    $('gKogda').innerHTML = 'Восход в <b>' + ч(ид.конец, пояс) + '</b>' + (два ? ', по Москве ' + ч(ид.конец, МСК) : '');
  } else if (сл) {
    $('gPodpis').innerHTML = (ид ? 'Идёт <b>' + ИМЕНА[ид.к][0] + '</b>, до ' : 'До ') + ИМЕНА[сл.к][2];
    $('gKogda').innerHTML = ИМЕНА[сл.к][0] + ' в <b>' + ч(сл.t, пояс) + '</b>' + (два ? ', по Москве ' + ч(сл.t, МСК) : '');
  }
  отсчёт(с);
  document.querySelectorAll('#segDen button').forEach((b) => b.classList.toggle('on', +b.dataset.d === деньВид));
  $('data').innerHTML = э(new Intl.DateTimeFormat('ru-RU', { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'long' }).format(new Date(д.д0))) + '<br>' + э(хиджра(д.д0));
  const тах = [...д.тахаджуд].sort((a, b) => a - b);
  const источник = методСейчас() === 'дум' ? 'расчёт ДУМ РТ' : 'расчёт ' + д.метод.фаджр + '°';
  const строки = [
    ['тахаджуд', 'Тахаджуд', '', тах[0], 'tah'],
    ['фаджр', 'Фаджр', [д.таблица ? '' : источник, д.лето.фаджр ? 'летнее правило' : ''].filter(Boolean).join(', '), д.фаджр],
    ['моё', 'Иртәнге', '', д.моё],
    ['восход', 'Восход', '', д.восход],
    ['зенит', 'Зенит', 'Зәвәл', д.зенит],
    ['зухр', 'Зухр', 'Өйлә', д.зухр],
    ['аср', 'Аср', 'Икенде' + (С.н.кратность === 1 ? ', одна тень' : ''), д.аср],
    ['магриб', 'Магриб', 'Ахшам', д.магриб],
    ['иша', 'Иша', 'Ястү' + (д.лето.иша && д.иша != null ? ', летнее правило' : ''), д.иша]
  ];
  const поВремени = строки.filter((р) => р[3] != null).sort((a, b) => a[3] - b[3]);
  const колонка = (времена, п, кл) => '<span class="' + кл + '">' + времена.map((x) => '<span>' + ч(x, п) + '</span>').join('') + '</span>';
  const р = ([к, имя, под, x, кл = '']) => {
    const времена = к === 'тахаджуд' && тах.length ? тах : [x];
    const состояние = !полюс && ид && ид.к === к && ид.t === x ? ' idet' : !полюс && сл && сл.к === к && сл.t === x ? ' sled' : x != null && времена.at(-1) < t ? ' byl' : '';
    return '<div class="r ' + кл + состояние + '" data-k="' + к + '"><div class="n"><b>' + имя + '</b>' + (под ? ' <i>' + под + '</i>' : '') + '</div><div class="v">'
      + (два ? колонка(времена, МСК, 'msk') : '') + колонка(времена, пояс, 'tut') + '</div></div>';
  };
  $('tab').className = 'tab' + (два ? ' dva' : '');
  $('tab').innerHTML = (два ? '<div class="r shapka"><div class="n">Намаз</div><div class="v"><span class="msk">по Москве</span><span class="tut">здесь</span></div></div>' : '')
    + строки.map((стр) => р(стр[3] == null ? стр : поВремени.shift())).join('');
  const рано = д.моё != null && д.фаджр != null && д.фаджр > д.моё, доЗенита = !рано && !!д.таблица && д.зухр <= д.зенит;
  $('rano').hidden = !рано && !доЗенита;
  $('rano').textContent = рано ? 'Здесь Фаджр наступает в ' + ч(д.фаджр, пояс) + ', позже вашего утреннего (' + ч(д.моё, пояс) + '). До Фаджра утренний читать рано.' : доЗенита ? 'В таблице Зухр в ' + ч(д.зухр, пояс) + ', а зенит в ' + ч(д.зенит, пояс) + '. Читайте Зухр после зенита.' : '';
  $('metodPod').textContent = д.таблица ? 'Таблица ДУМ РТ: ' + д.район : д.район ? 'Таблицы ДУМ РТ на ' + new Date(д.д0).getUTCFullYear() + ' год нет, считает телефон.' : Н.методПоПоясу(пояс) === 'дум' && методСейчас() === 'дум' ? 'Считает телефон, интернет не нужен.' : 'Сверьте с местной мечетью, поправка — в настройках.';
  дуга(сегодня, t, с); тема(t, полюс);
  if ($('dNastr').open) итогиНастроек();
}
function отсчёт(с) {
  if ($('vremya').classList.contains('polus')) { $('gOtschet').textContent = ''; return; }
  с ||= Н.сейчас(теперь(), дни);
  if (с.до == null) { $('gOtschet').textContent = '—'; return; }
  const сек = Math.max(0, Math.round((с.до - теперь()) / 1000)), ча = Math.floor(сек / 3600), м = Math.floor(сек / 60) % 60, с2 = String(сек % 60).padStart(2, '0');
  $('gOtschet').innerHTML = (ча ? ча + ':' + String(м).padStart(2, '0') : м) + '<small>' + (ча ? с2 : ':' + с2) + '</small>';
}

// Дуга дня: настоящая высота солнца над горизонтом этого места по часам суток.
function дуга(д, t, с) {
  const г = С.где, h = (x) => Н.солнцеВысоко(x, г.lat, г.lon), горизонт = -0.833;
  const местное = (x) => x - Н.смещение(пояс, x - Н.смещение(пояс, x) * МИН) * МИН;
  const н0 = местное(д.д0), сутки = местное(д.д0 + 864e5) - н0;
  const часыДуги = (x) => (x - н0) / сутки * 360;
  const высоты = Array.from({ length: 97 }, (_, k) => h(н0 + k * сутки / 96));
  const верх = Math.max(горизонт, ...высоты), низ = Math.min(горизонт, ...высоты), шкала = 44 / Math.max(50, верх - низ);
  const Y = (a) => 31 + ((верх + низ) / 2 - a) * шкала, ноль = Y(горизонт).toFixed(1);
  const точки = высоты.map((a, k) => [k * 3.75, Y(a)]), путь = точки.map((a, i) => (i ? 'L' : 'M') + a[0].toFixed(1) + ' ' + a[1].toFixed(1)).join('');
  const X = (x) => Math.max(7, Math.min(353, часыДуги(x)));
  let svg = '<defs><clipPath id="solnechno"><rect x="-2" y="0" width="364" height="' + ноль + '"/></clipPath></defs>'
    + '<path class="gor" d="M0 ' + ноль + 'H360"/><path class="noch" d="' + путь + '"/><g clip-path="url(#solnechno)"><path class="zal" d="' + путь + 'V74H0Z"/><path class="svet" d="' + путь + '"/></g>';
  for (const к of ['моё', 'зухр', 'аср', 'магриб', 'иша']) if (д[к] != null && часыДуги(д[к]) >= 0 && часыДуги(д[к]) < 360) {
    svg += '<circle class="tk' + (с.идёт && с.идёт.к === к && с.идёт.t === д[к] ? ' on' : '') + '" r="3.5" cx="' + X(д[к]).toFixed(1) + '" cy="' + Y(h(д[к])).toFixed(1) + '"/>';
  }
  const a = h(t);
  const тут = ' transform="translate(' + X(t).toFixed(1) + ' ' + Y(a).toFixed(1) + ')' + (С.н.цвет === 'kazan' ? ' scale(1.6)' : '') + '"';
  svg += a >= горизонт ? '<g class="sol"' + тут + '><path d="M0-12.500V-9M0 9v3.500M-12.500 0H-9M9 0h3.500M-8.800-8.800l2.400 2.400M6.400 6.400l2.400 2.400M8.800-8.800L6.400-6.400M-6.400 6.400l-2.400 2.400"/><circle r="5.500"/></g>' : '<path class="lun"' + тут + ' d="M2-6.700A7 7 0 1 0 6.700 2 5.500 5.500 0 0 1 2-6.700z"/>';
  $('duga').innerHTML = svg;
}
// Темы: фон, карточка, выделенная кнопка, текст, вторичный текст, акцент (отсчёт), «идёт сейчас», полоса следующего намаза — на день и на ночь.
// Облик рисовал ChatGPT (01.01.2027, дизайн/описание.md): карточки — общий, «Небо» и «Казань» — свои. znak — кружок в настройках.
const ТЕМЫ = {
  zoloto: { имя: 'Золото', den: ['#f3eddf', '#fffaf1', '#e8dec9', '#18283a', '#4f5d6d', '#805508', '#16654e', '#f0e2be'], noch: ['#0d1828', '#152337', '#25364f', '#f4ecdb', '#adb9cb', '#f0c36a', '#7ed6bb', '#302c25'] },
  nebo: { имя: 'Небо', облик: 'nebo', znak: 'linear-gradient(#6fa6e0,#cfe0f6 48%,#0b1840 52%,#5d5490)', den: ['#f5f8fc', '#eaf3ff', '#dfedfc', '#182d47', '#486075', '#204e80', '#16654e', '#dfedfc'], noch: ['#101728', '#1b2a48', '#273951', '#eff4ff', '#afbdd6', '#b7d7ff', '#89dec7', '#273951'] },
  kazan: { имя: 'Казань', облик: 'kazan', znak: 'url(kazan-den.webp) 83% 26%/260px', den: ['#f5f0e5', '#fbf7ee', '#dfebde', '#1b332f', '#4d6059', '#195c51', '#1b6556', '#dfebde'], noch: ['#101d20', '#16262a', '#233a38', '#f3ecdd', '#adc2bb', '#eac98f', '#83d5b8', '#233a38'] },
  myata: { имя: 'Мята', den: ['#f5faf7', '#e4f2eb', '#c0e3d3', '#102c24', '#3d5a50', '#005d4d', '#7a4a00'], noch: ['#091a16', '#122922', '#214337', '#eaf8f0', '#abc5b8', '#73e5bf', '#ffd27a'] },
  grafit: { имя: 'Графит', den: ['#f4f4f4', '#e6e6e6', '#cdcdcd', '#151515', '#4b4b4b', '#333333', '#1a5f46'], noch: ['#000000', '#141414', '#292929', '#f5f5f5', '#b5b5b5', '#ffffff', '#7ee0b8'] },
  terrakota: { имя: 'Терракота', den: ['#fff4ed', '#fce4d7', '#f4ccb8', '#321b15', '#62453d', '#8c3926', '#285a4a'], noch: ['#24120f', '#382019', '#532e23', '#fff1e9', '#d7b5a7', '#ffab87', '#a9dcbf'] },
  siren: { имя: 'Сирень', den: ['#f7f1ff', '#eee3fa', '#dbcbf2', '#251735', '#544368', '#64308a', '#294e84'], noch: ['#171021', '#271a35', '#3b2751', '#f8efff', '#c8b6dc', '#d6acff', '#9acfff'] },
};
const смесь = (a, b, k) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - k) + parseInt(b.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('');
function покрасить(цвет, и) {
  const s = document.documentElement.style, [фон, карт, выд, т, втор, акц, сейчас, след] = ТЕМЫ[цвет][и];
  const все = { fon: фон, fon2: карт, fon3: выд, t: т, t2: втор, vtor: втор, t3: смесь(втор, карт, 0.3), zol: акц, akcent: акц, pred: акц, zol2: смесь(акц, и === 'den' ? '#000000' : '#ffffff', 0.25), idet: сейчас, seychas: сейчас, lin: т + (и === 'den' ? '1c' : '18'), sled: след || смесь(карт, акц, и === 'den' ? 0.13 : 0.16) };
  for (const [k, v] of Object.entries(все)) s.setProperty('--' + k, v);
  document.documentElement.dataset.oblik = ТЕМЫ[цвет].облик || 'karta';
}
// «Небо»: рассвет и закат — пока солнце от −8° до +4° над горизонтом; верх экрана и полоса телефона красятся под него.
const НЕБО = { utro: '#10173a', den: '#7eade3', vecher: '#071428', noch: '#08173b' };
function небоСейчас(t, сегодня) {
  if (С.н.тема === 'день') return 'den'; if (С.н.тема === 'ночь') return 'noch';
  const a = Н.солнцеВысоко(t, С.где.lat, С.где.lon); return a >= 4 ? 'den' : a < -8 ? 'noch' : t < сегодня.зенит ? 'utro' : 'vecher';
}
let темаСейчас = '', цветСейчас = '', небо = '';
function полосаТелефона() { document.querySelector('meta[name=theme-color]').content = цветСейчас === 'nebo' && document.body.dataset.vid === 'vremya' && innerWidth < 900 ? НЕБО[небо] : ТЕМЫ[цветСейчас][темаСейчас][0]; }
function тема(t, полюс) {
  const в = С.н.тема, сегодня = день(0);
  const светло = полюс ? полюс === 'не заходит' : t >= сегодня.восход && t < сегодня.магриб;
  const д = в === 'день' || (в !== 'ночь' && светло), и = д ? 'den' : 'noch';
  const цвет = Object.hasOwn(ТЕМЫ, С.н.цвет) ? С.н.цвет : 'zoloto';
  const н = небоСейчас(t, сегодня); if (н !== небо) document.documentElement.dataset.nebo = небо = н;
  if (и === темаСейчас && цвет === цветСейчас) { полосаТелефона(); return; } темаСейчас = и; цветСейчас = цвет; покрасить(цвет, и);
  document.documentElement.dataset.tema = и; полосаТелефона(); карта.тема();
}

// ---------- компас
const компас = (() => {
  let курс = null, x = 0, y = 0, точный = false, ios = null, вид = 'нет', сырые = [], вкл = false, последнее = 0;
  function изУглов(α, β, γ) {
    const р = Math.PI / 180, a = α * р, b = β * р, g = γ * р;
    // телефон лежит — куда смотрит его верх; стоит (наклон больше 60°) — куда смотрит задняя камера
    const в = Math.abs(β) > 60 && Math.abs(β) < 120
      ? [-(Math.cos(a) * Math.sin(g) + Math.sin(a) * Math.sin(b) * Math.cos(g)), -(Math.sin(a) * Math.sin(g) - Math.cos(a) * Math.sin(b) * Math.cos(g))]
      : [-Math.cos(b) * Math.sin(a), Math.cos(b) * Math.cos(a)];
    return (Math.atan2(в[0], в[1]) / р + 360) % 360;
  }
  function событие(e) {
    let к = null;
    if (typeof e.webkitCompassHeading === 'number') { к = e.webkitCompassHeading; точный = true; ios = e.webkitCompassAccuracy; } else if (e.alpha != null) {
      const абс = e.type === 'deviceorientationabsolute' || e.absolute === true;
      if (!абс && точный) return;          // точные данные уже идут — неточные не слушаем вовсе (из-за них надпись мигала зелёным и красным)
      if (абс) точный = true; к = изУглов(e.alpha, e.beta || 0, e.gamma || 0);
    }
    if (к == null) return;
    к = (к + ((screen.orientation || {}).angle || 0) + window.Магнит.склонение(С.где.lat, С.где.lon, теперь()) + 360) % 360;
    вид = 'есть'; последнее = теперь(); const р = к * Math.PI / 180, д = курс == null ? 1 : 0.18; x += (Math.sin(р) - x) * д; y += (Math.cos(р) - y) * д;
    курс = (Math.atan2(x, y) / Math.PI * 180 + 360) % 360; сырые.push(к); if (сырые.length > 30) сырые.shift();
  }
  const дрожь = () => { const n = сырые.length || 1, s = сырые.reduce((a, к) => [a[0] + Math.sin(к * Math.PI / 180), a[1] + Math.cos(к * Math.PI / 180)], [0, 0]), R = Math.hypot(...s) / n; return R >= 1 ? 0 : Math.sqrt(-2 * Math.log(Math.max(R, 1e-6))) * 57.3; };
  async function включить() {
    if (вкл) return true;
    const D = window.DeviceOrientationEvent; if (!D) { вид = 'не бывает'; return false; }
    let отказ = 'не бывает';
    if (typeof D.requestPermission === 'function') { try { if (await D.requestPermission() !== 'granted') отказ = 'запрещён'; } catch (e) { вид = 'нажать'; return false; } }
    // слушаем и после отказа: часть браузеров отвечает «нельзя», а датчик отдаёт. Не пришло ничего за 2,5 с — говорим причину
    вкл = true; вид = 'жду'; addEventListener('deviceorientationabsolute', событие); addEventListener('deviceorientation', событие);
    setTimeout(() => { if (вид === 'жду') { вид = отказ; карта.подпись(); } }, 2500);
    return true;
  }
  function выключить() { if (!вкл) return; вкл = false; removeEventListener('deviceorientationabsolute', событие); removeEventListener('deviceorientation', событие); курс = null; сырые = []; точный = false; }
  function качество() {
    if (!точный) return ['плохо', 'Компас неточный. Покрутите телефон восьмёркой'];
    if (ios != null && ios >= 0) return ios > 20 ? ['плохо', 'Компас ошибается до ' + Math.round(ios) + '°. Покрутите телефон восьмёркой'] : ['хорошо', 'Точность компаса ±' + Math.round(ios) + '°'];
    return дрожь() > 9 && сырые.length > 20 ? ['плохо', 'Стрелка гуляет: рядом металл или телефон качается'] : ['хорошо', 'В машине и у металла компас врёт. Сверьте с улицей на карте'];
  }
  return { включить, выключить, качество, изУглов, get курс() { return курс; }, get вид() { return вид; }, get вкл() { return вкл; } };
})();

// ---------- карта
// Азимут солнца (°, от севера по часовой) — из склонения и уравнения времени расчёта; работает без сети и компаса.
function азимутСолнца(t, lat, lon) {
  const с = Н.солнце(t), р = Math.PI / 180, м = ((t % 864e5) + 864e5) % 864e5 / МИН, час = ((м + с.ур + 4 * lon) / 4 - 180) * р;
  return (Math.atan2(Math.sin(час), Math.cos(час) * Math.sin(lat * р) - Math.tan(с.δ * р) * Math.cos(lat * р)) / р + 540) % 360;
}
const СТОРОНЫ = ['впереди', 'впереди справа', 'справа', 'справа сзади', 'сзади', 'сзади слева', 'слева', 'впереди слева'];
const СТИЛИ = { den: 'https://basemaps.cartocdn.com/gl/voyager-gl-style/style.json', noch: 'https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json' };
const РАСТР = [{ и: 'Carto', u: (т) => ['a', 'b', 'c'].map((x) => 'https://' + x + '.basemaps.cartocdn.com/rastertiles/' + (т === 'den' ? 'voyager' : 'dark_all') + '/{z}/{x}/{y}@2x.png'), а: '© OpenStreetMap, © CARTO' },
  { и: 'OSM', u: () => ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'], а: '© OpenStreetMap' }];
const ВЕТРА = ['севере', 'северо-востоке', 'востоке', 'юго-востоке', 'юге', 'юго-западе', 'западе', 'северо-западе'];
function кольцо() {
  let h = '<circle class="kr" cx="132" cy="132" r="112"/>';
  for (let a = 0; a < 360; a += 10) if (a % 90) h += '<path class="dl" transform="rotate(' + a + ' 132 132)" d="M132 20v' + (a % 30 ? 6 : 11) + '"/>';
  h += '<path class="st" d="M132 6l8 15h-16z"/><text x="132" y="35">С</text><text x="231" y="132">В</text><text x="132" y="231">Ю</text><text x="33" y="132">З</text>';
  h += '<g data-solnce hidden><circle class="so" cx="132" cy="-6" r="6"/><path class="so" d="M132 -15.500v-1M132 4.500v-1M122.500 -6h-1M142.500 -6h-1M125.300 -12.700l-.7-.7M138.700 -12.700l.7-.7M125.300 .700l-.7.7M138.700 .700l.7.7"/></g>';
  h += '<g data-luch><path class="luch0" d="M132 118V40"/><path class="luch" d="M132 118V40"/><g transform="translate(132 20)"><rect class="kub" x="-14" y="-14" width="28" height="28" rx="4"/><path class="kub2" d="M-14 -6h28v5h-28z"/></g></g><circle class="ya" cx="132" cy="132" r="9"/>';
  return '<svg class="kolco" viewBox="0 0 264 264">' + h + '</svg>';
}
const карта = (() => {
  let м = null, маркер = null, нос = null, готова = false, слежение = true, поворот = 0, степень = 0, плиток = 0, ошибок = 0, попытка = 0, грузим = false, палец = false, совпало = false, стоп = 0, вектор = '', улицаТут = null;
  const q = () => Н.кибла(С.где.lat, С.где.lon);
  const видна = () => document.body.dataset.vid === 'kibla' || matchMedia('(min-width:900px)').matches;
  const скрипт = (src) => new Promise((ok, no) => { if (window.maplibregl) return ok(); const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = no; document.head.append(s); });

  function стрелки() {
    document.querySelectorAll('[data-luch]').forEach((g) => g.setAttribute('transform', 'rotate(' + q().toFixed(1) + ' 132 132)'));
    document.querySelectorAll('.kolco text').forEach((b) => b.setAttribute('transform', 'rotate(' + поворот.toFixed(1) + ' ' + b.getAttribute('x') + ' ' + b.getAttribute('y') + ')'));   // буквы сторон — всегда прямо
    const б = $('bezkarty').querySelector('.kolco'); if (б) б.style.transform = 'rotate(' + (-поворот) + 'deg)';
    $('sever').style.transform = 'rotate(' + (-поворот) + 'deg)';
  }
  function повернуть(b, плавно) {
    поворот = (b + 360) % 360;
    if (м) { if (плавно) м.easeTo({ bearing: поворот, duration: 450 }); else м.setBearing(поворот); }
    стрелки();
  }
  function линия() {
    if (!м || !м.getStyle()) return;
    const д = { type: 'Feature', geometry: { type: 'LineString', coordinates: Н.дуга(С.где, 120) } };
    if (м.getSource('kibla')) return м.getSource('kibla').setData(д);
    м.addSource('kibla', { type: 'geojson', data: д });
    м.addLayer({ id: 'kibla0', type: 'line', source: 'kibla', layout: { 'line-cap': 'round' }, paint: { 'line-color': ТЕМЫ[цветСейчас][темаСейчас][темаСейчас === 'den' ? 1 : 0], 'line-width': 9, 'line-opacity': 0.7 } });
    м.addLayer({ id: 'kibla1', type: 'line', source: 'kibla', layout: { 'line-cap': 'round' }, paint: { 'line-color': цветСейчас === 'zoloto' && темаСейчас === 'den' ? '#b9770e' : ТЕМЫ[цветСейчас][темаСейчас][5], 'line-width': 4.5 } });
  }
  const пустой = () => ({ version: 8, sources: {}, layers: [{ id: 'fon', type: 'background', paint: { 'background-color': ТЕМЫ[цветСейчас][темаСейчас][темаСейчас === 'den' ? 2 : 1] } }] });
  function ночныеКраски() {
    if (цветСейчас === 'zoloto') return { фон: '#101d31', дом: '#1a2a43', край: '#263a59', вода: '#0c3a55', парк: '#142f37', земля: '#13223a', улица: '#6c86b0', двор: '#4a6087', тропа: '#41557a', граница: '#2c3f60', кайма: '#0c1729', текст: '#efe7d5' };
    const [ф, к, в, т, вт] = ТЕМЫ[цветСейчас].noch;
    return { фон: смесь(ф, к, 0.4), дом: смесь(к, в, 0.45), край: смесь(в, вт, 0.12), вода: смесь('#0c3a55', ф, 0.35), парк: смесь('#17402f', ф, 0.5), земля: смесь(ф, к, 0.65), улица: смесь(вт, ф, 0.3), двор: смесь(вт, ф, 0.55), тропа: смесь(вт, ф, 0.65), граница: смесь(вт, ф, 0.75), кайма: ф, текст: т };
  }
  // Названия улиц — по-русски, если есть; ночью дороги и подписи светлее, чем в готовом стиле: по ним и встают.
  function подправить(с) {
    const Ц = ночныеКраски();
    for (const л of с.layers) {
      const L = л.layout || {}, имя = JSON.stringify(L['text-field'] || '');
      if (л.type === 'symbol' && /name/.test(имя)) L['text-field'] = ['coalesce', ['get', 'name:ru'], ['get', 'name'], ['get', 'name_en']];
      if (темаСейчас !== 'noch') continue;
      if (л.type === 'symbol' && L['text-field']) л.paint = { ...(л.paint || {}), 'text-color': Ц.текст, 'text-halo-color': Ц.кайма, 'text-halo-width': 1.6 };
      const слой = л['source-layer'] || '', P = л.paint = { ...(л.paint || {}) };
      if (л.type === 'background') P['background-color'] = Ц.фон;
      if (л.type === 'fill') {
        const дом = /building/.test(слой), вода = /water/.test(слой);
        P['fill-color'] = вода ? Ц.вода : дом ? Ц.дом : /park|landcover/.test(л.id) ? Ц.парк : Ц.земля;
        if (дом) P['fill-outline-color'] = Ц.край;
      }
      if (л.type !== 'line') continue;
      if (/water/.test(слой)) P['line-color'] = Ц.вода;
      else if (/^(transportation|roads)$/.test(слой)) {
        P['line-color'] = /case/.test(л.id) ? Ц.кайма : /path|rail|aeroway/.test(л.id) ? Ц.тропа : /service/.test(л.id) ? Ц.двор : Ц.улица;
        if (!/path|rail/.test(л.id)) P['line-opacity'] = 1;
      } else P['line-color'] = Ц.граница;
    }
    return с;
  }
  async function стиль() {
    if (!м) return; const моя = ++попытка; плиток = ошибок = 0;
    let с = null;
    try { if (степень === 0) с = подправить(await сеть(СТИЛИ[темаСейчас] || СТИЛИ.noch, 8000)); } catch (e) { степень = 1; }
    if (моя !== попытка) return;
    if (!с && степень <= РАСТР.length) { const р = РАСТР[степень - 1]; с = { version: 8, sources: { r: { type: 'raster', tiles: р.u(темаСейчас), tileSize: 256, maxzoom: 19, attribution: р.а } }, layers: [...пустой().layers, { id: 'r', type: 'raster', source: 'r' }] }; }
    if (!с) с = пустой();
    вектор = (Object.entries(с.sources).find(([, и]) => и.type === 'vector') || [''])[0];
    м.setStyle(с, { diff: false }); м.once('styledata', () => { линия(); });
    clearTimeout(стоп); стоп = setTimeout(() => { if (моя === попытка && !плиток) дальше(); }, 9000);
  }
  function дальше() { if (степень <= РАСТР.length) { степень++; стиль(); } if (степень > РАСТР.length) без(true); }
  function без(да) { const б = $('bezkarty'); if (да && !б.innerHTML) { б.innerHTML = кольцо(); стрелки(); } б.hidden = !да; подпись(); }

  // Ближайшая улица с названием: только когда точка настоящая (GPS не хуже 50 м или палец на карте). Разметки карты две — смотрим обе.
  const точна = () => С.где.точка || (С.где.вид === 'gps' && статусGPS === 'нашёл' && С.где.точность != null && С.где.точность <= 50);
  const ключМеста = () => С.где.lat.toFixed(5) + ',' + С.где.lon.toFixed(5);
  function найтиУлицу() {
    if (!м || !вектор || !точна() || м.getZoom() < 14) return;
    const г = С.где, к = 111320, кx = к * Math.cos(г.lat * Math.PI / 180), т = (c) => [(c[0] - г.lon) * кx, (c[1] - г.lat) * к];
    let л = null;
    for (const слой of ['transportation_name', 'roads']) {
      let сп = []; try { сп = м.querySourceFeatures(вектор, { sourceLayer: слой }); } catch (e) { /* такого слоя нет */ }
      for (const ф of сп) {
        const с = ф.properties, имя = с['name:ru'] || с.name, вид = [с.class, с.kind, с.kind_detail].join(' ');
        if (!имя || /rail|ferry|aero|transit|tram|subway|aerial/.test(вид)) continue;
        for (const ряд of ф.geometry.type === 'LineString' ? [ф.geometry.coordinates] : ф.geometry.type === 'MultiLineString' ? ф.geometry.coordinates : []) for (let i = 1; i < ряд.length; i++) {
          const a = т(ряд[i - 1]), b = т(ряд[i]), dx = b[0] - a[0], dy = b[1] - a[1], д2 = dx * dx + dy * dy;
          const f = д2 ? Math.max(0, Math.min(1, -(a[0] * dx + a[1] * dy) / д2)) : 0, x = a[0] + f * dx, y = a[1] + f * dy, д = Math.hypot(x, y);
          if (д <= 150 && (!л || д < л.д)) л = { имя: String(имя), д, азимут: (Math.atan2(x, y) * 180 / Math.PI + 360) % 360 };
        }
      }
    }
    if (л) улицаТут = { ...л, ключ: ключМеста() };        // карту увели в сторону, плиток места нет — остаётся найденное раньше
    подпись();
  }

  async function открыть() {
    if (грузим || !видна()) return; грузим = true;
    try {
      await скрипт('maplibre-gl.js');
      м = new maplibregl.Map({ container: 'karta', style: пустой(), center: [С.где.lon, С.где.lat], zoom: 16.4, bearing: поворот, attributionControl: { compact: true }, dragRotate: false, pitchWithRotate: false, touchPitch: false, maxPitch: 0, fadeDuration: 0 });
    } catch (e) { м = null; без(true); режим(С.карта); return; }
    м.touchZoomRotate.disableRotation(); м.keyboard.disableRotation();
    const р = document.createElement('div'); р.innerHTML = кольцо();
    маркер = new maplibregl.Marker({ element: р, rotationAlignment: 'map', pitchAlignment: 'map' }).setLngLat([С.где.lon, С.где.lat]).addTo(м); стрелки();
    м.on('dragstart', () => { палец = true; слежение = false; $('kCentr').classList.add('nado'); }); м.on('dragend', () => { палец = false; });
    м.on('data', (e) => { if (e.dataType === 'source' && e.tile && e.sourceId !== 'kibla' && e.tile.state === 'loaded') { плиток++; if (!$('bezkarty').hidden) без(false); } });
    м.on('error', (e) => { if (e && e.sourceId && e.sourceId !== 'kibla' && !плиток && ++ошибок === 4) дальше(); });
    м.on('idle', найтиУлицу);
    м.on('contextmenu', (e) => { const т = { lat: e.lngLat.lat, lon: e.lngLat.lng }; gpsВыкл(); поставитьМесто({ вид: 'место', точка: true, ...т, имя: имяРядом(т.lat, т.lon) }, true); узнатьИмя(т.lat, т.lon); тост('Место поставлено здесь'); });
    готова = true; режим(С.карта); стиль();
  }
  function режим(р) {
    С.карта = р; сохранить(); document.querySelectorAll('#segKarta button').forEach((b) => b.classList.toggle('on', b.dataset.r === р));
    if (р !== 'kompas') компас.выключить();
    if (р === 'kaaba') повернуть(q(), true); if (р === 'sever') повернуть(0, true);
    if (р === 'kompas' && видна()) компас.включить().then(подпись);
    домой(); подпись();
  }
  function домой() { слежение = true; $('kCentr').classList.remove('nado'); if (м) м.easeTo({ center: [С.где.lon, С.где.lat], bearing: поворот, duration: 400 }); }
  const сторона = (азимут) => СТОРОНЫ[Math.round(((азимут - q() + 360) % 360) / 45) % 8];
  const знак = (и, текст) => '<p class="zn"><svg class="i" aria-hidden="true"><use href="#i-' + и + '"/></svg><span>' + текст + '</span></p>';
  function солнце() {
    const t = теперь(), светит = Н.солнцеВысоко(t, С.где.lat, С.где.lon) > 3, а = азимутСолнца(t, С.где.lat, С.где.lon);
    document.querySelectorAll('[data-solnce]').forEach((g) => { g.toggleAttribute('hidden', !светит); g.setAttribute('transform', 'rotate(' + а.toFixed(1) + ' 132 132)'); });
    const рядом = Math.abs(((а - q() + 540) % 360) - 180) < 8;
    return !светит ? '' : рядом ? знак('solnce', 'Встаньте <strong>лицом к солнцу</strong>: Кааба сейчас там же') : знак('solnce', 'Встаньте так, чтобы солнце было <strong>' + сторона(а) + '</strong>, как на кольце');
  }
  function улица() {
    const у = улицаТут; if (!у || !точна() || у.ключ !== ключМеста()) return '';
    const имя = э(у.имя[0].toUpperCase() + у.имя.slice(1)), точность = С.где.точка ? 0 : С.где.точность;
    if (у.д >= Math.max(15, точность)) return знак('ulica', '<strong>' + имя + '</strong> — ' + сторона(у.азимут) + ', ' + Math.round(у.д / 10) * 10 + ' м');
    return знак('ulica', (точность > 15 ? 'Рядом: ' : 'Вы здесь: ') + '<strong>' + имя + '</strong>');
  }
  function чужое() {
    if (точна() || (С.где.вид === 'gps' && статусGPS === 'нашёл')) return '';
    if (С.где.вид === 'gps' && статусGPS === 'ищу') return '<p>Ищу ваше место, пока показываю ' + э(С.где.имя) + '.</p>';
    return '<p class="zn"><span>Показываю ' + э(С.где.имя) + ', а не место, где вы стоите.</span><button class="glavn" data-gde>Где я</button></p>';
  }
  function подпись() {
    const к = $('kniz'), у = q(), связь = $('bezkarty').hidden ? '' : '<span class="chut">Карта не загрузилась. Направление верное и без неё.</span>';
    $('kGrad').textContent = Math.round(у) + '°'; $('kKm').textContent = 'до Каабы ' + Math.round(Н.километры(С.где, Н.КААБА)).toLocaleString('ru-RU') + ' км';
    let h = '', точно = false; const поСолнцу = солнце(), низ = (связь ? '<p>' + связь + '</p>' : чужое() + улица()) + поСолнцу;
    if (С.карта === 'kaaba') h = '<b>Кааба — вверх по экрану</b>' + (связь || чужое() || улица() ? низ : '<p>Найдите свою улицу и встаньте так, чтобы она легла как на экране.</p>' + низ);
    else if (С.карта === 'sever') h = '<b>Кааба на ' + ВЕТРА[Math.round(у / 45) % 8] + '</b>' + (связь || чужое() || улица() ? низ : '<p>Золотая линия идёт от вас к Каабе, север сверху.</p>' + низ);
    else if (компас.курс == null) {
      const в = компас.вид;
      h = в === 'нажать' ? '<b>Компас выключен</b><button class="glavn" data-kompas>Включить компас</button>' : в === 'запрещён' ? '<b>Доступ к компасу закрыт</b>Разрешите датчики движения в настройках браузера.'
        : в === 'не бывает' ? '<b>Компаса здесь нет</b>Выберите «Кааба вверх» и вставайте по улице на карте.' : '<b>Ищу компас…</b>Держите телефон ровно, экраном вверх.';
    } else {
      const Δ = ((у - компас.курс + 540) % 360) - 180, [кач, текст] = компас.качество(); точно = Math.abs(Δ) <= 3 && кач === 'хорошо';
      h = '<b>' + (Math.abs(Δ) <= 3 ? 'Вы смотрите на Каабу' : (Δ > 0 ? 'Повернитесь вправо на ' : 'Повернитесь влево на ') + Math.round(Math.abs(Δ)) + '°') + '</b><span class="chut">' + текст + '</span>';
      if (точно && !совпало && navigator.vibrate) navigator.vibrate(40); совпало = точно;
    }
    if (к.dataset.h !== h) { к.innerHTML = h; к.dataset.h = h; } к.classList.toggle('tochno', точно);
  }
  let подпВ = 0;
  function кадр() {
    if (С.карта === 'kompas' && компас.курс != null && видна()) {
      if (!палец) { поворот = компас.курс; if (м) м.setBearing(поворот); стрелки(); }
      if (теперь() - подпВ > 160) { подпВ = теперь(); подпись(); }
    }
    requestAnimationFrame(кадр);
  }
  requestAnimationFrame(кадр);
  return { открыть, режим, домой, подпись, тема() { if (готова) стиль(); },
    место(вернуть) { if (маркер) маркер.setLngLat([С.где.lon, С.где.lat]); if (м && м.getSource && готова) { try { линия(); } catch (e) { /* стиль ещё грузится — линия ляжет с ним */ } } if (С.карта === 'kaaba') повернуть(q()); стрелки(); if (вернуть || слежение) домой(); подпись(); },
    зум(d) { if (м) м.easeTo({ zoom: м.getZoom() + d, duration: 220 }); }, размер() { if (м) м.resize(); }, снова() { if (готова && !$('bezkarty').hidden) { степень = 0; стиль(); } }, get м() { return м; } };
})();

// ---------- окна
function спискиМест() {
  const тут = (а) => Н.километры(а, С.где) < 0.05 && С.где.вид !== 'gps';
  $('gps').classList.toggle('on', С.где.вид === 'gps');
  показатьМесто();
  const есть = С.места.some((а) => Н.километры(а, С.где) < 0.5);
  $('spisok').innerHTML = (есть ? '' : '<button class="stroka" data-add><svg class="i"><use href="#i-plus"/></svg><span><b>Сохранить «' + э(С.где.имя) + '»</b><i>Текущее место</i></span></button>')
    + С.места.map((а, i) => '<div class="stroka moeMesto' + (тут(а) ? ' on' : '') + '"><button data-m="' + i + '"><b>' + э(а.имя) + '</b><i>' + э(подписьМеста({ ...а, регион: а.регион || регионРядом(а) })) + '</i></button><button class="kn" data-im="' + i + '" aria-label="Переименовать ' + э(а.имя) + '"><svg class="i"><use href="#i-pero"/></svg></button><button class="kn" data-del="' + i + '" aria-label="Удалить ' + э(а.имя) + '"><svg class="i"><use href="#i-krest"/></svg></button></div>').join('');
}
let порядокМест = [], номерУдаления = 0, переименовать = null;
const удалённые = new Map();
function местоВозврата() { ($('dMesto').open ? $('vozvratV') : $('vozvrat')).append($('vozvratSoob')); }
function показатьВозврат() {
  $('vozvratSoob').innerHTML = [...удалённые].map(([i, { место }]) => '<div class="vozvratStroka"><span>«' + э(место.имя) + '» убрано</span><button data-vern="' + i + '">Вернуть</button></div>').join('');
}
function убратьМесто(i) {
  if (!удалённые.size) порядокМест = [...С.места];
  const [место] = С.места.splice(i, 1), номер = ++номерУдаления;
  const таймер = setTimeout(() => { удалённые.delete(номер); показатьВозврат(); }, 6000);
  удалённые.set(номер, { место, таймер });
  сохранить(); спискиМест(); обновитьПоиск(); показатьВозврат();
  $('vozvratSoob').querySelector('[data-vern="' + номер + '"]').focus({ preventScroll: true });
}
function выбратьМесто(x) {
  gpsВыкл(); поставитьМесто({ вид: 'место', имя: x.имя, lat: x.lat, lon: x.lon, пояс: x.пояс, регион: x.регион || регионРядом(x) });
  $('dMesto').close();
}
function окноНастроек() {
  const н = С.н, поле = (имя, под, тело, кл = '') => '<label class="pole ' + кл + '"><span>' + имя + (под ? '<i>' + под + '</i>' : '') + '</span>' + тело + '</label>';
  const выбор = (k, сп) => '<select data-n="' + k + '">' + сп.map(([v, т]) => '<option value="' + v + '"' + (String(н[k]) === String(v) ? ' selected' : '') + '>' + т + '</option>').join('') + '</select>';
  $('nastrTelo').innerHTML = '<h2 id="nastrZag">Настройки</h2><div class="temy" role="radiogroup" aria-label="Тема">'
    + Object.entries(ТЕМЫ).map(([k, т]) => '<button type="button" role="radio" aria-checked="' + (k === цветСейчас) + '" data-cvet="' + k + '" style="--d:' + т.den[1] + ';--n:' + т.noch[0] + ';--da:' + т.den[5] + ';--na:' + т.noch[5] + '"><span aria-hidden="true"' + (т.znak ? ' style="background:' + т.znak + '"' : '') + '></span>' + т.имя + '</button>').join('') + '</div>'
    + поле('День и ночь', 'когда светлый вид, когда тёмный', выбор('тема', [['авто', 'По солнцу'], ['день', 'Светлый'], ['ночь', 'Тёмный']]))
    + поле('Мой утренний', 'минут до восхода <strong id="itogUtro"></strong>', '<input type="number" data-n="утро" min="20" max="180" value="' + э(н.утро) + '">')
    + поле('Тахаджуд', 'минут до моего утреннего <strong id="itogTah"></strong>', '<input type="text" data-n="тахаджуд" value="' + э(н.тахаджуд.join(', ')) + '">')
    + поле('Метод', 'сам: Татарстан — таблица ДУМ РТ, Россия — расчёт, Грузия — 18°/17°', выбор('метод', [['авто', 'Сам'], ...Object.entries(НАЗВАНИЯ)]), 'metodPole')
    + поле('Аср', '', выбор('кратность', [[2, 'Ханафи'], [1, 'Одна тень']]))
    + поле('Учитывать высоту', 'в горах восход раньше, закат позже; таблица ДУМ РТ высоту не учитывает', '<input type="checkbox" data-n="высота"' + (н.высота ? ' checked' : '') + '>')
    + поле('Дата по хиджре', 'сдвиг, если у муфтията другой день', выбор('хиджра', [[-1, '−1 день'], [0, 'как есть'], [1, '+1 день']]))
    + '<h3 id="poprZag"></h3><div class="popr" id="poprPolya"></div>';
  итогиНастроек();
}
function итогиНастроек() {
  const д = день(0), к = чьиПоправки(), п = $('poprPolya');
  $('itogUtro').textContent = д.моё == null ? 'сегодня нет времени' : 'сегодня в ' + ч(д.моё, пояс);
  $('itogTah').textContent = д.тахаджуд.length ? 'сегодня в ' + д.тахаджуд.map((x) => ч(x, пояс)).join(', ') : 'сегодня нет времени';
  if (п.dataset.metod === к) return;
  $('poprZag').textContent = 'Поправки: ' + (НАЗВАНИЯ[к] || 'таблица ДУМ РТ') + ', минут';
  п.dataset.metod = к;
  п.innerHTML = [['фаджр', 'Фаджр'], ['восход', 'Восход'], ['зухр', 'Зухр'], ['аср', 'Аср'], ['магриб', 'Магриб'], ['иша', 'Иша']].map(([k, т]) => '<label>' + т + '<input type="number" data-p="' + k + '" min="-60" max="60" value="' + э(С.н.поправкиПо[к][k] || 0) + '"></label>').join('');
}

// ---------- кнопка «Назад» телефона: закрывает верхнее окно, с «Каабы» ведёт на «Время», с «Времени» — выходит
const назад = (() => {
  const слои = []; let записей = (history.state || {}).слой || 0, ждём = 0;
  const где = () => (history.state || {}).слой || 0;
  function сверить() {
    if (ждём) return;
    while (записей < слои.length) history.pushState({ слой: ++записей }, '');
    if (записей > слои.length) { ждём = setTimeout(() => { ждём = 0; записей = где(); }, 1500); history.go(слои.length - записей); }
  }
  addEventListener('popstate', () => {
    записей = где();
    if (ждём) { clearTimeout(ждём); ждём = 0; } else while (слои.length > записей) слои.pop()();
    сверить();
  });
  return { войти(с) { if (!слои.includes(с)) { слои.push(с); сверить(); } }, выйти(с) { const i = слои.indexOf(с); if (i >= 0) { слои.splice(i, 1); сверить(); } }, сверить };
})();
const слоиОкон = new Map();
function слойОкна(д) {
  if (!слоиОкон.has(д)) { const с = () => { if (д === $('dNastr')) проверитьПоле(); д.close(); }; слоиОкон.set(д, с); д.addEventListener('close', () => назад.выйти(с)); }
  return слоиОкон.get(д);
}
назад.сверить();

// ---------- экран не гаснет, пока открыта «Кааба»
let замок = null, берёмЗамок = false;
async function неГаснуть() {
  const надо = () => document.body.dataset.vid === 'kibla' && !document.hidden;
  if (!navigator.wakeLock || берёмЗамок) return;
  if (надо() && !замок) {
    берёмЗамок = true;
    try { const з = await navigator.wakeLock.request('screen'); замок = з; з.addEventListener('release', () => { if (замок === з) замок = null; }); } catch (e) { /* телефон не дал — не страшно */ }
    берёмЗамок = false;
  }
  if (!надо() && замок) { const з = замок; замок = null; з.release().catch(() => {}); }
}
function показать(v) {
  document.body.dataset.vid = v; document.querySelectorAll('nav button').forEach((x) => x.classList.toggle('on', x.dataset.v === v));
  карта.открыть(); карта.размер(); полосаТелефона();
  if (v !== 'kibla') компас.выключить(); else if (С.карта === 'kompas') карта.режим('kompas');
  неГаснуть();
}
const слойКарты = () => показать('vremya');

// ---------- халяль рядом: отметки участников OpenStreetMap (Overpass, без ключа); последнее найденное — в памяти телефона
const халяль = (() => {
  const КЛ = 'namaz-halal', ШАГИ = [10, 40, 120], СЕРВЕРЫ = ['https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter'];
  const ЕДА = { restaurant: 'ресторан', cafe: 'кафе', fast_food: 'быстрая еда', food_court: 'фудкорт', canteen: 'столовая', ice_cream: 'мороженое' };
  const ЛАВКА = { supermarket: 'супермаркет', convenience: 'продукты', butcher: 'мясная лавка', bakery: 'пекарня', confectionery: 'кондитерская', pastry: 'кондитерская', deli: 'кулинария' };
  const ДНИ = { Mo: 'пн', Tu: 'вт', We: 'ср', Th: 'чт', Fr: 'пт', Sa: 'сб', Su: 'вс', PH: 'праздники', off: 'выходной', closed: 'закрыто' };
  let запас = null, вид = 'eda', ищу = 0, сбой = false, номер = 0;
  try { const x = JSON.parse(localStorage.getItem(КЛ) || 'null'); if (x && Array.isArray(x.места) && Number.isFinite(x.lat)) запас = x; } catch (e) { /* памяти нет — найдём заново */ }
  const открыто = () => $('dHalal').open, близко = () => запас && Н.километры(запас, С.где) < 3;
  const путь = (км) => (км < 1 ? Math.max(10, Math.round(км * 100) * 10) + ' м' : (км < 10 ? км.toFixed(1).replace('.', ',') : Math.round(км)) + ' км');
  const часыРаботы = (s) => (s === '24/7' ? 'круглосуточно' : s.replace(/\b(Mo|Tu|We|Th|Fr|Sa|Su|PH|off|closed)\b/g, (x) => ДНИ[x]).replace(/;\s*/g, '; ').replace(/,(?=\S)/g, ', '));
  // Имя должно читаться: русское, латиница, иначе грузинское — русскими буквами; как на вывеске — внутри карточки.
  const ГРУЗ = Object.fromEntries([...'აბგდევზთიკლმნოპჟრსტუფქღყშჩცძწჭხჯჰ'].map((x, i) => [x, 'а б г д е в з т и к л м н о п ж р с т у п к г к ш ч ц дз ц ч х дж х'.split(' ')[i]]));
  const читается = (s) => s && /[a-zа-яё]/i.test(s) ? s : '', русскими = (s) => { const р = [...s].map((x) => ГРУЗ[x] ?? x).join(''); return р === s ? s : р.replace(/(^|\s)\S/g, (x) => x.toUpperCase()); };
  const имяМеста = (т) => т['name:ru'] || читается(т.name) || т['name:en'] || т.int_name || читается(т.brand) || (т.name ? русскими(т.name) : 'Без названия');
  function разобрать(эл) {
    const out = [];
    for (const x of эл) {
      const т = x.tags || {}, lat = x.lat ?? x.center?.lat, lon = x.lon ?? x.center?.lon, вид = ЕДА[т.amenity] ? 'eda' : т.shop ? 'magazin' : '';
      if (!вид || !Number.isFinite(lat) || !Number.isFinite(lon) || /^(closed|off)$/.test(т.opening_hours || '')) continue;
      const м = { ид: x.type[0] + x.id, вид, имя: имяМеста(т), вывеска: т.name && !читается(т.name) ? т.name : undefined, что: ЕДА[т.amenity] || ЛАВКА[т.shop] || 'магазин', lat, lon, только: т['diet:halal'] === 'only' || undefined,
        адрес: [т['addr:city'], т['addr:street'], т['addr:housenumber']].filter(Boolean).join(', ') || undefined, часы: т.opening_hours, тел: (т.phone || т['contact:phone'] || т['contact:mobile'] || '').split(';')[0].trim() || undefined };
      if (!out.some((y) => y.имя === м.имя && Н.километры(y, м) < 0.05)) out.push(м);
    }
    return out;
  }
  async function спросить(км) {
    const г = запрос, q = (т) => 'nwr(around:' + км * 1000 + ',' + г.lat + ',' + г.lon + ')' + т + ';', тело = new URLSearchParams({ data: '[out:json][timeout:15];(' + q('["diet:halal"~"^(yes|only)$"]') + q('["cuisine"~"(^|;)halal"]') + ');out center tags;' });
    const один = async (u) => {
      const c = new AbortController(), т = setTimeout(() => c.abort(), 16000);
      try { const о = await fetch(u, { method: 'POST', body: тело, signal: c.signal }); if (!о.ok) throw new Error(о.status); const д = await о.json(); if (!Array.isArray(д.elements) || (д.remark && !д.elements.length)) throw new Error('не ответил'); return разобрать(д.elements); } finally { clearTimeout(т); }
    };
    // Второй сервер — если первый отказал или молчит 5 секунд. Оба заняты — один повтор через 4 секунды.
    const ход = () => { let есть = false; const а = один(СЕРВЕРЫ[0]).then((x) => { есть = true; return x; }); return Promise.any([а, Promise.race([а.catch(() => {}), пауза(5000)]).then(() => { if (есть) throw new Error('уже есть'); return один(СЕРВЕРЫ[1]); })]); };
    try { return await ход(); } catch (e) { if (navigator.onLine === false) throw e; await пауза(4000); return ход(); }
  }
  const пауза = (мс) => new Promise((г) => setTimeout(г, мс));
  let запрос = null;
  async function найти(км) {
    const мой = ++номер; запрос = { lat: +С.где.lat.toFixed(3), lon: +С.где.lon.toFixed(3) }; сбой = false;      // место округляем до 100 м
    for (;;) {
      ищу = км; показать();
      let места; try { места = await спросить(км); } catch (e) { if (мой === номер) { ищу = 0; сбой = navigator.onLine === false ? 'сеть' : 'занят'; показать(); } return; }
      if (мой !== номер) return;
      запас = { ...запрос, км, когда: теперь(), места };
      try { localStorage.setItem(КЛ, JSON.stringify(запас)); } catch (e) { /* не поместилось — обойдёмся */ }
      if (км < 40 && !места.some((м) => м.вид === 'eda')) { км = 40; continue; }
      ищу = 0; return показать();
    }
  }
  function где() {
    if (!открыто()) return;
    const г = С.где, свежо = г.вид === 'gps' && статусGPS === 'нашёл';
    $('halalGde').innerHTML = '<span>' + (свежо ? 'От вас: ' : г.вид === 'gps' && статусGPS === 'ищу' ? 'Ищу вас, пока от места: ' : 'От точки: ') + '<strong>' + э(г.имя) + '</strong></span>' + (свежо ? '' : '<button class="glavn" data-gde>Где я</button>');
    const т = г.lon.toFixed(4) + ',' + г.lat.toFixed(4), ссылка = (u, имя) => '<a href="' + u + '" target="_blank" rel="noopener">' + имя + '</a>', слово = encodeURIComponent('халяль');
    $('halalEshe').innerHTML = ссылка('https://yandex.ru/maps/?text=' + слово + '&ll=' + т + '&z=13', 'Яндекс Карты') + (Н.методПоПоясу(пояс) === 'дум' ? ссылка('https://2gis.ru/search/' + слово + '?m=' + т + '/13', '2ГИС') : '') + ссылка('https://www.google.com/maps/search/halal/@' + г.lat.toFixed(4) + ',' + г.lon.toFixed(4) + ',13z', 'Google Карты');
  }
  function строка(м) {
    const тел = (м.тел || '').replace(/[^\d+]/g, '');
    return '<details class="stroka hm" data-hm="' + э(м.ид) + '"><summary><b>' + э(м.имя) + '</b><i>' + э(м.что) + ' · ' + путь(м.пути) + (м.только ? ' · только халяль' : '') + '</i></summary><div>'
      + [м.вывеска && 'На вывеске: ' + э(м.вывеска), м.адрес && э(м.адрес), м.часы && 'Часы: ' + э(часыРаботы(м.часы)), тел && 'Телефон: <a href="tel:' + тел + '">' + э(м.тел) + '</a>'].filter(Boolean).map((x) => '<p>' + x + '</p>').join('')
      + '<a class="glavn" target="_blank" rel="noopener" href="https://yandex.ru/maps/?rtext=~' + м.lat + ',' + м.lon + '&rtt=auto">Маршрут</a></div></details>';
  }
  function показать() {
    if (!открыто()) return;
    где();
    const есть = близко(), все = есть ? запас.места.map((м) => ({ ...м, пути: Н.километры(С.где, м) })).sort((a, b) => a.пути - b.пути) : [], ряд = все.filter((м) => м.вид === вид).slice(0, 60);
    for (const b of $('segHalal').children) { const n = все.filter((м) => м.вид === b.dataset.h).length; b.classList.toggle('on', b.dataset.h === вид); b.textContent = (b.dataset.h === 'eda' ? 'Поесть' : 'Магазины') + (есть ? ' ' + n : ''); }
    const дата = есть ? new Intl.DateTimeFormat('ru-RU', { timeZone: пояс, day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(запас.когда) : '';
    const дальше = есть ? ШАГИ.find((x) => x > запас.км) : 0;
    const h = (ищу ? '<p class="melko">Ищу в ' + ищу + ' км…</p>' : сбой ? '<p class="melko">' + (есть ? (сбой === 'сеть' ? 'Нет связи.' : 'Открытая карта сейчас не отвечает.') + ' Показываю найденное ' + дата + '.' : сбой === 'сеть' ? 'Не получилось: для поиска нужна сеть.' : 'Открытая карта сейчас не отвечает. Попробуйте через минуту или поищите по картам ниже.') + ' <button class="ssylka" data-esche="' + (есть ? запас.км : ШАГИ[0]) + '">Повторить</button></p>' : '')
      + ряд.map(строка).join('') + (есть && !ищу && !ряд.length ? '<p class="melko">В ' + запас.км + ' км на открытой карте отметок нет. Это не значит, что мест нет: поищите по картам ниже.</p>' : '')
      + (дальше && !ищу && !сбой ? '<button class="zakr" data-esche="' + дальше + '">Искать дальше, до ' + дальше + ' км</button>' : '');
    const п = $('halalSpisok'); if (п.dataset.h === h) return;
    const развёрнуты = new Set([...п.querySelectorAll('details[open]')].map((x) => x.dataset.hm));
    п.innerHTML = h; п.dataset.h = h; п.querySelectorAll('details').forEach((x) => { x.open = развёрнуты.has(x.dataset.hm); });
  }
  const начать = () => { if (!близко()) найти(ШАГИ[0]); else if (теперь() - запас.когда > 864e5) найти(запас.км); else показать(); };
  $('segHalal').onclick = (e) => { const b = e.target.closest('button'); if (b) { вид = b.dataset.h; показать(); } };
  $('dHalal').addEventListener('click', (e) => { const b = e.target.closest('[data-esche]'); if (b) найти(+b.dataset.esche); if (e.target.closest('[data-gde]')) gpsВкл(true); });
  return { где, место() { if (открыто()) { if (близко()) показать(); else начать(); } }, открыть() { сбой = false; $('dHalal').showModal(); назад.войти(слойОкна($('dHalal'))); начать(); } };
})();
$('halalKn').onclick = () => халяль.открыть();
// Небо лежит под шапкой и отсчётом одной картинкой: шапка — верх, отсчёт — продолжение.
{ const шапка = document.querySelector('header'), меры = () => { const s = document.documentElement.style; s.setProperty('--hh', шапка.offsetHeight + 'px'); s.setProperty('--hv', $('verh').offsetHeight + 'px'); }; const о = new ResizeObserver(меры); о.observe(шапка); о.observe($('verh')); }

// ---------- нажатия
let найдено = [], номерПоиска = 0, запросПоиска = '', сетевыеМеста = [], поискИдёт = false, нетСвязи = false;
function обновитьПоиск() {
  if (!запросПоиска) return;
  найдено = результаты(запросПоиска, сетевыеМеста);
  $('naideno').innerHTML = найдено.length ? найдено.map((x, i) => '<button class="stroka" data-f="' + i + '"><span><b>' + э(x.имя) + '</b><i>' + э(подписьМеста(x)) + '</i></span></button>').join('')
    : '<p class="melko">' + (поискИдёт ? 'Ищу…' : нетСвязи ? 'Нет связи, а в памяти такого места нет. Попробуйте ближайший город.' : 'Не нашёл. Проверьте название.') + '</p>';
}
$('mesto').onclick = () => { спискиМест(); $('naideno').innerHTML = ''; $('q').value = ''; $('dMesto').showModal(); местоВозврата(); назад.войти(слойОкна($('dMesto'))); };
$('nastr').onclick = () => { окноНастроек(); $('dNastr').showModal(); назад.войти(слойОкна($('dNastr'))); };
document.querySelectorAll('dialog').forEach((d) => d.addEventListener('click', (e) => { if (e.target === d || e.target.closest('[data-zakr]')) { if (d === $('dNastr')) проверитьПоле(); d.close(); } }));
$('dNastr').addEventListener('cancel', проверитьПоле);
$('dMesto').addEventListener('close', () => { номерПоиска++; запросПоиска = ''; местоВозврата(); });
$('gdeYa').onclick = () => gpsВкл(true);
$('gps').onclick = () => { gpsВкл(true); $('dMesto').close(); };
$('q').oninput = () => { номерПоиска++; запросПоиска = ''; $('naideno').innerHTML = ''; };
$('poisk').onsubmit = async (e) => {
  e.preventDefault(); const v = $('q').value.trim(); if (v.length < 2) return;
  const номер = ++номерПоиска;
  запросПоиска = v; поискИдёт = true; нетСвязи = false; сетевыеМеста = []; обновитьПоиск();
  let места = [], ошибка = false;
  try { места = await искать(v); } catch (x) { ошибка = true; }
  if (номер !== номерПоиска || !$('dMesto').open) return;
  сетевыеМеста = места; нетСвязи = ошибка; поискИдёт = false; обновитьПоиск();
};
$('naideno').onclick = (e) => { const b = e.target.closest('[data-f]'); if (b) выбратьМесто(найдено[+b.dataset.f]); };
$('spisok').onclick = (e) => {
  const у = e.target.closest('[data-del]'), и = e.target.closest('[data-im]'), в = e.target.closest('[data-m]');
  if (e.target.closest('[data-add]')) {
    const { имя, lat, lon, регион } = С.где, место = { имя, lat, lon, регион };
    С.места.push(место); if (удалённые.size) порядокМест.push(место);
    сохранить(); спискиМест(); обновитьПоиск(); return тост('Сохранено');
  }
  if (у) return убратьМесто(+у.dataset.del);
  if (и) {
    переименовать = С.места[+и.dataset.im]; $('novoeImya').value = переименовать.имя;
    $('dImya').showModal(); назад.войти(слойОкна($('dImya'))); $('novoeImya').select(); return;
  }
  if (в) выбратьМесто(С.места[+в.dataset.m]);
};
$('vozvratSoob').onclick = (e) => {
  const b = e.target.closest('[data-vern]');
  if (!b) return;
  const номер = +b.dataset.vern, запись = удалённые.get(номер);
  if (!запись) return;
  const { место, таймер } = запись;
  const дальше = порядокМест.slice(порядокМест.indexOf(место) + 1).find((x) => С.места.includes(x));
  С.места.splice(дальше ? С.места.indexOf(дальше) : С.места.length, 0, место);
  clearTimeout(таймер); удалённые.delete(номер);
  сохранить(); спискиМест(); обновитьПоиск(); показатьВозврат();
  if ($('dMesto').open) $('spisok').querySelector('[data-m="' + С.места.indexOf(место) + '"]').focus();
};
$('imyaForma').onsubmit = (e) => {
  e.preventDefault(); const x = переименовать, имя = $('novoeImya').value.trim();
  if (!имя) { $('novoeImya').focus(); return; }
  if (С.где.вид !== 'gps' && С.где.имя === x.имя && Н.километры(С.где, x) < 0.05) С.где.имя = имя;
  x.имя = имя; сохранить(); $('dImya').close(); спискиМест(); обновитьПоиск(); рисовать();
  $('spisok').querySelector('[data-im="' + С.места.indexOf(x) + '"]').focus({ preventScroll: true });
};
function вводНастроек(поле, конец) {
  const n = поле.dataset.n, p = поле.dataset.p, v = поле.value;
  if (!конец && (!поле.matches('input[type=number],input[type=text]') || !v.trim() || поле.validity.badInput)) return;
  if (p) С.н.поправкиПо[чьиПоправки()][p] = Math.max(-60, Math.min(60, Math.round(+v) || 0));
  else if (n === 'утро') С.н.утро = Math.max(20, Math.min(180, Math.round(+v) || 90));
  else if (n === 'тахаджуд') { const м = (v.match(/\d+/g) || []).map(Number).filter((x) => x > 0 && x <= 240).slice(0, 4).sort((a, b) => b - a); С.н.тахаджуд = м.length ? м : [30, 25, 20]; }
  else if (n === 'высота') С.н.высота = поле.checked; else if (n) С.н[n] = n === 'кратность' || n === 'хиджра' ? +v : v;
  if (конец && поле.matches('input[type=number],input[type=text]')) поле.value = p ? С.н.поправкиПо[чьиПоправки()][p] : n === 'тахаджуд' ? С.н.тахаджуд.join(', ') : С.н[n];
  сохранить(); посчитать();
}
function проверитьПоле() {
  const поле = document.activeElement;
  if (поле.matches('#nastrTelo input[type=number],#nastrTelo input[type=text]')) вводНастроек(поле, true);
}
$('nastrTelo').onclick = (e) => {
  const b = e.target.closest('[data-cvet]'); if (!b) return;
  С.н.цвет = b.dataset.cvet; сохранить(); рисовать();
  $('nastrTelo').querySelectorAll('[data-cvet]').forEach((x) => x.setAttribute('aria-checked', x === b));
};
$('nastrTelo').oninput = (e) => вводНастроек(e.target, false);
$('nastrTelo').onchange = (e) => вводНастроек(e.target, true);
$('segDen').onclick = (e) => { const b = e.target.closest('button'); if (b) { деньВид = +b.dataset.d; деньСам = false; рисовать(); } };
$('segKarta').onclick = (e) => { const b = e.target.closest('button'); if (b) карта.режим(b.dataset.r); };
$('kniz').onclick = (e) => { if (e.target.closest('[data-gde]')) gpsВкл(true); if (e.target.closest('[data-kompas]')) компас.включить().then(() => карта.подпись()); };
$('kPlus').onclick = () => карта.зум(1); $('kMinus').onclick = () => карта.зум(-1); $('kCentr').onclick = () => карта.домой();
document.querySelector('nav').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; if (b.hasAttribute('data-halal')) return халяль.открыть(); показать(b.dataset.v); if (b.dataset.v === 'kibla') назад.войти(слойКарты); else назад.выйти(слойКарты); };

// ---------- ход времени
let минута = 0;
setInterval(() => { if (document.hidden) return; const t = теперь(), м = Math.floor(t / МИН); if (м !== минута) { минута = м; if (Н.датаМеста(t, пояс) + пояс !== dayKey) посчитать(); else рисовать(); } else отсчёт(); }, 1000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) посчитать(); неГаснуть(); обновиться(); });
new ResizeObserver(() => $('kibla').style.setProperty('--kniz', $('kniz').offsetHeight + 'px')).observe($('kniz'));
addEventListener('online', () => карта.снова()); addEventListener('resize', () => { карта.открыть(); карта.размер(); });
С.где.пояс = поясМеста(С.где); посчитать(); карта.режим(С.карта); карта.открыть();
if (С.где.вид === 'gps') gpsВкл(false);
// Новая версия встала — перечитать страницу один раз, но не под руками: сразу после открытия или когда приложение свёрнуто.
let новаяВерсия = false;
function обновиться() { if (новаяВерсия && (performance.now() < 10000 || document.hidden) && !document.querySelector('dialog[open]')) { новаяВерсия = false; location.reload(); } }
if ('serviceWorker' in navigator) {
  let стояла = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (стояла) { новаяВерсия = true; обновиться(); } стояла = true; });
}
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
