import test from 'node:test';import assert from 'node:assert/strict';import {safeAsset,secretLike,buildSite} from './build-site.mjs';import fs from 'node:fs/promises';import os from 'node:os';import path from 'node:path';
test('allow frontend only',()=>{for(const s of ['index.html','pages/contact.html','assets/logo.svg','folder/app.js'])assert.equal(safeAsset(s),true,s);for(const s of ['backend/api.js','private/records.json','.env','../index.html','nested/node_modules/app.js','secret.json','package.json','db.sql'])assert.equal(safeAsset(s),false,s);assert.ok(secretLike('postgres://user:examplepassword@host/db'));assert.ok(!secretLike('https://api.example.test'))});
test('website folder mapping and exclusion',async()=>{const root=await fs.mkdtemp(path.join(os.tmpdir(),'sq-layout-test-'));const src=path.join(root,'categories/subdomains','demo');await fs.mkdir(path.join(src,'backend'),{recursive:true});await fs.writeFile(path.join(src,'index.html'),'demo');await fs.writeFile(path.join(src,'backend','api.js'),'server');const out=await buildSite(root,'demo');assert.equal(await fs.readFile(path.join(out,'index.html'),'utf8'),'demo');await assert.rejects(fs.stat(path.join(out,'backend','api.js')));await assert.rejects(buildSite(root,'../bad'));await fs.rm(root,{recursive:true});});

test('privacy notice is copied to the main site, not to independent apps',async()=>{
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'sq-privacy-test-'));
 try{
  for(const folder of ['assets','tools','tools/assets','tools/reel','categories/subdomains/demo','shared/auth','shared/branding','deployment'])await fs.mkdir(path.join(root,folder),{recursive:true});
  for(const name of ['index.html','portfolio.html','about.html','central-login.html','apps.html','profile.html'])await fs.writeFile(path.join(root,name),'<html><head></head><body>Root page</body></html>');
  await fs.copyFile(new URL('../portfolio.html',import.meta.url),path.join(root,'portfolio.html'));
  const policy='<html><head></head><body><h1>Privacy Policy</h1></body></html>';
  await fs.writeFile(path.join(root,'privacy.html'),policy);
  await fs.writeFile(path.join(root,'sitemap.xml'),'<urlset/>');await fs.writeFile(path.join(root,'robots.txt'),'User-agent: *');
  await fs.writeFile(path.join(root,'categories/subdomains/demo/index.html'),'<html><head></head><body>Demo</body></html>');
  await fs.writeFile(path.join(root,'shared/auth/platform.js'),'');await fs.writeFile(path.join(root,'shared/auth/central-session-client.js'),'');
  for(const file of ['platform.css','gate.css'])await fs.writeFile(path.join(root,'shared/branding',file),'');
  await fs.writeFile(path.join(root,'deployment/app-registry.json'),'{}');
  const main=await buildSite(root,'main');
  assert.match(await fs.readFile(path.join(main,'privacy.html'),'utf8'),/<h1>Privacy Policy<\/h1>/);
  assert.equal(await fs.readFile(path.join(main,'sitemap.xml'),'utf8'),'<urlset/>');assert.equal(await fs.readFile(path.join(main,'robots.txt'),'utf8'),'User-agent: *');
  const app=await buildSite(root,'demo');
  await assert.rejects(fs.stat(path.join(app,'privacy.html')),{code:'ENOENT'});
 }finally{await fs.rm(root,{recursive:true,force:true})}
});
