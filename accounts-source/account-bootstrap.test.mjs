import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs/promises';import vm from 'node:vm';
const read=f=>fs.readFile(new URL(f,import.meta.url),'utf8');
const source=await read('./app-source.mjs');
test('initial account HTML is neutral full-width loading, with the authentication surface hidden',async()=>{
 const html=await read('./index.html'),css=await read('./style.css');
 assert.match(html,/id="account-bootstrap"/);assert.match(html,/id="account-login" hidden/);
 const neutral=html.slice(html.indexOf('id="account-bootstrap"'),html.indexOf('id="account-login"'));
 assert.match(neutral,/Checking your account/);assert.match(neutral,/account-bootstrap-grid/);
 assert.doesNotMatch(neutral,/<form|type="password"|name="email"/);
 assert.match(css,/#account-bootstrap\[hidden\]/);assert.match(css,/\.account-bootstrap-main[^}]*max-width:1240px/);
});
const part=()=>source.slice(source.indexOf('async function boot('),source.indexOf('async function logoutEverywhereHere('));
async function simulate({path='/profile',preferExisting=true,profileStatus=200,providerData={user:{emailVerified:true}},providerError=null,query='' }={}){
 const calls=[],ctx={AbortSignal,location:{origin:'https://accounts.softqira.com',pathname:path,replace:u=>calls.push(['replace',u])},q:new URLSearchParams(query),oauth:query.includes('redirect_uri'),consent:path==='/consent',mode:'signin',beginBootstrap:()=>calls.push(['loading']),showBootstrapError:()=>calls.push(['retry']),display:()=>calls.push(['signin']),showLoginShell:()=>calls.push(['consent']),isBrandedAccount:()=>true,accountReturn:()=>null,profileView:async p=>calls.push(['profile',p.name]),establishCentralSession:async()=>calls.push(['establish']),auth:{getSession:async()=>{calls.push(['provider']);return{data:providerData,error:providerError}},oauth2:{continue:async()=>{calls.push(['oauth']);return{}}}},accountRequest:async()=>{calls.push(['read-profile']);if(profileStatus!==200&&calls.filter(x=>x[0]==='read-profile').length===1)throw Object.assign(Error('read failed'),{status:profileStatus});return {profile:{name:'Fixture'}}}};
 vm.createContext(ctx);vm.runInContext(part(),ctx);await ctx.boot({preferExisting});return calls;
}
test('already-verified profile route is one read-only request with no redundant provider check',async()=>{
 assert.deepEqual(await simulate(),[['loading'],['read-profile'],['profile','Fixture']]);
});
test('401 broker fallback consults provider; only confirmed absent provider shows login',async()=>{
 assert.deepEqual(await simulate({profileStatus:401,providerData:null}),[['loading'],['read-profile'],['provider'],['signin']]);
 assert.deepEqual(await simulate({profileStatus:401}),[['loading'],['read-profile'],['provider'],['establish'],['read-profile'],['profile','Fixture']]);
});
test('active provider transient error and profile service error offer Retry, never sign-in',async()=>{
 assert.deepEqual(await simulate({profileStatus:503}),[['loading'],['read-profile'],['retry']]);
 assert.deepEqual(await simulate({path:'/',providerData:null,providerError:{status:503,message:'Busy'}}),[['loading'],['provider'],['retry']]);
 assert.deepEqual(await simulate({path:'/',providerData:null,providerError:null}),[['loading'],['provider'],['signin']]);
});
test('post-sign-in boot and OAuth do not shortcut the provider session verification',async()=>{
 assert.deepEqual(await simulate({preferExisting:false}),[['loading'],['provider'],['establish'],['read-profile'],['profile','Fixture']]);
 assert.deepEqual(await simulate({query:'client_id=foo&redirect_uri=bar'}),[['loading'],['provider'],['establish'],['oauth']]);
});
