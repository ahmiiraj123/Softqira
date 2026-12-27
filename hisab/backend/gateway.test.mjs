import test from 'node:test';
import assert from 'node:assert/strict';
import {createWhatsApp,encryptKey,decryptKey,phoneNumber} from './gateway.mjs';
const key='sq_app_'+'x'.repeat(43),device='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',other='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
process.env.HISAB_GATEWAY_ENCRYPTION_KEY='11'.repeat(32);
let setting,profile,requests,limits,remoteStatus,invalid;
const db={async query(q,p=[]){
 if(q.includes('SELECT encrypted_key'))return {rows:setting?[setting]:[]};
 if(q.includes('INSERT INTO hisab.gateway_settings')){setting={encrypted_key:p[0],device_id:p[1],enabled:p[2]};return {rows:[],rowCount:1}}
 if(q.includes('UPDATE hisab.gateway_settings SET enabled=false')){setting.enabled=false;return {rows:[],rowCount:1}}
 if(q.includes('SELECT phone FROM hisab.whatsapp_profiles'))return {rows:profile?[profile]:[]};
 if(q.includes('SELECT identity FROM hisab.whatsapp_profiles'))return {rows:[]};
 if(q.includes('INSERT INTO hisab.whatsapp_profiles')){profile={pending_phone:p[1],challenge_id:p[2]};return {rows:[],rowCount:1}}
 if(q.includes('SELECT pending_phone,challenge_id'))return {rows:profile?[profile]:[]};
 if(q.includes('UPDATE hisab.whatsapp_profiles SET phone=pending_phone')){profile={phone:profile.pending_phone};return {rowCount:1,rows:[]}}
 throw new Error('Unexpected test query: '+q);
}};
const service=createWhatsApp(db,async (...args)=>limits.push(args));
function reset(){setting=null;profile=null;requests=[];limits=[];remoteStatus='connected';invalid=false}
globalThis.fetch=async(url,opts)=>{
 const path=new URL(url).pathname.replace('/api/customer-v1','');
 requests.push({path,body:opts.body?JSON.parse(opts.body):null});
 const response=(data,status=200)=>new Response(JSON.stringify(data),{status});
 assert.equal(opts.headers['x-api-key'],key);
 if(invalid)return response({ok:false},401);
 if(path==='/app')return response({ok:true,app:{deviceId:device,deviceStatus:remoteStatus}});
 if(path==='/devices')return response({ok:true,devices:[{id:device,label:'Private device',status:remoteStatus},{id:other,label:'Unassigned',status:'connected'}]});
 if(path==='/messages')return response({ok:true,status:'submitted',messageId:other},201);
 if(path==='/otp/send')return response({ok:true,status:'submitted',challengeId:other},201);
 if(path==='/otp/verify')return response({ok:true,verified:true});
 throw new Error(path);
};
test('accepts only app keys and encrypts at rest',()=>{assert.throws(()=>encryptKey('sq_send_'+'x'.repeat(43)),/application API key/);const c=encryptKey(key);assert.ok(!c.includes(key));assert.equal(decryptKey(c),key)});
test('checks app permission and returns only assigned device',async()=>{reset();const r=await service.adminDevices(key);assert.deepEqual(r.devices,[{id:device,label:'Private device',status:'connected'}]);assert.deepEqual(requests.map(x=>x.path),['/app','/devices']);await assert.rejects(service.adminDevices('sq_send_'+'x'.repeat(43)),/application API key/);invalid=true;await assert.rejects(service.adminDevices(key),/invalid or revoked/)});
test('rejects another device and rejects enabling offline; allows pausing',async()=>{reset();await assert.rejects(service.save('admin',{key,deviceId:other,enabled:true}),/not assigned/);remoteStatus='disconnected';await assert.rejects(service.save('admin',{key,deviceId:device,enabled:true}),/before enabling/);assert.equal(setting,null);await service.save('admin',{key,deviceId:device,enabled:false});assert.equal(setting.enabled,false);remoteStatus='connected';await service.save('admin',{deviceId:device,enabled:true});assert.ok(setting.enabled);assert.equal(decryptKey(setting.encrypted_key),key);remoteStatus='disconnected';await service.save('admin',{deviceId:device,enabled:false});assert.equal(setting.enabled,false)});
test('OTP consent and verification, test only to own verified phone',async()=>{reset();await service.save('admin',{key,deviceId:device,enabled:true});await assert.rejects(service.test('admin',{consent:true}),/Verify your own/);await assert.rejects(service.request('admin',{phone:'+447700900123',consent:false}),/confirm/);await service.request('admin',{phone:'+447700900123',consent:true});await service.verify('admin',{otp:'123456'});await assert.rejects(service.test('admin',{consent:false}),/Confirm/);assert.deepEqual(await service.test('admin',{consent:true,phone:'+447700900999'}),{submitted:true});assert.equal(requests.at(-1).body.phone,'+447700900123');assert.equal(requests.at(-1).body.consent,true);assert.ok(limits.some(x=>x[0]==='wa-test-account:admin'));assert.equal(phoneNumber('+44 7700 900123'),'+447700900123');assert.throws(()=>phoneNumber('invalid'))});
test('transaction body is queued and delivered to verified recipient, then erased',async()=>{
 reset();
 const details='Transaction details:\nAmount: GBP 25.00\nPayment note: Groceries';
 let queued,terminal;
 const fixture={async query(q,p=[]){
  if(q.includes('SELECT encrypted_key'))return {rows:[{encrypted_key:encryptKey(key),device_id:device,enabled:true}]};
  if(q.includes('INSERT INTO hisab.whatsapp_outbox')){queued={id:other,identity:p[0],phone:'+447700900123',kind:p[1],body:p[3]};assert.match(q,/p.enabled AND p.verified_at IS NOT NULL/);return {rows:[]}}
  if(q.includes('WITH picked AS'))return {rows:[queued]};
  if(q.includes('SELECT 1 FROM hisab.whatsapp_profiles'))return {rows:[{ok:1}]};
  if(q.includes('SET state=$2,body=CASE')){terminal=p[1];return {rows:[]}}
  return {rows:[]};
 }};
 const svc=createWhatsApp(fixture,async()=>{});
 await svc.queue(fixture,'recipient','approval_required','transaction-id',details);
 assert.equal(queued.body,details);
 await svc.flush(true);
 assert.equal(requests.at(-1).body.text,'Hisaab: '+details+'\n\nTo stop WhatsApp messages, open Hisaab → Profile → Notification preferences and turn off WhatsApp.');
 assert.equal(requests.at(-1).body.phone,'+447700900123');
 assert.equal(terminal,'submitted');
});

test('definitive 429 queues delayed retry but timeout is not resent',async()=>{
 let status=429,terminal;
 const fixture={async query(q,p=[]){
  if(q.includes('SELECT encrypted_key'))return {rows:[{encrypted_key:encryptKey(key),device_id:device,enabled:true}]};
  if(q.includes('WITH picked AS'))return {rows:[{id:other,identity:'u',phone:'+447700900123',kind:'approval_required',body:'test'}]};
  if(q.includes('SELECT 1 FROM hisab.whatsapp_profiles'))return {rows:[{ok:1}]};
  if(q.includes('SET state=$2,body=CASE')){terminal=p;return {rows:[]}}
  return {rows:[]};
 }};
 const original=globalThis.fetch;
 try{
  globalThis.fetch=async()=>new Response('limit',{status});
  await createWhatsApp(fixture,async()=>{}).flush(true);
  assert.equal(terminal[1],'queued');assert.equal(terminal[2],'gateway_429');
  status=504;
  await createWhatsApp(fixture,async()=>{}).flush(true);
  assert.equal(terminal[1],'unknown');
 }finally{globalThis.fetch=original;}
});
