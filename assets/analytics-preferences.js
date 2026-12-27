(()=>{'use strict';
const ORIGIN='https://www.softqira.com',API='https://br-sweet-art-bhqxcw1e-platform.compute.c-10.eu-central-1.aws.neon.tech/api/analytics/config';
const KEY='sq_web_analytics_choice_v1',paths=new Set(['/','/index.html','/about','/about.html','/portfolio','/portfolio.html','/apps','/apps.html','/tools','/tools/','/tools/index.html']);
const privateSignals=()=>navigator.globalPrivacyControl===true||['1','yes'].includes(String(navigator.doNotTrack||window.doNotTrack||'').toLowerCase());
function choice(){try{return localStorage.getItem(KEY)==='allow'&&!privateSignals()}catch{return false}}
function save(allow){if(privateSignals())allow=false;try{localStorage.setItem(KEY,allow?'allow':'deny');return true}catch{return false}}
function safeReferrer(){if(!document.referrer)return true;try{const r=new URL(document.referrer);if(!['https:','http:'].includes(r.protocol)||r.search||r.hash)return false;if(r.origin===ORIGIN)return paths.has(r.pathname);if(r.hostname==='softqira.com'||r.hostname.endsWith('.softqira.com')||!r.hostname.includes('.')||/^\d{1,3}(?:\.\d{1,3}){3}$/.test(r.hostname)||r.hostname.endsWith('.local'))return false;return r.pathname==='/' }catch{return false}}
const eligible=()=>location.origin===ORIGIN&&paths.has(location.pathname)&&!location.search&&!location.hash&&choice()&&safeReferrer();
let pending=false;
async function install(){
 if(pending||!eligible()||document.querySelector('script[data-sq-analytics]'))return;pending=true;
 try{const r=await fetch(API,{credentials:'omit',cache:'no-store',headers:{Accept:'application/json'},redirect:'error',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(5000)});if(!r.ok)return;
 const config=await r.json();if(!eligible()||config.enabled!==true||typeof config.token!=='string'||!/^[a-f0-9]{32}$/i.test(config.token))return;
 const s=document.createElement('script');s.src='https://static.cloudflareinsights.com/beacon.min.js';s.defer=true;s.referrerPolicy='no-referrer';s.crossOrigin='anonymous';s.dataset.sqAnalytics='true';s.dataset.cfBeacon=JSON.stringify({token:config.token,spa:false});document.head.append(s);
 }catch{}finally{pending=false}
}
function controls(){
 const box=document.getElementById('analytics-preferences'),status=document.getElementById('analytics-preference-status'),yes=document.getElementById('analytics-allow'),no=document.getElementById('analytics-deny');
 if(!box||!status||!yes||!no)return;
 if(location.origin!==ORIGIN){status.textContent='Preferences are available on the official Softqira website.';yes.disabled=true;no.disabled=true;return}
 function refresh(message){yes.disabled=privateSignals()||choice();no.disabled=!choice();status.textContent=message||(privateSignals()?'Analytics off: your browser privacy preference is enabled.':choice()?'Analytics preference: On. Collection is optional and only runs if the service is configured.':'Analytics preference: Off. No optional analytics is loaded.')}
 yes.addEventListener('click',()=>{if(privateSignals())return;const saved=save(true);refresh(saved?'Preference saved. Analytics may run on future public marketing pages if enabled.':'Your browser did not save the preference. Analytics remains off.')});
 no.addEventListener('click',()=>{const saved=save(false);refresh(saved?'Preference saved. Optional analytics will not load on future pages.':'Unable to save your preference in this browser. Clear this site’s analytics preference or enable your browser’s privacy signal.')});
 refresh();
}
controls();void install();
// Never activate on hash changes, SPA navigation or pages with sensitive URLs.
})();
