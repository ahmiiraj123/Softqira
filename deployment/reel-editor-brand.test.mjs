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
 assert.match(source,/src="\.\.\/assets\/reel-editor\.js"/);
 assert.match(source,/src="\.\.\/assets\/reel-gate\.js"/);
 assert.match(source,/href="index\.html"/);
 assert.match(source,/href="#form"/);
 assert.match(source,/Your photo stays on your device/);
});
