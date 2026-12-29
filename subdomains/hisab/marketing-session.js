/* Public marketing controls read only a signed-in boolean; no app data or tokens. */
(function(){
  'use strict';
  if(!['https://hisab.softqira.com','https://kamyti.softqira.com'].includes(location.origin))return;
  const signedIn=document.querySelectorAll('[data-public-signed-in]'),signedOut=document.querySelectorAll('[data-public-signed-out]');
  let pending=null;
  function display(active){
    for(const el of signedIn)el.hidden=!active;
    for(const el of signedOut)el.hidden=active;
  }
  function refresh(){
    if(pending)return pending;
    pending=(async()=>{
      try{
        const response=await fetch('https://accounts.softqira.com/api/session',{method:'GET',credentials:'include',mode:'cors',cache:'no-store',signal:AbortSignal.timeout(10000)});
        const result=response.ok?await response.json():null;
        display(result?.signedIn===true);
      }catch{display(false)}
    })().finally(()=>{pending=null});
    return pending;
  }
  window.addEventListener('pageshow',refresh);
  window.addEventListener('focus',refresh);
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')void refresh()});
  void refresh();
})();
