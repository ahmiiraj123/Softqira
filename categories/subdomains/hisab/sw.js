const CACHE='hisab-shell-v31',SHELL=['./','./index.html','./landing-entry.js?v=2','./marketing.css?v=2','./marketing-session.js?v=1','./about','./privacy','./contact','./style.css?v=22','./app.js?v=29','./central-session.js?v=1','./routes.js?v=3','./home','./activity','./family','./recurring','./profile','./admin','./notifications','./icon.svg','./icon-192.png','./icon-512.png','./manifest.webmanifest','./safari-smooth-guide.gif'];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('hisab-shell-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{if(e.request.method!=='GET'||new URL(e.request.url).origin!==self.location.origin||!e.request.url.startsWith(self.registration.scope))return;e.respondWith(fetch(e.request,{cache:"no-cache"}).then(r=>{if(r.ok&&SHELL.some(v=>new URL(v,self.registration.scope).href===e.request.url)){const copy=r.clone();caches.open(CACHE).then(c=>c.put(e.request,copy))}return r}).catch(async()=>await caches.match(e.request)||(e.request.mode==='navigate'?await caches.match(new URL(e.request.url).origin+new URL(e.request.url).pathname)||await caches.match('./home'):Response.error())))});
self.addEventListener('push',event=>{
 let payload={};try{payload=event.data?.json()||{}}catch{}
 const texts={approval_required:'A payment needs your confirmation.',receipt_recorded:'A payment has been recorded by the recipient.',payment_confirmed:'A payment has been confirmed.',payment_rejected:'A payment has been rejected.',payment_cancelled:'A pending payment has been cancelled.',member_joined:'A new member has joined your family circle.',test:'Your Hisab notifications are working.'};
 const kind=Object.hasOwn(texts,payload.kind)?payload.kind:'update';
 const recurring={approval_required:'A recurring payment schedule needs your approval.',payment_confirmed:'A recurring payment schedule was approved.',payment_rejected:'A recurring payment schedule was rejected.',payment_cancelled:'A recurring payment schedule was stopped, cancelled or paused.'};
 const body=(payload.open==='recurring'&&recurring[kind])||texts[kind]||'You have a new family ledger update.';
 event.waitUntil((async()=>{await self.registration.showNotification('Hisab',{body,icon:new URL('icon-192.png',self.registration.scope).href,badge:new URL('icon-192.png',self.registration.scope).href,data:{kind,open:payload.open==='recurring'?'recurring':null,circle:/^[0-9a-f-]{36}$/i.test(payload.circle||'')?payload.circle:null}});
 // Keep normal OS notification delivery; optionally notify a single active Hisab tab.
 try{const windows=await self.clients.matchAll({type:'window',includeUncontrolled:false});
 const visible=windows.filter(c=>c.visibilityState==='visible'&&c.url.startsWith(self.registration.scope));
 const client=visible.find(c=>c.focused)||visible[0];
 client?.postMessage({type:'HISAB_FOREGROUND_PUSH'});
 }catch{}
 })());
});
self.addEventListener('notificationclick',event=>{
 event.notification.close();
 const target=new URL('home',self.registration.scope);
 const kind=event.notification.data?.kind;
 const circle=event.notification.data?.circle;if(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(circle||''))target.searchParams.set('circle',circle);
 if(event.notification.data?.open==='recurring'){target.pathname=new URL('recurring',self.registration.scope).pathname;target.searchParams.set('open','recurring');}
 else if(kind==='member_joined'){target.pathname=new URL('family',self.registration.scope).pathname;target.searchParams.set('open','family');}
 else if(kind!=='test'){target.pathname=new URL('activity',self.registration.scope).pathname;target.searchParams.set('open','activity');}
 event.waitUntil((async()=>{
  const clients=await self.clients.matchAll({type:'window',includeUncontrolled:true});
  const client=clients.find(c=>c.url.startsWith(self.registration.scope));
  if(client){try{await client.navigate(target.href)}catch{}return client.focus()}
  if(self.clients.openWindow)return self.clients.openWindow(target.href);
 })());
});
