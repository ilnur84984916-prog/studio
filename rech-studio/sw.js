const PREFIX='rs2-'+self.registration.scope+'-';
const CACHE=PREFIX+'v2.8.1';
const ASSETS=[
  "./index.html",
  "./manifest.json",
  "./manifest-night.json",
  "./themes.js?v=2.8.1",
  "./speech.js?v=2.8.1",
  "./breath.js?v=2.8.1",
  "./contact.js?v=2.8.1",
  "./lame.min.js?v=2.8.1",
  "./rec.js?v=2.8.1",
  "./studio.css?v=2.8.1",
  "./road-dawn.webp",
  "./manifest-summer.json",
  "./road-summer.png",
  "./manifest-mountains.json",
  "./road-mountains.png",
  "./manifest-garden.json",
  "./road-garden.png",
  "./icon-sun-192.png",
  "./icon-sun-512.png",
  "./audio/rule_final.ogg",
  "./audio/rule_ph1.ogg",
  "./audio/rule_ph2.ogg",
  "./audio/rule_ph3.ogg",
  "./audio/rule_ph4.ogg",
  "./audio/rule_ph5.ogg",
  "./audio/rule_ph6.ogg",
  "./audio/rule_qa.ogg",
  "./audio/rule_shade.ogg",
  "./audio/rule_story.ogg",
  "./audio/rule_sub.ogg",
  "./audio/sys_breath.ogg",
  "./audio/sys_faster.ogg",
  "./audio/sys_finish.ogg",
  "./audio/sys_pause.ogg",
  "./audio/sys_resume.ogg",
  "./audio/sys_slower.ogg",
  "./audio/sys_start_10.ogg",
  "./audio/sys_start_15.ogg",
  "./audio/sys_start_20.ogg"
];
const INDEX=new URL('./index.html',self.registration.scope).href;
self.addEventListener('install',event=>{
  event.waitUntil((async()=>{
    const cache=await caches.open(CACHE);
    await cache.addAll(ASSETS.map(url=>new Request(url,{cache:'reload'})));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    for(const key of await caches.keys()){
      if(key.startsWith(PREFIX) && key!==CACHE)await caches.delete(key);
    }
    await self.clients.claim();
  })());
});
self.addEventListener('fetch',event=>{
  const req=event.request,url=new URL(req.url);
  if(req.method!=='GET'||url.origin!==self.location.origin)return;
  if(req.mode==='navigate'||url.pathname===new URL(INDEX).pathname){
    event.respondWith((async()=>{
      const cache=await caches.open(CACHE);
      try{
        const response=await fetch(req,{cache:'no-store'});
        if(!response.ok)throw Error('offline');
        await cache.put(INDEX,response.clone());
        return response;
      }catch{return (await cache.match(INDEX))||Response.error()}
    })());
    return;
  }
  event.respondWith((async()=>{
    const cache=await caches.open(CACHE);
    const cached=await cache.match(req);
    if(cached)return cached;
    const response=await fetch(req);
    if(response.ok && response.status===200)await cache.put(req,response.clone());
    return response;
  })());
});
