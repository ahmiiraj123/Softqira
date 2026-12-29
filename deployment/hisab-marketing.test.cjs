const fs=require('node:fs'),test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm');
const base='categories/subdomains/hisab/', origin='https://hisab.softqira.com';
const read=n=>fs.readFileSync(base+n,'utf8');
test('public documents have unique metadata, meaningful content and no private app script',()=>{
 const names=['index','about','privacy','contact'];const titles=[];
 for(const name of names){const page=read(name+'.html');assert.match(page,/<h1[ >]/);assert.match(page,/name="description"/);assert.match(page,/property="og:title"/);assert.match(page,/name="twitter:card"/);assert.match(page,/application\/ld\+json/);assert.match(page,new RegExp('rel="canonical" href="'+origin+(name==='index'?'/':'/'+name)+'"'));assert.doesNotMatch(page,/noindex|app\.js|platform\.js/);assert.match(page,/href="\/home"/);assert.match(page,/href="\/home#signup"/);titles.push(page.match(/<title>(.*?)<\/title>/)[1]);}
 assert.equal(new Set(titles).size,names.length);
});
test('marketing root preserves callbacks, invites, verification, notification routes and PWA launches without automatic sign-in',()=>{
 const script=read('landing-entry.js');
 function navigate(path,standalone=false){let redirect;let url=new URL(path,origin);const location={...url,href:url.href,search:url.search,hash:url.hash,replace(x){redirect=x}};vm.runInNewContext(script,{location,URL,URLSearchParams,navigator:{standalone},matchMedia:()=>({matches:standalone})});return redirect;}
 for(const path of ['/','/?utm_source=google','/#features','/?code=foo','/?open=garbage','/?redirect=https://evil.example'])assert.equal(navigate(path),undefined);
 assert.equal(navigate('/?code=abc&state=def'),'/home?code=abc&state=def');
 assert.equal(navigate('/?error=access_denied&state=def'),'/home?error=access_denied&state=def');
 for(const hash of ['#invite='+'f'.repeat(48),'#verify=abcd','#setup=1','#signup'])assert.equal(navigate('/'+hash),'/home'+hash);
 assert.equal(navigate('/?open=recurring&circle=123'),'/recurring?open=recurring&circle=123');
 assert.equal(navigate('/',true),'/home');
 assert.equal(navigate('/?open=activity',true),'/activity?open=activity');
});
test('sitemap public only; private routes preserve noindex and app, manifest identity stable and starts app',()=>{
 const sitemap=read('sitemap.xml');assert.deepEqual([...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map(x=>x[1]),[origin+'/',origin+'/about',origin+'/privacy',origin+'/contact']);
 assert.match(read('robots.txt'),/Sitemap: https:\/\/hisab\.softqira\.com\/sitemap\.xml/);assert.doesNotMatch(read('robots.txt'),/^Disallow: \/home/m);
 for(const route of ['home','activity','family','profile','recurring','notifications','admin']){assert.match(read(route+'.html'),/noindex,nofollow/);assert.match(read(route+'.html'),/app\.js/);}
 const m=JSON.parse(read('manifest.webmanifest'));assert.equal(m.start_url,'/home');assert.equal(m.id,'./');assert.equal(m.scope,'./');assert.match(read('sw.js'),/hisab-shell-v31/);assert.match(read('sw.js'),/new URL\('home',self.registration.scope\)/);assert.match(read('sw.js'),/caches\.match\('\.\/home'\)/);
});
test('production builder copies public marketing routes and sitemap',async()=>{
 const os=require('node:os'),path=require('node:path');const out=fs.mkdtempSync(path.join(os.tmpdir(),'hisab-marketing-build-'));
 try{const {buildSite}=await import('./build-site.mjs');await buildSite(process.cwd(),'hisab',out);for(const n of ['index.html','about.html','privacy.html','contact.html','marketing.css','landing-entry.js','sitemap.xml','robots.txt','home.html','profile.html','sw.js','_worker.js'])assert(fs.existsSync(path.join(out,n)),n);assert.equal(fs.readFileSync(path.join(out,'sitemap.xml'),'utf8'),read('sitemap.xml'));}finally{fs.rmSync(out,{recursive:true,force:true})}
});
