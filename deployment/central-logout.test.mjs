import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import vm from 'node:vm';
const sources=['shared/auth/platform.js','assets/platform.js'];
for(const path of sources)test(`${path}: logout uses the same branded origin as login and clears pending OAuth state`,async()=>{
 const src=await fs.readFile(path,'utf8'),part=src.slice(src.indexOf('async function logout(){'),src.indexOf('function loadStyle()'));
 for(const [origin,expected] of [['https://www.softqira.com','main'],['https://admin.softqira.com','admin'],['https://tools.softqira.com','tools']]){
  const state=new Map([['sq_session','test'],['sq_sso_binding','pending'],['sq_sso_return','/profile'],['sq_sso_silent','1']]);let next,revoked=0;
  const ctx={centralMode:false,window:{},location:{origin,assign:url=>next=url},SSO_ORIGIN:'https://www.softqira.com',ADMIN_ORIGIN:'https://admin.softqira.com',TOOLS_ORIGIN:'https://tools.softqira.com',isCentralOrigin:()=>true,token:'test',me:{id:'test'},api:async(path,opts)=>{assert.equal(path,'/auth/logout');assert.equal(opts.method,'POST');revoked++},sessionStorage:{setItem:(k,v)=>state.set(k,v),removeItem:k=>state.delete(k)},clearProfile(){},refreshAccount(){}};
  vm.createContext(ctx);vm.runInContext(part,ctx);await ctx.logout();assert.equal(next,`https://accounts.softqira.com/logout?return=${expected}`);assert.equal(revoked,1);assert.equal(ctx.token,'');assert.equal(ctx.me,null);assert.equal(state.get('sq_sso_signedout'),'1');for(const key of ['sq_session','sq_sso_binding','sq_sso_return','sq_sso_silent'])assert.equal(state.has(key),false,key);
 }
});
for(const path of ['categories/subdomains/hisab/app.js','categories/subdomains/kamyti/app.js'])test(`${path}: shared logout navigates to the branded Accounts origin`,async()=>{const src=await fs.readFile(path,'utf8');assert.match(src,/https:\/\/accounts\.softqira\.com\/logout\?return=/);assert.doesNotMatch(src,/accounts\.compute[^'"\s]+\/logout\?return=/)});
