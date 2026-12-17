"use strict";

const sources = [
  ["Хусари, учебный", "everyayah", "https://everyayah.com/data/Husary_Muallim_128kbps/112001.mp3"],
  ["Миншави, учебный", "everyayah", "https://everyayah.com/data/Minshawy_Teacher_128kbps/112001.mp3"],
  ["Хусари", "islamic.network · 128 kbps", "https://cdn.islamic.network/quran/audio/128/ar.husary/6222.mp3"],
  ["Хусари 64 kbps", "islamic.network", "https://cdn.islamic.network/quran/audio/64/ar.husary/6222.mp3"],
  ["Азан", "Wikimedia", "https://upload.wikimedia.org/wikipedia/commons/b/b0/Beautiful_adhan.ogg"]
];
const byId = id => document.getElementById(id);
const player = new Audio();
const voice = new Audio();
const rows = [];
let cancelCurrent = null;
let batch = false;
let recording = false;
let voiceURL;
let stopMic;

function controls() {
  byId("all").disabled = batch || recording;
  byId("record").disabled = batch || recording;
  byId("listen").disabled = batch || recording || !voiceURL;
  rows.forEach(row => row.button.disabled = batch || recording);
}

function status(row, state, message) {
  row.state.dataset.state = state;
  row.state.textContent = message;
  const done = rows.filter(r => ["ok", "bad"].includes(r.state.dataset.state)).length;
  const good = rows.filter(r => r.state.dataset.state === "ok").length;
  byId("summary").value = done === rows.length ? "Играет " + good + " из " + done : "Проверено " + done + " из " + rows.length;
}

function stopAudio() {
  if (cancelCurrent) cancelCurrent();
  if (!voice.paused) {
    voice.pause();
    byId("mic-info").textContent = "Прослушивание остановлено.";
  }
}

const mediaErrors = ["Неизвестная ошибка", "Загрузка прервана", "Ошибка сети",
  "Ошибка декодирования", "Источник или формат недоступен"];

function testSource(index, short) {
  stopAudio();
  const row = rows[index];
  const previous = [row.state.dataset.state, row.state.textContent];
  status(row, "pending", "Загружается…");
  row.button.classList.add("active");
  return new Promise(resolve => {
    let timer;
    let started = false;
    let finished = false;
    function finish(reason, cancelled = false) {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      player.onplaying = player.onended = player.onerror = null;
      player.pause();
      player.removeAttribute("src");
      player.load();
      row.button.classList.remove("active");
      cancelCurrent = null;
      if (reason) status(row, "bad", "❌ Не загрузилось · " + reason);
      else if (cancelled && !started) status(row, ...previous);
      resolve();
    }
    cancelCurrent = () => finish(null, true);
    player.onplaying = () => {
      if (started) return;
      started = true;
      clearTimeout(timer);
      status(row, "ok", "✅ Играет");
      if (short || index === 4) timer = setTimeout(finish, short ? 2000 : 10000);
    };
    player.onended = () => finish(started ? null : "Пустая запись");
    player.onerror = () => finish(mediaErrors[player.error?.code || 0]);
    timer = setTimeout(() => finish("Нет воспроизведения за 15 с"), 15000);
    player.volume = short ? 0.18 : 1;
    player.src = sources[index][2];
    player.play().catch(error => finish(error.name === "NotAllowedError" ? "Браузер запретил запуск" :
      mediaErrors[player.error?.code || 0]));
  });
}

sources.forEach(([name, provider], index) => {
  const item = document.createElement("div");
  item.className = "source";
  const button = document.createElement("button");
  button.type = "button";
  button.setAttribute("aria-label", name + " (" + provider + ")");
  const icon = document.createElement("span");
  icon.className = "play-icon";
  icon.setAttribute("aria-hidden", "true");
  const label = document.createElement("span");
  label.textContent = name;
  const small = document.createElement("small");
  small.textContent = provider;
  label.append(small);
  button.append(icon, label);
  const state = document.createElement("span");
  state.className = "state";
  state.dataset.state = "idle";
  state.textContent = "Не проверено";
  state.setAttribute("role", "status");
  state.id = "status-" + index;
  button.setAttribute("aria-describedby", state.id);
  item.append(button, state);
  byId("sources").append(item);
  rows.push({button, state});
  button.onclick = () => {
    if (button.classList.contains("active")) stopAudio();
    else testSource(index, false);
  };
});

byId("all").onclick = async () => {
  batch = true;
  controls();
  stopAudio();
  rows.forEach(row => status(row, "idle", "В очереди"));
  try {
    for (let index = 0; index < sources.length; index++) await testSource(index, true);
  } finally {
    batch = false;
    controls();
  }
};

byId("record").onclick = async () => {
  stopAudio();
  const info = byId("mic-info");
  if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
    info.textContent = window.isSecureContext ? "Этот браузер не поддерживает запись." : "Для записи откройте страницу по HTTPS.";
    return;
  }
  recording = true;
  controls();
  let stream;
  let timer;
  function release() {
    clearTimeout(timer);
    stream?.getTracks().forEach(track => track.stop());
    stopMic = null;
    recording = false;
    controls();
  }
  try {
    info.textContent = "Разрешите браузеру доступ к микрофону.";
    stream = await navigator.mediaDevices.getUserMedia({audio:true});
    const recorder = new MediaRecorder(stream);
    const chunks = [];
    let failed = false;
    recorder.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
    recorder.onerror = () => {
      failed = true;
      info.textContent = "Браузер прервал запись. Попробуйте ещё раз.";
      release();
    };
    recorder.onstop = () => {
      if (!failed && chunks.length) {
        const blob = new Blob(chunks, {type:recorder.mimeType || chunks[0].type});
        if (voiceURL) URL.revokeObjectURL(voiceURL);
        voiceURL = URL.createObjectURL(blob);
        voice.src = voiceURL;
        info.textContent = "Запись готова. Послушайте свой голос.";
      } else if (!failed) info.textContent = "Микрофон не вернул запись.";
      release();
    };
    stopMic = () => { if (recorder.state === "recording") recorder.stop(); };
    recorder.start();
    info.textContent = "Идёт запись. Скажите несколько слов…";
    timer = setTimeout(stopMic, 3000);
  } catch (error) {
    const reasons = {NotAllowedError:"Доступ к микрофону запрещён.", NotFoundError:"Микрофон не найден.",
      NotReadableError:"Микрофон занят или недоступен."};
    info.textContent = reasons[error.name] || "Не удалось записать звук.";
    release();
  }
};

byId("listen").onclick = async () => {
  stopAudio();
  voice.currentTime = 0;
  try {
    await voice.play();
    byId("mic-info").textContent = "Играет ваша запись.";
  } catch {
    byId("mic-info").textContent = "Браузер не смог воспроизвести запись.";
  }
};
voice.onended = () => { byId("mic-info").textContent = "Прослушивание завершено."; };
window.addEventListener("pagehide", () => { stopAudio(); if (stopMic) stopMic(); });

