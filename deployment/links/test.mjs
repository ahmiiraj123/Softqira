import assert from 'node:assert/strict';
import {validate,handleOK,safeUrl,profileHTML} from './worker.mjs';
let p={handle:'test-creator',name:'Test <script>',bio:'"<img>',theme:0,radius:15,opacity:35,links:[{id:'00000000-0000-4000-8000-000000000001',title:'Example',url:'https://example.com',icon:'link',active:true}]};
assert.ok(validate(p));assert.equal(handleOK('admin'),false);assert.equal(safeUrl('javascript:alert(1)'),null);assert.equal(validate({...p,links:[...p.links,...p.links]}),null);assert.ok(profileHTML(validate(p)).includes('Test &lt;script&gt;'));assert.ok(!profileHTML(validate(p)).includes('<img>'));console.log('6 validation and encoding checks passed');
