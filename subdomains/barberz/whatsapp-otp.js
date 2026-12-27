/* Barberz WhatsApp verification. No gateway URL/key or OTP is persisted in the browser. */
(function(global){
"use strict";
const normalize=raw=>{
  if(typeof raw!=="string"||raw.length>32||!/^[+0-9 ()-]+$/.test(raw))return "";
  let n=raw.replace(/\D/g,"");
  if(/^07\d{9}$/.test(n))n="44"+n.slice(1);
  else if(/^00447\d{9}$/.test(n))n=n.slice(2);
  return /^447\d{9}$/.test(n)?n:"";
};
async function request(config,body,timeout=14000){
  const controller=new AbortController(), timer=setTimeout(()=>controller.abort(),timeout);
  try{
    let auth=null;
    if(body.action==="record"){
      const session=await Promise.race([config.db.auth.getSession(),new Promise(resolve=>setTimeout(()=>resolve(null),2000))]);
      auth=session?.data?.session?.access_token||null;
    }
    const response=await fetch(config.url+"/functions/v1/whatsapp-otp",{
      method:"POST",headers:{"Content-Type":"application/json",apikey:config.key,...(auth?{Authorization:"Bearer "+auth}:{})},
      body:JSON.stringify(body),signal:controller.signal,cache:"no-store"
    });
    const data=await response.json();
    return data&&typeof data==="object"?data:{ok:false,code:"unavailable"};
  }catch{return {ok:false,code:"unavailable"}}
  finally{clearTimeout(timer)}
}
const messages={
  invalid_phone:"Enter a valid UK mobile number, such as 07 followed by 9 digits.",
  fictional_phone:"This is a fictional UK number. No WhatsApp message will be sent.",
  invalid_otp:"Enter the 6-digit code.",
  wrong_code:"Incorrect code. Check the WhatsApp message and try again.",
  expired:"This code has expired or was already used. Request a new code.",
  too_many_attempts:"Too many attempts. Wait before requesting and verifying a new code.",
  cooldown:"Please wait before requesting another code.",
  rate_limited:"Too many requests. Please try again later.",
  send_failed:"The code could not be sent. Check your WhatsApp number and try again.",
  unavailable:"Verification unavailable. You can continue with your booking without verification."
};
function mount(input,config){
  if(!input)return null;
  const panel=document.createElement("section");
  panel.className="bz-otp";
  panel.setAttribute("aria-label","WhatsApp phone verification");
  panel.innerHTML='<div class="bz-otp-title"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.6a9 9 0 0 1-13.5 7.8L3 21l1.5-4.4A9 9 0 1 1 21 11.6Z"/><path d="m8 11 3 3 5-5"/></svg><strong>Verify with WhatsApp</strong></div><p class="bz-otp-message" role="status" aria-live="polite">Checking verification availability…</p><button class="bz-otp-send" type="button" disabled>Send code</button><div class="bz-otp-code" hidden><label>6-digit verification code<input type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="000000" aria-label="6-digit WhatsApp verification code"></label><button class="bz-otp-verify" type="button">Verify</button></div><button type="button" class="bz-otp-retry" hidden>Retry verification</button>';
  const host=input.closest(".field")||input;
  host.insertAdjacentElement("afterend",panel);
  const send=panel.querySelector(".bz-otp-send"), verify=panel.querySelector(".bz-otp-verify"),
    codeRow=panel.querySelector(".bz-otp-code"), code=codeRow.querySelector("input"),
    message=panel.querySelector(".bz-otp-message"), retry=panel.querySelector(".bz-otp-retry");
  let availability="checking", version=0, busy=false, sent=false, verified=null, cooldownUntil=0, expires=0, locked=false;
  let phone=normalize(input.value), text="Checking verification availability…", tone="", timer=null;
  const status=(value,kind="")=>{text=value;tone=kind;draw()};
  function draw(){
    const now=Date.now(), left=Math.max(0,Math.ceil((cooldownUntil-now)/1000));
    if(verified&&verified.expires<=now){verified=null;sent=false;text="Verification expired. Send a new code.";tone="error"}
    if(sent&&expires&&expires<=now&&!verified){sent=false;locked=false;text=messages.expired;tone="error"}
    panel.dataset.state=verified?"verified":availability==="unavailable"?"unavailable":tone||availability;
    if(message.textContent!==text)message.textContent=text;
    send.hidden=availability==="unavailable"||!!verified;
    send.disabled=availability!=="available"||busy||left>0;
    send.textContent=busy&&!sent?"Sending…":left?"Resend in "+left+"s":sent||expires?"Resend code":"Send code";
    retry.hidden=availability!=="unavailable";
    retry.disabled=busy;
    codeRow.hidden=availability!=="available"||!sent||!!verified;
    verify.disabled=busy||locked;
    verify.textContent=busy&&sent?"Please wait…":"Verify";
    code.disabled=busy||locked;
    if(!panel.isConnected&&timer!==null){clearInterval(timer);timer=null}
  }
  function changed(){
    const next=normalize(input.value);
    if(next===phone)return;
    phone=next;version++;busy=false;sent=false;verified=null;locked=false;cooldownUntil=0;expires=0;code.value="";
    status(availability==="unavailable"?messages.unavailable:availability==="checking"?"Checking verification availability…":"A code will be sent to your mobile on WhatsApp.");
  }
  input.addEventListener("input",changed);
  code.addEventListener("input",()=>{code.value=code.value.replace(/\D/g,"").slice(0,6)});
  code.addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();if(!verify.disabled)verify.click()}});
  async function probe(){
    availability="checking";status("Checking verification availability…");
    const result=await request(config,{action:"status"},8000);
    availability=result.ok&&result.available===true?"available":"unavailable";
    const updates=input.form?.querySelector?.("[data-wa-updates]");if(updates){const allow=availability==="available"&&result.notificationsAvailable===true;updates.hidden=!allow;const choice=updates.querySelector("input");if(choice){choice.disabled=!allow;if(!allow)choice.checked=false;}}
    status(availability==="available"?"A code will be sent to your mobile on WhatsApp.":messages.unavailable,availability==="unavailable"?"unavailable":"");
    return availability==="available";
  }
  retry.onclick=()=>{void probe()};
  send.onclick=async()=>{
    changed();if(availability!=="available"||busy||Date.now()<cooldownUntil)return;
    if(!phone){status(messages.invalid_phone,"error");input.focus();return}
    const run=version;busy=true;locked=false;draw();
    const result=await request(config,{action:"send",phone});
    if(run!==version)return;busy=false;
    if(result.ok){
      sent=true;expires=Date.now()+Math.max(1,Math.min(300,Number(result.expiresIn)||300))*1000;
      cooldownUntil=Date.now()+Math.max(60,Number(result.retryAfter)||60)*1000;
      code.value="";status("Code sent. Enter the 6-digit code from WhatsApp.","success");code.focus();return;
    }
    if(result.code==="unavailable"){availability="unavailable";status(messages.unavailable,"unavailable");return}
    if(result.retryAfter)cooldownUntil=Date.now()+Math.min(3600,Math.max(1,Number(result.retryAfter)||60))*1000;
    if(result.code==="cooldown"){sent=true;expires=Date.now()+300000}
    status(messages[result.code]||messages.send_failed,"error");
  };
  verify.onclick=async()=>{
    changed();if(availability!=="available"||busy||!sent||locked)return;
    const otp=code.value.trim();
    if(!/^\d{6}$/.test(otp)){status(messages.invalid_otp,"error");code.focus();return}
    const run=version;busy=true;draw();
    const result=await request(config,{action:"verify",phone,otp});
    if(run!==version)return;busy=false;code.value="";
    if(result.ok&&result.verified===true&&typeof result.receipt==="string"){
      verified={phone,receipt:result.receipt,expires:Date.now()+600000};sent=false;
      status("Phone verified. You can confirm your booking.","success");return;
    }
    if(result.code==="unavailable"){availability="unavailable";status(messages.unavailable,"unavailable");return}
    if(result.code==="expired"){sent=false;expires=Date.now()}
    if(result.code==="too_many_attempts"){locked=true;sent=false;expires=Date.now();cooldownUntil=Math.max(cooldownUntil,Date.now()+Math.min(3600,Math.max(1,Number(result.retryAfter)||300))*1000)}
    const hint=result.code==="wrong_code"&&Number.isInteger(result.attemptsLeft)?" "+result.attemptsLeft+" attempts left.":"";
    status((messages[result.code]||messages.wrong_code)+hint,"error");
  };
  function gate(){
    changed();draw();
    if(availability==="unavailable")return true;
    if(availability==="checking"){status("Checking verification availability. Please try again in a moment.");return false}
    if(verified&&verified.phone===phone&&verified.expires>Date.now())return true;
    status(phone?"Verify your mobile number with WhatsApp before continuing.":messages.invalid_phone,"error");
    panel.scrollIntoView({block:"nearest",behavior:"smooth"});if(!phone)input.focus();return false;
  }
  const ready=probe();timer=setInterval(draw,1000);
  return {ready,gate,receipt:()=>{changed();return verified&&verified.phone===phone&&verified.expires>Date.now()?verified.receipt:null},expires:()=>verified?.expires||0,unavailable:()=>availability==="unavailable",reset:()=>{version++;phone=normalize(input.value);busy=false;sent=false;verified=null;locked=false;expires=0;cooldownUntil=0;code.value="";status(availability==="unavailable"?messages.unavailable:availability==="checking"?"Checking verification availability…":"A code will be sent to your mobile on WhatsApp.")}};
}
async function record(config,receipt,bookingId,guestProof,bookingUpdates=false){
  if(!receipt||!bookingId)return false;
  const result=await request(config,{action:"record",receipt,bookingId,guestProof:guestProof||null,bookingUpdates:bookingUpdates===true},9000);
  return result.ok===true&&result.verified===true;
}
global.BZWhatsAppOTP={normalize,mount,record};
})(window);
