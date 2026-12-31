import test from 'node:test';
import assert from 'node:assert/strict';
import worker from './worker.mjs';
globalThis.fetch=async()=>Response.json({locked:false});
const request=path=>worker.fetch(new Request('https://links.softqira.com'+path),{});
test('editing dashboard retains one live preview in a scrollable viewport, leaving all preview actions available',async()=>{
 for(const page of ['appearance','links','settings']){
  const html=await (await request('/dashboard/'+page)).text();
  assert.match(html,/<div class="preview-scroll"><div id="preview" class="preview">/);
  assert.equal((html.match(/id="preview"/g)||[]).length,1);
  assert.match(html,/id="copy"/);assert.match(html,/id="view"/);assert.match(html,/id="unpublish"/);
 }
});
test('editing preview is sticky, height-bounded, and appears before controls on phone',async()=>{
 const css=await (await request('/style.css')).text();
 assert.match(css,/\.preview-side\{position:sticky;top:12px;align-self:start;z-index:3\}/);
 assert.match(css,/\.preview-scroll\{max-height:calc\(100dvh - 280px\);overflow:auto/);
 assert.match(css,/@media\(max-width:760px\)\{[^}]*\.preview-side\{order:-1;top:8px/);
 assert.match(css,/\.preview-scroll\{max-height:32dvh/);
});
