import {sanitizeBrandAppearance} from './brand-appearance.mjs';
let appearance={};let loaded,iconChecked=false;
export function applyAccountBrand(scope=document){
 const root=document.documentElement;
 const icon=document.querySelector('link[data-sq-brand-favicon]');if(icon&&appearance.favicon)icon.href=appearance.favicon;else if(icon&&!iconChecked&&typeof Image==='function'){iconChecked=true;const fallback=icon.href,preview=new Image();preview.onload=()=>{if(icon.href===fallback)icon.href=preview.src};preview.src='https://br-sweet-art-bhqxcw1e-platform.compute.c-10.eu-central-1.aws.neon.tech/api/favicon'}
 if(appearance.logoWidth)root.style.setProperty('--sq-logo-width',appearance.logoWidth+'px');
 if(appearance.logoHeight)root.style.setProperty('--sq-logo-height',appearance.logoHeight+'px');
 if(appearance.accent)root.style.setProperty('--cyan',appearance.accent);
 if(appearance.secondary)root.style.setProperty('--violet',appearance.secondary);
 if(appearance.accent&&appearance.secondary)root.style.setProperty('--grad','linear-gradient(120deg,'+appearance.accent+','+appearance.secondary+')');
 for(const brand of scope.querySelectorAll('.brand')){
  const img=brand.querySelector('img');
  if(img&&appearance.logo)img.src=appearance.logo;
  if(appearance.name){const fixed=brand.querySelector('.sq-brand-name');if(fixed)fixed.textContent=appearance.name.toUpperCase();else{for(const n of [...brand.childNodes])if(n.nodeType===3)n.remove();brand.append(document.createTextNode(appearance.name.toUpperCase()))}brand.setAttribute('aria-label',appearance.name+' home')}
 }
}
export function loadAccountBrand(){
 if(!loaded)loaded=fetch('/brand-appearance.json',{credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(9000)}).then(r=>r.ok?r.json():{}).then(raw=>{appearance=sanitizeBrandAppearance(raw);applyAccountBrand()}).catch(()=>{});
 return loaded;
}
