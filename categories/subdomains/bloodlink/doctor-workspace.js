(() => {
"use strict";
const site="https://ibhuapplvzaquftpaygz.supabase.co";
const $=id=>document.getElementById(id);
const fmt=new Intl.DateTimeFormat("en-GB",{dateStyle:"medium",timeStyle:"short",timeZone:"Europe/London"});
const day=new Intl.DateTimeFormat("en-CA",{timeZone:"Europe/London",year:"numeric",month:"2-digit",day:"2-digit"});
const weekdays=["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];
const labelStatus={pending:"Pending",approved:"Approved",completed:"Completed",no_show:"No-show",cancelled:"Cancelled",rejected:"Rejected"};
const cleanTime=(value,fallback)=>/^\d{2}:\d{2}/.test(value||"")?value.slice(0,5):fallback;
const localDate=(x)=>{const parts=Object.fromEntries(day.formatToParts(x).map(v=>[v.type,v.value]));return [parts.year,parts.month,parts.day].join("-");};
if(!window.supabase){$("gate-title").textContent="Could not load sign-in";$("gate-message").textContent="Check your connection and reload this page.";return;}
const db=window.supabase.createClient(site,"sb_publishable_oLH40soAxtYbrmqFEptTkA_7gRZAVpW",{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:false}});
let profiles=[], epoch=0, req=0, nativeSaving=false, userId=null;
for(const d of [1,2,3,4,5,6,0]){
 const label=document.createElement("label"), box=document.createElement("input");
 box.type="checkbox";box.value=String(d);label.append(box,document.createTextNode(weekdays[d]));$("weekdays").append(label);
}
$("from-date").value=localDate(new Date());
function gate(title,msg,{signin=false,retry=false}={}){
 $("gate").hidden=false;$("workspace").hidden=true;
 $("gate-title").textContent=title;$("gate-message").textContent=msg;
 $("gate-link").hidden=!signin;$("gate-retry").hidden=!retry;
 $("appointments").replaceChildren();clearDonorReviews();
}
const current=()=>profiles.find(x=>x.doctor_id===$("doctor-select").value);
let schedReq=0;
async function profileFields(){
 const p=current(), generation=epoch, token=++schedReq;
 $("profile-card").hidden=true;
 if(!p)return;
 try{
  const r=await db.rpc("get_my_doctor_schedule",{p_doctor_id:p.doctor_id});
  if(generation!==epoch||token!==schedReq)return;
  const row=r.data?.[0];if(r.error||!row)throw r.error||Error("not found");
  $("public-bio").value=row.public_bio||"";
  $("start-time").value=cleanTime(row.working_hours?.start,"09:00");
  $("end-time").value=cleanTime(row.working_hours?.end,"17:00");
  $("availability").checked=row.accepting_appointments!==false;
  for(const inp of $("weekdays").querySelectorAll("input"))inp.checked=(row.working_days||[]).map(Number).includes(Number(inp.value));
  $("profile-card").hidden=false;$("save-status").textContent="";
 }catch{if(generation===epoch&&token===schedReq){$("profile-card").hidden=false;$("save").disabled=true;$("save-status").textContent="Schedule could not load. Refresh and try again.";return;}}
 if(generation===epoch&&token===schedReq)$("save").disabled=false;
}
async function loadAppointments(){
 if(!current()||!userId)return;
 const version=++req, generation=epoch, doctorId=current().doctor_id;
 const date=$("from-date").value;if(!/^\d{4}-\d{2}-\d{2}$/.test(date)){ $("appointment-status").textContent="Choose a valid date.";return;}
 $("appointments").replaceChildren();$("appointment-status").textContent="Loading appointments…";
 try{
  const r=await db.rpc("list_my_doctor_appointments",{p_doctor_id:doctorId,p_from:date,p_limit:100});
  if(generation!==epoch||version!==req)return;
  if(r.error)throw r.error;
  const items=(r.data||[]).filter(x=>x.doctor_id===doctorId&&localDate(new Date(x.starts_at))>=date);
  for(const x of items){
   const li=document.createElement("li"), t=document.createElement("strong"), badge=document.createElement("span"), ti=document.createElement("div");
   t.textContent=x.booking_reference||"Appointment";badge.className="badge";badge.textContent=labelStatus[x.status]||"Unknown status";
   ti.className="quiet";ti.textContent=fmt.format(new Date(x.starts_at))+" · "+(x.hospital_name||"Verified hospital");li.append(t,badge,ti);$("appointments").append(li);
  }
  $("appointment-status").textContent=items.length?items.length+" appointment"+(items.length===1?"":"s")+(r.data.length===100?" shown of up to 100 results. Choose a later date for later appointments.":"."):"No appointments found from this date.";
 }catch{if(generation===epoch&&version===req)$("appointment-status").textContent="Appointments could not load. Use Refresh appointments to try again.";}
}
async function activate(session){
 const generation=++epoch;req++;userId=session?.user?.id||null;profiles=[];
 if(!userId){gate("Sign in first","Use the confirmed BloodLink account linked to your verified doctor profile.",{signin:true});return}
 gate("Checking your doctor profile","Only active, verified doctor accounts may open this workspace.");
 try{
  const r=await db.rpc("list_my_doctor_profiles");
  if(generation!==epoch)return;
  if(r.error)throw r.error;profiles=r.data||[];
  if(!profiles.length){gate("Doctor access is not linked","Ask your hospital or platform Super Admin to verify and link your account.",{retry:true});return;}
  $("doctor-select").replaceChildren(...profiles.map(p=>{
   const option=document.createElement("option");option.value=p.doctor_id;option.textContent=p.doctor_name+(p.hospital_name?" · "+p.hospital_name:"");return option;
  }));
  $("gate").hidden=true;$("workspace").hidden=false;
  profileFields();await loadAppointments();
 }catch{if(generation===epoch)gate("Could not verify doctor access","No appointments were loaded. Try again or return to the Health workspace.",{retry:true});}
}
async function boot(){const r=await db.auth.getSession();if(r.error){gate("Could not check sign-in","Try again.",{retry:true});return}await activate(r.data.session)}
$("gate-retry").addEventListener("click",boot);
let reviewLoad=0;
function clearDonorReviews() {
 ++reviewLoad;$("donor-review-list").replaceChildren();$("donor-review-status").textContent="";$("load-donor-reviews").disabled=false;
}
async function donorReviews(){
 const doctor=current();if(!doctor?.hospital_id||!userId)return;
 const n=++reviewLoad,alive=()=>n===reviewLoad&&current()?.doctor_id===doctor.doctor_id&&userId;
 const status=$("donor-review-status"),list=$("donor-review-list"),load=$("load-donor-reviews");load.disabled=true;list.replaceChildren();status.textContent="Loading donor reviews…";
 try{
  const result=await db.rpc("list_donor_applications",{p_hospital_id:doctor.hospital_id});
  if(!alive())return;
  if(result.error)throw result.error;
  const entries=(result.data||[]).filter(a=>a.status==="pending_review"&&a.identity_verified);
  status.textContent=entries.length?"Identity confirmed. Submit a blood group only after clinical verification.":"No donor applications ready for blood-group review.";
  for(const item of entries){
   const form=document.createElement("form"),heading=document.createElement("strong"),label=document.createElement("label"),select=document.createElement("select"),button=document.createElement("button"),feedback=document.createElement("p");
   heading.textContent=item.display_name||item.username||"Donor applicant";label.textContent=" Verified blood group ";select.required=true;select.add(new Option("Choose group",""));for(const g of ["A+","A-","B+","B-","AB+","AB-","O+","O-"])select.add(new Option(g,g));
   button.type="submit";button.textContent="Confirm blood group";feedback.setAttribute("role","status");label.append(select);form.append(heading,label,button,feedback);list.append(form);
   form.onsubmit=async event=>{event.preventDefault();if(!alive()||button.disabled||!select.value)return;button.disabled=true;
    try{const x=await db.rpc("review_donor_application",{p_user_id:item.user_id,p_identity_verified:false,p_blood_group:select.value,p_reject:false});if(!alive())return;if(x.error||x.data!==true)throw Error();form.replaceChildren(document.createTextNode("Blood group verified."));}
    catch{if(alive())feedback.textContent="Could not save. Check your access and reload the queue.";}finally{button.disabled=false;}
   };
  }
 }catch{if(alive())status.textContent="Could not load donor reviews.";}
 finally{if(alive())load.disabled=false;}
}
$("load-donor-reviews").addEventListener("click",donorReviews);
$("doctor-select").addEventListener("change",()=>{clearDonorReviews();profileFields();void loadAppointments();});
$("from-date").addEventListener("change",loadAppointments);
$("refresh").addEventListener("click",()=>{void loadAppointments();void profileFields();});
$("doctor-form").addEventListener("submit",async e=>{
 e.preventDefault();
 const target=current();
 if(nativeSaving||!target||!userId)return;
 const generation=epoch,doctorId=target.doctor_id;
 const bio=$("public-bio").value.trim(),start=$("start-time").value,end=$("end-time").value;
 const days=[...$("weekdays").querySelectorAll("input:checked")].map(x=>Number(x.value));
 const available=$("availability").checked;
 if(bio.length>400||start>=end||!days.length){$("save-status").textContent="Choose at least one day and set an end time after the start.";return;}
 nativeSaving=true;$("save").disabled=true;$("save-status").textContent="Saving…";
 try{
  const r=await db.rpc("update_my_doctor_schedule",{p_doctor_id:doctorId,p_working_days:days,p_start:start,p_end:end,p_accepting_appointments:available,p_public_bio:bio});
  if(r.error||r.data!==true)throw r.error||Error("Unconfirmed");
  if(generation===epoch){
   if(current()?.doctor_id===doctorId)$("save-status").textContent="Saved. Existing appointments are unchanged.";
  }
 }catch{if(generation===epoch&&current()?.doctor_id===doctorId)$("save-status").textContent="The change could not be confirmed. Refresh and try again.";}
 finally{nativeSaving=false;$("save").disabled=false;}
});
db.auth.onAuthStateChange((event,session)=>{
 if(event==="SIGNED_OUT"||event==="SIGNED_IN"&&session?.user?.id!==userId)setTimeout(()=>{void activate(session)},0);
});
void boot();
})();
