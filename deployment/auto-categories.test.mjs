import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import {buildSite} from './build-site.mjs';
const here=path.resolve(new URL('..',import.meta.url).pathname);
const json=(p,v)=>fs.writeFile(p,JSON.stringify(v));
test('build publishes folders including empty and custom-index categories, excluding explicitly unpublished content',async()=>{
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'sq-category-'));
 try {
  for(const dir of ['assets','tools/assets','shared/auth','shared/branding','deployment','categories/subdomains'])await fs.mkdir(path.join(root,dir),{recursive:true});
  for(const name of ['index.html','portfolio.html','about.html','central-login.html','apps.html','privacy.html','sitemap.xml','robots.txt'])await fs.copyFile(path.join(here,name),path.join(root,name));
  for(const [dir,names] of [['shared/auth',['platform.js','central-session-client.js']],['shared/branding',['platform.css','gate.css']]])for(const name of names)await fs.writeFile(path.join(root,dir,name),'');
  await json(path.join(root,'deployment/app-registry.json'),{});
  async function category(slug,opts={},items=[]){
   const dir=path.join(root,'categories',slug);await fs.mkdir(dir,{recursive:true});await json(path.join(dir,'category.json'),{name:slug==='games'?'Games':slug,description:'Browse '+slug,published:true,...opts});
   await fs.writeFile(path.join(dir,'index.html'),'<html><body><!-- sq-category-items --></body></html>');
   for(const [id,extra] of items){const item=path.join(dir,id);await fs.mkdir(item,{recursive:true});await json(path.join(item,'game.json'),{name:'City Driver',description:'Driving and racing',published:true,...extra});await fs.writeFile(path.join(item,'index.html'),'play');}
  }
  await category('games',{},[['city-driver',{}],['secret-test',{published:false}],['locked',{status:'locked'}]]);
  await fs.rm(path.join(root,'categories/games/category.json'));
  await fs.rm(path.join(root,'categories/games/city-driver/game.json'));
  await fs.rm(path.join(root,'categories/games/index.html'));
  for(const slug of ['tools','subdomains','portfolio'])await fs.mkdir(path.join(root,'categories',slug),{recursive:true});
  await category('rentals',{},[['house-one',{name:'House rental'}]]);
  await fs.mkdir(path.join(root,'categories/empty'),{recursive:true});await fs.writeFile(path.join(root,'categories/empty/.gitkeep'),'');
  await fs.mkdir(path.join(root,'categories/custom'),{recursive:true});await fs.writeFile(path.join(root,'categories/custom/index.html'),'HELLO');
  await category('hidden',{published:false},[['item',{}]]);
  await category('assets',{},[['unsafe',{}]]);
  for(let i=1;i<=12;i++)await fs.mkdir(path.join(root,'categories/section-'+String(i).padStart(2,'0')),{recursive:true});
  const out=await buildSite(root,'main',path.join(root,'out'));
  const home=await fs.readFile(path.join(out,'index.html'),'utf8');
  assert.match(home,/View All Categories/);assert.match(home,/href="\/categories\/"/);const homepageCards=home.split('aria-label="Explore Softqira">')[1].split('</section>')[0];assert.equal((homepageCards.match(/<article class="card">/g)||[]).length,4);assert.doesNotMatch(homepageCards,/Browse Games|Browse rentals|Portfolio/);assert.match(home,/Browse tools/i);assert.match(home,/<svg[^>]*aria-hidden="true"/);
  assert.match(home,/Browse Custom/);assert.doesNotMatch(home,/Browse hidden/);
  const first=await fs.readFile(path.join(out,'categories/index.html'),'utf8');const second=await fs.readFile(path.join(out,'categories/page/2/index.html'),'utf8');
  assert.equal((first.match(/<article class="card">/g)||[]).length,12);assert.equal((second.match(/<article class="card">/g)||[]).length,6);
  assert.match(first,/Browse Games/);assert.match(first,/Browse Empty/);assert.match(first,/href="\/categories\/page\/2\/"/);assert.match(second,/href="\/categories\/"/);assert.match(second,/Browse Section 12/);assert.doesNotMatch(first+second,/Browse hidden|View portfolio/);
  for(const html of [home,first,second])assert.match(html,/data-site-nav="categories"/);
  assert.match(await fs.readFile(path.join(out,'portfolio.html'),'utf8'),/<title>[^<]*Portfolio/i);
  const cat=JSON.parse(await fs.readFile(path.join(out,'category-registry.json'),'utf8'));
  assert.deepEqual(cat.map(c=>c.slug),['custom','empty','games','rentals',...Array.from({length:12},(_,i)=>'section-'+String(i+1).padStart(2,'0'))]);
  assert.deepEqual(cat.find(c=>c.slug==='empty').items,[]);
  assert.match(await fs.readFile(path.join(out,'empty/index.html'),'utf8'),/There is nothing in this category yet/);
  assert.match(await fs.readFile(path.join(out,'custom/index.html'),'utf8'),/HELLO/);
  assert.deepEqual(cat.find(c=>c.slug==='games').items.map(i=>i.slug),['city-driver']);
  assert.equal(cat.find(c=>c.slug==='games').href,'https://games.softqira.com/');
  await assert.rejects(fs.stat(path.join(out,'games/city-driver/index.html')),{code:'ENOENT'});
  for(const p of ['games/secret-test/index.html','games/locked/index.html','hidden/index.html'])await assert.rejects(fs.stat(path.join(out,p)));
  const ctx=vm.createContext({});vm.runInContext(await fs.readFile(path.join(here,'assets/site-search.js'),'utf8'),ctx);
  assert.ok(ctx.SoftqiraSearch.rank(ctx.SoftqiraSearch.buildIndex(null,[],[],cat),'city driver').some(x=>x.href==='https://games.softqira.com/city-driver/'));
 }finally{await fs.rm(root,{recursive:true,force:true})}
});
