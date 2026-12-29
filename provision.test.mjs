import test from 'node:test';
import assert from 'node:assert/strict';
import {appSlug,toolRoute,provision} from './provision.mjs';
test('valid unique slug and reserved or unsafe names denied',()=>{
 assert.equal(appSlug('QR-Booking'),'qr-booking');
 for(const x of ['admin','www','tools','mail','accounts','api','kamyti','..','a.b','https://x','-a','a-','a'.repeat(64)])assert.throws(()=>appSlug(x));
});
test('clean public tool paths only',()=>{
 assert.equal(toolRoute('tools/qr-generator.html'),'/qr-generator');
 assert.equal(toolRoute('tools/qr-generator/index.html'),'/qr-generator');
 assert.equal(toolRoute('reel/index.html'),'/reel/');assert.equal(toolRoute('tools/reel/index.html'),'/reel/');
 for(const p of ['https://evil.example/','tools/../admin.html','tools/admin.html','tools/server/private.html','tools/readme.md'])assert.throws(()=>toolRoute(p));
});
function provider({status='active',existing=[],domain,project={name:'sample-app',subdomain:'sample-app.pages.dev',source:{config:{owner:'ahmiiraj123'}},latest_deployment:{latest_stage:{status:'success'}}}}={}){
 const calls=[];let records=existing.slice(),current=domain;
 return {calls,api:async(method,path,body)=>{
  calls.push([method,path,body]);
  if(path==='/zones/zone')return {name:'softqira.com',status};
  if(path==='/accounts/account/pages/projects/sample-app')return project;
  if(path.startsWith('/zones/zone/dns_records?'))return records;
  if(path.endsWith('/domains')){if(method==='GET')return current?[current]:[];current={name:body.name,status:'pending'};return current}
  if(path==='/zones/zone/dns_records'&&method==='POST'){records.push(body);return body}
  throw Error('unexpected endpoint');
 }};
}
const cfg={account:'account',zone:'zone',owner:'ahmiiraj123'};
test('existing conflicting DNS record stops before writes',async()=>{
 const p=provider({existing:[{name:'launch.softqira.com',type:'A',content:'192.0.2.1'}]});
 await assert.rejects(provision(cfg,{slug:'launch',project:'sample-app'},p.api),/conflict/i);
 assert.equal(p.calls.filter(x=>x[0]==='POST').length,0);
});
test('pending zone stops before any mutation',async()=>{
 const p=provider({status:'pending'});
 await assert.rejects(provision(cfg,{slug:'launch',project:'sample-app'},p.api),/active/i);
 assert.equal(p.calls.filter(x=>x[0]==='POST').length,0);
});
test('untrusted hosting project stopped before writes',async()=>{
 const p=provider({project:{name:'sample-app',subdomain:'attacker.example',source:{config:{owner:'other'}},latest_deployment:{latest_stage:{status:'success'}}}});
 await assert.rejects(provision(cfg,{slug:'launch',project:'sample-app'},p.api),/approved/i);
 assert.equal(p.calls.filter(x=>x[0]==='POST').length,0);
});
test('valid app adds custom domain plus DNS but remains pending until TLS',async()=>{
 const p=provider();const r=await provision(cfg,{slug:'launch',project:'sample-app'},p.api);
 assert.equal(r.status,'pending');assert.equal(r.domain,'launch.softqira.com');
 assert.equal(p.calls.filter(x=>x[0]==='POST').length,2);
});
test('active matching records are idempotent and ready',async()=>{
 const p=provider({domain:{name:'launch.softqira.com',status:'active',verification_data:{status:'active'},validation_data:{status:'active'}},existing:[{name:'launch.softqira.com',type:'CNAME',content:'sample-app.pages.dev',proxied:false}]});
 const r=await provision(cfg,{slug:'launch',project:'sample-app'},p.api);
 assert.equal(r.status,'active');assert.equal(p.calls.filter(x=>x[0]==='POST').length,0);
});
test('skipped unrelated push must not mask the successful deployed site',async()=>{const p=provider({project:{name:'sample-app',subdomain:'sample-app.pages.dev',source:{config:{owner:'ahmiiraj123'}},latest_deployment:{is_skipped:true,latest_stage:{status:'idle'}},canonical_deployment:{latest_stage:{status:'success'}}},domain:{name:'launch.softqira.com',status:'active',verification_data:{status:'active'},validation_data:{status:'active'}},existing:[{name:'launch.softqira.com',type:'CNAME',content:'sample-app.pages.dev',proxied:false}]});assert.equal((await provision(cfg,{slug:'launch',project:'sample-app'},p.api)).status,'active');assert.equal(p.calls.filter(x=>x[0]==='POST').length,0)});
