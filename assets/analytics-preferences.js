(()=>{'use strict';
const ORIGIN='https://www.softqira.com',API='https://br-sweet-art-bhqxcw1e-platform.compute.c-10.eu-central-1.aws.neon.tech/api/analytics/config';
const KEY='sq_web_analytics_choice_v1',paths=new Set(['/','/index.html','/about','/about.html','/portfolio','/portfolio.html','/apps','/apps.html','/tools','/tools/','/tools/index.html','/products/table/','/products/chair/','/products/class/','/products/bite/','/products/health/','/products/hisab/','/products/circle/','/products/call/','/products/fit/','/products/qr/']);
const privateSignals=()=>navigator.globalPrivacyControl===true||['1','yes'].includes(String(navigator.doNotTrack||window.doNotTrack||'').toLowerCase());
function savedChoice(){try{const c=localStorage.getItem(KEY);return ['allow','deny'].includes(c)?c:null}catch{return null}}
function choice(){return savedChoice()==='allow'&&!privateSignals()}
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
 if(location.origin!==ORIGIN||!(paths.has(location.pathname)||['/privacy','/privacy.html'].includes(location.pathname)))return;
 const panel=document.createElement('section');panel.id='sq-cookie-banner';panel.className='sq-cookie-banner';panel.setAttribute('aria-labelledby','sq-cookie-title');panel.hidden=true;
 // Static markup only. No user-provided or remote content is interpolated.
 panel.innerHTML='<h2 id="sq-cookie-title">Your privacy choices</h2><p>Essential storage keeps Softqira working. Optional analytics help us understand page visits and performance. No advertising tracking. <a href="/privacy#analytics-preferences">Privacy Policy</a>.</p><div class="sq-cookie-options"><button type="button" class="btn quiet" data-cookie-choice="allow">Accept all</button><button type="button" class="btn quiet" data-cookie-choice="deny">Reject optional</button><button type="button" class="btn quiet" data-cookie-manage aria-expanded="false">Manage preferences</button></div><div data-cookie-details hidden><p><strong>Essential</strong> — always on to support security and sign-in.</p><p><strong>Optional analytics</strong> — off unless you allow them. You can change your choice anytime.</p><label class="sq-cookie-toggle"><input type="checkbox" data-cookie-optin> Allow optional analytics</label><button type="button" class="btn quiet" data-cookie-save>Save preferences</button></div><p data-cookie-status role="status" aria-live="polite"></p>';
 document.body.append(panel);
 const yes=panel.querySelector('[data-cookie-choice="allow"]'),no=panel.querySelector('[data-cookie-choice="deny"]'),manage=panel.querySelector('[data-cookie-manage]'),details=panel.querySelector('[data-cookie-details]'),opt=panel.querySelector('[data-cookie-optin]'),confirm=panel.querySelector('[data-cookie-save]'),status=panel.querySelector('[data-cookie-status]');
 function open(focus=false){panel.hidden=false;opt.checked=choice();const privacy=privateSignals();opt.disabled=privacy;yes.disabled=privacy;status.textContent=privacy?'Your browser privacy signal keeps optional analytics off.':'';if(focus)manage.focus()}
 function apply(allow){const active=!!document.querySelector('script[data-sq-analytics]');if(!save(allow)){status.textContent='Preference could not be saved. Optional analytics stays off.';return}panel.hidden=true;details.hidden=true;manage.setAttribute('aria-expanded','false');if(allow&&!privateSignals())void install();else if(active)location.reload()}
 yes.addEventListener('click',()=>apply(true));no.addEventListener('click',()=>apply(false));manage.addEventListener('click',()=>{details.hidden=!details.hidden;manage.setAttribute('aria-expanded',String(!details.hidden));opt.checked=choice()});confirm.addEventListener('click',()=>apply(opt.checked));
 for(const a of document.querySelectorAll('[data-cookie-settings]'))a.addEventListener('click',e=>{e.preventDefault();open(true)});
 if(savedChoice()===null&&!privateSignals())open();
}
controls();void install();
// Never activate on hash changes, SPA navigation or pages with sensitive URLs.
})();
