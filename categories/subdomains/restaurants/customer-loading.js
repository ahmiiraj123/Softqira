/* Tracks foreground work only. Polling and realtime refreshes never register here. */
(() => {
 const api=window.TTLoading,rail=document.getElementById('tt-page-progress'),status=document.getElementById('tt-loading-status');
 if(!api||!rail||!status)return;
 const delay=0,hold=550;
 let showTimer,hideTimer,visibleAt=rail.dataset.state==="initial"?performance.now():null,spoken='';
 function current(){
  if(api.quietCount||document.hidden||!api.jobs.size)return null;
  const jobs=Array.from(api.jobs.values());
  return {since:jobs[0].since,label:jobs[jobs.length-1].label};
 }
 function cancelShow(){clearTimeout(showTimer);showTimer=null}
 function cancelHide(){clearTimeout(hideTimer);hideTimer=null}
 function hide(){
  cancelShow();cancelHide();rail.dataset.state='off';visibleAt=null;
  if(spoken){spoken='';status.textContent='';}
 }
 function show(){
  showTimer=null;
  const job=current();if(!job)return hide();
  rail.dataset.state='active';visibleAt??=performance.now();
  if(!spoken){spoken=job.label;status.textContent=spoken;}
 }
 function update(){
  const job=current();
  if(job){
   cancelHide();
   if(visibleAt!==null||showTimer)return;
   const remaining=delay-(performance.now()-job.since);
   if(remaining<=0)show();
   else showTimer=setTimeout(show,remaining);
   return;
  }
  cancelShow();
  if(api.quietCount||document.hidden||visibleAt===null){hide();return;}
  if(hideTimer)return;
  const remaining=hold-(performance.now()-visibleAt);
  if(remaining<=0)hide();else hideTimer=setTimeout(hide,remaining);
 }
 api.change=update;
 if(visibleAt!==null)rail.dataset.state="active";
 document.addEventListener("click",e=>{const a=e.target.closest?.("a[href]");if(!a||e.defaultPrevented||a.target==="_blank"||a.hasAttribute("download")||e.metaKey||e.ctrlKey)return;const u=new URL(a.href,location.href);if(u.origin===location.origin&&(u.pathname!==location.pathname||u.search!==location.search)){const end=api.begin("Opening page…");setTimeout(end,3000)} });
 window.addEventListener("pagehide",()=>{rail.dataset.state="active"});
 document.addEventListener('visibilitychange',update);
 window.addEventListener('pageshow',update);
 update();
})();
