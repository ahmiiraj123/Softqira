import {createCipheriv,createDecipheriv,randomBytes,createHash} from 'node:crypto';
const base='https://openwa-otp-672l.onrender.com/api/customer-v1';
const fail=(message,status=400)=>{throw Object.assign(Error(message),{status})};
const one=async(db,q,p=[]) => (await db.query(q,p)).rows[0];
const keyValid=k=>typeof k==='string'&&/^sq_app_[A-Za-z0-9_-]{43}$/.test(k);
const idValid=id=>typeof id==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
export function phoneNumber(raw){
 const phone=typeof raw==='string'?raw.trim().replace(/[ ()-]/g,''):'';
 if(!/^\+[1-9][0-9]{7,14}$/.test(phone))fail('Enter your number in international format, e.g. +447700900123.');
 return phone;
}
function vaultKey(){
 const key=process.env.HISAB_GATEWAY_ENCRYPTION_KEY||'';
 if(!/^[a-f0-9]{64}$/.test(key))fail('Gateway secret storage is unavailable.',503);
 return Buffer.from(key,'hex');
}
export function encryptKey(key){
 if(!keyValid(key))fail('Enter the application API key (sq_app_…) from your gateway workspace. Workspace keys cannot send messages.');
 const iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',vaultKey(),iv);
 cipher.setAAD(Buffer.from('hisab-whatsapp-v1'));
 return [iv,cipher.update(key,'utf8'),cipher.final(),cipher.getAuthTag()].map(x=>x.toString('hex')).join('.');
}
export function decryptKey(ciphertext){
 const [iv,part1,part2,tag]=ciphertext.split('.').map(x=>Buffer.from(x,'hex'));
 const cipher=createDecipheriv('aes-256-gcm',vaultKey(),iv);cipher.setAAD(Buffer.from('hisab-whatsapp-v1'));cipher.setAuthTag(tag);
 return Buffer.concat([cipher.update(Buffer.concat([part1,part2])),cipher.final()]).toString('utf8');
}
async function gateway(key,path,body,timeout=33000){
 let res,r;
 try{res=await fetch(base+path,{method:body?'POST':'GET',headers:{'x-api-key':key,...(body?{'content-type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{}),redirect:'error',signal:AbortSignal.timeout(timeout)})}catch{fail(body&&path!=='/otp/verify'?'WhatsApp submission could not be confirmed. Check your gateway before trying again.':'WhatsApp gateway did not respond. Please try later.',503)}
 // Preserve definitive rate-limit responses even if the gateway returns a non-JSON body.
 try{r=await res.json()}catch{if(res.status!==429)fail('Gateway returned an unconfirmed response.',503)}
 if(!res.ok||!r?.ok){
  const messages={400:'Gateway rejected the request.',401:'Gateway application key is invalid or revoked.',403:'Gateway application is disabled or lacks messaging access.',404:'The assigned WhatsApp device is unavailable.',409:'The application or assigned WhatsApp device is not ready. Check the gateway workspace.',429:'WhatsApp gateway limit reached. Try later.',504:'WhatsApp submission timed out. Delivery is unknown; check the gateway before retrying.',503:'WhatsApp gateway is temporarily unavailable.'};
  const status=[400,401,403,404,409,429,503,504].includes(res.status)?res.status:502;
  fail(res.status===400&&path==='/otp/verify'?'Invalid or expired verification code.':messages[res.status]||'WhatsApp gateway could not complete the request. Check the assigned device.',status);
 }
 return r;
}
const messages={approval_required:'A payment or recurring schedule needs your approval.',receipt_recorded:'A payment has been recorded.',payment_confirmed:'A payment or recurring schedule was confirmed.',payment_rejected:'A payment or recurring schedule was rejected.',payment_cancelled:'A pending payment or schedule was cancelled.',member_joined:'A new member joined your family circle.'};
export function createWhatsApp(pool,limit){
 async function config(){return one(pool,'SELECT encrypted_key,device_id,enabled,updated_at FROM hisab.gateway_settings WHERE singleton')}
 async function status(){const c=await config();return {configured:!!c,enabled:!!c?.enabled,deviceId:c?.device_id||null,updatedAt:c?.updated_at||null}}
 async function active(){const c=await config();if(!c?.enabled)fail('WhatsApp delivery is not configured yet.',503);const key=decryptKey(c.encrypted_key);if(!keyValid(key))fail('An administrator must replace the saved workspace key with an application key (sq_app_…).',503);return {key,deviceId:c.device_id}}
 async function devices(key){if(!keyValid(key))fail('Enter the application API key (sq_app_…) from your gateway workspace. Workspace keys cannot send messages.');const {app}=await gateway(key,'/app',null,15000);if(!idValid(app?.deviceId))fail('This application has no assigned WhatsApp device.',502);const r=await gateway(key,'/devices',null,12000);const d=(r.devices||[]).find(x=>x.id===app.deviceId);if(!d)fail('The assigned device is not available. Check your application settings.',502);return [{id:d.id,label:String(d.label||'Device').slice(0,80),status:String(app.deviceStatus==='connected'&&d.status!=='connected'?d.status:app.deviceStatus||d.status||'unknown').slice(0,30)}]}
 async function adminDevices(raw){const c=await config(),key=raw|| (c?decryptKey(c.encrypted_key):'');return {devices:await devices(key)}}
 async function save(identity,b){
  const c=await config(),key=b.key|| (c?decryptKey(c.encrypted_key):'');
  if(!idValid(b.deviceId)||typeof b.enabled!=='boolean')fail('Choose a WhatsApp device and status.');
  if(c&&!b.enabled&&!b.key&&c.device_id===b.deviceId){
   await pool.query('UPDATE hisab.gateway_settings SET enabled=false,updated_at=now(),updated_by=$1 WHERE singleton',[identity]);return status();
  }
  const list=await devices(key);const chosen=list.find(d=>d.id===b.deviceId);if(!chosen)fail('The selected device is not assigned to this application.');if(b.enabled&&chosen.status!=='connected')fail('Connect the assigned WhatsApp device in your gateway before enabling delivery. You can save it as paused.',409);
  const encrypted=encryptKey(key);
  await pool.query(`INSERT INTO hisab.gateway_settings(singleton,encrypted_key,device_id,enabled,updated_by) VALUES(true,$1,$2,$3,$4) ON CONFLICT(singleton) DO UPDATE SET encrypted_key=EXCLUDED.encrypted_key,device_id=EXCLUDED.device_id,enabled=EXCLUDED.enabled,updated_at=now(),updated_by=EXCLUDED.updated_by`,[encrypted,b.deviceId,b.enabled,identity]);return status();
 }
 async function test(id,b){
  if(b.consent!==true)fail('Confirm that you want a test message on your own verified WhatsApp number.');
  const p=await one(pool,'SELECT phone FROM hisab.whatsapp_profiles WHERE identity=$1 AND verified_at IS NOT NULL AND enabled',[id]);
  if(!p?.phone)fail('Verify your own WhatsApp number and enable notifications in Profile before testing.',409);
  const c=await active();await limit('wa-test-account:'+id,3,3600);
  const r=await gateway(c.key,'/messages',{phone:p.phone,deviceId:c.deviceId,consent:true,text:'Hisaab: Your WhatsApp gateway test message was submitted. No ledger data is included.'});
  if(r.status!=='submitted'||!idValid(r.messageId))fail('Gateway did not confirm submission. Check your gateway before retrying.',502);
  return {submitted:true};
 }
 async function profile(id){
  const [p,c]=await Promise.all([one(pool,'SELECT phone,enabled,verified_at,pending_phone,challenge_expires FROM hisab.whatsapp_profiles WHERE identity=$1',[id]),status()]);
  return {phone:p?.phone||null,enabled:!!p?.enabled,verified:!!p?.verified_at,pendingPhone:p?.challenge_expires&&new Date(p.challenge_expires)>new Date()?p.pending_phone:null,configured:c.enabled};
 }
 async function request(id,b){
  if(b.consent!==true)fail('Please confirm this is your number and that you consent to WhatsApp notifications.');
  const phone=phoneNumber(b.phone);await limit('wa-otp-account:'+id,2,3600);await limit('wa-otp-phone:'+createHash('sha256').update(phone).digest('hex'),2,3600);
  const existing=await one(pool,'SELECT identity FROM hisab.whatsapp_profiles WHERE phone=$1 AND identity<>$2',[phone,id]);if(existing)fail('This number is already linked to another Hisab account.',409);
  const c=await active(),r=await gateway(c.key,'/otp/send',{phone,deviceId:c.deviceId,consent:true});
  if(!idValid(r.challengeId))fail('Gateway did not return a valid challenge.',502);
  await pool.query(`INSERT INTO hisab.whatsapp_profiles(identity,pending_phone,challenge_id,challenge_expires) VALUES($1,$2,$3,now()+interval '5 minutes') ON CONFLICT(identity) DO UPDATE SET pending_phone=EXCLUDED.pending_phone,challenge_id=EXCLUDED.challenge_id,challenge_expires=EXCLUDED.challenge_expires,updated_at=now()`,[id,phone,r.challengeId]);return {ok:true};
 }
 async function verify(id,b){
  if(typeof b.otp!=='string'||!/^\d{6}$/.test(b.otp))fail('Enter the six-digit code.');
  await limit('wa-verify:'+id,8,3600);
  const p=await one(pool,'SELECT pending_phone,challenge_id FROM hisab.whatsapp_profiles WHERE identity=$1 AND challenge_expires>now()',[id]);
  if(!p?.challenge_id)fail('Request a new verification code first.');
  const c=await active(),r=await gateway(c.key,'/otp/verify',{phone:p.pending_phone,challengeId:p.challenge_id,otp:b.otp});
  if(r.verified!==true)fail('Verification was not accepted.');
  const result=await pool.query('UPDATE hisab.whatsapp_profiles SET phone=pending_phone,verified_at=now(),enabled=true,pending_phone=NULL,challenge_id=NULL,challenge_expires=NULL,updated_at=now() WHERE identity=$1 AND challenge_id=$2',[id,p.challenge_id]);
  if(!result.rowCount)fail('Verification was replaced by a newer request. Try again.',409);return {ok:true};
 }
 async function preference(id,b){
  if(typeof b.enabled!=='boolean')fail('Invalid preference.');
  const r=await pool.query('UPDATE hisab.whatsapp_profiles SET enabled=$2,updated_at=now() WHERE identity=$1 AND verified_at IS NOT NULL',[id,b.enabled]);if(!r.rowCount&&b.enabled)fail('Verify your WhatsApp number first.');if(!b.enabled)await pool.query("UPDATE hisab.whatsapp_outbox SET state='skipped',body=NULL WHERE identity=$1 AND state='queued'",[id]);return {ok:true};
 }
 async function queue(db,id,kind,event,body=null){
  if(!messages[kind])return;
  await db.query('SAVEPOINT whatsapp_queue');
  try{
   await db.query(`INSERT INTO hisab.whatsapp_outbox(identity,phone,kind,event_key,body) SELECT p.identity,p.phone,$2,$3,$4 FROM hisab.whatsapp_profiles p WHERE p.identity=$1 AND p.enabled AND p.verified_at IS NOT NULL AND EXISTS(SELECT 1 FROM hisab.gateway_settings WHERE singleton AND enabled) ON CONFLICT(event_key) DO NOTHING`,[id,kind,kind+':'+event+':'+id,body]);
   await db.query('RELEASE SAVEPOINT whatsapp_queue');
  }catch(e){await db.query('ROLLBACK TO SAVEPOINT whatsapp_queue');await db.query('RELEASE SAVEPOINT whatsapp_queue');console.warn('Hisab WhatsApp queue unavailable',e.code||e.name)}
 }
 let flushing=false,last=0;
 async function flush(force=false){
  if(process.env.HISAB_QA_NO_DELIVERY==='1'||flushing||(!force&&Date.now()-last<60000))return;
  flushing=true;last=Date.now();
  try{
   const setting=await config();if(!setting?.enabled)return;
   await pool.query("UPDATE hisab.whatsapp_outbox SET state='unknown',body=NULL WHERE state='sending' AND created_at<now()-interval '1 day'");
   await pool.query("UPDATE hisab.whatsapp_outbox SET state='skipped',body=NULL WHERE state='queued' AND created_at<=now()-interval '1 day'");const key=decryptKey(setting.encrypted_key);if(!keyValid(key))return;
   const jobs=(await pool.query(`WITH picked AS (SELECT q.id FROM hisab.whatsapp_outbox q JOIN hisab.whatsapp_profiles p ON p.identity=q.identity AND p.phone=q.phone AND p.enabled AND p.verified_at IS NOT NULL WHERE q.state='queued' AND q.next_attempt<=now() AND q.created_at>now()-interval '1 day' ORDER BY q.created_at FOR UPDATE OF q SKIP LOCKED LIMIT 3) UPDATE hisab.whatsapp_outbox q SET state='sending' FROM picked WHERE q.id=picked.id RETURNING q.id,q.identity,q.phone,q.kind,q.body`)).rows;
   await Promise.all(jobs.map(async j=>{
    let state='skipped',failureCode=null,messageId=null;
    try{
     const p=await one(pool,'SELECT 1 FROM hisab.whatsapp_profiles WHERE identity=$1 AND phone=$2 AND verified_at IS NOT NULL AND enabled',[j.identity,j.phone]);
     if(p){const result=await gateway(key,'/messages',{phone:j.phone,deviceId:setting.device_id,consent:true,text:(j.body?'Hisaab: '+j.body:'Hisab: '+messages[j.kind]+' Open your private ledger: https://ahmiiraj123.github.io/Softqira/hisab/')+'\n\nTo stop WhatsApp messages, open Hisaab → Profile → Notification preferences and turn off WhatsApp.'},40000);
       if(result.status!=='submitted'||!idValid(result.messageId))fail('Submission status not confirmed.',503);
       state='submitted';messageId=result.messageId;
     }
    }catch(e){
     failureCode=Number.isInteger(e.status)?'gateway_'+e.status:'internal_error';
     // 429 and 409 are explicit pre-send rejections; retry later within the original 24h window.
     // Timeouts/unknown responses are never retried, because the message may already have gone out.
     state=[429,409].includes(e.status)?'queued':[503,504].includes(e.status)||!e.status?'unknown':'failed';
     console.warn('Hisab WhatsApp result',failureCode,state);
    }
    await pool.query("UPDATE hisab.whatsapp_outbox SET state=$2,body=CASE WHEN $2='queued' THEN body ELSE NULL END,sent_at=CASE WHEN $2='submitted' THEN now() ELSE NULL END, next_attempt=CASE WHEN $2='queued' THEN now()+interval '15 minutes' ELSE next_attempt END,failure_code=$3,gateway_message_id=$4 WHERE id=$1 AND state='sending'",[j.id,state,failureCode,messageId]);
   }));
  }catch(e){console.warn('Hisab WhatsApp delivery unavailable',e.code||e.name)}finally{flushing=false}
 }
 return {status,adminDevices,save,test,profile,request,verify,preference,queue,flush};
}
