import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import vm from 'node:vm';
const source=(await fs.readFile(new URL('./app-source.mjs',import.meta.url),'utf8')).replace(/^import .*;$/gm,'');
function simulate(search=''){
 const nodes=new Map(),events=[];
 const doc={getElementById(id){if(!nodes.has(id))nodes.set(id,{hidden:false,disabled:false,classList:{toggle(){}}});return nodes.get(id)}};
 const auth={getSession:async()=>({data:{user:{emailVerified:true,email:'fixture@example.invalid'},session:{token:'fixture',id:'fixture'}}})};
 const ctx={URLSearchParams,AbortSignal,document:doc,loadAccountBrand:()=>{},createAuthClient:()=>auth,location:{origin:'https://accounts.softqira.com',pathname:'/signup',search,assign:url=>events.push(['assign',url]),replace:url=>events.push(['replace',url])},fetch:async(url)=>{events.push(['api',url]);return {ok:true,json:async()=>({})}}};
 vm.createContext(ctx);vm.runInContext(source,ctx);return {ctx,doc,events};
}
test('signup sign-in button lands on signin, preserving safe return and OAuth resume',()=>{
 for(const [query,target] of [['','https://accounts.softqira.com/signin'],['?return=links','https://accounts.softqira.com/signin?return=links'],['?resume=1','https://accounts.softqira.com/signin?signup_resume=1'],['?return=https://evil.invalid','https://accounts.softqira.com/signin']]){
  const {doc,events}=simulate(query);doc.getElementById('signup-signin').onclick();assert.deepEqual(events,[['assign',target]]);
 }
});
test('successful registration goes through canonical signed-in bootstrap, without forcing phone verification',async()=>{
 const {ctx,events}=simulate('?return=links');vm.runInContext("details={email:'fixture@example.invalid',password:'fixture'};registrationToken='fixture'",ctx);await ctx.finish();assert.deepEqual(events,[['api','/api/signup/complete'],['replace','https://accounts.softqira.com/signin?return=links']]);
});
