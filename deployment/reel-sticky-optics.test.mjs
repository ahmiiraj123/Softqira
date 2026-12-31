import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs/promises';
test('sticky reel preview owns its moving refraction and masks text underneath',async()=>{
 const js=await fs.readFile('assets/liquid-refraction.js','utf8'),css=await fs.readFile('assets/liquid-edge.css','utf8'),html=await fs.readFile('tools/reel/intro.html','utf8');
 const chrome=js.match(/const chrome='([^']+)'/)?.[1];
 assert.ok(chrome.split(',').includes('.sq-reel-editor .stage'),'normal and fullscreen preview must own one bound optical layer');
 assert.match(css,/body\.sq-reel-editor[^{}]*\.stage:not\(\.full-preview\)\[data-sq-edge-chrome\]\{[^}]*background:linear-gradient\(145deg,#f2f8fc,#dcebf5\)!important/);
 assert.match(css,/\.stage:not\(\.full-preview\)::before\{content:none!important\}/);
 assert.match(html,/liquid-edge\.css\?v=edge2/);
 assert.match(html,/liquid-refraction\.js\?v=edge2/);
 assert.equal((html.match(/id="c"/g)||[]).length,1);
});
