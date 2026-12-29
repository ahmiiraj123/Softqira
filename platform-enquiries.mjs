import {createHash,randomUUID} from 'node:crypto';
import {consumeRate} from './platform-security.mjs';
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const origins=new Set(['https://www.softqira.com','https://softqira.com']);
const allowedStatus=new Set(['new','in_progress','resolved','archived']);
export const allowedEnquiryOrigin=origin=>origins.has(origin);
const digest=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const str=(v,n,required=false)=>{if(v===undefined&&!required)return '';if(typeof v!=='string'||v.trim().length>n||(required&&!v.trim()))throw Error('Check the required enquiry fields and lengths.');return v.trim()};
export function parseEnquiry(b){
 if(!b||typeof b!=='object'||Array.isArray(b)||!uuid.test(b.requestId||'')||b.consent!==true||b.website!==''||!Array.isArray(b.features)||b.features.length>10)throw Error('Check your enquiry details and consent.');
 const data={name:str(b.name,100,true),business:str(b.business,120,true),email:str(b.email,160,true).toLowerCase(),phone:str(b.phone,40),industry:str(b.industry,100,true),service:str(b.service,160,true),features:b.features.map(v=>str(v,160,true)),other_features:str(b.otherFeatures,1000),budget:str(b.budget,100),timeline:str(b.timeline,100),current_system:str(b.currentSystem,1000),message:str(b.message,2000,true)};
 if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(data.email))throw Error('Enter a valid email address.');
 return {requestId:b.requestId,data,payloadHash:digest(data),proof:b.turnstileToken};
}
export function enquiryChallenge(env=process.env){
 const required=env.SQ_ENQUIRY_TURNSTILE_REQUIRED!=='false';
 if(required&&(!/^[A-Za-z0-9_-]{10,128}$/.test(env.SQ_ENQUIRY_TURNSTILE_SITEKEY||'')||typeof env.SQ_ENQUIRY_TURNSTILE_SECRET!=='string'||env.SQ_ENQUIRY_TURNSTILE_SECRET.length<10))return null;
 return {required,siteKey:required?env.SQ_ENQUIRY_TURNSTILE_SITEKEY:null};
}
export async function verifyEnquiryChallenge(proof,origin,env=process.env,transport=fetch){
 if(!allowedEnquiryOrigin(origin))return false;
 const config=enquiryChallenge(env);if(!config)throw Error('Security check is unavailable.');
 if(!config.required)return true;
 if(typeof proof!=='string'||!proof||proof.length>2048)return false;
 const r=await transport('https://challenges.cloudflare.com/turnstile/v0/siteverify',{method:'POST',body:new URLSearchParams({secret:env.SQ_ENQUIRY_TURNSTILE_SECRET,response:proof}),redirect:'error',signal:AbortSignal.timeout(7000)});
 if(!r.ok)throw Error('Security check is unavailable.');
 const p=await r.json();return p.success===true&&p.hostname===new URL(origin).hostname&&p.action==='enquiry';
}
const reference=id=>'SQ-'+id.replaceAll('-','').slice(0,12).toUpperCase();
export async function submitEnquiry(q,input,origin,env=process.env,transport=fetch){
 if(!allowedEnquiryOrigin(origin))return{status:403,body:{error:'Submit from the official Softqira website.'}};
 let parsed;try{parsed=parseEnquiry(input)}catch(e){return{status:400,body:{error:e.message}}}
 if(!await consumeRate(q,'enquiry:submit:route',null,'minute',60)||!await consumeRate(q,'enquiry:submit:identity',parsed.data.email,'hour',12))return{status:429,body:{error:'Too many submissions. Try again later.'}};
 try{if(!await verifyEnquiryChallenge(parsed.proof,origin,env,transport))return{status:400,body:{error:'Complete the security check before submitting.'}}}catch{return{status:503,body:{error:'Security check is temporarily unavailable.'}}}
 const d=parsed.data,id=randomUUID();
 const r=await q(`INSERT INTO softqira_enquiries.enquiries(id,request_id,payload_hash,name,business,email,phone,industry,service,features,other_features,budget,timeline,current_system,message,consent_at)
 VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,now()) ON CONFLICT(request_id) DO NOTHING RETURNING id`,[id,parsed.requestId,parsed.payloadHash,d.name,d.business,d.email,d.phone,d.industry,d.service,d.features,d.other_features,d.budget,d.timeline,d.current_system,d.message]);
 if(r.rowCount===1)return{status:201,body:{ok:true,reference:reference(r.rows[0].id)}};
 const prior=(await q('SELECT id,payload_hash FROM softqira_enquiries.enquiries WHERE request_id=$1',[parsed.requestId])).rows[0];
 if(!prior||prior.payload_hash!==parsed.payloadHash)return{status:409,body:{error:'This request ID was already used with different details. Please retry.'}};
 return{status:200,body:{ok:true,reference:reference(prior.id)}};
}
export async function listEnquiries(q,query={}){
 const limit=Number(query.limit??50),offset=Number(query.offset??0);
 if(!Number.isInteger(limit)||limit<1||limit>50||!Number.isInteger(offset)||offset<0||offset>100000)return{status:400,body:{error:'Invalid page.'}};
 const [page,total]=await Promise.all([q(`SELECT id,name,business,email,phone,industry,service,features,other_features,budget,timeline,current_system,message,status,created_at,updated_at FROM softqira_enquiries.enquiries ORDER BY created_at DESC,id DESC LIMIT $1 OFFSET $2`,[limit,offset]),q('SELECT count(*)::int AS total FROM softqira_enquiries.enquiries')]);
 const count=Number(total.rows[0]?.total||0);
 return{status:200,body:{enquiries:page.rows.map(x=>({...x,reference:reference(x.id)})),total:count,nextOffset:offset+page.rows.length<count&&page.rows.length>0?offset+page.rows.length:null}};
}
export async function setEnquiryStatus(q,id,b){
 if(!uuid.test(id||'')||!b||Object.keys(b).length!==1||!allowedStatus.has(b.status))return{status:400,body:{error:'Invalid enquiry status.'}};
 const r=await q('UPDATE softqira_enquiries.enquiries SET status=$1,updated_at=now() WHERE id=$2 RETURNING id,status',[b.status,id]);
 return r.rowCount===1?{status:200,body:{ok:true,status:r.rows[0].status}}:{status:404,body:{error:'Enquiry not found.'}};
}
