/* Editor shell only. The rendering, audio, photo segmentation and export
   engines keep using their existing real canvas and input IDs. */
document.addEventListener('DOMContentLoaded',()=>{
 const stage=document.querySelector('.stage'),open=document.getElementById('expand-preview'),close=document.getElementById('exit-preview');
 if(!stage||!open||!close)return;
 const form=document.getElementById('form'),header=document.querySelector('.editor-header');
 let fullscreenState=null;
 function enter(){
  if(fullscreenState||document.getElementById('sq-block'))return;
  fullscreenState={y:window.scrollY,bodyOverflow:document.body.style.overflow,rootOverflow:document.documentElement.style.overflow,headerInert:header.inert,formInert:form.inert};
  document.body.style.overflow='hidden';document.documentElement.style.overflow='hidden';
  header.inert=form.inert=true;stage.classList.add('full-preview');stage.setAttribute('role','dialog');stage.setAttribute('aria-modal','true');
  open.hidden=true;open.setAttribute('aria-expanded','true');close.hidden=false;close.focus({preventScroll:true});
 }
 function exit(){
  if(!fullscreenState)return;
  const state=fullscreenState;fullscreenState=null;
  stage.classList.remove('full-preview');stage.removeAttribute('role');stage.removeAttribute('aria-modal');
  document.body.style.overflow=state.bodyOverflow;document.documentElement.style.overflow=state.rootOverflow;
  header.inert=state.headerInert;form.inert=state.formInert;
  close.hidden=true;open.hidden=false;open.setAttribute('aria-expanded','false');
  window.scrollTo(0,state.y);open.focus({preventScroll:true});
 }
 open.onclick=enter;close.onclick=exit;
 document.addEventListener('keydown',e=>{
  if(!fullscreenState)return;
  if(e.key==='Escape'){e.preventDefault();exit();return}
  if(e.key==='Tab'){
   const controls=[...stage.querySelectorAll('button:not([disabled]):not([hidden]),input:not([disabled]):not([hidden]),a[href]')].filter(node=>node.getClientRects().length);
   if(!controls.length)return;
   if(e.shiftKey&&document.activeElement===controls[0]){e.preventDefault();controls.at(-1).focus()}
   else if(!e.shiftKey&&document.activeElement===controls.at(-1)){e.preventDefault();controls[0].focus()}
  }
 });
 const photo=document.getElementById('photo'),photoPicker=document.getElementById('photo-picker'),fileName=document.getElementById('photo-filename'),feedback=document.getElementById('photo-feedback'),status=document.getElementById('status');
 if(photo&&photoPicker&&fileName&&feedback&&status){
  photoPicker.addEventListener('click',()=>{if(!photo.disabled)photo.click()});
  photo.addEventListener('change',()=>{
   const file=photo.files?.[0];
   if(!file)return;
   fileName.textContent=file.name;
   feedback.textContent='Preparing your photo…';feedback.hidden=false;feedback.dataset.error='false';
  });
  new MutationObserver(()=>{
   const message=status.textContent.trim();
   if(/^(Removing the background|Photo added\.|That file could not be read)/.test(message)){
    feedback.textContent=message;feedback.hidden=false;feedback.dataset.error=String(message.startsWith('That file'));
   }
  }).observe(status,{childList:true,characterData:true,subtree:true});
  new MutationObserver(()=>{photoPicker.disabled=photo.disabled}).observe(photo,{attributes:true,attributeFilter:['disabled']});
 }
 // Keep genuine colour inputs as the engine's source of truth. A local,
 // accessible palette + hex entry replaces the operating-system picker.
 const colors=['#ff5a00','#f49366','#e9a900','#7c5ad7','#2586c6','#159178','#f4f4f4','#161616'];
 document.querySelectorAll('#fields input[type=color]').forEach(input=>{
  const label=input.parentElement,labelText=label.textContent.trim(),field=document.createElement('div'),title=document.createElement('span'),wrap=document.createElement('div'),toggle=document.createElement('button'),panel=document.createElement('div');
  field.className='reel-colour-field';title.className='reel-colour-label-text';title.textContent=labelText;
  wrap.className='reel-colour-control';toggle.type='button';toggle.className='reel-colour-toggle';
  panel.className='reel-colour-panel';panel.id=input.id+'-panel';panel.hidden=true;toggle.setAttribute('aria-controls',panel.id);toggle.setAttribute('aria-expanded','false');
  toggle.setAttribute('aria-label','Choose '+labelText.toLowerCase()+' colour');
  const chip=document.createElement('span'),value=document.createElement('span');chip.className='reel-colour-chip';chip.setAttribute('aria-hidden','true');toggle.append(chip,value);
  const swatches=document.createElement('div');swatches.className='reel-colour-swatches';
  const hexRow=document.createElement('div'),hex=document.createElement('input'),apply=document.createElement('button'),error=document.createElement('span');
  hexRow.className='reel-colour-hex';hex.type='text';hex.maxLength=7;hex.autocomplete='off';hex.setAttribute('aria-label','Hex colour');hex.placeholder='#123456';
  apply.type='button';apply.textContent='Apply';error.className='reel-colour-error';error.setAttribute('role','status');error.hidden=true;
  hexRow.append(hex,apply);panel.append(swatches,hexRow,error);
  function reflect(){chip.style.background=input.value;value.textContent=input.value.toUpperCase();hex.value=input.value.toUpperCase()}
  function setColor(color){if(input.disabled)return;input.value=color;reflect();error.hidden=true;input.dispatchEvent(new Event('input',{bubbles:true}))}
  for(const color of colors){
   const swatch=document.createElement('button');swatch.type='button';swatch.className='reel-swatch';swatch.style.setProperty('--swatch',color);swatch.setAttribute('aria-label','Choose '+color.toUpperCase());swatch.onclick=()=>setColor(color);swatches.append(swatch);
  }
  toggle.onclick=()=>{panel.hidden=!panel.hidden;toggle.setAttribute('aria-expanded',String(!panel.hidden))};
  function applyHex(){const raw=hex.value.trim();const color=raw.startsWith('#')?raw:'#'+raw;if(!/^#[0-9a-f]{6}$/i.test(color)){error.textContent='Enter six hexadecimal digits, for example #24658F.';error.hidden=false;return}setColor(color)}
  hex.addEventListener('input',e=>e.stopPropagation());
  hex.addEventListener('change',e=>e.stopPropagation());
  hex.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();applyHex()}if(e.key==='Escape'){e.preventDefault();panel.hidden=true;toggle.setAttribute('aria-expanded','false');toggle.focus()}});
  apply.onclick=applyHex;
  input.hidden=true;input.tabIndex=-1;label.replaceWith(field);field.append(title,input,wrap);wrap.append(toggle,panel);reflect();
  new MutationObserver(()=>{toggle.disabled=hex.disabled=apply.disabled=input.disabled;for(const button of swatches.children)button.disabled=input.disabled}).observe(input,{attributes:true,attributeFilter:['disabled']});
 });
});
