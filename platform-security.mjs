import {createHash} from 'node:crypto';
const issuer='https://ep-spring-star-bhp21vck.neonauth.c-10.eu-central-1.aws.neon.tech/neondb/auth';
const hash=x=>createHash('sha256').update(x).digest('hex');
const tokenPattern=/^[a-f0-9]{64}$/;
export async function authenticatedUser(q,token,centralEnabled=true){
 if(!tokenPattern.test(token||''))return null;
 const r=await q(`SELECT u.id,u.email,u.name,u.role,s.auth_kind
 FROM sq_sessions s JOIN sq_users u ON u.id=s.user_id
 WHERE s.token_hash=$1 AND s.expires_at>now() AND NOT u.banned AND (
   (s.auth_kind='central' AND EXISTS(
     SELECT 1 FROM softqira_sso.identity_links l
     JOIN neon_auth."session" a ON a."userId"::text=l.subject
       AND a."createdAt"=s.auth_at AND a."expiresAt">now() AND a."impersonatedBy" IS NULL
     JOIN neon_auth."user" n ON n.id=a."userId" AND n."emailVerified"=true AND NOT COALESCE(n.banned,false)
     JOIN softqira_sso.account_browser_sessions b ON b.session_id=a.id AND b.subject=a."userId" AND b.revoked_at IS NULL
     WHERE l.local_id=u.id AND l.issuer=$2))
   OR (s.auth_kind='legacy' AND ($3::boolean=false OR (u.role='user' AND NOT EXISTS(
     SELECT 1 FROM softqira_sso.identity_links l WHERE l.local_id=u.id AND l.issuer=$2))))
 )`,[hash(token),issuer,centralEnabled]);
 return r.rows[0]||null;
}
export async function profileFor(q,id){
 const r=await q(`SELECT COALESCE(p.display_name,u.name) AS name,COALESCE(n.email,u.email) AS email,p.username,p.phone,u.profile_photo AS photo,u.role,(l.local_id IS NOT NULL) AS linked
 FROM sq_users u LEFT JOIN softqira_sso.identity_links l ON l.local_id=u.id AND l.issuer=$2
 LEFT JOIN neon_auth."user" n ON n.id::text=l.subject AND n."emailVerified" AND NOT COALESCE(n.banned,false)
 LEFT JOIN softqira_sso.profiles p ON p.user_id=u.id WHERE u.id=$1 AND NOT u.banned`,[id,issuer]);
 return r.rows[0]||null;
}
export function validateProfile(input){
 if(!input||typeof input!=='object'||Array.isArray(input)||!Object.keys(input).length||Object.keys(input).some(k=>!['name','photo'].includes(k)))throw Error('Invalid profile.');
 const out={};
 if(Object.hasOwn(input,'name')){if(typeof input.name!=='string'||!input.name.trim()||input.name.trim().length>50)throw Error('Enter a name of up to 50 characters.');out.name=input.name.trim()}
 if(Object.hasOwn(input,'photo')){const p=input.photo;if(p!==null){if(typeof p!=='string'||p.length>90000||!/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(p))throw Error('Choose a valid JPEG photo.');const raw=p.slice(23),b=Buffer.from(raw,'base64');if(b.length<4||b.toString('base64')!==raw||b[0]!==255||b[1]!==216||b[2]!==255)throw Error('Choose a valid JPEG photo.')}out.photo=p}
 return out;
}
export async function updateProfile(pool,user,patch){
 if(user.auth_kind!=='central')return null;
 const c=await pool.connect();try{await c.query('BEGIN');const matched=await c.query(`SELECT u.id FROM sq_users u JOIN softqira_sso.identity_links l ON l.local_id=u.id AND l.issuer=$2 WHERE u.id=$1 AND NOT u.banned FOR UPDATE OF u`,[user.id,issuer]);if(matched.rowCount!==1){await c.query('ROLLBACK');return null}
 if(Object.hasOwn(patch,'name')){await c.query('UPDATE sq_users SET name=$1 WHERE id=$2',[patch.name,user.id]);await c.query('UPDATE softqira_sso.profiles SET display_name=$1,updated_at=now() WHERE user_id=$2',[patch.name,user.id])}
 if(Object.hasOwn(patch,'photo'))await c.query('UPDATE sq_users SET profile_photo=$1 WHERE id=$2',[patch.photo,user.id]);
 await c.query('COMMIT');return await profileFor((s,a)=>pool.query(s,a),user.id);
 }catch(e){await c.query('ROLLBACK').catch(()=>{});throw e}finally{c.release()}
}
const routeLimits={login:[60,20],signup:[30,10],claim:[15,10],invite:[30,10],start:[180,60],finish:[180,60],link:[60,15],create:[60,15]};
let lastCleanup=0;
export async function consumeRate(q,scope,key,period,limit){
 const bucket=period==='hour'?'hour':'minute';
 if(!/^[a-z0-9:_-]{1,100}$/.test(scope))throw Error('Invalid rate scope');
 const value=scope+(key?':'+hash(key):'');
 const r=await q(`INSERT INTO sq_rate(key,bucket,hits) VALUES($1,date_trunc('${bucket}',now()),1) ON CONFLICT(key,bucket) DO UPDATE SET hits=sq_rate.hits+1 RETURNING hits`,[value]);
 if(Date.now()-lastCleanup>3600000){lastCleanup=Date.now();try{await q("DELETE FROM sq_rate WHERE (key,bucket) IN (SELECT key,bucket FROM sq_rate WHERE bucket<now()-interval '48 hours' LIMIT 200)")}catch{}}
 return Number(r.rows[0]?.hits)<=limit;
}
export async function allowAuthRate(q,route,body){
 const action=route.split('/').at(-1),lim=routeLimits[action];if(!lim)return false;
 const email=typeof body.email==='string'&&body.email.length<=254?body.email.trim().toLowerCase():'';
 const binding=typeof body.binding==='string'&&tokenPattern.test(body.binding)?body.binding:'';
 if(email&&!await consumeRate(q,'auth:'+action+':identity',email,'hour',lim[1]))return false;
 if(binding&&!await consumeRate(q,'auth:'+action+':binding',binding,'hour',lim[1]))return false;
 return consumeRate(q,'auth:'+action+':route',null,'minute',lim[0]);
}
export function validateBrandPatch(body,logoValidator){
 if(!body||typeof body!=='object'||Array.isArray(body)||!Object.keys(body).length)throw Error('Invalid branding.');
 const data={};
 for(const [k,max] of [['name',80],['tagline',160],['description',500]])if(Object.hasOwn(body,k)){
  if(typeof body[k]!=='string'||body[k].trim().length>max||(k==='name'&&!body[k].trim()))throw Error('Invalid branding text.');data[k]=body[k].trim();
 }
 for(const k of ['accent','secondary'])if(Object.hasOwn(body,k)){if(typeof body[k]!=='string'||!/^#[a-f0-9]{6}$/i.test(body[k]))throw Error('Enter valid brand colours.');data[k]=body[k]}
 if(Object.hasOwn(body,'logo')){if(typeof body.logo!=='string')throw Error('Invalid logo.');data.logo=logoValidator(body.logo)}
 for(const [k,min,max] of [['logoWidth',24,200],['logoHeight',16,80]])if(Object.hasOwn(body,k)){const v=Number(body[k]);if(!Number.isInteger(v)||v<min||v>max)throw Error('Invalid logo dimensions.');data[k]=v}
 if(Object.hasOwn(body,'faviconSize')){const v=Number(body.faviconSize);if(![32,64,128].includes(v))throw Error('Invalid favicon size.');data.faviconSize=v}
 if(Object.hasOwn(body,'favicon')){
  if(body.favicon===null||body.favicon==='')data.favicon=null;
  else{const v=body.favicon;if(typeof v!=='string'||v.length>56000||!/^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/.test(v))throw Error('Choose a PNG favicon under 40 KB.');const raw=v.slice(22),b=Buffer.from(raw,'base64');if(b.length<33||b.length>40000||b.toString('base64')!==raw||!b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))||b.readUInt32BE(8)!==13||b.subarray(12,16).toString()!=='IHDR'||![32,64,128].includes(b.readUInt32BE(16))||b.readUInt32BE(16)!==b.readUInt32BE(20))throw Error('Choose a 32, 64 or 128 pixel PNG favicon.');if(data.faviconSize&&b.readUInt32BE(16)!==data.faviconSize)throw Error('Favicon dimensions do not match selected size.');data.favicon=v}
 }
 if(Object.keys(body).some(k=>!['name','tagline','description','logo','accent','secondary','logoWidth','logoHeight','favicon','faviconSize'].includes(k))||!Object.keys(data).length)throw Error('Invalid branding field.');
 return data;
}
