(()=>{
"use strict";
const $=id=>document.getElementById(id);
const root="https://rbaavcndlqzlykjpvgut.supabase.co", anon="sb_publishable_SeUI225CxxQmNl_rxq0U6g_zv2kg3df";
if(!window.supabase){$("retry").hidden=false;$("retry").onclick=()=>location.reload();$("badge").textContent="Connection unavailable";$("description").textContent="Reload this page or ask a member of staff to check you in.";return}
function deadline(p,ms=12000){let timer;return Promise.race([p,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error("Connection timed out. Please retry.")),ms)})]).finally(()=>clearTimeout(timer))}
const db=window.supabase.createClient(root,anon);
const otpConfig={url:root,key:anon,db};
let otp=null,accountIdentity=null;
window.BZBookingPush?.setPermissionClient(db);
const sessionKey="bz-walkin-key-v1", doneKey="bz-walkin-submitted-v1", intentKey="bz-walkin-link-v1";
const valid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const active=["waiting","called","serving"];
const reminderKey="bz-owned-active-reminder-v1";
let draft=null,firstFlow=true;
let bookingDetail=null,shopId=null,servicesBusy=false,serviceRevision=0,pushAfterServices=false;
let key=null,record=null,viewer=null,otherBooking=null,mode="login",ready=false,failure=false,busy=false,linkBusy=false,revision=0,offered="";
function get(k){try{return localStorage.getItem(k)}catch{return null}}
function set(k,v){try{if(v===null)localStorage.removeItem(k);else localStorage.setItem(k,v)}catch{}}
function useKey(){
 const saved=get(sessionKey);
 if(valid.test(saved||""))key=saved;
 else if(!key){key=crypto.randomUUID();set(sessionKey,key)}
 return key;
}
function renewKey(previous){
 const shared=get(sessionKey);
 if(valid.test(shared||"")&&shared!==previous){key=shared;return key}
 key=crypto.randomUUID();
 set(sessionKey,key);
 if(get(doneKey)===previous)set(doneKey,null);
 if(get(intentKey)===previous)set(intentKey,null);
 return key;
}
function close(id){if($(id).open)$(id).close()}
function ticket(n){return "B"+String(Number(n)).padStart(3,"0")}
function prepared(){return "W-"+useKey().slice(0,4).toUpperCase()}
function reveal(id,on){$(id).hidden=!on}
const canChoose=()=>Boolean(record&&['waiting','called'].includes(record.status)&&bookingDetail&&!bookingDetail.service_ids?.length);
function paint(){window.BZPresence?.customer(db,$('presenceSlot'),record&&active.includes(record.status)?record.appointment_id:null,record&&!record.linked?key:null);
 $("badge").classList.toggle("done",Boolean(record&&active.includes(record.status)));
 reveal("details",ready&&!failure&&!record&&!otherBooking);
 reveal("retry",failure);
 reveal("chooseServices",!failure&&(!!draft||canChoose()));
 reveal("serviceSummary",Boolean(bookingDetail?.service_ids?.length));
 $("serviceSummary").textContent=bookingDetail?.service_ids?.length?bookingDetail.service_summary||"Services saved":"";
 if(!canChoose()&&!draft&&!servicesBusy)close("serviceDialog");
 reveal("activeLink",Boolean(otherBooking||record));
 reveal("newVisit",Boolean(record&&!active.includes(record.status)));
 const reward=Boolean(record&&!["cancelled","no_show"].includes(record.status));
 reveal("loyalty",reward);reveal("accountActions",reward&&!record?.linked);
 if(ready&&!failure){
  $("ticketLabel").textContent=record||otherBooking?"Your booking number":"Check-in reference";
  $("number").textContent=record?ticket(record.ticket_number):otherBooking?ticket(otherBooking.ticket_number):prepared();
 }else if(!record){$("badge").textContent=failure?"Could not check your ticket":"Checking your ticket…";}
 if(otherBooking){
  $("badge").textContent="Already booked";
  $("description").textContent="You already have a booking. Use your existing ticket rather than joining the queue again.";
 }else if(record){
  const labels={waiting:"In the queue",called:"Your turn",serving:"In service",completed:"Visit complete",cancelled:"Cancelled",no_show:"Missed booking"};
  $("badge").textContent=labels[record.status]||"Checked in";
  $("description").textContent=record.status==="called"&&record.chair_number?"Please come to Chair "+record.chair_number+".":active.includes(record.status)?"Keep this number handy. Choose your services below if you haven’t already.":"This ticket is no longer in the queue.";
 }else if(ready&&!failure){
  $("badge").textContent="Not in queue yet";
  $("description").textContent="Your booking number is issued after you confirm your services.";
 }
 if(reward){
  $("loyaltyTitle").textContent=record?.linked?"Booking linked to your account":"Earn a point for this visit";
  $("rewardCopy").textContent=record?.linked?"Your loyalty point is awarded once the visit is complete.":"Sign in or create an account to link your ticket. A completed visit earns one point.";
  $("signIn").textContent=viewer?"Link my booking":"Sign in";
  $("makeAccount").hidden=Boolean(viewer);
 }
}
function openDetails(){if(!ready||failure||record||otherBooking||$("detailsDialog").open)return;
 if(viewer&&!accountIdentity?.verified_phone){location.assign("profile.html?return=walk-in");return}
 if(viewer){$("phone").value="+"+accountIdentity.verified_phone;$("phone").readOnly=true;document.querySelector(".bz-otp")?.setAttribute("hidden","");const updates=document.querySelector("[data-wa-updates]");updates.hidden=false;$("whatsappUpdates").disabled=false;}
 else{$("phone").readOnly=false;if(!otp)otp=window.BZWhatsAppOTP?.mount($("phone"),otpConfig);document.querySelector(".bz-otp")?.removeAttribute("hidden");}
 $("detailsDialog").showModal();
}
function refreshHomePointers(mark){
 if(!record)return;
 if(record.linked){if(active.includes(record.status))set(reminderKey,record.appointment_id);}
 else if(mark&&active.includes(record.status))window.BZActiveGuest?.remember({appointment_id:record.appointment_id,assigned_ticket:record.ticket_number,push_proof:key});
}
function notify(fresh){
 if(!record||!active.includes(record.status)){reveal("bzPushControls",false);close("bzPushDialog");return}
 if(record.linked&&!viewer)return;
 const data={appointment_id:record.appointment_id,assigned_ticket:record.ticket_number,push_proof:record.linked?null:key};
 if(fresh){
  offered=record.appointment_id+":"+record.linked;
  window.BZBookingPush?.offer(db,data,record.linked?viewer.id:null);
 }else if(offered!==record.appointment_id+":"+record.linked){
  offered=record.appointment_id+":"+record.linked;
  window.BZBookingPush?.restore(db,[{id:record.appointment_id,ticket_number:record.ticket_number,status:record.status}],viewer?.id||null);
 }
}
async function shop(){
 if(shopId)return shopId;
 const r=await db.from("shops").select("id").eq("slug","barberz").single();
 if(r.error||!r.data?.id)throw r.error||Error("Shop not found");
 return shopId=r.data.id;
}
async function findOther(){
 if(viewer){
  const r=await db.from("appointments").select("id,ticket_number,status").eq("customer_user_id",viewer.id).eq("shop_id",await shop()).in("status",active).order("created_at",{ascending:false}).limit(1);
  if(r.error)throw r.error;
  if(r.data?.length)return r.data[0];
 }
 const guest=await window.BZActiveGuest?.refresh(db,true);
 if(guest)return guest;
 const saved=get(reminderKey);
 if(!viewer&&valid.test(saved||"")){
  const r=await db.from("public_queue").select("id").eq("shop_id",await shop()).eq("id",saved).in("status",active).limit(1);
  if(r.error)throw r.error;
  if(r.data?.length)return {signIn:true};
  if(get(reminderKey)===saved)set(reminderKey,null);
 }
 return null;
}
function goToActive(){location.replace(new URL("index.html#yourActiveBookings",location.href).href)}
async function getDetail(booking,proof){
 const r=await db.rpc("bz_get_active_booking",{p_booking_id:booking.appointment_id,p_guest_proof:booking.linked?null:proof});
 if(r.error)throw r.error;
 return r.data?.[0]||null;
}
let walkInBreakPicker=null;
async function showServices(){
 if((!draft&&!canChoose())||$("serviceDialog").open)return;
 const run=++serviceRevision,id=record?.appointment_id||null;
 $("serviceTicket").textContent=draft?"Check-in "+prepared()+" · Confirm services to join the shop queue.":"Booking "+ticket(record.ticket_number)+" · Add services to this ticket.";
 const otpNote=$("otpServiceNote");otpNote.hidden=!draft;otpNote.textContent=draft?((draft.otpReceipt||draft.linkedPhone)?"WhatsApp phone verified.":"Verification unavailable. You can continue with your booking."):"";
 $("serviceError").textContent="Loading services…";
 $("saveServices").disabled=true;
 const list=$("serviceOptions");list.replaceChildren(Object.assign(document.createElement("legend"),{textContent:"Available services"}));
 $("serviceDialog").showModal();
 try{
  const sid=await shop();
  $("walkCouponWrap").hidden=!draft;$("walkCoupon").value="";$("walkCouponNote").textContent="";
  const chair=$("walkinChair");
  chair.closest("label").hidden=!draft;$("walkInBreakChoice").hidden=true;
  if(!walkInBreakPicker)walkInBreakPicker=window.BZBreakChoice.controls(chair,$("chairNote"),$("walkInBreakChoice"),$("walkInWaitThroughBreak"));
  const p=draft&&viewer?.id?db.from("customer_profiles").select("preferred_staff_id,remember_barber_preference").eq("user_id",viewer.id).maybeSingle():Promise.resolve({data:null});
  const [r,choices,person]=await Promise.all([
   db.from("services").select("id,name,price_pence,duration_minutes").eq("shop_id",sid).eq("active",true).order("created_at"),
   draft?window.BZBreakChoice.list(db):Promise.resolve([]),p
  ]);
  if(run!==serviceRevision||(record?.appointment_id||null)!==id||!$("serviceDialog").open)return;
  const keep=person.data?.remember_barber_preference,preferred=person.data?.preferred_staff_id;
  walkInBreakPicker.fill(choices,{staff:keep?preferred:null,unavailable:!!(keep&&choices&&!choices.some(b=>b.staff_id===preferred&&window.BZBreakChoice.bookable(b)))});
  if(r.error)throw r.error;
  for(const service of r.data||[]){
   const label=document.createElement("label");
   label.className="walk-service-option";
   const input=document.createElement("input");
   input.type="checkbox";input.name="services";input.value=service.id;
   const copy=document.createElement("span"),name=document.createElement("strong"),duration=document.createElement("small"),price=document.createElement("b");
   copy.className="walk-service-copy";name.textContent=service.name;duration.textContent=service.duration_minutes+" min";copy.append(name,duration);
   price.textContent=new Intl.NumberFormat("en-GB",{style:"currency",currency:"GBP"}).format(service.price_pence/100);
   label.append(input,copy,price);
   list.append(label);
  }
  $("saveServices").disabled=!r.data?.length;
  $("serviceError").textContent=r.data?.length?"":"No services are available online. Ask a member of staff.";
 }catch{if(run===serviceRevision)$("serviceError").textContent="Could not load services. Close this window and try again.";}
}
$("walkCouponApply").onclick=async()=>{const code=$("walkCoupon").value.trim().toUpperCase(),ids=new FormData($("serviceForm")).getAll("services"),note=$("walkCouponNote");if(!code||!ids.length){note.textContent="Choose services and enter a coupon.";return}try{const r=await db.rpc("bz_coupon_quote",{p_shop:await shop(),p_code:code,p_services:ids});if(r.error)throw r.error;note.textContent="Discount £"+(r.data.discount/100).toFixed(2)+" · Total £"+(r.data.total/100).toFixed(2);}catch(e){note.textContent=e.message||"Coupon unavailable."}};
$("serviceForm").addEventListener("input",()=>{$("walkCouponNote").textContent=""});
$("serviceForm").onsubmit=async e=>{
 e.preventDefault();
 if(servicesBusy||(!draft&&!canChoose()))return;
 const ids=new FormData(e.target).getAll("services");
 if(!ids.length){$("serviceError").textContent="Choose at least one service.";return}
 if(draft){await confirmDraft(ids);return;}
 const b=record,proof=useKey();
 servicesBusy=true;$("saveServices").disabled=true;$("serviceError").textContent="";
 try{
  const detail=await getDetail(b,proof);
  if(!detail||!["waiting","called"].includes(detail.status))throw Error("This booking can no longer be changed. Ask a member of staff.");
  if(detail.service_ids?.length){bookingDetail=detail;paint();close("serviceDialog");return}
  const r=await db.rpc("bz_edit_active_booking",{p_booking_id:b.appointment_id,p_guest_proof:b.linked?null:proof,p_services:ids,p_chair:detail.chair_id||null});
  if(r.error||!r.data?.[0]?.appointment_id)throw r.error||Error("Could not confirm your services.");
  bookingDetail={service_ids:ids,service_summary:"Services saved"};paint();close("serviceDialog");
  void load(false);
 }catch(e){$("serviceError").textContent=e.message||"Could not save services. Try again."}
 finally{servicesBusy=false;$("saveServices").disabled=false;}
};
$("chooseServices").onclick=()=>void showServices();
$("closeServices").onclick=()=>{if(!busy)close("serviceDialog")};
$("serviceDialog").addEventListener("cancel",e=>{if(busy)e.preventDefault()});
$("serviceDialog").addEventListener("close",()=>{serviceRevision++;if(pushAfterServices){pushAfterServices=false;notify(true)}});

