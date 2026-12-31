// A standalone extension to the live Accounts broker. Never mint or exchange
// sessions here: only its already-issued, Links-specific proof is accepted.
import {createHash} from 'node:crypto';
const ORIGIN='https://links.softqira.com';
const ISSUER='https://ep-spring-star-bhp21vck.neonauth.c-10.eu-central-1.aws.neon.tech/neondb/auth';
const MAX_BODY=100000;
const hash=t=>createHash('sha256').update(t).digest('hex');
const proof=req=>/^Bearer ([a-f0-9]{64})$/.exec(req.headers.get('authorization')||'')?.[1];
const active=`FROM softqira_sso.links_app_grants g
 JOIN softqira_sso.account_browser_sessions b ON b.session_id=g.session_id
 JOIN neon_auth."session" s ON s.id=b.session_id AND s."userId"=b.subject
   AND s."expiresAt">now() AND s."impersonatedBy" IS NULL
 JOIN neon_auth."user" n ON n.id=b.subject AND n."emailVerified"=true
   AND NOT COALESCE(n.banned,false)`;
const eligible=`WHERE g.token_hash=$1 AND g.expires_at>now() AND b.revoked_at IS NULL`;
const fields=`COALESCE(p.display_name,u.name,n.name) AS name,n.email,p.username,
 u.profile_photo AS photo,(u.id IS NOT NULL) AS linked`;
const profileJoins=`LEFT JOIN softqira_sso.identity_links l ON l.issuer=$2 AND l.subject=n.id::text
 LEFT JOIN sq_users u ON u.id=l.local_id AND NOT u.banned
 LEFT JOIN softqira_sso.profiles p ON p.user_id=u.id`;
