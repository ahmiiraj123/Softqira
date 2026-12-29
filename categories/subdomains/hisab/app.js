'use strict';
// App/PWA helpers. Subscription consent is bound to the authenticated session.
let deferredInstall=null, pwaWorker=null, pwaSubBusy=false, pwaRemindTimer=0,pwaLastChecked='',pwaLocalEnabled=false;
const inApp=()=>window.matchMedia('(display-mode: standalone)').matches||window.matchMedia('(display-mode: fullscreen)').matches||navigator.standalone===true;
const isIOS=()=>/iP(ad|hone|od)/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
const canPush=()=>isSecureContext&&'serviceWorker'in navigator&&'PushManager'in window&&'Notification'in window&&(!isIOS()||inApp());
const perm=()=>('Notification'in window?Notification.permission:'unsupported');
const installIcon='<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12m-5-5 5 5 5-5M5 16v4h14v-4"/></svg>';
function installButton(extra=''){return inApp()?'':'<button class="button outline install-button '+extra+'" type="button" data-install-guide>'+installIcon+'<span>Install app</span></button>'}
// Optional foreground-only notification tone. Browser/device settings still control OS push audio.
let soundContext=null;
const soundSupported=()=>typeof (window.AudioContext||window.webkitAudioContext)==='function';
function soundKey(){const account=data?.me?.accountId||data?.me?.id;return account?'hisab.notification.sound.'+account:null}
function soundEnabled(){try{const key=soundKey();return !!key&&localStorage.getItem(key)==='on'}catch{return false}}
async function unlockSound(){
 if(!soundSupported())return false;
 try{if(!soundContext||soundContext.state==='closed')soundContext=new (window.AudioContext||window.webkitAudioContext)();
 if(soundContext.state!=='running')await soundContext.resume();
 return soundContext.state==='running'}catch{return false}
}
function playHisabChime(){
 if(soundContext?.state!=='running')return false;
 try{const t=soundContext.currentTime;
 for(const [freq,offset,duration] of [[740,0,.12],[990,.13,.19]]){
 const oscillator=soundContext.createOscillator(),gain=soundContext.createGain(),start=t+offset;
 oscillator.type='sine';oscillator.frequency.value=freq;
 gain.gain.setValueAtTime(.001,start);gain.gain.exponentialRampToValueAtTime(.10,start+.022);
 gain.gain.exponentialRampToValueAtTime(.001,start+duration);
 oscillator.connect(gain);gain.connect(soundContext.destination);oscillator.onended=()=>{oscillator.disconnect();gain.disconnect()};
 oscillator.start(start);oscillator.stop(start+duration+.015);
 }return true}catch{return false}
}
async function enableSound(){
 const key=soundKey(),own=session;if(!key||!own)return;
 if(!await unlockSound()||own!==session||key!==soundKey()){notify('Sound could not start. Tap Enable & preview again.');return}
 try{localStorage.setItem(key,'on')}catch{notify('Sound preference could not be saved on this device.');return}
 playHisabChime();updatePwaCard();notify('In-app notification sound enabled on this device.');
}
function disableSound(){const key=soundKey();if(key)try{localStorage.removeItem(key)}catch{notify('Sound preference could not be changed.');return}updatePwaCard();notify('In-app notification sound disabled.')}
function soundControls(){
 if(!soundSupported())return '';
 const enabled=soundEnabled();
 return '<div class="push-sound"><div><h3>In-app notification sound</h3><p class="small muted">Optional Hisab chime while the app is open and active. Closed or locked-screen alerts use your device’s notification sound. Tap once inside Hisab after reopening to allow audio.</p></div><div class="push-card-actions"><button class="button outline" data-sound-enable>'+ico('bell')+' '+(enabled?'Play preview':'Enable &amp; preview')+'</button>'+(enabled?'<button class="button outline" data-sound-disable>Disable sound</button>':'')+'</div></div>';
}
function unlockPreferredSound(){if(session&&soundEnabled()&&soundContext?.state!=='running')void unlockSound()}
function handleForegroundPush(event){
 if(event.data?.type!=='HISAB_FOREGROUND_PUSH'||!session||document.hidden)return;
 if(data?.preferences?.pushEnabled===false)return;
 if(event.source?.scriptURL&&event.source.scriptURL!==new URL('./sw.js',location.href).href)return;
 if(data?.push?.enabled&&pwaLocalEnabled&&perm()==='granted'&&soundEnabled())playHisabChime();
 void syncPoll();
}
function notificationCard(){
 const w=data.preferences?.whatsapp||{},allowed=data?.preferences?.pushEnabled!==false,local=!!(data?.push?.enabled&&pwaLocalEnabled&&perm()==='granted');
 const row=(id,title,desc,checked,disabled=false)=>'<label class="pref-row"><span><strong>'+title+'</strong><span class="small muted">'+desc+'</span></span><input class="pref-switch" type="checkbox" id="'+id+'" '+(checked?'checked ':'')+(disabled?'disabled':'')+'></label>';
 const button=allowed&&!local?(isIOS()&&!inApp()?'<button class="button outline compact" data-install-guide>Install app</button>':data.push?.configured&&canPush()?'<button class="button outline compact" data-push-enable>Enable on this device</button>':''):'';
 return '<section class="card notification-prefs" id="push-card"><h2>Notification preferences</h2>'+row('notification-toggle','Email',data.email?.verified?'Payment details and approvals':'Add your email to receive alerts',data.email?.notifications!==false)+row('whatsapp-toggle','WhatsApp',w.verified?'Payment details and notes':'Verify your phone number first',w.enabled===true,!w.verified)+row('push-preference-toggle','Push notifications',local?'Enabled on this device':'Private alerts on your devices',allowed)+button+'</section>';
}
function updatePwaCard(){const el=document.querySelector('#push-card');if(el)el.outerHTML=notificationCard()}
function guideDialog(){
 const ios=isIOS(),mac=/Macintosh|MacIntel/.test(navigator.userAgent+' '+navigator.platform)&&!ios;
 const steps=ios?'<ol class="install-steps"><li>Open this page in Safari and tap <strong>Share</strong>.</li><li>Choose <strong>Add to Home Screen</strong> (or More, then Add to Home Screen).</li><li>Keep <strong>Open as Web App</strong> on, then tap Add.</li><li>Open Hisab from the new icon, sign in if asked and enable notifications.</li></ol>':mac?'<ol class="install-steps"><li>For Safari on Mac, use <strong>File → Add to Dock</strong> if available.</li><li>On Chrome or Edge, use the browser’s install option or the button below.</li><li>Open the installed app and enable notifications.</li></ol>':'<ol class="install-steps"><li>In Chrome or Edge, look for <strong>Install app</strong> in the browser menu or address bar.</li><li>On Android, choose <strong>Add to Home screen</strong> or Install app.</li><li>Open the new Hisab icon and enable notifications.</li></ol>';
 const native=deferredInstall?'<button class="button primary wide" data-native-install>'+installIcon+' Install now</button>':'';
 showModal('Install Hisab','<div class="install-guide-layout"><figure class="install-guide-media"><img src="./safari-smooth-guide.gif" alt="Safari guide showing how to add Hisab to the Home Screen" width="420" height="912"><figcaption>Safari Home Screen installation guide</figcaption></figure><div class="install-guide-text"><p class="muted">Use Hisab like an app and get updates on supported devices.</p>'+steps+native+'<button class="button outline wide" data-close>Done</button></div></div>');
}
function rememberPrompt(days=1){
 if(!(data?.me?.accountId||data?.me?.id))return;try{localStorage.setItem('hisab.push.reminder.'+(data.me.accountId||data.me.id),String(Date.now()+days*86400000))}catch{}
}
function promptDue(){try{return Number(localStorage.getItem('hisab.push.reminder.'+(data?.me?.accountId||data?.me?.id))||0)<=Date.now()}catch{return pwaLastChecked!==(data?.me?.accountId||data?.me?.id)}}
function permissionDialog(automatic=false){
 if(!session||!data)return;
 if(automatic)rememberPrompt();
 const enabled=data.push?.enabled&&pwaLocalEnabled&&perm()==='granted';if(enabled||data?.preferences?.pushEnabled===false)return;
 const ios=isIOS()&&!inApp(),blocked=perm()==='denied',supported=canPush();
 const message=ios?'Install Hisab first, then enable notifications from your Home Screen app.':blocked?'Notifications are blocked. Open this site’s notification permissions or your device’s Settings, choose Allow, then reopen Hisab.':!supported?'This browser does not support Web Push. Install Hisab or open it on a compatible device.':'Allow notifications to know when a family member records a payment, requests approval, confirms, rejects or cancels a payment, or joins your circle.';
 const main=ios||!supported?'<button class="button primary wide" data-install-guide>'+installIcon+' Install app</button>':blocked?'<button class="button primary wide" data-close>OK, I’ll check settings</button>':'<button class="button primary wide" data-push-enable>'+ico('bell')+' Allow notifications</button>';
 showModal('Stay up to date','<div class="permission-content"><div class="permission-icon">'+ico('bell')+'</div><p>'+message+'</p><p class="small muted">No transaction amounts, names or notes are shown on your lock screen.</p>'+main+'<button class="button outline wide" data-push-later>Not now</button></div>');
}
function readyWorker(){if(pwaWorker?.active)return Promise.resolve(pwaWorker);return Promise.race([navigator.serviceWorker.ready,new Promise((_,reject)=>setTimeout(()=>reject(Error('Notification service is loading. Please try again.')),7000))]).then(r=>(pwaWorker=r,r))}
function decodePublicKey(s){const v=atob(s.replace(/-/g,'+').replace(/_/g,'/')+'='.repeat((4-s.length%4)%4));return Uint8Array.from(v,c=>c.charCodeAt(0))}
async function enablePush(button){
 if(pwaSubBusy||!session)return;
 if(data?.preferences?.pushEnabled===false){notify('Enable push alerts in notification preferences first.');return}
 if(isIOS()&&!inApp()){guideDialog();return}
 if(!canPush()){permissionDialog();return}
 if(perm()==='denied'){permissionDialog();return}
 if(!data?.push?.configured||!data.push.publicKey){notify('Push service is not ready. Please refresh and try again.');return}
 pwaSubBusy=true;const current=session;if(button)button.disabled=true;
 try{
  // Called directly by a user gesture, before awaiting network or service worker registration.
  const permission=perm()==='granted'?'granted':await Notification.requestPermission();
  if(permission!=='granted'){rememberPrompt();notify(permission==='denied'?'Notifications blocked. You can allow them in settings.':'Notifications not enabled.');if(modal.open)modal.close();updatePwaCard();return}
  const reg=await readyWorker();if(current!==session)throw Error('Your login changed. Sign in again.');
  let sub=await reg.pushManager.getSubscription();
  const publicKey=decodePublicKey(data.push.publicKey);
  if(sub?.options?.applicationServerKey){const old=new Uint8Array(sub.options.applicationServerKey);if(old.length!==publicKey.length||old.some((v,i)=>v!==publicKey[i])){await sub.unsubscribe();sub=null}}
  if(!sub)sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:publicKey});
  if(current!==session){await sub.unsubscribe().catch(()=>{});return}
  await api('push_subscribe',{subscription:sub.toJSON()});pwaLocalEnabled=true;
  data.push.enabled=true;rememberPrompt(1);if(modal.open)modal.close();updatePwaCard();notify('Push notifications are enabled on this device.');
 }catch(e){notify(errorText(e));updatePwaCard()}
 finally{if(button)button.disabled=false;pwaSubBusy=false}
}
async function disablePush(button){
 if(pwaSubBusy||!session)return;pwaSubBusy=true;if(button)button.disabled=true;try{await api('push_unsubscribe');await clearLocalPush();if(data?.push)data.push.enabled=false;rememberPrompt(7);updatePwaCard();notify('Notifications disabled on this device.')}catch(e){notify(errorText(e))}finally{pwaSubBusy=false;if(button)button.disabled=false}
}
async function clearLocalPush(){
 pwaLocalEnabled=false;try{if('serviceWorker'in navigator){const reg=await navigator.serviceWorker.getRegistration('./');if(reg){const sub=await reg.pushManager?.getSubscription();if(sub)await sub.unsubscribe();for(const n of await reg.getNotifications?.()||[])n.close()}}}catch{}
}
async function testPush(button){
 if(pwaSubBusy||!session)return;pwaSubBusy=true;button.disabled=true;try{const r=await api('push_test');if(r.accepted)notify('Test notification accepted by the push service. Check your device.');else{if(r.expired){data.push.enabled=false;pwaLocalEnabled=false;updatePwaCard()}notify('Test notification was not accepted. Enable again or try later.')}}catch(e){notify(errorText(e))}finally{pwaSubBusy=false;button.disabled=false}
}
function afterRenderPwa(){
 if(!session||!data?.me)return;clearTimeout(pwaRemindTimer);const own=session,id=data.me.accountId||data.me.id;
 pwaRemindTimer=setTimeout(async()=>{
  if(own!==session||id!==(data?.me?.accountId||data?.me?.id)||!data.push?.configured)return;
  if(pwaSubBusy)return;
  pwaLocalEnabled=false;
  if(canPush()&&perm()==='granted'){try{const reg=await readyWorker();pwaLocalEnabled=!!await reg.pushManager.getSubscription()}catch{}}
  if(own!==session||id!==(data?.me?.accountId||data?.me?.id))return;
  // An OS/browser revocation also deactivates the backend's device registration.
  if(data.push.enabled&&(!canPush()||perm()!=='granted'||!pwaLocalEnabled)){
    if(perm()==='denied'){try{await api('push_unsubscribe');data.push.enabled=false}catch{}}
  }
  updatePwaCard();
  if(data.preferences?.pushEnabled!==false&&!(data.push.enabled&&pwaLocalEnabled&&perm()==='granted')&&promptDue()&&pwaLastChecked!==id&&view!=='profile'&&!modal.open&&!busy&&!document.hidden){pwaLastChecked=id;permissionDialog(true)}
 },650)
}
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();deferredInstall=e;if(modal.open&&content.querySelector('.install-guide-layout'))guideDialog()});
window.addEventListener('appinstalled',()=>{deferredInstall=null;if(modal.open&&content.querySelector('.install-guide-layout'))modal.close();notify('Hisab installed. Open the app to enable notifications.');document.querySelectorAll('[data-install-guide].install-button').forEach(b=>b.hidden=true)});
window.matchMedia('(display-mode: standalone)').addEventListener?.('change',()=>{if(data)render();else authScreen()});
async function pwaClick(b){
 if(b.hasAttribute('data-install-guide')){guideDialog();return true}
 if(b.hasAttribute('data-native-install')){if(!deferredInstall){guideDialog();return true}const prompt=deferredInstall;deferredInstall=null;try{await prompt.prompt();const choice=await prompt.userChoice;if(choice.outcome==='accepted')notify('Hisab installed. Open it to enable notifications.');else notify('Installation not completed. You can try again later.')}catch{notify('Use your browser’s Install or Add to Home Screen option.')}if(modal.open&&content.querySelector('.install-guide-layout'))guideDialog();return true}
 if(b.hasAttribute('data-push-enable')){await enablePush(b);return true}
 if(b.hasAttribute('data-push-disable')){await disablePush(b);return true}
 if(b.hasAttribute('data-sound-enable')){await enableSound();return true}
 if(b.hasAttribute('data-sound-disable')){disableSound();return true}
 if(b.hasAttribute('data-push-test')){await testPush(b);return true}
 if(b.hasAttribute('data-push-later')){rememberPrompt();modal.close();return true}
 return false
}

