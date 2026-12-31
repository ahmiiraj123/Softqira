import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createLinksProfileApi,createLinksProfileStore} from './profile.mjs';
const TOKEN='a'.repeat(64),HASH=createHash('sha256').update(TOKEN).digest('hex');
const ORIGIN='https://links.softqira.com',URL='https://example.net/api/links-profile';
const person={name:'QA Person',email:'qa@example.invalid',username:'qa',photo:null,linked:true,role:'admin',history:['private'],phone:'private'};
const request=(method='GET',data,origin=ORIGIN,token=TOKEN)=>new Request(URL,{method,headers:{...(origin?{Origin:origin}:{}),...(token?{Authorization:'Bearer '+token}:{}),...(data!==undefined?{'Content-Type':'application/json'}:{})},...(data!==undefined?{body:JSON.stringify(data)}:{})});
test('Exact Links origin CORS and bearer only, no cookie/other app/absent origin',async()=>{
 let calls=0;const app=createLinksProfileApi({store:{get:async h=>{calls++;assert.equal(h,HASH);return person}}});
 for(const origin of [null,'https://www.softqira.com','https://links.softqira.com.evil.example','null']){
  const r=await app(request('GET',undefined,origin));assert.equal(r.status,403);assert.equal(r.headers.get('access-control-allow-origin'),null);
 }
 const p=await app(new Request(URL,{method:'OPTIONS',headers:{Origin:ORIGIN,'Access-Control-Request-Method':'PATCH','Access-Control-Request-Headers':'authorization, content-type'}}));assert.equal(p.status,204);assert.equal(p.headers.get('access-control-allow-origin'),ORIGIN);
 const bad=await app(new Request(URL,{method:'OPTIONS',headers:{Origin:ORIGIN,'Access-Control-Request-Method':'PUT'}}));assert.equal(bad.status,403);
 assert.equal((await app(request('GET',undefined,ORIGIN,null))).status,401);assert.equal(calls,0);
 const good=await app(request());assert.equal(good.status,200);assert.deepEqual(await good.json(),{profile:{name:'QA Person',email:'qa@example.invalid',username:'qa',photo:null,linked:true}});
 assert.equal(good.headers.get('cache-control'),'no-store');
});
test('PATCH accepts only own name and valid JPEG/null, denies injected subject/username/email/role',async()=>{
 let count=0;const app=createLinksProfileApi({store:{patch:async(h,p)=>{assert.equal(h,HASH);count++;return {status:'ok',profile:{...person,...p}}}}});
 for(const p of [{subject:'victim',name:'bad'},{userId:'other'},{email:'no@example.com'},{username:'new'},{role:'admin'},{name:''},{name:'\u0000bad'},{photo:'https://evil.example/'},{photo:'data:image/jpeg;base64,YWJj'}]){
  assert.equal((await app(request('PATCH',p))).status,400,p);
 }
 assert.equal(count,0);
 const success=await app(request('PATCH',{name:'  QA revised  ',photo:null}));assert.equal(success.status,200);assert.equal((await success.json()).profile.name,'QA revised');assert.equal(count,1);
 const jpeg='data:image/jpeg;base64,'+Buffer.from([255,216,255,224,1,2,255,217]).toString('base64');
 assert.equal((await app(request('PATCH',{photo:jpeg}))).status,200);assert.equal(count,2);
});
test('Revoked/other audience and unlinked central accounts cannot mutate',async()=>{
 const bad=createLinksProfileApi({store:{get:async()=>null,patch:async()=>({status:'unauthorized'})}});
 assert.equal((await bad(request())).status,401);assert.equal((await bad(request('PATCH',{name:'new'}))).status,401);
 const unlinked=createLinksProfileApi({store:{patch:async()=>({status:'unlinked'})}});
 assert.equal((await unlinked(request('PATCH',{name:'new'}))).status,409);
});
test('Database writes lock only the active Links proof and its verified linked local owner',async()=>{
 const calls=[],subject='11111111-1111-1111-1111-111111111111',local='22222222-2222-2222-2222-222222222222';
 const query=async(sql,args)=>{calls.push([sql,args]);if(sql.includes('SELECT b.subject'))return {rows:[{subject}]};if(sql.includes('SELECT u.id'))return {rows:[{id:local}]};if(sql.includes('SELECT COALESCE'))return {rows:[{...person,name:'Updated'}]};return {rows:[]}};
 const store=createLinksProfileStore({connect:async()=>({query,release(){}})});
 const changed=await store.patch(HASH,{name:'Updated',photo:null});assert.equal(changed.status,'ok');
 const proofQuery=calls.find(([s])=>s.includes('SELECT b.subject'));assert.match(proofQuery[0],/links_app_grants/);assert.doesNotMatch(proofQuery[0],/account_app_grants/);assert.match(proofQuery[0],/expires_at>now\(\).*revoked_at IS NULL/s);assert.match(proofQuery[0],/emailVerified.*banned/s);assert.equal(proofQuery[1][0],HASH);
 const linkQuery=calls.find(([s])=>s.includes('SELECT u.id'));assert.match(linkQuery[0],/l.issuer=\$1 AND l.subject=\$2::text/);assert.equal(linkQuery[1][1],subject);
 const writes=calls.filter(([s])=>s.startsWith('UPDATE'));assert.equal(writes.length,3);for(const [,args] of writes)assert.equal(args[1],local);
 assert.equal(calls.at(-1)[0],'COMMIT');
});
test('Missing/expired proof causes rollback before canonical identity lookup or writes',async()=>{
 const calls=[];const store=createLinksProfileStore({connect:async()=>({query:async(sql)=>{calls.push(sql);return {rows:[]}},release(){}})});
 assert.equal((await store.patch(HASH,{name:'Denied'})).status,'unauthorized');assert.equal(calls.length,3);assert.equal(calls.at(-1),'ROLLBACK');assert.ok(!calls.some(x=>x.startsWith('UPDATE')));
});
test('Unlinked/banned legacy owner cannot be mutated, even with valid provider grant',async()=>{
 const calls=[];const store=createLinksProfileStore({connect:async()=>({query:async(sql)=>{calls.push(sql);return {rows:sql.includes('SELECT b.subject')?[{subject:'qa'}]:[]}},release(){}})});
 assert.equal((await store.patch(HASH,{name:'Denied'})).status,'unlinked');assert.equal(calls.at(-1),'ROLLBACK');assert.ok(!calls.some(x=>x.startsWith('UPDATE')));
});
