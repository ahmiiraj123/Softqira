import test from 'node:test';
import assert from 'node:assert/strict';
import '../assets/site-search.js';
import {cataloguePage, makePublicCatalog} from '../shared/public-catalog.mjs';
import {buildSite} from './build-site.mjs';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const app=(slug,accountMode='independent',category='Business')=>({slug,name:'Softqira '+slug,category,description:'Useful software',url:'https://'+slug+'.softqira.com/',accountMode,info:'/products/'+slug+'/',secret:'never expose'});
const tool=(id,status='open',category='Utilities')=>({id,name:id,description:'Useful tool',category,path:'tools/'+id+'.html',status,passwordProtected:true,password_hash:'private',secret:'private'});
const apps=[app('hisab','shared'),app('kamyti','shared'),...Array.from({length:14},(_,i)=>app('app-'+i,'independent',i%2===0?'Business':'Personal')),app('hidden'),app('locked')];
const tools=[...Array.from({length:14},(_,i)=>tool('tool-'+i)),tool('hidden-tool','hidden'),tool('locked-tool','locked'),tool('pdf-lock'),tool('pdf-unlock'),{...tool('qrcode'),path:'tools/qrcode/index.html'}];
const states=apps.map(a=>({url:a.url,status:a.slug==='hidden'?'hidden':a.slug==='locked'?'locked':'open',stage:'Live',secret:'private'})).concat({url:'https://qrcode.softqira.com/',status:'open',stage:'Live'});
const catalog={tools,projectStates:states,projects:[],services:[],ads:[],secret:'private',users:[{email:'secret@example.org'}]};
const hosted=[{slug:'qrcode',name:'Softqira QR',description:'Make a QR code',url:'https://www.softqira.com/tools/qr/'}];
const categories=[{slug:'games',name:'Games',href:'https://games.softqira.com/',items:[{slug:'city-driver',name:'City Driver',description:'Drive',href:'https://games.softqira.com/city-driver/'}]}];
const dataset={catalog,apps,hosted,categories};

