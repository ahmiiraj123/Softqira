import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import worker,{validate,handleOK,safeUrl,profileHTML} from './worker.mjs';
import {icons} from './icons.mjs';
const base='https://links.softqira.com',owner='00000000-0000-4000-8000-000000000001',other='00000000-0000-4000-8000-000000000002',grant='a'.repeat(64),grant2='b'.repeat(64);
const db=new DatabaseSync(':memory:');db.exec(readFileSync(new URL('./schema.sql',import.meta.url),'utf8'));db.exec(readFileSync(new URL('./community-schema.sql',import.meta.url),'utf8'));
function prep(sql){return {bind(...args){return{first:async()=>db.prepare(sql).get(...args)||null,all:async()=>({results:db.prepare(sql).all(...args)}),run:async()=>db.prepare(sql).run(...args)}}}}
const env={DB:{prepare:prep,batch:async(q)=>{db.exec('BEGIN');try{for(const p of q)await p.run();db.exec('COMMIT')}catch(e){db.exec('ROLLBACK');throw e}}}};
let canonicalName='Test <script>';globalThis.fetch=async(url,options)=>{if(url.includes('linksprofile.compute')){assert.equal(options.method,'PATCH');assert.equal(options.headers.Origin,base);const patch=JSON.parse(options.body);canonicalName=patch.name;return Response.json({profile:{name:canonicalName,username:'test-creator',email:'private@example.invalid',photo:null}})}return url.includes('project-access')?Response.json({locked:false}):Response.json({active:true,issuer:'https://ep-spring-star-bhp21vck.neonauth.c-10.eu-central-1.aws.neon.tech/neondb/auth',audience:'links',subject:options.headers.Authorization.endsWith(grant2)?other:owner,profile:{name:canonicalName,username:options.headers.Authorization.endsWith(grant2)?'second-test':'test-creator',email:'private@example.invalid',photo:null}})};
const request=(path,body,token=grant)=>worker.fetch(new Request(base+path,{method:body?'POST':'GET',headers:{authorization:'Bearer '+token,'content-type':'application/json',origin:base},...(body?{body:JSON.stringify(body)}:{})}),env);
const profile={expectedAccountId:owner,bio:'First',theme:1,radius:18,opacity:55,links:[{id:'00000000-0000-4000-8000-000000000003',title:'Message me',url:'https://wa.me/447123456789',icon:'whatsapp',active:true,type:'whatsapp'}]};
assert.ok(Object.keys(icons).length>200);assert.ok(validate({...profile,handle:'test-creator',name:'Test'}));assert.equal(safeUrl('javascript:alert(1)'),null);assert.equal(handleOK('admin'),false);
assert.equal((await request('/api/draft',profile)).status,200);assert.equal((await request('/test-creator')).status,404,'draft private');
let d=await (await request('/api/profile')).json();assert.equal(d.draft.links[0].icon,'whatsapp');assert.equal(d.profile,null);assert.equal((await (await request('/api/profile',undefined,grant2)).json()).draft,null);
assert.equal((await request('/api/publish',profile)).status,200);let pub=await (await request('/test-creator')).text();assert.match(pub,/Message me/);assert.doesNotMatch(pub,/private@example.invalid/);assert.match(pub,/Test &lt;script&gt;/);
const changed={...profile,bio:'Second',links:[{...profile.links[0],title:'Updated WhatsApp'}]};
assert.equal((await request('/api/draft',changed)).status,200);assert.doesNotMatch(await (await request('/test-creator')).text(),/Updated WhatsApp/);assert.equal((await request('/api/publish',changed)).status,200);assert.match(await (await request('/test-creator')).text(),/Updated WhatsApp/);assert.equal((await request('/go/test-creator/'+profile.links[0].id)).headers.get('location'),profile.links[0].url);
assert.equal((await request('/api/publish',{...profile,expectedAccountId:other})).status,409);
assert.equal((await request('/api/account-profile',{expectedAccountId:other,name:'Wrong'})).status,409);
assert.equal((await request('/api/account-profile',{expectedAccountId:owner,name:'Canonical Profile'})).status,200);
assert.equal((await request('/api/profile/sync',{expectedAccountId:owner})).status,200);
const synced=await (await request('/test-creator')).text();assert.match(synced,/Canonical Profile/);assert.match(synced,/Updated WhatsApp/);
assert.equal((await request('/api/publish',{...changed,displayName:'Duplicate override',expectedAccountId:owner})).status,200);
assert.doesNotMatch(await (await request('/test-creator')).text(),/Duplicate override/);

for(const name of ['links','appearance','analytics','settings']){let res=await request('/dashboard/'+name);assert.equal(res.status,200);assert.equal(res.headers.get('x-robots-tag'),'noindex,nofollow');assert.match(await res.text(),new RegExp('data-section="'+name+'"'))}
const returnLink={...changed,links:[{...profile.links[0],url:'https://www.softqira.com/apps?x=1',type:'url'}]};
assert.equal((await request('/api/publish',returnLink)).status,200);
const loc=new URL((await request('/go/test-creator/'+profile.links[0].id)).headers.get('location'));
assert.equal(loc.searchParams.get('sq_from'),'links');assert.equal(loc.searchParams.get('sq_path'),'/test-creator');assert.equal(loc.searchParams.get('x'),'1');
const settingsHTML=await (await request('/dashboard/settings')).text();
assert.match(settingsHTML,/sq_from=links&amp;sq_path=%2Fdashboard%2Fsettings/);
assert.equal((await request('/api/unpublish',{expectedAccountId:owner})).status,200);assert.equal((await request('/test-creator')).status,404);
console.log('PASS: 221 icons, private autosave/reload, separate publication, update/redirect, tenant isolation, no email exposure, dashboard routes, unpublish.');
