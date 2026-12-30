import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {buildSite} from './build-site.mjs';
test('public design uses its scoped stylesheet while preserving routes and public controls', async()=>{
  const out=await fs.mkdtemp(path.join(os.tmpdir(),'sq-public-design-'));
  try{
    await buildSite(process.cwd(),'main',out);
    const read=name=>fs.readFile(path.join(out,name),'utf8');
    for(const page of ['index.html','tools/index.html','apps.html','portfolio.html','about.html','categories/index.html']){
      const html=await read(page);
      assert.match(html,/class="sq-unslop /);
      assert.match(html,/href="\/assets\/unslop\.css\?v=1"/);
      assert.match(html,/sq-public-header/);
      assert.match(html,/aria-label="Mobile navigation"/);
    }
    const home=await read('index.html');
    assert.match(home,/id="site-search"/);
    assert.match(home,/href="https:\/\/games\.softqira\.com\/"[^>]*>Browse Games/);
    assert.match(home,/href="\/categories\/"[^>]*>View All Categories/);
    assert.match(await read('tools/index.html'),/id="tool-grid"/);
    assert.match(await read('apps.html'),/id="app-grid"/);
    assert.match(await read('portfolio.html'),/id="enquire"/);
    assert.doesNotMatch(await read('tools/qr/index.html'),/unslop\.css/);
    assert.doesNotMatch(await read('tools/reel/intro.html'),/unslop\.css/);
    assert.match(await read('assets/unslop.css'),/body\.sq-unslop/);
  }finally{await fs.rm(out,{recursive:true,force:true})}
});
