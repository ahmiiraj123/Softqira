import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import vm from 'node:vm';
import {renderPublicHeader} from '../shared/components/public-header.mjs';
test('canonical public and account headers expose the supplied wordmark at first paint without duplicate branding',async()=>{
 const template=await fs.readFile('shared/components/header.html','utf8');
 assert.match(template,/data-sq-official-wordmark="true"/);
 assert.match(template,/src="\/assets\/softqira-wordmark\.png\?v=brand3"/);
 assert.match(template,/src="\/assets\/softqira-wordmark-white\.png\?v=brand3"/);
 const account=renderPublicHeader(template,template,'profile',{account:true});
 assert.match(account,/src="\/brand-wordmark\.png\?v=brand3"/);
 assert.match(account,/src="\/brand-wordmark-white\.png\?v=brand3"/);
 assert.doesNotMatch(account,/src="\/assets\/softqira-wordmark/);
});
test('official mark persists through unchanged/old/new API branding, while a genuinely custom logo or name uses custom mode',async()=>{
 const src=await fs.readFile('shared/auth/platform.js','utf8');
 const start=src.indexOf('function officialWordmark('),end=src.indexOf('async function applyBrand(');
 assert.ok(start>=0&&end>start);
 const context=vm.createContext({});
 vm.runInContext(src.slice(start,end),context);
 const logo='data:image/png;base64,'+(await fs.readFile('assets/seo-logo.png')).toString('base64');
 assert.equal(context.officialWordmark('Softqira',logo),true);
 assert.equal(context.officialWordmark('Softqira',''),true);
 assert.equal(context.officialWordmark('Softqira','data:image/png;base64,YWJjZA=='),false);
 assert.equal(context.officialWordmark('Different company',logo),false);
 const client=await fs.readFile('accounts-source/brand-client.mjs','utf8');
 assert.match(client,/function officialWordmark\(/);
 assert.match(client,/dataset\.sqOfficialWordmark/);
});
test('native supplied logo derivatives have expected dimensions',async()=>{
 for(const [file,w,h] of [['seo-logo.png',384,384],['softqira-favicon.png',64,64],['softqira-icon-apple-180.png',180,180],['softqira-wordmark.png',480,152],['softqira-wordmark-white.png',480,152]]){
  const bytes=await fs.readFile('assets/'+file);
  assert.equal(bytes.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
  assert.equal(bytes.readUInt32BE(16),w);assert.equal(bytes.readUInt32BE(20),h);
 }
});
