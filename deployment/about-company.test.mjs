import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import {buildSite} from './build-site.mjs';
const origin='https://www.softqira.com';
test('About is a standalone company page; legacy founder section stays navigable',async()=>{
 const source=await fs.readFile('about.html','utf8');
 assert.match(source,/<h1 id="company-heading">Technology that makes/);
 assert.match(source,/Our mission/i);
 assert.match(source,/What we build/i);
 assert.match(source,/The SoftQira ecosystem/i);
 assert.match(source,/Respect information boundaries/);
 assert.equal((source.match(/Ahmar Manzoor/g)||[]).length,1);
 assert.doesNotMatch(source,/http-equiv="refresh"/i);
 const ld=JSON.parse(source.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
 assert.ok(ld['@graph'].some(n=>n['@type']==='AboutPage'&&n.url===origin+'/about'));
 assert.ok(ld['@graph'].some(n=>n['@type']==='Organization'&&n.name==='Softqira'));
 const portfolio=await fs.readFile('portfolio.html','utf8');
 assert.match(portfolio,/<section id="about"/);assert.match(portfolio,/href="#home" data-route="home" aria-label="Portfolio overview"/);assert.doesNotMatch(portfolio,/← Tools/);assert.match(portfolio,/href="#about" data-route="about"/);assert.match(portfolio,/Software that makes work simpler/);assert.match(portfolio,/href="https:\/\/www\.softqira\.com\/about">Read our company story/);assert.match(portfolio,/grid-template-columns:repeat\(3,minmax\(0,1fr\)\)/);
 const tmp=await fs.mkdtemp(path.join(os.tmpdir(),'sq-about-'));
 try{
  const out=await buildSite(process.cwd(),'main',path.join(tmp,'main'));
  const html=await fs.readFile(path.join(out,'about.html'),'utf8');
  assert.match(html,/<h1 id="company-heading">/);assert.match(html,/href="\/assets\/about.css\?v=1"/);
  await fs.stat(path.join(out,'assets','about.css'));
  const redirects=await fs.readFile(path.join(out,'_redirects'),'utf8');
  assert.doesNotMatch(redirects,/^\/about(?:\.html|\/)?\s/m);
 }finally{await fs.rm(tmp,{recursive:true,force:true})}
});
test('shared runtime canonicalizes actual About and preserves old portfolio founder hash',async()=>{
 const source=await fs.readFile('shared/auth/platform.js','utf8');
 const start=source.indexOf('function canonicalNav()'),end=source.indexOf("document.addEventListener('DOMContentLoaded'",start);
 assert.ok(start>=0&&end>start);
 const paths=['/about','/about.html','/about#mission','/portfolio#about','/portfolio.html#about'];
 const links=paths.map(p=>({href:origin+p,textContent:'About',getAttribute:()=>null,classList:{contains:()=>false}}));
 const ctx={URL,SSO_ORIGIN:origin,ADMIN_ORIGIN:'https://admin.softqira.com',TOOLS_ORIGIN:'https://tools.softqira.com',isCentralOrigin:()=>true,location:{origin},document:{querySelectorAll:()=>links}};
 vm.runInNewContext(source.slice(start,end)+';canonicalNav()',ctx);
 assert.deepEqual(links.map(a=>a.href),['/about','/about','/about#mission','/portfolio#about','/portfolio#about'].map(p=>origin+p));
});
