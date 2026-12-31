import {createHash,scrypt as scryptCallback,timingSafeEqual} from 'node:crypto';
import {promisify} from 'node:util';
const scrypt=promisify(scryptCallback),hash=x=>createHash('sha256').update(x).digest('hex');
const saltPattern=/^[0-9a-f]{32}:[0-9a-f]{128}$/;
const fake='0'.repeat(32)+':'+ '0'.repeat(128);
let hashing=0;
export function createUsernameLogin(pool,issuer){
 const hit=async(k,limit)=>{const r=await pool.query("INSERT INTO sq_rate(key,bucket,hits) VALUES($1,date_bin('10 minutes',now(),timestamp '2000-01-01'),1) ON CONFLICT(key,bucket) DO UPDATE SET hits=sq_rate.hits+1 WHERE sq_rate.hits < $2 RETURNING hits",[k,limit]);return r.rowCount===1};
 return async (u,p)=>{
  const username=typeof u==='string'?u.trim().replace(/^@/,'').toLowerCase():'';
  if(!/^[a-z0-9][a-z0-9_-]{1,29}$/.test(username)||typeof p!=='string'||p.length<1||p.length>128)return null;
  if(!await hit('account-username-global',100)||!await hit('account-username:'+hash(username),10))return {limited:true};
  if(hashing>=2)return {limited:true};
  const r=await pool.query(`SELECT n.email,a.password FROM softqira_sso.profiles p JOIN sq_users u ON u.id=p.user_id AND NOT u.banned JOIN softqira_sso.identity_links l ON l.local_id=p.user_id AND l.issuer=$2 JOIN neon_auth."user" n ON n.id::text=l.subject AND n."emailVerified" AND NOT COALESCE(n.banned,false) JOIN neon_auth.account a ON a."userId"=n.id AND a."providerId"='credential' WHERE lower(p.username)=$1 LIMIT 2`,[username,issuer]);
  const row=r.rows.length===1?r.rows[0]:null;
  const encoded=row&&saltPattern.test(row.password||'')?row.password:fake;
  const [salt,key]=encoded.split(':');let computed;
  if(hashing>=2)return {limited:true};hashing++;
  try{computed=await scrypt(p.normalize('NFKC'),salt,64,{N:16384,r:16,p:1,maxmem:128*16384*16*2})}finally{hashing--}
  return row&&encoded!==fake&&timingSafeEqual(computed,Buffer.from(key,'hex'))?{email:row.email}:null;
 };
}
