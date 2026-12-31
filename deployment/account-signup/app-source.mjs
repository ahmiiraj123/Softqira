import {createAuthClient} from '@neon/auth';
import {loadAccountBrand} from '../../accounts-source/brand-client.mjs';
void loadAccountBrand();
const auth=createAuthClient('https://ep-spring-star-bhp21vck.neonauth.c-10.eu-central-1.aws.neon.tech/neondb/auth');
const $=s=>document.getElementById(s);
let details,registrationToken,submitted=false,phoneToken;
const returns=new Set(['main','links','tools','hisab','kamyti','games','admin']);
const returnTo=new URLSearchParams(location.search).get('return');
const resume=new URLSearchParams(location.search).get('resume')==='1';
const params=new URLSearchParams();if(returns.has(returnTo))params.set('return',returnTo);if(resume)params.set('resume','1');const suffix=params.size?'?'+params.toString():'';
const canonical=location.origin==='https://accounts.softqira.com';
const signin='https://accounts.softqira.com/sign-in'+(resume?'?signup_resume=1':suffix);
for(const id of ['signup-signin','signup-other-signin']){const button=$(id);if(button)button.onclick=()=>location.assign(signin)}
const isProfile=['/profile','/profile/','/verify-phone','/verify-phone/'].includes(location.pathname);
function message(v,error=false){$('status').textContent=v||'';$('status').classList.toggle('error',error)}
function stage(id,title,subtitle,num){$('signup-signin').hidden=id==='profile-view'||id==='profile-login';for(const x of ['details','verify-email','complete','profile-login','profile-view'])$(x).hidden=x!==id;for(let i=1;i<=3;i++)i===num?$('s'+i).setAttribute('aria-current','step'):$('s'+i).removeAttribute('aria-current');$('heading').textContent=title;$('subtitle').textContent=subtitle;}
async function endpoint(path,body,token){const r=await fetch(canonical?path.replace(/^\/api\//,'/api/signup/'):path,{method:'POST',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify(body),cache:'no-store',signal:AbortSignal.timeout(35000)});const d=await r.json();if(!r.ok)throw Error(d.error||'Try again shortly.');return d}
function run(form,fn){form.onsubmit=async e=>{e.preventDefault();const button=form.querySelector('button');if(button.disabled)return;button.disabled=true;message('');try{await fn(Object.fromEntries(new FormData(form)))}catch(e){message(e.message||'Try again shortly.',true)}finally{button.disabled=false}}}
run($('details'),async v=>{details={name:v.name.trim(),email:v.email.trim().toLowerCase(),username:v.username.trim().toLowerCase(),phone:v.phone,password:v.password};const d=await endpoint('/api/start',{email:details.email,username:details.username,phone:details.phone});registrationToken=d.token;
 if(!submitted){let r=await auth.signUp.email({name:details.name,email:details.email,password:details.password});if(r.error)throw Error(r.error.message||'Account could not be created.');submitted=true;}stage('verify-email','Verify your email','Enter the code from your Softqira verification email.',2);message('Your phone number will be saved with verification pending.')});
run($('verify-email'),async v=>{let r=await auth.emailOtp.verifyEmail({email:details.email,otp:v.otp});if(r.error)throw Error(r.error.message||'Email could not be verified.');stage('complete','Complete your account','Your email is verified.',3);message('Phone verification can be done later.');await finish()});
async function finish(){const button=$('finish');button.disabled=true;try{let ses=await auth.getSession();if(!ses.data?.session?.token||ses.data?.user?.emailVerified!==true||ses.data?.user?.email?.toLowerCase()!==details.email){const r=await auth.signIn.email({email:details.email,password:details.password});if(r.error)throw Error(r.error.message||'Could not sign in.');ses=await auth.getSession()}const data=ses.data;if(data?.user?.emailVerified!==true||!data?.session?.token||!data.session.id)throw Error('Verify your email and sign in first.');await endpoint('/api/complete',{token:registrationToken,sessionId:data.session.id},data.session.token);details.password='';message('Account created. Phone verification is pending.');location.replace((canonical?'/verify-phone':'/profile')+suffix)}catch(e){message(e.message||'Try again shortly.',true)}finally{button.disabled=false}}
$('finish').onclick=finish;
async function session(){const {data}=await auth.getSession();if(!data?.user?.emailVerified||!data.session?.token||!data.session?.id)throw Error('Sign in to your Softqira account.');return data}
async function phoneRequest(path,body={}){const data=await session();return endpoint('/api/phone/'+path,{...body,sessionId:data.session.id},data.session.token)}
async function loadProfile(){try{const data=await session();const st=await phoneRequest('status');stage('profile-view','Your Softqira account','Manage your verified contact details.',3);$('profile-name').textContent=data.user.name||'Your account';$('profile-email').textContent=data.user.email||'';$('saved-phone').textContent=st.phone||'No phone number saved.';$('phone-confirmed').hidden=!st.verified;$('phone-reminder').hidden=st.verified||!st.canVerify;if(!st.phone)message('No phone number is saved.');}catch(e){stage('profile-login','Sign in to your account','Verify your saved phone number after signing in.',3);message(e.message,true)}}
run($('profile-login'),async v=>{const r=await auth.signIn.email({email:v.email,password:v.password});if(r.error)throw Error(r.error.message||'Could not sign in.');await loadProfile()});
$('send-phone').onclick=async()=>{const b=$('send-phone');b.disabled=true;try{const st=await phoneRequest('send',{consent:true});if(st.alreadyVerified){await loadProfile();return}phoneToken=st.token;$('deferred-verify').hidden=false;message('WhatsApp code requested. It expires in five minutes.')}catch(e){message(e.message,true)}finally{b.disabled=false}};
run($('deferred-verify'),async v=>{if(!phoneToken)throw Error('Request a new code.');await phoneRequest('verify',{token:phoneToken,otp:v.otp});$('deferred-verify').hidden=true;phoneToken=null;await loadProfile();message('Your phone number is verified.')});
$('continue-account').onclick=()=>location.assign(signin);
if(isProfile){$('details').hidden=true;void loadProfile()}
