import {sanitizeBrandAppearance} from './brand-appearance.mjs';
let appearance={};let loaded;
export function applyAccountBrand(scope=document){
 const root=document.documentElement;
 if(appearance.accent)root.style.setProperty('--cyan',appearance.accent);
 if(appearance.secondary)root.style.setProperty('--violet',appearance.secondary);
 if(appearance.accent&&appearance.secondary)root.style.setProperty('--grad','linear-gradient(120deg,'+appearance.accent+','+appearance.secondary+')');
 for(const brand of scope.querySelectorAll('.brand')){
  const img=brand.querySelector('img');
  if(img&&appearance.logo)img.src=appearance.logo;
  if(appearance.name){for(const n of [...brand.childNodes])if(n.nodeType===3)n.remove();brand.append(document.createTextNode(appearance.name.toUpperCase()));brand.setAttribute('aria-label',appearance.name+' home')}
 }
}
export function loadAccountBrand(){
 if(!loaded)loaded=fetch('/brand-appearance.json',{credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(9000)}).then(r=>r.ok?r.json():{}).then(raw=>{appearance=sanitizeBrandAppearance(raw);applyAccountBrand()}).catch(()=>{});
 return loaded;
}
