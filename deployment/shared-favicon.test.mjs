import test from 'node:test';import assert from 'node:assert/strict';import {sharedFaviconHTML,usesSharedBrand} from '../shared/branding/favicon.mjs';
test('shared pages use the verified local official PNG from initial HTML, without broken endpoint',()=>{const html='<html><head><link rel="icon" href="old.svg"><link rel="apple-touch-icon" href="app.png"><meta http-equiv="Content-Security-Policy" content="default-src \'self\'; img-src \'self\' data:"><title>Test</title></head></html>';const h=sharedFaviconHTML(html);assert.match(h,/href="\/assets\/softqira-favicon\.png\?v=brand3"/);assert.doesNotMatch(h,/api\/favicon/);assert.doesNotMatch(h,/old\.svg/);assert.match(h,/apple-touch-icon/);assert.match(h,/img-src \'self\' data: https:\/\/br-sweet-art/);assert.equal(sharedFaviconHTML(h),h)});
test('independent is default; only explicit shared mode gets central icon',()=>{assert.equal(usesSharedBrand('main',{}),true);assert.equal(usesSharedBrand('admin',{}),true);assert.equal(usesSharedBrand('hisab',{accountModes:{hisab:'shared'}}),true);assert.equal(usesSharedBrand('barberz',{accountModes:{barberz:'independent'}}),false);assert.equal(usesSharedBrand('future',{}),false)});
test('public favicon runtime retains verified local first paint on unavailable remote and refreshes only after image loads',async()=>{
 const {readFile}=await import('node:fs/promises'),vm=await import('node:vm');const src=await readFile('shared/auth/platform.js','utf8');
 const part=src.slice(src.indexOf('function validBrandFavicon('),src.indexOf('async function applyBrand('));let pending;
 const link={href:'',setAttribute(){}};const context={URL,atob,base:new URL('https://www.softqira.com/'),API:'https://brand.example',document:{querySelector:()=>link,querySelectorAll:()=>[link]},Image:class{constructor(){pending=this}},el:()=>link};
 vm.runInNewContext(part+';applyFavicon(undefined);',context);
 assert.equal(link.href,'https://www.softqira.com/assets/softqira-favicon.png?v=brand3');
 assert.equal(pending.src,'https://brand.example/api/favicon');
 pending.naturalWidth=1;pending.naturalHeight=1;pending.onload();assert.equal(link.href,'https://www.softqira.com/assets/softqira-favicon.png?v=brand3');
 pending.naturalWidth=64;pending.naturalHeight=64;pending.onload();assert.equal(link.href,'https://brand.example/api/favicon');
});
