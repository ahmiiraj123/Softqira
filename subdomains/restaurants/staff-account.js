(() => {
 // Paint a progress rail before the workspace becomes visible.
 const rail=document.createElement("div");rail.id="tt-staff-progress";rail.setAttribute("aria-hidden","true");
 const style=document.createElement("style");style.textContent="#tt-staff-progress{position:fixed;top:0;left:0;right:0;height:5px;z-index:2147483647;pointer-events:none;overflow:hidden;background:#dbe5ff}#tt-staff-progress:after{content:'';display:block;width:45%;height:100%;background:linear-gradient(90deg,#3155da,#86b8ff);animation:tt-staff-load 1s linear infinite}@keyframes tt-staff-load{from{transform:translateX(-110%)}to{transform:translateX(240%)}}#tt-staff-progress[hidden]{display:none}@media(prefers-reduced-motion:reduce){#tt-staff-progress:after{animation:none;width:100%}}";
 document.head.append(style);document.documentElement.append(rail);
 let railTimer;function showRail(){clearTimeout(railTimer);rail.hidden=false}function hideRail(){clearTimeout(railTimer);railTimer=setTimeout(()=>rail.hidden=true,550)}
 window.addEventListener("load",()=>{if(document.body.classList.contains("access-ready")||location.pathname.endsWith("admin.html"))hideRail();else setTimeout(hideRail,8000)});
 const observer=new MutationObserver(()=>{if(document.body?.classList.contains("access-ready")){hideRail();observer.disconnect()}});observer.observe(document.documentElement,{subtree:true,attributes:true,attributeFilter:["class"]});
 document.addEventListener("click",e=>{const a=e.target.closest?.("a[href]");if(a&&a.target!=="_blank"&&new URL(a.href,location.href).pathname!==location.pathname){showRail();setTimeout(hideRail,4000)}});
 function helpPush(db,session,member){
  if(!["owner","waiter"].includes(member.role)&&!(member.role==="manager"&&["requests","dashboard","waiter"].some(k=>member.permissions?.[k]===true)))return;
  if(!["waiter.html","management.html"].some(p=>location.pathname.endsWith(p)))return;
  if(document.getElementById("ttHelpPush"))return;
  const who=document.getElementById("who");if(!who)return;
  const b=document.createElement("button");b.id="ttHelpPush";b.type="button";b.textContent="Enable help alerts";b.style.cssText="font-size:12px;white-space:nowrap";who.insertAdjacentElement("afterend",b);
  const status=document.createElement("span");status.setAttribute("role","status");status.style.cssText="font-size:12px;max-width:220px";b.insertAdjacentElement("afterend",status);
  const key="tt-staff-help:"+session.user.id,RID="3280f6c9-8d02-4091-bdd5-9e342b573706";
  const supported="Notification" in window&&"serviceWorker" in navigator&&"PushManager" in window;
  if(!supported){b.disabled=true;status.textContent="Install the webapp to enable alerts on supported devices.";return}
  let enabled=false;
  const label=()=>b.textContent=enabled?"Disable help alerts":"Enable help alerts";
  async function subscription(create){
   const reg=await navigator.serviceWorker.register("./customer-order-sw.js",{scope:"./"});await reg.update().catch(()=>{});
   const ready=await Promise.race([navigator.serviceWorker.ready,new Promise((_,reject)=>setTimeout(()=>reject(Error("Notification setup timed out")),10000))]);
   let sub=await ready.pushManager.getSubscription();
   if(!sub&&create){const {data,error}=await db.rpc("tt_push_public_key");if(error)throw error;const raw=atob(data.replace(/-/g,"+").replace(/_/g,"/")+"=".repeat((4-data.length%4)%4));sub=await ready.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:Uint8Array.from(raw,c=>c.charCodeAt(0))})}return sub;
  }
  async function watch(sub){if(!sub)throw Error("Enable alerts again.");const keys=sub.toJSON().keys;const {error}=await db.rpc("tt_staff_help_watch",{p_restaurant_id:RID,p_endpoint:sub.endpoint,p_p256dh:keys.p256dh,p_auth:keys.auth});if(error)throw error;enabled=true;localStorage.setItem(key,"1");label()}
  async function unwatch(){const reg=await navigator.serviceWorker.getRegistration("./"),sub=await reg?.pushManager.getSubscription();if(sub){const {error}=await db.rpc("tt_staff_help_unwatch",{p_endpoint:sub.endpoint});if(error)throw error}enabled=false;localStorage.removeItem(key);label()}
  b.onclick=async()=>{b.disabled=true;showRail();try{if(enabled){await unwatch();status.textContent="Help alerts off."}else{if(await Notification.requestPermission()!=="granted")throw Error("Allow notifications in device settings.");await watch(await subscription(true));status.textContent="Help alerts enabled."}}catch(e){status.textContent=e.message||"Could not change alerts."}finally{b.disabled=false;hideRail()}};
  if(Notification.permission==="granted"&&localStorage.getItem(key)==="1")subscription(false).then(watch).catch(()=>{status.textContent="Reconnect help alerts."});
  document.addEventListener("click",async e=>{const target=e.target.closest?.("#logout,#ttHeaderLogout");if(!target||!enabled)return;e.preventDefault();e.stopImmediatePropagation();try{await unwatch();await db.auth.signOut();location.replace("admin.html")}catch(err){status.textContent="Could not disable alerts and sign out. Retry."}},true);
 }
 const labelRole=r=>({owner:'Owner',manager:'Manager',kitchen:'Kitchen',waiter:'Waiter'})[r]||'Staff';
 const field=id=>document.getElementById(id);
 function message(text){const status=field('ttHeaderStatus');if(status){status.hidden=false;status.textContent=text;}}
 function useAccount(db,session,member,options={}){
  const email=session?.user?.email;
  if(!session?.user||!member?.is_active)return;
  helpPush(db,session,member);
  const who=field('who'),reset=field('ttResetPassword'),exit=field('ttHeaderLogout');
  if(who){who.textContent=labelRole(member.role)+(email?' · '+email:'');who.hidden=false;}
  if(reset&&email){
   reset.hidden=false;
   reset.onclick=async()=>{
    if(!window.confirm('Send a password reset link to your signed-in address: '+email+'?'))return;
    reset.disabled=true;message('Sending password reset link…');
    try{
     const redirectTo='https://ahmiiraj123.github.io/Restaurants/admin.html';
     const result=await db.auth.resetPasswordForEmail(email,{redirectTo});
     message(result.error?'Could not send the link. Please try again.':'Password reset link sent. Check your inbox.');
    }catch(e){message('Could not send the link. Please try again.')}
    finally{reset.disabled=false;}
   };
  }
  if(exit&&options.handleSignOut){
   exit.hidden=false;
   exit.onclick=async()=>{
    exit.disabled=true;
    try{
     const result=await db.auth.signOut();
     if(result.error)throw result.error;
     location.replace(new URL('admin.html',location.href).href);
    }catch(e){message('Could not sign out. Please try again.');exit.disabled=false;}
   };
  }
 }
 window.TTStaffHeader=Object.freeze({useAccount});
})();
