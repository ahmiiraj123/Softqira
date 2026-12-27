/* Public display branding only. Business IDs and QR routes never change. */
(() => {
 'use strict';
 const ID='3280f6c9-8d02-4091-bdd5-9e342b573706';
 const HOST='https://khmooxevdkoaayfvbaki.supabase.co', KEY='sb_publishable_tXh1744T0g-X0JM8Dh5hIQ_8Vh5aocZ';
 const DEFAULT='Table & Thyme', STORE='tt-branding-v1', IMAGE_PATTERN=/^data:image\/png;base64,iVBORw0KGgo[A-Za-z0-9+/]*={0,2}$/;
 const defaultState=Object.freeze({name:DEFAULT,logo_url:null,favicon_url:null});
 const defaultIcon=new URL('favicon.png?v=20261214-plum-leaf',document.currentScript?.src||location.href).href;
 const fallbackIcons=new WeakMap(),fallbackNames=new WeakMap(),pageTitle=document.title;
 let state=defaultState,pending=null,epoch=0,updatedAt=0,applied=false;
 const image=(s,max)=>typeof s==='string'&&s.length<=max&&IMAGE_PATTERN.test(s)?s:null;
 const normalize=(v)=>({name:typeof v?.name==='string'&&v.name.trim()&&[...v.name.trim()].length<=80?v.name.trim():DEFAULT,
  logo_url:image(v?.logo_url,430000),favicon_url:image(v?.favicon_url,32768)});
 function apply(){
  const titlePattern=/Table & Thyme/g;
  if(pageTitle.match(titlePattern))document.title=pageTitle.replace(titlePattern,()=>state.name);
  document.querySelectorAll('[data-tt-brand-name]').forEach(el=>{
   if(!fallbackNames.has(el))fallbackNames.set(el,Array.from(el.childNodes).map(n=>n.cloneNode(true)));
   if(state.name===DEFAULT){if(el.dataset.ttCustomName){el.replaceChildren(...fallbackNames.get(el).map(n=>n.cloneNode(true)));delete el.dataset.ttCustomName;}}
   else if(el.textContent!==state.name){el.textContent=state.name;el.dataset.ttCustomName='1';}
  });
  document.querySelectorAll('[data-tt-brand-logo]').forEach(el=>{
   if(!fallbackIcons.has(el))fallbackIcons.set(el,Array.from(el.childNodes).map(n=>n.cloneNode(true)));
   if(!state.logo_url){
    if(el.dataset.ttCustomLogo){el.replaceChildren(...fallbackIcons.get(el).map(n=>n.cloneNode(true)));delete el.dataset.ttCustomLogo;}
    return;
   }
   if(el.firstElementChild?.getAttribute('src')===state.logo_url)return;
   const img=document.createElement('img');img.alt='';img.decoding='async';img.src=state.logo_url;
   Object.assign(img.style,{display:'block',width:'100%',height:'100%',objectFit:'contain',padding:'3px',borderRadius:'inherit',background:'white'});
   img.addEventListener('error',()=>{if(el.firstElementChild===img){el.replaceChildren(...fallbackIcons.get(el).map(n=>n.cloneNode(true)));delete el.dataset.ttCustomLogo;}},{once:true});
   el.replaceChildren(img);el.dataset.ttCustomLogo='1';
  });
  let link=document.getElementById('ttBrandFavicon');
  if(!link){link=document.createElement('link');link.id='ttBrandFavicon';link.rel='icon';link.type='image/png';document.head.append(link)}
  const icon=state.favicon_url||defaultIcon;
  if(state.favicon_url)link.removeAttribute('sizes');else link.setAttribute('sizes','64x64');
  if(link.href!==icon)link.href=icon;
  const thanks=document.querySelector('[data-tt-brand-thanks]');
  if(thanks)thanks.textContent='Thank you for visiting '+state.name+'.';
  applied=true;
 }
 function cache(){try{localStorage.setItem(STORE,JSON.stringify({at:updatedAt,value:state}))}catch{}}
 function commit(value,{persist=true,at=Date.now()}={}){
  state=normalize(value);updatedAt=at;if(persist)cache();apply();return state;
 }
 function cached(raw){
  try{const result=JSON.parse(raw||'null');return result?.value&&Number.isFinite(result.at)?result:null;}catch{return null;}
 }
 function get(){return {...state}}
 function set(value){epoch++;return commit(value)}
 function load({force=false}={}){
  if(pending&&!force)return pending;
  if(!force&&applied&&Date.now()-updatedAt<60000)return Promise.resolve(state);
  const requestEpoch=++epoch;
  const url=new URL(HOST+'/rest/v1/restaurants');
  url.search=new URLSearchParams({id:'eq.'+ID,select:'name,logo_url,favicon_url',limit:'1'}).toString();
  const promise=fetch(url,{headers:{apikey:KEY},signal:typeof AbortSignal!=='undefined'&&typeof AbortSignal.timeout==='function'?AbortSignal.timeout(4500):undefined})
   .then(r=>{if(!r.ok)throw Error('Branding could not be loaded. Try refreshing.');return r.json()})
   .then(rows=>{if(!Array.isArray(rows)||!rows[0])throw Error('Restaurant branding is unavailable.');return epoch===requestEpoch?commit(rows[0]):state})
   .finally(()=>{if(pending===promise)pending=null});
  pending=promise;return promise;
 }
 addEventListener('storage',e=>{
  if(e.key!==STORE)return;
  const found=cached(e.newValue);
  if(found&&found.at>=updatedAt){epoch++;commit(found.value,{persist:false,at:found.at});}
 });
 function start(){
  const layout=document.createElement("style");layout.textContent="[data-tt-brand-name]{overflow-wrap:anywhere;min-width:0}.tt-appbar>div,.tt-appbar .qr-brand-inner>div{min-width:0;max-width:100%}";document.head.append(layout);
  let found=null;try{found=cached(localStorage.getItem(STORE));}catch{}
  if(found)commit(found.value,{persist:false,at:found.at});else apply();
  load().catch(()=>{});
 }
 window.TTBrand=Object.freeze({get,set,load,apply});
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();
