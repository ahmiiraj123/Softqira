import test from 'node:test';
import assert from 'node:assert/strict';
import {makePublicCatalog} from '../shared/public-catalog.mjs';
import {buildSite} from './build-site.mjs';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const app=slug=>({slug,name:slug,description:'Product',category:'Web app',url:'https://'+slug+'.softqira.com/'});
const apps=['links','hisab','kamyti','hidden','locked','unavailable','bloodlink'].map(app);
const catalog={tools:[{id:'qrcode',name:'QR Studio',description:'QR codes',category:'Tools',status:'open',path:'tools/qrcode/index.html'}, {id:'reel',name:'Reel',description:'Videos',category:'Tools',status:'locked',path:'tools/reel/index.html'}],projectStates:apps.map(a=>({url:a.url,stage:a.slug==='unavailable'?'Coming soon':'Live',status:a.slug==='hidden'?'hidden':a.slug==='locked'?'locked':'open',secret:'never'})).concat({url:'https://qrcode.softqira.com/',stage:'Live',status:'open'})};
const hosted=[{slug:'qrcode',name:'QR Studio',description:'QR codes',url:'https://www.softqira.com/tools/qr/'}];
const env={ASSETS:{fetch:async r=>Response.json(new URL(r.url).pathname==='/app-directory.json'?apps:hosted)}};
const request=(exclude='hisab',method='GET')=>new Request('https://www.softqira.com/api/discover-products?exclude='+exclude,{method,headers:{origin:'https://hisab.softqira.com',cookie:'never',authorization:'never'}});
test('public discovery is limited to available safe public products, excluding current app, and never forwards identifiers', async()=>{
 const h=makePublicCatalog(async(_,init)=>{assert.equal(new Headers(init.headers).get('cookie'),null);assert.equal(new Headers(init.headers).get('authorization'),null);return Response.json(catalog)});
 const response=await h(request(),env);
 assert.equal(response.status,200);
 assert.equal(response.headers.get('access-control-allow-origin'),'*');
 const {items}=await response.json();
 assert.equal(items.length,3);
 assert.equal(items[0].id,'links');
 assert.ok(items.every(i=>!['hisab','hidden','locked','reel','bloodlink','unavailable'].includes(i.id)));
 assert.ok(items.every(i=>Object.keys(i).sort().join(',')==='category,href,id,name'));
 assert.equal((await h(request('hisab','POST'),env)).status,405);
 assert.equal((await h(request('%3Cscript%3E'),env)).status,400);
 const down=await makePublicCatalog(async()=>new Response('',{status:503}))(request(),env);
 assert.equal(down.status,503);
});
test('all public app builds include one discovery card and leave operational/auth screens untouched',async()=>{
 const root=process.cwd(),tmp=await fs.mkdtemp(path.join(os.tmpdir(),'sq-discovery-test-'));
 try {
  for(const slug of ['hisab','barberz','bloodlink','bitepilot','by-tahira-booking','callroom','gym','isp','kamyti','restaurants','schools']){
   const out=await buildSite(root,slug,path.join(tmp,slug)); const html=await fs.readFile(path.join(out,'index.html'),'utf8');
   assert.equal((html.match(/id="sq-product-discovery"/g)||[]).length,1,slug);assert.match(html,/Explore more from Softqira/);assert.match(html,new RegExp('data-exclude="'+slug+'"'));assert.match(html,/sq-discovery\.js/);
   assert.ok((await fs.stat(path.join(out,'sq-discovery.css'))).isFile());
   const original=path.join(root,'categories/subdomains',slug,'admin.html');if(await fs.stat(original).then(()=>true).catch(()=>false)){const admin=await fs.readFile(path.join(out,'admin.html'),'utf8');assert.doesNotMatch(admin,/id="sq-product-discovery"/)}
  }
  const main=await buildSite(root,'main',path.join(tmp,'main'));
  const routes=JSON.parse(await fs.readFile(path.join(main,'_routes.json'),'utf8'));assert.ok(routes.include.includes('/api/discover-products'));assert.ok(routes.include.includes('/tools/qr'));
  for(const [file,id] of [['tools/qr/index.html','qrcode'],['tools/pdf-lock.html','pdf-lock'],['tools/pdf-unlock.html','pdf-unlock'],['tools/reel/index.html','reel']]){const html=await fs.readFile(path.join(main,file),'utf8');assert.match(html,new RegExp('data-exclude="'+id+'"'))}
  assert.doesNotMatch(await fs.readFile(path.join(main,'tools/reel/intro.html'),'utf8'),/id="sq-product-discovery"/);
 }finally{await fs.rm(tmp,{recursive:true,force:true})}
});
