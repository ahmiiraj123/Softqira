import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {buildSite} from './build-site.mjs';

test('tool-specific light glass styles are published on canonical QR and standalone reel routes', async() => {
 const root=process.cwd();
 const out=await fs.mkdtemp(path.join(os.tmpdir(),'sq-liquid-tools-'));
 try {
  await buildSite(root,'main',out);
  const css=await fs.readFile(path.join(out,'assets/liquid-tools.css'),'utf8');
  assert.match(css,/--sq-tool-glass:/);
  assert.match(css,/\.sq-qr-page .*\.qr-panel/);
  assert.match(css,/\.sq-reel-editor .*\.stage/);
  assert.match(css,/\.sq-pdf-page .*\.pdf-panel/);
  assert.match(css,/prefers-reduced-motion/);
  assert.match(css,/focus-visible/);
  const qr=await fs.readFile(path.join(out,'tools/qr/index.html'),'utf8');
  assert.match(qr,/assets\/liquid-tools\.css\?v=2/);
  assert.match(qr,/qr-ui\.mjs/);
  assert.match(qr,/class="sq-qr-page/);
  assert.match(qr,/id="canvas"/);
  const gallery=await fs.readFile(path.join(out,'tools/reel/index.html'),'utf8');
  assert.match(gallery,/assets\/liquid-tools\.css\?v=2/);
  assert.match(gallery,/class="sq-reel-gallery/);
  const reel=await fs.readFile(path.join(out,'tools/reel/intro.html'),'utf8');
  assert.match(reel,/assets\/liquid-tools\.css\?v=2/);
  assert.match(reel,/<body class="sq-reel-editor">/);
  assert.match(reel,/href="\/tools\/"/);
  assert.match(reel,/id="c" width="1080" height="1920"/);
  assert.match(reel,/reel-gate\.js/);
  assert.match(reel,/reel-editor\.js/);
  assert.doesNotMatch(reel,/liquid-public\.js/);
 } finally {await fs.rm(out,{recursive:true,force:true});}
});
