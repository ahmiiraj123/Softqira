"use strict";
// Notification delivery only. Do not cache or intercept restaurant requests.
const scope=new URL(self.registration.scope);
function trackingLink(raw){
 try{
  const u=new URL(raw,scope);
  const order=new URL("order-status.html",scope),settings=new URL("settings.html",scope);
  if(u.origin!==scope.origin||u.username||u.password)return scope.href;
  if(u.pathname===order.pathname&&/^[0-9a-f-]{36}$/i.test(u.searchParams.get("order")||""))return u.href;
  if(u.pathname===settings.pathname&&u.hash==="#notifications")return u.href;
  if(["waiter.html","management.html"].some(page=>u.pathname===new URL(page,scope).pathname)&&!u.search)return u.href;
 }catch{}
 return scope.href;
}
self.addEventListener("install",()=>self.skipWaiting());
self.addEventListener("activate",event=>event.waitUntil(self.clients.claim()));
self.addEventListener("push",event=>{
 let message;try{message=event.data?.json()}catch{}
 if(!message||typeof message.body!=="string")return;
 event.waitUntil(self.registration.showNotification(String(message.title||"Table & Thyme").slice(0,90),{
  body:message.body.slice(0,200),tag:String(message.tag||"tt-order").slice(0,80),renotify:true,
  icon:new URL("favicon.png",scope).href,data:{url:trackingLink(message.url)}
 }));
});
self.addEventListener("notificationclick",event=>{
 event.notification.close();
 const url=trackingLink(event.notification.data?.url);
 event.waitUntil((async()=>{
  const windows=await self.clients.matchAll({type:"window",includeUncontrolled:true});
  const same=windows.find(w=>w.url===url);
  if(same)return await same.focus();
  return await self.clients.openWindow(url);
 })());
});
