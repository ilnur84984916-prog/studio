const root = self.registration.scope;
const prefix = "vyzhimka:" + root + ":";
const version = prefix + "2";
const url = path => new URL(path, root).href;
const catalog = url("vypusk/data/index.js");
const shell = [
  "index.html", "app.js", "data.js", "transcripts.js", "pwa.js", "morning.css",
  "manifest.webmanifest", "vypusk/index.html", "vypusk/reader.js", "vypusk/reader.css", "vypusk/sunrise.css",
  ...["icon-192", "icon-512", "maskable-512", "apple-touch-icon"].map(n => "icons/" + n + ".png"),
  ...["manrope-regular", "manrope-bold", "manrope-extra", "lora"].map(n => "fonts/" + n + ".ttf"),
  ...["ai","ashkhana","building","cafe","claude","construction","delivery","film","flows","hall","lunch","news","queue","reviews","taxes"].map(n => "img/" + n + ".webp")
];

// Сохраняем новое оглавление только вместе с последним доступным выпуском.
async function updateCatalog(cache) {
  const response = await fetch(catalog, {cache:"no-store"});
  if (!response.ok) throw new Error("Не удалось получить оглавление");
  const source = await response.clone().text();
  const match = /^window\.VYPUSK_INDEX\s*=\s*(\[[\s\S]*\]);\s*$/.exec(source);
  if (!match) throw new Error("Некорректное оглавление");
  const latest = JSON.parse(match[1])[0];
  if (latest) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(latest.date)) throw new Error("Некорректная дата");
    await cache.add(new Request(url("vypusk/data/" + latest.date + ".js"), {cache:"reload"}));
  }
  await cache.put(catalog, response.clone());
  return response;
}
self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(version);
    await Promise.all([cache.addAll(shell.map(path => new Request(url(path), {cache:"reload"}))), updateCatalog(cache)]);
    await self.skipWaiting();
  })());
});
self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith(prefix) && key !== version) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});
self.addEventListener("fetch", event => {
  const req = event.request;
  if (req.method !== "GET") return;
  if (/^https:\/\/i\.ytimg\.com\/vi\/[A-Za-z0-9_-]{11}\/hqdefault\.jpg$/.test(req.url)) {
    event.respondWith((async () => {
      const cache = await caches.open(version);
      const saved = await cache.match(req);
      if (saved) return saved;
      try {
        const response = await fetch(req);
        if (response.ok || response.type === "opaque") await cache.put(req, response.clone());
        return response;
      } catch {
        return new Response(null, {status:204});
      }
    })());
    return;
  }
  if (!req.url.startsWith(root)) return;
  const path = new URL(req.url);
  path.search = "";
  if (path.pathname.endsWith("/")) path.pathname += "index.html";
  const key = path.href;
  event.respondWith((async () => {
    const cache = await caches.open(version);
    try {
      if (key === catalog) return await updateCatalog(cache);
      const response = await fetch(req, {cache:"no-cache"});
      if (!response.ok) {
        const previous = await cache.match(key);
        return previous || response;
      }
      await cache.put(key, response.clone());
      return response;
    } catch {
      return (await cache.match(key)) || Response.error();
    }
  })());
});
