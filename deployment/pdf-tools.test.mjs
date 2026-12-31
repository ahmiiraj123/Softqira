import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {webcrypto} from 'node:crypto';
const dir=new URL('../tools/pdf-engine/',import.meta.url);
const code=fs.readFileSync(new URL('qpdf.js',dir),'utf8');
const worker=fs.readFileSync(new URL('worker.js',dir),'utf8');
const wasm=fs.readFileSync(new URL('qpdf.wasm',dir));
function fixture(){
 const objects=['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Kids [3 0 R] /Count 1 >>','<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] >>'];
 let s='%PDF-1.4\n',offsets=[0];objects.forEach((o,i)=>{offsets.push(s.length);s+=(i+1)+' 0 obj\n'+o+'\nendobj\n'});
 const x=s.length;s+='xref\n0 4\n0000000000 65535 f \n'+offsets.slice(1).map(n=>String(n).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size 4 /Root 1 0 R >>\nstartxref\n'+x+'\n%%EOF\n';return new TextEncoder().encode(s)
}
async function run(bytes,args){
 let result;const ctx=vm.createContext({WebAssembly,Uint8Array,ArrayBuffer,TextDecoder,TextEncoder,URL,crypto:webcrypto,console,performance,setTimeout,clearTimeout,WorkerGlobalScope:class{},location:{href:'https://test.invalid/worker.js'},fetch:async()=>new Response(wasm,{headers:{'Content-Type':'application/wasm'}}),postMessage(x){result=x}});
 ctx.self=ctx;ctx.importScripts=()=>vm.runInContext(code,ctx);vm.runInContext(worker,ctx);
 await ctx.onmessage({data:{type:'init',id:'init',qpdfJsUrl:'https://test.invalid/qpdf.js',wasmUrl:'https://test.invalid/qpdf.wasm'}});assert(result.ok);
 await ctx.onmessage({data:{type:'run',id:'run',inputs:{'input.pdf':new Uint8Array(bytes)},args,outputs:['output.pdf']}});return result;
}
const encrypted=bytes=>/\/Encrypt\s+\d+\s+\d+\s+R/.test(new TextDecoder().decode(bytes));
test('AES-256 password encryption, wrong password rejection and correct password decryption',async()=>{
 const password='Test-password-only';
 const r=await run(fixture(),['--encrypt',password,'unique-test-owner','256','--','input.pdf','output.pdf']);assert(r.ok);const locked=r.outputs['output.pdf'];assert(encrypted(locked));
 assert(!(await run(locked,['--password=wrong','--decrypt','input.pdf','output.pdf'])).ok);
 const clear=await run(locked,['--password='+password,'--decrypt','input.pdf','output.pdf']);assert(clear.ok);assert(!encrypted(clear.outputs['output.pdf']));
});
test('permission-only protection can be removed without an opening password',async()=>{
 const r=await run(fixture(),['--encrypt','','unique-test-owner','256','--print=none','--modify=none','--extract=n','--','input.pdf','output.pdf']);assert(r.ok);assert(encrypted(r.outputs['output.pdf']));
 const clear=await run(r.outputs['output.pdf'],['--password=','--decrypt','input.pdf','output.pdf']);assert(clear.ok);assert(!encrypted(clear.outputs['output.pdf']));
});
test('PDF routes keep distinct SEO and provide one segmented mode switch; unlock starts in blank-password mode',()=>{
 for(const mode of ['lock','unlock']){
  const html=fs.readFileSync(new URL('../tools/pdf-'+mode+'.html',import.meta.url),'utf8');
  assert.match(html,new RegExp('data-pdf-mode="'+mode+'"'));
  const switcher=html.match(/<nav class="pdf-mode-switch"[\s\S]*?<\/nav>/)?.[0]||'';
  assert.match(switcher,/href="\/tools\/pdf-lock"/);
  assert.match(switcher,/href="\/tools\/pdf-unlock"/);
  assert.match(switcher,new RegExp('href="/tools/pdf-'+mode+'"[^>]*aria-current="page"'));
  assert.match(html,new RegExp('rel="canonical" href="https://www.softqira.com/tools/pdf-'+mode+'"'));
  if(mode==='unlock'){
   assert.match(html,/<div id="pdf-password-box" hidden>/);
   assert.match(html,/<button[^>]*id="pdf-password-reveal"[^>]*>/);
   assert.match(html,/id="pdf-authorized" required/);
  }
 }
});
