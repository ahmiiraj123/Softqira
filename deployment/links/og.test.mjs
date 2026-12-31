import test from 'node:test';
import assert from 'node:assert/strict';
import {inflateSync} from 'node:zlib';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import worker,{validate,profileHTML,handleOK} from './worker.mjs';
import {ogMetadata,ogVersion,ogURL,renderOG} from './og-card.mjs';
const photo='data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRgyIRwhMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wAARCABAAEADASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwDjaKKK8I/VgooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigD//Z';
const p=validate({handle:'creative-pro',name:'Maya <test>',bio:'Share work & ideas',photo,theme:1,radius:18,opacity:55,links:[{id:'00000000-0000-4000-8000-000000000003',title:'Site',url:'https://example.com/',icon:'link',active:true}]});
const d=await renderOG(p);
function decodePNG(b){assert.deepEqual([...b.slice(0,8)],[137,80,78,71,13,10,26,10]);const v=new DataView(b.buffer,b.byteOffset,b.byteLength);assert.equal(v.getUint32(16),1200);assert.equal(v.getUint32(20),630);let offset=8,idat=[];while(offset<b.length){const n=v.getUint32(offset),type=String.fromCharCode(...b.slice(offset+4,offset+8));if(type==='IDAT')idat.push(Buffer.from(b.slice(offset+8,offset+8+n)));offset+=12+n}return inflateSync(Buffer.concat(idat))}
test('public metadata uses escaped text and absolute versioned raster image',()=>{const html=profileHTML(p);assert.match(html,/property="og:title" content="Maya &lt;test&gt; · Softqira Links"/);assert.match(html,/property="og:description" content="Share work &amp; ideas"/);assert.match(html,/twitter:card" content="summary_large_image"/);assert.match(html,/og:image:width" content="1200"/);assert.match(html,/og:image:height" content="630"/);assert.ok(html.includes(ogURL(p)));assert.notEqual(ogVersion(p),ogVersion({...p,bio:'Updated'}));assert.notEqual(ogVersion(p),ogVersion({...p,links:[{...p.links[0],title:'Updated'}]}));assert.equal(handleOK('og'),false);assert.doesNotMatch(ogMetadata({...p,email:'private@example.invalid'}),/private@example.invalid/)});
test('raster is 1200×630 PNG and includes the actual photo',()=>{const raw=decodePNG(d);assert.equal(raw.length,(1200*4+1)*630);const i=308*(1200*4+1)+1+240*4;assert.ok(raw[i]>180&&raw[i+1]<70&&raw[i+2]<70,Array.from(raw.subarray(i,i+4)).join(','))});
test('invalid photos fall back to initials and no external calls are made',async()=>{const out=await renderOG({...p,photo:'https://private.invalid/avatar.jpg'});const raw=decodePNG(out);const i=308*(1200*4+1)+1+240*4;assert.ok(raw[i+1]>70);assert.notDeepEqual(out,d)});
test('signed-out crawlers get current image only for a published and unlocked profile',async()=>{
 const db=new DatabaseSync(':memory:');db.exec(readFileSync(new URL('./schema.sql',import.meta.url),'utf8'));db.exec(readFileSync(new URL('./community-schema.sql',import.meta.url),'utf8'));db.prepare("INSERT INTO profiles(owner,handle,payload,published) VALUES(?,?,?,1)").run('owner',p.handle,JSON.stringify(p));
 const env={DB:{prepare(sql){return {bind(...args){return {first:async()=>db.prepare(sql).get(...args)||null,all:async()=>({results:db.prepare(sql).all(...args)}),run:async()=>db.prepare(sql).run(...args)}}}}}};let locked=false;
 const original=globalThis.fetch;globalThis.fetch=async(url)=>{assert.match(url,/project-access\/links/);return Response.json({locked})};
 try{const url=ogURL(p),req=method=>new Request(url,{method,headers:{'User-Agent':'facebookexternalhit/1.1'}});
 const html=await worker.fetch(new Request('https://links.softqira.com/'+p.handle,{headers:{'User-Agent':'Twitterbot'}}),env);assert.equal(html.status,200);assert.ok((await html.text()).includes(url));
 const head=await worker.fetch(req('HEAD'),env);assert.equal(head.status,200);assert.equal(head.headers.get('content-type'),'image/png');
 const res=await worker.fetch(req('GET'),env);assert.equal(res.status,200);assert.equal(res.headers.get('content-type'),'image/png');decodePNG(new Uint8Array(await res.arrayBuffer()));
 const stale=await worker.fetch(new Request('https://links.softqira.com/og/'+p.handle+'/v1-0000000000000000.png'),env);assert.equal(stale.status,302);assert.equal(stale.headers.get('location'),url);
 locked=true;assert.equal((await worker.fetch(req('GET'),env)).status,503);locked=false;
 db.prepare('UPDATE profiles SET published=0 WHERE handle=?').run(p.handle);assert.equal((await worker.fetch(req('GET'),env)).status,404);
 }finally{globalThis.fetch=original;db.close()}
});
