import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import * as client from './profile-client.mjs';

test('profile dock uses only the verified profile photo, with icon fallback',async()=>{
 const source=await fs.readFile(new URL('./app-source.mjs',import.meta.url),'utf8');
 assert.match(source,/paintDockAvatar\(shell,profile\.photo\)/);
 const icon={hidden:false,setAttribute(k){if(k==='hidden')this.hidden=true},removeAttribute(k){if(k==='hidden')this.hidden=false}};
 let img=null;
 const dock={querySelector(s){return s==='svg'?icon:img},prepend(e){img=e;e.remove=()=>{if(img===e)img=null}},ownerDocument:{createElement(){return {hidden:false,setAttribute(){}}}}};
 const root={querySelector(){return dock}};
 client.paintDockAvatar(root,'data:image/jpeg;base64,AAAA');
 assert.ok(img);assert.equal(img.hidden,true);assert.equal(icon.hidden,false);
 img.onload();assert.equal(img.hidden,false);assert.equal(icon.hidden,true);
 img.onerror();assert.equal(img,null);assert.equal(icon.hidden,false);
 client.paintDockAvatar(root,'https://untrusted.example/image.png');assert.equal(img,null);assert.equal(icon.hidden,false);
 client.paintDockAvatar(root,'data:image/jpeg;base64,AAAA');img.onload();client.paintDockAvatar(root,null);assert.equal(img,null);assert.equal(icon.hidden,false);
});
