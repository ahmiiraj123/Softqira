import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {buildSite} from './build-site.mjs';
test('five dock slots contain Categories instead of Portfolio; About retains Portfolio',async()=>{
 const out=await fs.mkdtemp(path.join(os.tmpdir(),'sq-liquid-batch-'));
 try{
  await buildSite(process.cwd(),'main',out);
  for(const file of ['index.html','tools/index.html','apps.html','portfolio.html','about.html','privacy.html','categories/index.html']){
   const html=await fs.readFile(path.join(out,file),'utf8');
   const nav=html.match(/<nav[^>]*aria-label="Mobile navigation"[^>]*>[\s\S]*?<\/nav>/)?.[0];
   assert.deepEqual(Array.from(nav.matchAll(/data-site-nav="([^"]+)"/g),m=>m[1]),['home','tools','apps','categories','profile'],file);
   assert.match(nav,/href="https:\/\/www.softqira.com\/categories\/"/);
   assert.match(html,/id="sq-l-search-toggle"/);
  }
  assert.match(await fs.readFile(path.join(out,'about.html'),'utf8'),/href="\/portfolio"[^>]*>[^<]*Portfolio/i);
  assert.match(await fs.readFile(path.join(out,'index.html'),'utf8'),/id="site-search"[\s\S]*?id="sq-spotlight-link"/);
  assert.match(await fs.readFile(path.join(out,'categories/index.html'),'utf8'),/data-site-nav="categories"[^>]*aria-current="page"/);
 }finally{await fs.rm(out,{recursive:true,force:true})}
});
test('refraction uses compositor effects without scroll-driven pixel copying',async()=>{
 const js=await fs.readFile('assets/liquid-public.js','utf8');
 assert.doesNotMatch(js,/addEventListener\('scroll',schedule/);
 assert.doesNotMatch(js,/function renderCard\(/);
 assert.match(js,/feDisplacementMap/);
});
