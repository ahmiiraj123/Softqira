import test from 'node:test';
import assert from 'node:assert/strict';
import {profileHTML,validate} from './worker.mjs';
import {designDefaults,structurePresets} from './customization.mjs';

const links=Array.from({length:3},(_,i)=>({id:'00000000-0000-4000-8000-00000000000'+(i+1),title:'Example '+i,url:'https://example.com/'+i,icon:'link',active:true,type:'url'}));
const profile={handle:'test-profile',name:'Test User',bio:'Public profile',theme:1,radius:18,opacity:55,links};
for(const [name,design] of [['legacy',undefined],...Object.entries(structurePresets).map(([name,value])=>[name,{...designDefaults(),...value,structure:name}])]){
 test('public '+name+' rows have full-width anchors and only profile sharing',()=>{
  const html=profileHTML(validate({...profile,design}),true);
  assert.equal((html.match(/<div class="public-link-row"><a /g)||[]).length,3);
  assert.equal((html.match(/ data-share="/g)||[]).length,1);
  assert.ok(!html.includes('share-more'));
  assert.ok(html.includes('data-share-path="/test-profile"'));
  assert.ok(html.includes('data-share-qr="/qr/test-profile.svg"'));
  assert.ok(html.includes('data-community-action="message"'));
  assert.ok(html.includes('data-community-action="subscribe"'));
  for(const l of links)assert.ok(html.includes('href="/go/test-profile/'+l.id+'"'));
  assert.ok(!html.includes('grid-template-columns:1fr auto'));
 });
}
