import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs/promises';
test('public shells preload the actual optical source; they never load a baked card texture',async()=>{
 const css=await fs.readFile('assets/liquid-public.css','utf8'),build=await fs.readFile('deployment/liquid-public-design.mjs','utf8'),js=await fs.readFile('assets/liquid-refraction.js','utf8');
 assert.match(build,/rel="preload" href="\/assets\/liquid-scene.svg" as="image"/);
 assert.doesNotMatch(build,/liquid-material-textures.css/);
 assert.match(js,/image\.src='\/assets\/liquid-scene.svg'/);
 assert.match(js,/cx\+\(bx-cx\)\*mx-r\.left/);
 assert.match(js,/cy\+\(by-cy\)\*my-r\.top/);
 assert.match(js,/translate3d/);
 assert.match(css,/\.sq-scene-edge-x\{[^}]*mask-image/);
 assert.match(css,/\.sq-scene-edge-y\{[^}]*mask-image/);
 assert.doesNotMatch(js,/getImageData|putImageData|toDataURL|createElement\('canvas'\)|scrollend/);
 assert.match(js,/mode:'live-scene'/);
});
test('bottom sheet and chrome use actual optical source and retain native backdrop filtering',async()=>{
 const css=await fs.readFile('assets/liquid-public.css','utf8'),js=await fs.readFile('assets/liquid-refraction.js','utf8'),publicJs=await fs.readFile('assets/liquid-public.js','utf8');
 assert.match(js,/const chrome='[^']*header\.sq-public-header[^']*nav\.mobile\.sq-public-nav[^']*\.sq-l-detail/);
 assert.match(css,/\.sq-l-detail[^\n]*backdrop-filter:blur\(12px\)/);
 assert.match(publicJs,/SoftqiraRefraction\?\.frame\?\.\(\)/);
 assert.doesNotMatch(js,/data-sq-optical-moving|settleTimer/);
});
