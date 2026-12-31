import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs/promises';import path from 'node:path';import os from 'node:os';import {buildSite} from './build-site.mjs';
test('every main public route receives the same rendered header and ready mobile dock at build time',async()=>{
 const out=await fs.mkdtemp(path.join(os.tmpdir(),'sq-canonical-header-'));
 try{
  await buildSite(process.cwd(),'main',out);
  const icon=await fs.readFile(path.join(out,'assets/softqira-favicon.png'));assert.equal(icon.subarray(0,8).toString('hex'),'89504e470d0a1a0a');assert.equal(icon.readUInt32BE(16),64);assert.equal(icon.readUInt32BE(20),64);
  const intro=await fs.readFile(path.join(out,'tools/reel/intro.html'),'utf8');assert.match(intro,/href="\/assets\/softqira-favicon\.png\?v=brand3"/);assert.match(intro,/src="\/assets\/brand-icon\.js\?v=2"/);
  const files=[['index.html','home'],['tools/index.html','tools'],['apps.html','apps'],['portfolio.html','about'],['about.html','about']];
  let shape;
  for(const [f,active] of files){
   const html=await fs.readFile(path.join(out,f),'utf8');
   const header=html.match(/<header class="top sq-public-header">[\s\S]*?<\/header>/)?.[0];
   assert.ok(header,f+' canonical header');assert.match(header,/<img[^>]+src="\/assets\/seo-logo\.png"[^>]+width="60"[^>]+height="60"/);
   assert.match(header,/class="sq-header-actions"/);assert.match(header,/id="sq-header-signout"[^>]+hidden/);
   assert.match(header,new RegExp('data-site-nav="'+active+'"[^>]+aria-current="page"'));
   const normalized=header.replaceAll(' class="active" aria-current="page"',''); if(shape)assert.equal(normalized,shape,f);else shape=normalized;
   assert.match(html,/<nav[^>]*data-sq-dock-ready/);assert.equal((html.match(/class="sq-dock-label"/g)||[]).length,5);
   assert.match(html,/href="\/assets\/softqira-favicon\.png\?v=brand3"/);
   assert.match(html,/assets\/platform\.css\?v=header1/);assert.match(html,/assets\/platform\.js\?v=header1/);
  }
 }finally{await fs.rm(out,{recursive:true,force:true})}
});