const API='https://br-round-glitter-bg50tjd5-hisab.compute.c-9.eu-central-1.aws.neon.tech/';
const KEY='hisab.family.session.v1',app=document.querySelector('#app'),modal=document.querySelector('#modal'),content=document.querySelector('#modal-content'),toast=document.querySelector('#toast');
let hisabCentral=false;let session='';try{session=localStorage.getItem(KEY)||''}catch{}
const launchParams=new URLSearchParams(location.search),launchView=launchParams.get('open');
const initialView=()=>HisabRoutes.initial(location,document.body.dataset.page);
const rememberedCurrency=()=>{try{const value=sessionStorage.getItem('hisab.currency');return ['GBP','PKR'].includes(value)?value:'GBP'}catch{return 'GBP'}};
function saveCurrency(){try{sessionStorage.setItem('hisab.currency',currency)}catch{}}
function syncPageRoute(next,push=false){const path=HisabRoutes.target(location,next);if(!path||location.pathname===path)return;if(push){history.replaceState({hisabView:HisabRoutes.pathView(location)||initialView()},'',location.href);history.pushState({hisabView:next},'',path)}else history.replaceState({hisabView:next},'',path+location.search+location.hash);}
function restoreSsoPage(){const v=HisabRoutes.safeView(sessionStorage.getItem('hisab_sso_return_view'));sessionStorage.removeItem('hisab_sso_return_view');if(v){view=v;syncPageRoute(v)}else view=initialView();}
const ACTIVE_CIRCLE_KEY='hisab.active.circle.v8',circleIdPattern=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
let launchCircle=circleIdPattern.test(launchParams.get('circle')||'')?launchParams.get('circle'):null,invitePrompted=false,refreshTask=null,switching=false;
function savedCircle(){try{return localStorage.getItem(ACTIVE_CIRCLE_KEY)||null}catch{return null}}
function rememberCircle(id){try{if(id)localStorage.setItem(ACTIVE_CIRCLE_KEY,id);else localStorage.removeItem(ACTIVE_CIRCLE_KEY)}catch{}}
let adminData=null,syncChecking=false,lastFullSync=0,lastAdminSync=0,settingsDirty=false;
const syncChannel=typeof BroadcastChannel==='function'?new BroadcastChannel('hisab-sync-v11'):null;
let data=null,view=initialView(),currency=rememberedCurrency(),filter='all',authMode='login',pendingInvite='',syncError='',busy=false,refreshing=false,toastTimer;
const INVITE_KEY='hisab.pending.invite.v2', params=new URLSearchParams(location.hash.slice(1)), verifyCode=params.get('verify');
try{pendingInvite=sessionStorage.getItem(INVITE_KEY)||''}catch{}
if(params.has('invite')){const code=params.get('invite');if(/^[a-f0-9]{48,64}$/.test(code)){pendingInvite=code;try{sessionStorage.setItem(INVITE_KEY,code)}catch{}}authMode='signup'}
if(params.has('setup')||location.hash==='#signup')authMode='signup';
if(params.has('setup')||params.has('invite')||params.has('verify')||location.hash==='#signup')history.replaceState(null,'',location.pathname+location.search);
function clearInvite(){pendingInvite='';invitePrompted=false;try{sessionStorage.removeItem(INVITE_KEY)}catch{}}
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ico=(name,cls='icon')=>{const paths={home:'<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/>',history:'<path d="M5 3h14v18H5zM8 8h8M8 12h8M8 16h5"/>',family:'<circle cx="9" cy="8" r="3"/><path d="M3 20v-3a6 6 0 0 1 12 0v3M16 5a3 3 0 0 1 0 6M17 14a5 5 0 0 1 4 5v1"/>',plus:'<path d="M12 5v14M5 12h14"/>',arrow:'<path d="M4 12h16m-6-6 6 6-6 6"/>',bell:'<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/>',refresh:'<path d="M20 7v5h-5M4 17v-5h5M5 8a8 8 0 0 1 14-2l1 2M19 16a8 8 0 0 1-14 2l-1-2"/>',out:'<path d="M7 17 17 7M7 7h10v10"/>',in:'<path d="M17 7 7 17M7 7v10h10"/>',check:'<path d="m5 12 4 4L19 6"/>',chevron:'<path d="m9 18 6-6-6-6"/>',shield:'<path d="M12 3 3 7v5c0 5 4 8 9 10 5-2 9-5 9-10V7zM8 12l3 3 5-6"/>'};return '<svg class="'+cls+'" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+(paths[name]||'')+'</svg>'};
const fmt=(n,cur=currency)=>new Intl.NumberFormat('en-GB',{style:'currency',currency:cur,minimumFractionDigits:2}).format(Math.abs(n)/100);
const signed=n=>(n>0?'+':n<0?'−':'')+fmt(n);
const who=id=>data?.members.find(m=>m.id===id)?.name||'Member';
const initials=n=>String(n||'H').trim().split(/\s+/).slice(0,2).map(s=>s[0]).join('').toUpperCase();
const day=v=>new Date(v.length===10?v+'T12:00:00':v).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'});
const nowDate=()=>{let d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const types={loan:'Money lent',repayment:'Repayment',settlement:'Group settlement'};
const logo='<a class="brand public-home-brand" href="https://hisab.softqira.com/?public=1" aria-label="Website home"><span class="logo" aria-hidden="true">H</span><span>Hisaab<small>Website home</small></span></a>';
function notify(t){toast.textContent=t;toast.classList.add('visible');clearTimeout(toastTimer);toastTimer=setTimeout(()=>toast.classList.remove('visible'),4200)}
function saveSession(t){session=t;try{localStorage.setItem(KEY,t)}catch{notify('This browser cannot save your login.')} }
function clearSession(){window.SoftqiraSession?.invalidate();hisabCentral=false;session='';data=null;adminData=null;view='home';try{localStorage.removeItem(KEY)}catch{}}
async function adoptSharedHisaab(old=session){const bridge=window.SoftqiraSession;if(!bridge)return !!session;const grant=await bridge.grant();if(old&&!hisabCentral&&/^[a-f0-9]{64}$/.test(old)){if(grant){const r=await fetch(bridge.gateway+'/__central/retire',{method:'POST',headers:{Authorization:'Bearer '+grant,'Content-Type':'application/json'},body:JSON.stringify({legacyToken:old}),signal:AbortSignal.timeout(12000)});if(!r.ok)throw Error('Could not close previous Hisaab session. Retry.')}else{const r=await fetch(API,{method:'POST',headers:{Authorization:'Bearer '+old,'Content-Type':'application/json'},body:JSON.stringify({action:'logout'}),signal:AbortSignal.timeout(12000)});if(!r.ok&&r.status!==401)throw Error('Could not close previous Hisaab session. Retry.')}}try{localStorage.removeItem(KEY)}catch{}session=grant||'';hisabCentral=!!grant;if(grant)sessionStorage.removeItem('hisab_sso_signedout');return hisabCentral}
async function api(action,payload={},token=session){
 let endpoint=API,credential=token;if(token&&hisabCentral&&window.SoftqiraSession){credential=await window.SoftqiraSession.grant();if(!credential)throw Object.assign(Error('Your Softqira session ended. Sign in again.'),{status:401});endpoint=window.SoftqiraSession.gateway+'/'}const r=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json',...(credential?{Authorization:'Bearer '+credential}:{})},body:JSON.stringify({action,...(credential&&data?.family?.id?{circle:data.family.id}:{}),...payload}),cache:'no-store',signal:AbortSignal.timeout(35000)});
 let result;try{result=await r.json()}catch{throw Error('Server unavailable. Please retry.')}
 if(!r.ok)throw Object.assign(Error(result.error||'Unable to complete request.'),{status:r.status});if(['add','decision','join_circle','create_circle','save_profile','rename','create_recurring','recurring_decision','notification_preferences','whatsapp_verify','whatsapp_preference','email_notifications','admin_gateway_save'].includes(action))syncChannel?.postMessage('changed');return result;
}
function errorText(e){return e.name==='TimeoutError'||e.name==='AbortError'?'Connection timed out. Please retry.':e.message||'Unable to connect.'}

const HISAB_SSO_ORIGIN='https://ahmiiraj123.github.io',HISAB_SSO_PATH='/Softqira/hisab/',HISAB_SSO_ISSUER='https://ep-spring-star-bhp21vck.neonauth.c-10.eu-central-1.aws.neon.tech';
const canSso=()=>((location.origin===HISAB_SSO_ORIGIN&&(location.pathname===HISAB_SSO_PATH||location.pathname===HISAB_SSO_PATH+'index.html'))||(location.origin==='https://hisab.softqira.com'&&(location.pathname==='/'||location.pathname==='/index.html'||!!HisabRoutes.pathView(location))));
async function startCentral(button=null,silent=false){
 if(!canSso()||busy||session)return;busy=true;if(button)button.disabled=true;
 try{const binding=Array.from(crypto.getRandomValues(new Uint8Array(32)),n=>n.toString(16).padStart(2,'0')).join('');sessionStorage.setItem('hisab_sso_binding',binding);sessionStorage.setItem('hisab_sso_return_view',HisabRoutes.pathView(location)||initialView());if(silent)sessionStorage.setItem('hisab_sso_silent','1');else{sessionStorage.removeItem('hisab_sso_silent');sessionStorage.removeItem('hisab_sso_signedout')} 
 const result=await api('sso_start',{binding},'');const u=new URL(result.url);if(u.origin!==HISAB_SSO_ISSUER||u.pathname!=='/neondb/auth/oauth2/authorize')throw Error('Invalid sign-in destination.');if(silent)u.searchParams.set('prompt','none');location.assign(u.href)}
 catch(e){sessionStorage.removeItem('hisab_sso_binding');busy=false;authScreen(silent?'':errorText(e))}
}
async function acceptCentral(r){if(!r.token)throw Error('Unable to open this account.');if(window.SoftqiraSession){hisabCentral=false;await adoptSharedHisaab(r.token);if(!session)throw Error('Your central session expired. Please sign in again.')}else saveSession(r.token);sessionStorage.removeItem('hisab_sso_binding');restoreSsoPage();if(await refresh(true))notify('Signed in with Softqira.')}
function centralLink(grant,binding,create=false,error=''){
 let fields=create?'<label class="field">Your name<input name="name" autocomplete="name" maxlength="50" required></label><label class="field">Choose username<input name="username" autocomplete="username" minlength="3" maxlength="40" required></label>':'<label class="field">Existing Hisaab username or verified email<input name="username" autocomplete="username" maxlength="254" required></label><label class="field">Existing Hisaab password<input name="password" type="password" autocomplete="current-password" maxlength="128" required></label>';
 app.innerHTML='<main class="auth"><div class="auth-wrap"><div class="auth-hero">'+logo+'<h1>'+(create?'Create Hisaab profile':'Link existing Hisaab account')+'</h1><p>Your existing family circles, balances and access will stay unchanged.</p></div><div class="card auth-card"><form id="central-link-form" class="form">'+fields+'<div class="message error" role="alert" '+(error?'':'hidden')+'>'+esc(error)+'</div><button type="submit" class="button primary wide">'+(create?'Create profile':'Verify and link')+'</button></form><button type="button" class="button wide" id="central-switch">'+(create?'I have a Hisaab account':'I am new to Hisaab')+'</button><button type="button" class="button wide" id="central-cancel">Cancel</button></div></div></main>';
 document.getElementById('central-switch').onclick=()=>centralLink(grant,binding,!create);
 document.getElementById('central-cancel').onclick=()=>{sessionStorage.removeItem('hisab_sso_binding');authScreen()};
 document.getElementById('central-link-form').onsubmit=async e=>{e.preventDefault();if(busy)return;busy=true;for(const b of app.querySelectorAll('button'))b.disabled=true;try{const result=await api(create?'sso_create':'sso_link',{...Object.fromEntries(new FormData(e.currentTarget)),grant,binding},'');await acceptCentral(result)}catch(e){centralLink(grant,binding,create,errorText(e))}finally{busy=false}};
}
async function finishCentral(){
 const p=new URLSearchParams(location.search),binding=sessionStorage.getItem('hisab_sso_binding');if(!canSso()||!binding||(!p.has('code')&&!p.has('error'))){if(window.SoftqiraSession){try{await adoptSharedHisaab()}catch(e){authScreen(errorText(e));return}}if(session)refresh(true);else{authScreen();if(canSso()&&!window.SoftqiraSession&&sessionStorage.getItem('hisab_sso_signedout')!=='1'&&Date.now()-Number(sessionStorage.getItem('hisab_sso_probe')||0)>900000){sessionStorage.setItem('hisab_sso_probe',String(Date.now()));void startCentral(null,true)}}return}
 const silent=sessionStorage.getItem('hisab_sso_silent')==='1';sessionStorage.removeItem('hisab_sso_silent');history.replaceState(null,'',location.pathname+location.hash);
 if(session&&!window.SoftqiraSession){sessionStorage.removeItem('hisab_sso_binding');refresh(true);return}
 busy=true;try{if(!p.get('code')||!p.get('state')||p.has('error'))throw Error('Central sign-in was cancelled.');const result=await api('sso_finish',{binding,code:p.get('code'),state:p.get('state')},'');if(result.linkRequired&&result.grant)centralLink(result.grant,binding);else await acceptCentral(result);}
 catch(e){sessionStorage.removeItem('hisab_sso_binding');restoreSsoPage();authScreen(silent?'':errorText(e))}finally{busy=false}
}

function authScreen(error=''){
 lastGlassView='';
 if(canSso()){app.innerHTML='<main class="auth"><div class="auth-wrap"><div class="auth-hero">'+logo+'<h1>Welcome to Hisaab.</h1><p>Your private family ledger, with one Softqira account.</p></div><div class="card auth-card">'+(error?'<p class="message error" role="alert">'+esc(error)+'</p>':'')+'<button class="button primary wide" id="central-signin">Sign in</button><p class="small muted">Use your common account to sign in or create a new account.</p></div><div class="auth-install">'+installButton()+'</div></div></main>';document.getElementById('central-signin').onclick=e=>startCentral(e.currentTarget);return;}
 const login=authMode==='login';
 app.innerHTML='<main class="auth"><div class="auth-wrap"><div class="auth-hero">'+logo+'<h1>'+ (login?'Welcome back.':'Create your account.')+'</h1><p>See who owes what. Keep a private ledger for each of your family circles.</p></div><div class="card auth-card"><div class="tabs"><button data-auth="login" class="'+(login?'selected':'')+'">Sign in</button><button data-auth="signup" class="'+(!login?'selected':'')+'">Sign up</button></div><form class="form" id="auth-form">'+(!login?'<label class="field">Your name<input name="name" required maxlength="50" autocomplete="name" placeholder="e.g. Ahmar"></label><label class="field">Email (optional)<input name="email" type="email" maxlength="254" autocomplete="email" placeholder="you@example.com"></label>':'')+'<label class="field">'+(login?'Username or verified email':'Username')+'<input name="username" required minlength="3" maxlength="'+(login?'254':'40')+'" autocomplete="username" autocapitalize="none" spellcheck="false" placeholder="'+(login?'Username or email':'your.username')+'"></label><label class="field">Password<input type="password" name="password" required minlength="12" maxlength="128" autocomplete="'+(login?'current-password':'new-password')+'" placeholder="'+(login?'Your password':'At least 12 characters')+'"></label>'+(!login?'<p class="small muted">Choose a unique username and a strong password.</p>':'')+'<div id="auth-error" class="message error" '+(error?'':'hidden')+'>'+esc(error)+'</div><button class="button primary wide" type="submit">'+(login?'Sign in':'Create account')+'</button><p class="small muted">'+ico('shield')+' Stay signed in on this device until you sign out or leave it inactive for 90 days.</p></form></div><div class="auth-install">'+installButton()+'</div><p class="auth-foot">Your financial records are private to your family circle.</p></div></main>';
 document.querySelector('#auth-form').addEventListener('submit',async e=>{e.preventDefault();if(busy)return;busy=true;let form=e.currentTarget,button=form.querySelector('button[type=submit]'),errorBox=form.querySelector('#auth-error');button.disabled=true;button.textContent='Please wait…';errorBox.hidden=true;try{let payload=Object.fromEntries(new FormData(form));let result=await api(authMode,payload,'');saveSession(result.token);view=login?initialView():'profile';await refresh(true);notify(login?'Signed in successfully.':'Account created.')}catch(e){errorBox.hidden=false;errorBox.textContent=errorText(e);button.disabled=false;button.textContent=login?'Sign in':'Create account'}finally{busy=false}});
}
const HISAB_PUBLIC_URL='https://hisab.softqira.com/';
function canonicalInviteLink(code){if(!/^[a-f0-9]{48,64}$/.test(code||''))throw Error('Invalid invitation code.');return HISAB_PUBLIC_URL+'#invite='+code}
function inviteCode(value){value=String(value||'').trim();if(/^[a-f0-9]{48,64}$/.test(value))return value;try{const u=new URL(value),v=new URLSearchParams(u.hash.slice(1)).get('invite'),validPublic=u.origin===new URL(HISAB_PUBLIC_URL).origin&&/^\/(?:index\.html|(?:home|activity|family|recurring|profile|admin|notifications)(?:\.html)?)?\/?$/.test(u.pathname),validLegacy=u.origin==='https://ahmiiraj123.github.io'&&/^\/Softqira\/hisab(?:\/index\.html|\/)?$/.test(u.pathname);if(!u.username&&!u.password&&(validPublic||validLegacy)&&/^[a-f0-9]{48,64}$/.test(v||''))return v}catch{}throw Error('Enter a valid invitation link or code.')}
function emailCard(){
 const e=data?.email||{},address=e.pending||e.address||'';
 return '<section class="profile-contact"><div class="section-title"><h3>Email address</h3>'+(e.verified?'<span class="pill">Verified</span>':'')+'</div><form class="form" id="email-form"><label class="field"><input aria-label="Email address" name="email" type="email" maxlength="254" required autocomplete="email" value="'+esc(address)+'" placeholder="you@example.com"></label><button type="submit" class="button outline compact">'+(e.deliveryConfigured?(e.verified&&!e.pending?'Change email':'Save / verify email'):'Save email address')+'</button><div class="message error" hidden></div></form>'+(e.pending?'<p class="small muted">Awaiting verification</p>':'')+'</section>';
}
function wireEmail(){
 const f=document.querySelector('#email-form');if(f)f.addEventListener('submit',async ev=>{ev.preventDefault();if(busy)return;const btn=f.querySelector('button'),box=f.querySelector('.message'),label=btn.textContent;box.hidden=true;btn.disabled=true;busy=true;btn.textContent='Please wait…';try{const r=await api('request_email',{email:f.elements.email.value});await refresh(true);notify(r.verified?'Email already verified.':r.queued?'Verification email requested. Check your inbox.':'Email saved. Google mail delivery is not connected yet.')}catch(e){box.textContent=errorText(e);box.hidden=false;btn.disabled=false;btn.textContent=label}finally{busy=false}});

}
function whatsappCard(){
 const w=data.preferences?.whatsapp||{},ready=w.configured===true;
 return '<section class="profile-contact"><div class="section-title"><h3>Phone number</h3>'+(w.verified?'<span class="pill">Verified</span>':'')+'</div>'+(w.verified?'<p class="contact-number">'+esc(w.phone)+'</p>':'')+(ready?'<details '+(!w.verified||w.pendingPhone?'open':'')+'><summary class="small muted">'+(w.verified?'Change phone number':'Add WhatsApp number')+'</summary><form id="whatsapp-request-form" class="form"><label class="field"><input aria-label="WhatsApp phone number" name="phone" type="tel" autocomplete="tel" placeholder="+447700900123" required value="'+esc(w.pendingPhone||(!w.verified?w.phone:'')||'')+'"></label><label class="email-toggle"><input name="consent" type="checkbox" required> I own this number and agree to WhatsApp alerts.</label><button class="button outline compact" type="submit">Send verification code</button></form></details>':'<p class="small muted">WhatsApp service is unavailable.</p>')+(ready&&w.pendingPhone?'<form id="whatsapp-verify-form" class="form spaced"><label class="field">Code sent to '+esc(w.pendingPhone)+'<input name="otp" pattern="[0-9]{6}" maxlength="6" inputmode="numeric" autocomplete="one-time-code" required placeholder="123456"></label><button type="submit" class="button primary compact">Verify number</button></form>':'')+'</section>';
}
function wireWhatsApp(){

 for(const [id,action,msg] of [['whatsapp-request-form','whatsapp_request','Verification code requested. Check WhatsApp.'],['whatsapp-verify-form','whatsapp_verify','WhatsApp number verified. Alerts enabled.']]){
  const f=document.querySelector('#'+id);if(!f)continue;
  f.addEventListener('submit',async e=>{e.preventDefault();if(busy)return;const b=f.querySelector('button[type=submit]');b.disabled=true;const p=Object.fromEntries(new FormData(f));if(action==='whatsapp_request')p.consent=f.elements.consent.checked;const r=await mutate(action,p);if(r){settingsDirty=false;notify(msg)}else b.disabled=false});
 }
}
document.addEventListener('change',async e=>{const t=e.target, actions={'notification-toggle':['email_notifications','enabled','Email'],'whatsapp-toggle':['whatsapp_preference','enabled','WhatsApp'],'push-preference-toggle':['notification_preferences','pushEnabled','Push']},a=actions[t.id];if(!a)return;t.disabled=true;const r=await mutate(a[0],{[a[1]]:t.checked});if(!r){t.checked=!t.checked;t.disabled=false}else{settingsDirty=false;notify(a[2]+' preference saved.')}});
function adminPage(){
 if(!adminData)return '<div class="headline"><div><h1>Administration</h1><p>Hisaab platform</p></div><button class="button outline" data-view="profile">Back</button></div><section class="card empty"><p>Loading admin dashboard…</p><button class="button outline" data-admin-refresh>Retry</button></section>';
 const a=adminData,g=a.gateway||{},c=a.counts||{};
 return '<div class="headline"><div><h1>Administration</h1><p>Manage Hisaab and integrations</p></div><button class="button outline compact" data-view="profile">Back</button></div><div class="admin-stats">'+[['Accounts',c.accounts],['Circles',c.circles],['Transactions',c.transactions],['WhatsApp opt-ins',c.whatsapp]].map(([l,n])=>'<div class="card"><p class="small muted">'+l+'</p><strong>'+Number(n||0)+'</strong></div>').join('')+'</div><div class="admin-grid"><section class="card"><div class="section-title"><h2>WhatsApp gateway</h2><span class="pill '+(g.enabled?'':'cancelled')+'">'+(g.enabled?'Enabled':g.configured?'Paused':'Not connected')+'</span></div><p class="small muted">Use the application key (sq_app_…) from your Softqira gateway workspace, not a workspace key. Only the device assigned to that application can send. The saved key is encrypted on the server.</p><form id="gateway-form" class="form"><label class="field">Messaging API key<input type="password" name="key" autocomplete="new-password" placeholder="'+(g.configured?'Saved — leave blank to keep':'sq_app_…')+'"></label><button type="button" class="button outline wide" data-gateway-devices>Check application &amp; device</button><p id="gateway-status" class="small muted" role="status">Check the device before saving.</p><label class="field">WhatsApp device<select name="deviceId" required><option value="">Load devices to select</option>'+(g.deviceId?'<option value="'+esc(g.deviceId)+'" selected>Saved device</option>':'')+'</select></label><label class="email-toggle"><input name="enabled" type="checkbox" '+(!g.configured||g.enabled?'checked':'')+'> Enable WhatsApp delivery</label><div class="message error" hidden></div><button class="button primary wide" type="submit">Save gateway settings</button></form><form id="gateway-test-form" class="form spaced"><h3>Test WhatsApp delivery</h3><p class="small muted">First verify your own number in Profile and enable WhatsApp notifications. A test contains no ledger information.</p><label class="email-toggle"><input name="consent" type="checkbox" required> Send a test to my verified number</label><p class="small" role="status" id="gateway-test-result"></p><button type="submit" class="button outline wide" '+(!g.enabled?'disabled':'')+'>Send test message</button></form><p class="small muted spaced">Gateway submissions: '+esc((a.delivery||[]).map(x=>x.state+': '+x.count).join(' · ')||'No messages yet')+'</p></section><section class="card"><div class="section-title"><h2>Accounts</h2><button class="button outline compact" data-admin-refresh>Refresh</button></div><label class="field">Find account<input id="admin-account-search" placeholder="Name or username"></label><div id="admin-accounts">'+adminAccounts('')+'</div><p class="small muted spaced">Showing up to 100 recent accounts. Private ledger contents are not exposed here.</p></section></div>';
}
function adminAccounts(q){q=q.trim().toLowerCase();return (adminData?.accounts||[]).filter(a=>(a.name+' '+a.username).toLowerCase().includes(q)).map(a=>'<div class="member-row"><div class="avatar">'+avatarInner(a)+'</div><div class="grow"><strong>'+esc(a.name)+'</strong><p>@'+esc(a.username)+'</p></div>'+(a.admin?'<span class="pill">Admin</span>':'')+'</div>').join('')||'<p class="empty">No accounts match.</p>'}
async function loadAdmin(){
 if(!session||!data?.admin)return;const own=session;
 try{const result=await api('admin_overview');if(session!==own||view!=='admin')return;adminData=result;lastAdminSync=Date.now();render()}catch(e){notify(errorText(e))}
}
function wireAdmin(){
 const f=document.querySelector('#gateway-form');if(!f)return;
 const search=document.querySelector('#admin-account-search');search.addEventListener('input',()=>{document.querySelector('#admin-accounts').innerHTML=adminAccounts(search.value)});
 const box=f.querySelector('.message'),button=f.querySelector('[data-gateway-devices]');
 button.addEventListener('click',async()=>{if(busy)return;busy=true;button.disabled=true;box.hidden=true;document.querySelector('#gateway-status').textContent='Checking application and device…';try{const r=await api('admin_gateway_devices',{key:f.elements.key.value.trim()});const selected=f.elements.deviceId.value;f.elements.deviceId.innerHTML='<option value="">Select a device</option>'+r.devices.map(d=>'<option value="'+esc(d.id)+'">'+esc(d.label+' · '+d.status)+'</option>').join('');if(r.devices.some(d=>d.id===selected))f.elements.deviceId.value=selected;else if(r.devices.length===1)f.elements.deviceId.value=r.devices[0].id;const d=r.devices[0];document.querySelector('#gateway-status').textContent=d?('Assigned device: '+d.label+' — '+d.status+(d.status==='connected'?' (ready)':' (connect it in your gateway before enabling)')):'No assigned device found.';settingsDirty=true}catch(e){box.textContent=errorText(e);box.hidden=false;document.querySelector('#gateway-status').textContent='Application check failed.'}finally{busy=false;button.disabled=false}});
 f.addEventListener('submit',async e=>{e.preventDefault();if(busy)return;busy=true;box.hidden=true;const submit=f.querySelector('[type=submit]');submit.disabled=true;
 try{await api('admin_gateway_save',{key:f.elements.key.value.trim(),deviceId:f.elements.deviceId.value,enabled:f.elements.enabled.checked});f.elements.key.value='';settingsDirty=false;await refresh(true);await loadAdmin();notify('Gateway settings saved.')}catch(e){box.textContent=errorText(e);box.hidden=false;submit.disabled=false}finally{busy=false}
 });
 const test=document.querySelector('#gateway-test-form');test?.addEventListener('submit',async e=>{e.preventDefault();if(busy)return;const btn=test.querySelector('button'),result=document.querySelector('#gateway-test-result');busy=true;btn.disabled=true;result.textContent='Submitting test…';try{await api('admin_gateway_test',{consent:test.elements.consent.checked});result.textContent='Submitted to WhatsApp. Check your phone to confirm receipt.';test.elements.consent.checked=false}catch(e){result.textContent=errorText(e)}finally{busy=false;btn.disabled=false}});
}
document.addEventListener('click',e=>{if(e.target.closest('[data-admin-refresh]'))void loadAdmin()});
function circleForm(which){
 if(which==='create')return '<section class="card circle-card"><div class="circle-icon">'+ico('family')+'</div><h2>Create a circle</h2><p class="muted small">Start a private ledger and invite your family or friends.</p><form id="create-circle-form" class="form"><label class="field">Circle name<input name="name" required maxlength="60" placeholder="e.g. Our family"></label><div class="message error" hidden></div><button type="submit" class="button primary wide">Create circle</button></form></section>';
 return '<section class="card circle-card"><div class="circle-icon">'+ico('arrow')+'</div><h2>Join a circle</h2><p class="muted small">Use a private invitation from an existing circle.</p><form id="join-circle-form" class="form"><label class="field">Invitation link or code<input name="code" required autocomplete="off" placeholder="Paste invitation link" value="'+esc(pendingInvite)+'"></label><div class="message error" hidden></div><button type="submit" class="button primary wide">Join circle</button></form></section>';
}
function wireCircleForms(){
 for(const [id,action] of [['create-circle-form','create_circle'],['join-circle-form','join_circle']]){
  const f=document.querySelector('#'+id);if(!f)continue;
  f.addEventListener('submit',async e=>{e.preventDefault();if(busy||switching)return;const button=f.querySelector('button[type=submit]'),box=f.querySelector('.message'),label=button.textContent;box.hidden=true;button.disabled=true;button.textContent='Please wait…';busy=true;
   try{const payload=Object.fromEntries(new FormData(f));if(action==='join_circle')payload.code=inviteCode(payload.code);const result=await api(action,{...payload,multi:true});if(action==='join_circle')clearInvite();if(modal.open)modal.close();view=action==='create_circle'?'family':'home';filter='all';rememberCircle(result.id);const loaded=await refresh(true,result.id);notify(loaded?(action==='create_circle'?'Circle created. Invite your members!':'You joined the circle.'):'Circle saved. Refresh to open it.')}
   catch(e){box.textContent=errorText(e);box.hidden=false;button.disabled=false;button.textContent=label}
   finally{busy=false}
  });
 }
}
function circleDialog(which){
 if(!data||busy||switching)return;
 if(which==='join'&&pendingInvite)invitePrompted=true;
 showModal(which==='create'?'Create another circle':'Join another circle','<div class="circle-modal">'+circleForm(which)+'</div>');
 wireCircleForms();
}
function onboarding(){
 app.innerHTML='<header class="topbar"><div class="bar-inner">'+logo+'<div class="row-between">'+installButton()+inboxBell()+'<button class="user-circle" data-view="profile" aria-label="Your profile">'+myAvatar()+'</button><button class="button outline" data-logout>Sign out</button></div></div></header><main class="circle-wrap glass-enter"><div class="headline"><div><h1>Welcome, '+esc(data.me.name.split(' ')[0])+'.</h1><p>Create or join a private circle to start tracking money together.</p></div></div><div class="circle-grid">'+circleForm('create')+circleForm('join')+'</div><p class="small muted">'+ico('shield')+' Only invited members can access each circle.</p>'+notificationCard()+emailCard()+'</main>';wirePageLinks();wireEmail();wireCircleForms();afterRenderPwa();
}
function circleSwitcher(){
 const circles=data.circles?.length?data.circles:[data.family];
 return '<div class="circle-switcher">'+ico('family')+'<select id="circle-switcher" aria-label="Switch family circle" '+(switching?'disabled':'')+'>'+circles.map(c=>'<option value="'+esc(c.id)+'" '+(c.id===data.family.id?'selected':'')+'>'+esc(c.name)+(c.pending?' · '+c.pending+' pending':'')+'</option>').join('')+'<optgroup label="Manage circles"><option value="_create">+ Create a circle</option><option value="_join">+ Join a circle</option></optgroup></select></div>';
}
async function switchCircle(id){
 if(busy||switching||!data?.family||id===data.family.id)return;
 if(id==='_create'||id==='_join'){circleDialog(id==='_create'?'create':'join');return}
 if(!data.circles?.some(c=>c.id===id))return;
 switching=true;const currentView=view;view='home';filter='all';const el=document.querySelector('#circle-switcher');if(el)el.disabled=true;
 try{const ok=await refresh(true,id);if(ok){window.scrollTo(0,0);notify('Switched to '+data.family.name+'.')}else{view=currentView;notify('Could not switch circles. Please try again.')}}finally{switching=false;render()}
}
function getBalances(cur=currency){let map=Object.fromEntries(data.members.map(m=>[m.id,0])),pairs={};for(let e of data.entries){if(e.currency!==cur||e.status!=='confirmed')continue;map[e.sender]+=e.amount;map[e.recipient]-=e.amount;let [a,b]=[e.sender,e.recipient].sort(),k=a+'|'+b;pairs[k]=(pairs[k]||0)+(e.sender===a?e.amount:-e.amount)}return {map,pairs}}
function getPayments(map){let debt=Object.entries(map).filter(([,v])=>v<0).map(([id,v])=>({id,v:-v})).sort((a,b)=>b.v-a.v),credit=Object.entries(map).filter(([,v])=>v>0).map(([id,v])=>({id,v})).sort((a,b)=>b.v-a.v),out=[];let di=0,ci=0;while(di<debt.length&&ci<credit.length){let d=debt[di],c=credit[ci],amt=Math.min(d.v,c.v);if(amt>0){out.push({sender:d.id,recipient:c.id,amount:amt});d.v-=amt;c.v-=amt}if(d.v===0)di++;if(c.v===0)ci++}return out}
function needs(e){return e.status==='pending'&&e.recipient===data.me.id}
function avatarInner(member,photo=member?.photo){
 const safe=typeof photo==='string'&&/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(photo)&&photo.length<=90000;
 return safe?'<span aria-hidden="true">'+esc(initials(member?.name))+'</span><img class="avatar-photo" alt="" src="'+esc(photo)+'">':esc(initials(member?.name));
}
const myAvatar=()=>avatarInner(data.me,data.profile?.photo);
function personChip(id,full=false){
 const m=data.members.find(x=>x.id===id)||{name:who(id)};
 return '<span class="person-chip"><span class="avatar mini-avatar">'+avatarInner(m)+'</span><span>'+esc(full?m.name:named(id))+'</span></span>';
}
function peoplePair(a,b,arrow='→'){return '<span class="people-pair">'+personChip(a)+'<span class="pair-arrow" aria-hidden="true">'+esc(arrow)+'</span>'+personChip(b)+'</span>'}
function memberPicker(others){
 return '<fieldset class="member-picker"><legend>With whom?</legend><div class="member-choices">'+others.map((m,i)=>'<label class="member-choice"><input type="radio" name="other" value="'+esc(m.id)+'" '+(i===0?'checked':'')+' required><span class="avatar">'+avatarInner(m)+'</span><span class="choice-name">'+esc(m.name)+'</span><span class="choice-check">'+ico('check')+'</span></label>').join('')+'</div></fieldset>';
}
document.addEventListener('error',e=>{if(e.target?.classList?.contains('avatar-photo'))e.target.remove()},true);

function profilePage(){
 const back=data.family?'family':'home';
 return '<div class="profile-layout"><div class="headline profile-head"><div><p class="eyebrow">ACCOUNT SETTINGS</p><h1>Your profile</h1><p>Manage your identity and notification preferences</p></div><button class="button outline compact" data-view="'+back+'">Back</button></div><section class="card profile-card"><form class="form" id="profile-form"><div class="profile-identity"><div class="profile-avatar" id="profile-preview">'+myAvatar()+'</div><div class="profile-identity-copy"><span class="profile-kicker">YOUR HISAAB ACCOUNT</span><h2>'+esc(data.me.name)+'</h2><p>@'+esc(data.me.username)+'</p><div class="profile-photo-actions"><label class="button outline compact photo-picker" tabindex="0" for="profile-photo">Change photo</label><button class="button outline compact" type="button" data-remove-photo>Remove</button></div><p class="small muted profile-photo-note">Visible to your joined circles and Hisaab administrators.</p></div></div><input class="visually-hidden" id="profile-photo" name="photo" type="file" accept="image/*"><div class="profile-details"><div class="profile-section-heading"><span class="profile-section-icon">'+ico('family')+'</span><div><h2>Personal details</h2><p class="small muted">Your name and account identifier</p></div></div><div class="profile-field-grid"><label class="field">Display name<input name="name" required maxlength="50" autocomplete="name" value="'+esc(data.me.name)+'"></label><label class="field">Username<input value="@'+esc(data.me.username)+'" readonly></label></div><div class="message error" hidden></div><button class="button primary wide" type="submit">Save profile</button></div></form></section><section class="card profile-contact-card"><div class="profile-section-heading"><span class="profile-section-icon">'+ico('shield')+'</span><div><h2>Contact details</h2><p class="small muted">Manage your email and verified phone number</p></div></div><div class="profile-contact-grid">'+emailCard()+whatsappCard()+'</div></section>'+(!data.profile?.completed&&!data.family?'<button class="button outline wide" data-view="home">Set up later</button>':'')+notificationCard()+(data.admin?'<section class="card admin-entry"><div><h2>Administration</h2><p class="small muted">Manage Hisaab and its integrations.</p></div><button class="button primary" data-view="admin">Open admin panel</button></section>':'')+'<section class="card profile-signout"><div><h2>Sign out</h2><p class="small muted">End your current session securely.</p></div><button class="button danger" data-logout>Sign out</button></section></div>';
}
async function compressPhoto(file){
 if(!file||!file.type.startsWith('image/')||file.size>15*1024*1024)throw Error('Choose an image up to 15 MB.');
 const url=URL.createObjectURL(file);
 try{
  const img=await new Promise((resolve,reject)=>{const el=new Image();el.onload=()=>resolve(el);el.onerror=()=>reject(Error('This image cannot be opened. Try a JPEG or PNG.'));el.src=url});
  const size=256,canvas=document.createElement('canvas');canvas.width=canvas.height=size;const ctx=canvas.getContext('2d');if(!ctx)throw Error('Photo processing is unavailable.');
  const side=Math.min(img.naturalWidth,img.naturalHeight);if(!side)throw Error('Invalid image.');ctx.fillStyle='#151d30';ctx.fillRect(0,0,size,size);ctx.drawImage(img,(img.naturalWidth-side)/2,(img.naturalHeight-side)/2,side,side,0,0,size,size);
  let jpeg=canvas.toDataURL('image/jpeg',.85);if(jpeg.length>90000)jpeg=canvas.toDataURL('image/jpeg',.65);if(jpeg.length>90000)throw Error('Photo is too large. Choose a simpler image.');return jpeg;
 }finally{URL.revokeObjectURL(url)}
}
function wireProfile(){
 const f=document.querySelector('#profile-form');if(!f)return;
 const file=f.querySelector('#profile-photo'),preview=document.querySelector('#profile-preview'),box=f.querySelector('.message'),save=f.querySelector('button[type=submit]'),remove=document.querySelector('[data-remove-photo]');
 let photo=data.profile?.photo||null,changed=false,processing=false,generation=0;
 document.querySelector('.photo-picker')?.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();file?.click()}});
 file?.addEventListener('change',async()=>{if(!file.files?.[0])return;const request=++generation;processing=true;save.disabled=true;box.hidden=true;try{const v=await compressPhoto(file.files[0]);if(request!==generation||!f.isConnected)return;photo=v;changed=true;preview.innerHTML=avatarInner(data.me,photo)}catch(e){if(request===generation){box.hidden=false;box.textContent=errorText(e)}}finally{if(request===generation){processing=false;save.disabled=false}}});
 remove?.addEventListener('click',()=>{generation++;processing=false;photo=null;changed=true;file.value='';preview.innerHTML=avatarInner(data.me,null);box.hidden=true;save.disabled=false});
 f.addEventListener('submit',async e=>{e.preventDefault();if(busy||processing)return;busy=true;save.disabled=true;box.hidden=true;save.textContent='Saving…';
  try{const body={name:f.elements.name.value,...(changed?{photo}:{})};await api('save_profile',body);settingsDirty=false;await refresh(true);notify('Profile saved.')}
  catch(e){box.hidden=false;box.textContent=errorText(e);save.disabled=false;save.textContent='Save profile'}finally{busy=false}
 });
}
const recurringRules=()=>data?.recurring||[];
const recurringNeeds=r=>r.status==='pending'&&r.approver===data.me.id;
const recurringLabel={daily:'Daily',weekly:'Weekly',monthly:'Monthly',yearly:'Yearly'};
const recurringStatus={pending:'Awaiting approval',active:'Active',completed:'Completed',rejected:'Rejected',cancelled:'Cancelled',stopped:'Stopped',paused:'Paused'};
function recurringSummary(){
 const n=recurringRules().filter(recurringNeeds).length,active=recurringRules().filter(r=>r.status==='active').length;
 return '<section class="card recurring-summary"><div class="recurring-summary-icon">'+ico('refresh')+'</div><div class="grow"><h2>Recurring payments</h2><p class="small muted">'+(n?n+' awaiting your approval':active?active+' active '+(active===1?'schedule':'s'):'Schedule a regular payment')+'</p></div><button class="button outline compact" data-view="recurring">Manage '+ico('chevron')+'</button></section>';
}
function recurringView(){
 const rules=[...recurringRules()].sort((a,b)=>Number(recurringNeeds(b))-Number(recurringNeeds(a)));
 const cards=rules.map(r=>{
  const mine=[r.creator,r.approver].includes(data.me.id),pending=recurringNeeds(r),requester=r.creator===data.me.id;
  const actions=pending?'<button class="button primary" data-recurring-decision="'+r.id+'|approve">Approve schedule</button><button class="button outline danger-text" data-recurring-decision="'+r.id+'|reject">Reject</button>':r.status==='pending'&&requester?'<button class="button outline" data-recurring-decision="'+r.id+'|cancel">Cancel request</button>':mine&&['active','paused'].includes(r.status)?'<button class="button outline danger-text" data-recurring-decision="'+r.id+'|stop">Stop future payments</button>':'';
  return '<article data-inbox-target="'+esc(r.id)+'" class="card recurring-card '+(pending?'needs-action':'')+'"><div class="tx-card-top"><span class="tx-icon">'+ico('refresh')+'</span><div class="grow"><h3>'+peoplePair(r.sender,r.recipient)+'</h3><p class="small muted">'+recurringLabel[r.frequency]+' · '+types[r.kind]+'</p></div><div class="tx-amount"><strong class="amount">'+fmt(r.amount,r.currency)+'</strong><span class="pill '+(r.status==='active'?'confirmed':r.status==='pending'?'pending':r.status==='paused'?'cancelled':r.status==='completed'?'confirmed':'cancelled')+'">'+recurringStatus[r.status]+'</span></div></div><div class="schedule-details"><div><span>Start date</span><strong>'+day(r.start_date)+'</strong></div><div><span>Next payment</span><strong>'+(r.next_due?day(r.next_due):'—')+'</strong></div><div><span>End date</span><strong>'+(r.end_date?day(r.end_date):'Until stopped')+'</strong></div><div><span>Time zone</span><strong>'+esc(r.timezone.replaceAll('_',' '))+'</strong></div></div>'+(r.note?'<p class="note">'+esc(r.note)+'</p>':'')+(r.status==='pending'?'<p class="transaction-status">'+(pending?'Approve once to authorize all future due dates.':'Awaiting '+personChip(r.approver)+'’s approval.')+'</p>':'')+(r.last_error?'<p class="message error">'+esc(r.last_error)+' No automatic payment was recorded. Stop this schedule and create a new one if needed.</p>':'')+(actions?'<div class="actions">'+actions+'</div>':'')+'</article>';
 }).join('');
 return '<div class="headline recurring-head"><div><h1>Recurring payments</h1><p>'+esc(data.family.name)+' · approved schedules</p></div><button class="button primary compact" data-new-recurring>'+ico('plus')+' New schedule</button></div><p class="small muted recurring-info">Once the other member approves, each due payment is marked confirmed in this ledger. No money is transferred. Either participant can stop future payments.</p><div class="tx-list">'+(cards||'<section class="card empty"><span class="empty-icon">'+ico('refresh')+'</span><strong>No recurring payments</strong><p>Create a schedule for a regular loan or repayment.</p><button class="button primary compact" data-new-recurring>Create schedule</button></section>')+'</div>';
}
function recurringDialog(){
 if(busy||switching||!data?.family)return;
 if(data.members.filter(m=>m.active!==false).length<2){notify('Invite another member before setting up a schedule.');view='family';render();return}
 const others=data.members.filter(m=>m.id!==data.me.id&&m.active!==false),zone=Intl.DateTimeFormat().resolvedOptions().timeZone||'Europe/London',zones=[...new Set([zone,'Europe/London','Asia/Karachi','UTC'])];
 const requestId=crypto.randomUUID(),circle=data.family.id,self=data.me.id;
 showModal('New recurring payment','<form id="recurring-form" class="form"><div class="direction-switch"><label><input type="radio" name="direction" value="out" checked><span>'+ico('out')+' I give money</span></label><label><input type="radio" name="direction" value="in"><span>'+ico('in')+' I receive money</span></label></div><div class="amount-entry"><label class="field">Amount<input name="amount" required inputmode="decimal" placeholder="0.00" maxlength="12"></label><label class="field">Currency<select name="currency"><option>GBP</option><option>PKR</option></select></label></div>'+memberPicker(others)+'<label class="field">Payment type<select name="kind"><option value="loan">Loan / borrowing</option><option value="repayment">Repayment</option><option value="settlement">Group settlement</option></select></label><label class="field">Repeat<select name="frequency"><option value="daily">Daily</option><option value="weekly">Weekly</option><option value="monthly" selected>Monthly</option><option value="yearly">Yearly</option></select></label><div class="split"><label class="field">First date<input type="date" name="start_date" value="'+nowDate()+'" required></label><label class="field">End date (optional)<input type="date" name="end_date"></label></div><label class="field">Schedule time zone<select name="timezone">'+zones.map(z=>'<option value="'+esc(z)+'">'+esc(z.replaceAll('_',' '))+'</option>').join('')+'</select></label><label class="field">Note (optional)<textarea name="note" maxlength="300" placeholder="What is this payment for?"></textarea></label><div class="entry-confirmation">'+ico('shield')+'<p>The other member must approve once. Dates before approval are skipped; monthly schedules use the chosen day or the last day of a shorter month. No real payment is sent.</p></div><div class="message error" hidden></div><button class="button primary wide" type="submit">Send schedule for approval</button></form>');
 const f=document.querySelector('#recurring-form');f.elements.currency.value=currency;
 f.addEventListener('submit',async e=>{e.preventDefault();if(busy||switching||data.family.id!==circle)return;const button=f.querySelector('button[type=submit]'),box=f.querySelector('.message');busy=true;button.disabled=true;box.hidden=true;button.textContent='Submitting…';
  try{const p=Object.fromEntries(new FormData(f));await api('create_recurring',{id:requestId,circle,sender:p.direction==='out'?self:p.other,recipient:p.direction==='out'?p.other:self,kind:p.kind,currency:p.currency,amount:minor(p.amount),frequency:p.frequency,timezone:p.timezone,start_date:p.start_date,end_date:p.end_date||null,note:p.note});modal.close();view='recurring';await refresh(true);notify('Schedule sent for approval.')}
  catch(e){box.hidden=false;box.textContent=errorText(e);button.disabled=false;button.textContent='Send schedule for approval'}finally{busy=false}
 });
}
function inboxBell(){
 const pending=Number(data?.inbox?.pending??(data?.circles||[]).reduce((n,c)=>n+Number(c.pending||0),0)),unread=Number(data?.inbox?.unread||0),count=pending+unread;
 const label='Notifications'+(count?' — '+pending+' pending approval'+(pending===1?'':'s')+', '+unread+' unread update'+(unread===1?'':'s'):'');
 return '<button type="button" class="inbox-bell '+(view==='notifications'?'active':'')+'" data-view="notifications" aria-label="'+esc(label)+'" title="'+esc(label)+'">'+ico('bell')+(count?'<span class="inbox-badge" aria-hidden="true">'+(count>99?'99+':count)+'</span>':'')+'</button>';
}
const inboxText={
 payment_approval:'Payment needs your confirmation',payment_confirmed:'Payment confirmed',payment_rejected:'Payment rejected',payment_cancelled:'Payment cancelled',receipt_recorded:'Payment received and recorded',recurring_approval:'Recurring schedule needs your approval',recurring_approved:'Recurring schedule approved',recurring_rejected:'Recurring schedule rejected',recurring_cancelled:'Recurring schedule cancelled',recurring_stopped:'Recurring schedule stopped',recurring_paused:'Recurring schedule paused',recurring_recorded:'Automatic recurring payment recorded',member_joined:'New member joined your circle'
};
function inboxRow(n,i){
 const recurring=n.view==='recurring'||n.kind==='recurring_recorded',bad=/rejected|cancelled|paused|stopped/.test(n.kind),icon=n.actionable?'bell':recurring?'refresh':n.kind==='member_joined'?'family':bad?'history':'check';
 const date=n.at?new Date(n.at).toLocaleString('en-GB',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}):'';
 const details=[n.circle,n.person,n.currency&&n.amount!=null?fmt(n.amount,n.currency):''].filter(Boolean).join(' · ');
 return '<button type="button" class="inbox-row '+(n.actionable?'inbox-pending':n.unread?'inbox-unread':'')+'" data-inbox-index="'+i+'"><span class="inbox-row-icon '+(n.actionable?'inbox-action-icon':bad?'inbox-error-icon':'')+'">'+ico(icon)+'</span><span class="inbox-row-copy"><strong>'+esc(inboxText[n.kind]||'Hisaab update')+'</strong><span>'+esc(details)+'</span>'+(date?'<small>'+esc(date)+'</small>':'')+'</span><span class="inbox-row-end">'+(n.actionable?'<span class="pill pending">Review</span>':n.unread?'<span class="inbox-unread-dot" aria-label="Unread"></span>':'')+ico('chevron')+'</span></button>';
}
function inboxPage(){
 const inbox=data.inbox;
 if(!inbox)return '<div class="headline"><h1>Notifications</h1><button class="button outline compact" data-view="home">Back</button></div><section class="card empty"><p>Notifications are not available yet.</p><button class="button outline" data-refresh>Retry</button></section>';
 const list=inbox.items||[],pending=list.map((n,i)=>({n,i})).filter(x=>x.n.actionable),recent=list.map((n,i)=>({n,i})).filter(x=>!x.n.actionable);
 return '<div class="headline inbox-head"><div><h1>Notifications</h1><p>Updates from all your circles</p></div><button class="button outline compact" data-view="home">Back</button></div><section class="card inbox-section"><div class="section-title"><h2>Pending approvals'+(inbox.pending?' · '+inbox.pending:'')+'</h2></div>'+(pending.length?'<div class="inbox-list">'+pending.map(({n,i})=>inboxRow(n,i)).join('')+'</div>':'<div class="inbox-empty">'+ico('check')+' <span>All caught up. No approvals are waiting for you.</span></div>')+(inbox.pending>pending.length?'<p class="small muted">Showing the latest '+pending.length+' approvals. Open the appropriate circle to review the others.</p>':'')+'</section><section class="card inbox-section"><div class="section-title"><h2>Recent updates'+(inbox.unread?' · '+inbox.unread+' unread':'')+'</h2><button type="button" class="button outline compact" data-inbox-read '+(!inbox.unread?'disabled':'')+'>Mark all read</button></div>'+(recent.length?'<div class="inbox-list">'+recent.map(({n,i})=>inboxRow(n,i)).join('')+'</div>':'<div class="inbox-empty">'+ico('bell')+' <span>No updates yet.</span></div>')+'</section>';
}
async function openInboxItem(index){
 const n=data?.inbox?.items?.[index];if(!n||busy||switching||!data.circles?.some(c=>c.id===n.circle_id))return;
 const destination=['activity','recurring','family'].includes(n.view)?n.view:'activity';
 const previous={view,filter,currency};view=destination;filter='all';if(['GBP','PKR'].includes(n.currency))currency=n.currency;
 if(data.family?.id!==n.circle_id){
  switching=true;try{if(!await refresh(true,n.circle_id)){view=previous.view;filter=previous.filter;currency=previous.currency;render();return}}finally{switching=false;const sel=document.querySelector('#circle-switcher');if(sel)sel.disabled=false}
 }else render();
 window.scrollTo(0,0);
 if(destination==='activity'||destination==='recurring')requestAnimationFrame(()=>{const card=[...document.querySelectorAll('[data-inbox-target]')].find(el=>el.dataset.inboxTarget===n.target);if(card){card.scrollIntoView({block:'center',behavior:'smooth'});card.classList.add('inbox-highlight');setTimeout(()=>card.classList.remove('inbox-highlight'),2300)}});
}
async function markInboxUpdatesRead(){
 if(busy||!data?.inbox?.snapshotAt)return;busy=true;const own=session;
 try{const r=await api('inbox_read_all',{through:data.inbox.snapshotAt});if(own!==session||!data)return;data.inbox=r;render();syncChannel?.postMessage('changed');notify('Updates marked as read. Pending approvals remain.')}catch(e){notify(errorText(e))}finally{busy=false}
}
function nav(){return '<header class="topbar"><div class="bar-inner">'+logo+'<nav class="desktop-nav" aria-label="Main navigation">'+[['home','Home'],['activity','Activity'],['family','Family']].map(([k,l])=>'<button class="'+(view===k||(k==='activity'&&view==='recurring')?'active':'')+'" data-view="'+k+'">'+l+'</button>').join('')+'</nav><div class="header-actions">'+installButton()+circleSwitcher()+'<button class="button primary top-add" data-add>'+ico('plus')+' New transaction</button>'+inboxBell()+'<button class="user-circle" data-view="profile" aria-label="Your profile">'+myAvatar()+'</button></div></div></header>'}
function bottom(){return '<nav class="bottom-nav" aria-label="Main navigation"><button class="'+(view==='home'?'active':'')+'" data-view="home">'+ico('home','nav-icon')+'<span>Home</span></button><button class="'+(view==='activity'||view==='recurring'?'active':'')+'" data-view="activity">'+ico('history','nav-icon')+'<span>Activity</span></button><button class="nav-add" data-add aria-label="Add transaction">'+ico('plus','nav-icon')+'<span>Add</span></button><button class="'+(view==='family'?'active':'')+'" data-view="family">'+ico('family','nav-icon')+'<span>Family</span></button></nav>'}
function currencyControl(){return '<div class="currency" aria-label="Currency">'+['GBP','PKR'].map(c=>'<button class="'+(currency===c?'selected':'')+'" data-currency="'+c+'">'+c+'</button>').join('')+'</div>'}
function memberRow(m,v,i){return '<div class="member-row"><div class="avatar '+['','b','c'][i%3]+'">'+avatarInner(m)+'</div><div class="grow"><strong>'+esc(m.name)+(m.id===data.me.id?' (you)':'')+'</strong><p>'+ (v>0?'Will receive':v<0?'Owes money':'Settled')+'</p></div><strong class="amount '+(v>0?'positive':v<0?'negative':'muted')+'">'+signed(v)+'</strong></div>'}
function statusLabel(e){return {pending:'Pending',confirmed:'Confirmed',cancelled:'Cancelled',rejected:'Rejected'}[e.status]||e.status}
function named(id){return id===data.me.id?'You':who(id).split(' ')[0]}
function payRow(p){
 const me=data.me.id,isMine=[p.sender,p.recipient].includes(me),give=p.sender===me;
 return '<div class="pay-row"><div class="grow"><strong>'+peoplePair(p.sender,p.recipient)+'</strong><p>'+(p.recipient===me?'You receive':give?'You pay':'Between family members')+'</p></div><div class="pay-value"><strong class="'+(p.recipient===me?'positive':give?'negative':'')+'">'+fmt(p.amount)+'</strong>'+(isMine?'<button class="linkbtn small" data-settle="'+p.sender+'|'+p.recipient+'|'+p.amount+'">Record payment</button>':'')+'</div></div>';
}
function home(){const {map,pairs}=getBalances(),my=map[data.me.id]||0,payments=getPayments(map),pending=data.entries.filter(e=>e.currency===currency&&needs(e)).length,curEntries=data.entries.filter(e=>e.currency===currency);
 const receive=payments.filter(p=>p.recipient===data.me.id).reduce((v,p)=>v+p.amount,0),pay=payments.filter(p=>p.sender===data.me.id).reduce((v,p)=>v+p.amount,0);
 return '<div class="headline overview-head"><div><p class="eyebrow">'+esc(data.family.name)+'</p><h1>Hi, '+esc(data.me.name.split(' ')[0])+'.</h1></div>'+currencyControl()+'</div>'+
 '<div class="wallet-layout"><section class="balance-card"><div class="balance-top"><span>Your net balance</span><span class="balance-currency">'+ico('shield')+' Confirmed</span></div><div class="balance-amount '+(my>0?'positive':my<0?'negative':'')+'">'+fmt(my)+'</div><div class="balance-caption">'+(my>0?'You are owed money':my<0?'You owe money':'All settled up')+'</div><div class="balance-foot"><div><span>'+ico('in')+' To receive</span><strong class="positive">'+fmt(receive)+'</strong></div><div><span>'+ico('out')+' To pay</span><strong class="negative">'+fmt(pay)+'</strong></div></div><div class="wallet-actions"><button class="wallet-action send" data-add-direction="out">'+ico('out')+' I gave money</button><button class="wallet-action receive-money" data-add-direction="in">'+ico('in')+' I received money</button></div></section>'+
 '<div class="wallet-side">'+(pending?'<button class="approval-strip" data-pending><span class="approval-icon">'+ico('bell')+'</span><span class="grow"><strong>'+pending+' awaiting your confirmation</strong><small>Review incoming payment'+(pending===1?'':'s')+'</small></span>'+ico('chevron','chevron')+'</button>':'')+
 '<section class="settlement-section"><div class="section-title"><div><h2>Who pays whom</h2><p class="section-sub">Suggested payments to settle your family</p></div><button class="linkbtn" data-view="family">Balances '+ico('chevron')+'</button></div><div class="card settlement-card">'+(payments.length?payments.map(payRow).join(''):'<div class="empty"><span class="empty-icon">'+ico('check')+'</span><strong>Everyone is settled</strong><p>No payments are needed.</p></div>')+'</div></section></div></div>'+
 recurringSummary()+'<section class="recent-section"><div class="section-title"><h2>Recent activity</h2><button class="linkbtn" data-view="activity">View all '+ico('chevron')+'</button></div><div class="card recent-card">'+(curEntries.length?curEntries.slice(0,3).map(e=>'<div class="tx-row"><div class="tx-icon '+(e.recipient===data.me.id?'receive':'give')+'">'+ico(e.recipient===data.me.id?'in':e.sender===data.me.id?'out':'arrow')+'</div><div class="grow"><strong>'+peoplePair(e.sender,e.recipient)+'</strong><p>'+types[e.kind]+' · '+day(e.occurred)+'</p></div><div class="tx-amount"><strong class="amount">'+fmt(e.amount,e.currency)+'</strong><span class="pill '+e.status+'">'+statusLabel(e)+'</span></div></div>').join(''):'<div class="empty"><strong>No transactions yet</strong><p>Add your first payment to get started.</p></div>')+'</div></section>';
}
function familyBalances(){
 const {map,pairs}=getBalances(),direct=Object.entries(pairs).filter(([,v])=>v!==0).map(([k,v])=>{const [a,b]=k.split('|');return {sender:v>0?b:a,recipient:v>0?a:b,amount:Math.abs(v)}});
 return '<section class="card members-card"><div class="section-title"><h2>Family balances</h2>'+currencyControl()+'</div>'+data.members.map((m,i)=>memberRow(m,map[m.id],i)).join('')+'</section><details class="card advanced-card"><summary><span>Direct balances by person</span>'+ico('chevron','chevron')+'</summary><div class="advanced-content">'+(direct.length?direct.map(p=>'<div class="pay-row"><div class="grow"><strong>'+peoplePair(p.sender,p.recipient,'pays')+'</strong></div><strong>'+fmt(p.amount)+'</strong></div>').join(''):'<p class="empty">No outstanding direct balances.</p>')+'<p class="pair-note">Direct balances before netting. Use Who pays whom on Home to settle without double paying.</p></div></details>';
}
function activity(){
 const selected=data.entries.filter(e=>e.currency===currency&&(filter==='all'||(filter==='mine'?needs(e):e.status===filter))),mine=data.entries.filter(e=>e.currency===currency&&needs(e)).length;
 const groups=[['all','All'],['mine','To confirm'+(mine?' ('+mine+')':'')],['pending','Pending'],['confirmed','Confirmed'],['rejected','Rejected'],['cancelled','Cancelled']];
 const list=filter==='all'?[...selected.filter(needs),...selected.filter(e=>!needs(e))]:selected;
 return '<div class="headline"><div><h1>Activity</h1><p>All payments in '+esc(data.family.name)+'</p></div>'+currencyControl()+'</div>'+recurringSummary()+'<div class="activity-toolbar"><div class="filters" aria-label="Filter transactions">'+groups.map(([k,l])=>'<button data-filter="'+k+'" class="'+(filter===k?'selected':'')+'">'+l+'</button>').join('')+'</div><button class="button primary activity-add" data-add>'+ico('plus')+' New transaction</button></div><div class="tx-list">'+(list.length?list.map(e=>'<article data-inbox-target="'+esc(e.id)+'" class="tx-card '+(needs(e)?'needs-action':'')+'"><div class="tx-card-top"><span class="tx-icon '+(e.recipient===data.me.id?'receive':'give')+'">'+ico(e.recipient===data.me.id?'in':e.sender===data.me.id?'out':'arrow')+'</span><div class="grow"><h3 class="transaction-heading">'+peoplePair(e.sender,e.recipient)+'</h3><p class="small muted">'+types[e.kind]+' · '+day(e.occurred)+'</p></div><div class="tx-amount"><strong class="amount">'+fmt(e.amount,e.currency)+'</strong><span class="pill '+e.status+'">'+statusLabel(e)+'</span></div></div>'+(e.note?'<p class="note">'+esc(e.note)+'</p>':'')+'<p class="transaction-status">'+(needs(e)?'Did you receive this payment?':e.status==='confirmed'?(e.recurring_id?'Confirmed · Recurring payment':'Confirmed · Recorded by '+personChip(e.creator)):e.status==='pending'?'Awaiting '+personChip(e.recipient)+'’s confirmation':e.status==='cancelled'?'Cancelled by sender':'Rejected by recipient')+'</p>'+(e.has_receipt?'<button class="linkbtn receipt-link" data-receipt="'+e.id+'">View receipt '+ico('chevron')+'</button>':'')+(needs(e)?'<div class="actions"><button class="button primary" data-decision="'+e.id+'|approved">'+ico('check')+' Confirm received</button><button class="button outline danger-text" data-decision="'+e.id+'|rejected">Reject</button></div>':e.status==='pending'&&e.creator===data.me.id?'<div class="actions"><button class="button outline" data-decision="'+e.id+'|cancelled">Cancel request</button></div>':'')+'</article>').join(''):'<div class="card empty"><strong>No matching transactions</strong><p>Try another filter.</p></div>')+'</div>';
}
const auditNames={member_added:'Added a member',member_removed:'Removed a member',member_left:'Left the family',family_archived:'Deleted the family',family_created:'Created the family',member_joined:'Joined the family',invite_created:'Generated an invite',name_changed:'Updated their name',transaction_recorded:'Recorded a transaction',transaction_approved:'Approved a transaction',transaction_confirmed:'Transaction confirmed',transaction_rejected:'Rejected a transaction',transaction_cancelled:'Cancelled a transaction',recurring_requested:'Requested a recurring payment',recurring_approved:'Approved a recurring schedule',recurring_rejected:'Rejected a recurring schedule',recurring_cancelled:'Cancelled a recurring schedule',recurring_stopped:'Stopped a recurring schedule',recurring_payment_recorded:'Automatic recurring payment recorded'};
function family(){return '<div class="headline"><div><h1>Your family</h1><p>Balances, members and settings</p></div></div><section class="card circle-manage"><div><h2>Your circles</h2><p class="muted small">'+(data.circles?.length||1)+' joined · switch from the menu above</p></div><div class="circle-actions"><button class="button outline" data-create-circle>'+ico('plus')+' Create</button><button class="button outline" data-join-circle>Join circle</button></div></section>'+familyBalances()+'<div class="family-grid"><section class="card"><div class="section-title"><div><h2>'+esc(data.family.name)+'</h2><p class="section-sub">'+data.members.filter(m=>m.active!==false).length+' members'+'</p></div>'+(data.me.owner?'<div class="family-owner-actions"><button class="button primary compact" data-add-member>'+ico('plus')+' Add member</button><button class="button outline compact" data-invite>Invite link</button></div>':'')+'</div>'+data.members.map((m,i)=>'<div class="member-row"><div class="avatar '+['','b','c'][i%3]+'">'+avatarInner(m)+'</div><div class="grow"><strong>'+esc(m.name)+(m.id===data.me.id?' (you)':'')+'</strong><p>@'+esc(m.username)+'</p></div>'+(m.owner?'<span class="pill">Owner</span>':m.active===false?'<span class="small muted">Former member</span>':data.me.owner?'<button class="button outline compact danger-text" data-remove-member="'+esc(m.id)+'">Remove</button>':'<span class="small muted">Member</span>')+'</div>').join('')+(data.me.owner?'<p class="small muted invite-note">'+ico('shield')+' Invite links are private and single-use.</p>':'')+'</section><section class="card account-card"><div class="section-title"><h2>Your account</h2>'+ico('shield')+'</div><div class="account-profile"><div class="avatar">'+myAvatar()+'</div><div class="grow"><strong>'+esc(data.me.name)+'</strong><p class="small muted">@'+esc(data.me.username)+'</p></div><button class="button outline compact" data-view="profile">Edit profile</button></div><p class="small muted spaced">Signed in on this device. Your login stays active for 90 days of inactivity.</p><div class="settings-actions"><button class="button outline" data-refresh>'+ico('refresh')+' Refresh</button><button class="button danger" data-logout>Sign out</button></div></section></div><section class="card family-danger"><h2>Manage family</h2><p class="small muted">Existing ledger records are preserved. Settle balances and resolve pending or recurring payments first.</p><button class="button danger" '+(data.me.owner?'data-delete-family>Delete family':'data-leave-family>Leave family')+'</button></section><details class="card advanced-card"><summary><span>Audit history</span>'+ico('chevron','chevron')+'</summary><div class="advanced-content">'+(data.audit.length?data.audit.map(a=>'<div class="audit-row"><strong>'+personChip(a.actor,true)+' · '+esc(auditNames[a.event]||a.event)+'</strong><span class="muted small">'+day(a.created_at)+' '+new Date(a.created_at).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'})+'</span></div>').join(''):'<p class="empty">No activity yet.</p>')+'</div></details>'}
var lastGlassView='';
function wirePageLinks(){
 for(const button of app.querySelectorAll('button[data-view]')){
  const next=HisabRoutes.safeView(button.dataset.view),target=HisabRoutes.target(location,next);
  if(!target||next==='admin'&&!data?.admin)continue;
  const a=document.createElement('a');for(const attr of button.attributes)if(!['type','disabled','data-view'].includes(attr.name))a.setAttribute(attr.name,attr.value);
  a.href=target;a.dataset.pageLink=next;if(view===next)a.setAttribute('aria-current','page');a.innerHTML=button.innerHTML;button.replaceWith(a);
 }
}
function render(){
 if(!data)return;
 saveCurrency();
 if(view==='admin'&&!data.admin)view='profile';
 syncPageRoute(view);
 if(!data.family&&view!=='profile'&&view!=='admin'&&view!=='notifications'){onboarding();return}
 const header=data.family?nav():'<header class="topbar"><div class="bar-inner">'+logo+'<div class="header-actions">'+inboxBell()+'<button class="button outline" data-view="home">Circles</button></div></div></header>';
 const animate=lastGlassView!==view;lastGlassView=view;
 app.innerHTML=header+'<main class="main'+(view==='activity'?' view-activity':'')+(animate?' glass-enter':'')+'">'+(syncError?'<div class="sync-warning">'+esc(syncError)+' <button class="linkbtn" data-refresh>Retry</button></div>':'')+(view==='notifications'?inboxPage():view==='admin'?adminPage():view==='profile'?profilePage():view==='recurring'?recurringView():view==='home'?home():view==='activity'?activity():family())+'<p class="small muted row-between"><span>'+ico('shield')+' Private family ledger</span><span>Synced '+new Date().toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'})+'</span></p></main>'+(data.family?bottom():'');wirePageLinks();wireEmail();if(view==='profile'){wireProfile();wireWhatsApp()}if(view==='admin')wireAdmin();afterRenderPwa();
}
function refresh(force=false,target=undefined){
 if(!session)return Promise.resolve(false);
 if(refreshing)return force?refreshTask.then(()=>refresh(true,target)):refreshTask;
 refreshing=true;const currentSession=session;
 const desired=target!==undefined?target:(launchCircle||data?.family?.id||savedCircle());
 refreshTask=(async()=>{try{
  let result;
  try{result=await api('state',{circle:desired||null})}
  catch(e){if(e.status===403&&target===undefined&&desired){result=await api('state',{circle:null});if(launchCircle)notify('That circle is not available for this account.')}else throw e}
  if(session!==currentSession)return false;
  const changed=!data||result.revision!==data.revision||result.family?.id!==data.family?.id||JSON.stringify(result.push)!==JSON.stringify(data.push)||result.inbox?.pending!==data.inbox?.pending||result.inbox?.unread!==data.inbox?.unread||syncError;
  data=result;lastFullSync=Date.now();syncError='';rememberCircle(data.family?.id);
  if(launchCircle){launchCircle=null;const u=new URL(location.href);u.searchParams.delete('circle');u.searchParams.delete('open');history.replaceState(null,'',u.pathname+u.search+u.hash)}
  if(force||changed)render();
  if(view==='admin'&&data.admin&&!adminData)void loadAdmin();
  if(data.family&&pendingInvite&&!invitePrompted&&!modal.open&&!switching){invitePrompted=true;const wasBusy=busy;busy=false;circleDialog('join');busy=wasBusy}
  return true;
 }catch(e){if(session!==currentSession)return false;
  if(e.status===401){await clearLocalPush();clearSession();authMode='login';authScreen('Please sign in again.')}else if(e.status===409&&hisabCentral){clearSession();authMode='login';authScreen('Connect your existing Hisaab profile to your Softqira account.')}
  else if(data){syncError='Could not refresh. Showing the last loaded ledger.';render()}
  else{app.innerHTML='<main class="loading">'+logo+'<p>Could not connect to your ledger.</p><button class="button primary" data-refresh>Retry</button><button class="linkbtn" data-logout>Sign out on this device</button></main>'}
  return false;
 }finally{refreshing=false}})();
 return refreshTask;
}
function confirmAction(message,title='Please confirm'){
 const d=document.querySelector('#confirm-dialog');if(d.open)return Promise.resolve(false);
 d.innerHTML='<div class="confirm-icon">'+ico('shield')+'</div><h2 id="confirm-title">'+esc(title)+'</h2><p>'+esc(message)+'</p><form method="dialog" class="confirm-actions"><button class="button outline" value="cancel" autofocus>Cancel</button><button class="button primary" value="confirm">Confirm</button></form>';
 return new Promise(resolve=>{d.returnValue='cancel';d.addEventListener('close',()=>resolve(d.returnValue==='confirm'),{once:true});d.showModal()});
}
function showModal(title,body){content.innerHTML='<div class="modal-title"><h2>'+esc(title)+'</h2><button class="close" data-close aria-label="Close">×</button></div>'+body;if(!modal.open)modal.showModal()}
function minor(value){if(!/^\d{1,8}(\.\d{1,2})?$/.test(value))throw Error('Enter an amount with up to two decimal places.');const [whole,frac='']=value.split('.');let m=Number(whole)*100+Number(frac.padEnd(2,'0'));if(m<1||m>1000000000)throw Error('Enter a positive amount up to 10,000,000.00.');return m}
function option(m){return '<option value="'+m.id+'">'+esc(m.name)+'</option>'}
function addDialog(preset=null,direction=null){if(data.members.filter(m=>m.active!==false).length<2){notify('Invite another family member before recording a transaction.');view='family';render();return}const others=data.members.filter(m=>m.id!==data.me.id&&m.active!==false);const other=preset?(preset.sender===data.me.id?preset.recipient:preset.sender):others[0].id;
showModal('New transaction','<button class="button outline wide recurring-from-add" data-new-recurring>'+ico('refresh')+' Set up recurring payment</button><form id="entry-form" class="form entry-form"><div class="direction-switch" role="group" aria-label="Money direction"><label><input type="radio" name="direction" value="out" checked><span>'+ico('out')+' I gave money</span></label><label><input type="radio" name="direction" value="in"><span>'+ico('in')+' I received money</span></label></div><div class="amount-entry"><label class="field">Amount<input name="amount" inputmode="decimal" placeholder="0.00" required maxlength="12" aria-label="Amount"></label><label class="field">Currency<select name="currency"><option>GBP</option><option>PKR</option></select></label></div>'+memberPicker(others)+'<label class="field">Payment type<select name="kind"><option value="loan">Loan / borrowing</option><option value="repayment">Repayment</option><option value="settlement">Group settlement</option></select></label><label class="field">Date<input type="date" name="date" required max="'+nowDate()+'" value="'+nowDate()+'"></label><details class="optional-details"><summary> Add note or receipt (optional) '+ico('chevron','chevron')+'</summary><div class="form"><label class="field">Note<textarea name="note" maxlength="300" placeholder="What was the payment for?"></textarea></label><label class="field">Receipt (up to 500 KB)<input type="file" name="receipt" accept="image/png,image/jpeg,image/webp"></label></div></details><div class="entry-confirmation">'+ico('shield')+'<p id="entry-preview"></p></div><div class="message error" id="entry-error" hidden></div><button class="button primary wide entry-submit" type="submit">Continue</button></form>');
const f=document.querySelector('#entry-form');f.elements.other.value=other;f.elements.currency.value=currency;if(direction)f.elements.direction.value=direction;if(preset){f.elements.kind.value='settlement';f.elements.direction.value=preset.sender===data.me.id?'out':'in';f.elements.amount.value=(preset.amount/100).toFixed(2)}
const update=()=>{let self=f.elements.direction.value==='out',o=who(f.elements.other.value),sender=self?data.me.name:o,recipient=self?o:data.me.name;document.querySelector('#entry-preview').textContent=self?o+' must confirm this payment before balances change.':'Recorded immediately — no further approval needed.';f.querySelector('button[type=submit]').textContent=self?'Send for confirmation':'Record received payment'};f.addEventListener('change',update);update();
const requestId=crypto.randomUUID();f.addEventListener('submit',async e=>{e.preventDefault();if(busy)return;let errorBox=document.querySelector('#entry-error'),button=f.querySelector('button[type=submit]');errorBox.hidden=true;busy=true;button.disabled=true;button.textContent='Submitting…';try{let p=Object.fromEntries(new FormData(f));let proof=null,file=f.elements.receipt.files[0];if(file){if(file.size>500*1024||!['image/jpeg','image/png','image/webp'].includes(file.type))throw Error('Choose a JPEG, PNG or WebP image up to 500 KB.');proof=await new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=reject;r.readAsDataURL(file)})}const result=await api('add',{id:requestId,sender:p.direction==='out'?data.me.id:p.other,recipient:p.direction==='out'?p.other:data.me.id,kind:p.kind,currency:p.currency,amount:minor(p.amount),occurred:p.date,note:p.note,receipt:proof});currency=p.currency;modal.close();view='activity';filter=result.status==='confirmed'?'confirmed':'pending';await refresh(true);notify(result.status==='confirmed'?'Payment recorded and confirmed.':'Payment sent to the recipient for confirmation.')}catch(e){errorBox.textContent=errorText(e);errorBox.hidden=false;button.disabled=false;button.textContent=f.elements.direction.value==='out'?'Send for confirmation':'Record received payment'}finally{busy=false}});
}
async function mutate(a,p={}){if(busy)return;busy=true;try{let result=await api(a,p);await refresh(true);syncChannel?.postMessage('changed');return result}catch(e){notify(errorText(e));return null}finally{busy=false}}
document.addEventListener('click',async e=>{const b=e.target.closest('button');if(!b)return;if(await pwaClick(b))return;if(b.hasAttribute('data-close')){modal.close();return}if(b.dataset.auth){authMode=b.dataset.auth;authScreen();return}if(b.hasAttribute('data-refresh')){await refresh(true);return}if(b.hasAttribute('data-logout')){if(!await confirmAction('Sign out of Hisab on this device?'))return;try{if(session)await api('logout')}catch(e){if(!await confirmAction('The server could not revoke this session. Clear the local login anyway?'))return}await clearLocalPush();clearSession();sessionStorage.setItem('hisab_sso_signedout','1');authMode='login';if(canSso())location.assign('https://accounts.softqira.com/logout?return='+ (location.origin==='https://hisab.softqira.com'?'hisab-domain':'hisab'));else{authScreen();notify('Signed out.')}return}if(!data||switching)return;
if(b.hasAttribute('data-inbox-index')){await openInboxItem(Number(b.dataset.inboxIndex));return}
if(b.hasAttribute('data-inbox-read')){await markInboxUpdatesRead();return}
if(b.dataset.view&&['home','activity','family','profile','recurring','admin','notifications'].includes(b.dataset.view)){if(b.dataset.view==='admin'&&!data.admin)return;settingsDirty=false;const target=HisabRoutes.target(location,b.dataset.view);if(target&&HisabRoutes.pathView(location)!==b.dataset.view){saveCurrency();location.assign(target);return}view=b.dataset.view;filter='all';syncPageRoute(view,true);render();if(view==='admin')void loadAdmin();window.scrollTo(0,0);return}
if(!data.family)return;
if(b.hasAttribute('data-add-member')){
 showModal('Add a family member','<form class="form" id="add-member-form"><label class="field">Exact Hisaab username<input name="username" required minlength="3" maxlength="40" autocomplete="off" placeholder="username"></label><p class="small muted">Only add someone who agrees to join. They will be able to see this family ledger.</p><button type="submit" class="button primary wide">Add member</button></form>');
 document.querySelector('#add-member-form').addEventListener('submit',async e=>{e.preventDefault();const f=e.currentTarget,btn=f.querySelector('button');btn.disabled=true;const r=await mutate('add_member',{username:f.elements.username.value.trim().replace(/^@/,'')});if(r){modal.close();notify('Member added.')}else btn.disabled=false});return;
}
if(b.dataset.removeMember||b.hasAttribute('data-leave-family')||b.hasAttribute('data-delete-family')){
 const removing=!!b.dataset.removeMember,deleting=b.hasAttribute('data-delete-family'),action=removing?'remove_member':deleting?'delete_circle':'leave_circle';
 const person=removing?data.members.find(m=>m.id===b.dataset.removeMember)?.name:'';
 const message=removing?'Remove '+person+' from this family? They will lose access to the ledger.':deleting?'Delete this family for everyone? Ledger history is retained privately; members lose access.':'Leave this family? You will lose access to its ledger.';
 if(!await confirmAction(message,deleting?'Delete family':removing?'Remove member':'Leave family'))return;
 b.disabled=true;const r=await mutate(action,{confirm:true,...(removing?{id:b.dataset.removeMember}:{})});if(r){notify(removing?'Member removed.':deleting?'Family deleted.':'You left the family.')}else b.disabled=false;return;
}
if(b.hasAttribute('data-new-recurring')){recurringDialog();return}
if(b.dataset.recurringDecision){const [id,decision]=b.dataset.recurringDecision.split('|'),r=recurringRules().find(x=>x.id===id);if(!r)return;const msg=decision==='approve'?'Approve '+fmt(r.amount,r.currency)+' '+r.frequency+'? Each eligible due date will be marked confirmed automatically. No money is transferred.':decision==='stop'?'Stop all future payments? Existing entries will stay in the ledger.':decision==='cancel'?'Cancel this recurring request?':'Reject this recurring request?';if(!await confirmAction(msg))return;b.disabled=true;const result=await mutate('recurring_decision',{id,decision});if(result)notify(decision==='approve'?(result.status==='paused'?'Approved, but paused: check the outstanding balance.':'Schedule approved'+(result.posted?' and due payment recorded.':'.')):decision==='stop'?'Future payments stopped.':'Schedule '+result.status+'.');else b.disabled=false;return}
if(b.hasAttribute('data-create-circle')){circleDialog('create');return}
if(b.hasAttribute('data-join-circle')){circleDialog('join');return}
if(b.dataset.view){view=b.dataset.view;filter='all';render();window.scrollTo(0,0);return}
if(b.dataset.currency){currency=b.dataset.currency;saveCurrency();render();return}
if(b.dataset.filter){filter=b.dataset.filter;render();return}
if(b.hasAttribute('data-pending')){view='activity';filter='mine';render();window.scrollTo(0,0);return}
if(b.dataset.addDirection){addDialog(null,b.dataset.addDirection);return}
if(b.hasAttribute('data-add')){addDialog();return}
if(b.dataset.settle){const [sender,recipient,a]=b.dataset.settle.split('|');addDialog({sender,recipient,amount:Number(a)});return}
if(b.dataset.decision){const [id,decision]=b.dataset.decision.split('|');if(!await confirmAction(decision==='approved'?'Confirm that you received this payment?':decision==='cancelled'?'Cancel this pending request?':'Reject this transaction?'))return;b.disabled=true;let r=await mutate('decision',{id,decision});if(r)notify(r.status==='confirmed'?'Receipt confirmed.':r.status==='cancelled'?'Transaction cancelled.':'Transaction rejected.');else b.disabled=false;return}
if(b.hasAttribute('data-invite')){b.disabled=true;const r=await mutate('invite');if(r){const link=canonicalInviteLink(r.code);showModal('Invite a family member','<p class="muted small spaced">Share this private link with one person only. They can sign up or sign in, then join your circle.</p><code class="invite-code spaced" id="invite-link">'+esc(link)+'</code><button class="button primary wide spaced" data-copy>Copy invite link</button><p class="small muted spaced">Keep this link private. It expires in seven days.</p>')}else b.disabled=false;return}
if(b.hasAttribute('data-copy')){const link=document.querySelector('#invite-link').textContent;try{await navigator.clipboard.writeText(link);notify('Invite link copied.')}catch{notify('Copy the invitation link manually.')}return}
if(b.hasAttribute('data-receipt')){try{const r=await api('receipt',{id:b.dataset.receipt});showModal('Payment evidence','<img class="receipt-img spaced" alt="Uploaded payment receipt" src="'+esc(r.receipt)+'">')}catch(e){notify(errorText(e))}return}
if(b.hasAttribute('data-rename')){showModal('Edit your name','<form class="form" id="rename-form"><label class="field">Display name<input name="name" maxlength="50" required value="'+esc(data.me.name)+'"></label><button type="submit" class="button primary wide">Save name</button></form>');document.querySelector('#rename-form').addEventListener('submit',async e=>{e.preventDefault();let r=await mutate('rename',{name:e.currentTarget.elements.name.value});if(r){modal.close();notify('Name updated.')}});return}
});
document.addEventListener('change',e=>{if(e.target.id==='circle-switcher'&&data?.family){const selected=e.target.value;e.target.value=data.family.id;switchCircle(selected)}});
modal.addEventListener('click',e=>{if(e.target===modal){const r=modal.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)modal.close()}});
window.addEventListener('storage',e=>{if(e.key===KEY&&e.newValue!==session){session=e.newValue||'';data=null;if(modal.open)modal.close();if(session)refresh(true);else authScreen()}});
function canSync(){return session&&data&&!document.hidden&&!busy&&!switching&&!refreshing&&!modal.open&&!document.querySelector('#confirm-dialog')?.open&&!document.activeElement?.closest('form')&&(!['profile','admin'].includes(view)||!settingsDirty)}
async function syncPoll(){
 if(!canSync()||syncChecking)return;syncChecking=true;const own=session;
 try{const r=await api('sync');if(own!==session||!canSync())return;
 if(r.revision!==data.revision||Date.now()-lastFullSync>60000||syncError)await refresh(false);if(view==='admin'&&!settingsDirty&&Date.now()-lastAdminSync>20000)void loadAdmin();
 }catch(e){if(e.status===401&&own===session)await refresh(true);else if(own===session&&Date.now()-lastFullSync>90000)await refresh(false)}finally{syncChecking=false}
}
window.addEventListener('online',()=>{void syncPoll()});
document.addEventListener('input',e=>{if(['profile','admin'].includes(view)&&(e.target.closest('form')||e.target.id==='admin-account-search'))settingsDirty=true});
document.addEventListener('visibilitychange',()=>{if(!document.hidden)void syncPoll()});
setInterval(()=>{void syncPoll()},5000);
syncChannel?.addEventListener('message',()=>{void syncPoll()});
document.addEventListener('pointerdown',unlockPreferredSound,{capture:true,passive:true});
document.addEventListener('keydown',unlockPreferredSound,{capture:true});
navigator.serviceWorker?.addEventListener?.('message',handleForegroundPush);
if('serviceWorker'in navigator)navigator.serviceWorker.register('./sw.js',{scope:'./'}).then(r=>{pwaWorker=r}).catch(()=>{});
async function processVerification(code){if(!code)return;try{await api('verify_email',{code},'');notify('Email verified successfully.');if(session)await refresh(true)}catch(e){notify(errorText(e))}}
window.addEventListener('popstate',()=>{const next=HisabRoutes.pathView(location);if(!next)return;view=next;filter='all';settingsDirty=false;if(data){render();if(view==='admin')void loadAdmin();window.scrollTo(0,0)}else if(!session)authScreen()});
window.addEventListener('hashchange',()=>{const p=new URLSearchParams(location.hash.slice(1));const code=p.get('invite'),verification=p.get('verify');if(verification){history.replaceState(null,'',location.pathname+location.search);processVerification(verification);return}if(code&&/^[a-f0-9]{48,64}$/.test(code)){pendingInvite=code;try{sessionStorage.setItem(INVITE_KEY,code)}catch{}history.replaceState(null,'',location.pathname+location.search);invitePrompted=false;if(data?.family){circleDialog('join')}else if(data)onboarding();else{authMode='signup';authScreen()}}});
void finishCentral();
if(verifyCode)processVerification(verifyCode);


