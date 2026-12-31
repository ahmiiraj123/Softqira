import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs/promises';import os from 'node:os';import path from 'node:path';
test('public reel motion cover is bounded, silent and auto-selected on mobile without video autoplay',async()=>{
 const {readAnimatedWebP,writeReelPreviewManifest}=await import('./reel-previews.mjs');
 const motion=await fs.readFile('tools/reel/media/intro-motion.webp'),poster=await fs.readFile('tools/reel/media/intro-cover.webp');
 const meta=readAnimatedWebP(motion);assert.ok(meta&&meta.frames>1&&meta.duration>=3&&meta.duration<=5.1);assert.equal(readAnimatedWebP(poster),null);
 const out=await fs.mkdtemp(path.join(os.tmpdir(),'sq-reel-motion-'));try{
  const dest=path.join(out,'tools/reel');await fs.mkdir(path.join(dest,'media'),{recursive:true});await fs.writeFile(path.join(dest,'intro.html'),'');
  for(const file of ['intro-motion.webp','intro-cover.webp','intro-preview.mp4'])await fs.copyFile('tools/reel/media/'+file,path.join(dest,'media',file));
  const manifest=await writeReelPreviewManifest(out);assert.equal(manifest[0].motion,'tools/reel/media/intro-motion.webp');
 }finally{await fs.rm(out,{recursive:true,force:true})}
 const gallery=await fs.readFile('assets/reel-gallery.js','utf8');assert.match(gallery,/mobile\.matches&&player\.motion/);assert.match(gallery,/player\.image\.src=player\.motion/);assert.match(gallery,/player\.image\.src=player\.still/);assert.match(gallery,/prefers-reduced-motion/);
});
test('future reviewed motion covers publish as validated optional sidecars',async()=>{
 const {publishReelPreviews}=await import('./publish-reel-previews.mjs');
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'sq-motion-pub-')),dir=await fs.mkdtemp(path.join(os.tmpdir(),'sq-motion-art-'));
 try{
  await fs.mkdir(path.join(root,'tools/reel/templates'),{recursive:true});await fs.writeFile(path.join(root,'tools/reel/templates/demo.html'),'<meta name="softqira-reel-preview" content="public-default-v1">');
  for(const suffix of ['cover.webp','preview.mp4','motion.webp'])await fs.copyFile('tools/reel/media/intro-'+suffix,path.join(dir,'demo-'+suffix));
  assert.deepEqual(await publishReelPreviews(root,dir),['demo']);
  assert.deepEqual(await fs.readFile(path.join(root,'tools/reel/media/demo-motion.webp')),await fs.readFile('tools/reel/media/intro-motion.webp'));
  await fs.copyFile('tools/reel/media/intro-cover.webp',path.join(dir,'demo-motion.webp'));
  await assert.rejects(publishReelPreviews(root,dir),/Unsafe animated preview sidecar/);
 }finally{await fs.rm(root,{recursive:true,force:true});await fs.rm(dir,{recursive:true,force:true})}
});
