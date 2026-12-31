import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {buildSite} from './build-site.mjs';
import {readSilentPreview,writeReelPreviewManifest} from './reel-previews.mjs';
import {publishReelPreviews} from './publish-reel-previews.mjs';
const clip=await fs.readFile(new URL('../tools/reel/media/intro-preview.mp4',import.meta.url));
const poster=await fs.readFile(new URL('../tools/reel/media/founder-intro-cover.webp',import.meta.url));

test('authored Founder clip is a small, genuinely silent four-second H.264 portrait',()=>{
 const meta=readSilentPreview(clip);
 assert.deepEqual(meta,{duration:4,width:360,height:640});
 const unsafe=Buffer.from(clip);const handler=unsafe.indexOf(Buffer.from('vide'));assert.ok(handler>0);unsafe.write('soun',handler);
 assert.equal(readSilentPreview(unsafe),null);
 assert.equal(readSilentPreview(Buffer.from('not a video')),null);
 assert.equal(readSilentPreview(Buffer.concat([clip,Buffer.alloc(800000)])),null);
});

test('manifest automatically discovers all matching local future template previews, never executes HTML, and falls back safely',async()=>{
 const out=await fs.mkdtemp(path.join(os.tmpdir(),'sq-reel-previews-'));
 try{
  const reel=path.join(out,'tools','reel'),media=path.join(reel,'media'),templates=path.join(reel,'templates');
  await fs.mkdir(media,{recursive:true});await fs.mkdir(templates,{recursive:true});
  for(const f of ['intro.html','templates/Future_Demo.html','templates/Still.html','templates/Invalid.html','templates/NoPreview.html'])
   await fs.writeFile(path.join(reel,f),'<script>throw new Error("do not execute this template")</script>');
  await fs.writeFile(path.join(media,'intro-preview.mp4'),clip);await fs.writeFile(path.join(media,'founder-intro-cover.webp'),poster);
  await fs.writeFile(path.join(media,'Future_Demo-preview.mp4'),clip);await fs.writeFile(path.join(media,'Future_Demo-cover.webp'),poster);
  await fs.writeFile(path.join(media,'Still-cover.webp'),poster);
  await fs.writeFile(path.join(media,'Invalid-preview.mp4'),Buffer.from('invalid'));await fs.writeFile(path.join(media,'Invalid-cover.webp'),poster);
  await fs.writeFile(path.join(media,'orphan-preview.mp4'),clip);await fs.writeFile(path.join(media,'orphan-cover.webp'),poster);
  await writeReelPreviewManifest(out);
  const data=JSON.parse(await fs.readFile(path.join(reel,'preview-manifest.json'),'utf8'));
  assert.equal(data.version,1);
  const byId=new Map(data.items.map(x=>[x.id,x]));
  assert.equal(byId.get('intro').video,'tools/reel/media/intro-preview.mp4');
  assert.equal(byId.get('intro').poster,'tools/reel/media/founder-intro-cover.webp');
  assert.equal(byId.get('Future_Demo').video,'tools/reel/media/Future_Demo-preview.mp4');
  assert.equal(byId.get('Future_Demo').duration,4);
  assert.equal(byId.get('Still').video,undefined);
  assert.equal(byId.get('Invalid').video,undefined);
  assert.equal(byId.has('NoPreview'),false);
  assert.equal(byId.has('orphan'),false);
 }finally{await fs.rm(out,{recursive:true,force:true})}
});

