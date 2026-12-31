import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
const source=await fs.readFile(new URL('../tools/reel/intro.html',import.meta.url),'utf8');
test('intro editor uses full-width Softqira Liquid Glass branding with real logo',()=>{
 assert.match(source,/class="brand"[^>]*><img[^>]*src="\/assets\/softqira-wordmark\.png\?v=brand3"/);
 assert.match(source,/liquid-tools\.css\?v=2/);
 assert.match(source,/<body class="sq-reel-editor">/);
 assert.match(source,/max-width:1440px/);
 assert.doesNotMatch(source,/--accent:#ff5a00/);
 assert.match(source,/class="editor-header"/);
});
test('intro editor retains native preview, seek, photo, form and export controls',()=>{
 for(const id of ['c','play','save','seek','expand-preview','exit-preview','status','form','photo','pz','px','py','fields'])assert.equal((source.match(new RegExp('id="'+id+'"','g'))||[]).length,1,id);
 assert.match(source,/width="1080" height="1920"/);
 assert.match(source,/src="lib\/mp4-muxer\.js"/);
 assert.match(source,/src="\.\.\/assets\/reel-editor\.js\?v=2"/);
 assert.match(source,/src="\.\.\/assets\/reel-gate\.js"/);
 assert.match(source,/href="index\.html"/);
 assert.match(source,/href="#form"/);
 assert.match(source,/Your photo stays on your device/);
});
test('mobile reel editor uses a single visible preview, compact transport, dedicated fullscreen close, and app-styled file control',async()=>{
 const css=await fs.readFile(new URL('../tools/reel/editor-layout.css',import.meta.url),'utf8');
 assert.match(source,/href="\.\/editor-layout\.css\?v=2"/);
 assert.match(source,/class="stage-heading"[^>]*>[\s\S]*?id="expand-preview"[\s\S]*?id="exit-preview"[\s\S]*?<\/div>\s*<div class="preview-media">/);
 assert.match(source,/class="stage-transport"/);
 assert.match(source,/id="photo"[^>]+type="file"[^>]+hidden/);
 assert.match(source,/id="photo-picker"/);
 assert.match(source,/id="photo-feedback"/);
 assert.match(css,/position:sticky/);
 assert.match(css,/100dvh/);
 assert.match(css,/env\(safe-area-inset-bottom\)/);
 const ui=await fs.readFile(new URL('../tools/assets/reel-editor.js',import.meta.url),'utf8');
 assert.match(ui,/preventScroll:true/);
 assert.match(ui,/aria-modal/);
 assert.match(ui,/type=color/);
 assert.doesNotMatch(ui,/\b(?:alert|confirm|prompt)\s*\(/);
});

test('standalone editor receives permanent curved optical material before layout, never on media',async()=>{
 const css=await fs.readFile(new URL('../tools/reel/editor-layout.css',import.meta.url),'utf8');
 assert.match(source,/liquid-material-textures\.css\?v=1[^>]*>[\s\S]*?editor-layout\.css\?v=2/);
 for(const material of ['chrome','panel','card','button','icon'])assert.match(css,new RegExp('--sq-lens-'+material));
 assert.match(css,/backdrop-filter:blur\(16px\) saturate\(145%\)/);
 assert.doesNotMatch(css.replace(/\/\*[\s\S]*?\*\//g,''),/canvas[^{}]*\{[^}]*--sq-lens-/);
 assert.doesNotMatch(css,/requestAnimationFrame|scrollEvent|addEventListener/);
});
