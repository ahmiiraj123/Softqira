import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import {buildSite} from './build-site.mjs';

test('main profile is redirected to Accounts and admin uses the same shared script', async () => {
  const out = await fs.mkdtemp(path.join(os.tmpdir(),'sq-shared-profile-'));
  try {
    await buildSite(process.cwd(),'main',path.join(out,'main'));
    await buildSite(process.cwd(),'admin',path.join(out,'admin'));
    await assert.rejects(fs.stat(path.join(out,'main/profile.html')), {code:'ENOENT'});
    assert.match(await fs.readFile(path.join(out,'main/_redirects'),'utf8'), /\/profile https:\/\/accounts\.softqira\.com\/ 302/);
    assert.equal(await fs.readFile(path.join(out,'main/assets/platform.js'),'utf8'),await fs.readFile(path.join(out,'admin/assets/platform.js'),'utf8'));
    assert.ok((await fs.stat(path.join(out,'main/assets/profile.js'))).isFile());
  } finally { await fs.rm(out,{recursive:true,force:true}); }
});

const makeNode=()=>({children:[],classes:new Set(),classList:{add(){},remove(){},toggle(){}},setAttribute(k,v){this[k]=v},removeAttribute(k){delete this[k]},append(...n){this.children.push(...n)},replaceChildren(...n){this.children=n}});
async function setup(origin='https://www.softqira.com') {
  const account=makeNode(),owner=makeNode(),store=new Map([['sq_session','test-session']]),requests=[],loc={origin,pathname:'/',search:'',hash:'',assign(v){this.next=v}};
  const doc={currentScript:{src:origin+'/assets/platform.js'},querySelector(s){return s==='#account'?account:s==='#owner-nav'?owner:null;},createElement:makeNode,addEventListener(){},querySelectorAll(){return []}};
  let profile={name:'Ada Test',username:'adatest',email:'ada@example.test',phone:'+440000000000',photo:'data:image/jpeg;base64,YQ=='};
  const context=vm.createContext({document:doc,window:{},location:loc,URL,URLSearchParams,sessionStorage:{getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)},AbortSignal,Headers,fetch:async(url,opts)=>{requests.push({url,opts});if(url.endsWith('/me'))return {ok:true,json:async()=>({user:{name:'Ada',role:'admin',email:'ada@example.test'}})};
    if(url.endsWith('/profile')){if(opts.method==='PATCH')profile={...profile,...JSON.parse(opts.body)};return {ok:true,json:async()=>({profile})}}
    return {ok:true,json:async()=>({})};},console:{warn(){}}});
  vm.runInContext(await fs.readFile('shared/auth/platform.js','utf8'),context);
  return {S:context.window.Softqira,account,owner,loc,requests};
}
test('authenticated shared profile fetch and mutation keep bearer auth, photo and role',async()=>{
  const {S,account,owner,loc,requests}=await setup('https://admin.softqira.com');
  await S.check();
  const p=await S.getProfile();
  assert.equal(p.name,'Ada Test');
  assert.equal(account.children[0].src,'data:image/jpeg;base64,YQ==');
  assert.equal(owner.hidden,true); // Admin access is through the dedicated profile card, not public navigation.
  assert.equal(S.user.role,'admin');
  await S.saveProfile({name:'Ada Updated',photo:null});
  assert.equal(account.children[0].src,undefined);
  assert.equal(S.profile.name,'Ada Updated');
  assert.equal(requests.find(r=>r.opts.method==='PATCH').opts.headers.get('Authorization'),'Bearer test-session');
  await S.openProfile();
  assert.equal(loc.next,'https://accounts.softqira.com/profile');
});
test('untrusted profile-photo URL is never rendered',async()=>{
 const {S,account}=await setup();await S.check();
 await S.saveProfile({name:'Ada Test',photo:'https://evil.example/image.png'}).catch(()=>{});
 assert.ok(!account.children.some(n=>n.src==='https://evil.example/image.png'));
});

test('public catalog and appearance requests omit unnecessary auth and JSON headers',async()=>{
 const {S,requests}=await setup(); await S.api('/catalog'); await S.api('/branding/appearance'); await S.api('/pages/home'); await S.api('/me');
 for(const r of requests.slice(0,3)){assert.equal(r.opts.headers.has('Authorization'),false);assert.equal(r.opts.headers.has('Content-Type'),false)}
 assert.equal(requests[3].opts.headers.get('Authorization'),'Bearer test-session');
});

test('signed-out account button uses the normal Accounts sign-in entrance',async()=>{const {S,loc}=await setup();await S.openProfile();assert.equal(loc.next,'https://accounts.softqira.com/');});