const safePhoto=v=>v===null||(typeof v==='string'&&v.length<=90000&&/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(v)&&(()=>{
 const encoded=v.slice(23),b=Buffer.from(encoded,'base64');
 return b.toString('base64')===encoded&&b.length>=4&&b[0]===255&&b[1]===216&&b[2]===255&&b[b.length-2]===255&&b[b.length-1]===217;
})());
function cleanPatch(p){
 if(!p||typeof p!=='object'||Array.isArray(p))return null;
 const keys=Object.keys(p);
 if(!keys.length||keys.some(k=>k!=='name'&&k!=='photo'))return null;
 const patch={};
 if(Object.hasOwn(p,'name')){
  if(typeof p.name!=='string')return null;
  const n=p.name.trim();
  if(!n||n.length>50||/[\u0000-\u001f\u007f]/.test(n))return null;
  patch.name=n;
 }
 if(Object.hasOwn(p,'photo')){if(!safePhoto(p.photo))return null;patch.photo=p.photo}
 return patch;
}
async function parseBody(req){
 if(!/^application\/json(?:\s*;|$)/i.test(req.headers.get('content-type')||''))throw Error('content type');
 const len=Number(req.headers.get('content-length')||0);if(len>MAX_BODY)throw Error('body too large');
 const reader=req.body?.getReader();if(!reader)throw Error('missing body');
 const chunks=[];let total=0;
 for(;;){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;if(total>MAX_BODY){await reader.cancel();throw Error('body too large')}chunks.push(value)}
 return cleanPatch(JSON.parse(Buffer.concat(chunks).toString('utf8')));
}
const shape=p=>({name:p.name,email:p.email,username:p.username??null,photo:p.photo??null,linked:!!p.linked});
export function createLinksProfileApi({store}){
 return async req=>{
  const path=new URL(req.url).pathname,origin=req.headers.get('origin');
  const headers={'cache-control':'no-store','content-type':'application/json; charset=utf-8','x-content-type-options':'nosniff','referrer-policy':'no-referrer','vary':'Origin'};
  const reply=(status,data)=>new Response(JSON.stringify(data),{status,headers});
  if(path!=='/api/links-profile')return reply(404,{error:'Not found.'});
  if(origin!==ORIGIN)return reply(403,{error:'Origin is not allowed.'});
  Object.assign(headers,{'access-control-allow-origin':ORIGIN,'access-control-allow-methods':'GET, PATCH, OPTIONS','access-control-allow-headers':'Authorization, Content-Type'});
  if(req.method==='OPTIONS'){
   const method=req.headers.get('access-control-request-method');
   const requested=(req.headers.get('access-control-request-headers')||'').split(',').map(x=>x.trim().toLowerCase()).filter(Boolean);
   if(!['GET','PATCH'].includes(method)||requested.some(h=>!['authorization','content-type'].includes(h)))return reply(403,{error:'Request is not allowed.'});
   return new Response(null,{status:204,headers});
  }
  if(!['GET','PATCH'].includes(req.method))return reply(405,{error:'Method is not allowed.'});
  const token=proof(req);if(!token)return reply(401,{error:'Sign in to your Softqira account.'});
  const digest=hash(token);
  try{
   if(req.method==='GET'){
    const p=await store.get(digest);
    return p?reply(200,{profile:shape(p)}):reply(401,{error:'Sign in to your Softqira account.'});
   }
   // Validate fields before the transaction; no request-selected subject or ID
   // is accepted. The store revalidates the proof inside the write transaction.
   let patch;try{patch=await parseBody(req)}catch{return reply(400,{error:'Enter a valid name or JPEG photo.'})}
   if(!patch)return reply(400,{error:'Enter a valid name or JPEG photo.'});
   const result=await store.patch(digest,patch);
   if(result.status==='unauthorized')return reply(401,{error:'Sign in to your Softqira account.'});
   if(result.status==='unlinked')return reply(409,{error:'Link your existing Softqira account before editing.'});
   return reply(200,{profile:shape(result.profile)});
  }catch{return reply(503,{error:'Account service unavailable. Please try again.'})}
 };
}
// Queries deliberately use only the live Links grant table and the canonical
// issuer+subject identity link. No email matching, no role changes, schema or
// auth settings, no browser-cookie exposure, no other app's proof accepted.
export function createLinksProfileStore(pool){
 const getProfile=async(q,digest)=>(await q(`SELECT ${fields} ${active} ${profileJoins} ${eligible}`,[digest,ISSUER])).rows[0]||null;
 return {
  get:digest=>getProfile((sql,args)=>pool.query(sql,args),digest),
  async patch(digest,patch){
   const c=await pool.connect();
   try{
    await c.query('BEGIN');
    // Lock grant + broker session; lock the live provider session/user
    // against deletion/ban until the mutation commits.
    const session=(await c.query(`SELECT b.subject ${active} ${eligible} FOR UPDATE OF g,b FOR SHARE OF s,n`,[digest])).rows[0];
    if(!session){await c.query('ROLLBACK');return {status:'unauthorized'}}
    const local=(await c.query(`SELECT u.id FROM softqira_sso.identity_links l
      JOIN sq_users u ON u.id=l.local_id AND NOT u.banned
      WHERE l.issuer=$1 AND l.subject=$2::text FOR UPDATE OF l,u`,[ISSUER,session.subject])).rows[0];
    if(!local){await c.query('ROLLBACK');return {status:'unlinked'}}
    if(Object.hasOwn(patch,'name')){
     await c.query('UPDATE sq_users SET name=$1 WHERE id=$2 AND NOT banned',[patch.name,local.id]);
     await c.query('UPDATE softqira_sso.profiles SET display_name=$1,updated_at=now() WHERE user_id=$2',[patch.name,local.id]);
    }
    if(Object.hasOwn(patch,'photo'))await c.query('UPDATE sq_users SET profile_photo=$1 WHERE id=$2 AND NOT banned',[patch.photo,local.id]);
    const profile=await getProfile((sql,args)=>c.query(sql,args),digest);
    if(!profile?.linked){await c.query('ROLLBACK');return {status:'unauthorized'}}
    await c.query('COMMIT');
    return {status:'ok',profile}
   }catch(e){await c.query('ROLLBACK').catch(()=>{});throw e}finally{c.release()}
  }
 };
}
