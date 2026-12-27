(() => {
 'use strict';
 const CANONICAL=new Set(['www.softqira.com','softqira.com']);
 const SCRIPT='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
 let scriptReady=null;
 function loadTurnstile(){
  if(window.turnstile?.render)return Promise.resolve(window.turnstile);
  if(scriptReady)return scriptReady;
  scriptReady=new Promise((resolve,reject)=>{
   const tag=document.createElement('script');tag.src=SCRIPT;tag.async=true;tag.referrerPolicy='no-referrer';let settled=false;
   const finish=(error)=>{if(settled)return;settled=true;clearTimeout(timer);tag.onload=tag.onerror=null;if(error){tag.remove();reject(error)}else resolve(window.turnstile)};
   const timer=setTimeout(()=>finish(Error('Security check took too long to load.')),15000);
   tag.onload=()=>{if(!window.turnstile?.render)return finish(Error('Security check is unavailable.'));if(window.turnstile.ready)window.turnstile.ready(()=>finish());else finish()};
   tag.onerror=()=>finish(Error('Security check could not load.'));document.head.append(tag);
  }).catch(error=>{scriptReady=null;throw error});
  return scriptReady;
 }
 // State holds only the public widget identifier and transient opaque proof; never form values.
 function createEnquiryChallenge({elements,api,host=location.hostname,loadWidget=loadTurnstile}){
  const {panel,status,widget,retry:retryButton,canonical}=elements;
  let config=null,service=null,widgetId=null,proof=null,pending=null,revision=0;
  const setStatus=(message,canRetry=false)=>{panel.hidden=false;status.textContent=message;retryButton.hidden=!canRetry};
  function remove(){revision++;proof=null;if(widgetId!==null)try{service?.remove(widgetId)}catch{}widgetId=null;service=null;config=null;panel.hidden=true;retryButton.hidden=true;canonical.hidden=true}
  function reset(){proof=null;if(widgetId===null){config=null;return}setStatus('Checking that you are human…');try{service.reset(widgetId)}catch{remove();setStatus('Security check could not restart. Please try again.',true)}}
  function prepare(){
   if(config?.required===false)return Promise.resolve();
   if(widgetId!==null)return Promise.resolve();
   if(pending)return pending;
   const current=revision;
   canonical.hidden=true;setStatus('Loading security check…');
   pending=(async()=>{
    try{
     const data=await api('/enquiries/challenge');if(current!==revision)return;
     if(!data||typeof data.required!=='boolean'||(data.required&&!(typeof data.siteKey==='string'&&/^[A-Za-z0-9_-]{10,128}$/.test(data.siteKey))))throw Error('Security check is unavailable.');
     if(!data.required){config=data;panel.hidden=true;return}
     if(!CANONICAL.has(host)){canonical.hidden=false;setStatus('Please open the enquiry form on the official Softqira website.');throw Error('Open the official Softqira website to submit your enquiry.')}
     config=data;service=await loadWidget();if(current!==revision)return;
     setStatus('Checking that you are human…');
     widgetId=service.render(widget,{sitekey:config.siteKey,action:'enquiry',theme:'auto',size:'flexible','response-field':false,
      callback:value=>{if(current!==revision)return;proof=typeof value==='string'&&value.length>0&&value.length<=2048?value:null;setStatus(proof?'Security check completed.':'Complete the security check to continue.',!proof)},
      'expired-callback':()=>{if(current!==revision)return;proof=null;setStatus('Security check expired. Please try again.',true)},
      'timeout-callback':()=>{if(current!==revision)return;proof=null;setStatus('Security check timed out. Please try again.',true)},
      'error-callback':()=>{if(current!==revision)return true;proof=null;setStatus('Security check could not complete. Please try again.',true);return true},
      'unsupported-callback':()=>{if(current!==revision)return;proof=null;setStatus('Security check is not supported by this browser. Try another browser and try again.',true)}
     });if(widgetId===null||widgetId===undefined)throw Error('Security check could not start.');
    }catch(error){if(current!==revision)return;config=null;proof=null;widgetId=null;service=null;if(!CANONICAL.has(host)){canonical.hidden=false;setStatus('Please open the enquiry form on the official Softqira website.');throw Error('Open the official Softqira website to submit your enquiry.')}setStatus('Security verification could not load. Please try again.',true);throw Error('Security verification is temporarily unavailable. Try again.');}
   })().finally(()=>{pending=null});
   return pending;
  }
  async function token(){await prepare();if(config?.required===false)return null;if(!proof)throw Error('Complete the security check before submitting your enquiry.');return proof}
  async function retry(){if(widgetId!==null){reset();return}config=null;await prepare().catch(()=>{})}
  async function afterAttempt(success){if(success){remove();return}if(widgetId!==null)reset();else{config=null;await prepare().catch(()=>{})}}
  retryButton.onclick=()=>{void retry()};
  return {prepare,token,retry,afterAttempt,clear:remove};
 }
 window.createEnquiryChallenge=createEnquiryChallenge;
})();
