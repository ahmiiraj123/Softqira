import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const read = name => readFile(new URL(name,import.meta.url),'utf8');
test('Accounts optics runs independently of account state, with its local artwork and graceful fallback',async()=>{
 const [html,worker,script,css]=await Promise.all(['index.html','preview.mjs','liquid-optics.txt','liquid-account.css'].map(read));
 assert.match(html,/src="\/liquid-optics\.js\?v=glass4"/);
 assert.match(worker,/p==='\/liquid-optics\.js'\?\[optics,'application\/javascript'\]/);
 assert.match(worker,/p==='\/liquid-scene\.svg'\?\[wallpaper,'image\/svg\+xml'\]/);
 assert.match(script,/getContext\('webgl'/);
 assert.match(script,/powerPreference:'low-power'/);
 assert.match(script,/getBoundingClientRect/);
 assert.match(script,/prefers-reduced-transparency/);
 assert.match(script,/art\.src='\/liquid-scene\.svg\?v=glass4'/);
 assert.doesNotMatch(script,/\bfetch\(|\.value\b|localStorage|sessionStorage|document\.cookie|toDataURL/);
 assert.match(css,/body\[data-sq-account-optical="gpu"\]/);
 assert.doesNotMatch(script,/document\.body\.prepend\(canvas\)/);
 assert.doesNotMatch(css,/\.sq-acc-optical-scene\s*\{/);
 assert.match(script,/host\.prepend\(lens\)/);
 assert.match(script,/drawImage\(renderer,0,0\)/);
 assert.match(script,/setTimeout\(renderSettled,QUIET_MS\)/);
 assert.doesNotMatch(script,/requestAnimationFrame|getImageData|readPixels/);
 assert.match(css,/\.sq-acc-local-lens\{position:absolute/);
 assert.match(css,/body:not\(\[data-sq-account-optical="gpu"\]\) \.sq-acc-local-lens/);
});
test('Accounts has no browser-generated application dialogs or dropdowns',async()=>{
 const sources=await Promise.all(['index.html','app-source.mjs','profile-template.mjs'].map(read));
 for(const s of sources)assert.doesNotMatch(s,/<select\b|\b(?:alert|confirm|prompt)\(/);
});