async function load(initial=false){
 const run=++revision, requestKey=useKey();
 if(!record){ready=false;failure=false;paint();$("description").textContent="Checking your ticket…";}
 $("ticketLabel").closest(".ticket").setAttribute("aria-busy","true");
 try{
  const s=await deadline(db.auth.getSession());if(s.error)throw s.error;
  if(run!==revision)return;
  viewer=s.data.session?.user||null;accountIdentity=null;
  if(viewer){const account=await deadline(db.rpc("bz_account_state"));if(account.error)throw account.error;if(run!==revision)return;accountIdentity=account.data;if(accountIdentity?.staff){location.replace("admin.html");return;}}
  window.BZBookingPush?.arrangeAccount(db,viewer?.id);
  const r=await deadline(db.rpc("bz_walkin_status",{p_checkin_key:requestKey}));
  if(r.error)throw r.error;if(run!==revision)return;
  let found=r.data||null;
  const existing=found&&active.includes(found.status)?null:await deadline(findOther());
  if(run!==revision)return;
  if(existing){draft=null;close("detailsDialog");close("serviceDialog");goToActive();return}
  if(found&&!active.includes(found.status)&&(initial||firstFlow)&&!(viewer&&!found.linked&&get(intentKey)===requestKey)){
   renewKey(requestKey);found=null;
  }
  const detail=found&&active.includes(found.status)?await deadline(getDetail(found,requestKey)):null;
  if(run!==revision)return;
  // A submitted flag is not a booking. Rotate a stale reference only after
  // successful server checks for both the QR ticket and other saved bookings.
  const stale=!found&&get(doneKey)===requestKey;
  if(stale)renewKey(requestKey);
  record=found;bookingDetail=detail;otherBooking=null;
  ready=true;failure=false;
  if(record){set(doneKey,key);refreshHomePointers(!record.linked);notify(false);}
  else{offered="";notify(false);}
  paint();
  if(record&&viewer&&!record.linked&&get(intentKey)===key)await linkBooking();
  else if(!record&&!draft&&(initial||stale||firstFlow)){
   if(viewer&&accountIdentity?.verified_phone){
    const profile=await db.from("customer_profiles").select("full_name").eq("user_id",viewer.id).maybeSingle();
    if(run!==revision)return;
    $("name").value=profile.data?.full_name||viewer.user_metadata?.full_name||"";
   }
   if(run===revision){firstFlow=false;openDetails()}
  }
 }catch(e){
  if(run!==revision)return;
  failure=true;ready=true;
  if(!record)$("description").textContent="Could not check your ticket. Try again before creating another.";
  paint();
 }finally{if(run===revision)$("ticketLabel").closest(".ticket").setAttribute("aria-busy","false");}
}
async function create(form){
 if(busy)return;
 const n=$("name").value.trim(),p=$("phone").value.trim();
 $("formError").textContent="";
 if(!n||p.replace(/\D/g,"").length<7){$("formError").textContent="Enter your name and a valid mobile number.";return}
 if(viewer&&!accountIdentity?.verified_phone){location.assign("profile.html?return=walk-in");return}
 if(!viewer&&otp&&!otp.gate())return;
 draft={name:n,phone:p,owner:viewer?.id||null,linkedPhone:!!(viewer&&accountIdentity?.verified_phone),otpReceipt:viewer?null:(otp?.receipt()||null),otpExpires:otp?.expires()||0,whatsappUpdates:$("whatsappUpdates").checked};close("detailsDialog");await showServices();
}
async function confirmDraft(ids){
 const details=draft;
 if(!details||busy)return;
 if(details.otpReceipt&&details.otpExpires<=Date.now()){draft=null;close("serviceDialog");openDetails();$("formError").textContent="Phone verification expired. Please verify again.";return}
 busy=true;servicesBusy=true;$("saveServices").disabled=true;$("serviceError").textContent="";
 try{
  const action=async()=>{
   const session=await db.auth.getSession();
   if(session.error)throw session.error;
   if((session.data.session?.user?.id||null)!==details.owner){draft=null;close("serviceDialog");void load(true);return}
   if(await findOther()){draft=null;close("serviceDialog");goToActive();return}
   const current=useKey();
   const choice=await walkInBreakPicker.resolve(db);
   const r=await db.rpc("bz_walkin_with_coupon",{p_checkin:current,p_name:details.name,p_phone:details.phone,p_services:ids,p_chair:choice.chair,p_staff:choice.staff,p_wait:choice.wait,p_coupon:$("walkCoupon").value.trim()||null});
   if(r.error){if(r.error.code==="PBA01"&&await findOther()){draft=null;close("serviceDialog");goToActive();return}
    throw r.error;
   }
   if(!r.data?.appointment_id)throw Error("Could not confirm your ticket. Try again here.");
   revision++;record=r.data;draft=null;set(doneKey,current);failure=false;
   bookingDetail={service_ids:ids,service_summary:"Services saved"};refreshHomePointers(true);
   $("checkIn").reset();otp?.reset();close("serviceDialog");paint();notify(true);const otpRecorded=details.otpReceipt?await window.BZWhatsAppOTP.record(otpConfig,details.otpReceipt,r.data.appointment_id,r.data.linked?null:current,details.whatsappUpdates===true):false;if(details.linkedPhone&&details.whatsappUpdates)await db.rpc("bz_linked_booking_updates",{p_booking:r.data.appointment_id});const note=$("otpRecordNote");note.hidden=!details.otpReceipt&&!details.linkedPhone;note.textContent=(otpRecorded||details.linkedPhone)?"WhatsApp phone verified.":details.otpReceipt?"Booking confirmed. Phone verification could not be saved.":"";void load(false);
  };
  if(navigator.locks?.request)await navigator.locks.request("barberz-create-customer-booking",action);else await action();
 }catch(e){$("serviceError").textContent=e.message||"Could not confirm your booking. Try again.";}
 finally{busy=false;servicesBusy=false;$("saveServices").disabled=false;}
}
async function linkBooking(){
 if(linkBusy||!viewer)return;
 const a=await db.rpc("bz_account_state");if(a.error){$("linkMessage").textContent="Could not verify account role.";return;}if(a.data?.staff){location.replace("admin.html");return;}
 if(record?.linked){set(intentKey,null);return;}
 linkBusy=true;$("linkMessage").textContent="Linking your booking…";
 try{
  const r=await db.rpc("bz_link_walkin_checkin",{p_checkin_key:useKey()});
  if(r.error||!r.data?.linked)throw r.error||Error("Booking could not be linked.");
  revision++;record=r.data;set(doneKey,key);set(intentKey,null);refreshHomePointers(false);
  close("accountDialog");paint();$("linkMessage").textContent="Booking linked.";notify(true);
 }catch(e){set(intentKey,null);$("linkMessage").textContent=e.message||"Booking could not be linked. Try again.";if($("accountDialog").open)$("accountMessage").textContent=$("linkMessage").textContent;}
 finally{linkBusy=false}
}
function showAccount(next){
 if(viewer){set(intentKey,key);void linkBooking();return}
 mode=next;$("accountMessage").textContent="";
 $("accountTitle").textContent=mode==="signup"?"Create a Barberz account":"Sign in to link your ticket";
 $("accountSubmit").textContent=mode==="signup"?"Create account":"Sign in and link";
 $("password").autocomplete=mode==="signup"?"new-password":"current-password";
 if(mode==="signup")$("password").minLength=8;else $("password").removeAttribute("minlength");
 if(!$("accountDialog").open)$("accountDialog").showModal();
}
$("details").onclick=()=>{if(draft)void showServices();else openDetails()};
$("retry").onclick=()=>void load(true);
$("closeDetails").onclick=()=>close("detailsDialog");
$("checkIn").onsubmit=e=>{e.preventDefault();void create(e.currentTarget)};
$("newVisit").onclick=()=>{if(!record||active.includes(record.status))return;$("otpRecordNote").hidden=true;renewKey(useKey());record=null;bookingDetail=null;otherBooking=null;offered="";void load(true);};
$("signIn").onclick=()=>showAccount("login");
$("makeAccount").onclick=()=>showAccount("signup");
$("closeAccount").onclick=()=>close("accountDialog");
$("accountForm").onsubmit=async e=>{
 e.preventDefault();if($("accountSubmit").disabled)return;
 $("accountSubmit").disabled=true;$("accountMessage").textContent="";set(intentKey,useKey());
 try{
  const email=$("email").value.trim(),password=$("password").value;
  const r=mode==="signup"?await db.auth.signUp({email,password,options:{emailRedirectTo:"https://ahmiiraj123.github.io/Barberz/walk-in.html",data:{barberz_customer_signup:"yes"}}}):await db.auth.signInWithPassword({email,password});
  if(r.error)throw r.error;
  $("password").value="";
  if(!r.data.session){$("accountMessage").textContent="Check your email, then open the confirmation link on this device.";return}
  viewer=r.data.session.user;await linkBooking();
 }catch(e){set(intentKey,null);$("accountMessage").textContent=e.message||"Could not sign in.";}
 finally{$("accountSubmit").disabled=false}
};
db.auth.onAuthStateChange((type)=>{if(["SIGNED_IN","SIGNED_OUT"].includes(type)&&!$("accountSubmit").disabled)setTimeout(()=>void load(false),0)});
window.addEventListener("storage",e=>{if([sessionKey,doneKey,"bz-active-guest-v1","bz-owned-active-reminder-v1"].includes(e.key))setTimeout(()=>void load(false),0)});
window.addEventListener("pageshow",e=>{if(e.persisted)void load(false)});
document.addEventListener("visibilitychange",()=>{if(!document.hidden&&record)void load(false)});
setInterval(()=>{if(record&&active.includes(record.status)&&!document.hidden&&!busy&&!linkBusy&&!servicesBusy)void load(false)},12000);
if(navigator.standalone===true||matchMedia("(display-mode: standalone)").matches)$("screenTag").textContent="Barberz app";
void load(true);
})();
