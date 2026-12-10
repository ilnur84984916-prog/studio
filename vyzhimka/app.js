"use strict";
const brand = { name: "Выжимка", subtitle: "суть YouTube по твоим темам" };
const D = window.DATA,
  app = document.querySelector("#app");
const paths = {
  tools: '<path d="m3 17 12-12 5 5L8 22H3zM12 8l5 5m-8-2 2 2m-5 1 2 2"/>',
  film: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 4v16M17 4v16M3 9h4m-4 6h4m10-6h4m-4 6h4"/><path d="m10 9 5 3-5 3z" fill="currentColor" stroke="none"/>',
  home: '<path d="m3 10 9-7 9 7v10h-6v-6H9v6H3z"/>',
  shelves:
    '<rect x="3" y="4" width="4" height="16" rx="1"/><rect x="9" y="4" width="4" height="16" rx="1"/><path d="m15 5 4-1 3 15-4 1z"/>',
  spark:
    '<path d="m12 3 2.4 6.6L21 12l-6.6 2.4L12 21l-2.4-6.6L3 12l6.6-2.4z"/>',
  idea: '<path d="M8 16c0-3-3-3.5-3-7a7 7 0 0 1 14 0c0 3.5-3 4-3 7zM9 19h6m-5 3h4"/>',
  radar:
    '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><path d="m12 12 7-7"/>',
  search: '<circle cx="10.5" cy="10.5" r="6.8"/><path d="m16 16 5 5"/>',
  mic: '<rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 11a7 7 0 0 0 14 0m-7 7v4m-4 0h8"/>',
  send: '<path d="m4 11 15-7-5 16-3-7-7-2zm7 2 8-9"/>',
  right: '<path d="m9 6 6 6-6 6"/>',
  left: '<path d="m15 6-6 6 6 6"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>',
  doc: '<path d="M5 3h10l4 4v14H5zM14 3v5h5M8 12h8m-8 4h6"/>',
  layers: '<path d="m3 8 9-5 9 5-9 5zm0 5 9 5 9-5M3 17l9 5 9-5"/>',
  cup: '<path d="M3 8h13v6a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5zm13 1h2a3 3 0 1 1 0 6h-2M3 22h15M6 3v2m5-2v2"/>',
  aster:
    '<path d="M12 2v20M2 12h20M5 5l14 14m0-14L5 19m2-16 10 18M3 16l18-8"/>',
  flow: '<rect x="3" y="3" width="6" height="6" rx="1"/><rect x="15" y="15" width="6" height="6" rx="1"/><path d="M9 6h5a4 4 0 0 1 4 4v5M6 10v8h6"/>',
  play: '<path d="m7 4 13 8-13 8z" fill="currentColor" stroke="none"/>',
  check: '<path d="m4 12 5 5L20 6"/>',
  download: '<path d="M12 3v11m-5-5 5 5 5-5M4 15v5h16v-5"/>',
  archive:
    '<rect x="3" y="4" width="18" height="5" rx="1"/><path d="M5 9v12h14V9M9 13h6"/>',
  eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="2"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.1M3 12h.1M3 18h.1"/>',
  chat: '<path d="M4 4h16v12H9l-5 4z"/>',
  drive: '<path d="m8 3 7 0 7 12-4 6H5l-3-6zm0 0 7 12h7M2 15h13l3 6"/>',
  refresh:
    '<path d="M20 6v5h-5M4 18v-5h5M4.5 9a8 8 0 0 1 14-4l1.5 4M4 15l2 4a8 8 0 0 0 13.5-4"/>',
};
const ic = (name) =>
  '<svg class="i" aria-hidden="true" viewBox="0 0 24 24">' +
  paths[name] +
  "</svg>";
const esc = (s) =>
  String(s ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      })[c],
  );
const dictionaries = {
  shelf: Object.fromEntries(D.shelves.map((s) => [s.id, s])),
  video: Object.fromEntries(D.videos.map((v) => [v.id, v])),
};
function lookup(table, id) {
  return Object.hasOwn(table, id) ? table[id] : undefined;
}
const shelf = (id) => lookup(dictionaries.shelf, id),
  video = (id) => lookup(dictionaries.video, id);
const neutralShelf = {
  title: "Библиотека",
  cover: "film",
  icon: "film",
  color: "#ecb778",
};
const mainShelf = (v) => shelf(v.shelves[0]) || neutralShelf;
const thumb = (cover) => `<img alt="" src="img/${esc(cover)}.webp">`;
const posterURL = (id, cover) => navigator.onLine === false
  ? "img/" + esc(cover) + ".webp"
  : "https://i.ytimg.com/vi/" + encodeURIComponent(id) + "/hqdefault.jpg";
const preview = (v, cls = "") =>
  `<img alt="" class="${cls}" src="${posterURL(v.id, mainShelf(v).cover)}" data-fallback="img/${esc(mainShelf(v).cover)}.webp">`;
document.addEventListener(
  "error",
  (event) => {
    const img = event.target;
    if (img instanceof HTMLImageElement && img.dataset.fallback) {
      const fallback = img.dataset.fallback;
      delete img.dataset.fallback;
      img.src = fallback;
    }
  },
  true,
);
const seconds = (t) =>
  String(t || "0")
    .split(":")
    .reduce((n, part) => n * 60 + Number(part), 0);
const youtube = (v, t) => `https://youtu.be/${v.id}?t=${seconds(t)}`;
const questions = [
  "Как не попасть в бан Claude?",
  "Что такое Claude Cowork?",
  "Как сделать откосы из гипсокартона?",
];
const hash = (path, params = {}) => {
  const p = new URLSearchParams(
    Object.entries(params).filter(
      ([, v]) => v !== undefined && v !== null && v !== "",
    ),
  );
  return "#" + path + (p.size ? "?" + p : "");
};
function route() {
  const raw = location.hash.slice(1) || "home";
  const pos = raw.indexOf("?");
  const [page, id] = (pos < 0 ? raw : raw.slice(0, pos)).split("/");
  return {
    page,
    id,
    p: new URLSearchParams(pos < 0 ? "" : raw.slice(pos + 1)),
  };
}
const dt = (d, mode = "short") =>
  !d
    ? ""
    : new Intl.DateTimeFormat("ru-RU", {
        day: "numeric",
        month: mode === "full" ? "long" : "short",
        ...(mode === "full" ? { year: "numeric" } : {}),
        timeZone: "UTC",
      })
        .format(new Date(d + "T12:00:00Z"))
        .replace(" г.", "");
