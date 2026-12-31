import {randomBytes,createHash} from 'node:crypto';
const HOST='https://signup.softqira.com';
const ISSUER='https://ep-spring-star-bhp21vck.neonauth.c-10.eu-central-1.aws.neon.tech/neondb/auth';
const sha=x=>createHash('sha256').update(x).digest('hex');
const hex=/^[a-f0-9]{64}$/,uuid=/^[a-f0-9-]{36}$/i;
const username=x=>{let v=String(x??'').trim().toLowerCase().replace(/^@/,'');return /^[a-z0-9][a-z0-9_-]{2,29}$/.test(v)&&!['admin','account','accounts','signup','login','softqira','support','dashboard','api','www','privacy','contact','editor','health','settings','go','robots','favicon'].includes(v)?v:null};
const email=x=>{let v=String(x??'').trim().toLowerCase();return v.length<=254&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)?v:null};
const phone=x=>{let v=String(x??'').replace(/[\s()-]/g,'');return /^\+[1-9]\d{7,14}$/.test(v)?v:null};
const fail=(status,message)=>({status,message});
export function createRegistration({db,verifyJWT,allowedOrigin=HOST}){
 const q=(s,a=[])=>db.query(s,a);
 const one=async(s,a)=>((await q(s,a)).rows[0]||null);
 return async req=>{
 const u=new URL(req.url),path=u.pathname,origin=req.headers.get('origin');
 const headers={'cache-control':'no-store','content-type':'application/json; charset=utf-8','referrer-policy':'no-referrer','x-content-type-options':'nosniff'};
 const reply=(status,data)=>new Response(JSON.stringify(data),{status,headers});
 if(origin!==allowedOrigin||req.method!=='POST')return reply(403,{error:'Use the official Softqira signup page.'});
 if(!(req.headers.get('content-type')||'').startsWith('application/json'))return reply(400,{error:'Invalid request.'});
 try{
 let raw=await req.text();if(raw.length>4000)throw fail(413,'Request too large.');let b;try{b=JSON.parse(raw)}catch{throw fail(400,'Invalid request.')}
 if(path==='/api/start'){
  const e=email(b.email),n=username(b.username),p=phone(b.phone);
  if(!e||!n||!p)throw fail(400,'Enter a valid email, username and international phone number.');
  if(await one('SELECT 1 FROM softqira_sso.profiles WHERE lower(username)=$1',[n]))throw fail(409,'Username is unavailable. Choose another.');
  const ip=sha(String(req.headers.get('x-real-ip')||req.headers.get('cf-connecting-ip')||'unknown').slice(0,128));
  const token=randomBytes(32).toString('hex'),hash=sha(token);
  const c=await db.connect();try{await c.query('BEGIN');await c.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 7732))',[ip]);let count=(await c.query("SELECT COUNT(*) FILTER(WHERE ip_hash=$1) AS ips,COUNT(*) FILTER(WHERE email=$2) AS emails FROM softqira_sso.signup_phone_challenges WHERE created_at>now()-interval '1 day' AND (ip_hash=$1 OR email=$2)",[ip,e])).rows[0];if(+count.ips>=20||+count.emails>=5)throw fail(429,'Too many signup attempts. Try later.');
  await c.query("INSERT INTO softqira_sso.signup_phone_challenges(token_hash,email,username,phone,ip_hash,expires_at) VALUES($1,$2,$3,$4,$5,now()+interval '45 minutes')",[hash,e,n,p,ip]);await c.query('COMMIT')}catch(e){await c.query('ROLLBACK').catch(()=>{});throw e}finally{c.release()}
  return reply(200,{token,expiresIn:2700,phoneVerification:'pending'});
 }
 if(!hex.test(b.token||''))throw fail(400,'Restart signup to continue.');
 const tokenHash=sha(b.token);
 if(path==='/api/verify')return reply(410,{error:'Phone verification is now completed from your profile after signup.'});
 if(path==='/api/complete'){
  const bearer=/^Bearer ([^\s]{1,16384})$/.exec(req.headers.get('authorization')||'');if(!bearer||!uuid.test(b.sessionId||''))throw fail(401,'Sign in with your verified email.');
  let identity;try{identity=await verifyJWT(bearer[1])}catch{throw fail(401,'Sign in with your verified email.')}
  if(!uuid.test(identity?.sub||''))throw fail(401,'Sign in with your verified email.');
  const c=await db.connect();try{await c.query('BEGIN');const verified=(await c.query("SELECT u.id,u.email,u.name FROM neon_auth.\"session\" s JOIN neon_auth.\"user\" u ON s.\"userId\"=u.id WHERE s.id=$1 AND u.id=$2 AND s.\"expiresAt\">now() AND s.\"impersonatedBy\" IS NULL AND u.\"emailVerified\" AND NOT COALESCE(u.banned,false) FOR UPDATE OF u",[b.sessionId,identity.sub])).rows[0];if(!verified)throw fail(401,'Sign in with your verified email.');
  const row=(await c.query('SELECT email,username,phone FROM softqira_sso.signup_phone_challenges WHERE token_hash=$1 AND consumed_at IS NULL AND expires_at>now() FOR UPDATE',[tokenHash])).rows[0];if(!row||email(verified.email)!==row.email)throw fail(403,'Signup verification does not match your verified account.');
  const linked=(await c.query('SELECT 1 FROM softqira_sso.identity_links WHERE issuer=$1 AND subject=$2',[ISSUER,identity.sub])).rowCount;
  if(linked)throw fail(409,'This Softqira account already exists. Sign in normally.');
  if((await c.query("SELECT 1 FROM sq_invites WHERE lower(email)=$1 AND NOT used AND expires_at>now()",[row.email])).rowCount)throw fail(409,'Use your existing private invitation.');
  if((await c.query('SELECT 1 FROM sq_users WHERE lower(email)=$1',[row.email])).rowCount)throw fail(409,'This Softqira account already exists. Link your existing account securely.');
  const n=String(verified.name||'').trim().slice(0,50);if(!n)throw fail(400,'Account name is missing.');
  const ph=randomBytes(16).toString('hex')+':'+randomBytes(64).toString('hex');
  const local=(await c.query("INSERT INTO sq_users(email,name,password_hash,role) VALUES($1,$2,$3,'user') RETURNING id",[row.email,n,ph])).rows[0].id;
  await c.query('INSERT INTO softqira_sso.identity_links(issuer,subject,local_id) VALUES($1,$2,$3)',[ISSUER,identity.sub,local]);
  // New central accounts have no legacy Hisaab record. The registration UUID is an opaque compatibility identifier, never used to create/attach Hisaab records.
  await c.query('INSERT INTO softqira_sso.profiles(user_id,legacy_hisaab_id,username,display_name,email,phone,source_email_verified,source_phone_verified) VALUES($1,gen_random_uuid(),$2,$3,$4,$5,true,false)',[local,row.username,n,row.email,row.phone]);
  await c.query('UPDATE softqira_sso.signup_phone_challenges SET consumed_at=now() WHERE token_hash=$1',[tokenHash]);await c.query('COMMIT');return reply(200,{complete:true});
  }catch(e){await c.query('ROLLBACK').catch(()=>{});if(e.code==='23505')throw fail(409,'Username or account is unavailable. Try another username.');throw e}finally{c.release()}
 }
 return reply(404,{error:'Not found.'});
 }catch(e){return reply(e.status||503,{error:e.status?e.message:'Registration is temporarily unavailable. Please try again.'})}
 };
}
export {username,email,phone};
