import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs/promises';
import {parseEnquiry,enquiryChallenge,verifyEnquiryChallenge,submitEnquiry,listEnquiries,setEnquiryStatus} from './platform-enquiries.mjs';
import {publicAnalyticsConfig,analyticsRange,operationalAnalytics,webAnalytics} from './platform-analytics.mjs';
import app from './server.mjs';
const env={SQ_ENQUIRY_TURNSTILE_REQUIRED:'true',SQ_ENQUIRY_TURNSTILE_SITEKEY:'synthetic-site-key',SQ_ENQUIRY_TURNSTILE_SECRET:'synthetic-secret-key'};
const origin='https://www.softqira.com',requestId='8cfc0c70-44ec-49ba-9dca-a1faea8d9ac8';
const input={requestId,name:'Synthetic',business:'Example',email:'fictional@example.invalid',phone:'',industry:'Utilities',service:'Web app',features:['One'],otherFeatures:'',budget:'',timeline:'',currentSystem:'',message:'Synthetic enquiry.',website:'',consent:true,turnstileToken:'test-proof'};
const turnstile=async(url,opts)=>{assert.equal(url,'https://challenges.cloudflare.com/turnstile/v0/siteverify');assert.equal(opts.body.get('response'),'test-proof');assert.equal(opts.body.get('secret'),env.SQ_ENQUIRY_TURNSTILE_SECRET);assert.equal(opts.body.has('remoteip'),false);assert.equal(opts.body.has('message'),false);return{ok:true,json:async()=>({success:true,hostname:'www.softqira.com',action:'enquiry'})}};
test('Turnstile enforces exact host/action, rejects unconfigured or missing proof without sending form data',async()=>{
 assert.deepEqual(enquiryChallenge(env),{required:true,siteKey:'synthetic-site-key'});assert.equal(enquiryChallenge({}),null);
 assert.equal(await verifyEnquiryChallenge('test-proof',origin,env,turnstile),true);
 for(const wrong of [{success:true,hostname:'evil.example',action:'enquiry'},{success:true,hostname:'www.softqira.com',action:'login'},{success:false}])assert.equal(await verifyEnquiryChallenge('test-proof',origin,env,async()=>({ok:true,json:async()=>wrong})),false);
 assert.equal(await verifyEnquiryChallenge(null,origin,env,()=>assert.fail()),false);
 assert.equal(await verifyEnquiryChallenge('test-proof','https://evil.example',env,()=>assert.fail()),false);
});
test('enquiry input is bounded and idempotent, duplicate changed payload conflicts, no fake production submission',async()=>{
 let stored=null;const q=async(sql,args)=>{if(sql.startsWith('INSERT INTO sq_rate'))return{rows:[{hits:1}]};if(sql.startsWith('DELETE FROM sq_rate'))return{rows:[]};
 if(sql.includes('INSERT INTO softqira_enquiries.enquiries')){if(stored)return{rowCount:0,rows:[]};stored={id:args[0],payload_hash:args[2]};return{rowCount:1,rows:[{id:stored.id}]}};
 if(sql.startsWith('SELECT id,payload_hash'))return{rows:[stored]};throw Error('Unexpected query')};
 const a=await submitEnquiry(q,input,origin,env,turnstile);assert.equal(a.status,201);
 const b=await submitEnquiry(q,input,origin,env,turnstile);assert.equal(b.status,200);assert.equal(a.body.reference,b.body.reference);
 assert.equal((await submitEnquiry(q,{...input,message:'Changed'},origin,env,turnstile)).status,409);
 assert.equal((await submitEnquiry(q,{...input,turnstileToken:null},origin,env,turnstile)).status,400);
 for(const wrong of [{...input,website:'bot'},{...input,consent:false},{...input,name:'x'.repeat(101)},{...input,features:Array(11).fill('x')}])assert.throws(()=>parseEnquiry(wrong));
});
test('private inbox paginates safely and updates explicit allowed status only',async()=>{
 const q=async(sql,args)=>sql.includes('COUNT')||sql.includes('count(')?{rows:[{total:2}]}:{rows:[{id:requestId}],rowCount:1};
 assert.equal((await listEnquiries(q,{limit:1,offset:0})).body.nextOffset,1);
 assert.equal((await listEnquiries(()=>assert.fail(),{limit:1000})).status,400);
 assert.equal((await setEnquiryStatus(()=>assert.fail(),requestId,{status:'unknown'})).status,400);
 assert.equal((await setEnquiryStatus(q,requestId,{status:'resolved'})).status,200);
});
test('admin/private routes reject signed-out and forged malformed bearer before DB access',async()=>{
 for(const path of ['/api/admin','/api/admin/enquiries','/api/admin/analytics/7','/api/profile','/api/me']){
  const r=await app.fetch(new Request('https://example.invalid'+path,{headers:{Authorization:'Bearer forged'}}));assert.equal(r.status,401,path);
 }
 const r=await app.fetch(new Request('https://example.invalid/api/admin/enquiries/'+requestId,{method:'PATCH',headers:{'content-type':'application/json'},body:JSON.stringify({status:'resolved'})}));assert.equal(r.status,401);
});
const analyticsEnv={SQ_WEB_ANALYTICS_ENABLED:'true',CF_ANALYTICS_ACCOUNT_ID:'a'.repeat(32),CF_ANALYTICS_SITE_TAG:'b'.repeat(32),CF_ANALYTICS_PUBLIC_TOKEN:'c'.repeat(32),CF_ANALYTICS_READ_TOKEN:'test-private-read-token'};
test('analytics config supplies only public token, privacy signals disable collection, dates and provider output bounded',async()=>{
 assert.deepEqual(publicAnalyticsConfig(analyticsEnv),{enabled:true,token:'c'.repeat(32)});
 assert.deepEqual(publicAnalyticsConfig(analyticsEnv,{gpc:true}),{enabled:false});
 assert.equal(analyticsRange('365'),null);
 const range=analyticsRange('7',new Date('2026-12-29T01:00:00Z'));assert.equal(range.from,'2026-12-23T00:00:00.000Z');
 const unavailable=await webAnalytics(range,analyticsEnv,async()=>({ok:false}));assert.deepEqual(unavailable,{status:'unavailable'});
 const result=await webAnalytics(range,analyticsEnv,async(url,options)=>{assert.equal(url,'https://api.cloudflare.com/client/v4/graphql');assert.equal(options.headers.Authorization,'Bearer '+analyticsEnv.CF_ANALYTICS_READ_TOKEN);const s=JSON.parse(options.body).query;assert.match(s,/requestHost:"www.softqira.com"/);assert.doesNotMatch(s,/refererPath|private-read-token/);return {ok:true,json:async()=>({data:{viewer:{accounts:[s.includes('totals:')?{totals:[{count:5,sum:{visits:3}}],daily:[],pages:[{count:3,dimensions:{requestPath:'/apps'}},{count:8,dimensions:{requestPath:'/private'}}],referrers:[{count:1,dimensions:{refererHost:'10.0.0.1'}}]}:{perf:[{quantiles:{pageLoadTimeP50:100}}],vitals:[]}]}}})}});
 assert.equal(result.status,'ready');assert.equal(result.pageviews,5);assert.deepEqual(result.dimensions.pages,[{label:'/apps',count:3}]);assert.deepEqual(result.dimensions.referrers,[]);assert.equal(result.performance.pageLoadP50Ms,100);assert.ok(!JSON.stringify(result).includes(analyticsEnv.CF_ANALYTICS_READ_TOKEN));
});
test('operational report contains aggregate counts only',async()=>{
 const q=async(sql)=>{assert.doesNotMatch(sql,/SELECT .*email|SELECT .*phone/i);return sql.includes('WITH days')?{rows:[{date:'2026-12-29',registrations:1,enquiries:2,toolSaves:3}]}:{rows:[{label:'new',count:2}]}};
 const o=await operationalAnalytics(q,analyticsRange(7,new Date('2026-12-29T01:00:00Z')));assert.equal(o.enquiries,2);assert.equal(o.registrations,1);assert.equal(o.toolSaves,3);
});
