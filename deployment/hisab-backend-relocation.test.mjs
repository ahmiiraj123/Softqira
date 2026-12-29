import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {buildSite} from './build-site.mjs';

test('build output excludes Hisaab backend and private documents, and leaves only canonical frontend',async()=>{
 const root=new URL('..',import.meta.url).pathname, out=await fs.mkdtemp(path.join(os.tmpdir(),'sq-hisab-relocation-'));
 try {
  assert.ok((await fs.stat(path.join(root,'categories/subdomains/hisab/backend/api.mjs'))).isFile());
  assert.ok((await fs.stat(path.join(root,'categories/subdomains/hisab/private/schema.sql'))).isFile());
  await assert.rejects(fs.stat(path.join(root,'hisab')),{code:'ENOENT'});
  for(const file of ['index.html','app.js','sw.js','manifest.webmanifest'])assert.ok((await fs.stat(path.join(root,'categories/subdomains/hisab',file))).isFile(),'canonical PWA: '+file);
  await buildSite(root,'hisab',out);
  for(const folder of ['backend','private'])await assert.rejects(fs.stat(path.join(out,folder)),{code:'ENOENT'});
  for(const file of ['home.html','app.js','sw.js'])assert.ok((await fs.stat(path.join(out,file))).isFile());
 }finally{await fs.rm(out,{recursive:true,force:true})}
});

test('backend deployment guard skips identical relocation, metadata-only changes, and unknown before; deploys actual source changes',async()=>{
 const script=new URL('./hisab-backend-change.mjs',import.meta.url).pathname;
 const repo=await fs.mkdtemp(path.join(os.tmpdir(),'sq-hisab-relocation-git-')), git=(...args)=>execFileSync('git',args,{cwd:repo,encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim();
 const guard=before=>execFileSync(process.execPath,[script,before,'HEAD'],{cwd:repo,encoding:'utf8'}).trim();
 const save=async(file,text)=>{await fs.mkdir(path.dirname(path.join(repo,file)),{recursive:true});await fs.writeFile(path.join(repo,file),text)};
 try{
  git('init','-q');git('config','user.email','test@example.invalid');git('config','user.name','Test');
  await save('hisab/backend/api.mjs','hello');git('add','.');git('commit','-qm','before');const before=git('rev-parse','HEAD');
  await fs.mkdir(path.join(repo,'subdomains/hisab'),{recursive:true});git('mv','hisab/backend','subdomains/hisab/backend');await save('subdomains/hisab/private/schema.sql','unchanged private docs');git('add','.');git('commit','-qm','relocation');
  assert.equal(guard(before),'false');assert.equal(guard('0'.repeat(40)),'false');
  const oldRoot=git('rev-parse','HEAD');await fs.mkdir(path.join(repo,'categories/subdomains'),{recursive:true});git('mv','subdomains/hisab','categories/subdomains/hisab');git('commit','-qm','move into categories');assert.equal(guard(oldRoot),'false');
  const relocated=git('rev-parse','HEAD');await save('README.md','docs');git('add','.');git('commit','-qm','docs');assert.equal(guard(relocated),'false');
  const docs=git('rev-parse','HEAD');await save('categories/subdomains/hisab/backend/api.mjs','real new code');git('add','.');git('commit','-qm','code');assert.equal(guard(docs),'true');
 }finally{await fs.rm(repo,{recursive:true,force:true})}
});
