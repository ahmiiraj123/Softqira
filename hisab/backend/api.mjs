import {startAuthorization,finishAuthorization,findLink,issueLinkGrant,consumeLinkGrant,linkVerified} from './identity.mjs';
// Neon deployment pipeline: build this entrypoint into the function's index.mjs bundle.
import pg from 'pg';
import nodemailer from 'nodemailer';
import {randomBytes,createHash,scrypt as scryptCb,timingSafeEqual} from 'node:crypto';
import {promisify} from 'node:util';
import {createPush} from './push.mjs';
import {createWhatsApp} from './gateway.mjs';
import {loadInbox,markInboxRead} from './inbox.mjs';
import {validScheduleDate,localDay,onOrAfter,nextOccurrence,photoData} from './recurring.mjs';
const scrypt=promisify(scryptCb);
const pool=new pg.Pool({connectionString:process.env.DATABASE_URL,max:4,connectionTimeoutMillis:10000,idleTimeoutMillis:30000});
pool.on('error',()=>console.error('Hisab idle DB connection error'));
const push=createPush(pool);
const origin='https://ahmiiraj123.github.io';
const hash=v=>createHash('sha256').update(v).digest('hex');
const token=()=>randomBytes(32).toString('hex');
const err=(message,status=400)=>{throw Object.assign(new Error(message),{status})};
const str=(v,max,min=1)=>{if(typeof v!=='string'||v.trim().length<min||v.trim().length>max)err('Invalid or missing information.');return v.trim()};
const user=v=>{v=str(v,40,3).toLowerCase();if(!/^[a-z0-9_.-]+$/.test(v))err('Use letters, numbers, dot, underscore or hyphen for your username.');return v};
const pw=v=>{if(typeof v!=='string'||v.length<12||v.length>128)err('Password must contain 12–128 characters.');return v};
const uuid=v=>{if(typeof v!=='string'||! /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v))err('Invalid record.');return v};
const secret=v=>typeof v==='string'&&/^[a-f0-9]{48,64}$/.test(v)?v:err('Invalid or expired code.',401);
const passwordHash=async v=>{const salt=randomBytes(16).toString('hex');return salt+':'+(await scrypt(v,salt,64)).toString('hex')};
const matches=async(v,h)=>{const [salt,expected]=h.split(':');const actual=await scrypt(v,salt,64);return timingSafeEqual(actual,Buffer.from(expected,'hex'))};
const one=async(db,sql,values=[]) => (await db.query(sql,values)).rows[0];
const rows=async(db,sql,values=[]) => (await db.query(sql,values)).rows;
async function transaction(fn){const c=await pool.connect();try{await c.query('BEGIN');const result=await fn(c);await c.query('COMMIT');return result}catch(e){await c.query('ROLLBACK').catch(()=>{});throw e}finally{c.release()}}
async function limit(scope,n,seconds=60){let result=await one(pool,`INSERT INTO hisab.rate_limits(scope,bucket) VALUES($1,floor(extract(epoch from now())/$2::int)::bigint) ON CONFLICT(scope,bucket) DO UPDATE SET count=hisab.rate_limits.count+1 RETURNING count`,[scope+':'+seconds,seconds]);if(result.count>n)err('Too many requests. Please try again shortly.',429)}
const whatsapp=createWhatsApp(pool,limit);
async function session(db,id,standalone=false){const key=token();await db.query(standalone?'INSERT INTO hisab.account_sessions(hash,account) VALUES($1,$2)':'INSERT INTO hisab.sessions(hash,member) VALUES($1,$2)',[hash(key),id]);return key}
async function authenticate(req){
 const key=req.headers.get('authorization')?.match(/^Bearer ([a-f0-9]{64})$/)?.[1];if(!key)err('Sign in to continue.',401);
 const h=hash(key);
 let m=await one(pool,`SELECT m.id,m.family,m.name,m.username,m.owner,s.last_seen FROM hisab.sessions s JOIN hisab.members m ON m.id=s.member WHERE s.hash=$1 AND NOT s.revoked AND s.expires_at>now() AND m.account_identity IS NULL`,[h]),standalone=false;
 if(!m){standalone=true;m=await one(pool,`SELECT a.id,m.family,COALESCE(m.name,a.name) AS name,a.username,COALESCE(m.owner,false) AS owner,s.last_seen FROM hisab.account_sessions s JOIN hisab.accounts a ON a.id=s.account LEFT JOIN hisab.members m ON m.id=a.id WHERE s.hash=$1 AND NOT s.revoked AND s.expires_at>now() AND (a.claimed_at IS NULL OR m.id IS NOT NULL)`,[h])}
 if(!m)err('Your session has expired. Sign in again.',401);
 if(Date.now()-new Date(m.last_seen).getTime()>86400000)await pool.query(standalone?"UPDATE hisab.account_sessions SET expires_at=now()+interval '90 days',last_seen=now() WHERE hash=$1 AND NOT revoked":"UPDATE hisab.sessions SET expires_at=now()+interval '90 days',last_seen=now() WHERE hash=$1 AND NOT revoked",[h]);
 return {...m,accountId:m.id,sessionHash:h,standalone};
}
async function audit(db,m,event,id=null){await db.query('INSERT INTO hisab.audit(family,actor,event,entry) VALUES($1,$2,$3,$4)',[m.family,m.id,event,id])}
async function lock(db,m){
 const f=await one(db,'SELECT id,archived_at FROM hisab.families WHERE id=$1 FOR UPDATE',[m.family]);
 if(!f||f.archived_at)err('This circle is no longer available.',403);
 if(m.accountId&&!await one(db,'SELECT id FROM hisab.members WHERE id=$1 AND family=$2 AND COALESCE(account_identity,id)=$3 AND left_at IS NULL',[m.id,m.family,m.accountId]))err('You no longer belong to this circle.',403);
}
function receipt(v){if(v==null||v==='')return null;if(typeof v!=='string'||v.length>700000||!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(v))err('Receipt must be a JPEG, PNG or WebP image up to 500 KB.');return v}
function amount(v){if(!Number.isSafeInteger(v)||v<1||v>1000000000)err('Enter a valid positive amount, up to 10,000,000.00.');return v}
function date(v){if(typeof v!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(v)||Number.isNaN(Date.parse(v+'T00:00:00Z'))||new Date(v+'T00:00:00Z').toISOString().slice(0,10)!==v||v<'1900-01-01'||v>new Date(Date.now()+86400000).toISOString().slice(0,10))err('Select a valid payment date.');return v}
async function validateTransfer(db,e){if(e.kind==='loan')return;
if(e.kind==='repayment'){const r=await one(db,`SELECT COALESCE(sum(CASE WHEN sender=$2 AND recipient=$3 THEN amount WHEN sender=$3 AND recipient=$2 THEN -amount ELSE 0 END),0)::bigint AS net FROM hisab.entries WHERE family=$1 AND status='confirmed' AND currency=$4`,[e.family,e.recipient,e.sender,e.currency]);if(Number(r.net)<e.amount)err('Repayment exceeds the confirmed amount owed between these members.')}
if(e.kind==='settlement'){const r=await one(db,`SELECT COALESCE(sum(CASE WHEN sender=$2 THEN amount WHEN recipient=$2 THEN -amount ELSE 0 END),0) AS payer,COALESCE(sum(CASE WHEN sender=$3 THEN amount WHEN recipient=$3 THEN -amount ELSE 0 END),0) AS payee FROM hisab.entries WHERE family=$1 AND currency=$4 AND status='confirmed'`,[e.family,e.sender,e.recipient,e.currency]);if(Math.min(-Number(r.payer),Number(r.payee))<e.amount)err('Balances changed. Record a smaller settlement or refresh the ledger.')}
}
const MAIL_URL=process.env.HISAB_GOOGLE_MAIL_URL||'',MAIL_SECRET=process.env.HISAB_GOOGLE_MAIL_SECRET||'';
const relayReady=/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(MAIL_URL)&&/^[a-f0-9]{64}$/.test(MAIL_SECRET);
const SMTP_USER=(process.env.HISAB_SMTP_USER||'').trim().toLowerCase(),SMTP_PASS=(process.env.HISAB_SMTP_APP_PASSWORD||'').replace(/\s/g,'');
const smtpReady=/^[a-z0-9.+_-]+@(gmail|googlemail)\.com$/.test(SMTP_USER)&&/^[a-zA-Z0-9]{16}$/.test(SMTP_PASS);
const mailReady=smtpReady||relayReady;
const smtp=smtpReady?nodemailer.createTransport({host:'smtp.gmail.com',port:465,secure:true,auth:{user:SMTP_USER,pass:SMTP_PASS},tls:{servername:'smtp.gmail.com',minVersion:'TLSv1.2',rejectUnauthorized:true},connectionTimeout:6000,greetingTimeout:6000,socketTimeout:12000,disableFileAccess:true,disableUrlAccess:true,logger:false,debug:false}):null;

