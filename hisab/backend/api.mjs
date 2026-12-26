import pg from 'pg';
import nodemailer from 'nodemailer';
import {randomBytes,createHash,scrypt as scryptCb,timingSafeEqual} from 'node:crypto';
import {promisify} from 'node:util';
import {createPush} from './push.mjs';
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
async function session(db,id,standalone=false){const key=token();await db.query(standalone?'INSERT INTO hisab.account_sessions(hash,account) VALUES($1,$2)':'INSERT INTO hisab.sessions(hash,member) VALUES($1,$2)',[hash(key),id]);return key}
async function authenticate(req){
 const key=req.headers.get('authorization')?.match(/^Bearer ([a-f0-9]{64})$/)?.[1];if(!key)err('Sign in to continue.',401);
 const h=hash(key);
 let m=await one(pool,`SELECT m.id,m.family,m.name,m.username,m.owner,s.last_seen FROM hisab.sessions s JOIN hisab.members m ON m.id=s.member WHERE s.hash=$1 AND NOT s.revoked AND s.expires_at>now()`,[h]),standalone=false;
 if(!m){standalone=true;m=await one(pool,`SELECT a.id,m.family,COALESCE(m.name,a.name) AS name,a.username,COALESCE(m.owner,false) AS owner,s.last_seen FROM hisab.account_sessions s JOIN hisab.accounts a ON a.id=s.account LEFT JOIN hisab.members m ON m.id=a.id WHERE s.hash=$1 AND NOT s.revoked AND s.expires_at>now() AND (a.claimed_at IS NULL OR m.id IS NOT NULL)`,[h])}
 if(!m)err('Your session has expired. Sign in again.',401);
 if(Date.now()-new Date(m.last_seen).getTime()>86400000)await pool.query(standalone?"UPDATE hisab.account_sessions SET expires_at=now()+interval '90 days',last_seen=now() WHERE hash=$1 AND NOT revoked":"UPDATE hisab.sessions SET expires_at=now()+interval '90 days',last_seen=now() WHERE hash=$1 AND NOT revoked",[h]);
 return {...m,sessionHash:h,standalone};
}
async function audit(db,m,event,id=null){await db.query('INSERT INTO hisab.audit(family,actor,event,entry) VALUES($1,$2,$3,$4)',[m.family,m.id,event,id])}
async function lock(db,m){await db.query('SELECT id FROM hisab.families WHERE id=$1 FOR UPDATE',[m.family])}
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
 await push.queue(db,identity,kind,entry);
 const p=await one(db,'SELECT email FROM hisab.email_profiles WHERE identity=$1 AND email IS NOT NULL AND verified_at IS NOT NULL AND notifications',[identity]);if(!p)return;
 const e=await one(db,`SELECT e.kind,e.currency,e.amount,to_char(e.occurred,'DD Mon YYYY') AS payment_date,e.status,s.name AS sender_name,r.name AS recipient_name FROM hisab.entries e JOIN hisab.members s ON s.id=e.sender AND s.family=e.family JOIN hisab.members r ON r.id=e.recipient AND r.family=e.family WHERE e.id=$1 AND $2 IN (e.sender,e.recipient)`,[entry,identity]);
 if(!e||!mailText[kind])return;
 const clean=v=>String(v).replace(/\s+/g,' ').trim();
 const label={loan:'Loan',repayment:'Repayment',settlement:'Settlement'}[e.kind];
 const status={pending:'Pending — awaiting recipient confirmation',confirmed:'Confirmed',rejected:'Rejected by recipient',cancelled:'Cancelled by sender'}[e.status];
 const details=['Transaction details:', 'Sender: '+clean(e.sender_name),'Recipient: '+clean(e.recipient_name),'Amount: '+e.currency+' '+(Number(e.amount)/100).toFixed(2),'Type: '+label,'Date: '+e.payment_date,'Status: '+status].join('\n');
 const body=mailText[kind]+'\n\n'+details+'\n\nOpen Hisab to review your private ledger: '+appUrl;
 await db.query("INSERT INTO hisab.email_outbox(identity,recipient,kind,event_key,body) VALUES($1,$2,$3,$4,$5) ON CONFLICT(event_key) DO NOTHING",[identity,p.email,kind,kind+':'+entry+':'+identity,body]);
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
 if(!mailReady||(!force&&Date.now()-lastMailFlush<60000))return;lastMailFlush=Date.now();
 try{
  await pool.query("UPDATE hisab.email_outbox SET state='failed',body='' WHERE state IN ('queued','sending') AND expires_at<=now()");
  const jobs=await rows(pool,`WITH picked AS (SELECT q.id FROM hisab.email_outbox q JOIN hisab.email_profiles p ON p.identity=q.identity WHERE q.expires_at>now() AND q.attempts<5 AND ((q.state='queued' AND q.next_attempt<=now()) OR (q.state='sending' AND q.lease_until<now())) AND ((q.kind='verify' AND q.recipient=p.pending_email AND q.event_key='verify:'||p.verify_hash) OR (q.kind<>'verify' AND q.recipient=p.email AND p.notifications AND p.verified_at IS NOT NULL)) ORDER BY q.created_at FOR UPDATE OF q SKIP LOCKED LIMIT 2) UPDATE hisab.email_outbox q SET state='sending',attempts=q.attempts+1,lease_until=now()+interval '2 minutes' FROM picked WHERE q.id=picked.id RETURNING q.id,q.recipient,q.kind,q.body,q.attempts`);
  await Promise.all(jobs.map(async j=>{
   try{await sendQueuedMail(j);await pool.query("UPDATE hisab.email_outbox SET state='sent',sent_at=now(),body='',lease_until=NULL WHERE id=$1 AND state='sending'",[j.id])}
   catch{await pool.query("UPDATE hisab.email_outbox SET state=CASE WHEN attempts>=5 THEN 'failed' ELSE 'queued' END,body=CASE WHEN attempts>=5 THEN '' ELSE body END,next_attempt=now()+make_interval(mins=>LEAST(60,attempts*5)),lease_until=NULL WHERE id=$1 AND state='sending'",[j.id])}
  }));
 }catch(e){console.error('Hisab mail queue failed',e.code||e.name)}
}
async function action(req,b){
const a=b.action;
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
  const email=login.includes('@');let m=await one(pool,email?'SELECT m.id,m.password_hash FROM hisab.members m JOIN hisab.email_profiles p ON p.identity=m.id WHERE p.email=$1 AND p.verified_at IS NOT NULL':'SELECT id,password_hash FROM hisab.members WHERE username=$1',[login]),standalone=false;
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
const m=await authenticate(req);await limit('member:'+m.id,90);
async function unclaimed(c){
 if(m.family)err('You already belong to a family circle.',409);
 const a=await one(c,'SELECT id,name,username,password_hash,claimed_at FROM hisab.accounts WHERE id=$1 FOR UPDATE',[m.id]);
 if(!a||a.claimed_at)err('You already belong to a family circle.',409);return a;
}
async function claim(c,a,family,owner){
 const joined=await one(c,'INSERT INTO hisab.members(id,family,name,username,password_hash,owner) VALUES($1,$2,$3,$4,$5,$6) RETURNING id,family',[a.id,family,a.name,a.username,a.password_hash,owner]);
 await c.query('UPDATE hisab.accounts SET claimed_at=now() WHERE id=$1 AND claimed_at IS NULL',[a.id]);return joined;
}
if(a==='create_circle'){
 const name=str(b.name,60);
 return transaction(async c=>{
  const acc=await unclaimed(c);
  const f=await one(c,'INSERT INTO hisab.families(name) VALUES($1) RETURNING id',[name]);
  const joined=await claim(c,acc,f.id,true);
  await audit(c,joined,'family_created');return {ok:true,id:f.id};
 });
}
if(a==='join_circle'){
 const h=hash(secret(b.code));await limit('join:'+m.id,8,300);
 return transaction(async c=>{
  const acc=await unclaimed(c);
  const inv=await one(c,'SELECT family FROM hisab.invites WHERE hash=$1 AND used_by IS NULL AND expires_at>now() FOR UPDATE',[h]);
  if(!inv)err('Invite is invalid, expired or already used.',400);
  await lock(c,inv);
  const joined=await claim(c,acc,inv.family,false);
  await c.query('UPDATE hisab.invites SET used_by=$1 WHERE hash=$2 AND used_by IS NULL',[m.id,h]);
  await audit(c,joined,'member_joined');const peers=await rows(c,'SELECT id FROM hisab.members WHERE family=$1 AND id<>$2',[inv.family,m.id]);for(const peer of peers)await push.queue(c,peer.id,'member_joined',m.id);return {ok:true,id:inv.family};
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
if(a==='state'){
 const email=await emailState(pool,m.id);
 const pushState=await push.state(m);
 if(!m.family)return {family:null,members:[],entries:[],audit:[],email,push:pushState,me:{id:m.id,name:m.name,username:m.username,owner:false}};
 const family=await one(pool,'SELECT id,name FROM hisab.families WHERE id=$1',[m.family]);
 const members=await rows(pool,'SELECT id,name,username,owner FROM hisab.members WHERE family=$1 ORDER BY created_at',[m.family]);
 const entries=await rows(pool,`SELECT e.id,e.sender,e.recipient,e.creator,e.kind,e.currency,e.amount,e.note,to_char(e.occurred,'YYYY-MM-DD') AS occurred,e.status,e.receipt IS NOT NULL AS has_receipt,e.created_at,e.decided_at,COALESCE((SELECT json_agg(json_build_object('member',p.member,'decision',p.decision,'at',p.created_at)) FROM hisab.approvals p WHERE p.entry=e.id),'[]') AS approvals FROM hisab.entries e WHERE e.family=$1 ORDER BY e.created_at DESC`,[m.family]);
 const auditLog=await rows(pool,`SELECT a.actor,a.entry,CASE WHEN a.event='transaction_rejected' AND e.status='cancelled' AND a.actor=e.creator AND e.creator=e.sender THEN 'transaction_cancelled' ELSE a.event END AS event,a.created_at FROM hisab.audit a LEFT JOIN hisab.entries e ON e.id=a.entry AND e.family=a.family WHERE a.family=$1 ORDER BY a.id DESC LIMIT 100`,[m.family]);
 return {family,members,entries,audit:auditLog,email,push:pushState,me:{id:m.id,name:m.name,username:m.username,owner:m.owner}};
}
if(a==='logout'){await pool.query(m.standalone?'UPDATE hisab.account_sessions SET revoked=true WHERE hash=$1':'UPDATE hisab.sessions SET revoked=true WHERE hash=$1',[m.sessionHash]);await push.unsubscribe(pool,m).catch(()=>{});return {ok:true}}
if(!m.family)err('Create or join a family circle first.',403);
if(a==='invite'){if(!m.owner)err('Only the family owner can invite members.',403);return transaction(async c=>{await lock(c,m);const code=token();await c.query('INSERT INTO hisab.invites(hash,family,creator) VALUES($1,$2,$3)',[hash(code),m.family,m.id]);await audit(c,m,'invite_created');return {code}})}
if(a==='rename'){const name=str(b.name,50);await pool.query('UPDATE hisab.members SET name=$1 WHERE id=$2 AND family=$3',[name,m.id,m.family]);await audit(pool,m,'name_changed');return {ok:true}}
if(a==='receipt'){const e=await one(pool,'SELECT receipt FROM hisab.entries WHERE family=$1 AND id=$2',[m.family,uuid(b.id)]);if(!e?.receipt)err('Receipt not found.',404);return {receipt:e.receipt}}
if(a==='add'){
 const sender=uuid(b.sender),recipient=uuid(b.recipient),kind=b.kind,currency=b.currency,amt=amount(b.amount),occurred=date(b.occurred),note=b.note==null||b.note===''?'':str(b.note,300),proof=receipt(b.receipt),id=uuid(b.id);
 if(sender===recipient||![sender,recipient].includes(m.id))err('You must be one of the two participants.');
 if(!['loan','repayment','settlement'].includes(kind)||!['GBP','PKR'].includes(currency))err('Choose a valid transaction type and currency.');
 const status=m.id===recipient?'confirmed':'pending';
 return transaction(async c=>{await lock(c,m);let existing=await one(c,'SELECT id,status FROM hisab.entries WHERE family=$1 AND id=$2 AND creator=$3',[m.family,id,m.id]);if(existing)return {ok:true,id,status:existing.status};
 let n=await one(c,'SELECT count(*)::int AS n FROM hisab.entries WHERE family=$1',[m.family]);if(n.n>=2500)err('Ledger capacity reached.');
 const people=await one(c,'SELECT count(*)::int AS n FROM hisab.members WHERE family=$1 AND id IN ($2,$3)',[m.family,sender,recipient]);if(people.n!==2)err('Choose two members from this family.',403);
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
const headers={'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Headers':'content-type,authorization','Access-Control-Allow-Methods':'GET,POST,OPTIONS','Vary':'Origin','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'};
const respond=(value,status=200)=>Response.json(value,{status,headers});
if(requestOrigin&&requestOrigin!==origin)return respond({error:'Origin not permitted.'},403);
if(req.method==='OPTIONS')return new Response(null,{status:204,headers});
if(req.method==='GET'){try{await pool.query('SELECT 1');return respond({ok:true,service:'Hisab',pushConfigured:push.ready})}catch{return respond({error:'Database temporarily unavailable.'},503)}}
if(req.method!=='POST')return respond({error:'Method not allowed.'},405);
try{if(!req.headers.get('content-type')?.startsWith('application/json'))err('JSON required.',415);const len=Number(req.headers.get('content-length'));if(len>750000)err('Request too large.',413);if(!req.body)err('Missing request.');const reader=req.body.getReader(),chunks=[];let size=0;while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>750000){await reader.cancel();err('Request too large.',413)}chunks.push(Buffer.from(value))}let b;try{b=JSON.parse(Buffer.concat(chunks).toString('utf8'))}catch{err('Invalid request.')}if(!b||typeof b!=='object'||Array.isArray(b))err('Invalid request.');const result=await action(req,b);if(['add','decision','join_circle'].includes(b.action)){await Promise.all([flushMail(true),push.flush(true)])}else if(['signup','request_email'].includes(b.action))await flushMail(true);else if(b.action==='state')await Promise.all([flushMail(false),push.flush(false)]);return respond(result)}
catch(e){if(e.status)return respond({error:e.message},e.status);if(e.code==='23505')return respond({error:'Username is taken, or this code has already been used.'},409);console.error('Hisab request failed',e.code||e.name);return respond({error:'Something went wrong. Please retry.'},500)}
}};
