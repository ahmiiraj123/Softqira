import {createAuthClient} from '@neon/auth';
const auth=createAuthClient(__AUTH_ISSUER__);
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
function display(){content.replaceChildren();const titles={signup:'Create your account',verify:'Verify your email',signin:'Welcome back',code:'Sign in with email code',otp:'Enter your sign-in code',reset:'Set or reset password','reset-code':'Choose a new password'};title.textContent=titles[mode]||titles.signin;description.textContent=codeMode()?'Enter the six-digit code sent to your email.':'One verified account for your Softqira apps.';
 const form=document.createElement('form');
 if(mode==='signup')field(form,'Name','name','text','name');
 if(!codeMode())field(form,'Email','email','email','email');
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
     const {data,error}=await auth.signIn.email({email:v.email,password:v.password});if(error){if(error.code==='EMAIL_NOT_VERIFIED'){pendingEmail=v.email;mode='verify';display();show('Verify your email to sign in.');return;}throw Error(error.message)}if(!data?.redirect)await boot();
   }
 });};
 if(codeMode())content.append(button('Resend code',async()=>{const {error}=await auth.emailOtp.sendVerificationOtp({email:pendingEmail,type:codeType()});if(error)throw Error(error.message);show('Verification code requested.');}));
 if(mode==='signin')content.append(button('Sign in with email code',async()=>{mode='code';display()}),button('Set or reset password',async()=>{mode='reset';display()}),button('Create an account',async()=>{mode='signup';display()}));
 else content.append(button('Return to sign in',async()=>{pendingEmail='';mode='signin';display()}));
}
async function boot(){
 const {data,error}=await auth.getSession();if(error||!data?.user||data.user.emailVerified!==true){display();return}
 if(consent&&q.has('client_id')){
   const {data:client,error:e}=await auth.oauth2.publicClient({query:{client_id:q.get('client_id')}});if(e||!client)throw Error('This sign-in request is invalid or expired.');
   title.textContent='Continue to '+(client.clientName||client.name||'Softqira app');description.textContent='The requested app will receive your verified account identity, not your password or other app records.';content.replaceChildren();
   content.append(button('Allow access',async()=>{const {error}=await auth.oauth2.consent({accept:true});if(error)throw Error(error.message)},''),button('Deny',async()=>{const {error}=await auth.oauth2.consent({accept:false});if(error)throw Error(error.message)}));return;
 }
 if(oauth){const {error}=await auth.oauth2.continue({selected:true});if(error)throw Error('This login request expired. Go back to the app and try again.');return;}
 title.textContent='Your Softqira account';description.textContent=data.user.email;content.replaceChildren();
 const note=document.createElement('p');note.textContent='Your email is verified. Connected apps require their own account linking once.';content.append(note,button('Sign out',async()=>{await auth.signOut();mode='signin';display()}));
}
async function logoutEverywhereHere(){
 title.textContent='Signing out';description.textContent='Ending your common Softqira session.';content.replaceChildren();
 const result=await auth.signOut();if(result.error)throw Error(result.error.message||'Could not end the central session.');
 const session=await auth.getSession();if(session.data?.user)throw Error('Central session is still active. Please retry.');
 const returns={main:'https://www.softqira.com/',tools:'https://www.softqira.com/tools/',admin:'https://admin.softqira.com/',kamyti:'https://kamyti.softqira.com/',hisab:'https://hisab.softqira.com/','hisab-domain':'https://hisab.softqira.com/'};
 const key=q.get('return');location.replace(Object.hasOwn(returns,key)?returns[key]:returns.main);
}
if(location.pathname==='/logout'){logoutEverywhereHere().catch(e=>{title.textContent='Sign out incomplete';description.textContent=e.message;content.replaceChildren(button('Retry sign out',logoutEverywhereHere));});}
else boot().catch(e=>{display();show(e.message||'Could not access account service.')});
