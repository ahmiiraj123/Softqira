import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import vm from 'node:vm';
import path from 'node:path';
import {discoverApps} from './app-directory.mjs';
const root=new URL('..',import.meta.url).pathname;
const code=await fs.readFile(path.join(root,'assets/favorites.js'),'utf8');
class Element{
 constructor(){this.dataset={};this.attrs={};this.children=[]}
 setAttribute(k,v){this.attrs[k]=v}
 getAttribute(k){return this.attrs[k]}
 append(...children){this.children.push(...children)}
}
function browser(){
 let records=[{kind:'app',itemId:'hisab'},{kind:'tool',itemId:'reel'}],authenticated=true,blocked=false,redirect='',requests=[],window={addEventListener(){}};
 let document={createElement:()=>new Element(),addEventListener(){}};
 const fetch=async(url,opts)=>{requests.push({url,...opts});if(!authenticated)return{status:401,ok:false};if(blocked)return{status:503,ok:false};
  if(opts.method==='GET')return{ok:true,json:async()=>({favorites:records})};
  const p=JSON.parse(opts.body);records=records.filter(r=>r.kind!==p.kind||r.itemId!==p.itemId);if(p.saved)records.push({kind:p.kind,itemId:p.itemId});
  return{ok:true,json:async()=>p}
 };
 vm.runInNewContext(code,{window,document,location:{assign:url=>{redirect=url}},fetch});
 return {create:kind=>window.SoftqiraFavorites.create(kind,()=>{},new Element()),requests,logout:()=>{authenticated=false},block:()=>{blocked=true},redirect:()=>redirect};
}
test('star state and filter survive a fresh page, remain kind-specific and clear on logout',async()=>{
 const b=browser(),apps=b.create('app'),tools=b.create('tool');
 await apps.refresh();await tools.refresh();assert.equal(apps.has('hisab'),true);assert.equal(apps.has('reel'),false);assert.equal(tools.has('reel'),true);
 const star=apps.button('kamyti','Kamyti');assert.equal(star.getAttribute('aria-pressed'),'false');await star.onclick();
 assert.equal(apps.has('kamyti'),true);assert.equal(apps.button('kamyti','Kamyti').getAttribute('aria-pressed'),'true');
 const fresh=b.create('app');await fresh.refresh();assert.equal(fresh.has('kamyti'),true);
 await fresh.button('kamyti','Kamyti').onclick();assert.equal(fresh.has('kamyti'),false);
 assert.ok(b.requests.every(r=>r.url==='https://accounts.softqira.com/api/favorites'&&r.credentials==='include'&&r.cache==='no-store'));
 b.logout();await apps.refresh();assert.equal(apps.has('hisab'),false);await apps.button('hisab','Hisaab').onclick();assert.equal(b.redirect(),'https://accounts.softqira.com/');
});
test('failed write does not pretend to save a favorite',async()=>{
 const b=browser(),apps=b.create('app');await apps.refresh();b.block();await apps.button('kamyti','Kamyti').onclick();assert.equal(apps.has('kamyti'),false);
});
test('both catalog pages load favorites, with independent apps never reclassified automatically',async()=>{
 for(const file of ['apps.html','tools/index.html'])assert.match(await fs.readFile(path.join(root,file),'utf8'),/assets\/favorites\.js/);
 const apps=await discoverApps(root);assert.deepEqual(apps.filter(x=>x.accountMode==='shared').map(x=>x.slug),['hisab','kamyti']);
 const src=await fs.readFile(path.join(root,'assets/apps.js'),'utf8');assert.match(src,/Shared Softqira Account/);assert.match(src,/Independent Apps/);
});