const views = (n) =>
  new Intl.NumberFormat("ru-RU", {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(n);
function since(months) {
  const t = new Date(D.today + "T12:00:00Z");
  t.setUTCMonth(t.getUTCMonth() - months);
  return t.toISOString().slice(0, 10);
}
function formN(n, one, few, many) {
  return new Intl.PluralRules("ru").select(n) === "one"
    ? one
    : new Intl.PluralRules("ru").select(n) === "few"
      ? few
      : many;
}
const clips = (n) => n + " " + formN(n, "ролик", "ролика", "роликов");
const prefKey = "kinolibrary-demo-v1";
let prefs = { topics: {}, mode: 0, ideaStatuses: {}, skipped: [], sent: [] };
try {
  const saved = JSON.parse(localStorage.getItem(prefKey) || "{}");
  Object.assign(prefs, {
    topics: saved.topics || {},
    ideaStatuses: saved.ideaStatuses || {},
    skipped: Array.isArray(saved.skipped) ? saved.skipped : [],
    sent: Array.isArray(saved.sent) ? saved.sent : [],
    mode: saved.mode === 1 ? 1 : 0,
  });
} catch {}
function save() {
  try {
    localStorage.setItem(prefKey, JSON.stringify(prefs));
  } catch {
    notify("Настройки доступны до закрытия страницы");
  }
}
const library = () => D.videos;
const onShelf = (id) => D.videos.filter((v) => v.shelves.includes(id));
const dateLabel = (v, mode) =>
  v.date ? dt(v.date, mode) : v.added ? "добавлен " + dt(v.added, mode) : "";
const duration = (v) =>
  v.minutes ? `${v.minutesApprox ? "≈ " : ""}${v.minutes} мин` : "";
const details = (v, full = false) =>
  [
    v.channel,
    dateLabel(v, full ? "full" : "short"),
    full && duration(v),
    v.views && `${views(v.views)} просмотров`,
  ]
    .filter(Boolean)
    .map(esc)
    .join(" · ");
const sorted = (arr, key = "added") =>
  [...arr].sort((a, b) => String(b[key]).localeCompare(String(a[key])));
const mediaLink = (id, t) => hash("video/" + id, { t });
const sectionTitle = (name, target, label) =>
  `<div class="sec-heading"><h2 class="homeheading">${name}</h2>${target ? `<a class="sectionlink" href="${target}">${label} ${ic("right")}</a>` : ""}</div>`;
const navItems = [
  ["home", "Главная", "home"],
  ["shelves", "Полки", "shelves"],
  ["ask", "Спросить", "spark"],
  ["ideas", "Идеи", "idea"],
  ["radar", "Радар", "radar"],
];
function nav(page) {
  const searchIcon = document.querySelector(".header-search");
  if (page === "search") searchIcon.setAttribute("aria-current", "page");
  else searchIcon.removeAttribute("aria-current");
  const active = { shelf: "shelves", video: "shelves" }[page] || page;
  document.querySelectorAll("nav").forEach(
    (n) =>
      (n.innerHTML = navItems
        .map(
          ([id, text, i]) =>
            `<a href="#${id}" ${active === id ? 'aria-current="page"' : ""}>${ic(i)}${text}</a>`,
        )
        .join("")),
  );
}
const crumbs = (parent, parenturl, label) =>
  `<div class="crumbs"><a href="#home">Главная</a>${ic("right")}${parent ? `<a href="${parenturl}">${esc(parent)}</a>${ic("right")}` : ""}<span>${esc(label)}</span></div>`;
const tag = (k) =>
  `<a class="tag" href="#shelf/${k}" style="--topic:${shelf(k).color}">${ic(shelf(k).icon)}${esc(shelf(k).title)}</a>`;
const status = (v) =>
  `<span class="status ${v.status === "queue" ? "queue" : ""}">${v.status === "queue" ? "В очереди" : "Стенограмма готова"}</span>`;
const warn = (v) =>
  v.shelves.includes("tax") && v.date < since(6)
    ? '<span class="warning">Может устареть</span>'
    : "";
function card(v, k) {
  const s = shelf(k) || mainShelf(v);
  return `<article class="card"><span class="cover">${preview(v)}<a class="duration" href="${youtube(v)}" target="_blank" rel="noopener noreferrer" aria-label="Смотреть на YouTube">${ic("play")}${duration(v)}</a></span><div class="cardbody" style="--topic:${s.color}"><span class="cat">${ic(s.icon)}${esc(s.title)}</span><h3><a href="${mediaLink(v.id)}">${esc(v.title)}</a></h3>${s.id === "tax" ? `<time class="taxdate">${esc(dateLabel(v, "full"))}</time>${warn(v)}` : ""}<div class="meta">${details(v)}</div>${status(v)}</div></article>`;
}
const chipQs = () =>
  `<div class="examples chips">${questions.map((q, i) => `<button class="pill" data-do="example" data-i="${i}">${esc(q)}</button>`).join("")}</div>`;
function askform(place = "Задать вопрос по библиотеке…") {
  return `<form class="heroform" data-form="ask"><input name="question" aria-label="Вопрос к базе" placeholder="${place}" autocomplete="off" maxlength="800" required><button class="iconbtn" data-do="mic" aria-label="Голосовой ввод" type="button">${ic("mic")}</button><button class="send" type="submit" aria-label="Отправить вопрос">${ic("send")}</button></form>`;
}
const ideaGoals = {
  ...Object.fromEntries(D.shelves.map((s) => [s.id, s.title])),
  library: "Библиотека",
  check: "Средний чек",
  guests: "Больше гостей",
  return: "Возвращаются",
};
const ideaStatuses = {
  try: "Попробовать",
  working: "В работе",
  done: "Сделал",
  worked: "Сработало",
  failed: "Не сработало",
};
const ideaSteps = {
  try: [["working", "Попробовать"]],
  working: [["done", "Сделал"]],
  done: [
    ["worked", "Сработало"],
    ["failed", "Не сработало"],
  ],
  worked: [["try", "Повторить"]],
  failed: [["try", "Повторить"]],
};
const ideaStatus = (idea) => {
  const saved = prefs.ideaStatuses[idea.id];
  return Object.hasOwn(ideaSteps, saved) ? saved : idea.initialStatus;
};
function ideaCard(idea) {
  const current = ideaStatus(idea),
    v = video(idea.video);
  const actions = ideaSteps[current]
    .map(
      ([next, label]) =>
        `<button class="btn" data-do="idea-status" data-id="${idea.id}" data-next="${next}">${label}</button>`,
    )
    .join("");
  return `<article class="idea-card panel" data-idea="${idea.id}">
    <div class="idea-meta"><span class="idea-goal goal-${idea.goal}">${esc(ideaGoals[idea.goal])}</span></div>
    <h3>${esc(idea.text)}</h3>
    <div class="idea-source">${preview(v)}<a href="${mediaLink(v.id, idea.timecode)}">${esc(v.title)}</a>${tc(v, idea.timecode)}</div>
    <div class="idea-actions">${current === "try" ? "" : `<b class="idea-state">${ideaStatuses[current]}</b>`}${actions}</div></article>`;
}
function ideaGrid(ideas) {
  return `<div class="idea-grid">${ideas.map(ideaCard).join("")}</div>`;
}
function ideaSummary() {
  const count = (status) =>
    D.ideas.filter((idea) => ideaStatus(idea) === status).length;
  return `Идей ${D.ideas.length} · в работе ${count("working")} · сработало ${count("worked")}`;
}
function ideaResults(params) {
  const filtered = D.ideas.filter(
    (idea) =>
      (!params.get("goal") || idea.goal === params.get("goal")) &&
      (!params.get("status") || ideaStatus(idea) === params.get("status")),
  );
  return filtered.length
    ? ideaGrid(filtered)
    : '<p class="empty">С этими фильтрами идей пока нет.</p>';
}
function ideaFilter(key, title, all, options, params) {
  return `<label class="formlabel">${title}<select data-idea-filter="${key}"><option value="">${all}</option>${Object.entries(
    options,
  )
    .map(
      ([k, v]) =>
        `<option value="${k}" ${params.get(key) === k ? "selected" : ""}>${esc(v)}</option>`,
    )
    .join("")}</select></label>`;
}
function ideasPage(params) {
  return (
    crumbs("", null, "Идеи") +
    `<section class="idea-hero">
    <div class="eyebrow">${ic("idea")} Из твоих роликов</div><h1>Идеи</h1>
    <p class="idea-summary" aria-live="polite">${ideaSummary()}</p></section>
    <div class="idea-filters">${ideaFilter("goal", "Тема", "Все темы", Object.fromEntries(Object.entries(ideaGoals).filter(([id]) => D.ideas.some((i) => i.goal === id))), params)}${ideaFilter("status", "Статус", "Все статусы", ideaStatuses, params)}</div>
    <section aria-label="Подборка идей" id="idea-results">${ideaResults(params)}</section>`
  );
}
function videoIdeas(v) {
  const ideas = D.ideas.filter((idea) => idea.video === v.id);
  return `<section class="block">${sectionTitle("Идеи из ролика", "#ideas", "Все идеи")}${ideas.length ? ideaGrid(ideas) : '<p class="meta">Из этого ролика пока нет идей в подборке.</p>'}</section>`;
}
function changeIdeaStatus(button) {
  const idea = D.ideas.find((item) => item.id === button.dataset.id);
  if (
    !idea ||
    !ideaSteps[ideaStatus(idea)].some(([next]) => next === button.dataset.next)
  )
    return;
  prefs.ideaStatuses[idea.id] = button.dataset.next;
  save();
  const { page, p } = route();
  const card = button.closest("[data-idea]");
  if (page === "ideas") {
    document.querySelector(".idea-summary").textContent = ideaSummary();
  }
  if (
    page === "ideas" &&
    p.get("status") &&
    p.get("status") !== ideaStatus(idea)
  ) {
    document.querySelector("#idea-results").innerHTML = ideaResults(p);
    document
      .querySelector('[data-idea-filter="status"]')
      .focus({ preventScroll: true });
  } else {
    card.outerHTML = ideaCard(idea);
    document
      .querySelector(`[data-idea="${idea.id}"] button`)
      .focus({ preventScroll: true });
  }
}
function morningCard() {
  const issue = window.VYPUSK_INDEX?.[0];
  if (!issue) return "";
  const day = new Intl.DateTimeFormat("ru", {day:"numeric", month:"short", timeZone:"UTC"})
    .format(new Date(issue.date)).replace(/\.$/, "");
  const base = "vypusk/index.html?d=" + encodeURIComponent(issue.date);
  return `<section class="morning-card">
    <div class="city" aria-hidden="true"><i class="sun"></i><i class="remote"></i><i class="skyline"></i><i class="river"></i></div>
    <div class="morning-copy"><p>Утро · ${esc(day)} · ${issue.count} ${formN(issue.count, "новость", "новости", "новостей")} · ${issue.minutes} мин</p>
    <h2>Утренний выпуск</h2><div class="morning-lead">${esc(issue.highlights[0] || "Сегодня тихо")}</div>
    <div class="morning-actions"><a href="${base}#stories">▶ Сторис за минуту</a><a href="${base}#gazeta">Читать газету</a></div>
    </div></section>`;
}
function home() {
  const lib = library(),
    week = sorted(lib.filter(inWeek)),
    latest = (week.length ? week : sorted(lib)).slice(0, 4);
  const hours = (lib.reduce((n, v) => n + v.minutes, 0) / 60).toLocaleString(
    "ru-RU",
    { maximumFractionDigits: 1 },
  );
  const pointCount = lib.reduce((total, v) => total + v.points.length, 0);
  const stats = [
    [lib.length, formN(lib.length, "ролик", "ролика", "роликов"), "film"],
    [
      (lib.some((v) => v.minutesApprox) ? "≈ " : "") + hours + " ч",
      "видео",
      "clock",
    ],
    [
      D.shelves.length,
      formN(D.shelves.length, "полка", "полки", "полок"),
      "shelves",
    ],
    [pointCount, formN(pointCount, "тезис", "тезиса", "тезисов"), "list"],
  ];
  return `${morningCard()}<section class="hero"><div class="eyebrow">${ic("film")} Личная видеотека</div><h1>Спроси <em>базу</em></h1><p class="hero-copy">Найди нужные слова в тезисах и стенограммах твоих роликов.</p>${askform()}${chipQs()}</section><div class="stats">${stats.map(([value, label, i]) => `<div class="metric">${ic(i)}<div><b>${value}</b><small>${label}</small></div></div>`).join("")}</div>
 <section>${sectionTitle(week.length ? "Новое за неделю" : "Последние добавленные", week.length ? "#search?added=week" : "#search", "Все поступления")}<div class="grid4 homegrid" style="--cards:${latest.length || 1}">${latest.map((v) => card(v)).join("") || '<p class="empty">В библиотеке пока нет роликов.</p>'}</div></section>
 <section class="idea-week">${sectionTitle("Идеи из роликов", "#ideas", "Все идеи")}${ideaGrid(latest.flatMap((v) => D.ideas.filter((i) => i.video === v.id).slice(0, 1)).slice(0, 3))}</section>
 <div class="homebottom"><section class="panel">${sectionTitle("Полки", "#shelves", "Все полки")}${D.shelves.map((s) => `<a class="shelfrow" href="#shelf/${s.id}" style="--topic:${s.color}"><span class="topicicon">${ic(s.icon)}</span><div><b>${esc(s.title)}</b><small>${esc(s.description)}</small></div><span class="end meta">${onShelf(s.id).length}</span>${ic("right")}</a>`).join("")}</section><a class="panel radar-promo" href="#radar"><div class="radar-disc" aria-hidden="true"></div><h2>${D.radar.candidates.length ? "Радар нашёл " + clips(D.radar.candidates.length) : "Радар"}</h2><span class="btn">Открыть радар ${ic("radar")}</span></a></div>`;
}
function shelvesPage() {
  return (
    crumbs("", null, "Полки") +
    `<div class="intro"><h1>Полки</h1><p>Ролик может входить сразу в несколько подборок.</p></div><div class="shelfgrid">${D.shelves
      .map((s) => {
        const vs = sorted(onShelf(s.id));
        return `<a class="shelfcard" href="#shelf/${s.id}" style="--topic:${s.color}">${thumb(s.cover)}<div class="shelfinfo"><span class="topicicon">${ic(s.icon)}</span><span class="stamp">${clips(vs.length)}</span><h2>${esc(s.title)}</h2><p class="meta">${vs[0]?.added ? "Пополнение · " + dt(vs[0].added, "full") : "Пока нет поступлений"}</p></div></a>`;
      })
      .join("")}</div>`
  );
}
const periods = [
  ["new", "Новые"],
  ["popular", "Популярные"],
  ["month", "За месяц"],
  ["year", "За год"],
];
function digestSection(label, refs) {
  if (!refs.length) return "";
  return `<section class="panel"><h2>${label}</h2><ul class="bullets">${refs
    .map((r) => {
      const v = video(r.video);
      return `<li>${esc(r.text)}<div class="citation"><a href="${mediaLink(v.id, r.timecode)}">${esc(v.title)}</a> ${tc(v, r.timecode)}</div></li>`;
    })
    .join("")}</ul></section>`;
}
function shelfPage(s, p) {
  const all = onShelf(s.id),
    f = p.get("filter") || "new";
  const banner =
    crumbs("Полки", "#shelves", s.title) +
    `<section class="topic-banner" style="--topic:${s.color}">${thumb(s.cover)}<span class="eyebrow" style="color:var(--topic)">${ic(s.icon)} Полка · ${clips(all.length)}</span><h1>${esc(s.title)}</h1><p>${esc(s.description)}</p></section>`;
  const note =
    s.id === "tax" ? '<p class="note">Решение — с бухгалтером</p>' : "";
  const findings = shelfFindings(s);
  if (!all.length)
    return (
      banner +
      (findings || '<section class="block panel"><h2>Ролики на полке</h2><p>Пока пусто</p><a class="sectionlink" href="#radar">Открыть радар</a></section>') +
      note
    );
  const recent = ["month", "year"].includes(f)
    ? all.filter((v) => (v.date || v.added) >= since(f === "month" ? 1 : 12))
    : all;
  const list = [...recent].sort((a, b) =>
    f === "popular"
      ? b.views - a.views
      : (b.date || b.added).localeCompare(a.date || a.added),
  );
  return (
    banner +
    `<div class="contentcols">${digestSection("Конспект темы", s.takeaways)}${digestSection("Где авторы спорят", s.debate)}</div><section><h2>Ролики на полке</h2><div class="filterbar">${periods.map(([k, label]) => `<button class="option" aria-pressed="${f === k}" data-do="filter" data-k="${k}">${label}</button>`).join("")}</div><div class="grid3">${list.map((v) => card(v, s.id)).join("")}</div>${list.length ? "" : '<p class="empty">За этот период роликов нет.</p>'}</section>` +
    note + findings
  );
}
function tc(v, t) {
  return t
    ? `<a class="time" href="${youtube(v, t)}" target="_blank" rel="noopener noreferrer" aria-label="Открыть на YouTube с ${esc(t)}">${esc(t)}</a>`
    : "";
}
const actionBtn = (name, action, icon) =>
  `<button class="btn" data-do="${action}">${ic(icon)}${name}</button>`;
function videoPage(v, p) {
  const actions = `<div class="actions">${actionBtn("Спросить по ролику", "askvideo", "chat")}${actionBtn("На Диск", "drive", "drive")}${actionBtn("Убрать в архив", "archive", "archive")}</div>`;
  const info = `<div class="detail-top"><a class="detail-cover" href="${youtube(v, p.get("t"))}" target="_blank" rel="noopener noreferrer" aria-label="Смотреть на YouTube">${preview(v)}<span>${ic("play")}</span></a><div class="detail-info">${status(v)}<h1>${esc(v.title)}</h1><p class="meta">${details(v, true)}</p>${warn(v)}<div class="chips">${v.shelves.map(tag).join("")}</div></div></div>`;
  const intro =
    crumbs(
      mainShelf(v).title,
      v.shelves.length ? "#shelf/" + v.shelves[0] : "#shelves",
      "Ролик",
    ) + info;
  if (v.status === "queue")
    return (
      intro +
      `<section class="panel block"><h2>В очереди на разбор</h2><p>${esc(v.summary)}</p><p class="meta">Тезисы и стенограмма появятся после обработки.</p></section>`
    );
  return (
    intro +
    `<div class="detail-layout"><div class="stack"><section class="panel"><h2>Суть</h2><p>${esc(v.summary)}</p></section><section class="panel"><h2>Главное</h2><ol class="points">${v.points.map((x) => `<li class="point" data-at="${esc(x.t)}">${tc(v, x.t)}<span>${esc(x.text)}</span></li>`).join("")}</ol></section></div><div class="stack"><section class="panel"><h2>Чем полезно тебе</h2><ul class="bullets">${v.apply.map((t) => "<li>" + esc(t) + "</li>").join("")}</ul></section><section class="panel"><div class="chips">${v.tags.map((t) => `<span class="tag">#${esc(t)}</span>`).join("")}</div>${actions}</section></div></div>
${videoIdeas(v)}
<section class="panel block" id="transcript"><div class="sec-heading"><h2>Стенограмма</h2><span class="meta">${transcript(v).length} фрагм.</span></div><div class="searchtools"><label class="inset">${ic("search")}<input type="search" id="transquery" aria-label="Поиск по стенограмме" placeholder="Найти в стенограмме"></label><div class="pager"><span id="match-count" aria-live="polite"></span><button class="iconbtn" data-do="prev" aria-label="Предыдущее совпадение">${ic("left")}</button><button class="iconbtn" data-do="next" aria-label="Следующее совпадение">${ic("right")}</button></div></div><ol class="transcript"></ol></section>`
  );
}
const normalize = (s) => s.toLocaleLowerCase("ru").replaceAll("ё", "е");
function marked(text, query) {
  if (!query) return esc(text);
  const value = normalize(text),
    needle = normalize(query);
  let offset = 0,
    i,
    html = "";
  while ((i = value.indexOf(needle, offset)) >= 0) {
    html +=
      esc(text.slice(offset, i)) +
      "<mark>" +
      esc(text.slice(i, i + needle.length)) +
      "</mark>";
    offset = i + needle.length;
  }
  return html + esc(text.slice(offset));
}
let matchIndex = 0;
function selectedRow(v, p) {
  const rows = transcript(v);
  if (!p.has("t") && !p.has("row")) return -1;
  if (p.has("row")) {
    const i = Number(p.get("row"));
    if (Number.isInteger(i) && rows[i]?.t === (p.get("t") || "")) return i;
  }
  const time = seconds(p.get("t"));
  let best = -1;
  for (const [i, row] of rows.entries()) {
    if (
      row.t &&
      seconds(row.t) <= time &&
      (best < 0 || seconds(row.t) > seconds(rows[best].t))
    )
      best = i;
  }
  return best;
}
function renderTranscript(jump = false) {
  const { id, p } = route(),
    v = video(id),
    input = document.querySelector("#transquery");
  if (!input) return;
  const q = input.value.trim();
  const selected = selectedRow(v, p);
  document.querySelector(".transcript").innerHTML = transcript(v)
    .map(
      (r, i) =>
        `<li class="speech ${selected === i ? "picked" : ""}" data-at="${esc(r.t)}">${tc(v, r.t)}<div><strong>${esc(r.speaker)}</strong><p>${marked(r.text, q || (selected === i ? p.get("match") || "" : ""))}</p></div></li>`,
    )
    .join("");
  updateMatch(jump);
}
function updateMatch(jump) {
  const marks = [...document.querySelectorAll(".speech mark")];
  if (marks.length) matchIndex = (matchIndex + marks.length) % marks.length;
  document.querySelector("#match-count").textContent = marks.length
    ? `${matchIndex + 1} из ${marks.length}`
    : document.querySelector("#transquery").value.trim()
      ? "0 из 0"
      : "";
  document
    .querySelectorAll(".pager button")
    .forEach((b) => (b.disabled = marks.length < 2));
  marks.forEach((m, i) => m.classList.toggle("current", i === matchIndex));
  if (jump && marks[matchIndex])
    marks[matchIndex].scrollIntoView({ block: "center" });
}
const transcript = (v) => window.TRANSCRIPTS?.byVideo[v.id] || [];
let pendingTranscripts;
function loadTranscripts() {
  if (!pendingTranscripts) {
    pendingTranscripts = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "transcripts.js?v=" + encodeURIComponent(D.version);
      script.onload = () =>
        window.TRANSCRIPTS?.version === D.version
          ? resolve()
          : reject(new Error("Версия базы изменилась"));
      script.onerror = () =>
        reject(new Error("Не удалось загрузить стенограммы"));
      document.head.append(script);
    }).catch((error) => {
      pendingTranscripts = null;
      throw error;
    });
  }
  return pendingTranscripts;
}
const stopWords = new Set(
  "а в во на не как что такое из и с по или мне от у это для к чем о об сделать попасть ли какие можно".split(
    " ",
  ),
);
function stem(word) {
  if (/^(?:за)?бан(?:а|ы|ить|ил|ят|или|ов|ом|е|ит)?$|^блокировк/.test(word))
    return "бан";
  if (word.length < 5) return word;
  return word.replace(
    /(?:иями|ями|ами|ого|его|ому|ему|ыми|ими|ией|иям|иях|ов|ев|ам|ям|ах|ях|ей|ом|ем|ые|ие|ую|юю|ая|яя|ой|ый|ий|а|я|у|ю|ы|и|е|о)$/u,
    "",
  );
}
function tokens(text) {
  return (normalize(text).match(/[\p{L}\d]+/gu) || [])
    .filter((w) => !stopWords.has(w))
    .map(stem);
}
const passageIndex = new Map();
function passages(v) {
  if (passageIndex.has(v.id)) return passageIndex.get(v.id);
  const items = [];
  function add(text, t, row, point) {
    const words = new Set(tokens(text));
    if (words.size) items.push({ text, t, row, point, words });
  }
  for (const pt of v.points) add(pt.text, pt.t, null, true);
  transcript(v).forEach((r, row) => {
    // Split only for retrieval. The source paragraph keeps its original timestamp.
    const chunks = r.text.match(/[^.!?…\n]+(?:[.!?…]+|$)|[^.!?…\n]+/gu) || [];
    for (const chunk of chunks) add(chunk.trim(), r.t, row, false);
  });
  passageIndex.set(v.id, items);
  return items;
}
function bestPassage(v, terms) {
  let best = null,
    bestScore = 0;
  const title = new Set(tokens(v.title));
  for (const p of passages(v)) {
    const hits = terms.filter((t) => p.words.has(t));
    if (!hits.length) continue;
    // A broad brand name alone is insufficient for a specific question.
    if (terms.some((t) => t !== "claude") && hits.every((t) => t === "claude"))
      continue;
    const context = terms.filter((t) => !p.words.has(t) && title.has(t)).length;
    const score =
      hits.length * 5 + context * 1.4 + (p.point ? 2 : 0) + (p.t ? 0.1 : 0);
    if (score > bestScore) {
      best = p;
      bestScore = score;
    }
  }
  return best && { v, p: best, score: bestScore };
}
function excerpt(text, terms) {
  const match = [...text.matchAll(/[\p{L}\d]+/gu)].find((m) =>
    terms.includes(stem(normalize(m[0]))),
  );
  const index = match?.index || 0;
  let start = Math.max(0, index - 70);
  if (start) start = text.lastIndexOf(" ", start) + 1 || start;
  let end = Math.min(text.length, Math.max(index + 90, start + 245));
  const space = text.lastIndexOf(" ", end);
  if (end < text.length && space > index) end = space;
  return {
    quote:
      (start ? "…" : "") +
      text.slice(start, end).trim() +
      (end < text.length ? "…" : ""),
    match: match?.[0] || "",
  };
}
function hitCard({ v, p, answerQuote }, terms) {
  if (p.title) return `<article class="searchhit"><a class="source" href="${mediaLink(v.id)}">${preview(v, "mini-cover")}<div><strong>${highlightAnswer(v.title, terms)}</strong><span class="meta">Совпадение в названии</span></div></a><a class="sectionlink" href="https://youtu.be/${v.id}" target="_blank" rel="noopener noreferrer">${ic("play")} На YouTube</a></article>`;
  const { quote, match } = answerQuote ? { quote: answerQuote } : excerpt(p.text, terms);
  const highlighted = answerQuote ? highlightAnswer(quote, terms) : marked(quote, match);
  const link = hash("video/" + v.id, {
    t: p.t,
    row: p.row,
    match: p.point ? "" : quote.replace(/^…|…$/g, ""),
  });
  return `<article class="searchhit"><a class="source" href="${link}">${preview(v, "mini-cover")}<div><strong>${esc(v.title)}</strong><span class="meta">${esc(dateLabel(v))} · ${p.point ? "Тезис" : "Стенограмма"}</span></div>${p.t ? `<span class="time">${esc(p.t)}</span>` : ""}</a><p>«${highlighted}»</p><a class="sectionlink" href="${youtube(v, p.t)}" target="_blank" rel="noopener noreferrer">${ic("play")} На YouTube${p.t ? " · " + esc(p.t) : ""}</a></article>`;
}
function findHits(videos, terms) {
  return videos
    .map((v) => bestPassage(v, terms))
    .filter(Boolean)
    .sort((a, b) => b.score - a.score);
}
// Поиск по вопросу оценивает свидетельства внутри одного тезиса или абзаца.
const questionStopWords = new Set(`
  а без бы был была были было быть в вам вас весь во вот все всего вы где да даже
  для до его ее если есть еще же за зачем здесь и из или им их к как какая какие
  каким какой какую когда кто ли либо мне может можно мой моя мы на над надо нам
  нас не него нет ни но нужно о об один он она они от по под попасть почему при
  про с сам свою сейчас сделать сколько со стоит так такая такие такой такое там те тем
  то того тоже только том ты у уже чем через что чтобы это этой этот я
  a an and are as at be by can do does for from how i in is it me my of on or
  should that the this to what when where which who why with
`.trim().split(/\s+/));
// Сохраняем составные слова целиком, в частности «чек-лист».
const answerWord = /[\p{L}\d]+(?:[-‑‐][\p{L}\d]+)*/gu;
function answerTerm(raw) {
  const word = normalize(raw).replace(/[‑‐]/g, "-");
  if (questionStopWords.has(word)) return "";
  if (/^гипсокартонн(?:ые|ых|ыми|ая|ого|ой|ом|ую|ый)$/.test(word)) return "гипсокартон";
  if (/^клод(?:а|у|ом|е)?$/.test(word)) return "claude";
  if (word === "ии") return "ai";
  if (/^шпа[кт]левк/.test(word)) return stem(word.replace("шпатлевк", "шпаклевк"));
  if (/^(очки|очков|очках|очками|glasses)$/.test(word)) return "glasses";
  if (/^(?:за|раз)?бан(?:ить|ил[аи]?|или|ят|ен[а-я]*|ит|ов|ам[и]?|ах|ом|[аеуы])?$/.test(word))
    return "бан";
  return stem(word);
}
function highlightAnswer(text, terms) {
  let html = "", end = 0;
  for (const m of text.matchAll(answerWord)) {
    if (!terms.includes(answerTerm(m[0]))) continue;
    html += esc(text.slice(end, m.index)) + "<mark>" + esc(m[0]) + "</mark>";
    end = m.index + m[0].length;
  }
  return html + esc(text.slice(end));
}
let answerIndex;
function getAnswerIndex() {
  if (answerIndex) return answerIndex;
  const frequency = new Map();
  const documents = library().map((v) => {
    const rows = [
      ...v.points.map((p) => ({ ...p, point: true, row: null })),
      ...transcript(v).map((p, row) => ({ ...p, point: false, row })),
    ];
    const title = new Set((v.title.match(answerWord) || []).map(answerTerm));
    const vocabulary = new Set(title);
    for (const p of rows) {
      p.words = new Set((p.text.match(answerWord) || []).map(answerTerm));
      for (const word of p.words) vocabulary.add(word);
    }
    for (const word of vocabulary) frequency.set(word, (frequency.get(word) || 0) + 1);
    return { v, rows, title };
  });
  answerIndex = { documents, frequency };
  return answerIndex;
}
// Выбираем самое информативное окно в исходном абзаце, сохраняя текст для ссылки.
function answerEvidence(p, weights, title) {
  const present = [...weights.keys()].filter((term) => p.words.has(term));
  if (!present.length || (present.length === 1 && !p.point && !title.has(present[0])))
    return null;
  const matches = [];
  for (const m of p.text.matchAll(answerWord)) {
    const term = answerTerm(m[0]);
    if (weights.has(term)) matches.push({ term, start: m.index, end: m.index + m[0].length });
  }
  let best = null;
  for (let i = 0; i < matches.length; i++) {
    const seen = new Set();
    let weight = 0;
    for (let j = i; j < matches.length; j++) {
      const { term, end } = matches[j];
      const start = matches[i].start, span = end - start;
      if (span > 300 && j > i) break;
      if (seen.has(term)) continue;
      seen.add(term);
      weight += weights.get(term);
      if (seen.size === 1 && !p.point && !title.has(term)) continue;
      if (seen.size > 1 && weight < 1.5) continue;
      const score = weight + (p.point ? 0.6 : 0) + 0.4 / (1 + span / 50);
      if (!best || seen.size > best.count || (seen.size === best.count && score > best.score)) best = { start, end, score, count: seen.size };
    }
  }
  if (!best) return null;
  if (p.text.length <= 300) return { p, answerQuote: p.text, ...best };
  let start = Math.max(0, best.start - 75);
  let end = Math.min(p.text.length, Math.max(best.end + 85, start + 245));
  while (start && start < best.start && !/\s/.test(p.text[start - 1])) start++;
  while (end < p.text.length && end > best.end && !/\s/.test(p.text[end])) end--;
  const answerQuote = (start ? "…" : "") + p.text.slice(start, end).trim() + (end < p.text.length ? "…" : "");
  return { p, answerQuote, score: best.score, count: best.count };
}
function answerHits(terms, scope) {
  if (!terms.length) return [];
  const { documents, frequency } = getAnswerIndex();
  const total = documents.length;
  // Вес IDF зависит от числа роликов, а не от числа повторений в длинной речи.
  const idf = (n) => Math.log1p((total + 1) / (n + 0.5));
  const weights = new Map(terms.map((t) => [t, idf(frequency.get(t) || 0)]));
  const hits = [];
  for (const { v, rows, title } of documents) {
    if (scope && scope.id !== v.id) continue;
    let best;
    for (const p of rows) {
      const hit = answerEvidence(p, weights, title);
      if (hit && (!best || hit.count > best.count || (hit.count === best.count && hit.score > best.score)))
        best = hit;
    }
    const titleHits = terms.filter((t) => title.has(t)).length;
    if (titleHits && (!best || titleHits > best.count))
      best = { p: { title: true }, count: titleHits, score: 0 };
    if (!best) continue;
    hits.push({ ...best, v, score: best.score + titleHits * 0.6 });
  }
  const direct = hits.filter((h) => h.count > 1);
  return (direct.length ? direct : hits)
    .sort((a, b) => b.count - a.count || b.score - a.score)
    .slice(0, 5);
}
function ask(question, vid = "") {
  const q = question.trim();
  if (q) location.hash = hash("ask", { q, v: vid });
}
function askPage(params) {
  const q = params.get("q") || "",
    v = video(params.get("v"));
  let results = "";
  if (q) {
    const words = new Map();
    for (const word of q.match(answerWord) || []) {
      const term = answerTerm(word);
      if (term && !words.has(term)) words.set(term, word);
    }
    const terms = [...words.keys()];
    const hits = answerHits(terms, v);
    const count = hits.length;
    const heading = !count ? (v ? "В этом ролике про это нет." : "В базе про это нет.")
      : `Нашёл в ${count} ${formN(count, "ролике", "роликах", "роликах")}`;
    const searched = terms.length ? "Искал слова: " + esc([...words.values()].join(", ")) : "В вопросе нет содержательных слов.";
    const body = count ? hits.map((h) => hitCard(h, terms)).join("")
      : `<p>Посмотри находки в <a class="sectionlink" href="#radar">радаре</a> или добавь ролик в Библиотеку.</p><p class="meta">${searched}</p>`;
    results = `<div class="message"><span class="mini-label">Ильнур</span><p>${esc(q)}</p></div><section class="answer"><h2>${heading}</h2>${body}</section>`;
  }
  return `<div class="chat">${crumbs("", null, "Спросить")}<div class="intro"><div class="eyebrow">${ic("spark")} По тезисам и стенограммам</div><h1>Спросить базу</h1><p>${v ? "Поиск в ролике «" + esc(v.title) + "»." : "Задай вопрос, чтобы найти фрагменты роликов по словам."}</p></div>${results}<div class="askbox">${askform(q ? "Задать ещё один вопрос…" : "Твой вопрос…")}${!q && !v ? chipQs() : ""}</div><p class="note">Ответ своими словами от Claude — в рабочей версии с сервером</p></div>`;
}
const radarHint = "В Библиотеку → выбери тему «📚 Библиотека» в Telegram → расшифровка до 15 роликов в сутки → ролик появится здесь после обновления сайта";

function radarCard(c, compact) {
  const s = shelf(c.shelf), sent = prefs.sent.includes(c.id), skipped = prefs.skipped.includes(c.id);
  const url = "https://youtu.be/" + encodeURIComponent(c.id);
  const badges = [
    c.date < since(36) ? "Старый ролик" : "",
    c.shelf === "tax" && c.date < since(6) ? "Может устареть" : "",
  ].filter(Boolean);
  return `<article class="candidate${compact ? " compact" : ""}">
    <div class="cand-top"><img loading="lazy" alt="" src="${posterURL(c.id, s.cover)}" data-fallback="img/${esc(s.cover)}.webp">
      <div>${compact ? "" : `<small class="cat" style="color:${s.color}">${esc(s.title)}</small>`}<h3>${esc(c.title)}</h3></div></div>
    <p class="meta">${details(c, true)}</p>${badges.map(b => `<span class="warning">${b}</span>`).join(" ")}
    <p>${esc(c.why)}</p><div class="actions">
      <a class="btn" href="${url}" target="_blank" rel="noopener noreferrer">▶ Смотреть</a>
      <a class="btn primary" href="https://t.me/share/url?url=${encodeURIComponent(url)}" target="_blank" rel="noopener noreferrer" data-do="send-radar" data-id="${esc(c.id)}">${sent ? "✓ Отправлено" : "📥 В Библиотеку"}</a>
      <button class="btn" data-do="skip-radar" data-id="${esc(c.id)}">${skipped ? "Вернуть" : "Пропустить"}</button></div></article>`;
}

function radarList(shelfId, compact = false) {
  const matches = D.radar.candidates.filter(c => !shelfId || c.shelf === shelfId);
  const visible = matches.filter(c => !prefs.skipped.includes(c.id));
  const skipped = matches.filter(c => prefs.skipped.includes(c.id));
  const cards = rows => `<div class="cands">${rows.map(c => radarCard(c, compact)).join("")}</div>`;
  return (visible.length ? cards(visible) : `<p class="meta">${skipped.length ? "Все находки пропущены." : "Пока нет находок."}</p>`) +
    (skipped.length ? `<details class="skipped"><summary>Показать пропущенные (${skipped.length})</summary>${cards(skipped)}</details>` : "");
}

function shelfFindings(s) {
  if (!D.radar.candidates.some(c => c.shelf === s.id)) return "";
  return `<section class="block">${sectionTitle("Радар нашёл", hash("radar", {shelf: s.id}), "В радар")}
    <div id="radar-list" data-shelf="${s.id}" data-compact>${radarList(s.id, true)}</div></section>`;
}

function refreshRadarList() {
  const list = document.querySelector("#radar-list");
  const open = list.querySelector("details")?.open;
  list.innerHTML = radarList(list.dataset.shelf, list.hasAttribute("data-compact"));
  if (open && list.querySelector("details")) list.querySelector("details").open = true;
}

function radarPage(params) {
  const { checkedAt, candidates, queries, note } = D.radar;
  const filter = shelf(params.get("shelf"))?.id || "";
  const modes = ["2 лучших на тему — сразу в базу", "Только на одобрение"];
  let status = "Проверок пока не было";
  if (checkedAt) {
    const checked = new Date(checkedAt);
    const date = checked.toLocaleDateString("ru-RU", {day: "numeric", month: "short", timeZone: "Europe/Moscow"}).replace(/\.$/, "");
    const time = checked.toLocaleTimeString("ru-RU", {hour: "2-digit", minute: "2-digit", timeZone: "Europe/Moscow"});
    status = `Последняя проверка ${date}, ${time} · найдено ${candidates.length}`;
  }
  const settings = D.shelves.map(s => `<div class="setting"><div><b style="color:${s.color}">${esc(s.title)}</b>${(queries[s.id] || []).map(q => `<small>${esc(q)}</small>`).join("")}</div><button class="switch" role="switch" aria-label="${esc(s.title)}" aria-checked="${prefs.topics[s.id] !== false}" data-do="toggle" data-id="${s.id}"><span></span></button></div>`).join("");
  const chips = [{id: "", title: "Все"}, ...D.shelves].map(s => `<button class="option" aria-pressed="${s.id === filter}" data-do="radar-filter" data-id="${s.id}">${esc(s.title)}</button>`).join("");
  return `<div class="radarbody">${crumbs("", null, "Радар")}<div class="intro"><h1>Радар</h1><p>${status}</p></div>
    <div class="settingsgrid"><section class="panel"><h2>Темы слежения</h2>${settings}</section><section class="panel"><h2>Проверки</h2><p>${ic("clock")} Поиск — вручную, раз в несколько дней; автоматически — когда подключим к мастерской</p><label class="formlabel">Режим отбора<select id="radar-mode">${modes.map((m, i) => `<option value="${i}" ${prefs.mode === i ? "selected" : ""}>${esc(m)}</option>`).join("")}</select></label>${note ? `<p class="meta block">${esc(note)}</p>` : ""}</section></div>
    <section class="block"><h2>Находки</h2><div class="filterbar" aria-label="Полки радара">${chips}</div><p class="meta">${radarHint}</p>
    <div id="radar-list" data-shelf="${filter}">${radarList(filter)}</div></section></div>`;
}
function searchPage(p) {
  const added = p.get("added") === "week";
  return `<div class="reader">${crumbs("", null, "Поиск")}<div class="intro"><div class="eyebrow">${ic("search")} По библиотеке</div><h1>Поиск</h1><p>Найди слова автора и перейди к нужной минуте.</p></div><section class="panel"><label class="inset">${ic("search")}<input id="globq" type="search" maxlength="250" aria-label="Поиск по всем стенограммам" placeholder="Слова из тезиса или стенограммы" value="${esc(p.get("q"))}"></label><div class="searchfilters"><label class="formlabel">Полка<select id="globsh"><option value="">Все полки</option>${D.shelves.map((s) => `<option value="${s.id}" ${p.get("s") === s.id ? "selected" : ""}>${esc(s.title)}</option>`).join("")}</select></label><label class="formlabel">Дата публикации<select id="globperiod">${[
    ["", "Всё время"],
    ["month", "За месяц"],
    ["six", "За полгода"],
    ["year", "За год"],
  ]
    .map(
      ([k, t]) =>
        `<option value="${k}" ${p.get("period") === k ? "selected" : ""}>${t}</option>`,
    )
    .join(
      "",
    )}</select></label></div>${added ? '<div class="chips block"><button class="pill" data-do="clearweek" aria-label="Убрать фильтр поступлений">Добавлены за неделю ×</button></div>' : ""}</section><section class="block" id="results"></section></div>`;
}
function weekStart() {
  const t = new Date(D.today + "T12:00:00Z");
  t.setUTCDate(t.getUTCDate() - 6);
  return t.toISOString().slice(0, 10);
}
const inWeek = (v) => v.added >= weekStart() && v.added <= D.today;
function searchResults(update = false) {
  const qText = document.querySelector("#globq").value,
    q = qText.trim(),
    s = document.querySelector("#globsh").value,
    per = document.querySelector("#globperiod").value,
    week = route().p.get("added") === "week";
  if (update)
    history.replaceState(
      null,
      "",
      hash("search", {
        q: qText,
        s,
        period: per,
        added: week ? "week" : "",
      }),
    );
  const cutoff = per ? since({ month: 1, six: 6, year: 12 }[per] || 12) : "";
  const videos = sorted(library()).filter(
    (v) =>
      (!s || v.shelves.includes(s)) &&
      (!cutoff || v.date >= cutoff) &&
      (!week || inWeek(v)),
  );
  const terms = [...new Set(tokens(q))];
  const cards = q
    ? findHits(videos, terms).map((h) => hitCard(h, terms))
    : videos.map(
        (v) =>
          `<a class="searchhit" href="${mediaLink(v.id)}"><div class="row" style="gap:12px">${preview(v, "mini-cover")}<div><h3>${esc(v.title)}</h3><span class="meta">${details(v)}</span></div></div></a>`,
      );
  document.querySelector("#results").innerHTML =
    `<h2>${week ? "Поступления за неделю" : "Результаты"} <span class="meta" aria-live="polite">· ${clips(cards.length)}</span></h2>${cards.join("") || '<p class="empty">Совпадений нет. Попробуй другое слово или измени фильтры.</p>'}`;
}

let toastTimer;
function notify(msg) {
  const t = document.querySelector(".toast");
  t.style.top = "";
  t.textContent = msg;
  const search = document
    .querySelector(".searchtools")
    ?.getBoundingClientRect();
  const box = t.getBoundingClientRect();
  if (search && box.top < search.bottom && box.bottom > search.top)
    t.style.top = search.bottom + 8 + "px";
  t.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove("show"), 2500);
}
let oldPage = "";
let renderId = 0;
async function render() {
  const tick = ++renderId;
  const { page, id, p } = route(),
    s = shelf(id),
    v = video(id);
  const sameShelf = page === "shelf" && oldPage === "shelf/" + id;
  nav(page);
  if (
    (page === "search" || page === "video" || (page === "ask" && p.get("q"))) &&
    window.TRANSCRIPTS?.version !== D.version
  ) {
    app.dataset.screen = "loading";
    app.innerHTML =
      '<section class="panel block" role="status">Загружаю стенограммы…</section>';
    try {
      await loadTranscripts();
    } catch {
      if (tick === renderId)
        app.innerHTML =
          '<section class="panel block" role="status"><p>Стенограммы не загрузились. Обнови страницу, чтобы повторить.</p><button class="btn" data-do="reload">Обновить</button></section>';
      return;
    }
    if (tick !== renderId) return;
  }
  document.querySelector(".toast").classList.remove("show");
  if (page === "home") app.innerHTML = home();
  else if (page === "shelves") app.innerHTML = shelvesPage();
  else if (page === "shelf" && s) app.innerHTML = shelfPage(s, p);
  else if (page === "video" && v) app.innerHTML = videoPage(v, p);
  else if (page === "ask") app.innerHTML = askPage(p);
  else if (page === "ideas") app.innerHTML = ideasPage(p);
  else if (page === "radar") app.innerHTML = radarPage(p);
  else if (page === "search") app.innerHTML = searchPage(p);
  else
    app.innerHTML =
      '<div class="intro"><h1>Страница не найдена</h1></div><a class="btn" href="#home">На главную</a>';
  document.title =
    (app.querySelector("h1")?.textContent || "Главная") +
    ` · ${brand.name} — ${brand.subtitle}`;
  if (page === "search") searchResults();
  if (page === "video" && v?.status === "ready") {
    matchIndex = 0;
    renderTranscript();
  }
  if (!sameShelf) window.scrollTo(0, 0);
  if (page === "video" && (p.get("t") || p.has("row"))) {
    const point = [...document.querySelectorAll(".point")].find(
      (el) => el.dataset.at === p.get("t"),
    );
    const target =
      !p.has("row") && point ? point : document.querySelector(".speech.picked");
    target?.classList.add("picked");
    (target?.querySelector("mark") || target)?.scrollIntoView({
      block: "center",
    });
  }
  if (page === "ask" && video(p.get("v")) && !p.get("q")) {
    notify("Вопрос по этому ролику");
  }
  oldPage = page + "/" + (id || "");
  app.dataset.screen = page;
}
document.addEventListener("submit", (e) => {
  if (e.target.dataset.form !== "ask") return;
  e.preventDefault();
  const input = e.target.elements.question;
  if (!input.value.trim()) {
    input.focus();
    notify("Введи вопрос");
    return;
  }
  ask(input.value, route().page === "ask" ? route().p.get("v") || "" : "");
});
document.addEventListener("input", (e) => {
  if (e.target.id === "transquery") {
    matchIndex = 0;
    renderTranscript();
  }
  if (e.target.id === "globq") searchResults(true);
});
document.addEventListener("change", (e) => {
  if (["globsh", "globperiod"].includes(e.target.id)) searchResults(true);
  if (e.target.dataset.ideaFilter) {
    const { p } = route();
    const key = e.target.dataset.ideaFilter;
    if (e.target.value) p.set(key, e.target.value);
    else p.delete(key);
    history.replaceState(null, "", hash("ideas", Object.fromEntries(p)));
    document.querySelector("#idea-results").innerHTML = ideaResults(p);
  }
  if (e.target.id === "radar-mode") {
    prefs.mode = Number(e.target.value);
    save();
    notify("Режим отбора сохранён");
  }
});

document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-do]");
  if (!b) return;
  const d = b.dataset,
    { id, p } = route();
  switch (d.do) {
    case "radar-filter": {
      history.replaceState(null, "", hash("radar", { shelf: d.id }));
      for (const chip of document.querySelectorAll('[data-do="radar-filter"]'))
        chip.setAttribute("aria-pressed", String(chip === b));
      document.querySelector("#radar-list").dataset.shelf = d.id;
      refreshRadarList();
      break;
    }
    case "send-radar":
      if (!prefs.sent.includes(d.id)) prefs.sent.push(d.id);
      save();
      b.textContent = "✓ Отправлено";
      break;
    case "skip-radar": {
      const skipped = prefs.skipped.includes(d.id);
      if (skipped) prefs.skipped = prefs.skipped.filter(id => id !== d.id);
      else prefs.skipped.push(d.id);
      save();
      refreshRadarList();
      notify(skipped ? "Ролик возвращён в находки" : "Ролик пропущен");
      break;
    }
    case "idea-status":
      changeIdeaStatus(b);
      break;
    case "profile":
      document.querySelector("#profile").showModal();
      break;
    case "example":
      ask(questions[Number(d.i)]);
      break;
    case "mic":
      notify("Голосовой ввод будет в рабочей версии");
      break;
    case "filter":
      if (d.k !== p.get("filter"))
        location.hash = hash("shelf/" + id, { filter: d.k });
      break;
    case "reload":
      location.reload();
      break;
    case "drive":
      notify("В выгрузке нет ссылки на документ Диска");
      break;
    case "archive":
      notify("Архивирование появится после подключения мастерской");
      break;
    case "askvideo":
      location.hash = hash("ask", { v: id });
      break;
    case "prev":
    case "next":
      matchIndex += d.do === "next" ? 1 : -1;
      updateMatch(true);
      break;
    case "toggle":
      prefs.topics[d.id] = prefs.topics[d.id] === false;
      save();
      b.setAttribute("aria-checked", String(prefs.topics[d.id]));
      break;

    case "clearweek": {
      const par = route().p;
      par.delete("added");
      location.hash = hash("search", Object.fromEntries(par));
      break;
    }
  }
});
document.querySelector(".brand-name").textContent = brand.name;
document.querySelector(".brand-subtitle").textContent = brand.subtitle;
document.querySelector(".foot").textContent =
  brand.name + " · " + brand.subtitle;
document.querySelector(".header-search").innerHTML = ic("search");
const built = D.builtAt;
document.querySelector("#today").textContent =
  `Обновлено ${built.slice(8, 10)}.${built.slice(5, 7)} ${built.slice(11, 16)} · ${clips(D.videos.length)}`;
document.querySelector("#logo").innerHTML = ic("film");
window.addEventListener("hashchange", render);
render();
requestAnimationFrame(() =>
  requestAnimationFrame(() => loadTranscripts().catch(() => {})),
);
