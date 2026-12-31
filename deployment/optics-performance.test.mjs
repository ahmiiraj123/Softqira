import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs/promises';
test('one shared raster scene, one worker and no main-thread pixel updates',async()=>{
 const js=await fs.readFile('assets/liquid-refraction.js','utf8'),css=await fs.readFile('assets/liquid-public.css','utf8'),build=await fs.readFile('deployment/liquid-public-design.mjs','utf8');
 assert.match(js,/sourceURL=.*\/assets\/liquid-scene.webp/);assert.match(js,/transferControlToOffscreen/);assert.doesNotMatch(js,/putImageData/);
 assert.doesNotMatch(js,/sq-scene-edge-x|sq-scene-edge-y|obj\.images/);
 assert.doesNotMatch(css,/\.sq-scene-edge-[xy].*mask-image/);
 assert.match(build,/preload" href="\/assets\/liquid-scene.webp"/);
 assert.ok((await fs.stat('assets/liquid-scene.webp')).size<150000);
});