const appUrl='https://ahmiiraj123.github.io/Softqira/hisab/';
function emailAddress(v){if(typeof v!=='string')err('Enter a valid email address.');v=v.trim().toLowerCase();if(v.length>254||! /^[a-z0-9.!#$%&'*+\/=?^_\`{|}~-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(v))err('Enter a valid email address.');return v}
const mailSubjects={verify:'Verify your Hisab email',approval_required:'Hisab: payment needs your confirmation',receipt_recorded:'Hisab: payment received and recorded',payment_confirmed:'Hisab: payment confirmed',payment_rejected:'Hisab: payment rejected',payment_cancelled:'Hisab: payment cancelled'};
const mailText={approval_required:'A payment was recorded in your family circle and needs your confirmation.',receipt_recorded:'A payment you made was acknowledged by the recipient and recorded in your family circle.',payment_confirmed:'A payment you recorded has been confirmed by its recipient.',payment_rejected:'The recipient rejected a payment record involving you.',payment_cancelled:'The sender cancelled a pending payment request involving you.'};
async function emailState(db,id){const p=await one(db,'SELECT email,verified_at,pending_email,notifications FROM hisab.email_profiles WHERE identity=$1',[id]);return {address:p?.email||null,pending:p?.pending_email||null,verified:!!p?.verified_at,notifications:p?.notifications??true,deliveryConfigured:mailReady}}
async function prepareEmail(db,identity,email){
 const old=await one(db,'SELECT email,pending_email,requested_at FROM hisab.email_profiles WHERE identity=$1 FOR UPDATE',[identity]);
 if(old?.email===email&&!old.pending_email)return {verified:true,queued:false};
 if(old?.requested_at&&Date.now()-new Date(old.requested_at).getTime()<60000)err('Please wait a minute before requesting another verification message.',429);
 const claimed=await one(db,'SELECT identity FROM hisab.email_profiles WHERE email=$1 AND identity<>$2',[email,identity]);if(claimed)err('This email is already linked to another account.',409);
 const code=token(),h=hash(code);
 await db.query(`INSERT INTO hisab.email_profiles(identity,pending_email,verify_hash,verify_expires,requested_at) VALUES($1,$2,$3,now()+interval '30 minutes',now()) ON CONFLICT(identity) DO UPDATE SET pending_email=EXCLUDED.pending_email,verify_hash=EXCLUDED.verify_hash,verify_expires=EXCLUDED.verify_expires,requested_at=now()`,[identity,email,mailReady?h:null]);
 if(mailReady){await db.query(`INSERT INTO hisab.email_outbox(identity,recipient,kind,event_key,body,expires_at) VALUES($1,$2,'verify',$3,$4,now()+interval '30 minutes')`,[identity,email,'verify:'+h,'Verify your Hisab email using this link (valid for 30 minutes):\n'+appUrl+'#verify='+code+'\nIf you did not request this, ignore this email.'])}
 return {verified:false,queued:mailReady};
}
async function notice(db,identity,kind,entry){
 const target=await one(db,'SELECT COALESCE(account_identity,id) AS identity,family FROM hisab.members WHERE id=$1 AND left_at IS NULL',[identity]);if(!target)return;
 await push.queue(db,target.identity,kind,entry,target.family);
 const e=await one(db,`SELECT e.kind,e.currency,e.amount,e.note,e.receipt IS NOT NULL AS has_receipt,e.recurring_id,to_char(e.occurred,'DD Mon YYYY') AS payment_date,e.status,f.name AS family_name,s.name AS sender_name,r.name AS recipient_name FROM hisab.entries e JOIN hisab.families f ON f.id=e.family JOIN hisab.members s ON s.id=e.sender AND s.family=e.family JOIN hisab.members r ON r.id=e.recipient AND r.family=e.family WHERE e.id=$1 AND $2 IN (e.sender,e.recipient)`,[entry,identity]);
 if(!e||!mailText[kind])return;
 const clean=v=>String(v??'').replace(/\s+/g,' ').trim();
 const label={loan:'Loan',repayment:'Repayment',settlement:'Settlement'}[e.kind];
 const status={pending:'Pending — awaiting recipient confirmation',confirmed:'Confirmed',rejected:'Rejected by recipient',cancelled:'Cancelled by sender'}[e.status];
 const details=['Transaction details:', 'Circle: '+clean(e.family_name),'Sender: '+clean(e.sender_name),'Recipient: '+clean(e.recipient_name),'Amount: '+e.currency+' '+(Number(e.amount)/100).toFixed(2),'Type: '+label,'Date: '+e.payment_date,'Status: '+status,'Payment note: '+(clean(e.note)||'Not provided'),'Receipt: '+(e.has_receipt?'Available in Hisaab':'Not attached')].join('\n');
 const body=(e.recurring_id?'An approved recurring payment was automatically marked as confirmed in your circle.':mailText[kind])+'\n\n'+details+'\n\nOpen Hisab to review your private ledger: '+appUrl+'?circle='+target.family+'&open=activity';
 await whatsapp.queue(db,target.identity,kind,entry,body);
 const p=await one(db,'SELECT email FROM hisab.email_profiles WHERE identity=$1 AND email IS NOT NULL AND verified_at IS NOT NULL AND notifications',[target.identity]);if(!p)return;
 await db.query("INSERT INTO hisab.email_outbox(identity,recipient,kind,event_key,body) VALUES($1,$2,$3,$4,$5) ON CONFLICT(event_key) DO NOTHING",[target.identity,p.email,kind,kind+':'+entry+':'+target.identity,body]);
}
async function sendQueuedMail(j){
 if(smtp){
  await limit('mail-smtp-transmit',85,86400);
  const info=await smtp.sendMail({from:{name:'Hisab',address:SMTP_USER},to:{address:j.recipient},subject:mailSubjects[j.kind],text:j.body,messageId:'<hisab-'+j.id+'@hisab.softqira.invalid>',disableFileAccess:true,disableUrlAccess:true});
  if(!info.accepted?.length)throw Error('mail not accepted');
 }else{
  const r=await fetch(MAIL_URL,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({secret:MAIL_SECRET,id:j.id,to:j.recipient,kind:j.kind,subject:mailSubjects[j.kind],body:j.body}),signal:AbortSignal.timeout(10000)});
  const result=await r.json();if(!r.ok||result.ok!==true)throw Error('mail unavailable');
 }
}
let lastMailFlush=0;
async function flushMail(force=false){
 if(process.env.HISAB_QA_NO_DELIVERY==='1'||!mailReady||(!force&&Date.now()-lastMailFlush<60000))return;lastMailFlush=Date.now();
 try{
  await pool.query("UPDATE hisab.email_outbox SET state='failed',body='' WHERE state IN ('queued','sending') AND expires_at<=now()");
  const jobs=await rows(pool,`WITH picked AS (SELECT q.id FROM hisab.email_outbox q JOIN hisab.email_profiles p ON p.identity=q.identity WHERE q.expires_at>now() AND q.attempts<5 AND ((q.state='queued' AND q.next_attempt<=now()) OR (q.state='sending' AND q.lease_until<now())) AND ((q.kind='verify' AND q.recipient=p.pending_email AND q.event_key='verify:'||p.verify_hash) OR (q.kind<>'verify' AND q.recipient=p.email AND p.notifications AND p.verified_at IS NOT NULL)) ORDER BY q.created_at FOR UPDATE OF q SKIP LOCKED LIMIT 2) UPDATE hisab.email_outbox q SET state='sending',attempts=q.attempts+1,lease_until=now()+interval '2 minutes' FROM picked WHERE q.id=picked.id RETURNING q.id,q.recipient,q.kind,q.body,q.attempts`);
  await Promise.all(jobs.map(async j=>{
   try{await sendQueuedMail(j);await pool.query("UPDATE hisab.email_outbox SET state='sent',sent_at=now(),body='',lease_until=NULL WHERE id=$1 AND state='sending'",[j.id])}
   catch{await pool.query("UPDATE hisab.email_outbox SET state=CASE WHEN attempts>=5 THEN 'failed' ELSE 'queued' END,body=CASE WHEN attempts>=5 THEN '' ELSE body END,next_attempt=now()+make_interval(mins=>LEAST(60,attempts*5)),lease_until=NULL WHERE id=$1 AND state='sending'",[j.id])}
  }));
 }catch(e){console.error('Hisab mail queue failed',e.code||e.name)}
}
// Request/decision notices reuse the existing private notification infrastructure;
// email text explicitly identifies the recurrence, while lock-screen text stays generic.
async function recurringNotice(db,member,kind,r,message){
 const target=await one(db,'SELECT COALESCE(account_identity,id) AS identity FROM hisab.members WHERE id=$1 AND family=$2 AND left_at IS NULL',[member,r.family]);if(!target)return;
 await push.queue(db,target.identity,kind,r.id,r.family,'recurring');
 if(![r.sender,r.recipient].includes(member))return;
 const detail=await one(db,'SELECT f.name AS circle,s.name AS sender,r.name AS recipient FROM hisab.families f JOIN hisab.members s ON s.family=f.id AND s.id=$2 JOIN hisab.members r ON r.family=f.id AND r.id=$3 WHERE f.id=$1',[r.family,r.sender,r.recipient]);
 if(!detail)return;
 const clean=v=>String(v??'').replace(/\s+/g,' ').trim();
 const body=[message,'','Recurring payment details:','Circle: '+clean(detail.circle),'Sender: '+clean(detail.sender),'Recipient: '+clean(detail.recipient),'Amount: '+r.currency+' '+(Number(r.amount)/100).toFixed(2),'Type: '+r.kind,'Frequency: '+r.frequency,'Start: '+r.start_date,'End: '+(r.end_date||'Until stopped'),'Time zone: '+r.timezone,'Payment note: '+(clean(r.note)||'Not provided'),'','Review in Hisab: '+appUrl+'?circle='+r.family+'&open=recurring'].join('\n');
 await whatsapp.queue(db,target.identity,kind,'recurring:'+r.id,body);
 const p=await one(db,'SELECT email FROM hisab.email_profiles WHERE identity=$1 AND email IS NOT NULL AND verified_at IS NOT NULL AND notifications',[target.identity]);if(!p)return;
 await db.query("INSERT INTO hisab.email_outbox(identity,recipient,kind,event_key,body) VALUES($1,$2,$3,$4,$5) ON CONFLICT(event_key) DO NOTHING",[target.identity,p.email,kind,'recurring:'+kind+':'+r.id+':'+target.identity,body]);
}
const recurringColumns="id,family,sender,recipient,creator,approver,kind,currency,amount,note,frequency,timezone,to_char(start_date,'YYYY-MM-DD') AS start_date,to_char(end_date,'YYYY-MM-DD') AS end_date,to_char(next_due,'YYYY-MM-DD') AS next_due,status,last_error,created_at,decided_at,stopped_by";
function scheduleDate(v){if(!validScheduleDate(v))err('Choose a valid schedule date.');return v}
async function processRule(db,r){
 let count=0;
 const today=localDay(r.timezone);
 while(r.status==='active'&&r.next_due&&r.next_due<=today&&count<12){
  const due=r.next_due;
  if(r.end_date&&due>r.end_date){await db.query("UPDATE hisab.recurring_payments SET status='completed',next_due=NULL WHERE id=$1",[r.id]);r.status='completed';break}
  // An occurrence has a unique key; a DB transaction makes insertion, approvals and advancing the schedule atomic.
  const existing=await one(db,'SELECT id FROM hisab.entries WHERE recurring_id=$1 AND recurring_due=$2',[r.id,due]);
  if(!existing){
   let problem='';
   const capacity=await one(db,'SELECT count(*)::int AS n FROM hisab.entries WHERE family=$1',[r.family]);
   if(capacity.n>=2500)problem='Ledger capacity reached.';
   if(!problem){try{await validateTransfer(db,r)}catch(e){if(e.status===400)problem=e.message;else throw e}}
   if(problem){
    await db.query("UPDATE hisab.recurring_payments SET status='paused',last_error=$2,inbox_status_at=now() WHERE id=$1",[r.id,problem]);r.status='paused';
    await recurringNotice(db,r.creator,'payment_cancelled',r,'This recurring payment is paused: '+problem+' No payment was recorded for '+due+'.');
    await recurringNotice(db,r.approver,'payment_cancelled',r,'This recurring payment is paused: '+problem+' No payment was recorded for '+due+'.');break;
   }
   const e=await one(db,"INSERT INTO hisab.entries(family,sender,recipient,creator,kind,currency,amount,note,occurred,status,decided_at,recurring_id,recurring_due) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,'confirmed',now(),$10,$9) RETURNING id",[r.family,r.sender,r.recipient,r.creator,r.kind,r.currency,r.amount,r.note,due,r.id]);
   await db.query("INSERT INTO hisab.approvals(family,entry,member,decision) VALUES($1,$2,$3,'approved'),($1,$2,$4,'approved')",[r.family,e.id,r.creator,r.approver]);
   await audit(db,{family:r.family,id:r.creator},'recurring_payment_recorded',e.id);
   await notice(db,r.sender,'payment_confirmed',e.id);await notice(db,r.recipient,'payment_confirmed',e.id);
   count++;
  }
  const next=nextOccurrence(r.start_date,r.frequency,due);
  const finished=!!(r.end_date&&next>r.end_date);r.next_due=finished?null:next;r.status=finished?'completed':'active';
  await db.query('UPDATE hisab.recurring_payments SET next_due=$2,status=$3,last_error=NULL WHERE id=$1',[r.id,r.next_due,r.status]);
 }
 return count;
}
async function processDue(family=null){
 // Request fallback only processes an authenticated member's selected circle.
 const candidates=await rows(pool,"SELECT id,family FROM hisab.recurring_payments WHERE status='active' AND next_due<=(now() AT TIME ZONE timezone)::date AND ($1::uuid IS NULL OR family=$1) ORDER BY next_due,id LIMIT 40",[family]);
 let processed=0;
 for(const candidate of candidates){
  try{processed+=await transaction(async c=>{
   await lock(c,candidate);
   const rule=await one(c,'SELECT '+recurringColumns+' FROM hisab.recurring_payments WHERE id=$1 AND family=$2 FOR UPDATE',[candidate.id,candidate.family]);
   return rule?processRule(c,rule):0;
  })}catch(e){console.error('Hisab recurring rule could not be processed',e.code||e.name)}
 }
 return processed;
}
async function profileState(id){const p=await one(pool,'SELECT photo,completed_at FROM hisab.profiles WHERE identity=$1',[id]);return {photo:p?.photo||null,completed:!!p?.completed_at}}
async function syncVersion(id){
 const r=await one(pool,`WITH circles AS (SELECT m.family FROM hisab.members m JOIN hisab.families f ON f.id=m.family WHERE COALESCE(m.account_identity,m.id)=$1 AND m.left_at IS NULL AND f.archived_at IS NULL)
 SELECT md5(jsonb_build_array(
  (SELECT jsonb_agg(family ORDER BY family) FROM circles),
  (SELECT jsonb_build_array(max(a.id),count(*)) FROM hisab.audit a JOIN circles c ON c.family=a.family),
  (SELECT jsonb_agg(jsonb_build_array(m.id,m.name,m.left_at,p.updated_at) ORDER BY m.id) FROM hisab.members m JOIN circles c ON c.family=m.family LEFT JOIN hisab.profiles p ON p.identity=COALESCE(m.account_identity,m.id)),
  (SELECT jsonb_build_array(updated_at) FROM hisab.profiles WHERE identity=$1),
  (SELECT jsonb_build_array(email,verified_at,pending_email,notifications) FROM hisab.email_profiles WHERE identity=$1),
  (SELECT updated_at FROM hisab.notification_preferences WHERE identity=$1),
  (SELECT read_at FROM hisab.inbox_read_state WHERE identity=$1),
  (SELECT max(r.inbox_status_at) FROM hisab.recurring_payments r JOIN circles c ON c.family=r.family),
  (SELECT updated_at FROM hisab.whatsapp_profiles WHERE identity=$1),
  (SELECT updated_at FROM hisab.gateway_settings WHERE singleton),
  (SELECT count(*) FROM hisab.push_subscriptions WHERE identity=$1 AND active),
  (SELECT count(*) FROM hisab.platform_admins WHERE identity=$1)
 )::text) AS revision`,[id]);return r.revision;
}
async function isAdmin(id){return !!await one(pool,'SELECT 1 FROM hisab.platform_admins WHERE identity=$1',[id])}
async function adminOverview(){
 const counts=await one(pool,`SELECT ((SELECT count(*) FROM hisab.members WHERE account_identity IS NULL)+(SELECT count(*) FROM hisab.accounts WHERE claimed_at IS NULL))::int AS accounts,(SELECT count(*)::int FROM hisab.families) AS circles,(SELECT count(*)::int FROM hisab.entries) AS transactions,(SELECT count(*)::int FROM hisab.whatsapp_profiles WHERE enabled AND verified_at IS NOT NULL) AS whatsapp`);
 const accounts=await rows(pool,`WITH a AS (SELECT id,name,username,created_at FROM hisab.members WHERE account_identity IS NULL UNION ALL SELECT id,name,username,created_at FROM hisab.accounts WHERE claimed_at IS NULL) SELECT a.id,a.name,a.username,a.created_at,p.photo,EXISTS(SELECT 1 FROM hisab.platform_admins x WHERE x.identity=a.id) AS admin FROM a LEFT JOIN hisab.profiles p ON p.identity=a.id ORDER BY a.created_at DESC LIMIT 100`);
 const delivery=await rows(pool,"SELECT state,count(*)::int AS count FROM hisab.whatsapp_outbox GROUP BY state");
 return {counts,accounts,delivery,gateway:await whatsapp.status()};
}

async function ssoSession(id,db=pool){
 const member=await one(db,'SELECT id FROM hisab.members WHERE id=$1 AND account_identity IS NULL',[id]);
 const account=!member&&await one(db,'SELECT id FROM hisab.accounts WHERE id=$1 AND claimed_at IS NULL',[id]);
 if(!member&&!account)err('Existing account unavailable.',403);
 const k=token(),h=hash(k);await db.query(member?"INSERT INTO hisab.sessions(hash,member,expires_at) VALUES($1,$2,now()+interval '1 hour')":"INSERT INTO hisab.account_sessions(hash,account,expires_at) VALUES($1,$2,now()+interval '1 hour')",[h,id]);return {token:k}
}
async function ssoAction(req,b){
 const incoming=req.headers.get('origin'),isCustom=incoming==='https://hisab.softqira.com'&&process.env.SSO_CUSTOM_ORIGIN===incoming;
 const cfg={issuer:process.env.SSO_ISSUER,clientId:process.env.SSO_CLIENT_ID,resource:process.env.SSO_RESOURCE,redirectUri:isCustom?process.env.SSO_CUSTOM_REDIRECT_URI:process.env.SSO_REDIRECT_URI,jwksUrl:process.env.SSO_ISSUER+'/.well-known/jwks.json'};
 if(process.env.SSO_ENABLED!=='true'||(!isCustom&&incoming!==process.env.SSO_ORIGIN)||!cfg.redirectUri)err('Softqira sign-in is unavailable on this address.',403);
 await limit('sso-public',80);
 try{
  if(b.action==='sso_start')return startAuthorization(pool,cfg,b.binding);
  if(b.action==='sso_finish'){
   const i=await finishAuthorization(pool,cfg,{state:b.state,binding:b.binding,code:b.code});
   const id=await findLink(pool,i);
   if(id)return ssoSession(id);
   return {linkRequired:true,grant:await issueLinkGrant(pool,i,b.binding)}
  }
  if(b.action==='sso_link'){
   const login=typeof b.username==='string'&&b.username.includes('@')?emailAddress(b.username):user(b.username);await limit('sso-link:'+hash(login),8,300);const p=pw(b.password),email=login.includes('@');
   let m=await one(pool,email?'SELECT m.id,m.password_hash FROM hisab.members m JOIN hisab.email_profiles p ON p.identity=m.id WHERE p.email=$1 AND p.verified_at IS NOT NULL AND m.account_identity IS NULL':'SELECT id,password_hash FROM hisab.members WHERE username=$1 AND account_identity IS NULL',[login]);
   if(!m)m=await one(pool,email?'SELECT a.id,a.password_hash FROM hisab.accounts a JOIN hisab.email_profiles p ON p.identity=a.id WHERE p.email=$1 AND p.verified_at IS NOT NULL AND a.claimed_at IS NULL':'SELECT id,password_hash FROM hisab.accounts WHERE username=$1 AND claimed_at IS NULL',[login]);
   if(!await matches(p,m?.password_hash||'00000000000000000000000000000000:'+ '00'.repeat(64))||!m)err('Incorrect existing username or password.',401);
   return transaction(async c=>{const identity=await consumeLinkGrant(c,b.grant,b.binding);await linkVerified(c,identity,{localId:m.id,freshPasswordProof:true});return ssoSession(m.id,c)})
  }
  if(b.action==='sso_create'){
   const name=str(b.name,50),username=user(b.username);
   return transaction(async c=>{
    const identity=await consumeLinkGrant(c,b.grant,b.binding);
    if(await one(c,'SELECT identity FROM hisab.email_profiles WHERE email=$1 OR pending_email=$1',[identity.email]))err('Link your existing Hisaab account instead.',409);
    if(await one(c,'SELECT id FROM hisab.members WHERE username=$1',[username]))err('Username is already taken.',409);
    const ph=randomBytes(16).toString('hex')+':'+randomBytes(64).toString('hex');
    const a=await one(c,'INSERT INTO hisab.accounts(name,username,password_hash) VALUES($1,$2,$3) RETURNING id',[name,username,ph]);
    await c.query('INSERT INTO hisab.email_profiles(identity,email,verified_at,notifications) VALUES($1,$2,now(),false)',[a.id,identity.email]);
    await linkVerified(c,identity,{localId:a.id,freshPasswordProof:true});
    return ssoSession(a.id,c)
   })
  }
  err('Unknown action.',404);
 }catch(e){if(e.status)throw e;if(e.code==='23505'||/already linked|duplicate|unique/i.test(e.message||''))err('Account already linked or username taken.',409);console.error('Hisaab central login rejected',e.code||e.name);err('Softqira sign-in failed or expired. Please start again.',400)}
}

async function action(req,b){
const a=b.action;
if(typeof a==='string'&&a.startsWith('sso_'))return ssoAction(req,b);
if(a==='verify_email'){
 await limit('verify-email-public',40);
 const h=hash(secret(b.code));
 return transaction(async c=>{const p=await one(c,"SELECT identity,pending_email FROM hisab.email_profiles WHERE verify_hash=$1 AND verify_expires>now() AND pending_email IS NOT NULL FOR UPDATE",[h]);if(!p)err('This verification link is invalid or expired. Request a new link in Hisab.',400);
 if(await one(c,'SELECT identity FROM hisab.email_profiles WHERE email=$1 AND identity<>$2',[p.pending_email,p.identity]))err('This email is already linked to another account.',409);
 await c.query('UPDATE hisab.email_profiles SET email=pending_email,verified_at=now(),pending_email=NULL,verify_hash=NULL,verify_expires=NULL WHERE identity=$1 AND verify_hash=$2',[p.identity,h]);return {ok:true}});
}
if(a==='login'||a==='signup'){
 await limit('public',80);
 if(a==='login'){const login=typeof b.username==='string'&&b.username.includes('@')?emailAddress(b.username):user(b.username);await limit('login:'+hash(login),8,300);const p=pw(b.password);
  const email=login.includes('@');let m=await one(pool,email?'SELECT m.id,m.password_hash FROM hisab.members m JOIN hisab.email_profiles p ON p.identity=m.id WHERE p.email=$1 AND p.verified_at IS NOT NULL AND m.account_identity IS NULL':'SELECT id,password_hash FROM hisab.members WHERE username=$1 AND account_identity IS NULL',[login]),standalone=false;
  if(!m){standalone=true;m=await one(pool,email?'SELECT a.id,a.password_hash FROM hisab.accounts a JOIN hisab.email_profiles p ON p.identity=a.id WHERE p.email=$1 AND p.verified_at IS NOT NULL AND a.claimed_at IS NULL':'SELECT id,password_hash FROM hisab.accounts WHERE username=$1 AND claimed_at IS NULL',[login])}
  const ok=await matches(p,m?.password_hash||'00000000000000000000000000000000:'+ '00'.repeat(64));if(!m||!ok)err('Incorrect username or password.',401);return {token:await session(pool,m.id,standalone)}
 }
 await limit('signup',12);await limit('signup-hour',60,3600);
 const name=str(b.name,50),username=user(b.username),password_hash=await passwordHash(pw(b.password)),email=b.email?emailAddress(b.email):null;
 if(email){await limit('mail-address:'+hash(email),4,3600);await limit('mail-global',80,86400)}
 return transaction(async c=>{
  if(await one(c,'SELECT id FROM hisab.members WHERE username=$1',[username]))err('Username is already taken.',409);
  const a=await one(c,'INSERT INTO hisab.accounts(name,username,password_hash) VALUES($1,$2,$3) RETURNING id',[name,username,password_hash]);
  if(email)await prepareEmail(c,a.id,email);return {token:await session(c,a.id,true)};
 });
}
if(a==='setup'||a==='join')err('Hisab has changed. Refresh the page, sign up or sign in, then create or join your family circle.',409);
const account=await authenticate(req);await limit('member:'+account.id,90);
let m=account;
if(a==='sync')return {revision:await syncVersion(account.id)};
if(a==='inbox_read_all'){await limit('inbox-read:'+account.id,30,3600);return markInboxRead(pool,account.id,b.through)}
if(a==='inbox')return loadInbox(pool,account.id);
if(a==='notification_preferences'){
 if(typeof b.pushEnabled!=='boolean')err('Invalid preference.');
 await transaction(async c=>{await c.query('INSERT INTO hisab.notification_preferences(identity,push_enabled) VALUES($1,$2) ON CONFLICT(identity) DO UPDATE SET push_enabled=EXCLUDED.push_enabled,updated_at=now()',[account.id,b.pushEnabled]);if(!b.pushEnabled)await c.query("UPDATE hisab.push_outbox SET state='failed' WHERE identity=$1 AND state='queued'",[account.id])});return {ok:true};
}
if(a==='whatsapp_request')return whatsapp.request(account.id,b);
if(a==='whatsapp_verify')return whatsapp.verify(account.id,b);
if(a==='whatsapp_preference')return whatsapp.preference(account.id,b);
if(['admin_overview','admin_gateway_devices','admin_gateway_save','admin_gateway_test'].includes(a)){
 if(!await isAdmin(account.id))err('Administrator access required.',403);
 if(a==='admin_overview')return adminOverview();
 await limit('admin-gateway:'+account.id,20,3600);
 if(a==='admin_gateway_devices')return whatsapp.adminDevices(b.key);
 if(a==='admin_gateway_test')return whatsapp.test(account.id,b);
 return whatsapp.save(account.id,b);
}

async function addMembership(c,family,owner,subject=account){
 // A stable per-account lock prevents simultaneous first joins/creates or duplicate memberships.
 const root=await one(c,'SELECT id,name,username,password_hash FROM hisab.members WHERE id=$1 AND account_identity IS NULL FOR UPDATE',[subject.id]);
 if(root){
  if(subject===account&&b.multi!==true)err('Update Hisab to join or create additional circles.',409);
  const previous=await one(c,'SELECT id,left_at FROM hisab.members WHERE family=$1 AND COALESCE(account_identity,id)=$2',[family,subject.id]);
  if(previous){if(!previous.left_at)err('This account already belongs to this circle.',409);return one(c,'UPDATE hisab.members SET left_at=NULL WHERE id=$1 RETURNING id,family',[previous.id]);}
  // Keep the old unique username constraint without creating usable secondary logins.
  const alias='circle_'+randomBytes(16).toString('hex'),disabledHash='00000000000000000000000000000000:'+randomBytes(64).toString('hex');
  return one(c,'INSERT INTO hisab.members(family,name,username,password_hash,owner,account_identity) VALUES($1,$2,$3,$4,$5,$6) RETURNING id,family',[family,root.name,alias,disabledHash,owner,root.id]);
 }
 const acc=await one(c,'SELECT id,name,username,password_hash,claimed_at FROM hisab.accounts WHERE id=$1 FOR UPDATE',[subject.id]);
 if(!acc||acc.claimed_at)err('Account membership could not be loaded. Please refresh.',409);
 const joined=await one(c,'INSERT INTO hisab.members(id,family,name,username,password_hash,owner) VALUES($1,$2,$3,$4,$5,$6) RETURNING id,family',[acc.id,family,acc.name,acc.username,acc.password_hash,owner]);
 await c.query('UPDATE hisab.accounts SET claimed_at=now() WHERE id=$1 AND claimed_at IS NULL',[acc.id]);
 return joined;
}
async function membershipLock(c,id=account.id){await c.query('SELECT pg_advisory_xact_lock(hashtextextended($1::text,0))',[id])}
if(a==='save_profile'){
 const name=str(b.name,50);let photo;
 if(Object.hasOwn(b,'photo')){try{photo=photoData(b.photo)}catch(e){err(e.message)}}
 await limit('save-profile:'+account.id,30,3600);
 return transaction(async c=>{
  await membershipLock(c);
  await c.query('UPDATE hisab.members SET name=$1 WHERE COALESCE(account_identity,id)=$2',[name,account.id]);
  await c.query('UPDATE hisab.accounts SET name=$1 WHERE id=$2',[name,account.id]);
  if(photo===undefined)await c.query("INSERT INTO hisab.profiles(identity) VALUES($1) ON CONFLICT(identity) DO UPDATE SET updated_at=now()",[account.id]);
  else await c.query("INSERT INTO hisab.profiles(identity,photo) VALUES($1,$2) ON CONFLICT(identity) DO UPDATE SET photo=EXCLUDED.photo,updated_at=now()",[account.id,photo]);
  if(account.family)await audit(c,account,'name_changed');return {ok:true};
 });
}
if(a==='create_circle'){
 const name=str(b.name,60);await limit('create-circle:'+account.id,10,3600);
 return transaction(async c=>{
  await membershipLock(c);
  const f=await one(c,'INSERT INTO hisab.families(name) VALUES($1) RETURNING id',[name]);
  const joined=await addMembership(c,f.id,true);
  await audit(c,joined,'family_created');return {ok:true,id:f.id};
 });
}
if(a==='join_circle'){
 const h=hash(secret(b.code));await limit('join:'+account.id,8,300);
 return transaction(async c=>{
  await membershipLock(c);
  const inv=await one(c,'SELECT family FROM hisab.invites WHERE hash=$1 AND used_by IS NULL AND expires_at>now() FOR UPDATE',[h]);
  if(!inv)err('Invite is invalid, expired or already used.',400);
  await lock(c,inv);
  const joined=await addMembership(c,inv.family,false);
  await c.query('UPDATE hisab.invites SET used_by=$1 WHERE hash=$2 AND used_by IS NULL',[joined.id,h]);
  await audit(c,joined,'member_joined');
  const peers=await rows(c,'SELECT COALESCE(account_identity,id) AS identity FROM hisab.members WHERE family=$1 AND id<>$2 AND left_at IS NULL',[inv.family,joined.id]);
  for(const peer of peers){await push.queue(c,peer.identity,'member_joined',joined.id,inv.family);await whatsapp.queue(c,peer.identity,'member_joined',joined.id)}
  return {ok:true,id:inv.family};
 });
}
if(a==='request_email'){
 const email=emailAddress(b.email);await limit('mail-request:'+m.id,5,3600);await limit('mail-address:'+hash(email),4,3600);await limit('mail-global',80,86400);
 return transaction(c=>prepareEmail(c,m.id,email));
}
if(a==='email_notifications'){if(typeof b.enabled!=='boolean')err('Invalid preference.');await pool.query("INSERT INTO hisab.email_profiles(identity,notifications) VALUES($1,$2) ON CONFLICT(identity) DO UPDATE SET notifications=EXCLUDED.notifications",[m.id,b.enabled]);return {ok:true}}
if(a==='push_subscribe'){await limit('push-subscribe:'+m.id,20,3600);return transaction(c=>push.subscribe(c,m,b.subscription));}
if(a==='push_unsubscribe'){return push.unsubscribe(pool,m);}
if(a==='push_test'){await limit('push-test:'+m.id,3,3600);return push.test(m);}
if(a==='logout'){await pool.query(m.standalone?'UPDATE hisab.account_sessions SET revoked=true WHERE hash=$1':'UPDATE hisab.sessions SET revoked=true WHERE hash=$1',[m.sessionHash]);await push.unsubscribe(pool,m).catch(()=>{});return {ok:true}}
// Circle is explicit on each request, not shared session state. Old clients default to their original circle.
if(b.circle!=null&&b.circle!==''){
 const circle=uuid(b.circle);
 const selected=await one(pool,'SELECT m.id,m.family,m.name,m.owner FROM hisab.members m JOIN hisab.families f ON f.id=m.family WHERE m.family=$1 AND COALESCE(m.account_identity,m.id)=$2 AND m.left_at IS NULL AND f.archived_at IS NULL',[circle,account.id]);
 if(!selected)err('You do not belong to this circle.',403);
 m={...account,...selected};
}else{
 const selected=await one(pool,'SELECT m.id,m.family,m.name,m.owner FROM hisab.members m JOIN hisab.families f ON f.id=m.family WHERE COALESCE(m.account_identity,m.id)=$1 AND m.left_at IS NULL AND f.archived_at IS NULL ORDER BY m.created_at,m.id LIMIT 1',[account.id]);
 m=selected?{...account,...selected}:{...account,family:null,owner:false};
}
if(a==='state'){
 if(m.family)await processDue(m.family);
 const revision=await syncVersion(account.id);
 const inbox=await loadInbox(pool,account.id);
 const notification=await one(pool,'SELECT push_enabled FROM hisab.notification_preferences WHERE identity=$1',[account.id]);
 const preferences={pushEnabled:notification?.push_enabled!==false,whatsapp:await whatsapp.profile(account.id)};
 const admin=await isAdmin(account.id);
 const email=await emailState(pool,account.id);
 const pushState=await push.state(account);
 const profile=await profileState(account.id);
 const circles=await rows(pool,"SELECT f.id,f.name,cm.owner,((SELECT count(*)::int FROM hisab.entries e WHERE e.family=f.id AND e.recipient=cm.id AND e.status='pending')+(SELECT count(*)::int FROM hisab.recurring_payments r WHERE r.family=f.id AND r.approver=cm.id AND r.status='pending')) AS pending FROM hisab.members cm JOIN hisab.families f ON f.id=cm.family WHERE COALESCE(cm.account_identity,cm.id)=$1 AND cm.left_at IS NULL AND f.archived_at IS NULL ORDER BY cm.created_at,cm.id",[account.id]);
 if(!m.family)return {family:null,circles,members:[],entries:[],recurring:[],audit:[],email,profile,push:pushState,preferences,admin,revision,inbox,me:{id:m.id,accountId:account.id,name:m.name,username:account.username,owner:false}};
 const family=await one(pool,'SELECT id,name FROM hisab.families WHERE id=$1',[m.family]);
 const members=await rows(pool,'SELECT cm.id,cm.name,root.username,cm.owner,cm.left_at IS NULL AS active,p.photo FROM hisab.members cm JOIN hisab.members root ON root.id=COALESCE(cm.account_identity,cm.id) LEFT JOIN hisab.profiles p ON p.identity=root.id WHERE cm.family=$1 ORDER BY cm.created_at',[m.family]);
 const entries=await rows(pool,`SELECT e.id,e.sender,e.recipient,e.creator,e.kind,e.currency,e.amount,e.note,to_char(e.occurred,'YYYY-MM-DD') AS occurred,e.status,e.recurring_id,e.receipt IS NOT NULL AS has_receipt,e.created_at,e.decided_at,COALESCE((SELECT json_agg(json_build_object('member',p.member,'decision',p.decision,'at',p.created_at)) FROM hisab.approvals p WHERE p.entry=e.id),'[]') AS approvals FROM hisab.entries e WHERE e.family=$1 ORDER BY e.created_at DESC`,[m.family]);
 const auditLog=await rows(pool,`SELECT a.actor,a.entry,CASE WHEN a.event='transaction_rejected' AND e.status='cancelled' AND a.actor=e.creator AND e.creator=e.sender THEN 'transaction_cancelled' ELSE a.event END AS event,a.created_at FROM hisab.audit a LEFT JOIN hisab.entries e ON e.id=a.entry AND e.family=a.family WHERE a.family=$1 ORDER BY a.id DESC LIMIT 100`,[m.family]);
 const recurring=await rows(pool,'SELECT '+recurringColumns+' FROM hisab.recurring_payments WHERE family=$1 ORDER BY created_at DESC',[m.family]);
 return {family,circles,members,entries,recurring,audit:auditLog,email,profile,push:pushState,preferences,admin,revision,inbox,me:{id:m.id,accountId:account.id,name:m.name,username:account.username,owner:m.owner}};
}

if(!m.family)err('Create or join a family circle first.',403);
if(a==='add_member'){
 if(!m.owner)err('Only the family owner can add members.',403);
 const username=user(b.username);await limit('add-member:'+account.id,20,3600);
 return transaction(async c=>{
  const subject=await one(c,'SELECT id FROM hisab.members WHERE username=$1 AND account_identity IS NULL UNION ALL SELECT id FROM hisab.accounts WHERE username=$1 AND claimed_at IS NULL',[username]);
  if(!subject)err('No account found with that exact username.',404);
  await membershipLock(c,subject.id);await lock(c,m);
  const joined=await addMembership(c,m.family,false,subject);await audit(c,m,'member_added');await audit(c,joined,'member_joined');
  return {ok:true,id:joined.id};
 });
}
if(['leave_circle','remove_member','delete_circle'].includes(a)){
 if(b.confirm!==true)err('Confirmation is required.');
 if(a!=='leave_circle'&&!m.owner)err('Only the owner can manage members or delete the circle.',403);
 if(a==='leave_circle'&&m.owner)err('The owner must delete the circle instead of leaving.',409);
 return transaction(async c=>{
  await lock(c,m);
  const target=a==='delete_circle'?null:a==='leave_circle'?m.id:uuid(b.id);
  if(target){
   const member=await one(c,'SELECT id,owner FROM hisab.members WHERE id=$1 AND family=$2 AND left_at IS NULL FOR UPDATE',[target,m.family]);
   if(!member||member.owner)err('An active non-owner member is required.',403);
  }
  const pending=await one(c,"SELECT 1 FROM hisab.entries WHERE family=$1 AND status='pending' AND ($2::uuid IS NULL OR $2 IN (sender,recipient)) LIMIT 1",[m.family,target]);
  const scheduled=await one(c,"SELECT 1 FROM hisab.recurring_payments WHERE family=$1 AND status IN ('active','pending','paused') AND ($2::uuid IS NULL OR $2 IN (sender,recipient)) LIMIT 1",[m.family,target]);
  const balance=await one(c,"WITH legs AS (SELECT sender AS member,currency,amount::bigint AS amt FROM hisab.entries WHERE family=$1 AND status='confirmed' UNION ALL SELECT recipient,currency,-amount::bigint FROM hisab.entries WHERE family=$1 AND status='confirmed') SELECT 1 FROM legs WHERE ($2::uuid IS NULL OR member=$2) GROUP BY member,currency HAVING sum(amt)<>0 LIMIT 1",[m.family,target]);
  if(pending||scheduled||balance)err('Settle outstanding balances, resolve pending payments and stop recurring schedules before continuing.',409);
  if(target){await c.query('UPDATE hisab.members SET left_at=now() WHERE id=$1 AND family=$2',[target,m.family]);await audit(c,m,a==='leave_circle'?'member_left':'member_removed');}
  else {await c.query('UPDATE hisab.families SET archived_at=now() WHERE id=$1',[m.family]);await audit(c,m,'family_archived');}
  await c.query("UPDATE hisab.push_outbox SET state='failed' WHERE family=$1 AND state='queued' AND ($2::uuid IS NULL OR identity=(SELECT COALESCE(account_identity,id) FROM hisab.members WHERE id=$2))",[m.family,target]);
  for(const table of ['email_outbox','whatsapp_outbox']){
   await c.query("UPDATE hisab."+table+" q SET "+(table==='email_outbox'?"state='failed',body=''":"state='skipped',body=NULL")+" WHERE q.state='queued' AND ($2::uuid IS NULL OR q.identity=(SELECT COALESCE(account_identity,id) FROM hisab.members WHERE id=$2)) AND (EXISTS(SELECT 1 FROM hisab.entries e WHERE e.family=$1 AND q.event_key LIKE '%:'||e.id||':%') OR EXISTS(SELECT 1 FROM hisab.recurring_payments r WHERE r.family=$1 AND q.event_key LIKE '%:'||r.id||':%') OR EXISTS(SELECT 1 FROM hisab.members p WHERE p.family=$1 AND q.event_key LIKE 'member_joined:'||p.id||':%'))",[m.family,target]);
  }
  return {ok:true};
 });
}
if(a==='create_recurring'){
 const id=uuid(b.id),sender=uuid(b.sender),recipient=uuid(b.recipient),kind=b.kind,currency=b.currency,amt=amount(b.amount),frequency=b.frequency,timezone=str(b.timezone,80),start=scheduleDate(b.start_date),end=b.end_date?scheduleDate(b.end_date):null,note=b.note?str(b.note,300):'';
 if(sender===recipient||![sender,recipient].includes(m.id))err('You must be one of the participants.');
 if(!['loan','repayment','settlement'].includes(kind)||!['GBP','PKR'].includes(currency)||!['daily','weekly','monthly','yearly'].includes(frequency))err('Choose a valid type, currency and frequency.');
 try{localDay(timezone)}catch{err('Choose a valid time zone.')}
 if(!await one(pool,'SELECT name FROM pg_timezone_names WHERE name=$1',[timezone]))err('Choose a valid time zone.');
 if(end&&end<start)err('End date must be on or after the start date.');
 if(end&&end<localDay(timezone))err('End date must not be in the past.');
 await limit('create-recurring:'+account.id,30,3600);
 return transaction(async c=>{
  await lock(c,m);
  const prior=await one(c,'SELECT id,status FROM hisab.recurring_payments WHERE family=$1 AND id=$2 AND creator=$3',[m.family,id,m.id]);if(prior)return {ok:true,...prior};
  const people=await one(c,'SELECT count(*)::int AS n FROM hisab.members WHERE family=$1 AND left_at IS NULL AND id IN ($2,$3)',[m.family,sender,recipient]);if(people.n!==2)err('Choose two members of this circle.',403);
  const approver=sender===m.id?recipient:sender;
  const r=await one(c,'INSERT INTO hisab.recurring_payments(id,family,sender,recipient,creator,approver,kind,currency,amount,note,frequency,timezone,start_date,end_date) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14) RETURNING '+recurringColumns,[id,m.family,sender,recipient,m.id,approver,kind,currency,amt,note,frequency,timezone,start,end]);
  await audit(c,m,'recurring_requested');
  await recurringNotice(c,approver,'approval_required',r,'A recurring payment schedule needs your one-time approval. Future due dates will be automatically marked confirmed in the ledger. No money is transferred.');
  return {ok:true,id:r.id,status:r.status};
 });
}
if(a==='recurring_decision'){
 const id=uuid(b.id),decision=b.decision;if(!['approve','reject','cancel','stop'].includes(decision))err('Invalid decision.');
 return transaction(async c=>{
  await lock(c,m);
  const r=await one(c,'SELECT '+recurringColumns+' FROM hisab.recurring_payments WHERE id=$1 AND family=$2 FOR UPDATE',[id,m.family]);if(!r)err('Schedule not found.',404);
  if(![r.creator,r.approver].includes(m.id))err('Only participants may change a recurring payment.',403);
  if(decision==='approve'||decision==='reject'){
   if(m.id!==r.approver)err('Only the other member can approve or reject this schedule.',403);
   if(r.status!=='pending')err('This schedule was already decided.',409);
   if(decision==='reject'){await c.query("UPDATE hisab.recurring_payments SET status='rejected',decided_at=now() WHERE id=$1",[id]);await audit(c,m,'recurring_rejected');await recurringNotice(c,r.creator,'payment_rejected',r,'Your recurring payment request was rejected. No automatic payments will be recorded.');return {ok:true,status:'rejected'}}
   const first=onOrAfter(r.start_date,r.frequency,localDay(r.timezone));
   r.status=r.end_date&&first>r.end_date?'completed':'active';r.next_due=r.status==='active'?first:null;
   await c.query("UPDATE hisab.recurring_payments SET status=$2,next_due=$3,decided_at=now() WHERE id=$1",[id,r.status,r.next_due]);
   await audit(c,m,'recurring_approved');
   await recurringNotice(c,r.creator,'payment_confirmed',r,'Your recurring schedule was approved. Dates on or after approval will be recorded automatically until the end date or until stopped.');
   const posted=await processRule(c,r);return {ok:true,status:r.status,posted,next_due:r.next_due};
  }
  if(decision==='cancel'&&(m.id!==r.creator||r.status!=='pending'))err('Only the requester may cancel a pending schedule.',403);
  if(decision==='stop'&&!['active','paused'].includes(r.status))err('Only active or paused schedules can be stopped.',409);
  const status=decision==='cancel'?'cancelled':'stopped';
  await c.query('UPDATE hisab.recurring_payments SET status=$2,next_due=NULL,stopped_by=$3,decided_at=COALESCE(decided_at,now()),inbox_status_at=now() WHERE id=$1',[id,status,m.id]);await audit(c,m,decision==='cancel'?'recurring_cancelled':'recurring_stopped');
  await recurringNotice(c,m.id===r.creator?r.approver:r.creator,'payment_cancelled',r,'The recurring payment schedule has been '+status+'. Existing ledger entries remain unchanged.');
  return {ok:true,status};
 });
}
if(a==='invite'){if(!m.owner)err('Only the family owner can invite members.',403);return transaction(async c=>{await lock(c,m);const code=token();await c.query('INSERT INTO hisab.invites(hash,family,creator) VALUES($1,$2,$3)',[hash(code),m.family,m.id]);await audit(c,m,'invite_created');return {code}})}
if(a==='rename'){const name=str(b.name,50);return transaction(async c=>{await membershipLock(c);await c.query('UPDATE hisab.members SET name=$1 WHERE COALESCE(account_identity,id)=$2',[name,account.id]);await c.query('UPDATE hisab.accounts SET name=$1 WHERE id=$2',[name,account.id]);await audit(c,m,'name_changed');return {ok:true}})}
if(a==='receipt'){const e=await one(pool,'SELECT receipt FROM hisab.entries WHERE family=$1 AND id=$2',[m.family,uuid(b.id)]);if(!e?.receipt)err('Receipt not found.',404);return {receipt:e.receipt}}
if(a==='add'){
 const sender=uuid(b.sender),recipient=uuid(b.recipient),kind=b.kind,currency=b.currency,amt=amount(b.amount),occurred=date(b.occurred),note=b.note==null||b.note===''?'':str(b.note,300),proof=receipt(b.receipt),id=uuid(b.id);
 if(sender===recipient||![sender,recipient].includes(m.id))err('You must be one of the two participants.');
 if(!['loan','repayment','settlement'].includes(kind)||!['GBP','PKR'].includes(currency))err('Choose a valid transaction type and currency.');
 const status=m.id===recipient?'confirmed':'pending';
 return transaction(async c=>{await lock(c,m);let existing=await one(c,'SELECT id,status FROM hisab.entries WHERE family=$1 AND id=$2 AND creator=$3',[m.family,id,m.id]);if(existing)return {ok:true,id,status:existing.status};
 let n=await one(c,'SELECT count(*)::int AS n FROM hisab.entries WHERE family=$1',[m.family]);if(n.n>=2500)err('Ledger capacity reached.');
 const people=await one(c,'SELECT count(*)::int AS n FROM hisab.members WHERE family=$1 AND left_at IS NULL AND id IN ($2,$3)',[m.family,sender,recipient]);if(people.n!==2)err('Choose two members from this family.',403);
 await validateTransfer(c,{family:m.family,sender,recipient,kind,currency,amount:amt});
 const e=await one(c,"INSERT INTO hisab.entries(id,family,sender,recipient,creator,kind,currency,amount,note,occurred,receipt,status,decided_at) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,CASE WHEN $12='confirmed' THEN now() ELSE NULL END) RETURNING id,status",[id,m.family,sender,recipient,m.id,kind,currency,amt,note,occurred,proof,status]);
 await c.query("INSERT INTO hisab.approvals(family,entry,member,decision) VALUES($1,$2,$3,'approved')",[m.family,e.id,m.id]);await audit(c,m,'transaction_recorded',e.id);
 if(status==='confirmed'){await audit(c,m,'transaction_confirmed',e.id);await notice(c,sender,'receipt_recorded',e.id)}else await notice(c,recipient,'approval_required',e.id);
 return {ok:true,id:e.id,status:e.status}});
}
if(a==='decision'){
 const id=uuid(b.id),decision=b.decision;if(!['approved','rejected','cancelled'].includes(decision))err('Invalid decision.');
 return transaction(async c=>{await lock(c,m);const e=await one(c,"SELECT * FROM hisab.entries WHERE family=$1 AND id=$2 FOR UPDATE",[m.family,id]);if(!e)err('Transaction not found.',404);if(e.status!=='pending')err('This transaction was already decided.',409);
 // Old cached clients still send 'rejected' from their Cancel button.
 const cancelling=decision==='cancelled'||(decision==='rejected'&&m.id===e.sender&&m.id===e.creator);
 if(cancelling){if(m.id!==e.creator||m.id!==e.sender)err('Only the sender who recorded this pending request can cancel it.',403);
  await c.query("UPDATE hisab.entries SET status='cancelled',decided_at=now() WHERE id=$1 AND family=$2",[id,m.family]);await audit(c,m,'transaction_cancelled',id);
  await notice(c,e.recipient,'payment_cancelled',id);return {ok:true,status:'cancelled'};
 }
 if(m.id!==e.recipient)err('Only the recipient can confirm or reject a received payment.',403);
 const prior=await one(c,'SELECT decision FROM hisab.approvals WHERE entry=$1 AND member=$2',[id,m.id]);
 if(decision==='rejected'){
  if(!prior)await c.query('INSERT INTO hisab.approvals(family,entry,member,decision) VALUES($1,$2,$3,$4)',[m.family,id,m.id,decision]);
  await c.query("UPDATE hisab.entries SET status='rejected',decided_at=now() WHERE id=$1 AND family=$2",[id,m.family]);await audit(c,m,'transaction_rejected',id);
  await notice(c,e.sender,'payment_rejected',id);return {ok:true,status:'rejected'};
 }
 // Recipient confirmation is sufficient. For older pending records the recipient may already have acknowledged it under the previous rules.
 if(prior?.decision==='rejected')err('This payment was already rejected.',409);
 if(!prior)await c.query('INSERT INTO hisab.approvals(family,entry,member,decision) VALUES($1,$2,$3,$4)',[m.family,id,m.id,decision]);
 await validateTransfer(c,e);
 await c.query("UPDATE hisab.entries SET status='confirmed',decided_at=now() WHERE id=$1 AND family=$2",[id,m.family]);
 await audit(c,m,'transaction_approved',id);await audit(c,m,'transaction_confirmed',id);await notice(c,e.sender,'payment_confirmed',id);return {ok:true,status:'confirmed'}});
}
err('Unknown action.',404)
}
export default {async fetch(req){
const requestOrigin=req.headers.get('origin');
const customOrigin=requestOrigin==='https://hisab.softqira.com'&&process.env.SSO_CUSTOM_ORIGIN===requestOrigin;
const allowedOrigin=requestOrigin===process.env.SSO_ORIGIN||customOrigin?requestOrigin:origin;
const headers={'Access-Control-Allow-Origin':allowedOrigin,'Access-Control-Allow-Headers':'content-type,authorization','Access-Control-Allow-Methods':'GET,POST,OPTIONS','Vary':'Origin','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'};
const respond=(value,status=200)=>Response.json(value,{status,headers});
if(new URL(req.url).pathname==='/recurring-tick'){
 if(req.method!=='POST')return respond({error:'Method not allowed.'},405);
 const invocation=req.headers.get('x-neon-trigger-invocation-id');if(!invocation)return respond({error:'Trigger authentication required.'},401);
 try{const b=await req.json();if(b?.version!==1||b.invocation_id!==invocation||b.trigger?.type!=='schedule'||b.trigger?.name!=='hisab-recurring-hourly'||!b.data?.scheduled_at)return respond({error:'Invalid trigger delivery.'},401);const posted=await processDue();await Promise.all([flushMail(true),push.flush(true),whatsapp.flush(true)]);console.log('Hisab recurring scheduler completed',posted);return respond({ok:true,posted})}catch(e){console.error('Hisab recurring scheduler failed',e.code||e.name);return respond({error:'Recurring scheduler failed.'},500)}
}
if(requestOrigin&&requestOrigin!==origin&&requestOrigin!==process.env.SSO_ORIGIN&&!customOrigin)return respond({error:'Origin not permitted.'},403);
if(req.method==='OPTIONS')return new Response(null,{status:204,headers});
if(req.method==='GET'){try{await pool.query('SELECT 1');return respond({ok:true,service:'Hisab',pushConfigured:push.ready,multiCircle:true,recurringPayments:true,profiles:true,adminPanel:true,notificationPreferences:true,fastSync:true,whatsappAppKeys:true,whatsappGatewayTest:true,notificationInbox:true,familyManagement:true})}catch{return respond({error:'Database temporarily unavailable.'},503)}}
if(req.method!=='POST')return respond({error:'Method not allowed.'},405);
try{if(!req.headers.get('content-type')?.startsWith('application/json'))err('JSON required.',415);const len=Number(req.headers.get('content-length'));if(len>750000)err('Request too large.',413);if(!req.body)err('Missing request.');const reader=req.body.getReader(),chunks=[];let size=0;while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>750000){await reader.cancel();err('Request too large.',413)}chunks.push(Buffer.from(value))}let b;try{b=JSON.parse(Buffer.concat(chunks).toString('utf8'))}catch{err('Invalid request.')}if(!b||typeof b!=='object'||Array.isArray(b))err('Invalid request.');const result=await action(req,b);if(['add','decision','join_circle','create_recurring','recurring_decision'].includes(b.action)){await Promise.all([flushMail(true),push.flush(true),whatsapp.flush(true)])}else if(['signup','request_email'].includes(b.action))await flushMail(true);else if(b.action==='state')await Promise.all([flushMail(false),push.flush(false),whatsapp.flush(false)]);return respond(result)}
catch(e){if(e.status)return respond({error:e.message},e.status);if(e.code==='23505')return respond({error:'Username is taken, or this code has already been used.'},409);console.error('Hisab request failed',e.code||e.name);return respond({error:'Something went wrong. Please retry.'},500)}
}};
