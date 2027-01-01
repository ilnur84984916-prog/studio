'use strict';
/* Держит саму страницу для работы без сети. Погоду не трогает: её с честным временем хранит страница. */
var CACHE = 'pogoda-5.0';
var SHELL = ['./', './index.html', './style.css?v=5.0', './weather.js?v=5.0', './route.js?v=5.0', './panels.js?v=5.0', './app.js?v=5.0', './manifest.json', './icon-192.png', './icon-512.png'];

self.addEventListener('install', function(e){
  e.waitUntil(caches.open(CACHE).then(function(c){ return c.addAll(SHELL); }).then(function(){ return self.skipWaiting(); }));
});
self.addEventListener('activate', function(e){
  e.waitUntil(caches.keys().then(function(keys){
    return Promise.all(keys.filter(function(k){ return k.indexOf('pogoda-')===0 && k!==CACHE; }).map(function(k){ return caches.delete(k); }));
  }).then(function(){ return self.clients.claim(); }));
});
self.addEventListener('fetch', function(e){
  var req = e.request, url = new URL(req.url);
  if(req.method!=='GET' || url.origin!==location.origin || /version\.json$/.test(url.pathname)) return;
  var nav = req.mode==='navigate';
  e.respondWith(new Promise(function(done, fail){
    var answered = false;
    function fromCache(){
      return caches.open(CACHE).then(function(c){ return c.match(nav ? './index.html' : req); });
    }
    /* сеть молчит 3 секунды — открываем сохранённое */
    var timer = setTimeout(function(){
      fromCache().then(function(r){ if(r && !answered){ answered = true; done(r); } });
    }, 3000);
    fetch(nav ? req.url : req, {cache:'no-cache'}).then(function(res){
      clearTimeout(timer);
      if(res.ok){ var copy = res.clone(); caches.open(CACHE).then(function(c){ c.put(nav ? './index.html' : req, copy); }); }
      if(!answered){ answered = true; done(res); }
    }).catch(function(err){
      clearTimeout(timer);
      if(answered) return;
      fromCache().then(function(r){ answered = true; if(r) done(r); else fail(err); });
    });
  }));
});
