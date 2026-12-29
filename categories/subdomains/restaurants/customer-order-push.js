(()=>{
"use strict";
const secureUuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const isIos=()=>/iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1);
const standalone=()=>navigator.standalone===true||matchMedia("(display-mode: standalone)").matches;
function publicBytes(value){
 if(typeof value!=="string"||!/^[A-Za-z0-9_-]{87}$/.test(value))throw Error("Notifications are not available yet.");
 return Uint8Array.from(atob(value.replace(/-/g,"+").replace(/_/g,"/")+"="),c=>c.charCodeAt(0));
}
function trackLink(ctx){
 const url=new URL("order-status.html",location.href);
 url.searchParams.set("order",ctx.p_order_id);
 if(ctx.p_access_token)url.searchParams.set("access",ctx.p_access_token);
 if(ctx.p_qr_token)url.searchParams.set("table",ctx.p_qr_token);
 if(ctx.p_session_id)url.searchParams.set("session",ctx.p_session_id);
 return url;
}
async function waitActive(reg){
 if(reg.active)return reg;
 let timeout;
 try{return await Promise.race([navigator.serviceWorker.ready,new Promise((_,reject)=>{timeout=setTimeout(()=>reject(Error("Notifications did not finish starting. Try again.")),9000)})]);}
 finally{clearTimeout(timeout)}
}
const preferenceKey="tt-order-push-device-preference", placedKey="tt-order-push-recent-checkout";
const installHelp="On iPhone or iPad, copy the tracking link, then use Share → Add to Home Screen. Open Table & Thyme from Home Screen and use Track an existing order if needed.";
function read(key){try{return localStorage.getItem(key)}catch{return null}}
function write(key,value){try{if(value===null)localStorage.removeItem(key);else localStorage.setItem(key,value)}catch{}}
function markOrderPlaced(id){
 if(secureUuid.test(id||""))try{sessionStorage.setItem(placedKey,JSON.stringify({id,at:Date.now()}))}catch{}
}
function consumeOrderPlaced(id){
 try{
  const item=JSON.parse(sessionStorage.getItem(placedKey)||"null");
  if(item?.id!==id)return false;
  sessionStorage.removeItem(placedKey);
  return Number.isFinite(item.at)&&Date.now()-item.at<15*60*1000;
 }catch{return false}
}
function mount(db,getContext){
 const card=document.getElementById("orderPushCard"),button=document.getElementById("orderPushToggle"),message=document.getElementById("orderPushMessage"),copy=document.getElementById("orderPushCopy");
 if(!card||!button||!message||card.dataset.pushMounted)return;
 const current=getContext(),id=current?.p_order_id;
 if(!secureUuid.test(id||"")||!(current.p_access_token||current.p_qr_token))return;
 card.dataset.pushMounted="1";card.classList.remove("hidden");
 const storageKey="tt-order-push-enabled:"+id;
 const supported="Notification" in window&&"serviceWorker" in navigator&&"PushManager" in window;
 const iosInstall=isIos()&&!standalone(),justPlaced=consumeOrderPlaced(id);
 const dialog=document.getElementById("orderPushPrompt"),promptButton=document.getElementById("orderPushPromptEnable"),promptCopy=document.getElementById("orderPushPromptCopy"),promptMessage=document.getElementById("orderPushPromptMessage");
 const clip=document.getElementById("orderPushInstallClip"), heading=document.getElementById("orderPushPromptHeading"), intro=document.getElementById("orderPushPromptIntro"), close=dialog?.querySelector('form[method="dialog"] button');
 let enabled=supported&&Notification.permission==="granted"&&read(storageKey)==="1",busy=false,showingGuide=false;
 dialog?.addEventListener("close",()=>{if(clip)clip.pause();showingGuide=false;sync()});
 const say=t=>{message.textContent=t;if(promptMessage&&dialog?.open&&!(iosInstall&&!busy))promptMessage.textContent=t;};
 function sync(){
  button.textContent=busy?"Working…":enabled?"Turn off notifications":"Enable notifications";
  button.disabled=busy||(!iosInstall&&!supported);
  if(promptButton){promptButton.disabled=button.disabled;promptButton.hidden=showingGuide;}
  if(promptCopy)promptCopy.hidden=!showingGuide;
 }
 function showPrompt(guide=false){
  if(!dialog?.showModal||(!guide&&(dialog.open||enabled)))return;
  if(!iosInstall&&(!supported||Notification.permission==="denied"))return;
  showingGuide=guide;
  if(heading)heading.textContent=guide?"Add Table & Thyme to Home Screen":"Get order updates";
  if(intro)intro.textContent=guide?installHelp:"Get live updates about your order, even when this page is closed.";
  if(close)close.textContent=guide?"Done":"Not now";
  if(promptMessage)promptMessage.textContent=guide?"Tap Add, then open the Table & Thyme icon.":"";
  if(clip){
   clip.hidden=!guide;
   if(guide){
    if(!clip.getAttribute("src"))clip.src="./iphone-table-thyme-guide-v1.mp4";
    clip.currentTime=0;
   }else clip.pause();
  }
  sync();
  if(!dialog.open)dialog.showModal();
  if(guide&&clip)void clip.play().catch(()=>{});
 }
 async function copyTrackingLink(){
  const url=trackLink(getContext()).href;
  try{await navigator.clipboard.writeText(url);say("Tracking link copied. Keep it private.");if(dialog?.open&&promptMessage)promptMessage.textContent="Tracking link copied. "+installHelp;}
  catch{
   if(dialog?.open)dialog.close();
   const field=document.getElementById("orderPushCopyFallback");
   if(field){field.value=url;field.hidden=false;field.focus();field.select();}
   say("Copy the selected tracking link and keep it private.")
  }
 }
 const registration=()=>navigator.serviceWorker.getRegistration(new URL("./",location.href).href);
 async function watch(sub){
  const ctx=getContext();
  if(ctx?.p_order_id!==id)throw Error("This order page changed. Reopen it to enable notifications.");
  const keys=sub.toJSON().keys||{};
  const result=await db.rpc("tt_push_watch",{...ctx,p_endpoint:sub.endpoint,p_p256dh:keys.p256dh,p_auth:keys.auth});
  if(result.error||result.data!==true)throw result.error||Error("Could not register this device.");
  enabled=true;write(storageKey,"1");
 }
 async function toggle(){
  if(iosInstall){showPrompt(true);return}
  if(busy||!supported)return;
  busy=true;sync();
  const done=window.TTLoading?.begin?.(enabled?"Turning off notifications…":"Enabling notifications…");
  try{
   if(enabled){
    const reg=await registration(),sub=await reg?.pushManager.getSubscription();
    if(sub){
     const result=await db.rpc("tt_push_unwatch",{...getContext(),p_endpoint:sub.endpoint});
     if(result.error||result.data!==true)throw result.error||Error("Could not turn off notifications.");
    }
    enabled=false;write(storageKey,null);write(preferenceKey,"off");
    say("Notifications are off for this order and won’t turn on automatically for future orders.");return;
   }
   // Only an explicit button click can ask for browser permission or create a subscription.
   const permission=Notification.permission==="default"?await Notification.requestPermission():Notification.permission;
   if(permission!=="granted"){say(permission==="denied"?"Notifications are blocked. You can change this in your browser settings.":"Notifications were not enabled.");return}
   const reg=await waitActive(await navigator.serviceWorker.register("./customer-order-sw.js",{scope:"./"}));
   let sub=await reg.pushManager.getSubscription();
   if(!sub){
    const {data:key,error:keyError}=await db.rpc("tt_push_public_key");
    if(keyError)throw Error("Could not start notifications. Please try again.");
    sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:publicBytes(key)});
   }
   await watch(sub);
   write(preferenceKey,"on");
   if(dialog?.open)dialog.close();
   say("Notifications are on for this order and future orders on this device.");
  }catch(e){say(e?.message||"Could not change notifications. Try again.");}
  finally{done?.();busy=false;sync();}
 }
 button.addEventListener("click",toggle);
 promptButton?.addEventListener("click",toggle);
 promptCopy?.addEventListener("click",copyTrackingLink);
 copy?.addEventListener("click",copyTrackingLink);
 if(iosInstall)say("Tap Enable notifications to see how to set up order alerts on iPhone or iPad.");
 else if(!supported)say("This browser does not support background notifications. You can still track your order here.");
 else if(Notification.permission==="denied")say("Notifications are blocked. Allow them in your browser settings, then try again.");
 else if(enabled)say("Notifications are enabled for this order on this device.");
 sync();
 const preference=read(preferenceKey);
 if(supported&&!iosInstall&&Notification.permission==="granted"&&(preference==="on"||enabled)){
  // Attach this order to the existing consented device without requesting permission again.
  // If the browser removed its subscription, the customer must tap to reconnect it.
  busy=true;sync();
  void (async()=>{
   try{
    const reg=await registration(),sub=await reg?.pushManager.getSubscription();
    if(!sub){enabled=false;write(storageKey,null);say("Tap Enable notifications to reconnect this device.");}
    else if(read(preferenceKey)==="on"){await watch(sub);say("Notifications are on for this order and future orders on this device.");}
   }catch{if(!enabled)say("Could not reconnect notifications. Tap Enable notifications to try again.");}
   finally{busy=false;sync();if(justPlaced&&preference!=="off")showPrompt();}
  })();
 }else if(justPlaced&&preference!=="off")showPrompt();
}
function bindTrack(){
 const form=document.getElementById("ttTrackExisting");
 if(!form)return;
 form.addEventListener("submit",e=>{
  e.preventDefault();
  const field=form.querySelector("input"),message=form.querySelector("[role=status]");
  try{
   const url=new URL(field.value.trim()),expected=new URL("order-status.html",location.href);
   if(url.origin!==expected.origin||url.pathname!==expected.pathname||!secureUuid.test(url.searchParams.get("order")||"")||url.username||url.password)throw Error();
   if(!secureUuid.test(url.searchParams.get("access")||"")&&!secureUuid.test(url.searchParams.get("table")||""))throw Error();
   for(const key of ["order","access","table","session"]){const value=url.searchParams.get(key);if(value&&secureUuid.test(value))expected.searchParams.set(key,value)}
   location.assign(expected.href);
  }catch{message.textContent="Paste the full Table & Thyme order tracking link.";}
 });
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",bindTrack,{once:true});else bindTrack();
window.TTOrderNotifications=Object.freeze({mount,markOrderPlaced});
})();