test('main publish includes manifest, real local preview, visibility-controlled mute/loop and static accessibility fallback',async()=>{
 const out=await fs.mkdtemp(path.join(os.tmpdir(),'sq-reel-preview-build-'));
 try{
  await buildSite(process.cwd(),'main',out);
  const data=JSON.parse(await fs.readFile(path.join(out,'tools/reel/preview-manifest.json'),'utf8'));
  const intro=data.items.find(x=>x.id==='intro');
  assert.equal(intro.video,'tools/reel/media/intro-preview.mp4');
  assert.equal(intro.duration,4);
  const js=await fs.readFile(path.join(out,'assets/reel-gallery.js'),'utf8');
  for(const fragment of ['IntersectionObserver','visibilitychange','prefers-reduced-motion','video.muted=true','video.loop=true','video.playsInline=true','preload=\'none\'','x-tool-grant','preview-manifest.json'])assert.ok(js.includes(fragment),fragment);
  assert.match(js,/S\.guard\('reel'\)/);
  assert.match(js,/S\.safeHttps\(r\.href\)/);
  assert.match(js,/\.pause\(\)/);
  assert.match(await fs.readFile(path.join(out,'tools/reel/index.html'),'utf8'),/reel-gallery\.js\?v=motion1/);
 }finally{await fs.rm(out,{recursive:true,force:true})}
});

test('publication validates artifact pairs for reviewed local templates and never executes HTML',async()=>{
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'sq-reel-publish-')),artifact=await fs.mkdtemp(path.join(os.tmpdir(),'sq-reel-artifact-'));
 try{
  const templates=path.join(root,'tools/reel/templates');
  await fs.mkdir(templates,{recursive:true});
  await fs.writeFile(path.join(templates,'Future_Demo.html'),'<meta name="softqira-reel-preview" content="public-default-v1"><script>throw Error("never execute")</script>');
  await fs.writeFile(path.join(templates,'Private_Demo.html'),'<script>throw Error("never execute")</script>');
  const media=async id=>{await fs.writeFile(path.join(artifact,id+'-preview.mp4'),clip);await fs.writeFile(path.join(artifact,id+'-cover.webp'),poster)};
  await media('Future_Demo');
  assert.deepEqual(await publishReelPreviews(root,artifact),['Future_Demo']);
  assert.deepEqual(await fs.readFile(path.join(root,'tools/reel/media/Future_Demo-preview.mp4')),clip);
  await media('Private_Demo');
  await assert.rejects(publishReelPreviews(root,artifact),/did not declare a public/);
  await fs.rm(path.join(artifact,'Private_Demo-preview.mp4'));await fs.rm(path.join(artifact,'Private_Demo-cover.webp'));
  await fs.writeFile(path.join(artifact,'unexpected.js'),'throw Error("not allowed")');
  await assert.rejects(publishReelPreviews(root,artifact),/Unexpected preview artifact/);
  await fs.rm(path.join(artifact,'unexpected.js'));
  const invalid=Buffer.from(clip);invalid.write('soun',invalid.indexOf(Buffer.from('vide')));
  await fs.writeFile(path.join(artifact,'Future_Demo-preview.mp4'),invalid);
  await assert.rejects(publishReelPreviews(root,artifact),/Unsafe preview sidecar/);
 }finally{await fs.rm(root,{recursive:true,force:true});await fs.rm(artifact,{recursive:true,force:true})}
});
test('automatic hosted capture stays public-only, separates read-only loopback browser from validated write job and cannot recurse',async()=>{
 const workflow=await fs.readFile('.github/workflows/reel-public-previews.yml','utf8');
 const [capture,publish]=workflow.split(/\n  publish:/);
 assert.match(capture,/github.event.repository.private == false/);
 assert.match(capture,/github.actor != 'github-actions\[bot\]'/);
 assert.match(capture,/contents: read/);
 assert.doesNotMatch(capture,/contents: write/);
 assert.match(capture,/persist-credentials: false/);
 assert.match(capture,/sudo unshare --net/);assert.match(capture,/ip link set lo up/);
 assert.match(capture,/--automatic --changed-since/);
 assert.match(publish,/contents: write/);assert.match(publish,/publish-reel-previews\.mjs/);
 assert.doesNotMatch(publish,/playwright|ffmpeg|capture-reel-preview\.py.*--site-dir/);
 assert.match(publish,/git push origin HEAD:main/);assert.doesNotMatch(publish,/--force/);
});
