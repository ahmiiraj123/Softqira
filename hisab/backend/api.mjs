import pg from 'pg';
import {randomBytes,createHash,scrypt as scryptCb,timingSafeEqual} from 'node:crypto';
import {promisify} from 'node:util';
const scrypt=promisify(scryptCb);
const pool=new pg.Pool({connectionString:process.env.DATABASE_URL,max:4,connectionTimeoutMillis:10000,idleTimeoutMillis:30000});
pool.on('error',()=>console.error('Hisab idle DB connection error'));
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
async function action(req,b){
const a=b.action;
if(a==='login'||a==='signup'){
 await limit('public',80);
 if(a==='login'){const u=user(b.username);await limit('login:'+hash(u),8,300);const p=pw(b.password);
  let m=await one(pool,'SELECT id,password_hash FROM hisab.members WHERE username=$1',[u]),standalone=false;
  if(!m){standalone=true;m=await one(pool,'SELECT id,password_hash FROM hisab.accounts WHERE username=$1 AND claimed_at IS NULL',[u])}
  const ok=await matches(p,m?.password_hash||'00000000000000000000000000000000:'+ '00'.repeat(64));if(!m||!ok)err('Incorrect username or password.',401);return {token:await session(pool,m.id,standalone)}
 }
 await limit('signup',12);await limit('signup-hour',60,3600);
 const name=str(b.name,50),username=user(b.username),password_hash=await passwordHash(pw(b.password));
 return transaction(async c=>{
  if(await one(c,'SELECT id FROM hisab.members WHERE username=$1',[username]))err('Username is already taken.',409);
  const a=await one(c,'INSERT INTO hisab.accounts(name,username,password_hash) VALUES($1,$2,$3) RETURNING id',[name,username,password_hash]);
  return {token:await session(c,a.id,true)};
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
  const count=await one(c,'SELECT count(*)::int AS n FROM hisab.members WHERE family=$1',[inv.family]);
  if(count.n>=3)err('This family circle already has three members.');
  const joined=await claim(c,acc,inv.family,false);
  await c.query('UPDATE hisab.invites SET used_by=$1 WHERE hash=$2 AND used_by IS NULL',[m.id,h]);
  await audit(c,joined,'member_joined');return {ok:true,id:inv.family};
 });
}
if(a==='state'){
 if(!m.family)return {family:null,members:[],entries:[],audit:[],me:{id:m.id,name:m.name,username:m.username,owner:false}};
 const family=await one(pool,'SELECT id,name FROM hisab.families WHERE id=$1',[m.family]);
 const members=await rows(pool,'SELECT id,name,username,owner FROM hisab.members WHERE family=$1 ORDER BY created_at',[m.family]);
 const entries=await rows(pool,`SELECT e.id,e.sender,e.recipient,e.creator,e.kind,e.currency,e.amount,e.note,to_char(e.occurred,'YYYY-MM-DD') AS occurred,e.status,e.receipt IS NOT NULL AS has_receipt,e.created_at,e.decided_at,COALESCE((SELECT json_agg(json_build_object('member',p.member,'decision',p.decision,'at',p.created_at)) FROM hisab.approvals p WHERE p.entry=e.id),'[]') AS approvals FROM hisab.entries e WHERE e.family=$1 ORDER BY e.created_at DESC`,[m.family]);
 const auditLog=await rows(pool,'SELECT actor,entry,event,created_at FROM hisab.audit WHERE family=$1 ORDER BY id DESC LIMIT 100',[m.family]);
 return {family,members,entries,audit:auditLog,me:{id:m.id,name:m.name,username:m.username,owner:m.owner}};
}
if(a==='logout'){await pool.query(m.standalone?'UPDATE hisab.account_sessions SET revoked=true WHERE hash=$1':'UPDATE hisab.sessions SET revoked=true WHERE hash=$1',[m.sessionHash]);return {ok:true}}
if(!m.family)err('Create or join a family circle first.',403);
if(a==='invite'){if(!m.owner)err('Only the family owner can invite members.',403);return transaction(async c=>{await lock(c,m);const n=await one(c,`SELECT (SELECT count(*) FROM hisab.members WHERE family=$1)+(SELECT count(*) FROM hisab.invites WHERE family=$1 AND used_by IS NULL AND expires_at>now()) AS n`,[m.family]);if(Number(n.n)>=3)err('All three member slots are filled or invited. Wait for the existing invites to be used or expire.');const code=token();await c.query('INSERT INTO hisab.invites(hash,family,creator) VALUES($1,$2,$3)',[hash(code),m.family,m.id]);await audit(c,m,'invite_created');return {code}})}
if(a==='rename'){const name=str(b.name,50);await pool.query('UPDATE hisab.members SET name=$1 WHERE id=$2 AND family=$3',[name,m.id,m.family]);await audit(pool,m,'name_changed');return {ok:true}}
if(a==='receipt'){const e=await one(pool,'SELECT receipt FROM hisab.entries WHERE family=$1 AND id=$2',[m.family,uuid(b.id)]);if(!e?.receipt)err('Receipt not found.',404);return {receipt:e.receipt}}
if(a==='add'){
 const sender=uuid(b.sender),recipient=uuid(b.recipient),kind=b.kind,currency=b.currency,amt=amount(b.amount),occurred=date(b.occurred),note=b.note==null||b.note===''?'':str(b.note,300),proof=receipt(b.receipt),id=uuid(b.id);
 if(sender===recipient||![sender,recipient].includes(m.id))err('You must be one of the two participants.');
 if(!['loan','repayment','settlement'].includes(kind)||!['GBP','PKR'].includes(currency))err('Choose a valid transaction type and currency.');
 return transaction(async c=>{await lock(c,m);let existing=await one(c,'SELECT id FROM hisab.entries WHERE family=$1 AND id=$2 AND creator=$3',[m.family,id,m.id]);if(existing)return {ok:true,id};let n=await one(c,'SELECT count(*)::int AS n FROM hisab.entries WHERE family=$1',[m.family]);if(n.n>=2500)err('Ledger capacity reached.');const people=await one(c,'SELECT count(*)::int AS n FROM hisab.members WHERE family=$1 AND id IN ($2,$3)',[m.family,sender,recipient]);if(people.n!==2)err('Choose two members from this family.',403);await validateTransfer(c,{family:m.family,sender,recipient,kind,currency,amount:amt});
 const e=await one(c,'INSERT INTO hisab.entries(id,family,sender,recipient,creator,kind,currency,amount,note,occurred,receipt) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING id',[id,m.family,sender,recipient,m.id,kind,currency,amt,note,occurred,proof]);await c.query("INSERT INTO hisab.approvals(family,entry,member,decision) VALUES($1,$2,$3,'approved')",[m.family,e.id,m.id]);await audit(c,m,'transaction_recorded',e.id);return {ok:true,id:e.id}});
}
if(a==='decision'){
 const id=uuid(b.id),decision=b.decision;if(!['approved','rejected'].includes(decision))err('Invalid decision.');
 return transaction(async c=>{await lock(c,m);const e=await one(c,"SELECT * FROM hisab.entries WHERE family=$1 AND id=$2 FOR UPDATE",[m.family,id]);if(!e)err('Transaction not found.',404);if(e.status!=='pending')err('This transaction was already decided.',409);if(e.kind!=='settlement'&&![e.sender,e.recipient].includes(m.id))err('Only the affected participants can confirm.',403);const prior=await one(c,'SELECT decision FROM hisab.approvals WHERE entry=$1 AND member=$2',[id,m.id]);if(prior&&!(decision==='rejected'&&m.id===e.creator))err('You already responded.',409);
 if(decision==='rejected'){if(!prior)await c.query('INSERT INTO hisab.approvals(family,entry,member,decision) VALUES($1,$2,$3,$4)',[m.family,id,m.id,decision]);await c.query("UPDATE hisab.entries SET status='rejected',decided_at=now() WHERE id=$1 AND family=$2",[id,m.family]);await audit(c,m,'transaction_rejected',id);return {ok:true}}
 await c.query('INSERT INTO hisab.approvals(family,entry,member,decision) VALUES($1,$2,$3,$4)',[m.family,id,m.id,decision]);
 const cts=await one(c,`SELECT (SELECT count(*) FROM hisab.approvals WHERE entry=$1 AND decision='approved')::int AS approved,(SELECT count(*) FROM hisab.members WHERE family=$2)::int AS members`,[id,m.family]);await audit(c,m,'transaction_approved',id);
 if(cts.approved>=(e.kind==='settlement'?cts.members:2)){await validateTransfer(c,e);await c.query("UPDATE hisab.entries SET status='confirmed',decided_at=now() WHERE id=$1 AND family=$2",[id,m.family]);await audit(c,m,'transaction_confirmed',id)}return {ok:true}});
}
err('Unknown action.',404)
}
export default {async fetch(req){
const requestOrigin=req.headers.get('origin');
const headers={'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Headers':'content-type,authorization','Access-Control-Allow-Methods':'GET,POST,OPTIONS','Vary':'Origin','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'};
const respond=(value,status=200)=>Response.json(value,{status,headers});
if(requestOrigin&&requestOrigin!==origin)return respond({error:'Origin not permitted.'},403);
if(req.method==='OPTIONS')return new Response(null,{status:204,headers});
if(req.method==='GET'){try{await pool.query('SELECT 1');return respond({ok:true,service:'Hisab'})}catch{return respond({error:'Database temporarily unavailable.'},503)}}
if(req.method!=='POST')return respond({error:'Method not allowed.'},405);
try{if(!req.headers.get('content-type')?.startsWith('application/json'))err('JSON required.',415);const len=Number(req.headers.get('content-length'));if(len>750000)err('Request too large.',413);if(!req.body)err('Missing request.');const reader=req.body.getReader(),chunks=[];let size=0;while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>750000){await reader.cancel();err('Request too large.',413)}chunks.push(Buffer.from(value))}let b;try{b=JSON.parse(Buffer.concat(chunks).toString('utf8'))}catch{err('Invalid request.')}if(!b||typeof b!=='object'||Array.isArray(b))err('Invalid request.');return respond(await action(req,b))}
catch(e){if(e.status)return respond({error:e.message},e.status);if(e.code==='23505')return respond({error:'Username is taken, or this code has already been used.'},409);console.error('Hisab request failed',e.code||e.name);return respond({error:'Something went wrong. Please retry.'},500)}
}};
