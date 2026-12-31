import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createAccountApi} from './session-api.mjs';
import {createSessionStore} from './session-store.mjs';
const HOST='https://accounts.softqira.com',LINKS='https://links.softqira.com',subject='00000000-0000-4000-8000-000000000001',sid='00000000-0000-4000-8000-000000000002',cookie='a'.repeat(64),profile={name:'Fixture',email:'fixture@example.invalid',username:'fixture',photo:null};
test('existing Links proof works and only exposes required profile fields',async()=>{
 let proof,revoked=false;const store={getCookie:async()=>revoked?null:{id:sid,subject},issueProof:async(s,a,h)=>{assert.equal(a,'links');proof=h;return true},getProof:async h=>!revoked&&h===proof?{id:sid,subject,audience:'links',profile}:null,revoke:async()=>{revoked=true}};
 const api=createAccountApi({store,verify:async()=>null,issuer:'issuer'}),req=(path,method,origin,token)=>new Request(HOST+path,{method,headers:{...(origin?{Origin:origin}:{}),Cookie:'__Host-sq-account='+cookie,...(token?{Authorization:'Bearer '+token}:{})}});
 const pre=await api(req('/api/session/proof','OPTIONS',LINKS));assert.equal(pre.status,204);assert.equal(pre.headers.get('access-control-allow-origin'),LINKS);
 const res=await api(req('/api/session/proof','POST',LINKS));assert.equal(res.status,200);const {token}=await res.json();assert.equal(createHash('sha256').update(token).digest('hex'),proof);
 const read=await api(req('/api/session/introspect','POST',null,token));assert.deepEqual(await read.json(),{active:true,issuer:'issuer',subject,audience:'links',sessionId:sid,profile});
 assert.equal((await api(req('/api/profile','GET',LINKS))).status,403);
 await api(req('/api/session/logout','POST',HOST));assert.equal((await api(req('/api/session/introspect','POST',null,token))).status,401)
});
test('Links store uses separate existing grant table and output is minimal',async()=>{const sql=[];const pool={async query(s,args){sql.push(s);if(s.includes('INSERT INTO softqira_sso.links_app_grants'))return {rowCount:1};if(s.includes('FROM softqira_sso.links_app_grants g'))return {rows:[{id:sid,subject}]};return {rows:[{...profile,linked:true,phone:'private',role:'admin'}]}}};const s=createSessionStore(pool,'issuer');assert.equal(await s.issueProof({id:sid,subject},'links','a'.repeat(64)),true);assert.deepEqual(await s.getProof('a'.repeat(64)),{id:sid,subject,audience:'links',profile});assert.ok(sql.every(s=>!s.includes('INSERT INTO softqira_sso.account_app_grants')));});
