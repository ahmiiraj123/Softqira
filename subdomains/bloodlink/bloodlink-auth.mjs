const CHECK_EMAIL = 'If you can register with this email, check your inbox for a confirmation link. Already registered? Sign in instead.';

export function bindPublicAuth({auth,form,email,password,name,nameWrap,title,submit,signin,register,notice,hint,redirectTo,onSignedIn,startMode='register',registerLabel='Create account',signInLabel='Sign in'}) {
  let mode, busy=false;
  function message(text='',kind='info') {
    notice.textContent=text;
    notice.dataset.kind=kind;
  }
  function setMode(next) {
    if (busy || !['register','signin'].includes(next)) return;
    mode=next;
    const joining=mode==='register';
    title.textContent=joining?'Create your BloodLink account':'Sign in to BloodLink';
    submit.textContent=joining?registerLabel:signInLabel;
    signin.setAttribute('aria-pressed',String(!joining));
    register.setAttribute('aria-pressed',String(joining));
    password.value='';
    password.autocomplete=joining?'new-password':'current-password';
    password.minLength=joining?12:1;
    if (nameWrap) nameWrap.hidden=!joining;
    if (name) name.required=joining;
    hint.textContent=joining?'Use a unique password with at least 12 characters. Confirm your email before signing in.':'Use the email and password you registered with.';
    message();
  }
  async function submitForm(event) {
    event?.preventDefault();
    if (busy) return;
    const joining=mode==='register';
    const address=email.value.trim().toLowerCase();
    const secret=password.value;
    if (!address || !secret) {message('Enter your email and password.','error');return;}
    if (joining && secret.length<12) {message('Use at least 12 characters for your new password.','error');return;}
    if (joining && name && !name.value.trim()) {message('Enter your name.','error');return;}
    busy=true;
    for (const control of [submit,signin,register]) control.disabled=true;
    form.setAttribute('aria-busy','true');
    submit.textContent=joining?'Submitting…':'Signing in…';
    message();
    let checkInbox=false;
    try {
      const result=joining
        ? await auth.signUp({email:address,password:secret,options:{emailRedirectTo:redirectTo,...(name?{data:{display_name:name.value.trim()}}:{})}})
        : await auth.signInWithPassword({email:address,password:secret});
      const error=result.error;
      if (joining && (['user_already_exists','email_exists'].includes(error?.code) || (!error && !result.data?.session))) {
        checkInbox=true;
      } else if (error) {
        if (error.status===429 || ['over_email_send_rate_limit','over_request_rate_limit'].includes(error.code)) message('Too many attempts. Please wait and try again.','error');
        else if (error.code==='email_not_confirmed') message('Confirm your email before signing in. Check your inbox and spam folder.','error');
        else if (!joining && error.code==='invalid_credentials') message('Email or password isn’t correct. Please try again.','error');
        else if (joining && error.code==='weak_password') message('Choose a stronger, unique password.','error');
        else message(joining?'Couldn’t complete sign-up. Please try again later.':'Couldn’t sign in. Please try again later.','error');
      } else {
        password.value='';
        await onSignedIn(result.data);
      }
    } catch {
      message('Couldn’t finish this request. Check your connection and try again.','error');
    } finally {
      busy=false;
      for (const control of [submit,signin,register]) control.disabled=false;
      form.removeAttribute('aria-busy');
      submit.textContent=joining?registerLabel:signInLabel;
    }
    if (checkInbox) {
      setMode('signin');
      message(CHECK_EMAIL,'info');
      password.focus();
    }
  }
  form.onsubmit=submitForm;
  signin.onclick=()=>setMode('signin');
  register.onclick=()=>setMode('register');
  setMode(startMode==='signin'?'signin':'register');
  return {setMode,submit:submitForm};
}

export function bindPasswordReset({auth,request,change,email,password,confirm,status,help,redirectTo}) {
  let recovery=false, busy=false;
  const tell=(text,kind='info')=>{status.textContent=text;status.dataset.kind=kind;};
  const useRecovery=()=>{
    recovery=true;
    request.hidden=true;
    change.hidden=false;
    help.textContent='Choose a unique password with at least 12 characters.';
  };
  auth.onAuthStateChange((event,session)=>{
    if (event==='PASSWORD_RECOVERY' && session) useRecovery();
  });
  async function run(form,action) {
    if (busy) return;
    busy=true;
    const button=form.querySelector('button');
    button.disabled=true;
    try {await action();} catch {tell('Couldn’t complete this request. Please try again.','error');}
    finally {busy=false;button.disabled=false;}
  }
  request.onsubmit=e=>{
    e.preventDefault();
    if (recovery) return;
    void run(request,async()=>{
      const {error}=await auth.resetPasswordForEmail(email.value.trim().toLowerCase(),{redirectTo});
      if(error?.status===429) tell('Too many requests. Wait before requesting another link.','error');
      else if(error && !['user_not_found','email_not_confirmed'].includes(error.code)) tell('Couldn’t request a reset link right now. Try again later.','error');
      else tell('If this address can receive a reset link, check your inbox and spam folder.');
    });
  };
  change.onsubmit=e=>{
    e.preventDefault();
    if(!recovery) return;
    if(password.value.length<12 || password.value!==confirm.value) {tell('Use at least 12 characters and enter the same password twice.','error');return;}
    void run(change,async()=>{
      const {error}=await auth.updateUser({password:password.value});
      if(error){tell('Couldn’t change the password. Try a different password or request a fresh link.','error');return;}
      recovery=false;password.value='';confirm.value='';change.hidden=true;
      help.textContent='Your password has been changed. Go back to sign in.';
      tell('Password changed.');
      await auth.signOut();
    });
  };
}
