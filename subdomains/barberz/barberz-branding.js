(()=>{
"use strict";
const defaultName="Barberz",key="barberz-branding-public-v1",names=new WeakMap(),marks=new WeakMap();
const initialTitle=document.title;
const raster=/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/;
const png=/^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/;
const safe=(value,kind)=>typeof value==="string"&&value.length<=(kind==="favicon"?24000:150000)&&(kind==="favicon"?png:raster).test(value)?value:null;
const normalizeName=value=>{const n=String(value||"").trim();return n.length<=52&&!/[<>\u0000-\u001f\u007f]/.test(n)?n:""};
const clean=value=>({display_name:normalizeName(value?.display_name),logo_data:safe(value?.logo_data,"logo"),favicon_data:safe(value?.favicon_data,"favicon")});
let current=clean(null),inflight=null,last=0;
function name(fallback=defaultName){return current.display_name||fallback}
function apply(value){
 current=clean(value);
 for(const el of document.querySelectorAll(".barberz-staff-name, header.topbar .brand h1")){
  if(!names.has(el))names.set(el,Array.from(el.childNodes).map(n=>n.cloneNode(true)));
  if(current.display_name)el.textContent=current.display_name;
  else el.replaceChildren(...names.get(el).map(n=>n.cloneNode(true)));
 }
 for(const el of document.querySelectorAll(".barberz-staff-logo, header.topbar .brand .logo")){
  if(!marks.has(el))marks.set(el,Array.from(el.childNodes).map(n=>n.cloneNode(true)));
  if(current.logo_data){
   const img=new Image();img.alt="";img.decoding="async";img.src=current.logo_data;
   img.style.cssText="width:100%;height:100%;max-width:100%;max-height:100%;object-fit:contain";
   el.classList.add("has-custom-brand-logo");el.replaceChildren(img);
  }else{el.classList.remove("has-custom-brand-logo");el.replaceChildren(...marks.get(el).map(n=>n.cloneNode(true)))}
 }
 document.title=current.display_name?initialTitle.replace(/barberz/i,()=>current.display_name):initialTitle;
 let icon=document.querySelector("link[data-barberz-brand-icon]");
 if(current.favicon_data){
  if(!icon){icon=document.createElement("link");icon.rel="icon";icon.setAttribute("data-barberz-brand-icon","");document.head.append(icon)}
  icon.type="image/png";icon.href=current.favicon_data;
 }else if(icon){icon.type="image/svg+xml";icon.href="favicon.svg?v=1";}
 return {...current};
}
function fromCache(){try{return JSON.parse(localStorage.getItem(key)||"null")}catch{return null}}
function set(value){const next=apply(value);try{const encoded=JSON.stringify(next);if(localStorage.getItem(key)!==encoded)localStorage.setItem(key,encoded)}catch{}return next}
async function refresh(db,force=false){
 if(inflight)return inflight;
 if(!force&&Date.now()-last<8000)return {...current};
 inflight=(async()=>{const {data,error}=await db.rpc("get_barberz_branding");if(error)throw error;last=Date.now();return set(Array.isArray(data)?data[0]:data)})();
 try{return await inflight}finally{inflight=null}
}
function start(db){
 const cached=fromCache();if(cached)apply(cached);
 void refresh(db).catch(()=>{});
 window.addEventListener("focus",()=>void refresh(db).catch(()=>{}));
 window.addEventListener("storage",e=>{if(e.key===key)apply(fromCache())});
}
async function resize(file,kind){
 if(!file||!["image/png","image/jpeg","image/webp"].includes(file.type))throw Error("Choose a PNG, JPG, or WebP image.");
 if(file.size>5*1024*1024)throw Error("Choose an image under 5 MB.");
 const object=URL.createObjectURL(file);
 try{
  const img=new Image();img.src=object;await img.decode();
  if(!img.naturalWidth||!img.naturalHeight||Math.max(img.naturalWidth,img.naturalHeight)>8192)throw Error("Image dimensions are too large.");
  for(const max of kind==="favicon"?[64,48,32]:[256,192,128,96]){
   const ratio=Math.min(1,max/Math.max(img.naturalWidth,img.naturalHeight)),w=Math.max(1,Math.round(img.naturalWidth*ratio)),h=Math.max(1,Math.round(img.naturalHeight*ratio));
   const canvas=document.createElement("canvas");canvas.width=kind==="favicon"?max:w;canvas.height=kind==="favicon"?max:h;
   const ctx=canvas.getContext("2d");ctx.drawImage(img,Math.floor((canvas.width-w)/2),Math.floor((canvas.height-h)/2),w,h);
   const value=canvas.toDataURL(kind==="favicon"?"image/png":"image/webp",.87);
   if(safe(value,kind))return value;
  }
  throw Error("That image could not be made small enough.");
 }catch(e){throw Error(e.message||"Could not read the image.")}finally{URL.revokeObjectURL(object)}
}
window.BarberzBrand=Object.freeze({name,refresh,start,set,resize,normalizeName});
})();
