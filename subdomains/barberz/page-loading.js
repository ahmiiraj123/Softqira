(() => {
 "use strict";
 const doc=document.documentElement;
 let boot=document.readyState!=="complete",pending=0,nav=false,timeout=0,generation=0;
 const update=()=>{doc.dataset.bzLoading=(boot||pending>0||nav)?"active":"off"};
 function endNav(){clearTimeout(timeout);timeout=0;generation++;nav=false;update()}
 function beginNav(signal){
  if(signal?.aborted)return;
  clearTimeout(timeout);
  const attempt=++generation;
  nav=true;update();
  if(signal)signal.addEventListener("abort",()=>{if(attempt===generation)endNav()},{once:true});
  else timeout=setTimeout(()=>{if(attempt===generation)endNav()},120000);
 }
 window.BarberzPageLoading=Object.freeze({
  initial(work){
   pending++;update();
   const finish=()=>{pending--;update()};
   try{return Promise.resolve(work()).finally(finish)}
   catch(error){finish();throw error}
  }
 });
 if(boot)window.addEventListener("load",()=>{boot=false;update()},{once:true});
 window.addEventListener("pageshow",event=>{if(event.persisted)endNav();update()});
 if(window.navigation?.addEventListener){
  window.navigation.addEventListener("navigate",event=>{
   if(event.hashChange||event.downloadRequest!=null||(event.destination.sameDocument&&event.navigationType!=="reload"))return;
   if(new URL(event.destination.url).origin!==location.origin||event.defaultPrevented)return;
   beginNav(event.signal);
  });
  window.navigation.addEventListener("navigateerror",endNav);
 }else{
  // Compatibility for browsers without the Navigation API. Never cancel reloads.
  window.addEventListener("beforeunload",()=>{if(!nav)beginNav()});
 }
 document.addEventListener("click",event=>{
  if(event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
  const link=event.target?.closest?.("a[href]");
  if(!link||link.hasAttribute("download")||(link.target&&link.target.toLowerCase()!=="_self"))return;
  const target=new URL(link.href,location.href);
  if(target.origin!==location.origin||(target.hash&&target.pathname===location.pathname&&target.search===location.search))return;
  queueMicrotask(()=>{if(!event.defaultPrevented&&!nav)beginNav()});
 });
 update();
})();
