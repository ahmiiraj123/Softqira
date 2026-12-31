import {createAuthClient} from '@neon/auth';
import {startSignup,restoreSignupRequest} from './signup-link.mjs';
import originalProfile from '../profile.html';
import sharedHeader from '../shared/components/header.html';
import {profileMarkup} from './profile-template.mjs';
import {applyAccountBrand,loadAccountBrand} from './brand-client.mjs';
import {accountReturn,isBrandedAccount,profilePhoto,accountRequest,establishCentralSession,imageFile,paintDockAvatar} from './profile-client.mjs';
try{restoreSignupRequest(location,sessionStorage,history)}catch{}
const auth=createAuthClient(__AUTH_ISSUER__);
void loadAccountBrand();
const q=new URLSearchParams(location.search),oauth=q.has('client_id')&&q.has('redirect_uri'),consent=location.pathname==='/consent';
const title=document.getElementById('title'),description=document.getElementById('description'),content=document.getElementById('content'),status=document.getElementById('status');
let mode='signin',pendingEmail='';
const codeMode=()=>['verify','otp','reset-code'].includes(mode);
const codeType=()=>mode==='verify'?'email-verification':mode==='reset-code'?'forget-password':'sign-in';
function show(message){status.textContent=message||''}
function button(label,fn,style='secondary'){
 const b=document.createElement('button');b.type='button';b.className=style;b.textContent=label;b.onclick=()=>busy(b,fn);return b;
}
async function busy(b,fn){b.disabled=true;show('');try{await fn()}catch(e){show(e.message||'Could not complete the request. Please try again.')}finally{b.disabled=false}}
function field(form,label,name,type='text',autocomplete='off'){
 const l=document.createElement('label');l.textContent=label;
 const i=document.createElement('input');i.name=name;i.type=type;i.autocomplete=autocomplete;i.required=true;if(type==='email')i.maxLength=254;if(type==='password')i.maxLength=128;if(name==='otp'){i.inputMode='numeric';i.maxLength=6;i.pattern='[0-9]{6}'};l.append(i);form.append(l);return i;
}
function beginBootstrap(heading='Checking your account…',message='Connecting securely to your Softqira account.'){
 document.getElementById('account-profile-shell')?.remove();
 document.body.classList.remove('account-profile-view','profile-page');
 document.getElementById('account-login').hidden=true;
 document.getElementById('original-profile-css').media='not all';
 document.getElementById('account-bootstrap').hidden=false;
 document.getElementById('account-bootstrap-title').textContent=heading;
 document.getElementById('account-bootstrap-message').textContent=message;
 document.getElementById('account-bootstrap-grid').hidden=false;
 const retry=document.getElementById('account-bootstrap-retry');retry.hidden=true;retry.onclick=null;
}
function showBootstrapError(_error,retryAction,heading='Could not check your account'){
 beginBootstrap(heading,'Your account may still be signed in. Please try again.');
 document.getElementById('account-bootstrap-grid').hidden=true;
 const retry=document.getElementById('account-bootstrap-retry');
 retry.hidden=false;retry.onclick=()=>{retry.hidden=true;void retryAction()};
}
function showLoginShell(){
 document.getElementById('account-profile-shell')?.remove();
 document.body.classList.remove('account-profile-view','profile-page');
 document.getElementById('original-profile-css').media='not all';
 document.getElementById('account-bootstrap').hidden=true;
 document.getElementById('account-login').hidden=false;
}
function display(){showLoginShell();content.replaceChildren();const titles={signup:'Create your account',verify:'Verify your email',signin:'Welcome back',code:'Sign in with email code',otp:'Enter your sign-in code',reset:'Set or reset password','reset-code':'Choose a new password'};title.textContent=titles[mode]||titles.signin;description.textContent=codeMode()?'Enter the six-digit code sent to your email.':'One verified account for your Softqira apps.';
 const form=document.createElement('form');
 if(mode==='signup')field(form,'Name','name','text','name');
 if(!codeMode()){const input=field(form,mode==='signin'?'Email or username':'Email','email',mode==='signin'?'text':'email',mode==='signin'?'username':'email');input.maxLength=254;}
 if(['signin','signup','reset-code'].includes(mode)){const p=field(form,mode==='reset-code'?'New password':'Password','password','password',mode==='signin'?'current-password':'new-password');if(mode!=='signin')p.minLength=12;}
 if(codeMode())field(form,'Verification code','otp','text','one-time-code');
 const submit=document.createElement('button');submit.type='submit';submit.textContent={signup:'Create account',verify:'Verify email',signin:'Sign in',code:'Send code',otp:'Sign in',reset:'Send reset code','reset-code':'Set password'}[mode];form.append(submit);content.append(form);
 form.onsubmit=e=>{e.preventDefault();const v=Object.fromEntries(new FormData(form));void busy(submit,async()=>{
   if(mode==='signup'){
     const {error}=await auth.signUp.email({email:v.email,password:v.password,name:v.name});if(error)throw Error(error.message);pendingEmail=v.email;mode='verify';display();show('Check your email for the verification code.');
   }else if(mode==='verify'){
     const {error}=await auth.emailOtp.verifyEmail({email:pendingEmail,otp:v.otp});if(error)throw Error(error.message);mode='signin';display();show('Email verified. Sign in to continue.');
   }else if(mode==='code'||mode==='reset'){
     const type=mode==='reset'?'forget-password':'sign-in';const {error}=await auth.emailOtp.sendVerificationOtp({email:v.email,type});if(error)throw Error(error.message);pendingEmail=v.email;mode=type==='sign-in'?'otp':'reset-code';display();show('If your account is eligible, a code will arrive shortly.');
   }else if(mode==='otp'){
     const {data,error}=await auth.signIn.emailOtp({email:pendingEmail,otp:v.otp});if(error)throw Error(error.message);pendingEmail='';if(!data?.redirect)await boot();
   }else if(mode==='reset-code'){
     const {error}=await auth.emailOtp.resetPassword({email:pendingEmail,otp:v.otp,password:v.password});if(error)throw Error(error.message);pendingEmail='';mode='signin';display();show('Password set. Sign in to continue.');
   }else{
     let email=v.email.trim();if(!email.includes('@')||email.startsWith('@')){if(!isBrandedAccount(location.origin))throw Error('Please sign in with your email.');email=(await accountRequest('/api/login/username',{method:'POST',body:JSON.stringify({username:email,password:v.password})})).email;}const {data,error}=await auth.signIn.email({email,password:v.password});if(error){if(error.code==='EMAIL_NOT_VERIFIED'){pendingEmail=email;mode='verify';display();show('Verify your email to sign in.');return;}throw Error(error.message)}if(!data?.redirect)await boot();
   }
 });};
 if(codeMode())content.append(button('Resend code',async()=>{const {error}=await auth.emailOtp.sendVerificationOtp({email:pendingEmail,type:codeType()});if(error)throw Error(error.message);show('Verification code requested.');}));
 if(mode==='signin')content.append(button('Sign in with email code',async()=>{mode='code';display()}),button('Set or reset password',async()=>{mode='reset';display()}),button('Create an account',async()=>{let storage;try{storage=sessionStorage}catch{}location.assign(startSignup(location,storage))}));
 else content.append(button('Return to sign in',async()=>{pendingEmail='';mode='signin';display()}));
}
function link(label,url){const a=document.createElement('a');a.className='app-link secondary';a.href=url;a.textContent=label;return a}
function profileStylesReady(){
 const sheet=document.getElementById('original-profile-css');
 const usable=()=>{try{return !!sheet.sheet?.cssRules?.length}catch{return false}};
 if(usable())return Promise.resolve();
 return new Promise((resolve,reject)=>{
  let timer;
  const clean=()=>{clearTimeout(timer);sheet.removeEventListener('load',ready);sheet.removeEventListener('error',failed)};
  const ready=()=>{clean();resolve()};
  const failed=()=>{if(usable()){ready();return}clean();reject(Error('Profile layout could not load. Reload to retry.'))};
  sheet.addEventListener('load',ready,{once:true});sheet.addEventListener('error',failed,{once:true});
  timer=setTimeout(failed,15000);
  if(usable())ready();
 });
}
async function profileView(profile){
 await profileStylesReady();
 document.getElementById('account-profile-shell')?.remove();document.body.classList.add('account-profile-view','profile-page');document.getElementById('account-login').hidden=true;document.getElementById('original-profile-css').media='all';document.getElementById('account-bootstrap').hidden=true;
 const shell=document.createElement('div');shell.id='account-profile-shell';shell.innerHTML=profileMarkup(originalProfile,sharedHeader);document.body.append(shell);applyAccountBrand(shell);const $=id=>document.getElementById(id);
 for(const id of ['profile-loading','profile-signedout','profile-failure'])$(id).hidden=true;$('profile-content').hidden=false;
 for(const a of shell.querySelectorAll('nav.mobile.sq-public-nav a[data-site-nav]')){if(a.querySelector('.sq-dock-label'))continue;const text=Array.from(a.childNodes).filter(n=>n.nodeType===3);const label=text.map(n=>n.textContent).join('').trim();for(const n of text)n.remove();const span=document.createElement('span');span.className='sq-dock-label';span.textContent=label;span.setAttribute('aria-hidden','true');a.setAttribute('aria-label',label);a.append(span)}
 paintDockAvatar(shell,profile.photo);
 const name=$('profile-name'),avatar=$('profile-avatar'),save=$('profile-save'),remove=$('profile-remove-photo'),file=$('profile-photo'),msg=$('profile-save-message');let chosen=profilePhoto(profile.photo),dirty=false,processing=false;
 function message(text,error=false){msg.textContent=text;msg.dataset.error=String(error)}
 function paintPhoto(){avatar.replaceChildren();if(chosen){const img=document.createElement('img');img.alt='';img.src=chosen;avatar.append(img)}else avatar.textContent=(profile.name||'Account').trim().split(/\s+/).filter(Boolean).slice(0,2).map(n=>n[0]).join('').toUpperCase()||'A';remove.disabled=!chosen}
 name.value=profile.name||'';$('profile-display-name').textContent=profile.name||'Account';$('profile-preview-user').textContent=profile.username?'@'+profile.username.replace(/^@/,''):'Shared account';$('profile-username').value=profile.username||'Not set';$('profile-email').value=profile.email||'Not set';$('profile-phone').value=profile.phone||'Not set';$('profile-admin-panel').hidden=profile.role!=='admin';paintPhoto();
 const history=$('profile-history');history.replaceChildren();for(const item of (profile.history||[]).slice(0,8)){const li=document.createElement('li'),date=new Date(item.created_at);li.textContent=String(item.tool_id||'Tool')+(Number.isNaN(date.valueOf())?'':' · '+date.toLocaleString());history.append(li)}if(!history.children.length){const li=document.createElement('li');li.textContent='No save actions yet.';history.append(li)}
 if(!profile.linked){name.readOnly=true;file.disabled=true;remove.disabled=true;save.disabled=true;message('Connect your existing profile to edit your saved details.');const a=link('Connect existing profile','https://www.softqira.com/central-login');a.className='btn primary';$('profile-form').querySelector('.profile-save-row').append(a)}
 else {file.onchange=async()=>{try{if(!file.files?.[0])return;processing=true;save.disabled=true;chosen=await imageFile(file.files[0]);dirty=true;paintPhoto();message('Photo ready to save.')}catch(e){message(e.message,true)}finally{processing=false;save.disabled=false}};remove.onclick=()=>{chosen=null;dirty=true;file.value='';paintPhoto();message('Photo will be removed when you save.')};$('profile-form').onsubmit=async e=>{e.preventDefault();if(processing||save.disabled)return;save.disabled=true;save.textContent='Saving…';try{const r=await accountRequest('/api/profile',{method:'PATCH',body:JSON.stringify({name:name.value.trim(),...(dirty?{photo:chosen}:{})})});await profileView(r.profile);document.getElementById('profile-save-message').textContent='Profile saved.'}catch(e){message(e.message,true)}finally{save.disabled=false;save.textContent='Save profile'}}}
 if(profile.phone&&profile.phone_verified===false){const notice=document.createElement('section');notice.className='profile-panel profile-security';const copy=document.createElement('div'),heading=document.createElement('h2'),text=document.createElement('p');heading.textContent='Verify your number';text.textContent='Your account is active. Verify your saved phone using WhatsApp whenever you are ready.';copy.append(heading,text);const action=link('Verify number','https://accounts.softqira.com/verify-phone');action.className='btn quiet';notice.append(copy,action);$('profile-content').insertBefore(notice,$('profile-signout').closest('section'));}
 const signout=()=>location.assign('/logout?return=account');$('profile-signout').onclick=signout;const head=$('profile-header-signout');if(head)head.onclick=signout;
 const panel=document.createElement('section');panel.className='profile-panel profile-security';const copy=document.createElement('div'),heading=document.createElement('h2'),p=document.createElement('p');heading.textContent='Password settings';p.textContent='Set or reset your Softqira account password securely.';copy.append(heading,p);const reset=button('Reset password',async()=>{mode='reset';display()});reset.className='btn quiet';panel.append(copy,reset);$('profile-content').insertBefore(panel,$('profile-signout').closest('section'));
}
async function revokeBroker(){if(isBrandedAccount(location.origin))await accountRequest('/api/session/logout',{method:'POST',body:'{}'})}
function setAccountPage(page){
 if(!isBrandedAccount(location.origin)||oauth||consent)return;
 const target=page==='/'?'/':page+location.search;
 if(location.pathname+location.search+location.hash!==target)history.replaceState(history.state,'',target);
}
async function boot({preferExisting=false}={}){
 if(boot.inFlight)return;boot.inFlight=true;
 beginBootstrap();
 try{
  // A profile link from an already authenticated app can reuse the existing HttpOnly
  // broker cookie. /api/profile verifies the live provider session on the server.
  // Never shortcut provider verification after explicit sign-in or during OAuth/return.
  if(preferExisting&&isBrandedAccount(location.origin)&&['/','/profile','/profile/'].includes(location.pathname)&&!oauth&&!consent&&!q.has('return')){
   try{const r=await accountRequest('/api/profile',{signal:AbortSignal.timeout(12000)});if(!r.profile)throw Error('Profile unavailable');setAccountPage('/');await profileView(r.profile);return}
   catch(e){if(e.status!==401)throw e}
  }
  const {data,error}=await auth.getSession();
  if(error&&!(Number(error.status??error.statusCode)===401&&!data?.user))throw Error('Could not check your account session.');
  if(!data?.user||data.user.emailVerified!==true){mode='signin';setAccountPage('/signin');display();return}
  if(isBrandedAccount(location.origin))await establishCentralSession(data);
  if(consent&&q.has('client_id')){
    const {data:client,error:e}=await auth.oauth2.publicClient({query:{client_id:q.get('client_id')}});if(e||!client)throw Error('This sign-in request is invalid or expired.');
    showLoginShell();title.textContent='Continue to '+(client.clientName||client.name||'Softqira app');description.textContent='The requested app will receive your verified account identity, not your password or other app records.';content.replaceChildren();
    content.append(button('Allow access',async()=>{const {error}=await auth.oauth2.consent({accept:true});if(error)throw Error(error.message)},''),button('Deny',async()=>{const {error}=await auth.oauth2.consent({accept:false});if(error)throw Error(error.message)}));return;
  }
  if(oauth){const {error}=await auth.oauth2.continue({selected:true});if(error)throw Error('This login request expired. Go back to the app and try again.');return;}
  if(isBrandedAccount(location.origin)){const target=accountReturn(q.get('return'));if(target){location.replace(target);return}const r=await accountRequest('/api/profile');setAccountPage('/');await profileView(r.profile);return}
  location.replace('https://accounts.softqira.com/');
 }catch(e){showBootstrapError(e,()=>boot({preferExisting}));}
 finally{boot.inFlight=false;}
}
async function logoutEverywhereHere(){
 title.textContent='Signing out';description.textContent='Ending your common Softqira session.';content.replaceChildren();
 await revokeBroker();const result=await auth.signOut();if(result.error)throw Error(result.error.message||'Could not end the central session.');
 const session=await auth.getSession();if(session.error)throw Error('Could not verify sign out. Please retry.');if(session.data?.user)throw Error('Central session is still active. Please retry.');
 const key=q.get('return');location.replace(key==='account'?'https://accounts.softqira.com/signin':accountReturn(key)||accountReturn('main'));
}
async function runLogout(){
 beginBootstrap('Signing out…','Ending your common Softqira session.');
 try{await logoutEverywhereHere()}catch(e){showBootstrapError(e,runLogout,'Sign out incomplete');}
}
if(location.pathname==='/logout')void runLogout();
else void boot({preferExisting:true});
