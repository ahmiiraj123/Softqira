import {randomBytes,createHash} from 'node:crypto';
const SIGNUP='https://signup.softqira.com',LINKS='https://links.softqira.com',ISSUER='https://ep-spring-star-bhp21vck.neonauth.c-10.eu-central-1.aws.neon.tech/neondb/auth',API='https://openwa-otp-672l.onrender.com/api/customer-v1';
const sha=t=>createHash('sha256').update(t).digest('hex'),uuid=/^[a-f0-9-]{36}$/i,tokenRE=/^[a-f0-9]{64}$/,phoneRE=/^\+[1-9]\d{7,14}$/;
const fail=(status,message)=>({status,message});
const phoneRoutes=new Set(['/api/phone/status','/api/phone/send','/api/phone/verify']);
const verificationGatewayRoutes=new Set(['/otp/send','/otp/verify']);
export function createPhoneApi({db,verifyJWT,gatewayKey,fetcher=fetch}){
 const one=async(s,a)=>((await db.query(s,a)).rows[0]||null);
 async function identity(req,body){
  const origin=req.headers.get('origin'),bearer=/^Bearer ([^\s]{1,16384})$/.exec(req.headers.get('authorization')||'')?.[1];if(!bearer)throw fail(401,'Sign in to your Softqira account.');
  let row;
  if(origin===LINKS){
   if(!tokenRE.test(bearer))throw fail(401,'Sign in to your Softqira account.');
   row=await one(`SELECT u.id,p.phone,p.source_phone_verified AS verified FROM softqira_sso.links_app_grants g JOIN softqira_sso.account_browser_sessions b ON b.session_id=g.session_id JOIN neon_auth."session" s ON s.id=b.session_id AND s."userId"=b.subject AND s."expiresAt">now() AND s."impersonatedBy" IS NULL JOIN neon_auth."user" n ON n.id=b.subject AND n."emailVerified" AND NOT COALESCE(n.banned,false) JOIN softqira_sso.identity_links l ON l.issuer=$2 AND l.subject=n.id::text JOIN sq_users u ON u.id=l.local_id AND NOT u.banned JOIN softqira_sso.profiles p ON p.user_id=u.id WHERE g.token_hash=$1 AND g.expires_at>now() AND b.revoked_at IS NULL`,[sha(bearer),ISSUER]);
  }else{
   let jwt;try{jwt=await verifyJWT(bearer)}catch{throw fail(401,'Sign in to your Softqira account.')}
   if(!uuid.test(jwt?.sub||'')||!uuid.test(body.sessionId||''))throw fail(401,'Sign in to your Softqira account.');
   row=await one(`SELECT u.id,p.phone,p.source_phone_verified AS verified FROM neon_auth."session" s JOIN neon_auth."user" n ON n.id=s."userId" AND n."emailVerified" AND NOT COALESCE(n.banned,false) JOIN softqira_sso.identity_links l ON l.issuer=$3 AND l.subject=n.id::text JOIN sq_users u ON u.id=l.local_id AND NOT u.banned JOIN softqira_sso.profiles p ON p.user_id=u.id WHERE s.id=$1 AND s."userId"=$2 AND s."expiresAt">now() AND s."impersonatedBy" IS NULL`,[body.sessionId,jwt.sub,ISSUER]);
  }
  if(!row)throw fail(401,'Sign in with a linked Softqira account.');return row;
 }
 async function gateway(path,b){if(!verificationGatewayRoutes.has(path))throw fail(403,'Only phone verification requests are permitted.');if(!gatewayKey)throw fail(503,'WhatsApp verification is unavailable.');let r;try{r=await fetcher(API+path,{method:'POST',headers:{'x-api-key':gatewayKey,'Content-Type':'application/json'},body:JSON.stringify(b),redirect:'error',signal:AbortSignal.timeout(25000)})}catch{throw fail(503,'WhatsApp verification is temporarily unavailable.')}let j;try{j=await r.json()}catch{throw fail(503,'WhatsApp verification is temporarily unavailable.')}if(!r.ok||j.ok!==true)throw fail(r.status===429?429:r.status===400?400:503,r.status===429?'Too many verification requests. Try later.':r.status===400?'Invalid or expired verification code.':'WhatsApp verification is temporarily unavailable.');return j}
 return async req=>{
 const origin=req.headers.get('origin'),path=new URL(req.url).pathname;
 const headers={'cache-control':'no-store','content-type':'application/json; charset=utf-8','referrer-policy':'no-referrer','x-content-type-options':'nosniff'};
 const reply=(status,data)=>new Response(JSON.stringify(data),{status,headers});
 if(![SIGNUP,LINKS].includes(origin)||req.method!=='POST')return reply(403,{error:'Use the official Softqira profile.'});
 if(!phoneRoutes.has(path))return reply(404,{error:'Not found.'});
 if(!(req.headers.get('content-type')||'').startsWith('application/json'))return reply(400,{error:'Invalid request.'});
 try{
 const raw=await req.text();if(raw.length>4000)throw fail(413,'Request too large.');let b;try{b=JSON.parse(raw)}catch{throw fail(400,'Invalid request.')}
 const me=await identity(req,b);
 const p=String(me.phone||'').replace(/[\s()-]/g,'');
 if(path==='/api/phone/status')return reply(200,{phone:me.phone||null,verified:me.verified===true,canVerify:phoneRE.test(p)});
 if(me.verified===true)return reply(200,{verified:true,alreadyVerified:true,phone:me.phone});
 if(!phoneRE.test(p))throw fail(400,'Your saved phone number must include its international country code.');
 if(path==='/api/phone/send'){
  if(b.consent!==true)throw fail(400,'Confirm you want a WhatsApp code.');
  if(!gatewayKey)throw fail(503,'WhatsApp verification is unavailable.');
  const token=randomBytes(32).toString('hex'),hash=sha(token);
  const c=await db.connect();try{await c.query('BEGIN');await c.query('SELECT pg_advisory_xact_lock(77317730)');await c.query('SELECT pg_advisory_xact_lock(hashtextextended($1,7731))',[p]);let counter=(await c.query("SELECT count(*) AS all_requests,count(*) FILTER(WHERE user_id=$1) AS account_requests,count(*) FILTER(WHERE phone=$2) AS phone_requests FROM softqira_sso.profile_phone_challenges WHERE created_at>now()-interval '1 day'",[me.id,p])).rows[0];if(+counter.account_requests>=2||+counter.phone_requests>=2||+counter.all_requests>=12)throw fail(429,'Daily verification limit reached. Try later.');if((await c.query("SELECT 1 FROM softqira_sso.profile_phone_challenges WHERE phone=$1 AND created_at>now()-interval '60 seconds'",[p])).rowCount)throw fail(429,'Wait 60 seconds before requesting another code.');
  await c.query('INSERT INTO softqira_sso.profile_phone_challenges(token_hash,user_id,phone) VALUES($1,$2,$3)',[hash,me.id,p]);await c.query('COMMIT')}catch(e){await c.query('ROLLBACK').catch(()=>{});throw e}finally{c.release()}
  const g=await gateway('/otp/send',{phone:p});if(!uuid.test(g.challengeId||''))throw fail(503,'Could not start WhatsApp verification.');
  await db.query("UPDATE softqira_sso.profile_phone_challenges SET gateway_challenge=$1,expires_at=now()+interval '5 minutes' WHERE token_hash=$2 AND user_id=$3",[g.challengeId,hash,me.id]);return reply(200,{token,expiresIn:300});
 }
 if(path==='/api/phone/verify'){
  if(!tokenRE.test(b.token||'')||!/^\d{6}$/.test(String(b.otp||'')))throw fail(400,'Enter a valid six-digit code.');
  const row=await one("UPDATE softqira_sso.profile_phone_challenges SET attempts=attempts+1 WHERE token_hash=$1 AND user_id=$2 AND phone=$3 AND gateway_challenge IS NOT NULL AND expires_at>now() AND consumed_at IS NULL AND attempts<5 RETURNING gateway_challenge",[sha(b.token),me.id,p]);if(!row)throw fail(400,'Code expired or used. Request a new code.');
  const g=await gateway('/otp/verify',{phone:p,challengeId:row.gateway_challenge,otp:String(b.otp)});if(g.verified!==true)throw fail(400,'Invalid or expired verification code.');
  const fresh=await identity(req,b);if(fresh.id!==me.id||fresh.phone!==me.phone)throw fail(409,'Your account changed. Please reload your profile.');
  const c=await db.connect();try{await c.query('BEGIN');let u=await c.query('UPDATE softqira_sso.profiles SET source_phone_verified=true,updated_at=now() WHERE user_id=$1 AND phone=$2 RETURNING user_id',[me.id,me.phone]);if(!u.rowCount)throw fail(409,'Your phone changed. Reload your profile.');await c.query('UPDATE softqira_sso.profile_phone_challenges SET consumed_at=now() WHERE token_hash=$1 AND user_id=$2',[sha(b.token),me.id]);await c.query('COMMIT')}catch(e){await c.query('ROLLBACK').catch(()=>{});throw e}finally{c.release()}
  return reply(200,{phone:me.phone,verified:true});
 }
 return reply(404,{error:'Not found.'});
 }catch(e){return reply(e.status||503,{error:e.status?e.message:'Verification is temporarily unavailable.'})}
 };
}
