import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import vm from 'node:vm';
const routes=['overview','apps','deployments','tools','projects','reels','services','branding','pages','ads','users','activity'];
const controls=['account','admin-message','admin-content','stats','admin-app-directory','hosting-message','admin-hosting-projects','admin-hosting-jobs','admin-tools','admin-projects','admin-reels','add-service','admin-services','branding-form','logo-upload','favicon-upload','favicon-remove','admin-pages','ad-form','admin-ads','adcode-form','adcode-list','add-user','admin-users','admin-invites','admin-audit','admin-search','admin-menu-toggle','overview-hosting-counts','overview-recent-activity'];
test('redesigned main admin documents maintain all real controls, sidebar, role-hidden content and direct back link',async()=>{
 for(const file of ['index.html','admin.html','tools-admin.html']){const html=await fs.readFile('categories/subdomains/admin/'+file,'utf8');assert.match(html,/class="sq-admin-page"/);assert.match(html,/id="admin-content" hidden/);assert.match(html,/id="admin-sidebar"/);assert.match(html,/aria-controls="admin-sidebar"/);assert.match(html,/aria-expanded="false"/);assert.match(html,/href="https:\/\/www\.softqira\.com\/"[^>]*>Back to Home/);for(const id of controls)assert.equal((html.match(new RegExp('id="'+id+'"','g'))||[]).length,1,file+' '+id);for(const k of routes){assert.match(html,new RegExp('data-admin-route="'+k+'"'));assert.match(html,new RegExp('data-admin-view="'+k+'"'));}assert.match(html,/Lock blocks direct access to Softqira-hosted app pages/);assert.match(html,/Hidden removes the app from public listings/);assert.doesNotMatch(html,/id="(?:hosting-form|scan-folders|add-tool|add-project|add-reel)"/);}
});
test('focused admin styles stay scoped and mobile sidebar takes non-overlay accessible state',async()=>{
 const css=await fs.readFile('categories/subdomains/admin/assets/admin-hub.css','utf8');assert.match(css,/body\.sq-admin-page/);assert.match(css,/max-width:900px/);assert.match(css,/\.admin-nav\[data-open="false"\]/);assert.match(css,/prefers-reduced-motion/);assert.match(css,/focus-visible/);
 const js=await fs.readFile('categories/subdomains/admin/assets/admin.js','utf8');assert.match(js,/setAdminMenu/);assert.match(js,/setAttribute\('aria-expanded'/);assert.match(js,/setAttribute\('aria-current','page'\)/);assert.match(js,/e.key==='Escape'/);assert.match(js,/u.role!=='admin'/);
});
test('overview hosting and status badges are read-only facts from current response',async()=>{
 const src=await fs.readFile('categories/subdomains/admin/assets/admin.js','utf8');const i=src.indexOf('function statusTone('),j=src.indexOf('function statusPill(',i);assert.ok(i>=0&&j>i);
 const ctx={};vm.runInNewContext(src.slice(i,j)+'\nthis.tone=statusTone',ctx);
 for(const [value,expected] of [['active','good'],['success','good'],['pending','warning'],['blocked','bad'],['failed','bad'],['skipped','neutral'],['hidden','neutral'],['unknown','neutral']])assert.equal(ctx.tone(value),expected);
 assert.match(src,/renderHostingOverview\(h\)/);assert.match(src,/renderOverviewActivity\(c.audit\)/);assert.match(src,/hosting\.length/);assert.match(src,/j.status==='active'/);
});
test('admin branding size controls and canonical database favicon are present',async()=>{
 for(const f of ['index.html','admin.html','tools-admin.html','hisaab-admin.html','kamyti-admin.html']){const s=await fs.readFile('categories/subdomains/admin/'+f,'utf8');assert.equal((s.match(/data-sq-brand-favicon="true"/g)||[]).length,1);assert.match(s,/href="https:\/\/br-sweet-art-bhqxcw1e-platform\.compute\.c-10\.eu-central-1\.aws\.neon\.tech\/api\/favicon"/);if(s.includes('id="branding-form"')){assert.match(s,/name="logoWidth"[^>]*min="24"[^>]*max="200"/);assert.match(s,/name="logoHeight"[^>]*min="16"[^>]*max="80"/);assert.match(s,/name="faviconSize"[^>]*>[\s\S]*?<option value="32">[\s\S]*?<option value="64"[^>]*>[\s\S]*?<option value="128">/)}}
 const src=await fs.readFile('categories/subdomains/admin/assets/admin.js','utf8');
 const i=src.indexOf('function brandingPayload('),j=src.indexOf('function renderFaviconPreview(',i);const ctx={};vm.runInNewContext(src.slice(i,j)+'\nthis.payload=brandingPayload',ctx);
 const p=ctx.payload({logo:'old',favicon:'old-icon',logoWidth:'160',logoHeight:'52',faviconSize:'128'},{logo:'old',favicon:'old-icon'});assert.equal(p.logoWidth,160);assert.equal(p.logoHeight,52);assert.equal(p.faviconSize,128);assert.equal(p.logo,undefined);assert.equal(p.favicon,undefined);
 assert.throws(()=>ctx.payload({logoWidth:'500'},{logo:'',favicon:''}),/width/i);assert.throws(()=>ctx.payload({faviconSize:'16'},{logo:'',favicon:''}),/favicon/i);
 assert.match(src,/function pngFavicon\(/);assert.match(src,/faviconSize\.onchange/);assert.match(src,/imageSmoothingEnabled=false/);
});
