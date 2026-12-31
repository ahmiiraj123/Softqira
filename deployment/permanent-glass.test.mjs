import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs/promises';
test('glass starts in the render-blocking stylesheet, no viewport-bound painting or scroll fade',async()=>{
 const css=await fs.readFile('assets/liquid-public.css','utf8'),material=await fs.readFile('assets/liquid-material-textures.css','utf8'),build=await fs.readFile('deployment/liquid-public-design.mjs','utf8'),js=await fs.readFile('assets/liquid-refraction.js','utf8');
 assert.match(build,/rel="stylesheet" href="\/assets\/liquid-material-textures.css\?v=1"/);
 for(const n of ['card','panel','chrome','dock','button','icon'])assert.match(material,new RegExp('--sq-lens-'+n+':url\\("data:image/webp;base64,'));
 assert.match(css,/header[^\n]*\{[^}]*var\(--sq-lens-chrome\)/s);
 assert.doesNotMatch(css,/\[data-sq-optical-moving\][^\n]*opacity/);
 assert.doesNotMatch(js,/requestAnimationFrame|addEventListener\('scroll'|createElement\('canvas'|IntersectionObserver/);
 assert.match(js,/mode:'permanent'/);
});
