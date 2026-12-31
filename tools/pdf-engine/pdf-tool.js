(() => {
'use strict';
const engineBase=new URL('./',document.currentScript.src);
const mode=document.body.dataset.pdfMode, id='pdf-'+mode, lock=mode==='lock';
const $=id=>document.getElementById(id);
const fileInput=$('pdf-file'), pass=$('pdf-password'), confirmPass=$('pdf-confirm'), submit=$('pdf-process'), download=$('pdf-download'), status=$('pdf-status'), type=$('pdf-type');
const reveal=$('pdf-password-reveal'),passwordBox=$('pdf-password-box');
let file=null, output=null, busy=false, passwordRevealed=false;
function say(t,error=false){status.textContent=t;status.classList.toggle('error',error)}
function clear(){output=null;download.disabled=true;$('pdf-result').hidden=true}
function pick(f){clear();file=null;if(!lock){passwordRevealed=false;pass.value='';pass.type='password';$('pdf-show').checked=false;passwordBox.hidden=true;if(reveal){reveal.hidden=false;reveal.setAttribute('aria-expanded','false')}}if(!f)return;if(f.size>50*1024*1024){say('Choose a PDF smaller than 50 MB.',true);return}if(!/\.pdf$/i.test(f.name)){say('Choose a PDF file.',true);return}file=f;$('file-name').textContent=f.name+' · '+(f.size/1024/1024).toFixed(2)+' MB';say('PDF selected. '+(lock?'Choose your protection.':'Leave the password blank to try removing restrictions.'))}
fileInput.addEventListener('change',()=>pick(fileInput.files[0]));
const drop=$('pdf-drop');
for(const e of ['dragenter','dragover'])drop.addEventListener(e,ev=>{ev.preventDefault();if(!busy)drop.classList.add('dragging')});
for(const e of ['dragleave','drop'])drop.addEventListener(e,ev=>{ev.preventDefault();drop.classList.remove('dragging');if(e==='drop'&&!busy)pick(ev.dataTransfer.files[0])});
function revealPassword(focus=false){passwordRevealed=true;passwordBox.hidden=false;if(reveal){reveal.hidden=true;reveal.setAttribute('aria-expanded','true')}if(focus)pass.focus()}
reveal?.addEventListener('click',()=>revealPassword(true));
function changeMode(){const restricted=lock&&type.value==='permissions';passwordBox.hidden=restricted||(!lock&&!passwordRevealed);pass.required=lock&&!restricted;if(confirmPass)confirmPass.required=lock&&!restricted;clear()}
type?.addEventListener('change',changeMode);pass.addEventListener('input',clear);confirmPass?.addEventListener('input',clear);
$('pdf-show').addEventListener('change',e=>{pass.type=e.target.checked?'text':'password';if(confirmPass)confirmPass.type=pass.type});
function runQpdf(bytes,args){return new Promise((resolve,reject)=>{
 const base=engineBase;
 const worker=new Worker(new URL('worker.js',base));let stage='init';const timer=setTimeout(()=>done(new Error('PDF processing timed out.')),90000);
 function done(error,value){clearTimeout(timer);worker.terminate();error?reject(error):resolve(value)}
 worker.onerror=()=>done(new Error('PDF engine could not load. Reload and try again.'));
 worker.onmessage=({data})=>{if(!data.ok){const details=(data.stderr||[]).join(' ');const passwordNeeded=/password|encrypted/i.test(details);const error=new Error(passwordNeeded?'This PDF requires the correct opening or owner password. If you forgot it, strong encryption cannot be removed without a valid key.':(lock?'PDF could not be protected. If it is already locked, unlock it first.':'This PDF could not be unlocked. If it is encrypted, enter the correct opening or owner password. Forgotten strong passwords cannot be recovered here. Otherwise check that the file is valid.'));error.passwordNeeded=passwordNeeded||(!lock&&stage==='run');return done(error)}
  if(stage==='init'){stage='run';worker.postMessage({id:'run',type:'run',args,inputs:{'input.pdf':bytes},outputs:['output.pdf']},[bytes.buffer]);return}
  const value=data.outputs?.['output.pdf'];if(!value?.length)return done(new Error('No PDF was produced.'));done(null,value)};
 worker.postMessage({id:'init',type:'init',qpdfJsUrl:new URL('qpdf.js',base).href,wasmUrl:new URL('qpdf.wasm',base).href});
})}
const owner=()=>Array.from(crypto.getRandomValues(new Uint8Array(24)),n=>n.toString(16).padStart(2,'0')).join('');
function setBusy(v){busy=v;submit.disabled=v;fileInput.disabled=v;pass.disabled=v;if(confirmPass)confirmPass.disabled=v;if(type)type.disabled=v;if(reveal)reveal.disabled=v;$('pdf-show').disabled=v}
$('pdf-form').addEventListener('submit',async e=>{
 e.preventDefault();if(busy)return;clear();if(!file)return say('Choose a PDF first.',true);
 let password=lock||passwordRevealed?pass.value:'', restricted=lock&&type.value==='permissions';
 if(lock&&!restricted&&(password.length<8||password!==confirmPass.value))return say('Use at least 8 characters and confirm the same password.',true);
 if(!lock&&!$('pdf-authorized').checked)return say('Confirm you own the document or have permission to unlock it.',true);
 setBusy(true);say('Processing securely on your device…');
 try{const bytes=new Uint8Array(await file.arrayBuffer());if(!new TextDecoder().decode(bytes.slice(0,1024)).includes('%PDF-'))throw new Error('This file is not a valid PDF.');
 let args=lock?['--encrypt',restricted?'':password,owner(),'256',...(restricted?['--print=none','--modify=none','--extract=n']:[]),'--','input.pdf','output.pdf']:['--password='+password,'--decrypt','input.pdf','output.pdf'];
 output=await runQpdf(bytes,args);$('pdf-result').hidden=false;download.disabled=false;say(lock?(restricted?'Your PDF restrictions are ready.':'Your protected PDF is ready. Keep your password safe.'):'Your unlocked PDF is ready.');pass.value='';if(confirmPass)confirmPass.value='';
 }catch(error){say(error.message||'Processing failed. Try again.',true);if(!lock&&error.passwordNeeded)revealPassword()}finally{setBusy(false)}
});
download.addEventListener('click',async()=>{if(!output||busy)return;download.disabled=true;setBusy(true);try{if(!window.SoftqiraGate||!await SoftqiraGate.authorizeSave(id)){say('Sign in to download your processed PDF.');return}const u=URL.createObjectURL(new Blob([output],{type:'application/pdf'}));const a=document.createElement('a');a.href=u;a.download=file.name.replace(/\.pdf$/i,'')+(lock?'-locked.pdf':'-unlocked.pdf');a.click();setTimeout(()=>URL.revokeObjectURL(u),60000)}catch{say('Download unavailable. Please retry.',true)}finally{setBusy(false);download.disabled=!output}});
changeMode();document.addEventListener('DOMContentLoaded',()=>window.SoftqiraGate?.guard(id));
})();
