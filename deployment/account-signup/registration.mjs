import {randomBytes,createHash} from 'node:crypto';
const HOST='https://signup.softqira.com';
const ISSUER='https://ep-spring-star-bhp21vck.neonauth.c-10.eu-central-1.aws.neon.tech/neondb/auth';
const API='https://openwa-otp-672l.onrender.com/api/customer-v1';
const sha=x=>createHash('sha256').update(x).digest('hex');
const hex=/^[a-f0-9]{64}$/,uuid=/^[a-f0-9-]{36}$/i;
const username=x=>{let v=String(x??'').trim().toLowerCase().replace(/^@/,'');return /^[a-z0-9][a-z0-9_-]{2,29}$/.test(v)&&!['admin','account','accounts','signup','login','softqira','support','dashboard','api','www','privacy','contact','editor','health','settings','go','robots','favicon'].includes(v)?v:null};
const email=x=>{let v=String(x??'').trim().toLowerCase();return v.length<=254&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)?v:null};
const phone=x=>{let v=String(x??'').replace(/[\s()-]/g,'');return /^\+[1-9]\d{7,14}$/.test(v)?v:null};
const fail=(status,message)=>({status,message});
export function createRegistration({db,verifyJWT,gatewayKey,fetcher=fetch}){
 const q=(s,a=[])=>db.query(s,a);
 const one=async(s,a)=>((await q(s,a)).rows[0]||null);
 async function gateway(path,body){if(!gatewayKey)throw fail(503,'WhatsApp verification is unavailable. Try again shortly.');let r;try{r=await fetcher(API+path,{method:'POST',headers:{'x-api-key':gatewayKey,'Content-Type':'application/json'},body:JSON.stringify(body),redirect:'error',signal:AbortSignal.timeout(25000)})}catch{throw fail(503,'WhatsApp verification is temporarily unavailable.')}let j;try{j=await r.json()}catch{throw fail(503,'WhatsApp verification is temporarily unavailable.')}if(!r.ok||j.ok!==true)throw fail(r.status===429?429:r.status===400?400:503,r.status===429?'Too many verification requests. Try later.':r.status===400?'Invalid or expired verification code.':'WhatsApp verification is temporarily unavailable.');return j}
 return async req=>{
 const u=new URL(req.url),path=u.pathname,origin=req.headers.get('origin');
 const headers={'cache-control':'no-store','content-type':'application/json; charset=utf-8','referrer-policy':'no-referrer','x-content-type-options':'nosniff'};
 const reply=(status,data)=>new Response(JSON.stringify(data),{status,headers});
 if(origin!==HOST||req.method!=='POST')return reply(403,{error:'Use the official Softqira signup page.'});
 if(!(req.headers.get('content-type')||'').startsWith('application/json'))return reply(400,{error:'Invalid request.'});
 try{
 let raw=await req.text();if(raw.length>4000)throw fail(413,'Request too large.');let b;try{b=JSON.parse(raw)}catch{throw fail(400,'Invalid request.')}
 if(path==='/api/start'){
  const e=email(b.email),n=username(b.username),p=phone(b.phone);
  if(!e||!n||!p||b.consent!==true)throw fail(400,'Enter a valid email, username, international phone number and consent to a WhatsApp code.');
  if(!gatewayKey)throw fail(503,'WhatsApp verification is temporarily unavailable.');
  if(await one('SELECT 1 FROM softqira_sso.profiles WHERE lower(username)=$1',[n]))throw fail(409,'Username is unavailable. Choose another.');
  const ip=sha(String(req.headers.get('x-real-ip')||req.headers.get('cf-connecting-ip')||'unknown').slice(0,128));
  const token=randomBytes(32).toString('hex'),hash=sha(token);
  const c=await db.connect();try{await c.query('BEGIN');await c.query('SELECT pg_advisory_xact_lock(77317730)');await c.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 7731))',[p]);await c.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 7732))',[ip]);let count=(await c.query("SELECT COUNT(*) AS all_requests,COUNT(*) FILTER(WHERE phone=$1) AS phones,COUNT(*) FILTER(WHERE ip_hash=$2) AS ips,COUNT(*) FILTER(WHERE email=$3) AS emails FROM softqira_sso.signup_phone_challenges WHERE created_at>now()-interval '1 day'",[p,ip,e])).rows[0];if(+count.phones>=2||+count.ips>=5||+count.emails>=2||+count.all_requests>=12)throw fail(429,'Daily verification limit reached. Try later.');if((await c.query("SELECT 1 FROM softqira_sso.signup_phone_challenges WHERE phone=$1 AND created_at>now()-interval '60 seconds'",[p])).rowCount)throw fail(429,'Wait 60 seconds before requesting another code.');
  await c.query('INSERT INTO softqira_sso.signup_phone_challenges(token_hash,email,username,phone,ip_hash) VALUES($1,$2,$3,$4,$5)',[hash,e,n,p,ip]);await c.query('COMMIT')}catch(e){await c.query('ROLLBACK').catch(()=>{});throw e}finally{c.release()}
  const g=await gateway('/otp/send',{phone:p});
  if(!uuid.test(g.challengeId||''))throw fail(503,'Could not start WhatsApp verification.');
  await q('UPDATE softqira_sso.signup_phone_challenges SET gateway_challenge=$1 WHERE token_hash=$2',[g.challengeId,hash]);return reply(200,{token,expiresIn:Math.min(Number(g.expiresIn)||300,300)});
 }
 if(!hex.test(b.token||''))throw fail(400,'Restart signup to continue.');
 const tokenHash=sha(b.token);
 if(path==='/api/verify'){
  if(!/^\d{6}$/.test(String(b.otp||'')))throw fail(400,'Enter the six-digit WhatsApp code.');
  const row=await one("UPDATE softqira_sso.signup_phone_challenges SET attempts=attempts+1 WHERE token_hash=$1 AND gateway_challenge IS NOT NULL AND expires_at>now() AND consumed_at IS NULL AND phone_verified_at IS NULL AND attempts<5 RETURNING gateway_challenge,phone",[tokenHash]);if(!row)throw fail(400,'Verification expired or used. Request a new code.');
  const g=await gateway('/otp/verify',{phone:row.phone,challengeId:row.gateway_challenge,otp:String(b.otp)});if(g.verified!==true)throw fail(400,'Invalid or expired verification code.');
  const saved=await q("UPDATE softqira_sso.signup_phone_challenges SET phone_verified_at=now(),expires_at=now()+interval '45 minutes' WHERE token_hash=$1 AND consumed_at IS NULL AND phone_verified_at IS NULL",[tokenHash]);if(!saved.rowCount)throw fail(409,'Verification already completed.');return reply(200,{verified:true});
 }
 if(path==='/api/complete'){
  const bearer=/^Bearer ([^\s]{1,16384})$/.exec(req.headers.get('authorization')||'');if(!bearer||!uuid.test(b.sessionId||''))throw fail(401,'Sign in with your verified email.');
  let identity;try{identity=await verifyJWT(bearer[1])}catch{throw fail(401,'Sign in with your verified email.')}
  if(!uuid.test(identity?.sub||''))throw fail(401,'Sign in with your verified email.');
  const c=await db.connect();try{await c.query('BEGIN');const verified=(await c.query("SELECT u.id,u.email,u.name FROM neon_auth.\"session\" s JOIN neon_auth.\"user\" u ON s.\"userId\"=u.id WHERE s.id=$1 AND u.id=$2 AND s.\"expiresAt\">now() AND s.\"impersonatedBy\" IS NULL AND u.\"emailVerified\" AND NOT COALESCE(u.banned,false) FOR UPDATE OF u",[b.sessionId,identity.sub])).rows[0];if(!verified)throw fail(401,'Sign in with your verified email.');
  const row=(await c.query('SELECT email,username,phone FROM softqira_sso.signup_phone_challenges WHERE token_hash=$1 AND consumed_at IS NULL AND phone_verified_at IS NOT NULL AND expires_at>now() FOR UPDATE',[tokenHash])).rows[0];if(!row||email(verified.email)!==row.email)throw fail(403,'Signup verification does not match your verified account.');
  const linked=(await c.query('SELECT 1 FROM softqira_sso.identity_links WHERE issuer=$1 AND subject=$2',[ISSUER,identity.sub])).rowCount;
  if(linked)throw fail(409,'This Softqira account already exists. Sign in normally.');
  if((await c.query("SELECT 1 FROM sq_invites WHERE lower(email)=$1 AND NOT used AND expires_at>now()",[row.email])).rowCount)throw fail(409,'Use your existing private invitation.');
  if((await c.query('SELECT 1 FROM sq_users WHERE lower(email)=$1',[row.email])).rowCount)throw fail(409,'This Softqira account already exists. Link your existing account securely.');
  const n=String(verified.name||'').trim().slice(0,50);if(!n)throw fail(400,'Account name is missing.');
  const ph=randomBytes(16).toString('hex')+':'+randomBytes(64).toString('hex');
  const local=(await c.query("INSERT INTO sq_users(email,name,password_hash,role) VALUES($1,$2,$3,'user') RETURNING id",[row.email,n,ph])).rows[0].id;
  await c.query('INSERT INTO softqira_sso.identity_links(issuer,subject,local_id) VALUES($1,$2,$3)',[ISSUER,identity.sub,local]);
  // New central accounts have no legacy Hisaab record. The registration UUID is an opaque compatibility identifier, never used to create/attach Hisaab records.
  await c.query('INSERT INTO softqira_sso.profiles(user_id,legacy_hisaab_id,username,display_name,email,phone,source_email_verified,source_phone_verified) VALUES($1,gen_random_uuid(),$2,$3,$4,$5,true,true)',[local,row.username,n,row.email,row.phone]);
  await c.query('UPDATE softqira_sso.signup_phone_challenges SET consumed_at=now() WHERE token_hash=$1',[tokenHash]);await c.query('COMMIT');return reply(200,{complete:true});
  }catch(e){await c.query('ROLLBACK').catch(()=>{});if(e.code==='23505')throw fail(409,'Username or account is unavailable. Try another username.');throw e}finally{c.release()}
 }
 return reply(404,{error:'Not found.'});
 }catch(e){return reply(e.status||503,{error:e.status?e.message:'Registration is temporarily unavailable. Please try again.'})}
 };
}
export {username,email,phone};
