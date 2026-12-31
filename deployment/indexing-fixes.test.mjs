import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs/promises';import path from 'node:path';import os from 'node:os';import {buildSite} from './build-site.mjs';
test('restaurant public pages declare exact canonical URLs; staff and status exclusions remain',async()=>{
 const root=process.cwd();const out=await fs.mkdtemp(path.join(os.tmpdir(),'sq-seo-restaurant-'));
 try{await buildSite(root,'restaurants',out);const index=await fs.readFile(path.join(out,'index.html'),'utf8');assert.equal((index.match(/rel="canonical"/g)||[]).length,1);assert.match(index,/rel="canonical" href="https:\/\/restaurants\.softqira\.com\/"/);
 const demo=await fs.readFile(path.join(out,'whatsapp-agent.html'),'utf8');assert.match(demo,/rel="canonical" href="https:\/\/restaurants\.softqira\.com\/whatsapp-agent"/);assert.match(demo,/name="description"/);
 for(const name of ['management.html','admin.html','order-status.html','whatsapp-owner.html']){const html=await fs.readFile(path.join(out,name),'utf8');assert.match(html,/noindex,nofollow/,name)}
 }finally{await fs.rm(out,{recursive:true,force:true})}
});
test('Bitepilot legal links always resolve from nested routes and old mistaken URLs redirect to actual policies',async()=>{
 const root=process.cwd(),out=await fs.mkdtemp(path.join(os.tmpdir(),'sq-seo-bitepilot-'));
 try{await buildSite(root,'bitepilot',out);const home=await fs.readFile(path.join(out,'index.html'),'utf8');assert.match(home,/rel="canonical" href="https:\/\/bitepilot\.softqira\.com\/"/);
 for(const page of ['privacy','terms','refunds','complaints']){assert.doesNotMatch(home,new RegExp('href=["\']?'+page+'\\.html'));assert.match(home,new RegExp('href=/?'+ '/' +page+'\\.html'));const policy=await fs.readFile(path.join(out,page+'.html'),'utf8');assert.match(policy,new RegExp('rel="canonical" href="https://bitepilot\\.softqira\\.com/'+page+'"'));const redirects=await fs.readFile(path.join(out,'_redirects'),'utf8');assert.ok(redirects.includes('/auth/'+page+'.html /'+page+' 301'))}
 }finally{await fs.rm(out,{recursive:true,force:true})}
});
