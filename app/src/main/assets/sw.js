(function worker(){
  'use strict';
  const key='vc-taller-assets-v21.0';
  const files=['index.html','taller.css','vendor/fflate.js','vendor/qrcode.js','engine-catalog.js','domain.js','workbook.js','card-logo.js','card.js','ui.js','entry.js','manage.js','taller.js','manifest.webmanifest','icons/icon-96.png','icons/icon-192.png','icons/icon-512.png','fonts/Barlow-Regular.ttf','fonts/Barlow-SemiBold.ttf','fonts/BarlowCondensed-SemiBold.ttf'];
  self.addEventListener('install',e=>e.waitUntil(caches.open(key).then(c=>c.addAll(files)).then(()=>self.skipWaiting())));
  self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('vc-taller-assets-')&&k!==key).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
  self.addEventListener('fetch',e=>{
    if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin)return;
    e.respondWith(caches.open(key).then(async c=>(await c.match(e.request))||(e.request.mode==='navigate'?await c.match('index.html'):null)||fetch(e.request)));
  });
})();

