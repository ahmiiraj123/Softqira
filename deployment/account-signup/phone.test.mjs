import test from 'node:test';import assert from 'node:assert/strict';import {createPhoneApi} from './phone.mjs';
let verified=false,record=null,claimed=false,calls=[],me={id:'00000000-0000-4000-8000-000000000001',phone:'+447123456789'};
const challenge='00000000-0000-4000-8000-000000000003',sid='00000000-0000-4000-8000-000000000002',sub='00000000-0000-4000-8000-000000000004';
const res=(rows=[],rowCount=rows.length)=>({rows,rowCount});
const query=async(s,a=[])=>{
 if(s.includes('SELECT u.id,p.phone'))return res([{...me,verified}]);
 if(s.includes('count(*) AS all_requests'))return res([{all_requests:'0',account_requests:'0',phone_requests:'0'}]);
 if(s.includes('INSERT INTO softqira_sso.profile_phone_challenges')){record={hash:a[0],user:a[1],phone:a[2]};return res([],1)}
 if(s.includes('SET gateway_challenge')){record.challenge=a[0];return res([],1)}
 if(s.includes('SET attempts=attempts+1'))return record?.hash===a[0]&&record.user===a[1]&&!claimed?res([{gateway_challenge:record.challenge}]):res();
 if(s.includes('SET source_phone_verified=true')){assert.equal(a[0],me.id);assert.equal(a[1],me.phone);verified=true;return res([{user_id:me.id}],1)}
 if(s.includes('SET consumed_at')){claimed=true;return res([],1)}
 return res();
};
const handler=createPhoneApi({db:{query,connect:async()=>({query,release(){}})},gatewayKey:'fixture',verifyJWT:async t=>{if(t!=='fixture')throw Error('invalid');return {sub}},fetcher:async(url,{body})=>{calls.push(url);const x=JSON.parse(body);assert.equal(x.phone,me.phone);if(url.endsWith('/send'))return Response.json({ok:true,challengeId:challenge});if(x.otp==='123456')return Response.json({ok:true,verified:true});return Response.json({ok:false},{status:400})}});
const request=(path,b={},token='fixture',origin='https://signup.softqira.com')=>handler(new Request('https://signup.softqira.com/api/phone/'+path,{method:'POST',headers:{Origin:origin,Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({sessionId:sid,...b})}));
test('pending reminder, consent-only OTP, authenticated exact stored number and verified state',async()=>{let st=await (await request('status')).json();assert.equal(st.verified,false);assert.equal(st.canVerify,true);assert.equal((await request('send',{consent:false})).status,400);assert.equal((await request('send',{consent:true},'forged')).status,401);assert.equal((await request('send',{consent:true},'fixture','https://evil.invalid')).status,403);assert.deepEqual(calls,[]);const started=await request('send',{consent:true,phone:'+15550000000'});assert.equal(started.status,200);const {token}=await started.json();assert.equal((await request('verify',{token,otp:'000000'})).status,400);assert.equal(verified,false);const ok=await request('verify',{token,otp:'123456'});assert.equal(ok.status,200);assert.equal((await ok.json()).verified,true);assert.equal((await (await request('status')).json()).verified,true);const before=calls.length;assert.equal((await (await request('send',{consent:true})).json()).alreadyVerified,true);assert.equal(calls.length,before)});

test('only the fixed verification routes exist; ordinary WhatsApp messages and unrelated OTP routes are denied',async()=>{
 const n=calls.length;
 for(const state of [false,true]){
  verified=state;
  for(const path of ['messages','send-otp','notifications','login-otp','status/extra']){
   const response=await request(path,{consent:true,phone:me.phone,text:'test only'});
   assert.equal(response.status,404,`${path} must not report success for verified=${state}`);
  }
 }
 assert.equal(calls.length,n,'no outbound gateway calls are made');
});
