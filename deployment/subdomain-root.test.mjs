import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {subdomainSources,subdomainIndexSlug} from './subdomain-root.mjs';
import {buildSite} from './build-site.mjs';
import {discoverApps} from './app-directory.mjs';
import {createManifest} from './publisher-manifest.mjs';
const sha='a'.repeat(40);
test('canonical and transitional paths resolve identically, with canonical precedence and no symlink/public backend disclosure',async()=>{
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'sq-subdomain-root-'));
 try{
  const save=async(file,content)=>{const p=path.join(root,file);await fs.mkdir(path.dirname(p),{recursive:true});await fs.writeFile(p,content)};
  await save('deployment/app-registry.json',JSON.stringify({version:1,existing:[],migrationPending:[]}));
  await save('subdomains/demo/index.html','OLD');
  await save('categories/subdomains/README.md','registry placeholder');
  assert.equal((await subdomainSources(root)).get('demo'),path.join(root,'subdomains/demo'));
  await save('categories/subdomains/demo/index.html','NEW');await save('categories/subdomains/demo/backend/api.js','PRIVATE');await save('categories/subdomains/demo/private/config.json','PRIVATE');
  await save('subdomains/old-only/index.html','OLD ONLY');await save('categories/subdomains/new-only/index.html','NEW ONLY');await save('categories/subdomains/nested/child/index.html','NESTED');
  await fs.symlink(path.join(root,'categories/subdomains/demo'),path.join(root,'categories/subdomains/link'));
  assert.deepEqual([...await subdomainSources(root)].map(([k])=>k).sort(),['demo','new-only','old-only']);
  assert.deepEqual((await discoverApps(root)).map(x=>x.slug),['demo','new-only','old-only']);
  assert.deepEqual((await createManifest(root,sha)).folders,['demo','new-only','old-only']);
  const out=await buildSite(root,'demo');assert.equal(await fs.readFile(path.join(out,'index.html'),'utf8'),'NEW');
  for(const dir of ['backend','private'])await assert.rejects(fs.stat(path.join(out,dir)),{code:'ENOENT'});
 }finally{await fs.rm(root,{recursive:true,force:true})}
});
test('git tree matcher accepts first-level index only from canonical or transitional root',()=>{
 for(const prefix of ['categories/subdomains/','subdomains/'])assert.equal(subdomainIndexSlug(prefix+'demo/index.html'),'demo');
 for(const p of ['categories/games/demo/index.html','categories/subdomains/nested/child/index.html','categories/subdomains/../index.html','other/subdomains/demo/index.html'])assert.equal(subdomainIndexSlug(p),null);
});

test('actual main build registers Web Apps but never exposes subdomain tree as a public category',async()=>{
 const root=new URL('..',import.meta.url).pathname,out=await fs.mkdtemp(path.join(os.tmpdir(),'sq-subdomains-main-'));
 try{
  await buildSite(root,'main',out);
  for(const p of ['subdomains','categories/subdomains','categories/tools','categories/portfolio','hisab/backend','hisab/private','tools/backend'])await assert.rejects(fs.stat(path.join(out,p)),{code:'ENOENT'});
  assert.ok((await fs.stat(path.join(out,'tools/reel/index.html'))).isFile());
  assert.match(await fs.readFile(path.join(out,'categories/index.html'),'utf8'),/All Categories/);
  const categories=JSON.parse(await fs.readFile(path.join(out,'category-registry.json'),'utf8'));
  assert.ok(!categories.some(x=>x.slug==='subdomains'));
  const appDir=JSON.parse(await fs.readFile(path.join(out,'app-directory.json'),'utf8'));
  assert.ok(appDir.find(x=>x.slug==='hisab'&&x.url==='https://hisab.softqira.com/'));
  assert.ok(!appDir.find(x=>x.slug==='admin'||x.slug==='tools'));
 }finally{await fs.rm(out,{recursive:true,force:true})}
});
