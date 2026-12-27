(()=>{
"use strict";
const earth=6371000,toRad=x=>x*Math.PI/180;
function classify(c,p){
 const dLat=toRad(p.latitude-c.lat),dLng=toRad(p.longitude-c.lng);
 const a=Math.sin(dLat/2)**2+Math.cos(toRad(c.lat))*Math.cos(toRad(p.latitude))*Math.sin(dLng/2)**2;
 const d=2*earth*Math.asin(Math.sqrt(Math.min(1,Math.max(0,a)))),error=p.accuracy;
 if(!Number.isFinite(d)||!Number.isFinite(c.radius)||!Number.isFinite(error)||error<0||error>5000)return {status:"unknown",distance:null};
 if(d+error<=c.radius)return {status:"inside",distance:null};
 // For a coarse reading, only show an estimate when its entire uncertainty
 // is outside the shop and its uncertainty is small relative to the distance.
 if(d-error>c.radius&&d>=2*error){
  const step=error<=75?100:error<=250?500:error<=1000?1000:5000;
  return {status:"outside",distance:Math.round(d/step)*step};
 }
 return {status:"unknown",distance:null};
}
const uuid=/^[0-9a-f-]{36}$/i;
let customerState=null,staffState=null;
const consentKey="bz-arrival-consent-v1";
let memoryChoice=null,documentGrant=false;
function choice(){try{return localStorage.getItem(consentKey)||memoryChoice}catch{return memoryChoice}}
function consent(){return choice()==="on"}
function decided(){return choice()!==null}
function setConsent(on){memoryChoice=on?"on":"off";try{localStorage.setItem(consentKey,memoryChoice)}catch{}}
async function permissionState(){
 try{return (await navigator.permissions.query({name:"geolocation"})).state}catch{return "unknown"}
}
function canRead(s){return s===customerState&&s.enabled&&!document.hidden&&consent()}
function report(s,version,value){
 if(!canRead(s)||s.version!==version)return;
 const now=Date.now();
 if(value.status==="unknown"&&s.lastGoodAt&&now-s.lastGoodAt<18000)return;
 if(value.status!=="unknown")s.lastGoodAt=now;
 if(s.lastReport?.status===value.status&&s.lastReport?.distance===value.distance&&now-(s.reportAt||0)<18000){s.queued=null;return;}
 s.queued={version,value};
 function flush(){
  clearTimeout(s.flushTimer);s.flushTimer=null;
  const ref=s.queued;if(!ref||!canRead(s)||s.version!==ref.version||s.pending)return;
  const wait=3500-(Date.now()-(s.reportAt||0));
  if(wait>0){s.flushTimer=setTimeout(flush,wait);return}
  s.queued=null;s.reportAt=Date.now();
  const controller=typeof AbortController==="function"?new AbortController():null;
  s.controller=controller;
  const timeout=setTimeout(()=>controller?.abort(),9000);
  let q=s.db.rpc("bz_presence_send_v2",{b:s.id,proof:s.proof,reported:ref.value.status,approx_metres:ref.value.distance});
  if(controller&&q?.abortSignal)q=q.abortSignal(controller.signal);
  s.pending=Promise.resolve(q).then(r=>{
   if(s.version!==ref.version)return;
   if(!r?.error&&r?.data===true)s.lastReport=ref.value;
   if(!r?.error&&r?.data===false){stop(s,false);s.config=null;s.configAt=Date.now();}
  }).catch(()=>{}).finally(()=>{
   clearTimeout(timeout);s.pending=null;if(s.controller===controller)s.controller=null;
   if(s.queued&&canRead(s))flush();
  });
 }
 flush();
}
async function startMovementWatch(s){
 if(!navigator.geolocation?.watchPosition)return;
 const version=s.version,perm=await permissionState();
 if(!canRead(s)||s.version!==version||(perm!=="granted"&&!(perm==="unknown"&&documentGrant)))return;
 try{
  s.watcher=navigator.geolocation.watchPosition(({coords})=>{
   if(!canRead(s)||s.version!==version)return;
   s.cleared=false;
   const result=classify(s.config,coords);
   if(result.status!=="unknown")s.lastWatchAt=Date.now();
   report(s,version,result);
  },err=>{
   if(err.code===1&&canRead(s)&&s.version===version){documentGrant=false;stop(s,true);}
  },{enableHighAccuracy:true,maximumAge:3000,timeout:10000});
 }catch{}
}
async function sample(s){
 if(!canRead(s)||s.locating||s.pending)return;
 s.locating=true;const version=s.version;
 const current=()=>canRead(s)&&s.version===version;
 const p=await permissionState();
 if(!current()){s.locating=false;return}
 if(p!=="granted"&&!(p==="unknown"&&documentGrant)){
  s.locating=false;
  // Never silently re-prompt after "allow once" expires or consent is revoked.
  if(p==="denied")documentGrant=false;
  stop(s,p==="denied");
  return;
 }
 s.cleared=false;
 function publish({status:reported,distance}){
  s.locating=false;
  if(!current())return;
  report(s,version,{status:reported,distance});
 }
 function denied(){s.locating=false;documentGrant=false;if(current())stop(s,true);}
 function fallback(){
  if(!current()){s.locating=false;return;}
  try{
   navigator.geolocation.getCurrentPosition(p=>publish(classify(s.config,p.coords)),err=>{
    if(err.code===1){denied();return;}
    publish({status:"unknown",distance:null});
   },{enableHighAccuracy:false,maximumAge:5000,timeout:4000});
  }catch{publish({status:"unknown",distance:null});}
 }
 try{
  navigator.geolocation.getCurrentPosition(p=>publish(classify(s.config,p.coords)),err=>{
   if(err.code===1){denied();return;}
   fallback();
  },{enableHighAccuracy:true,maximumAge:5000,timeout:7000});
 }catch{fallback();}
}
function start(s){
 if(!s||s.enabled||!s.config||!navigator.geolocation||!consent()||document.hidden)return;
 s.enabled=true;void startMovementWatch(s);
 s.initial=setTimeout(()=>{if(!s.lastWatchAt)void sample(s);},3500);
 s.timer=setInterval(()=>{if(Date.now()-(s.lastWatchAt||0)>11000)void sample(s);},12000);
}
function stop(s,clear){
 if(!s)return;
 s.enabled=false;s.version++;s.queued=null;s.lastWatchAt=0;s.lastGoodAt=0;s.lastReport=null;s.reportAt=0;
 clearInterval(s.timer);clearTimeout(s.initial);clearTimeout(s.flushTimer);
 if(s.watcher!=null){navigator.geolocation?.clearWatch?.(s.watcher);s.watcher=null;}
 s.controller?.abort();
 if(clear&&!s.clearing&&!s.cleared){
  s.cleared=true;
  s.clearing=Promise.resolve(s.pending).catch(()=>{}).then(()=>s.db.rpc("bz_presence_send_v2",{b:s.id,proof:s.proof,reported:"clear"})).catch(()=>{}).finally(()=>{s.clearing=null});
 }
}
async function enableLocation(){
 if(!navigator.geolocation)throw Error("Location is not available on this device.");
 try{
  await new Promise((ok,bad)=>navigator.geolocation.getCurrentPosition(()=>ok(),bad,{enableHighAccuracy:false,maximumAge:30000,timeout:10000}));
  documentGrant=true;
 }catch(e){
  if(await permissionState()!=="granted"){setConsent(false);throw Error(e?.code===1?"Location is off. You can change it in your device settings.":"Location could not be verified. You can still book.");}
 }
 setConsent(true);resumeCustomer();
}
function stopLocation(){setConsent(false);documentGrant=false;stop(customerState,true);}
window.addEventListener("storage",e=>{if(e.key!==consentKey)return;memoryChoice=e.newValue;if(consent())resumeCustomer();else stop(customerState,false);});
function customer(db,host,id,proof){
 if(!uuid.test(id||"")){stop(customerState,false);customerState=null;return;}
 const cleanProof=proof||null;
 if(customerState?.id===id&&customerState.proof===cleanProof){resumeCustomer();return;}
 stop(customerState,false);
 const s=customerState={db,id,proof:cleanProof,config:null,version:0,enabled:false,locating:false,pending:null,configAt:0};
 s.loadConfig=()=>{
  if(!consent()||document.hidden||s.configLoading||(s.configAt&&Date.now()-s.configAt<30000))return;
  s.configAt=Date.now();s.configLoading=true;
  Promise.resolve(db.rpc("bz_presence_config",{b:id,proof:s.proof})).then(r=>{
   if(s===customerState&&!r.error&&r.data){s.config=r.data;start(s);}
  }).catch(()=>{}).finally(()=>{s.configLoading=false});
 };
 s.loadConfig();
}
function resumeCustomer(){
 if(!consent()||document.hidden||!customerState)return;
 if(customerState.config)start(customerState);
 else customerState.loadConfig?.();
}
document.addEventListener("visibilitychange",()=>{if(document.hidden){if(!navigator.permissions)documentGrant=false;stop(customerState,false);}else resumeCustomer()});
window.addEventListener("focus",resumeCustomer);
try{navigator.permissions?.query({name:"geolocation"}).then(p=>{
 p.addEventListener?.("change",()=>{if(p.state==="granted")resumeCustomer();else{documentGrant=false;stop(customerState,p.state==="denied");}});
}).catch(()=>{});}catch{}
function paintStaff(s){
 for(const cell of document.querySelectorAll("[data-bz-presence]")){
  const r=s.rows.get(cell.dataset.bzPresence),fresh=r&&Date.now()-Date.parse(r.checked_at)<60000;
  cell.textContent=fresh&&r.status==="inside"?"Within shop radius":fresh&&r.status==="outside"?"Outside shop radius"+(r.approx_metres==null?"":r.approx_metres===0?" · <100 m":r.approx_metres<1000?" · ~"+r.approx_metres+" m":" · ~"+(r.approx_metres/1000).toFixed(1)+" km"):fresh?"Not verified · No reliable reading":"Not verified";
  cell.title=fresh&&r.status==="unknown"?"The device could not reliably place the customer inside or outside the shop radius.":fresh?"Customer device reported this status.":"No recent location shared.";
 }
}
function staff(db,sid){
 if(!sid){if(staffState){clearInterval(staffState.timer);staffState=null;}return}
 if(staffState?.id===sid){paintStaff(staffState);return}
 if(staffState)clearInterval(staffState.timer);
 const s=staffState={id:sid,rows:new Map(),busy:false};
 const refresh=async()=>{
  paintStaff(s);if(document.hidden||s.busy)return;s.busy=true;
  try{const r=await db.rpc("bz_presence_staff_v2",{sid});if(s===staffState&&!r.error){s.rows=new Map((r.data||[]).map(x=>[x.booking_id,x]));paintStaff(s)}}catch{}finally{s.busy=false;}
 };
 s.timer=setInterval(refresh,12000);void refresh();
}
function settings(db,sid,host){
 if(!host||host.querySelector("#bookingPresenceSettings"))return;
 const box=document.createElement("section");box.id="bookingPresenceSettings";box.className="panel";
 box.innerHTML='<h2>Booking arrival status</h2><p>Set the shop pin before enabling. Customers choose whether to share a status. Exact customer locations are not sent or stored.</p><form><label>Shop latitude <input name="lat" type="number" step="any" min="-90" max="90" required></label> <label>Shop longitude <input name="lng" type="number" step="any" min="-180" max="180" required></label> <label>Radius in metres <input name="radius" type="number" min="25" max="150" value="45" required></label><p><label><input type="checkbox" name="active"> Enable customer arrival status</label></p><button class="btn btn-light" type="button">Use my location at the shop</button> <button class="btn btn-dark" type="submit">Save shop pin</button><p role="status"></p></form>';
 host.prepend(box);
 const form=box.querySelector("form"),msg=box.querySelector("[role=status]"),lat=form.elements.lat,lng=form.elements.lng,radius=form.elements.radius,enabled=form.elements.active,loc=form.querySelector('[type="button"]'),save=form.querySelector('[type="submit"]');
 loc.disabled=save.disabled=true;
 Promise.resolve(db.rpc("bz_presence_shop_config",{sid})).then(r=>{if(r.error)throw r.error;if(r.data){lat.value=r.data.lat;lng.value=r.data.lng;radius.value=r.data.radius;enabled.checked=r.data.enabled;}loc.disabled=save.disabled=false}).catch(()=>{msg.textContent="Could not load the current shop pin. Refresh to try again."});
 loc.onclick=()=>{if(!navigator.geolocation){msg.textContent="Location is unavailable. Enter the shop coordinates.";return}loc.disabled=true;navigator.geolocation.getCurrentPosition(({coords})=>{loc.disabled=false;if(coords.accuracy>45){msg.textContent="The reading is too imprecise. Try nearer a window or enter the shop coordinates.";return}lat.value=coords.latitude.toFixed(6);lng.value=coords.longitude.toFixed(6);msg.textContent="Pin captured. Save it only if you’re at the shop."},()=>{loc.disabled=false;msg.textContent="Could not get your location. Enter the coordinates or try again.";},{enableHighAccuracy:true,timeout:12000,maximumAge:0});};
 form.onsubmit=async e=>{e.preventDefault();save.disabled=true;try{const r=await db.rpc("bz_presence_setup",{sid,latitude:Number(lat.value),longitude:Number(lng.value),radius_m:Number(radius.value),enable_sharing:enabled.checked});if(r.error||r.data!==true)throw Error();msg.textContent=enabled.checked?"Shop pin saved. Arrival sharing is enabled.":"Shop pin saved. Arrival sharing is off.";}catch{msg.textContent="Could not save the shop pin.";}finally{save.disabled=false;}};
}
window.BZPresence={customer,staff,settings,consent,decided,permissionState,enableLocation,stopLocation};
})();