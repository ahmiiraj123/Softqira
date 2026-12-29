const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=path.join(process.cwd(),'categories/subdomains/hisab');
const origin='https://hisab.softqira.com';
const read=file=>fs.readFileSync(path.join(root,file),'utf8');
test('marketing pages offer one dashboard CTA per sign-in group, without private app boot',()=>{
 for(const page of ['index','about','privacy','contact']){
  const html=read(page+'.html');assert.match(html,/marketing-session\.js\?v=1/);assert.match(html,/data-public-signed-out/);assert.match(html,/href="\/home" data-public-signed-in hidden>Go to my dashboard/);assert.doesNotMatch(html,/src="[^"]*app\.js/);
 }
 assert.match(read('app.js'),/href="https:\/\/hisab\.softqira\.com\/\?public=1"/);
 assert.match(read('app.js'),/Website home/);
});
test('explicit public homepage stops PWA auto-forward but preserves callback and invite priority',()=>{
 const script=read('landing-entry.js');
 function navigate(suffix){let redirected;let location={...new URL(origin+suffix),search:new URL(origin+suffix).search,hash:new URL(origin+suffix).hash,replace(x){redirected=x}};vm.runInNewContext(script,{location,URLSearchParams,navigator:{standalone:true},matchMedia:()=>({matches:true})});return redirected}
 assert.equal(navigate('/?public=1'),undefined);
 assert.equal(navigate('/?public=1#invite=abcd'),'/home?public=1#invite=abcd');
 assert.equal(navigate('/?public=1&code=abc&state=bound'),'/home?public=1&code=abc&state=bound');
 assert.equal(navigate('/'),'/home');
});
test('public session UI uses only the boolean central session check, never redirects or changes data',async()=>{
 const nodes={in:[{hidden:true},{hidden:true}],out:[{hidden:false},{hidden:false}]};let signed=true,requests=[],events={};
 const document={visibilityState:'visible',querySelectorAll(q){return nodes[q.includes('signed-in')?'in':'out']},addEventListener(n,f){events[n]=f}};
 const window={addEventListener(n,f){events[n]=f}};
 const ctx={location:{origin},window,document,AbortSignal,fetch:async(url,opts)=>{requests.push({url,opts});return {ok:true,json:async()=>({signedIn:signed})}}};
 vm.runInNewContext(read('marketing-session.js'),ctx);await new Promise(r=>setImmediate(r));
 assert.ok(nodes.in.every(n=>!n.hidden));assert.ok(nodes.out.every(n=>n.hidden));
 signed=false;await events.pageshow();await new Promise(r=>setImmediate(r));
 assert.ok(nodes.in.every(n=>n.hidden));assert.ok(nodes.out.every(n=>!n.hidden));
 assert.ok(requests.every(r=>r.url==='https://accounts.softqira.com/api/session'&&r.opts.method==='GET'&&r.opts.credentials==='include'&&r.opts.cache==='no-store'&&!r.opts.body));
 assert.ok(requests.length>=2);
});
