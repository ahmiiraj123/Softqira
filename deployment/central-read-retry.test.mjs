import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs/promises';import vm from 'node:vm';
const source=await fs.readFile('shared/auth/platform.js','utf8');
const old='a'.repeat(64),fresh='b'.repeat(64);
const node=()=>({children:[],classList:{add(){},remove(){},toggle(){}},setAttribute(){},removeAttribute(){},append(...n){this.children.push(...n)},replaceChildren(...n){this.children=n}});
function setup({active=true,failRead='/me'}={}){
 const account=node(),store=new Map(),requests=[];let proof=old,invalidations=0;
 const bridge={gateway:'https://gateway.example',grant:async()=>proof,invalidate:()=>{invalidations++;proof=active?fresh:''}};
 const doc={currentScript:{src:'https://www.softqira.com/assets/platform.js'},querySelector:s=>s==='#account'?account:null,createElement:node,querySelectorAll:()=>[],addEventListener(){}};
 const context={document:doc,window:{SoftqiraSession:bridge},location:{origin:'https://www.softqira.com',pathname:'/',search:'',hash:''},URL,URLSearchParams,Headers,AbortSignal,sessionStorage:{getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)},fetch:async(url,opts)=>{const path=new URL(url).pathname.replace('/api',''),method=opts.method||'GET',bearer=opts.headers.get('Authorization');requests.push({path,method,bearer});if(method==='PATCH')return new Response(JSON.stringify({error:'expired'}),{status:401});if(path===failRead&&bearer==='Bearer '+old)return new Response(JSON.stringify({error:'expired proof'}),{status:401});return new Response(JSON.stringify(path==='/me'?{user:{id:'qa',name:'Synthetic',role:'user'}}:{profile:{name:'Synthetic',photo:null}}),{status:200})},console:{warn(){}}};
 vm.runInNewContext(source,context);return {S:context.window.Softqira,requests,invalidations:()=>invalidations};
}
test('transient gateway 401 on /me refreshes Accounts proof exactly once without signing out',async()=>{
 const x=setup();assert.equal((await x.S.check()).name,'Synthetic');assert.equal(x.S.user.id,'qa');assert.equal(x.invalidations(),1);assert.deepEqual(x.requests.filter(r=>r.path==='/me').map(r=>r.bearer),['Bearer '+old,'Bearer '+fresh]);
});
test('truly signed out Accounts proof cannot restore access',async()=>{
 const x=setup({active:false});assert.equal(await x.S.check(),null);assert.equal(x.S.user,null);assert.equal(x.requests.filter(r=>r.path==='/me').length,1);assert.ok(!x.requests.some(r=>r.bearer==='Bearer '+fresh));
});
test('transient /profile GET also retries; a profile PATCH is never replayed',async()=>{
 const x=setup({failRead:'/profile'});assert.equal((await x.S.check()).id,'qa');assert.equal((await x.S.getProfile()).name,'Synthetic');assert.deepEqual(x.requests.filter(r=>r.path==='/profile').map(r=>r.bearer),['Bearer '+old,'Bearer '+fresh]);
 await assert.rejects(x.S.saveProfile({name:'New'}),/expired/);assert.equal(x.requests.filter(r=>r.method==='PATCH').length,1);
});