// Liquid selection indicator: preserve the previous position across app re-renders.
(()=>{
 const names=['bottom-nav','desktop-nav','currency','tabs','filters','direction-switch'];
 const tracks=new Map(), reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
 const rect=(el)=>({x:el.offsetLeft,y:el.offsetTop,w:el.offsetWidth,h:el.offsetHeight});
 const near=(a,b)=>a&&b&&['x','y','w','h'].every(k=>Math.abs(a[k]-b[k])<.75);
 const frame=(r,to,offset,easing)=>({
  transform:'translate3d('+(r.x-to.x)+'px,'+(r.y-to.y)+'px,0) scale('+(r.w/to.w)+','+(r.h/to.h)+')',
  offset,easing
 });
 const mix=(a,b,t)=>a+(b-a)*t;
 function snapshot(state){
  if(!state?.indicator.isConnected||!state.group.offsetWidth)return null;
  const i=state.indicator,g=state.group,ir=i.getBoundingClientRect(),gr=g.getBoundingClientRect();
  return {x:ir.left-gr.left-g.clientLeft,y:ir.top-gr.top-g.clientTop,w:ir.width,h:ir.height};
 }
 function animate(indicator,from,to){
  if(!from||near(from,to)||reduced.matches||!indicator.animate)return;
  // Only animate composited transforms. Layout is measured once, then stays fixed.
  const ax=from.x+from.w/2,bx=to.x+to.w/2,ay=from.y+from.h/2,by=to.y+to.h/2;
  const dx=bx-ax,dy=by-ay,horizontal=Math.abs(dx)>=Math.abs(dy);
  const distance=Math.hypot(dx,dy),boost=Math.min(.32,distance/Math.max(to.w,1)*.16);
  const w=mix(from.w,to.w,.55)*(horizontal?1+boost:1.025);
  const h=mix(from.h,to.h,.55)*(horizontal?.95:1+Math.min(.16,boost));
  const stretch={x:mix(ax,bx,.57)-w/2,y:mix(ay,by,.57)-h/2,w,h};
  const settle={x:to.x+to.w*.015,y:to.y-to.h*.018,w:to.w*.985,h:to.h*1.036};
  indicator.animate([
   frame(from,to,0,'cubic-bezier(.2,.75,.3,1)'),
   frame(stretch,to,.38,'cubic-bezier(.15,.85,.25,1)'),
   frame(settle,to,.83,'ease-out'),
   frame(to,to,1,'linear')
  ],{duration:260,fill:'none'});
 }
 function sync(force=false){
  for(const name of names){
   const group=document.querySelector('.'+name);
   const old=tracks.get(name);
   if(!group||!group.offsetWidth){tracks.delete(name);continue}
   const direction=name==='direction-switch',nav=name.endsWith('-nav');
   const choices=Array.from(group.children).filter(el=>direction?el.matches('label'):el.matches('button:not(.nav-add),a[data-page-link]'));
   const chosen=choices.find(el=>direction?el.querySelector('input:checked'):el.matches('.active,.selected'));
   for(const el of choices){
    if(!direction){
     const attr=nav?'aria-current':'aria-pressed';
     if(nav){if(el===chosen)el.setAttribute(attr,'page');else el.removeAttribute(attr)}
     else el.setAttribute(attr,el===chosen?'true':'false');
    }
   }
   if(!chosen){group.querySelector(':scope > .liquid-indicator')?.remove();group.classList.remove('liquid-track');tracks.delete(name);continue}
   group.classList.add('liquid-track');
   const target=rect(chosen),key=choices.indexOf(chosen);
   let indicator=group.querySelector(':scope > .liquid-indicator');
   if(indicator&&old?.group===group&&old?.key===key&&near(old.target,target)&&!force)continue;
   const same=old&&old.key===key,from=old?.snapshot||snapshot(old)||old?.target;
   if(!indicator){indicator=document.createElement('span');indicator.className='liquid-indicator';indicator.setAttribute('aria-hidden','true');group.prepend(indicator)}
   indicator.getAnimations?.().forEach(a=>a.cancel());
   Object.assign(indicator.style,{left:target.x+'px',top:target.y+'px',width:target.w+'px',height:target.h+'px'});
   tracks.set(name,{group,indicator,key,target});
   if(!force&&!same)animate(indicator,from,target);
  }
 }
 function remember(e){
  const group=e.target.closest?.('.'+names.join(',.'));
  if(!group)return;
  const name=names.find(n=>group.classList.contains(n)),s=tracks.get(name);
  if(s){s.snapshot=snapshot(s);if(s.snapshot)setTimeout(()=>{if(tracks.get(name)===s)delete s.snapshot},300)}
 }
 document.addEventListener('click',remember,true);
 document.addEventListener('change',e=>{if(e.target.closest?.('.direction-switch'))sync()});
 const observer=new MutationObserver(records=>{
  if(records.some(r=>[...r.addedNodes,...r.removedNodes].some(n=>n.nodeType===1&&!n.matches('.liquid-indicator'))))sync();
 });
 observer.observe(document.body,{childList:true,subtree:true});
 window.addEventListener('resize',()=>sync(true),{passive:true});
 reduced.addEventListener?.('change',()=>sync(true));
 sync();
})();
