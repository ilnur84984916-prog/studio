"use strict";
const params = new URLSearchParams(location.search);
const exporting = params.get("export") === "1";
const reader = document.querySelector("#reader");
const content = document.querySelector("#content");
const index = window.VYPUSK_INDEX || [];
const entry = params.has("d") ? index.find(item => item.date === params.get("d")) : index[0];
const escapeHTML = value => String(value ?? "").replace(/[&<>"']/g, ch =>
  ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"})[ch]);
const newsForms = {one:"новость", few:"новости", many:"новостей", other:"новости"};
const newsCount = n => n + " " + newsForms[new Intl.PluralRules("ru").select(n)];
let issue, mode, card = 0, filter = "", toastTimer;

function toast(message) {
  const box = document.querySelector(".toast");
  box.textContent = message;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { box.textContent = ""; }, 3200);
}
function storedMode() {
  try { return localStorage.getItem("vyzhimka.readMode"); } catch { return null; }
}
function meta() {
  return `<p class="meta"><time datetime="${issue.date}">${escapeHTML(issue.dateLabel)}</time>
    <span>${newsCount(issue.news.length)} · ${issue.minutes} мин</span></p>`;
}
const skyline = '<div class="city print" aria-hidden="true"><i class="sun"></i><i class="remote"></i><i class="skyline"></i><i class="river"></i></div>';
const coffee = '<div class="coffee" aria-hidden="true"><div class="coffeesun"></div><i class="saucer"></i><i class="cup"></i><i class="handle"></i><i class="steam"></i></div>';
function art(topic) {
  const icons = {ai:"<b></b>".repeat(4), claude:"<b></b>".repeat(6), chatgpt:"<b></b>".repeat(9),
    gemini:"<b></b><b></b>", food:"<b></b><i></i>", tax:"<b>₽</b>"};
  return `<div class="art a-${escapeHTML(topic)}" aria-hidden="true"><div class="symbol">${icons[topic] || "✦"}</div></div>`;
}
function mainNews() {
  const items = issue.highlights.map(h => `<li>${exporting ? `<span>${escapeHTML(h.text)}</span>` :
    `<button data-jump="${escapeHTML(h.id)}">${escapeHTML(h.text)} <b aria-hidden="true">↗</b></button>`}</li>`).join("");
  return `<aside class="high"><h2>Главное за ночь</h2>${items ? `<ol>${items}</ol>` : `<p>${escapeHTML(issue.quiet)}</p>`}</aside>`;
}
function region(n) {
  return n.region ? `<span class="region">${escapeHTML(n.region)}</span>` : "";
}
function newsBody(n) {
  const date = n.published && new Date(n.published);
  const stamp = date && Number.isFinite(date.getTime()) ? new Intl.DateTimeFormat("ru", {
    timeZone:issue.timeZone, day:"numeric", month:"short", hour:"2-digit", minute:"2-digit"
  }).format(date) + " МСК" : "";
  return `<p class="summary">${escapeHTML(n.summary)}</p>
    <div class="meaning"><h4>Что это значит для тебя</h4><p>${escapeHTML(n.meaning)}</p></div>
    ${n.topic === "tax" ? `<p class="note">${escapeHTML(issue.taxNote)}</p>` : ""}
    <footer class="source"><span>${escapeHTML(n.source)}${stamp ? " · " + escapeHTML(stamp) : ""}</span>
    ${exporting ? "" : `<a href="${escapeHTML(n.link)}" target="_blank" rel="noopener noreferrer" aria-label="Читать в ${escapeHTML(n.source)}">Читать ↗</a>`}</footer>`;
}
function ideaCopy() {
  const idea = issue.idea;
  if (!idea) return `<h2>Идея дня</h2><p>${escapeHTML(issue.quiet)}</p>`;
  return `<div class="kicker">${escapeHTML(idea.label)}</div><h2>${escapeHTML(idea.title)}</h2><p>${escapeHTML(idea.text)}</p>`;
}
function chips() {
  return `<nav class="chips" aria-label="Фильтр тем">${[{id:"",title:"Все"}, ...issue.topics].map(t =>
    `<button data-filter="${escapeHTML(t.id)}" aria-pressed="${t.id === filter}">${escapeHTML(t.title)}</button>`).join("")}
    <button data-add aria-label="＋ Тема">+ Тема</button></nav>`;
}
function sections() {
  return issue.topics.filter(t => !filter || t.id === filter).map(t => {
    const articles = issue.news.filter(n => n.topic === t.id).map(n =>
      `<article id="news-${escapeHTML(n.id)}"><div class="storyhead">${art(t.id)}<div>${region(n)}<h3>${escapeHTML(n.title)}</h3></div></div>${newsBody(n)}</article>`).join("");
    return `<section class="section"><div class="topicline"><h2>${escapeHTML(t.title)}</h2><span></span></div>${articles || `<p>${escapeHTML(issue.quiet)}</p>`}</section>`;
  }).join("");
}
const formatNumber = new Intl.NumberFormat("ru");
const videoDate = new Intl.DateTimeFormat("ru", {day:"numeric", month:"short", year:"numeric", timeZone:"UTC"});

function thumbnail(v) {
  return `<span class="video-thumb"><img alt="" width="480" height="360"
    src="https://i.ytimg.com/vi/${encodeURIComponent(v.id)}/hqdefault.jpg"></span>`;
}
function videoCard(v) {
  const title = escapeHTML(v.titleRu || v.title);
  const original = v.titleRu ? `<p class="video-original">${escapeHTML(v.title)}</p>` : "";
  const url = escapeHTML(v.link);
  const share = "https://t.me/share/url?url=" + encodeURIComponent(v.link);
  return `<article class="video-item">
    <a class="video-cover" href="${url}" target="_blank" rel="noopener noreferrer" aria-label="Смотреть: ${title}">${thumbnail(v)}</a>
    <div><h3>${title}</h3>${original}
    <p class="video-meta">${escapeHTML(v.channel)} · <time datetime="${escapeHTML(v.date)}">${videoDate.format(new Date(v.date))}</time>
      · ${v.minutes} мин · <span aria-label="Просмотров">👁</span> ${formatNumber.format(v.views)} · <span aria-label="Лайков">👍</span> ${formatNumber.format(v.likes)}</p>
    <p class="video-about">${escapeHTML(v.about)}</p><div class="video-actions">
    <a href="${url}" target="_blank" rel="noopener noreferrer">▶ Смотреть</a>
    <a href="${share}" target="_blank" rel="noopener noreferrer">📥 В Библиотеку</a></div></div></article>`;
}
function videoSection() {
  const visible = issue.videos.filter(v => !filter || v.topic === filter);
  if (!visible.length) return "";
  const links = issue.videos.map(v => `<li><a href="${escapeHTML(v.link)}" target="_blank" rel="noopener noreferrer">${escapeHTML(v.link)}</a></li>`).join("");
  return `<section class="section videos"><div class="topicline"><h2>Видео</h2><span></span></div>
    ${visible.map(videoCard).join("")}
    <aside class="transcript-links"><h3>Стенограммы — отправь в «📚 Библиотеку»</h3>
    <p>Пока мастерская не ставит ролики в очередь сама — одно сообщение, и к завтра будут стенограммы</p>
    <ul aria-label="Все ролики выпуска">${links}</ul><button class="copy-links" data-copy>Скопировать ссылки</button></aside></section>`;
}
async function copyVideoLinks() {
  const text = issue.videos.map(v => v.link).join("\n");
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const field = document.createElement("textarea");
    field.value = text;
    field.className = "copy-buffer";
    document.body.append(field);
    field.select();
    let copied = false;
    try { copied = document.execCommand("copy"); } catch {}
    field.remove();
    document.querySelector("[data-copy]")?.focus({preventScroll:true});
    if (!copied) { toast("Выдели ссылки и скопируй их вручную"); return; }
  }
  toast("Скопировано — вставь в тему «📚 Библиотека»");
}
function storyCount() {
  return issue.news.length + 2 + Number(issue.videos.length > 0);
}
function videoStory() {
  const entries = issue.videos.slice(0, 4).map(v => {
    const label = `${thumbnail(v)}<span class="video-story-label"><strong>${escapeHTML(v.titleRu || v.title)}</strong>
      <small>👁 ${formatNumber.format(v.views)}</small></span>`;
    return exporting ? `<div class="story-pick">${label}</div>` :
      `<a class="story-pick" href="${escapeHTML(v.link)}" target="_blank" rel="noopener noreferrer">${label}</a>`;
  }).join("");
  return `<section class="slide video-slide"><header>${exporting ? `<div class="imprint">${escapeHTML(issue.brand)} · ${escapeHTML(issue.dateLabel)}</div>` : ""}
    <h2>Видео дня</h2></header><div class="story-picks">${entries}</div></section>`;
}
function archive() {
  return `<details class="archive"><summary>Прошлые выпуски</summary><ul>${index.map(item =>
    `<li><a href="?d=${encodeURIComponent(item.date)}#gazeta" ${item.date === issue.date ? 'aria-current="page"' : ""}>
    <strong>${escapeHTML(new Intl.DateTimeFormat("ru",{day:"numeric",month:"long",year:"numeric",timeZone:"UTC"}).format(new Date(item.date)))}</strong>
    <small>${newsCount(item.count)} · ${item.minutes} мин</small><span>${escapeHTML(item.highlights[0] || "")}</span></a></li>`).join("")}</ul></details>`;
}
function newspaper() {
  content.innerHTML = `<div class="hero">${skyline}<div class="herotext">${meta()}<h1>Утренняя<br>газета</h1></div></div>
    ${chips()}<div class="layout">${mainNews()}<div class="feed"><div id="sections">${sections()}${videoSection()}</div>
    <aside class="idea">${ideaCopy()}${issue.idea ? `<button class="idea-link" data-jump="${escapeHTML(issue.idea.basedOn)}">К новости ↗</button>` : ""}</aside>
    </div></div>${archive()}<footer class="end"><b>${escapeHTML(issue.brand)}</b><a href="../index.html#home">← Выжимка</a></footer>`;
}
function story() {
  let poster, copy;
  const total = storyCount();
  const isVideo = issue.videos.length > 0 && card === total - 2;
  if (card === 0) {
    poster = coffee;
    copy = `${meta()}<h1>Утро в сторис</h1>${mainNews()}`;
  } else if (card === total - 1) {
    poster = art("food");
    copy = `${ideaCopy()}${exporting ? "" : '<a class="read-all" href="#gazeta">Читать газету целиком →</a>'}`;
  } else if (!isVideo) {
    const n = issue.news[card - 1];
    const topic = issue.topics.find(t => t.id === n.topic);
    poster = art(n.topic);
    copy = `<div class="kicker">${escapeHTML(topic.title)} ${region(n)}</div><h2>${escapeHTML(n.title)}</h2>${newsBody(n)}`;
  }
  const deck = isVideo ? videoStory() : `<section class="slide"><div class="poster">${poster}</div><div class="slidecopy">${exporting ? `<div class="imprint">${escapeHTML(issue.brand)} · ${escapeHTML(issue.dateLabel)}</div>` : ""}${copy}</div></section>`;
  if (exporting) { content.innerHTML = deck; return; }
  content.querySelector(".deck").innerHTML = deck;
  content.querySelectorAll(".track i").forEach((bar,i) => { bar.className = i === card ? "current" : i < card ? "past" : ""; });
  content.querySelector("#prev").disabled = card === 0;
  content.querySelector("#next").disabled = card === total - 1;
  content.querySelector("#counter").textContent = `${card + 1} / ${total} · ${card === 0 ? "Обложка" : card === total - 1 ? "Идея дня" : isVideo ? "Видео дня" : "Новость"}`;
}
function changeMode() {
  if (!issue) return;
  const hash = location.hash.slice(1);
  mode = exporting ? "stories" : ["gazeta","stories"].includes(hash) ? hash : storedMode() === "stories" ? "stories" : "gazeta";
  if (!exporting) {
    if (hash !== mode) location.replace("#" + mode);
    try { localStorage.setItem("vyzhimka.readMode", mode); } catch {}
  }
  document.body.className = mode + (exporting ? " exporting" : "");
  reader.className = mode === "gazeta" ? "wrap" : "stage";
  reader.querySelectorAll(".modes a").forEach(a => {
    if (a.hash === "#" + mode) a.setAttribute("aria-current","page");
    else a.removeAttribute("aria-current");
  });
  if (mode === "gazeta") { filter = ""; newspaper(); }
  else {
    if (!exporting) content.innerHTML = `<div class="track" aria-hidden="true">${"<i></i>".repeat(storyCount())}</div>
      <div class="deck"></div><nav class="pager" aria-label="Листание выпуска"><button id="prev" aria-label="Предыдущая карточка">←</button><span id="counter" role="status"></span><button id="next" aria-label="Следующая карточка">→</button></nav>`;
    story();
  }
  window.scrollTo(0,0);
}
function step(delta) {
  const next = card + delta;
  if (next >= 0 && next < storyCount()) { card = next; story(); }
}
function selectFilter(id) {
  filter = id;
  document.querySelectorAll("[data-filter]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.filter === id)));
  document.querySelector("#sections").innerHTML = sections() + videoSection();
  content.querySelector(".layout").classList.toggle("filtered", Boolean(id));
  const ideaTopic = issue.news.find(n => n.id === issue.idea?.basedOn)?.topic;
  content.querySelector(".idea").hidden = Boolean(id && id !== ideaTopic);
}
reader.addEventListener("error", event => {
  if (event.target.matches?.(".video-thumb img")) event.target.hidden = true;
}, true);
let start = null, suppressClick = 0;
reader.addEventListener("pointerdown", e => {
  suppressClick = 0;
  start = !exporting && e.isPrimary && e.target.closest(".deck") ? [e.clientX,e.clientY] : null;
});
reader.addEventListener("pointercancel", () => { start = null; });
reader.addEventListener("pointerup", e => {
  if (!start) return;
  const dx = e.clientX - start[0], dy = e.clientY - start[1];
  start = null;
  if (Math.abs(dx) >= 40 && Math.abs(dx) > Math.abs(dy) * 1.3) {
    suppressClick = performance.now() + 450;
    step(dx < 0 ? 1 : -1);
  }
});
reader.addEventListener("click", e => {
  if (exporting) return;
  if (performance.now() < suppressClick && e.target.closest(".deck")) { e.preventDefault(); return; }
  const el = e.target.closest("button,a");
  if (el?.matches(".listen")) toast("Озвучка будет позже");
  else if (el?.hasAttribute("data-copy")) copyVideoLinks();
  else if (el?.hasAttribute("data-add")) toast("Темы пока задаются сообщением Claude в теме студии");
  else if (el?.hasAttribute("data-filter")) selectFilter(el.dataset.filter);
  else if (el?.hasAttribute("data-jump")) {
    if (mode === "stories") { card = issue.news.findIndex(n => n.id === el.dataset.jump) + 1; story(); }
    else { selectFilter(""); document.getElementById("news-" + el.dataset.jump)?.scrollIntoView(); }
  } else if (el?.id === "prev" || el?.id === "next") step(el.id === "next" ? 1 : -1);
  else if (!el && e.target.closest(".deck")) {
    const rect = content.querySelector(".deck").getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width;
    if (x < .24 || x > .76) step(x > .76 ? 1 : -1);
  }
});
addEventListener("keydown", e => {
  if (exporting || mode !== "stories" || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
  if (["ArrowLeft","ArrowRight"].includes(e.key)) { e.preventDefault(); step(e.key === "ArrowRight" ? 1 : -1); }
});
addEventListener("hashchange", changeMode);
if (!entry || !/^\d{4}-\d{2}-\d{2}$/.test(entry.date)) {
  content.innerHTML = '<p class="missing">Выпуск за эту дату не найден. <a href="index.html">Открыть последний выпуск →</a></p>';
} else {
  const script = document.createElement("script");
  script.src = "data/" + entry.date + ".js";
  script.onload = () => {
    issue = window.VYPUSK;
    issue.videos ??= [];
    const number = Number(params.get("card"));
    if (Number.isInteger(number)) card = Math.max(0, Math.min(storyCount() - 1, number - 1));
    document.title = issue.brand + " · " + issue.dateLabel;
    changeMode();
  };
  script.onerror = () => { content.innerHTML = '<p class="missing">Выпуск недоступен. <a href="index.html">К последнему выпуску →</a></p>'; };
  document.head.append(script);
}
