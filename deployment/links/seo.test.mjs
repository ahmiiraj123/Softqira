import test from 'node:test';import assert from 'node:assert/strict';import worker,{handleOK} from './worker.mjs';
const host='https://links.softqira.com';
const paths=['/learn/index','/learn/what-is-link-in-bio','/learn/free-linktree-alternative','/learn/instagram-tiktok-bio-links','/learn/digital-business-card','/learn/business-bio-link'];
globalThis.fetch=async()=>Response.json({locked:false});
const req=(path,method='GET',ua='browser')=>worker.fetch(new Request(host+path,{method,headers:{'user-agent':ua,cookie:'sq_links_metrics=off'}}),{DB:{prepare(){throw Error('SEO must not access user data')}}});
test('indexable editorial pages render without JS or DB, canonical variants, useful internal links, no query reflection',async()=>{
 for(const path of paths){const r=await req(path+'?q=%3Cscript%3Ebadstuff%3C/script%3E');assert.equal(r.status,200,path);const html=await r.text();assert.match(html,new RegExp('rel="canonical" href="'+host+path+'"'));assert.match(html,/<h1>/);assert.doesNotMatch(html,/badstuff|<script src=/);assert.match(html,/application\/ld\+json/);assert.match(html,/href="\/learn\//);assert.equal((await req(path,'HEAD')).status,200);assert.equal(await (await req(path,'HEAD')).text(),'');assert.equal(await (await req(path,'GET','Googlebot')).text(),await (await req(path,'GET','normal')).text());let alias=await req(path+'/');assert.equal(alias.status,301);assert.equal(alias.headers.get('location'),host+path)}
 assert.equal((await req('/learn/unknown')).status,404);
 assert.equal(handleOK('learn'),true,'existing profile handles preserved');
});
test('home visibly links learn content; XML sitemap covers canonical editorial pages but excludes private dashboard and profiles',async()=>{
 const r=await req('/');const html=await r.text();assert.match(html,/<title>Free Link in Bio/);assert.match(html,/href="\/learn\/index"/);assert.match(html,/application\/ld\+json/);const sm=await req('/sitemap.xml');const xml=await sm.text();for(const path of paths)assert.ok(xml.includes(host+path));assert.doesNotMatch(xml,/dashboard|\/go\/|\/api\//);
 const robots=await (await req('/robots.txt')).text();assert.match(robots,/Disallow: \/dashboard/);
 const dash=await req('/dashboard/settings');assert.match(dash.headers.get('x-robots-tag'),/noindex/);assert.doesNotMatch(await dash.text(),/href="\/learn\/index"/);
});
test('brand logo fallback and publisher identity are crawlable without user data',async()=>{
 const response=await req('/favicon.ico','GET','Googlebot-Image');assert.equal(response.status,301);assert.equal(response.headers.get('location'),'https://accounts.softqira.com/brand-favicon.png');
 const html=await (await req('/')).text();assert.match(html,/property="og:site_name" content="Softqira Links"/);assert.match(html,/https:\/\/www\.instagram\.com\/softqira\.ltd\//);
 assert.match(await (await req('/learn/index')).text(),/property="og:site_name" content="Softqira Links"/);
});
