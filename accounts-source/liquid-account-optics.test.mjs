import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const read = name => readFile(new URL(name,import.meta.url),'utf8');
test('Accounts uses the same worker-based material with first-paint CSS fallback',async()=>{
 const [html,worker,compat,css,textures]=await Promise.all(['index.html','preview.mjs','liquid-optics.txt','liquid-account.css','liquid-material-textures.css'].map(read));
 assert.match(html,/src="\/liquid-optics\.js\?v=edge1/);
 assert.match(worker,/p==='\/liquid-optics\.js'\?\[optics,'application\/javascript'\]/);
 assert.match(worker,/p==='\/liquid-scene\.svg'\?\[wallpaper,'image\/svg\+xml'\]/);
 assert.match(worker,/\+liquidCss\+'\\n'\+liquidTextures\+'\\n'\+brandStyles/);
 assert.match(compat,/transferControlToOffscreen/);assert.equal(compat,await read('../assets/liquid-refraction.js'));assert.equal(await read('liquid-edge-worker.txt'),await read('../assets/liquid-edge-worker.js'));assert.match(worker,/worker-src 'self'/);assert.match(worker,/p==='\/liquid-edge-worker\.js'/);
 for(const id of ['card','chrome','dock','control']){
  const match=textures.match(new RegExp('--sq-account-lens-'+id+':url\\("data:image/webp;base64,([A-Za-z0-9+/=]+)"\\)'));
  assert.ok(match,'Missing embedded '+id+' lens');
  assert.equal(Buffer.from(match[1],'base64').subarray(0,4).toString(),'RIFF');
 }
 assert.match(css,/\.profile-panel\{\s*background-image:[^;]*var\(--sq-account-lens-card\)/);
 assert.match(css,/\.sq-public-header\{\s*background-image:[^;]*var\(--sq-account-lens-chrome\)/);
 assert.match(css,/nav\.mobile\.sq-public-nav\{\s*background-image:[^;]*var\(--sq-account-lens-dock\)/);
 assert.match(css,/background-clip:padding-box/);
 assert.match(css,/prefers-reduced-transparency/);
 assert.doesNotMatch(css,/sq-acc-local-lens|sq-acc-optical-scene|data-sq-account-optical|data-sq-account-lens/);
});
test('Accounts has no browser-generated application dialogs or dropdowns',async()=>{
 const sources=await Promise.all(['index.html','app-source.mjs','profile-template.mjs'].map(read));
 for(const s of sources)assert.doesNotMatch(s,/<select\b|\b(?:alert|confirm|prompt)\(/);
});
