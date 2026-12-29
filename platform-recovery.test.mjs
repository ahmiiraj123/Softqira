import test from 'node:test';import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {projectAccess,publicAppearance,publicFavicon} from './platform-recovery.mjs';
const h='https://hisab.softqira.com/';
const open={id:'hisab',url:h,deleted:false,status:null,exact_status:null};
const check=rows=>projectAccess(async(sql,args)=>{assert.match(sql,/FROM sq_cms c LEFT JOIN sq_items/);assert.deepEqual(args,['hisab',h.slice(0,-1),h,'project:hisab']);return {rows}},'hisab');
test('actual known subdomain default open, exact aliases supported; hidden, locked and deleted deny',async()=>{
 assert.deepEqual(await check([open]),{status:200,locked:false});
 for(const row of [{...open,status:'locked'},{...open,status:'hidden'},{...open,deleted:true},{...open,exact_status:'locked'}])assert.deepEqual(await check([row]),{status:200,locked:true});
 assert.deepEqual(await check([open,{...open,id:'alias',status:'locked'}]),{status:200,locked:true});
 assert.deepEqual(await check([]),{status:404,locked:true});
 assert.deepEqual(await check([{...open,url:'https://other.example/'}]),{status:404,locked:true});
 assert.deepEqual(await projectAccess(async()=>{throw Error('db unavailable')},'hisab'),{status:503,locked:true});
 assert.deepEqual(await projectAccess(()=>assert.fail('must not query'),'../hisab'),{status:404,locked:true});
 assert.deepEqual(await projectAccess(()=>assert.fail('must not query'),'admin'),{status:404,locked:true});
});
test('appearance uses strict allowlist and favicon serves bounded PNG only',()=>{
 const out=publicAppearance({name:'Softqira',logo:'invalid',accent:'bad',favicon:'secret',token:'hidden',logoWidth:40,logoHeight:38},()=>{throw Error()});
 assert.equal(out.name,'Softqira');assert.equal(out.logo,'');assert.equal(out.logoWidth,40);assert.equal(out.logoHeight,38);assert.equal(out.accent,'#72e8ff');assert.ok(!('favicon' in out));assert.ok(!('token' in out));
 const blank=publicFavicon(null);assert.deepEqual([...blank.subarray(0,8)],[137,80,78,71,13,10,26,10]);
 for(const bad of ['https://bad.example/', 'data:image/svg+xml;base64,PHN2Zy8+', 'data:image/png;base64,abc=', 'data:image/png;base64,'+'x'.repeat(120000)]) assert.ok(publicFavicon(bad).equals(blank));
 assert.ok(publicFavicon('data:image/png;base64,'+blank.toString('base64')).equals(blank));
});
test('server mounts required public read endpoints before export',async()=>{
 const s=await fs.readFile('server.mjs','utf8');for(const p of ['/api/project-access/:slug','/api/branding/appearance','/api/favicon'])assert.ok(s.includes(p),p);
 assert.match(s,/content-type':'image\/png'/i);
});