test('app pagination is calculated before response and shared accounts remain first; hidden and private fields excluded',()=>{
 const one=cataloguePage(dataset,{view:'apps',page:1});const two=cataloguePage(dataset,{view:'apps',page:2});
 assert.equal(one.items.length,6);assert.equal(two.items.length,6);assert.equal(one.total,17);
 assert.deepEqual(one.items.slice(0,2).map(x=>x.slug),['hisab','kamyti']);
 assert.ok(!two.items.some(x=>one.items.some(y=>y.slug===x.slug)));
 assert.ok(!JSON.stringify(one).includes('private')&&!JSON.stringify(one).includes('secret'));
 const last=cataloguePage(dataset,{view:'apps',page:999});assert.equal(last.page,3);assert.ok(!last.items.some(x=>x.slug==='hidden'));
 const locked=cataloguePage(dataset,{view:'apps',q:'locked'}).items[0];assert.equal(locked.status,'locked');assert.notEqual(locked.href,'https://locked.softqira.com/');
});
test('filters and favorite IDs are applied over full authorised catalogue before selecting a page',()=>{
 const r=cataloguePage(dataset,{view:'apps',category:'Personal',favorites:['app-1','app-11','hidden','app-2']});
 assert.equal(r.total,2);assert.deepEqual(r.items.map(x=>x.slug).sort(),['app-1','app-11']);
 assert.equal(cataloguePage(dataset,{view:'tools',favorites:[]}).total,0);
});
test('combined PDF is one result; query chooses mode and hidden/locked status is never bypassed',()=>{
 const r=cataloguePage(dataset,{view:'tools',q:'unlock pdf'});assert.equal(r.total,1);assert.equal(r.items[0].id,'pdf-unlock');assert.equal(r.items[0].name,'PDF Lock & Unlock');
 const changed={...dataset,catalog:{...catalog,tools:tools.map(t=>t.id==='pdf-unlock'?{...t,status:'locked'}:t)}};
 assert.equal(cataloguePage(changed,{view:'search',q:'unlock pdf'}).items[0].status,'Locked');
 assert.match(cataloguePage(changed,{view:'search',q:'unlock pdf'}).items[0].href,/^\/tools\/\?q=/);
 const hidden={...dataset,catalog:{...catalog,tools:tools.map(t=>t.id==='qrcode'?{...t,status:'hidden'}:t)}};
 assert.equal(cataloguePage(hidden,{view:'featured'}).items.some(t=>t.id==='qrcode'),false);
 assert.ok(!cataloguePage(hidden,{view:'search',q:'qrcode'}).items.some(x=>x.id==='qrcode'));
});
test('worker permits only narrow POST, never forwards browser credentials, pages filtered results, fails closed on unavailable status',async()=>{
 let fetched=[];
 const fetchPublic=async(url,init)=>{fetched.push([url,init]);return Response.json(catalog)};
 const assets={
  '/app-directory.json':apps,'/hosted-tool-directory.json':hosted,'/category-registry.json':categories
 };
 const env={ASSETS:{fetch:async req=>Response.json(assets[new URL(req.url).pathname]||[])}};
 const h=makePublicCatalog(fetchPublic);
 const req=(data)=>new Request('https://www.softqira.com/api/public-catalog',{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer never-forward',cookie:'secret=private'},body:JSON.stringify(data)});
 let r=await h(req({view:'search',q:'Useful',page:2}),env);assert.equal(r.status,200);assert.equal(r.headers.get('cache-control'),'no-store');let b=await r.json();assert.equal(b.page,2);assert.equal(b.items.length,8);assert.ok(!JSON.stringify(b).includes('private'));
 assert.equal(fetched.length,1);assert.match(fetched[0][0],/\/api\/catalog$/);assert.equal(new Headers(fetched[0][1].headers).get('authorization'),null);assert.equal(new Headers(fetched[0][1].headers).get('cookie'),null);
 assert.equal((await h(new Request('https://www.softqira.com/api/public-catalog'),env)).status,405);
 assert.equal((await h(req({view:'__proto__'}),env)).status,400);
 assert.equal((await h(req({view:'search',q:'x'.repeat(161)}),env)).status,400);
 r=await makePublicCatalog(async()=>new Response('down',{status:503}))(req({view:'apps'}),env);assert.equal(r.status,503);assert.ok(!JSON.stringify(await r.json()).includes('hisab'));
});
test('main build includes narrow catalog worker route without changing QR gate, and directory markup has no duplicate search',async()=>{
 const out=await fs.mkdtemp(path.join(os.tmpdir(),'sq-catalog-worker-'));
 try{
  await buildSite(process.cwd(),'main',out);
  const routes=JSON.parse(await fs.readFile(path.join(out,'_routes.json'),'utf8'));assert.ok(routes.include.includes('/api/public-catalog'));assert.ok(routes.include.includes('/tools/qr'));assert.ok(routes.include.includes('/tools/qr/*'));assert.ok(!routes.include.includes('/*'));
  const worker=await fs.readFile(path.join(out,'_worker.js'),'utf8');assert.match(worker,/makeGate\("qrcode"/);assert.match(worker,/makePublicCatalog/);
  for(const name of ['apps.html','tools/index.html']){
   const page=await fs.readFile(path.join(out,name),'utf8');assert.equal((page.match(/type="search"/g)||[]).length,1,name);assert.match(page,/catalogue-pager/);assert.match(page,/catalogue-controls/);
  }
 }finally{await fs.rm(out,{recursive:true,force:true})}
});
test('reel page and services are bounded; Reel grants are checked at exact existing route before disclosing editor links',async()=>{
 const extended={...catalog,reels:[...Array.from({length:8},(_,i)=>({id:'reel-'+i,name:'Template '+i,path:'tools/reel/template-'+i+'.html'})),{id:'hidden',name:'Hidden template',path:'tools/reel/hidden.html',status:'hidden'}],services:[...Array.from({length:7},(_,i)=>({id:'s-'+i,name:'Service '+i,category:'technology',secret:'hidden-data'})),{id:'hidden',name:'Hidden service',status:'hidden'}]};
 const data={...dataset,catalog:extended};
 assert.equal(cataloguePage(data,{view:'reels',page:1}).items.length,6);
 assert.equal(cataloguePage(data,{view:'reels',page:2}).items.length,2);
 assert.equal(cataloguePage(data,{view:'services',page:2}).items.length,1);
 assert.deepEqual(Object.keys(cataloguePage(data,{view:'service-options'}).items[0]),['name']);
 const grant='a'.repeat(64),fetched=[],env={ASSETS:{fetch:async()=>Response.json([])}};
 const header={accept:'application/json','content-type':'application/json','x-tool-grant':grant,'authorization':'Bearer private','cookie':'secret=private'};
 const req=()=>new Request('https://www.softqira.com/api/public-catalog',{method:'POST',headers:header,body:JSON.stringify({view:'reels',page:2})});
 const denied=await makePublicCatalog(async(url,init)=>{fetched.push([url,init]);return Response.json({allowed:false})})(req(),env);assert.equal(denied.status,403);assert.equal(fetched.length,1);assert.ok(!JSON.stringify(await denied.json()).includes('Template'));
 const allowed=await makePublicCatalog(async(url,init)=>{fetched.push([url,init]);return Response.json(url.endsWith('/access')?{allowed:true}:extended)})(req(),env);assert.equal(allowed.status,200);assert.equal((await allowed.json()).items.length,2);
 for(const [url,init] of fetched){const h=new Headers(init.headers);assert.equal(h.get('authorization'),null);assert.equal(h.get('cookie'),null);assert.equal(h.get('x-tool-grant'),url.endsWith('/access')?grant:null)}
});
