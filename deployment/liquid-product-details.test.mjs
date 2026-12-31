import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {buildSite} from './build-site.mjs';
import {products} from './product-catalog.mjs';
test('every product detail page has readable scoped light glass hero and grouped actions',async()=>{
 const out=await fs.mkdtemp(path.join(os.tmpdir(),'sq-product-liquid-'));
 try{
  await buildSite(process.cwd(),'main',out);
  for(const p of Object.values(products)){
    const doc=await fs.readFile(path.join(out,'products',p.key,'index.html'),'utf8');
    assert.match(doc,/class="sq-product-page sq-liquid"/);
    assert.match(doc,/liquid-details\.css\?v=1/);
    assert.match(doc,/class="product-actions"/);
    assert.match(doc,/class="product-about"/);
  }
  const css=await fs.readFile(path.join(out,'assets','liquid-details.css'),'utf8');
  assert.match(css,/body\.sq-product-page\.sq-liquid main\.shell>\.hero/);
  assert.match(css,/\.product-actions\s*\{/);
 }finally{await fs.rm(out,{recursive:true,force:true})}
});
