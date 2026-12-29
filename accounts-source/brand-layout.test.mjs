import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {profileMarkup} from './profile-template.mjs';
const load=name=>fs.readFile(new URL(name,import.meta.url),'utf8');
test('Account login uses real Softqira brand with responsive wide two-column shell',async()=>{
 const html=await load('./index.html'), css=await load('./style.css');
 assert.match(html,/<img[^>]+src="\/brand-logo\.png"[^>]*>/);
 assert.doesNotMatch(html,/<span class="logo">S<\/span>/);
 assert.match(html,/class="account-intro"/);
 assert.match(html,/id="account-login"/);
 for(const id of ['title','description','content','status']) assert.ok(html.includes('id="'+id+'"'));
 assert.match(css,/grid-template-columns:[^;}]+minmax\(/);
 assert.match(css,/max-width:1120px/);
});
test('Signed-in markup includes same real logo and keeps profile controls',async()=>{
 const markup=profileMarkup(await load('../profile.html'));
 assert.match(markup,/<img[^>]+src="\/brand-logo\.png"/);
 assert.match(markup,/id="profile-save"/);
 assert.match(markup,/id="profile-header-signout"/);
});
test('Desktop site and signed-in profile use spacious shared layout',async()=>{
 const p=await load('../shared/branding/platform.css'),profile=await load('../assets/profile.css'),worker=await load('./preview.mjs');
 assert.match(p,/max-width:1440px/);
 assert.match(profile,/max-width:1240px/);
 assert.match(profile,/grid-template-columns:[^;}]+minmax\(/);
 assert.doesNotMatch(worker,/body\.account-profile-view main\.profile-main\{width:100%;max-width:850px\}/);
});
test('Account branding follows the main public appearance through its own read-only endpoint',async()=>{
 const src=await load('./preview.mjs'),app=await load('./app-source.mjs');
 assert.match(src,/p==='\/brand-appearance\.json'/);
 assert.match(src,/getPublicBrandAppearance\(/);
 assert.match(app,/applyAccountBrand\(shell\)/);
 assert.match(app,/loadAccountBrand\(\)/);
});
test('Unsafe custom media and colours are excluded from account branding',async()=>{
 const {sanitizeBrandAppearance}=await import('./brand-appearance.mjs');
 assert.deepEqual(sanitizeBrandAppearance({name:'Updated',logo:'javascript:alert(1)',accent:'red',secondary:'#123456',password:'private'}),{name:'Updated',secondary:'#123456'});
 assert.equal(sanitizeBrandAppearance({logo:'data:image/png;base64,AAA='}).logo,'data:image/png;base64,AAA=');
 assert.equal(sanitizeBrandAppearance({logo:'https://evil.example/logo.png'}).logo,undefined);
});
