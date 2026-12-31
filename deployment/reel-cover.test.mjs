import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {buildSite} from './build-site.mjs';
test('Founder intro template has a published local fallback portrait cover and lazy loading',async()=>{
 const out=await fs.mkdtemp(path.join(os.tmpdir(),'sq-reel-cover-'));
 try{
  await buildSite(process.cwd(),'main',out);
  const gallery=await fs.readFile(path.join(out,'tools/reel/index.html'),'utf8');
  assert.match(gallery,/gallery-cover\.css\?v=2/);
  const css=await fs.readFile(path.join(out,'tools/reel/gallery-cover.css'),'utf8');
  assert.match(css,/overflow:hidden/);assert.match(css,/object-fit:contain/);
  assert.match(gallery,/reel-gallery\.js\?v=motion1/);
  const script=await fs.readFile(path.join(out,'assets/reel-gallery.js'),'utf8');
  assert.match(script,/tools\/reel\/media\/founder-intro-cover\.webp/);
  assert.match(script,/\.loading=['"]lazy['"]/);
  assert.match(script,/\.decoding=['"]async['"]/);
  assert.match(script,/Founder intro template preview/);
  assert.match(script,/S\.guard\('reel'\)/);
  assert.match(script,/x-tool-grant/);
  assert.match(script,/api\/public-catalog/);
  assert.match(script,/S\.safeMedia\(r\.thumbnail\)/);
  assert.match(script,/S\.safeHttps\(r\.href\)/);
  const image=await fs.readFile(path.join(out,'tools/reel/media/founder-intro-cover.webp'));
  assert.equal(image.subarray(0,4).toString(),'RIFF');
  assert.equal(image.subarray(8,12).toString(),'WEBP');
  assert.ok(image.length>1000&&image.length<100000);
 }finally{await fs.rm(out,{recursive:true,force:true})}
});
