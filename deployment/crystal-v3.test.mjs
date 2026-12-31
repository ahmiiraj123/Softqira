import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {buildSite} from './build-site.mjs';
test('global search form is in the header on every public shell and there is exactly one global input',async()=>{
 const out=await fs.mkdtemp(path.join(os.tmpdir(),'sq-crystal-v3-'));
 try{await buildSite(process.cwd(),'main',out);
  for(const file of ['index.html','tools/index.html','apps.html','categories/index.html','contact/index.html','portfolio.html','about.html','privacy.html','tools/qr/index.html','tools/pdf-lock.html','products/bite/index.html']){
   const html=await fs.readFile(path.join(out,file),'utf8');
   const header=html.match(/<header class="top sq-public-header">[\s\S]*?<\/header>/)?.[0];
   assert.match(header,/class="sq-l-search-control"/,file);
   assert.match(header,/id="site-search-form"/,file);
   assert.match(header,/id="site-search"/,file);
   assert.equal((html.match(/id="site-search"/g)||[]).length,1,file);
   const panel=html.match(/<section class="site-search-section"[^>]*>[\s\S]*?<\/section>/)?.[0];
   assert.ok(panel);assert.doesNotMatch(panel,/type="search"/);
  }
 }finally{await fs.rm(out,{recursive:true,force:true})}
});
test('fixed artwork, rounded close control and permanent optical material without runtime pixel sampling',async()=>{
 const css=await fs.readFile('assets/liquid-public.css','utf8'),js=await fs.readFile('assets/liquid-public.js','utf8');
 assert.match(css,/\.sq-l-wallpaper\{position:fixed/);assert.match(css,/\.sq-l-close[^\n]*border-radius:50%/);
 assert.match(js,/sq-l-sheet-dim/);
 const material=await fs.readFile('assets/liquid-material-textures.css','utf8'),shim=await fs.readFile('assets/liquid-refraction.js','utf8');assert.match(material,/data:image\/webp;base64/);assert.match(shim,/mode:'permanent'/);assert.doesNotMatch(shim,/getImageData|putImageData|requestAnimationFrame/);
});
