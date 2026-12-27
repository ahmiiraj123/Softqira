const {test}=require('node:test');const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const code='a'.repeat(64),canonical='https://hisab.softqira.com/',old='https://ahmiiraj123.github.io/Softqira/hisab/';
for(const file of ['hisab/app.js','subdomains/hisab/app.js'])test(file+' uses canonical invites and accepts only known legacy/public app links',()=>{
  const s=fs.readFileSync(file,'utf8'),i=s.indexOf('function canonicalInviteLink('),end=s.indexOf('function inviteCode(',i);assert.ok(i>=0&&end>i);
  const parseEnd=s.indexOf('\n',end);const ctx={URL,URLSearchParams,HISAB_PUBLIC_URL:canonical};vm.runInNewContext(s.slice(i,parseEnd)+'\nthis.link=canonicalInviteLink;this.parse=inviteCode;',ctx);
  assert.equal(ctx.link(code),canonical+'#invite='+code);assert.equal(ctx.parse(code),code);
  for(const base of [canonical,canonical+'family',canonical+'profile.html',old,old+'index.html'])assert.equal(ctx.parse(base+'#invite='+code),code);
  for(const base of ['https://evil.example/','https://ahmiiraj123.github.io/Softqira/other/','https://hisab.softqira.com/unknown','http://hisab.softqira.com/'])assert.throws(()=>ctx.parse(base+'#invite='+code));
  assert.match(s,/const link=canonicalInviteLink\(r.code\)/);assert.doesNotMatch(s,/const link=location\.origin\+location\.pathname\+'#invite='/);
});
