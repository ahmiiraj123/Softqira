import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';import path from 'node:path';import os from 'node:os';
import {buildSite} from './build-site.mjs';
const here=path.resolve(new URL('..',import.meta.url).pathname);
test('shared header is injected into each published game entry; game code and other categories are untouched',async()=>{
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'game-header-'));
 try{
  const save=async(name,value)=>{const p=path.join(root,name);await fs.mkdir(path.dirname(p),{recursive:true});await fs.writeFile(p,value)};
  for(const p of ['assets','tools','shared/auth','shared/branding','deployment'])await fs.mkdir(path.join(root,p),{recursive:true});
  for(const p of ['index.html','portfolio.html','about.html','central-login.html','apps.html','privacy.html','sitemap.xml','robots.txt'])await fs.copyFile(path.join(here,p),path.join(root,p));
  for(const p of ['shared/auth/platform.js','shared/auth/central-session-client.js','shared/branding/platform.css','shared/branding/gate.css'])await save(p,'');
  await save('deployment/app-registry.json','{}');
  const game='<!doctype html><html><head><title>Test game</title></head><body class="home"><canvas></canvas><script>window.gameCode=1;</script></body></html>';
  await save('categories/games/city-driver/index.html',game);await save('categories/games/second/index.html',game);await save('categories/rentals/house/index.html',game);
  const out=await buildSite(root,'main',path.join(root,'out'),{localGames:true});
  for(const slug of ['city-driver','second']){
   const h=await fs.readFile(path.join(out,'games',slug,'index.html'),'utf8');
   assert.equal((h.match(/id="sq-game-header"/g)||[]).length,1);
   assert.match(h,/href="\/games\//);assert.match(h,/href="\/"[^>]*>Back to Softqira/);assert.match(h,/id="sq-game-account"/);
   assert.match(h,/src="\/central-session.js/);assert.match(h,/\/assets\/game-header.js/);assert.match(h,/window\.gameCode=1/);assert.match(h,/data-sq-game="/);
  }
  assert.doesNotMatch(await fs.readFile(path.join(out,'rentals/house/index.html'),'utf8'),/sq-game-header/);
  await assert.rejects(fs.stat(path.join(out,'categories/subdomains')),{code:'ENOENT'});
 }finally{await fs.rm(root,{recursive:true,force:true})}
});
