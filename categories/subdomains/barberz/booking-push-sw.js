"use strict";
const scope=new URL(self.registration.scope), home=new URL("index.html",scope),settings=new URL("settings.html",scope);
function safe(raw){try{const u=new URL(raw,scope);return u.href===settings.href?settings.href:home.href}catch{return home.href}}
self.addEventListener("push",event=>{
 let data;try{data=event.data?.json()}catch{}
 if(!data||typeof data.body!=="string")return;
 event.waitUntil(self.registration.showNotification(String(data.title||"Barberz").slice(0,80),{
  body:data.body.slice(0,180),tag:String(data.tag||"bz-booking").slice(0,90),renotify:true,
  icon:new URL("barberz-push-192.png",scope).href,data:{url:safe(data.url)}
 }));
});
self.addEventListener("notificationclick",event=>{
 event.notification.close();const url=safe(event.notification.data?.url);
 event.waitUntil((async()=>{const windows=await self.clients.matchAll({type:"window",includeUncontrolled:true});const open=windows.find(x=>x.url===url);return open?await open.focus():await self.clients.openWindow(url)})());
});

// Install eligibility on older Chrome versions; keep bookings network-only.
const customerPages = new Set(["", "index.html", "profile.html", "walk-in.html"].map(path => new URL(path, scope).pathname));
self.addEventListener("fetch", event => {
  if (event.request.method !== "GET" || event.request.mode !== "navigate") return;
  const url = new URL(event.request.url);
  if (url.origin === scope.origin && customerPages.has(url.pathname)) event.respondWith(fetch(event.request,{cache:'no-store'}));
});

self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
