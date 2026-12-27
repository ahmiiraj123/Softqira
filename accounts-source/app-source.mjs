import {createAuthClient} from '@neon/auth';
const auth=createAuthClient(__AUTH_ISSUER__);
const q=new URLSearchParams(location.search),oauth=q.has('client_id')&&q.has('redirect_uri'),consent=location.pathname==='/consent';
const title=document.getElementById('title'),description=document.getElementById('description'),content=document.getElementById('content'),status=document.getElementById('status');
let mode='signin',pendingEmail='';
function show(message){status.textContent=message||''}
function button(label,fn,style='secondary'){
 const b=document.createElement('button');b.type='button';b.className=style;b.textContent=label;b.onclick=()=>busy(b,fn);return b;
}
async function busy(b,fn){b.disabled=true;show('');try{await fn()}catch(e){show(e.message||'Could not complete the request. Please try again.')}finally{b.disabled=false}}
function field(form,label,name,type='text',autocomplete='off'){
 const l=document.createElement('label');l.textContent=label;
 const i=document.createElement('input');i.name=name;i.type=type;i.autocomplete=autocomplete;i.required=true;if(type==='email')i.maxLength=254;if(type==='password')i.maxLength=128;if(name==='otp'){i.inputMode='numeric';i.maxLength=6;i.pattern='[0-9]{6}'};l.append(i);form.append(l);return i;
}
function display(){content.replaceChildren();title.textContent=mode==='signup'?'Create your account':mode==='verify'?'Verify your email':'Welcome back';description.textContent=mode==='verify'?'Enter the six-digit code sent to your email.':'One verified account for your Softqira apps.';
 const form=document.createElement('form');
 if(mode==='signup')field(form,'Name','name','text','name');
 if(mode!=='verify'){field(form,'Email','email','email','email');field(form,'Password','password','password',mode==='signup'?'new-password':'current-password');}
 else field(form,'Verification code','otp','text','one-time-code');
 const submit=document.createElement('button');submit.type='submit';submit.textContent=mode==='signup'?'Create account':mode==='verify'?'Verify email':'Sign in';form.append(submit);content.append(form);
 form.onsubmit=e=>{e.preventDefault();const v=Object.fromEntries(new FormData(form));void busy(submit,async()=>{
   if(mode==='signup'){
     const {error}=await auth.signUp.email({email:v.email,password:v.password,name:v.name});if(error)throw Error(error.message);pendingEmail=v.email;mode='verify';display();show('Check your email for the verification code.');
   }else if(mode==='verify'){
     const {error}=await auth.emailOtp.verifyEmail({email:pendingEmail,otp:v.otp});if(error)throw Error(error.message);mode='signin';display();show('Email verified. Sign in to continue.');
   }else{
     const {data,error}=await auth.signIn.email({email:v.email,password:v.password});if(error){if(error.code==='EMAIL_NOT_VERIFIED'){pendingEmail=v.email;mode='verify';display();show('Verify your email to sign in.');return;}throw Error(error.message)}if(!data?.redirect)await boot();
   }
 });};
 if(mode==='verify')content.append(button('Resend code',async()=>{const {error}=await auth.emailOtp.sendVerificationOtp({email:pendingEmail,type:'email-verification'});if(error)throw Error(error.message);show('Verification code requested.');}));
 content.append(button(mode==='signin'?'Create an account':'Return to sign in',async()=>{mode=mode==='signin'?'signup':'signin';display()}));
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
boot().catch(e=>{display();show(e.message||'Could not access account service.')});
