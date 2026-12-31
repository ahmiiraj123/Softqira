import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {buildSite} from './build-site.mjs';
test('approved Liquid Glass applies to public browsing and QR shell pages with real navigation and catalogue',async()=>{
 const out=await fs.mkdtemp(path.join(os.tmpdir(),'sq-liquid-design-'));
 try{
  await buildSite(process.cwd(),'main',out);
  const read=name=>fs.readFile(path.join(out,name),'utf8');
  for(const file of ['index.html','tools/index.html','apps.html','portfolio.html','about.html','privacy.html','categories/index.html','tools/reel/index.html']){
   const page=await read(file);assert.match(page,/<body[^>]+sq-liquid/);assert.match(page,/assets\/liquid-public\.css\?v=2/);assert.match(page,/assets\/liquid-public\.js\?v=2/);assert.match(page,/id="account"/);assert.match(page,/aria-label="Mobile navigation"/);assert.match(page,/href="https:\/\/accounts.softqira.com\/"/);
   assert.equal((page.match(/class="sq-dock-label"/g)||[]).length,5);
  }
  const home=await read('index.html'); assert.match(home,/id="site-search"/); assert.match(home,/sq-l-spotlight/);assert.match(home,/id="sq-home-featured"/);assert.match(home,/id="sq-liquid-detail"/);assert.match(home,/href="https:\/\/games.softqira.com\/"[^>]*>Browse Games/);assert.match(home,/href="\/categories\/"[^>]*>View All Categories/);
  assert.match(await read('tools/index.html'),/id="tool-grid"/);assert.match(await read('apps.html'),/id="app-grid"/);assert.match(await read('portfolio.html'),/id="enquire"/);
  assert.match(await read('tools/qr/index.html'),/liquid-public\.js/);assert.doesNotMatch(await read('tools/reel/intro.html'),/liquid-public\.js/);
  const js=await read('assets/liquid-public.js');assert.match(js,/feDisplacementMap/);assert.match(js,/prefers-reduced-motion/);
  const homeJS=await read('assets/liquid-home.js');assert.match(homeJS,/SoftqiraSearch\.buildIndex/);assert.match(homeJS,/status===['"]Live['"]/);
 }finally{await fs.rm(out,{recursive:true,force:true})}
});
