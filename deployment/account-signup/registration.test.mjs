import test from 'node:test';
import assert from 'node:assert/strict';
import {createRegistration,username,email,phone} from './registration.mjs';
let records=new Map(),calls=[],verified=false,completed=false,challenge='00000000-0000-4000-8000-000000000003',subject='00000000-0000-4000-8000-000000000001',sid='00000000-0000-4000-8000-000000000002',local='00000000-0000-4000-8000-000000000004';
const result=(rows=[],rowCount=rows.length)=>({rows,rowCount});
const query=async(s,a=[])=>{
 if(s.includes('COUNT(*) FILTER'))return result([{ips:'0',emails:'0'}]);
 if(s.includes('INSERT INTO softqira_sso.signup_phone_challenges')){records.set(a[0],{email:a[1],username:a[2],phone:a[3]});return result([],1)}
 if(s.includes('SET gateway_challenge')){records.get(a[1]).gateway_challenge=a[0];return result([],1)}
 if(s.includes('SET attempts=attempts+1')){const r=records.get(a[0]);return r?.gateway_challenge&&!verified?result([r]):result()}
 if(s.includes('SET phone_verified_at')){verified=true;return result([],1)}
 if(s.includes('FROM neon_auth."session"'))return result([{id:subject,email:'test@example.invalid',name:'Test User'}]);
 if(s.includes('SELECT email,username,phone FROM'))return !completed&&records.has(a[0])?result([records.get(a[0])]):result();
 if(s.includes('INSERT INTO sq_users'))return result([{id:local}]);
 if(s.includes('INSERT INTO softqira_sso.profiles')){assert.equal(a[1],'test-user');assert.equal(a[4],'+447123456789');assert.match(s,/true,false/);calls.push('profile');return result([],1)}
 if(s.includes('SET consumed_at')){completed=true;return result([],1)}
 return result();
};
const db={query,connect:async()=>({query,release(){}})};
const handler=createRegistration({db,gatewayKey:'test-only',verifyJWT:async token=>{if(token!=='fixture')throw Error('invalid');return {sub:subject}},fetcher:async(url,{body})=>{calls.push(url);const b=JSON.parse(body);if(url.endsWith('/send'))return Response.json({ok:true,challengeId:challenge,expiresIn:300});if(b.otp==='123456')return Response.json({ok:true,verified:true});return Response.json({ok:false},{status:400})}});
const request=(path,body,{origin='https://signup.softqira.com',token='fixture'}={})=>handler(new Request('https://signup.softqira.com'+path,{method:'POST',headers:{Origin:origin,'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify(body)}));
test('input limits',()=>{assert.equal(username('Admin'),null);assert.equal(username('Aa_b'),'aa_b');assert.equal(phone('07123 123456'),null);assert.equal(phone('+44 7123456789'),'+447123456789');assert.equal(email('BAD'),null)});
test('email-only signup saves pending phone without sending OTP',async()=>{
 const b={email:'test@example.invalid',username:'test-user',phone:'+447123456789'};
 assert.equal((await request('/api/start',b,{origin:'https://evil.invalid'})).status,403);
 let s=await request('/api/start',b);assert.equal(s.status,200);let d=await s.json(),t=d.token;assert.match(t,/^[a-f0-9]{64}$/);assert.equal(d.phoneVerification,'pending');assert.deepEqual(calls,[]);
 assert.equal((await request('/api/verify',{token:t,otp:'123456'})).status,410);
 assert.equal((await request('/api/complete',{token:t,sessionId:sid},{token:'forged'})).status,401);
 assert.equal((await request('/api/complete',{token:t,sessionId:sid})).status,200);assert.deepEqual(calls,['profile']);
 assert.equal((await request('/api/complete',{token:t,sessionId:sid})).status,403);
});
test('registration can be mounted on exact central Accounts origin without weakening the origin check',async()=>{const handler=createRegistration({db:{query(){throw Error('invalid input must not use database')}},verifyJWT:async()=>null,allowedOrigin:'https://accounts.softqira.com'});const req=origin=>new Request('https://accounts.softqira.com/api/start',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:'{}'});assert.equal((await handler(req('https://accounts.softqira.com'))).status,400);assert.equal((await handler(req('https://signup.softqira.com'))).status,403);assert.equal((await handler(req('https://evil.invalid'))).status,403)});
