import {sanitizeBrandAppearance} from './brand-appearance.mjs';
let appearance={};let loaded,iconChecked=false;
function officialWordmark(name, logo){
 if(String(name||'').trim().toLowerCase()!=='softqira')return false;
 return !logo || logo.length===50418&&logo.endsWith('CAQCgUAgEAgEAoFAIBAIBAKBQCAQCAQCgUAgEAgEAoFAIBAIBAn+P+3fm23L4CDEAAAAAElFTkSuQmCC') || logo.length===26362&&logo.endsWith('CvSIogOCVgDrodJiBS0isj4USq9dv359+7v8PafgHi77nP5g+f/ZR6yowPaOJgAAAABJRU5ErkJggg==');
}

export function applyAccountBrand(scope=document){
 const root=document.documentElement;
 const icon=document.querySelector('link[data-sq-brand-favicon]');if(icon&&appearance.favicon)icon.href=appearance.favicon;else if(icon&&!iconChecked&&typeof Image==='function'){iconChecked=true;const fallback=icon.href,preview=new Image();preview.onload=()=>{if(icon.href===fallback&&preview.naturalWidth>=32&&preview.naturalWidth===preview.naturalHeight)icon.href=preview.src};preview.src='https://br-sweet-art-bhqxcw1e-platform.compute.c-10.eu-central-1.aws.neon.tech/api/favicon'}
 if(appearance.logoWidth)root.style.setProperty('--sq-logo-width',appearance.logoWidth+'px');
 if(appearance.logoHeight)root.style.setProperty('--sq-logo-height',appearance.logoHeight+'px');
 if(appearance.accent)root.style.setProperty('--cyan',appearance.accent);
 if(appearance.secondary)root.style.setProperty('--violet',appearance.secondary);
 if(appearance.accent&&appearance.secondary)root.style.setProperty('--grad','linear-gradient(120deg,'+appearance.accent+','+appearance.secondary+')');
 for(const brand of scope.querySelectorAll('.brand')){
  if(brand.querySelector('.sq-brand-wordmark'))brand.dataset.sqOfficialWordmark=String(officialWordmark(appearance.name||'Softqira',appearance.logo));
  const img=brand.querySelector('.sq-brand-image')||brand.querySelector('img');
  if(img&&appearance.logo)img.src=appearance.logo;
  if(appearance.name){const fixed=brand.querySelector('.sq-brand-name');if(fixed)fixed.textContent=appearance.name.toUpperCase();else{for(const n of [...brand.childNodes])if(n.nodeType===3)n.remove();brand.append(document.createTextNode(appearance.name.toUpperCase()))}brand.setAttribute('aria-label',appearance.name+' home')}
 }
}
export function loadAccountBrand(){
 if(!loaded)loaded=fetch('/brand-appearance.json',{credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(9000)}).then(r=>r.ok?r.json():{}).then(raw=>{appearance=sanitizeBrandAppearance(raw);applyAccountBrand()}).catch(()=>{});
 return loaded;
}
