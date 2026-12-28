import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {buildSite} from './build-site.mjs';
import {products,productRoute} from './product-catalog.mjs';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const origin='https://www.softqira.com';
const canonicalRoutes=new Map([
 ['index.html','/'],
 ['apps.html','/apps'],
 ['portfolio.html','/portfolio'],
 ['about.html','/about'],
 ['privacy.html','/privacy'],
 ['tools/index.html','/tools/'],
 ['tools/reel/index.html','/tools/reel/'],
]);
for(const p of Object.values(products))canonicalRoutes.set('products/'+p.key+'/index.html',productRoute(p));
const attr=(html,key,value)=>Array.from(html.matchAll(/<meta\b[^>]*>/gi)).filter(([tag])=>tag.includes(`${key}="${value}"`));
const content=tag=>tag.match(/content="([^"]*)"/i)?.[1];

test('production output exposes only intended canonical sitemap pages with unique SEO and factual structured data',async()=>{
 const tmp=await fs.mkdtemp(path.join(os.tmpdir(),'sq-seo-'));
 try{
  const out=await buildSite(root,'main',path.join(tmp,'main'));
  const sitemap=await fs.readFile(path.join(out,'sitemap.xml'),'utf8');
  const urls=[...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]);
  assert.equal(new Set(urls).size,urls.length);
  assert.deepEqual([...urls].sort(),[...canonicalRoutes.values()].map(route=>origin+route).sort());
  const titles=new Set(),descriptions=new Set();
  for(const [file,route] of canonicalRoutes){
   const html=await fs.readFile(path.join(out,file),'utf8'),head=html.match(/<head\b[^>]*>([\s\S]*?)<\/head>/i)?.[1];
   assert.ok(head,file);
   const title=[...head.matchAll(/<title>([^<]+)<\/title>/gi)];
   assert.equal(title.length,1,file);titles.add(title[0][1]);
   assert.equal(attr(head,'name','description').length,1,file);
   descriptions.add(content(attr(head,'name','description')[0][0]));
   assert.equal((head.match(/rel="canonical"/gi)||[]).length,1,file);
   assert.ok(head.includes(`rel="canonical" href="${origin+route}"`),file);
   assert.equal(content(attr(head,'property','og:url')[0]?.[0]||''),origin+route,file);
   assert.equal(content(attr(head,'property','og:image')[0]?.[0]||''),origin+'/assets/seo-social.png',file);
   assert.equal(content(attr(head,'name','twitter:card')[0]?.[0]||''),'summary_large_image',file);
   assert.equal(content(attr(head,'name','robots')[0]?.[0]||''),'index, follow, max-image-preview:large',file);
   const ld=JSON.parse(head.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/i)[1]);
   assert.equal(ld['@context'],'https://schema.org',file);
   assert.ok(ld['@graph'].some(n=>n.url===origin+route),file);
   assert.doesNotMatch(JSON.stringify(ld),/"(?:aggregateRating|review|priceRating|postalAddress|telephone)"/);
  }
  assert.equal(titles.size,canonicalRoutes.size);
  assert.equal(descriptions.size,canonicalRoutes.size);
  const robots=await fs.readFile(path.join(out,'robots.txt'),'utf8');
  assert.match(robots,/Sitemap: https:\/\/www\.softqira\.com\/sitemap\.xml/);
  assert.doesNotMatch(robots,/Disallow:/i);
  const redirects=await fs.readFile(path.join(out,'_redirects'),'utf8');
  assert.doesNotMatch(redirects,/^\/about(?:\.html|\/)?\s/m);
  for(const file of ['profile.html','central-login.html','tools/reel/intro.html']){
   const html=await fs.readFile(path.join(out,file),'utf8');
   assert.match(html,/<meta name="robots" content="noindex,nofollow"/i,file);
  }
  const headers=await fs.readFile(path.join(out,'_headers'),'utf8');
  for(const route of ['/profile','/central-login','/tools/reel/intro']){
   const entry=headers.split(/\n(?=\/)/).find(x=>x.startsWith(route+'\n'));
   assert.match(entry||'',/X-Robots-Tag: noindex, nofollow/,route);
  }
  const social=await fs.readFile(path.join(out,'assets/seo-social.png'));assert.equal(social.subarray(1,4).toString(),'PNG');assert.equal(social.readUInt32BE(16),1200);assert.equal(social.readUInt32BE(20),630);
  const qr=await buildSite(root,'qrcode',path.join(tmp,'qrcode'));
  assert.match(await fs.readFile(path.join(qr,'sitemap.xml'),'utf8'),/<loc>https:\/\/qrcode\.softqira\.com\/<\/loc>/);
  assert.match(await fs.readFile(path.join(qr,'robots.txt'),'utf8'),/Sitemap: https:\/\/qrcode\.softqira\.com\/sitemap\.xml/);
  const qrPage=await fs.readFile(path.join(qr,'index.html'),'utf8');
  assert.match(qrPage,/rel="canonical" href="https:\/\/qrcode\.softqira\.com\//);
  assert.doesNotMatch(sitemap,/qrcode\.softqira\.com/);
 }finally{await fs.rm(tmp,{recursive:true,force:true})}
});
