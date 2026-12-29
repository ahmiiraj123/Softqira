(()=>{
"use strict";
const button=document.querySelector("[data-bz-update]"), status=document.querySelector("[data-bz-update-status]");
if(!button)return;
button.hidden=true;button.removeAttribute("data-update-available");
const installed=()=>navigator.standalone===true||matchMedia("(display-mode: standalone)").matches||matchMedia("(display-mode: window-controls-overlay)").matches;
if(!installed()||typeof fetch!=="function")return;
const base=new URL(".",document.currentScript.src);
const customerPages=["index.html","profile.html","walk-in.html"];
const watch=new Set([...customerPages,"booking-push-sw.js"]);
const storeKey="bz-installed-release-v3";
const interval=180000,focusGap=60000;
let lastCheck=0,running=false,wanted=false,applying=false,changed=new Set();
function read(){try{const s=JSON.parse(sessionStorage.getItem(storeKey));return s&&typeof s==="object"?s:{}}catch{return {}}}
let baseline=read();
function store(){try{sessionStorage.setItem(storeKey,JSON.stringify(baseline))}catch{}}
async function timed(url,options,ms){
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),ms);
 try{return await fetch(url,{...options,signal:controller.signal})}finally{clearTimeout(timer)}
}
function headersKey(r){return r.headers.get("etag")||r.headers.get("last-modified")||""}
async function batches(files,fn){const work=[...files];await Promise.all(Array.from({length:Math.min(5,work.length)},async()=>{while(work.length)await fn(work.shift())}));}
let discovered=false;
function pageAssets(html,page){
 const result=new Set(),inert=document.createElement("template");inert.innerHTML=html;
 for(const el of inert.content.querySelectorAll('script[src],link[rel="stylesheet"][href],link[rel="manifest"][href]')){
  const u=new URL(el.getAttribute("src")||el.getAttribute("href"),page);
  if(u.origin===base.origin&&u.pathname.startsWith(base.pathname)&&/\.(?:js|css|webmanifest)$/i.test(u.pathname)){u.hash="";result.add(u.href);}
 }
 return result;
}
async function discover(){
 let successes=0;
 await batches(customerPages,async path=>{
  try{
   const page=new URL(path,base),r=await timed(page,{cache:"force-cache"},6500);
   if(!r.ok||!r.headers.get("content-type")?.includes("text/html"))return;
   if(!baseline[path])baseline[path]=headersKey(r);
   for(const asset of pageAssets(await r.text(),page))watch.add(asset);
   successes++;
  }catch{}
 });
 discovered=successes===customerPages.length;
}
async function check(){
 if(!installed()||running||applying||document.hidden||navigator.onLine===false)return;
 running=true;lastCheck=Date.now();
 const probe=String(Math.floor(lastCheck/30000));
 try{
  if(!discovered)await discover();
  changed=new Set();
  await batches(watch,async file=>{
   try{
    const u=new URL(file,base);
    if(!baseline[file]){try{const cached=await timed(u,{method:"GET",cache:"force-cache"},6500);if(cached.ok)baseline[file]=headersKey(cached);await cached.body?.cancel();}catch{}}
    u.searchParams.set("_bz_probe",probe);
    const r=await timed(u,{method:"HEAD",cache:"no-store"},6500);
    const value=headersKey(r);
    if(!r.ok||!value)return;
    if(!baseline[file])baseline[file]=value;
    else if(baseline[file]!==value)changed.add(file);
   }catch{}
  });
  store();
  if(changed.size){wanted=true;button.hidden=false;button.setAttribute("data-update-available","");if(status)status.textContent="A Barberz app update is available.";}
 }finally{running=false}
}
async function primeCustomerRelease(){
 const assets=new Set();
 await batches(customerPages,async file=>{
  const page=new URL(file,base);
  const r=await timed(page,{cache:"reload"},7500);
  if(!r.ok||r.redirected||!r.headers.get("content-type")?.includes("text/html"))throw Error("Page update failed");
  for(const u of pageAssets(await r.text(),page))assets.add(u);
 });
 await batches([...assets],async url=>{
  const r=await timed(url,{cache:"reload"},7500);
  if(!r.ok)throw Error("App file update failed");
  await r.arrayBuffer();
 });
}
button.addEventListener("click",async()=>{
 if(!installed()||!wanted||applying)return;
 if(navigator.onLine===false){button.textContent="Retry update";if(status)status.textContent="Connect to the internet to update Barberz.";return}
 applying=true;button.disabled=true;button.textContent="Updating…";if(status)status.textContent="Loading the latest Barberz update.";
 try{
  await primeCustomerRelease();
  try{sessionStorage.removeItem(storeKey)}catch{}
  const url=new URL(location.href);
  url.searchParams.set("_bz_update",Date.now().toString(36));
  location.replace(url.href);
 }catch{
  applying=false;button.disabled=false;button.textContent="Retry update";
  if(status)status.textContent="Could not load the update. Try again.";
 }
});
function recheck(){if(Date.now()-lastCheck>focusGap)void check();}
document.addEventListener("visibilitychange",recheck);
window.addEventListener("focus",recheck);
window.addEventListener("online",()=>void check());
window.addEventListener("pageshow",e=>{if(e.persisted)recheck()});
setInterval(check,interval);
void check();
})();
