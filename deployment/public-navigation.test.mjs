import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import vm from 'node:vm';
import path from 'node:path';
const canonical='https://www.softqira.com',expected={home:canonical+'/',tools:canonical+'/tools/',apps:canonical+'/apps',portfolio:canonical+'/portfolio',about:canonical+'/about'};
const publicPages=['index.html','apps.html','portfolio.html','about.html','privacy.html','profile.html','central-login.html','tools/index.html','tools/reel/index.html'];
test('all public page desktop and mobile navigation have the five real destinations appropriate to each layout, without an Admin navigation item',async()=>{
 for(const f of publicPages){
 const text=await fs.readFile(f,'utf8');
 for(const label of ['Main navigation','Mobile navigation']){
   const nav=text.match(new RegExp('<nav[^>]*aria-label="'+label+'"[^>]*>[\\s\\S]*?<\\/nav>'))?.[0];assert.ok(nav,f+' '+label);
   const links=Array.from(nav.matchAll(/<a\b([^>]*)>/g),m=>m[1]);
   const destinations=label==='Mobile navigation'?{home:expected.home,tools:expected.tools,apps:expected.apps,portfolio:expected.portfolio,profile:'https://accounts.softqira.com/'}:expected;
   for(const [key,href] of Object.entries(destinations))assert.ok(links.some(a=>a.includes('data-site-nav="'+key+'"')&&a.includes('href="'+href+'"')),f+' '+label+' '+key);
   assert.equal(links.filter(a=>a.includes('data-site-nav=')).length,5,f+' '+label);
   assert.ok(!links.some(a=>a.includes('data-owner-nav')||a.includes('https://admin.softqira.com/')),f+' '+label+' Admin belongs only in profile');
 }
 }
});
test('all admin headers retain admin separation and provide a direct Back to Home link',async()=>{
 const admin=['admin.html',...(await fs.readdir('categories/subdomains/admin')).filter(f=>f.endsWith('.html')).map(f=>path.join('categories/subdomains/admin',f))];
 for(const f of admin){const html=await fs.readFile(f,'utf8');const h=html.match(/<header\b[\s\S]*?<\/header>/)?.[0];assert.ok(h,f);assert.match(h,/href="https:\/\/www\.softqira\.com\/"[^>]*>Back to Home<\/a>/);assert.match(h,/id="account"/);assert.doesNotMatch(h,/data-site-nav=/);}
});
test('route-based active selection handles direct reload, profile, and About hash/aliases',async()=>{
 const src=await fs.readFile('shared/auth/platform.js','utf8');const start=src.indexOf('function publicNavRoute('),end=src.indexOf('function updatePublicNav(',start);assert.ok(start>=0&&end>start);
 const c={};vm.runInNewContext(src.slice(start,end)+'\nthis.route=publicNavRoute;',c);
 for(const [pathname,hash,origin,result] of [['/','',canonical,'home'],['/tools/','',canonical,'tools'],['/tools/reel','',canonical,'tools'],['/apps.html','',canonical,'apps'],['/products/table/','',canonical,'apps'],['/portfolio','#services',canonical,'about'],['/portfolio.html','#about',canonical,'about'],['/portfolio','#founder',canonical,'about'],['/categories/','',canonical,'categories'],['/categories/page/2/','',canonical,'categories'],['/about','',canonical,'about'],['/about.html','',canonical,'about'],['/profile','',canonical,'profile'],['/central-login','',canonical,null],['/','', 'https://tools.softqira.com','tools'],['/Softqira/apps.html','','https://ahmiiraj123.github.io','apps']])assert.equal(c.route(pathname,hash,origin),result,pathname+hash);
 assert.match(src,/addEventListener\('hashchange',updatePublicNav\)/);
 assert.match(src,/querySelectorAll\('\[data-owner-nav\]'\)/);
});
test('branding favicon upload/remove controls and field-specific patch preserve current logo',async()=>{
 for(const f of ['admin.html','categories/subdomains/admin/index.html','categories/subdomains/admin/admin.html','categories/subdomains/admin/tools-admin.html']){const s=await fs.readFile(f,'utf8');assert.match(s,/name="favicon" type="hidden"/);assert.match(s,/id="favicon-upload" type="file"/);assert.match(s,/id="favicon-preview"/);assert.match(s,/id="favicon-remove"/);}
 const src=await fs.readFile('categories/subdomains/admin/assets/admin.js','utf8');const start=src.indexOf('function brandingPayload('),end=src.indexOf('function renderFaviconPreview(',start);assert.ok(start>=0&&end>start);
 const ctx={};vm.runInNewContext(src.slice(start,end)+'\nthis.payload=brandingPayload;',ctx);
 const base={logo:'original-logo',favicon:'original-icon'};
 const onlyIcon=ctx.payload({name:'Softqira',logo:base.logo,favicon:'new-icon'},base);assert.equal(onlyIcon.logo,undefined);assert.equal(onlyIcon.favicon,'new-icon');
 const remove=ctx.payload({name:'Softqira',logo:base.logo,favicon:''},base);assert.equal(remove.logo,undefined);assert.equal(remove.favicon,null);
 const onlyLogo=ctx.payload({name:'Softqira',logo:'new-logo',favicon:base.favicon},base);assert.equal(onlyLogo.logo,'new-logo');assert.equal(onlyLogo.favicon,undefined);
});
test('favicon accepts only bounded PNG data, not external tracking URLs',async()=>{
 const src=await fs.readFile('shared/auth/platform.js','utf8');const start=src.indexOf('function validBrandFavicon('),end=src.indexOf('function applyFavicon(',start);assert.ok(start>=0&&end>start);
 const ctx={atob};vm.runInNewContext(src.slice(start,end)+'\nthis.valid=validBrandFavicon;',ctx);
 const png='data:image/png;base64,'+Buffer.from([137,80,78,71,13,10,26,10,0,0,0,0]).toString('base64');assert.equal(ctx.valid(png),png);
 for(const raw of [null,'https://other.example/icon.png','data:image/png;base64,YQ==','data:image/jpeg;base64,YQ==','data:image/png;base64,'+'A'.repeat(40000)])assert.equal(ctx.valid(raw),null);
});

test('only the verified admin sees dedicated profile administration card',async()=>{
 const html=await fs.readFile('profile.html','utf8'),js=await fs.readFile('assets/profile.js','utf8');
 assert.ok(html.includes('id="profile-admin-panel" hidden'));
 assert.ok(html.includes('id="profile-admin-link" href="https://admin.softqira.com/"'));
 assert.ok(js.includes(" $('profile-admin-panel').hidden=S.user?.role!=='admin'".trim()));
});
