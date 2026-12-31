import test from 'node:test';
import assert from 'node:assert/strict';
import worker from './worker.mjs';
globalThis.fetch=async()=>Response.json({locked:false});
const request=path=>worker.fetch(new Request('https://links.softqira.com'+path),{});
test('editing dashboard retains one live preview in a non-scrollable fitted viewport and an opt-in full draft preview',async()=>{
 for(const page of ['appearance','links','settings']){
  const html=await (await request('/dashboard/'+page)).text();
  assert.ok(html.includes('<div class="preview-fit"><div id="preview" class="preview">'));
  assert.equal((html.match(/id="preview"/g)||[]).length,1);
  assert.match(html,/id="copy"/);assert.match(html,/id="view"/);assert.match(html,/id="unpublish"/);
  assert.match(html,/id="expand-preview"/);assert.match(html,/id="full-preview-dialog"/);
 }
});
test('editing preview is sticky, fits without nested scrolling, and appears before controls on phone',async()=>{
 const css=await (await request('/style.css')).text();
 assert.ok(css.includes('.preview-side{position:sticky;top:12px;align-self:start;z-index:3}'));
 assert.ok(css.includes('.preview-fit{max-height:calc(100dvh - 280px);overflow:clip'));
 assert.ok(css.includes('.preview-side{order:-1;top:8px'));
 assert.ok(css.includes('.preview-fit{max-height:32dvh'));
 assert.ok(!css.includes('.preview-scroll{max-height'));
 const js=await (await request('/app.js')).text();
 assert.ok(js.includes('function fitPreview('));
});
