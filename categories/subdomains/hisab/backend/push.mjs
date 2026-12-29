import * as webpush from 'web-push';
import {createECDH, createHash} from 'node:crypto';

const KIND_TEXT={
 approval_required:'A payment needs your confirmation.',
 receipt_recorded:'A payment has been recorded by the recipient.',
 payment_confirmed:'A payment has been confirmed.',
 payment_rejected:'A payment has been rejected.',
 payment_cancelled:'A pending payment has been cancelled.',
 member_joined:'A new member has joined your family circle.',
 test:'Your Hisab notifications are working.'
};
const PUSH_SUBJECT='https://ahmiiraj123.github.io/Softqira/hisab/';
const liveUrl=PUSH_SUBJECT;
const keyHash=v=>createHash('sha256').update(v).digest('hex');
export function validSubscription(raw){
 if(!raw||typeof raw!=='object'||typeof raw.endpoint!=='string'||raw.endpoint.length>2048)throw new Error('Invalid push subscription.');
 let u;try{u=new URL(raw.endpoint)}catch{throw new Error('Invalid push endpoint.')}
 const host=u.hostname.toLowerCase();
 // Only established browser push providers; no arbitrary URLs or redirects.
 const allowed=host==='fcm.googleapis.com'||host==='updates.push.services.mozilla.com'||host==='web.push.apple.com'||host.endsWith('.push.apple.com')||host==='wns.windows.com'||host.endsWith('.notify.windows.com')||host==='webpush.push.apple.com'||host.endsWith('.push.services.mozilla.com');
 if(!allowed||u.protocol!=='https:'||u.port||u.username||u.password||u.hash||u.pathname==='/'||u.pathname.length<2)throw new Error('Unsupported push service.');
 const p=raw.keys?.p256dh,a=raw.keys?.auth;
 if(typeof p!=='string'||typeof a!=='string'||! /^[A-Za-z0-9_-]{87}$/.test(p)||! /^[A-Za-z0-9_-]{22}$/.test(a))throw new Error('Invalid push encryption keys.');
 let pub=Buffer.from(p,'base64url');if(pub.length!==65||pub[0]!==4||Buffer.from(a,'base64url').length!==16)throw new Error('Invalid push encryption keys.');
 try{let e=createECDH('prime256v1');e.generateKeys();e.computeSecret(pub)}catch{throw new Error('Invalid push encryption keys.')}
 return {endpoint:u.href,p256dh:p,auth:a,endpointHash:keyHash(u.href)};
}
export function createPush(pool,rawKeys=process.env.HISAB_VAPID_KEYS||''){
 let keys;try{keys=JSON.parse(rawKeys);if(typeof keys.publicKey!=='string'||typeof keys.privateKey!=='string')throw Error();webpush.setVapidDetails(PUSH_SUBJECT,keys.publicKey,keys.privateKey)}catch{keys=null}
 const ready=!!keys;
 const publicKey=keys?.publicKey||null;
 // Bind every subscription to the exact authenticated session/device; no push after logout or expiry.
 const liveSession=`(EXISTS(SELECT 1 FROM hisab.sessions x WHERE x.hash=s.session_hash AND x.member=s.identity AND NOT x.revoked AND x.expires_at>now()) OR EXISTS(SELECT 1 FROM hisab.account_sessions x WHERE x.hash=s.session_hash AND x.account=s.identity AND NOT x.revoked AND x.expires_at>now()))`;
 const one=async(db,q,params=[]) => (await db.query(q,params)).rows[0];
 let lastFlush=0,flushing=null;
 async function state(m){
  if(!ready)return {configured:false,publicKey:null,enabled:false};
  const r=await one(pool,'SELECT EXISTS(SELECT 1 FROM hisab.push_subscriptions WHERE identity=$1 AND session_hash=$2 AND active) AS enabled',[m.id,m.sessionHash]);
  return {configured:true,publicKey,enabled:!!r?.enabled};
 }
 async function subscribe(db,m,raw){
  if(!ready)throw Object.assign(Error('Push service is not configured.'),{status:503});
  let s;try{s=validSubscription(raw)}catch(e){throw Object.assign(e,{status:400})}
  await db.query('UPDATE hisab.push_subscriptions SET active=false,updated_at=now() WHERE identity=$1 AND session_hash=$2 AND endpoint_hash<>$3 AND active',[m.id,m.sessionHash,s.endpointHash]);
  await db.query(`INSERT INTO hisab.push_subscriptions(endpoint_hash,identity,session_hash,endpoint,p256dh,auth) VALUES($1,$2,$3,$4,$5,$6)
   ON CONFLICT(endpoint_hash) DO UPDATE SET identity=EXCLUDED.identity,session_hash=EXCLUDED.session_hash,endpoint=EXCLUDED.endpoint,p256dh=EXCLUDED.p256dh,auth=EXCLUDED.auth,active=true,updated_at=now()`,[s.endpointHash,m.id,m.sessionHash,s.endpoint,s.p256dh,s.auth]);
  return {ok:true,enabled:true};
 }
 async function unsubscribe(db,m){await db.query('UPDATE hisab.push_subscriptions SET active=false,updated_at=now() WHERE identity=$1 AND session_hash=$2 AND active',[m.id,m.sessionHash]);return {ok:true,enabled:false}}
 async function queue(db,identity,kind,event,family=null,openView=null){
  if(!ready||!KIND_TEXT[kind]||kind==='test')return;
  // Savepoint keeps a notification failure from interrupting the real ledger transaction.
  await db.query('SAVEPOINT hisab_push_queue');
  try{
   await db.query(`INSERT INTO hisab.push_outbox(identity,endpoint_hash,kind,event_key,family)
     SELECT s.identity,s.endpoint_hash,$2,$3,$4 FROM hisab.push_subscriptions s
     WHERE s.identity=$1 AND s.active AND COALESCE((SELECT p.push_enabled FROM hisab.notification_preferences p WHERE p.identity=s.identity),true) AND ${liveSession}
     ON CONFLICT(endpoint_hash,event_key) DO NOTHING`,[identity,kind,(openView==='recurring'?'recurring:':'')+kind+':'+event+':'+identity,family]);
   await db.query('RELEASE SAVEPOINT hisab_push_queue');
  }catch(e){await db.query('ROLLBACK TO SAVEPOINT hisab_push_queue');await db.query('RELEASE SAVEPOINT hisab_push_queue');console.error('Hisab push queue issue',e.code||e.name)}
 }
 async function send(s,kind,family=null,openView=null){
  const checked=validSubscription({endpoint:s.endpoint,keys:{p256dh:s.p256dh,auth:s.auth}});
  // Intentionally omit names, amounts and notes from lock-screen payloads.
  const payload=JSON.stringify({title:'Hisab',body:KIND_TEXT[kind]||'You have a new family ledger update.',url:liveUrl,kind,...(family?{circle:family}:{}),...(openView==='recurring'?{open:'recurring'}:{})});
  try{
   await webpush.sendNotification({endpoint:checked.endpoint,keys:{p256dh:checked.p256dh,auth:checked.auth}},payload,
    {TTL:kind==='test'?120:86400,urgency:kind==='approval_required'?'high':'normal',timeout:7000,contentEncoding:'aes128gcm',vapidDetails:{subject:PUSH_SUBJECT,publicKey:keys.publicKey,privateKey:keys.privateKey}});
   return 'sent';
  }catch(e){
   if(e.statusCode===404||e.statusCode===410){await pool.query('UPDATE hisab.push_subscriptions SET active=false,updated_at=now() WHERE endpoint_hash=$1 AND identity=$2 AND session_hash=$3',[s.endpoint_hash,s.identity,s.session_hash]);return 'expired'}
   // Never log push endpoint/key or private payload.
   console.warn('Hisab push provider declined or timed out',Number(e.statusCode)||e.code||e.name);return 'retry';
  }
 }
 async function test(m){
  if(!ready)throw Object.assign(Error('Push service is not ready.'),{status:503});
  const s=await one(pool,`SELECT s.* FROM hisab.push_subscriptions s WHERE s.identity=$1 AND s.session_hash=$2 AND s.active AND COALESCE((SELECT p.push_enabled FROM hisab.notification_preferences p WHERE p.identity=s.identity),true) AND ${liveSession} ORDER BY s.updated_at DESC LIMIT 1`,[m.id,m.sessionHash]);
  if(!s)throw Object.assign(Error('Enable notifications on this device first.'),{status:409});
  const r=await send(s,'test');return {accepted:r==='sent',expired:r==='expired'};
 }
 async function work(){
  try{
   await pool.query("UPDATE hisab.push_outbox SET state='failed',lease_until=NULL WHERE state IN ('queued','sending') AND expires_at<=now()");
   const jobs=(await pool.query(`WITH picked AS (
    SELECT q.id FROM hisab.push_outbox q JOIN hisab.push_subscriptions s ON s.endpoint_hash=q.endpoint_hash AND s.identity=q.identity
    WHERE q.expires_at>now() AND q.attempts<4 AND s.active AND COALESCE((SELECT p.push_enabled FROM hisab.notification_preferences p WHERE p.identity=s.identity),true) AND ${liveSession} AND
     ((q.state='queued' AND q.next_attempt<=now()) OR (q.state='sending' AND q.lease_until<now()))
    ORDER BY q.created_at FOR UPDATE OF q SKIP LOCKED LIMIT 12)
    UPDATE hisab.push_outbox q SET state='sending',attempts=q.attempts+1,lease_until=now()+interval '90 seconds'
    FROM picked WHERE q.id=picked.id RETURNING q.id,q.identity,q.endpoint_hash,q.kind,q.family,q.event_key`)).rows;
   await Promise.all(jobs.map(async j=>{
    // Recheck ownership and the session after claiming the job.
    const s=await one(pool,`SELECT s.* FROM hisab.push_subscriptions s WHERE s.endpoint_hash=$1 AND s.identity=$2 AND s.active AND COALESCE((SELECT p.push_enabled FROM hisab.notification_preferences p WHERE p.identity=s.identity),true) AND ${liveSession}`,[j.endpoint_hash,j.identity]);
    let result='expired';if(s){try{result=await send(s,j.kind,j.family,j.event_key.startsWith('recurring:')?'recurring':null)}catch{result='retry'}}
    if(result==='sent')await pool.query("UPDATE hisab.push_outbox SET state='sent',sent_at=now(),lease_until=NULL WHERE id=$1 AND state='sending'",[j.id]);
    else if(result==='expired')await pool.query("UPDATE hisab.push_outbox SET state='failed',lease_until=NULL WHERE id=$1 AND state='sending'",[j.id]);
    else await pool.query("UPDATE hisab.push_outbox SET state=CASE WHEN attempts>=4 THEN 'failed' ELSE 'queued' END,next_attempt=now()+make_interval(mins=>LEAST(30,attempts*2)),lease_until=NULL WHERE id=$1 AND state='sending'",[j.id]);
   }));
  }catch(e){console.error('Hisab push delivery queue error',e.code||e.name)}
 }
 async function flush(force=false){if(process.env.HISAB_QA_NO_DELIVERY==='1'||!ready)return;if(flushing){if(!force)return;await flushing}if(!force&&Date.now()-lastFlush<60000)return;lastFlush=Date.now();const run=work();flushing=run;try{await run}finally{if(flushing===run)flushing=null}}
 return {ready,publicKey,state,subscribe,unsubscribe,queue,test,flush};
}
