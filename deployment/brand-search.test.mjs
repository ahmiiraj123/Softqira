import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {buildSite} from './build-site.mjs';
const root=process.cwd();
const official='https://www.instagram.com/softqira.ltd/';
test('main and Hisaab public build point to confirmed official social profile; favicon fallback works',async()=>{
 const tmp=await fs.mkdtemp(path.join(os.tmpdir(),'sq-brand-search-'));
 try {
  const main=await buildSite(root,'main',path.join(tmp,'main'));
  for(const file of ['index.html','about.html','portfolio.html','privacy.html','contact/index.html','tools/links-editor/index.html']){
   const html=await fs.readFile(path.join(main,file),'utf8');
   assert.doesNotMatch(html,/instagram\.com\/softqira\//,file);
   assert.match(html,/instagram\.com\/softqira\.ltd\//,file);
  }
  const redirects=await fs.readFile(path.join(main,'_redirects'),'utf8');
  assert.match(redirects,/^\/favicon\.ico \/assets\/softqira-favicon\.png 301$/m);
  const icon=await fs.readFile(path.join(main,'assets/softqira-favicon.png'));assert.equal(icon.readUInt32BE(16),64);assert.equal(icon.readUInt32BE(20),64);
  const hisab=await buildSite(root,'hisab',path.join(tmp,'hisab'));const contact=await fs.readFile(path.join(hisab,'contact.html'),'utf8');assert.ok(contact.includes(official));assert.doesNotMatch(contact,/instagram\.com\/softqira\//);
 } finally {await fs.rm(tmp,{recursive:true,force:true})}
});
