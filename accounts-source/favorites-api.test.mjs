import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createAccountApi} from './session-api.mjs';
const host='https://accounts.softqira.com', origin='https://www.softqira.com';
const hash=x=>createHash('sha256').update(x).digest('hex');
const alice='a'.repeat(64), bob='b'.repeat(64);
function fixture(){
 const rows=new Map(), active=new Map([[hash(alice),{subject:'alice'}],[hash(bob),{subject:'bob'}]]);
 const store={
  getCookie:async hash=>active.get(hash),
  listFavorites:async subject=>[...(rows.get(subject)||new Map()).values()],
  setFavorite:async(subject,input)=>{let r=rows.get(subject)||new Map();rows.set(subject,r);const key=input.kind+':'+input.itemId;if(input.saved)r.set(key,{kind:input.kind,itemId:input.itemId});else r.delete(key);return true}
 };
 const api=createAccountApi({store,verify:async()=>{},issuer:'example'});
 const call=(method,session=alice,payload,source=origin)=>api(new Request(host+'/api/favorites',{method,headers:{...(source?{Origin:source}:{}),...(session?{Cookie:'__Host-sq-account='+session}:{}),...(payload?{'Content-Type':'application/json'}:{})},...(payload?{body:JSON.stringify(payload)}:{})}));
 return {call,active};
}
test('favorites segregate account and kind; add/remove are idempotent',async()=>{
 const {call}=fixture(), item={kind:'app',itemId:'hisab',saved:true};
 assert.equal((await call('PUT',alice,item)).status,200);
 assert.equal((await call('PUT',alice,item)).status,200);
 assert.deepEqual(await (await call('GET',alice)).json(),{favorites:[{kind:'app',itemId:'hisab'}]});
 assert.deepEqual(await (await call('GET',bob)).json(),{favorites:[]});
 assert.equal((await call('PUT',alice,{...item,kind:'tool'})).status,200);
 assert.equal((await call('PUT',alice,{...item,saved:false})).status,200);
 assert.equal((await call('PUT',alice,{...item,saved:false})).status,200);
 assert.deepEqual(await (await call('GET',alice)).json(),{favorites:[{kind:'tool',itemId:'hisab'}]});
});
test('favorites require valid session and exact catalogue origin; reject spoofed subject and malformed input',async()=>{
 const {call,active}=fixture();
 const item={kind:'app',itemId:'hisab',saved:true};
 assert.equal((await call('GET',null)).status,401);
 for(const source of ['https://evil.example','https://hisab.softqira.com',null])assert.equal((await call('PUT',alice,item,source)).status,403);
 for(const payload of [{...item,subject:'bob'},{...item,itemId:'../other'},{...item,kind:'profile'},{...item,saved:'true'}])assert.equal((await call('PUT',alice,payload)).status,400);
 const pre=await call('OPTIONS',null,undefined);assert.equal(pre.status,204);assert.equal(pre.headers.get('access-control-allow-origin'),origin);assert.match(pre.headers.get('access-control-allow-methods'),/PUT/);
 active.delete(hash(alice));assert.equal((await call('PUT',alice,item)).status,401);
});
