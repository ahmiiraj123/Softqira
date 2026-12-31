import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import vm from 'node:vm';
const source=await fs.readFile(new URL('./app-source.mjs',import.meta.url),'utf8');
const start=source.indexOf('async function logoutEverywhereHere(){'),end=source.indexOf("if(location.pathname==='/logout')",start);
assert.ok(start>=0&&end>start);
async function simulate(key,{signOutError=false,active=false}={}){
 let next=null,signouts=0,checks=0,revoked=false;
 const returns={main:'https://www.softqira.com/',tools:'https://www.softqira.com/tools/',admin:'https://admin.softqira.com/',kamyti:'https://kamyti.softqira.com/',hisab:'https://hisab.softqira.com/','hisab-domain':'https://hisab.softqira.com/'};const ctx={revokeBroker:async()=>{revoked=true},accountReturn:key=>Object.hasOwn(returns,key)?returns[key]:null,title:{},description:{},content:{replaceChildren(){}},auth:{async signOut(){assert.ok(revoked);signouts++;return signOutError?{error:{message:'Denied'}}:{}},async getSession(){checks++;return {data:active?{user:{}}:null}}},q:new URLSearchParams({return:key}),location:{replace(url){next=url}}};
 vm.createContext(ctx);vm.runInContext(source.slice(start,end),ctx);
 try{await ctx.logoutEverywhereHere();return {next,signouts,checks}}catch(e){return {next,signouts,checks,error:e.message}}
}
test('canonical Hisaab and Tools logout returns, other fixed returns untouched',async()=>{
 const map={main:'https://www.softqira.com/',tools:'https://www.softqira.com/tools/',admin:'https://admin.softqira.com/',kamyti:'https://kamyti.softqira.com/',hisab:'https://hisab.softqira.com/','hisab-domain':'https://hisab.softqira.com/'};
 for(const [key,url] of Object.entries(map))assert.deepEqual(await simulate(key),{next:url,signouts:1,checks:1});
});
test('unknown/untrusted returns fall back to main and never navigate to outside origins',async()=>{
 for(const key of ['','https://evil.example/','constructor','__proto__','toString','//evil.example'])assert.deepEqual(await simulate(key),{next:'https://www.softqira.com/',signouts:1,checks:1});
});
test('logout is verified before redirect; denied/still-active sessions never redirect',async()=>{
 assert.deepEqual(await simulate('hisab',{signOutError:true}),{next:null,signouts:1,checks:0,error:'Denied'});
 assert.deepEqual(await simulate('tools',{active:true}),{next:null,signouts:1,checks:1,error:'Central session is still active. Please retry.'});
});

test('account signout lands on canonical signin URL',async()=>assert.deepEqual(await simulate('account'),{next:'https://accounts.softqira.com/signin',signouts:1,checks:1}));
