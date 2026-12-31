import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {buildSite} from './build-site.mjs';
import {applyContactPage,contactHTML} from './contact-page.mjs';

test('production contact uses original form/controller without duplicate portfolio pages',async()=>{
 const tmp=await fs.mkdtemp(path.join(os.tmpdir(),'sq-contact-'));
 try{
  const out=await buildSite(process.cwd(),'main',path.join(tmp,'main'));
  await applyContactPage(out); // idempotent if build-site integrated this helper
  const html=await fs.readFile(path.join(out,'contact/index.html'),'utf8'),portfolio=await fs.readFile(path.join(out,'portfolio.html'),'utf8');
  const body=html.match(/<main\b[\s\S]*?<\/main>/)[0];
  assert.match(body,/<section id="enquire" class="view">/);
  assert.doesNotMatch(body,/class="portfolio-tabs"|<section id="home"/);
  assert.equal(html.match(/<form id="enquiry"[\s\S]*?<\/form>/)[0].replaceAll('https://www.softqira.com/contact/','https://www.softqira.com/portfolio#enquire'),portfolio.match(/<form id="enquiry"[\s\S]*?<\/form>/)[0]);
  const controller=/const form=\$\('enquiry'\)[\s\S]*?\nshowStep\(0\);selected\(\);/;
  assert.equal(html.match(controller)[0],portfolio.match(controller)[0]);
  assert.match(html,/Softqira\.api\('\/enquiries',\{method:'POST'/);
  assert.match(html,/turnstileToken=await challenge\.token\(\)/);
  assert.match(html,/href="https:\/\/www\.softqira\.com\/contact\/" hidden>Open official enquiry form/);
  assert.match(html,/rel="canonical" href="https:\/\/www\.softqira\.com\/contact\/"/);
  assert.match(html,/property="og:url" content="https:\/\/www\.softqira\.com\/contact\/"/);
  assert.match(html,/name="description" content="Tell our London software and design studio/);
  assert.match(html,/sq-contact-page/);
  assert.doesNotMatch(html,/(?:src|href)="assets\//);
  assert.match(html,/\/assets\/liquid-contact\.css\?v=1/);
  assert.match(portfolio,/\/assets\/liquid-contact\.css\?v=1/);
  assert.equal((await fs.readFile(path.join(out,'sitemap.xml'),'utf8')).split('<loc>https://www.softqira.com/contact/</loc>').length,2);
 }finally{await fs.rm(tmp,{recursive:true,force:true})}
});
test('contact generator rejects a missing original enquiry rather than shipping disabled/unverified form',()=>{
 assert.throws(()=>contactHTML('<html>missing form source</html>'),/Cannot generate contact/);
});
