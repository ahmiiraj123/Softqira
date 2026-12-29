(()=>{
"use strict";
const locSeen="bz-location-setup-seen-v2",pushSeen="bz-installed-alert-setup-seen-v2";
const seenMemory=new Set();
function seen(k){try{return localStorage.getItem(k)==="1"||seenMemory.has(k)}catch{return seenMemory.has(k)}}
function remember(k){seenMemory.add(k);try{localStorage.setItem(k,"1")}catch{}}
function boot(){
 const push=window.BZBookingPush,presence=window.BZPresence;
 if(!presence||!push||!document.body)return;
 const standalone=navigator.standalone===true||matchMedia("(display-mode: standalone), (display-mode: fullscreen), (display-mode: minimal-ui)").matches;
 if((presence.decided()||seen(locSeen))&&(!standalone||seen(pushSeen)))return;
 let running=false,modal=null;
 async function maybeOpen(){
  if(running||modal||document.querySelector("dialog[open]")||document.getElementById("customerAuthForm")||document.querySelector("#modalRoot")?.innerHTML)return;
  running=true;
  try{
   const n=push.info(),g=await presence.permissionState();
   if(document.querySelector("dialog[open]")||document.getElementById("customerAuthForm")||document.querySelector("#modalRoot")?.innerHTML)return;
   const askGeo=!!navigator.geolocation&&!seen(locSeen)&&!presence.decided()&&g!=="denied";
   const askPush=standalone&&!seen(pushSeen)&&n.available&&!n.needsInstall&&n.permission!=="denied"&&!n.enabled;
   if(!askGeo&&!askPush)return;
   const d=document.createElement("dialog");
   if(typeof d.showModal!=="function")return;
   d.setAttribute("aria-labelledby","bzFirstVisitTitle");
   d.style.cssText="width:min(94vw,440px);max-height:88dvh;overflow:auto;border:1px solid #c9d4ce;border-radius:16px;padding:1rem;color:#18261f;background:#fff";
   d.innerHTML='<h2 id="bzFirstVisitTitle" style="margin:.2em 0">Set up your visit</h2><p>These are optional. You can book without them.</p>'
    +(askGeo?'<section><h3>Location for active bookings</h3><p>While Barberz is open and you have an active booking, staff can see whether you’re at the shop or roughly how far away you are. Your exact location stays on your device. You can change this in your browser or device settings.</p><button class="btn btn-dark" type="button" data-first-location>Allow location</button><small data-location-result role="status" style="display:block"></small></section>':'')
    +(askPush?'<section><h3>Booking notifications</h3><p>Get a notification when it is your turn.</p><button class="btn btn-light" type="button" data-first-alerts>Enable notifications</button><small data-alert-result role="status" style="display:block"></small></section>':'')
    +'<form method="dialog" style="margin-top:14px"><button class="btn btn-light">Continue to Barberz</button></form>';
   document.body.append(d);modal=d;
   const geo=d.querySelector("[data-first-location]"),alerts=d.querySelector("[data-first-alerts]");
   if(geo)geo.onclick=async()=>{geo.disabled=true;try{await presence.enableLocation();geo.hidden=true;d.querySelector("[data-location-result]").textContent="Location will only update during an active booking.";}catch(e){geo.hidden=true;d.querySelector("[data-location-result]").textContent=e.message||"Location is off. You can still book.";}};
   if(alerts)alerts.onclick=async()=>{alerts.disabled=true;try{await push.enableDevice();alerts.hidden=true;d.querySelector("[data-alert-result]").textContent="Booking notifications are on.";}catch(e){d.querySelector("[data-alert-result]").textContent=e.message||"Could not enable notifications.";alerts.disabled=false;}};
   d.addEventListener("close",()=>{d.remove();},{once:true});
   d.showModal();if(askGeo)remember(locSeen);if(askPush)remember(pushSeen);
  }finally{running=false;}
 }
 void maybeOpen();
 document.addEventListener("close",()=>void maybeOpen(),true);
 const root=document.querySelector("#modalRoot");
 if(root)new MutationObserver(()=>void maybeOpen()).observe(root,{childList:true});
}
if(document.readyState==="complete")boot();else window.addEventListener("load",boot,{once:true});
})();