'use strict';
(() => {
 const legacyCanonical='https://ahmiiraj123.github.io/Schools/account.html';
 const cloudCanonical='https://schools-workspace-live.pages.dev/account';
 const softqiraCanonical='https://schools.softqira.com/account';
 const current=location.origin+location.pathname;
 const canonical=current===legacyCanonical?legacyCanonical:(current===cloudCanonical||current===cloudCanonical+'.html'?cloudCanonical:(current===softqiraCanonical||current===softqiraCanonical+'.html'?softqiraCanonical:''));
 const expectedOrigin="https://rjtqpzdybheyvbobelml.supabase.co";
 if(!canonical)return;
 const originalHash=location.hash, hasQuery=!!location.search;
 // Do not parse token-like query parameters: Pages logs requests, but HTTP never includes fragments.
 if(originalHash||hasQuery||current!==canonical){
  try{history.replaceState(null,'',canonical)}catch{location.replace(canonical);return;}
 }
 const $=id=>document.getElementById(id), recovery=$('recovery-form'), setPassword=$('password-form'), status=$('account-status');
 const c=window.SCHOOLS_PILOT??{};
 const ready=c.url===expectedOrigin&&/^sb_publishable_[A-Za-z0-9_-]+$/.test(c.key??'');
 const genericReset='If that address can receive a Schools reset email, a link will be sent. Check your inbox and spam folder.';
 const genericToken='That password link is invalid or expired. Request a new reset link or ask your school administrator for a fresh invitation.';
 let bearer='', hashToken='', kind='', providerSessionVerified=false, busy=false, finished=false;
 const unique=(q,name)=>q.getAll(name).length===1?q.get(name):'';
 const jwtShape=/^[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}$/;
 if(!hasQuery&&originalHash.length>1&&originalHash.length<=12000){
  const q=new URLSearchParams(originalHash.slice(1)), type=unique(q,'type');
  const token=unique(q,'access_token'), digest=unique(q,'token_hash'), expiry=unique(q,'expires_at');
  if((type==='invite'||type==='recovery'||(type==='magiclink'&&canonical===cloudCanonical))&&!q.has('error')&&!q.has('error_code')&&!(q.has('access_token')&&q.has('token_hash'))&&(!expiry||/^\d{9,12}$/.test(expiry)&&Number(expiry)*1000>Date.now())){
   if(token&&token.length<=10000&&jwtShape.test(token)){bearer=token;kind=type}
   else if(digest&&/^[A-Za-z0-9_-]{12,256}$/.test(digest)){hashToken=digest;kind=type}
  }
 }
 const announce=(text)=>{status.textContent=text;};
 const lost=()=>{kind='';bearer='';hashToken='';providerSessionVerified=false;setPassword.reset();setPassword.hidden=true;recovery.hidden=false;$('account-title').textContent='Password help';$('account-description').textContent='Request a reset link for your existing Schools account.';announce(genericToken);};
 async function auth(path,{method='GET',body,session=''}={}){
  const headers={apikey:c.key};
  if(body!==undefined)headers['Content-Type']='application/json';
  if(session)headers.Authorization='Bearer '+session;
  const r=await fetch(expectedOrigin+'/auth/v1/'+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body),cache:'no-store',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(10000)});
  let data=null;try{data=await r.json()}catch{}
  return {ok:r.ok,status:r.status,data};
 }
 if(!ready){announce('Password help is not configured for this workspace. Contact your school administrator.');return;}
 if(kind==='magiclink'){
  $('account-title').textContent='Open your school invitation';
  $('account-description').textContent='Checking the private invitation link…';
  void (async()=>{
   try{
    if(hashToken){
     const result=await auth('verify',{method:'POST',body:{token_hash:hashToken,type:'magiclink'}});
     if(!result.ok||!jwtShape.test(result.data?.access_token??'')||result.data.access_token.length>10000){lost();return;}
     bearer=result.data.access_token;hashToken='';
    }
    const checked=await auth('user',{session:bearer});
    if(!checked.ok||typeof checked.data?.id!=='string'){lost();return;}
    const token=bearer;finished=true;bearer='';kind='';
    $('account-description').textContent='Sign in with your existing Schools account, then accept the invitation in the workspace.';
    const go=document.createElement('a');go.href='/app';go.textContent='Open Schools sign-in';go.className='action';status.replaceChildren(go);
    try{await auth('logout?scope=local',{method:'POST',session:token});}catch{}
   }catch{lost();}
  })();
  return;
 }
 if(kind){
  setPassword.hidden=false;
  $('account-title').textContent=kind==='invite'?'Set your Schools password':'Choose a new password';
  $('account-description').textContent='Save a new password for the account linked to this private email. You will be asked to sign in again afterwards.';
 }else{
  recovery.hidden=false;
  if(originalHash||hasQuery)announce(genericToken);
 }
 recovery.addEventListener('submit',async e=>{
  e.preventDefault();if(busy||finished||recovery.hidden||!ready)return;
  const email=$('account-email');
  if(!email.checkValidity()){email.reportValidity();return;}
  busy=true;const button=recovery.querySelector('button');button.disabled=true;announce('Requesting a reset link…');
  try{
   await auth('recover?redirect_to='+encodeURIComponent(canonical===softqiraCanonical?cloudCanonical:canonical),{method:'POST',body:{email:email.value.trim()}});
   // Account existence and all provider outcomes deliberately get the same public response.
   recovery.reset();announce(genericReset);
  }catch{announce('The password service could not be reached. Try again shortly.');}
  finally{busy=false;button.disabled=false;}
 });
 setPassword.addEventListener('submit',async e=>{
  e.preventDefault();
  if(busy||finished||setPassword.hidden||!ready||!kind||(!bearer&&!hashToken))return;
  const password=$('account-password'), confirmation=$('account-confirm');
  if(!setPassword.reportValidity())return;
  const raw=password.value;
  if(new TextEncoder().encode(raw).length>72){announce('That password is too long in bytes. Try a shorter password.');return;}
  if(raw!==confirmation.value){announce('The passwords do not match.');confirmation.focus();return}
  busy=true;const button=setPassword.querySelector('button');button.disabled=true;announce('Verifying the private link…');
  try{
   if(hashToken){
    const checked=await auth('verify',{method:'POST',body:{token_hash:hashToken,type:kind}});
    if(!checked.ok||!jwtShape.test(checked.data?.access_token??'')||(checked.data.access_token.length>10000)){lost();return}
    bearer=checked.data.access_token;hashToken='';providerSessionVerified=false;
   }
   if(!providerSessionVerified){
    const verified=await auth('user',{session:bearer});
    if(!verified.ok){
     if(verified.status===401||verified.status===403){lost();return;}
     announce('Could not verify the link right now. Please try again.');return;
    }
    if(typeof verified.data?.id!=='string'||!verified.data.id){lost();return;}
    providerSessionVerified=true;
   }
   announce('Saving your new password…');
   const saved=await auth('user',{method:'PUT',session:bearer,body:{password:raw}});
   if(!saved.ok){
    if(saved.status===401){lost();return;}
    announce('Could not save that password. Try a different password, or ask your school administrator for a new private link.');return;
   }
   const token=bearer;finished=true;bearer='';hashToken='';kind='';providerSessionVerified=false;
   setPassword.reset();setPassword.hidden=true;
   $('account-title').textContent='Password saved';
   $('account-description').textContent='Sign in to Schools with your new password.';
   announce('Your password was saved.');
   try{await auth('logout?scope=global',{method:'POST',session:token});}catch{}
  }catch{announce('The password service could not be reached. Try again shortly.');}
  finally{busy=false;button.disabled=false;password.value='';confirmation.value='';}
 });
 window.addEventListener('pagehide',()=>{bearer='';hashToken='';kind='';providerSessionVerified=false;setPassword.reset();recovery.reset();if(!finished&&originalHash)setPassword.hidden=true;});
})();