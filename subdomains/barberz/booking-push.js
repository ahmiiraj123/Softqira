(()=>{
"use strict";
const pref="bz-push-pref",dataKey="bz-push-bookings";
const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const ios=/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1);
const installed=navigator.standalone===true||matchMedia("(display-mode: standalone), (display-mode: fullscreen), (display-mode: minimal-ui)").matches;
const available="Notification" in window&&"serviceWorker" in navigator&&"PushManager" in window;
function get(k){try{return localStorage.getItem(k)}catch{return null}}
function put(k,v){try{localStorage.setItem(k,v)}catch{}}
function rows(){try{return (JSON.parse(get(dataKey)||"[]")).filter(x=>x.at>Date.now()-7*86400000&&uuid.test(x.id))}catch{return []}}
function remember(ctx){
 put(dataKey,JSON.stringify([ctx,...rows().filter(x=>x.id!==ctx.id)].slice(0,10)));
}
function publicKey(s){if(!/^[a-z0-9_-]{87}$/i.test(s||""))throw Error("Notifications are not available yet.");return Uint8Array.from(atob(s.replace(/-/g,"+").replace(/_/g,"/")+"="),c=>c.charCodeAt(0))}
async function ready(reg){
 if(reg.active)return reg;
 let timer;
 try{return await Promise.race([navigator.serviceWorker.ready,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error("Notifications did not start. Try again.")),8000)})]);}finally{clearTimeout(timer)}
}
async function device(db,manual){
 if(!installed){if(manual)throw Error("Install and open the Barberz web app to enable notifications.");return null;}
 if(manual&&Notification.permission==="default"){
  if(await Notification.requestPermission()!=="granted")throw Error("Permission was not granted. You can change it in your browser settings.");
 }
 if(Notification.permission!=="granted")throw Error("Allow notifications in your browser settings.");
 const scope=new URL("./",location.href).href;
 const reg=manual?await ready(await navigator.serviceWorker.register("booking-push-sw.js",{scope:"./"})):await navigator.serviceWorker.getRegistration(scope);
 const existing=await reg?.pushManager.getSubscription();
 if(existing||!manual)return existing;
 const key=await db.rpc("bz_push_public_key");
 if(key.error)throw Error("Could not start notifications. Try again.");
 return reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:publicKey(key.data)});
}
let registeredUser=null,registrationWork=null,registerAt=0,signingOutAccount=false;
async function registerAccount(db,user,sub=null,force=false){
 if(!user||!available||(!installed)||Notification.permission!=="granted"||get(pref)!=="on"||signingOutAccount)return false;
 if(!force&&registeredUser===user)return true;
 if(registrationWork){await registrationWork.catch(()=>{});if(!force&&registeredUser===user)return true;}
 if(signingOutAccount)return false;
 registerAt=Date.now();
 registrationWork=(async()=>{
  const current=await db.auth.getSession();
  if(current.error||current.data.session?.user?.id!==user||signingOutAccount)return false;
  const target=sub||await device(db,false);if(!target||signingOutAccount)return false;
  const r=await db.rpc("bz_push_account_enable",keyArgs(target));
  if(r.error||r.data!==true)return false;
  registeredUser=user;
  if(shownContext?.ctx.user===user){shownContext.ctx.on=true;remember(shownContext.ctx);control(shownContext.db,shownContext.ctx,false);}
  return true;
 })();
 try{return await registrationWork}finally{registrationWork=null}
}
function arrangeAccount(db,user){
 if(!user||registeredUser===user||registrationWork||signingOutAccount||Date.now()-registerAt<5000)return;
 setTimeout(()=>{if(!registrationWork&&!signingOutAccount)void registerAccount(db,user).catch(()=>{});},0);
}
async function detachAccount(db){
 signingOutAccount=true;
 try{
  await registrationWork?.catch(()=>{});
  const session=await db.auth.getSession();
  if(session.error)throw session.error;
  if(!session.data.session?.user||!("serviceWorker" in navigator))return;
  const reg=await navigator.serviceWorker.getRegistration(new URL("./",location.href).href);
  const sub=await reg?.pushManager.getSubscription();
  if(sub){
   const r=await db.rpc("bz_push_account_disable",{p_endpoint:sub.endpoint});
   if(r.error||r.data!==true)throw Error("Could not turn off this account’s alerts on this device.");
  }
 }finally{registeredUser=null;registerAt=0;}
}
function resumeAccount(){signingOutAccount=false}
const keyArgs=sub=>{const keys=sub.toJSON().keys||{};return {p_endpoint:sub.endpoint,p_p256dh:keys.p256dh,p_auth:keys.auth}};
async function subscribe(db,ctx,manual){
 const sub=await device(db,manual);
 if(!sub)return false;
 const r=await db.rpc("bz_push_watch",{p_booking_id:ctx.id,p_proof:ctx.proof||null,...keyArgs(sub)});
 if(r.error||r.data!==true)throw Error("Could not enable updates for this booking.");
 ctx.on=true;remember(ctx);return true;
}
function control(db,ctx,open=false){
 if(!ctx||!uuid.test(ctx.id))return;
 shownContext={db,ctx};
 const box=document.getElementById("bzPushControls"),button=document.getElementById("bzPushButton"),notice=document.getElementById("bzPushNotice"),dialog=document.getElementById("bzPushDialog"),accept=document.getElementById("bzPushAccept"),detail=document.getElementById("bzPushDetail");
 if(!box||!button||!notice||!dialog||!accept)return;
 const ticket="B"+String(ctx.ticket).padStart(3,"0"),needsInstall=!installed;
 if(ctx.user&&registeredUser===ctx.user&&get(pref)==="on")ctx.on=true;
 const clip=document.getElementById("bzPushInstallClip"),title=document.getElementById("bzPushTitle"),intro=document.getElementById("bzPushIntro");
 const close=dialog.querySelector('form[method="dialog"] button');
 let busy=false,showingGuide=false;
 function showDialog(guide){
  if(!dialog.showModal)return;
  showingGuide=guide;
  if(title)title.textContent=guide?(ios?"Add Barberz to Home Screen":"Install Barberz"):"Get booking updates";
  if(intro)intro.textContent=guide?"Open Barberz from its Home Screen icon. Guest bookings may not carry over to the installed app.":"Get live updates about your booking, including when it is your turn.";
  if(close)close.textContent=guide?"Done":"Not now";
  detail.textContent=guide?(ios?"In your browser, tap Share, choose Add to Home Screen, then tap Add.":"Use Install Barberz or your browser’s Install menu, then open the installed app."):"";
  if(clip){
   clip.hidden=!guide||!ios;
   if(guide&&ios){
    if(!clip.getAttribute("src"))clip.src="iphone-setup-guide-v2.mp4";
    clip.currentTime=0;
   }else clip.pause();
  }
  sync();
  if(!dialog.open)dialog.showModal();
  if(guide&&clip&&ios)void clip.play().catch(()=>{});
 }
 dialog.onclose=()=>{if(clip)clip.pause();showingGuide=false;sync();};
 const queueButton=document.getElementById("bzQueueAlertButton")||Object.assign(document.createElement("button"),{id:"bzQueueAlertButton",type:"button"});
 if(!queueButton.isConnected){queueButton.className=button.className;queueButton.hidden=true;button.insertAdjacentElement("afterend",queueButton);}
 let queueOn=null,queueBusy=false;
 function renderQueue(){
  if(shownContext?.ctx!==ctx)return;
  queueButton.hidden=needsInstall||!available||!ctx.on||ctx.status&&ctx.status!=="waiting"||queueOn===null;
  queueButton.disabled=busy||queueBusy;
  queueButton.textContent=queueOn?"Turn off wait alerts":"Get wait alerts";
  queueButton.setAttribute("aria-pressed",String(queueOn===true));
  queueButton.title="Optional: get a push for a longer wait or when your turn is close.";
 }
 async function queuePreference(enabled){
  if(shownContext?.ctx!==ctx||!ctx.on||needsInstall||!available||ctx.status&&ctx.status!=="waiting"||queueBusy)return;
  queueBusy=true;renderQueue();
  try{
   const sub=await device(db,false);
   if(!sub)return;
   const r=await db.rpc("bz_booking_queue_alerts",{p_booking_id:ctx.id,p_proof:ctx.proof||null,p_endpoint:sub.endpoint,p_enabled:enabled});
   if(r.error||typeof r.data!=="boolean"){if(enabled!==null)throw Error("Could not change wait alerts. Make sure your booking is still waiting.");return;}
   queueOn=r.data;
   if(enabled!==null&&shownContext?.ctx===ctx)say(queueOn?"Wait alerts are on for this booking.":"Wait alerts are off for this booking.");
  }catch(e){if(enabled!==null&&shownContext?.ctx===ctx)say(e.message);}
  finally{queueBusy=false;renderQueue()}
 }
 queueButton.onclick=()=>void queuePreference(!queueOn);
 const iosHelp="Tap Enable notifications to see how to set up booking alerts on iPhone or iPad.";
 const say=value=>{notice.textContent=value;if(dialog.open)detail.textContent=value};
 function sync(){
  const label=needsInstall?"Enable notifications":(ctx.on?"Turn off updates for ":"Enable updates for ")+ticket;
  if(button.dataset.compactAlerts==="true"){
   button.textContent=ctx.on&&!needsInstall?"Turn off alerts":"Enable alerts";
   button.setAttribute("aria-label",label);
   button.title=label;
  }else button.textContent=label;
  button.disabled=accept.disabled=busy||(!needsInstall&&!available);
  accept.hidden=showingGuide||(!needsInstall&&!available);
  renderQueue();
 }
 async function toggle(){
  if(needsInstall){showDialog(true);return}
  if(busy||!available)return;
  busy=true;sync();
  try{
   if(ctx.on){
    if(ctx.user){const prior=get(pref);put(pref,"off");try{await detachAccount(db);}catch(e){if(prior)put(pref,prior);throw e;}finally{resumeAccount();}}
    const reg=await navigator.serviceWorker.getRegistration(new URL("./",location.href).href);
    const sub=await reg?.pushManager.getSubscription();
    if(sub){
     const r=await db.rpc("bz_push_unwatch",{p_booking_id:ctx.id,p_proof:ctx.proof||null,p_endpoint:sub.endpoint});
     if(r.error||r.data!==true)throw Error("Could not turn off updates.");
    }
    ctx.on=false;queueOn=null;remember(ctx);put(pref,"off");say("Updates are off for this booking and won’t start automatically for future bookings.");
   }else{
    await subscribe(db,ctx,true);put(pref,"on");if(ctx.user){if(!await registerAccount(db,ctx.user,null,true))throw Error("Booking updates are on, but account-wide alerts could not be set up. Try enabling alerts from your booking.");}if(dialog.open)dialog.close();say("Updates are on for this booking and future bookings made on this device.");void queuePreference(null);
   }
  }catch(e){say(e.message||"Could not change notifications.");}
  finally{busy=false;sync()}
 }
 box.hidden=false;accept.onclick=button.onclick=()=>void toggle();
 if(!installed)say(ios?iosHelp:"Install and open Barberz to enable booking alerts.");else if(!available)say("This browser doesn't support background notifications.");
 else if(Notification.permission==="denied"){ctx.on=false;say("Notifications are blocked in your browser settings.");}
 else say(ctx.on?"Updates are on for this booking.":"");
 sync();
 void queuePreference(null);
 const prompt=()=>{if(open&&!ctx.on&&!dialog.open&&(available&&!needsInstall))showDialog(false)};
 if(open&&available&&!(!installed)&&Notification.permission==="granted"&&get(pref)==="on"){
  busy=true;sync();
  void subscribe(db,ctx,false).then(ok=>say(ok?"Updates are on for this booking.":"Tap Enable notifications to reconnect this device.")).catch(e=>say(e.message)).finally(()=>{busy=false;sync();prompt();void queuePreference(null);});
 } else if(get(pref)!=="off"&&(needsInstall||!available||Notification.permission!=="denied")) prompt();
}
let recent=null,activeKey=null,shownContext=null;
function info(){return {needsInstall:!installed,available,permission:available?Notification.permission:"unsupported",enabled:get(pref)==="on"}}
async function enableDevice(){
 if(!installed)throw Error("Add Barberz to your Home Screen, then open it from there.");
 if(!available)throw Error("This browser does not support booking notifications.");
 const sub=await device(permissionClient,true);
 if(!sub)throw Error("Could not start notifications.");
 put(pref,"on");
 const session=await permissionClient.auth.getSession();
 const user=session.data.session?.user?.id;
 if(user&&!await registerAccount(permissionClient,user,sub,true))throw Error("Could not enable alerts for this account. Try again.");
 if(shownContext){await subscribe(shownContext.db,shownContext.ctx,false);control(shownContext.db,shownContext.ctx,false);}
}
let permissionClient=null;
function setPermissionClient(db){permissionClient=db}
function offer(db,booking,user){
 arrangeAccount(db,user);
 if(!booking||!uuid.test(booking.appointment_id)||(!booking.push_proof&&!user))return;
 recent={id:booking.appointment_id,proof:booking.push_proof||null,user:user||null,ticket:booking.assigned_ticket,at:Date.now()};
 remember(recent);activeKey=recent.id;control(db,recent,true);
}
function restore(db,bookings,user){
 arrangeAccount(db,user);
 const active=Array.isArray(bookings)?bookings.find(b=>uuid.test(b.id||"")&&["waiting","called","serving"].includes(b.status)):null;
 const saved=rows().find(b=>b.id===active?.id)||(active?{id:active.id,user,ticket:active.ticket_number,at:Date.now()}:null);
 const target=recent&&(recent.user===user||!recent.user)?recent:saved||rows().find(b=>!b.user||b.user===user);
 const box=document.getElementById("bzPushControls");
 if(target&&(!target.user||target.user===user)){
  if(active?.id===target.id)target.status=active.status;
  if(activeKey!==target.id){activeKey=target.id;control(db,target,false)}
  else if(active?.id===target.id&&shownContext?.ctx.id===target.id&&shownContext.ctx.status!==active.status){shownContext.ctx.status=active.status;control(db,shownContext.ctx,false)}
  else if(active?.id===target.id&&active.status!=="waiting"){const queueButton=document.getElementById("bzQueueAlertButton");if(queueButton)queueButton.hidden=true;}
 }else if(box){activeKey=null;shownContext=null;box.hidden=true;document.getElementById("bzPushDialog")?.close();}
}
let guestHintDismissed=false;
function showGuestSetupHint(form,signedIn){
 const hint=form?.querySelector(".bz-ios-guest-hint");
 if(!hint)return;
 hint.hidden=Boolean(signedIn)||!ios||installed||guestHintDismissed;
 if(hint.hidden)return;
 const clip=hint.querySelector("video"), guide=hint.querySelector("[data-bz-guide]");
 const dismiss=hint.querySelector("[data-bz-dismiss]");
 guide.onclick=()=>{
  const open=clip.hidden;
  clip.hidden=!open;
  guide.setAttribute("aria-expanded",String(open));
  guide.textContent=open?"Hide guide":"Watch 8-sec guide";
  if(open){
   if(!clip.getAttribute("src"))clip.src="iphone-setup-guide-v2.mp4";
   clip.currentTime=0;
   clip.play().catch(()=>{});
  }else clip.pause();
 };
 dismiss.onclick=()=>{
  guestHintDismissed=true;
  clip.pause();
  hint.hidden=true;
  form.querySelector('input[name="name"]')?.focus();
 };
}
window.BZBookingPush=Object.freeze({offer,restore,showGuestSetupHint,info,enableDevice,setPermissionClient,detachAccount,resumeAccount,arrangeAccount});
})();
