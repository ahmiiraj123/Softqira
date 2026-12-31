import test from 'node:test';import assert from 'node:assert/strict';import worker,{profileHTML} from './worker.mjs';
const req=path=>new Request('https://links.softqira.com'+path);
globalThis.fetch=async()=>Response.json({locked:false});
test('Links home and settings include shared product discovery without adding to public creator pages',async()=>{
 for(const p of ['/','/dashboard/settings']){const r=await worker.fetch(req(p),{});assert.equal(r.status,200);const html=await r.text();assert.match(html,/id="sq-product-discovery"/);assert.match(html,/data-exclude="links"/);assert.match(r.headers.get('content-security-policy'),/https:\/\/www\.softqira\.com\/api\/discover-products/)}
 const pub=profileHTML({name:'Example',handle:'example',bio:'',avatar:null,links:[],theme:0,radius:18,opacity:55},false);assert.doesNotMatch(pub,/id="sq-product-discovery"/);
 const js=await worker.fetch(req('/sq-discovery.js?v=1'),{});assert.equal(js.status,200);assert.match(js.headers.get('content-type'),/javascript/);const script=await js.text();assert.doesNotThrow(()=>new Function(script));
});
