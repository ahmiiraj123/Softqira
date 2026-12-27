(()=>{
"use strict";
const key="bz-active-guest-v1", legacyKey="bz-push-bookings";
const uuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const statuses=["waiting","called","serving"];
let current=null, volatilePointer=null, legacy=true, revision=0, running=null, checked=0, busy=false;
function storageRead(k){try{return JSON.parse(localStorage.getItem(k)||"null")}catch{return null}}
function candidate(){
 const entry=storageRead(key);
 const old=legacy?(storageRead(legacyKey)||[]):[];
 const valid=x=>uuid.test(x?.id||"")&&uuid.test(x?.proof||"")&&Number(x?.ticket)>0;
 return valid(entry)?entry:valid(volatilePointer)?volatilePointer:Array.isArray(old)?old.find(x=>!x.user&&x.at>Date.now()-7*86400000&&valid(x))||null:null;
}
function remember(booking){
 if(!uuid.test(booking?.appointment_id||"")||!uuid.test(booking?.push_proof||"")||!(Number(booking.assigned_ticket)>0))return;
 const b={id:booking.appointment_id,proof:booking.push_proof,ticket:Number(booking.assigned_ticket)};
 try{localStorage.setItem(key,JSON.stringify(b));volatilePointer=null}catch{volatilePointer=b}
 revision++;checked=0;current={appointment_id:b.id,ticket_number:b.ticket,status:"waiting"};
}
async function refresh(db,force=false){
 if(running){
  if(!force)return running;
  await running;
  if(running)return refresh(db,force);
 }
 const saved=candidate();
 if(!saved){current=null;return null}
 if(!force&&Date.now()-checked<8000)return current;
 const run=++revision;
 running=(async()=>{
  try{
   const r=await db.rpc("bz_get_active_booking",{p_booking_id:saved.id,p_guest_proof:saved.proof});
   if(run!==revision||candidate()?.id!==saved.id)return current;
   if(r.error)throw r.error;
   checked=Date.now();current=r.data?.[0]||null;
   if(!current){
    legacy=false;volatilePointer=null;
    try{if(storageRead(key)?.id===saved.id)localStorage.removeItem(key)}catch{}
   }
   return current;
  }catch(e){if(force)throw e;return current}
 })();
 try{return await running}finally{running=null}
}
function listen(db,onChange){
 window.addEventListener("storage",e=>{
  if(e.key!==key&&e.key!==legacyKey&&e.key!==null)return;
  revision++;checked=0;legacy=true;
  const pending=running;
  void Promise.resolve(pending).catch(()=>{}).then(()=>refresh(db)).finally(onChange);
 });
}
async function submit(action){
 if(busy)return;
 busy=true;
 try{
  if(navigator.locks?.request)await navigator.locks.request("barberz-create-customer-booking",action);
  else await action();
 }finally{busy=false}
}
window.BZActiveGuest=Object.freeze({remember,refresh,listen,submit,hasSaved:()=>Boolean(candidate()),current:()=>current,proofFor:id=>{if(!uuid.test(id||""))return null;const saved=candidate();return saved&&saved.id===id?saved.proof:null},statuses});
})();
