import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs/promises';
import {authenticatedUser,profileFor,validateProfile,updateProfile,allowAuthRate,validateBrandPatch} from './platform-security.mjs';
test('auth only queries verified token hashes; central session requires live exact provider/browser binding and legacy admin prohibited',async()=>{
 const token='a'.repeat(64),expected={id:'synthetic',auth_kind:'central',role:'admin'};let n=0;
 assert.equal(await authenticatedUser(()=>assert.fail('must not query'),'bad'),null);
 assert.deepEqual(await authenticatedUser(async(sql,params)=>{n++;assert.match(sql,/a\."createdAt"=s\.auth_at/);assert.match(sql,/b\.revoked_at IS NULL/);assert.match(sql,/n\."emailVerified"=true/);assert.match(sql,/u\.role='user'/);assert.match(sql,/NOT EXISTS/);assert.equal(params[0].length,64);assert.notEqual(params[0],token);assert.equal(params[2],true);return{rows:[expected]}},token),expected);
 assert.equal(n,1);
 assert.equal(await authenticatedUser(async()=>({rows:[]}),token),null);
});
test('profile is scoped to verified local user and validates write fields',async()=>{
 const result=await profileFor(async(sql,args)=>{assert.match(sql,/WHERE u\.id=\$1 AND NOT u\.banned/);assert.match(sql,/l\.local_id=u\.id/);assert.deepEqual(args.slice(0,1),['own']);return {rows:[{name:'Test',photo:null}]};},'own');assert.equal(result.name,'Test');
 assert.deepEqual(validateProfile({name:'  Test ',photo:null}),{name:'Test',photo:null});
 for(const v of [{id:'other'}, {name:''}, {photo:'https://evil.example/avatar'}, {photo:'data:image/jpeg;base64,YQ=='}])assert.throws(()=>validateProfile(v));
 assert.equal(await updateProfile({connect:()=>assert.fail('legacy must not mutate')},{auth_kind:'legacy'},{name:'Test'}),null);
});
test('auth rates scoped by route/binding, do not share a single empty-email counter',async()=>{
 const calls=[];const query=async(sql,args)=>{if(args?.length)calls.push(args[0]);return{rows:[{hits:1}]}};
 assert.equal(await allowAuthRate(query,'/api/auth/softqira/start',{binding:'b'.repeat(64)}),true);
 assert.equal(await allowAuthRate(query,'/api/auth/softqira/finish',{binding:'b'.repeat(64)}),true);
 assert.ok(calls.some(k=>k.startsWith('auth:start:binding:')));assert.ok(calls.includes('auth:start:route'));assert.ok(calls.includes('auth:finish:route'));assert.ok(!calls.includes('auth:global'));
});
test('branding patch keeps unrelated logo/favicon fields and rejects unsafe input',()=>{
 assert.deepEqual(validateBrandPatch({name:'Softqira',logoWidth:'120'},x=>x),{name:'Softqira',logoWidth:120});
 assert.deepEqual(validateBrandPatch({favicon:null},x=>x),{favicon:null});
 for(const unsafe of [{favicon:'https://evil.example/favicon.png'},{faviconSize:17},{logoWidth:201},{accent:'red'},{token:'private'}])assert.throws(()=>validateBrandPatch(unsafe,x=>x));
});
test('server protects profile/session and merges branding fields atomically',async()=>{
 const s=await fs.readFile('server.mjs','utf8');assert.match(s,/app\.get\('\/api\/profile',requireUser/);assert.match(s,/app\.patch\('\/api\/profile',requireUser/);assert.match(s,/data=sq_cms\.data\|\|excluded\.data/);assert.match(s,/app\.post\('\/api\/auth\/login',centralOnly,rate/);assert.match(s,/activeHashes>=2/);
});
