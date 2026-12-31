// Canonical public cross-product section, shared by all Apps, Tools and Games.
// No personal identifiers, analytics, cookies, credentials or external scripts.
export const discoveryEndpoint='https://www.softqira.com/api/discover-products';
export const discoveryCSS=String.raw`
#sq-product-discovery{box-sizing:border-box;display:block;position:relative;isolation:isolate;width:calc(100% - 32px);max-width:960px;margin:24px auto;padding:18px 20px;border:1px solid color-mix(in srgb,currentColor 14%,transparent);border-radius:22px;background:color-mix(in srgb,currentColor 5%,transparent);text-align:start;color:inherit;font:inherit;line-height:1.45}
#sq-product-discovery *{box-sizing:border-box}
#sq-product-discovery .sq-disc-head{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}
#sq-product-discovery h2{font:700 17px/1.3 system-ui,sans-serif;margin:0;color:inherit;letter-spacing:-.02em}
#sq-product-discovery .sq-disc-note{font:400 13px/1.4 system-ui,sans-serif;margin:4px 0 0;color:inherit;opacity:.76}
#sq-product-discovery a{color:inherit;text-decoration:none}
#sq-product-discovery .sq-disc-all{font:650 13px/1.4 system-ui,sans-serif;display:inline-flex;align-items:center;gap:6px;padding:10px 12px;border-radius:12px;border:1px solid color-mix(in srgb,currentColor 16%,transparent);white-space:nowrap}
#sq-product-discovery .sq-disc-list{list-style:none;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin:12px 0 0;padding:0}
#sq-product-discovery .sq-disc-list:empty{display:none}
#sq-product-discovery .sq-disc-list li{margin:0;padding:0;min-width:0}
#sq-product-discovery .sq-disc-link{min-height:58px;display:flex;align-items:center;justify-content:space-between;gap:8px;padding:12px;border-radius:14px;background:color-mix(in srgb,currentColor 5%,transparent);border:1px solid color-mix(in srgb,currentColor 13%,transparent);transition:background .15s ease,transform .15s ease;line-height:1.25}
#sq-product-discovery .sq-disc-link strong{font:650 14px/1.3 system-ui,sans-serif;display:block;color:inherit;overflow-wrap:anywhere}
#sq-product-discovery .sq-disc-link small{font:400 12px/1.3 system-ui,sans-serif;display:block;margin-top:4px;opacity:.72;color:inherit}
#sq-product-discovery a:hover{background:color-mix(in srgb,currentColor 10%,transparent)}
#sq-product-discovery a:focus-visible{outline:2px solid currentColor;outline-offset:3px}
#sq-product-discovery .sq-disc-link:active{transform:scale(.98)}
@media(max-width:560px){#sq-product-discovery{padding:15px;margin:20px auto}#sq-product-discovery .sq-disc-list{grid-template-columns:1fr}#sq-product-discovery .sq-disc-head{align-items:flex-start}}
@media(prefers-reduced-motion:reduce){#sq-product-discovery .sq-disc-link{transition:none}}
`;
export const discoveryClient=String.raw`(()=>{
 const section=document.getElementById('sq-product-discovery');if(!section)return;
 const list=section.querySelector('.sq-disc-list'),exclude=section.dataset.exclude||'';
 const endpoint='https://www.softqira.com/api/discover-products?exclude='+encodeURIComponent(exclude);
 let started=false;
 const safe=(i)=>{if(!i||typeof i.id!=='string'||!/^[a-z0-9-]{1,100}$/.test(i.id)||i.id===exclude||typeof i.name!=='string'||typeof i.category!=='string'||typeof i.href!=='string')return false;try{const u=new URL(i.href);return u.protocol==='https:'&&!u.port&&!u.username&&!u.password&&!u.search&&!u.hash&&((u.hostname===i.id+'.softqira.com'&&u.pathname==='/')||(u.hostname==='www.softqira.com'&&/^\/tools\/[a-z0-9-]+\/?$/.test(u.pathname)));}catch{return false}};
 async function load(){if(started)return;started=true;const abort=new AbortController(),timer=setTimeout(()=>abort.abort(),6500);try{
 const response=await fetch(endpoint,{credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',signal:abort.signal});if(!response.ok)return;const body=await response.json();if(!Array.isArray(body.items))return;
 const fragment=document.createDocumentFragment(),seen=new Set();for(const item of body.items.filter(safe).slice(0,3)){if(seen.has(item.id))continue;seen.add(item.id);const li=document.createElement('li'),anchor=document.createElement('a'),text=document.createElement('span'),title=document.createElement('strong'),detail=document.createElement('small'),arrow=document.createElement('span');anchor.className='sq-disc-link';anchor.href=item.href;anchor.rel='noreferrer';title.textContent=item.name.slice(0,120);detail.textContent=item.category.slice(0,80);arrow.textContent='→';arrow.setAttribute('aria-hidden','true');text.append(title,detail);anchor.append(text,arrow);li.append(anchor);fragment.append(li)}list.replaceChildren(fragment);
 }catch{}finally{clearTimeout(timer)}}
 if('IntersectionObserver' in window){const observer=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)){observer.disconnect();load()}},{rootMargin:'160px'});observer.observe(section)}else load();
})();`;
export function discoverySection(slug){
 if(!/^[a-z0-9-]{1,100}$/.test(slug))return '';
 return '<section id="sq-product-discovery" data-exclude="'+slug+'" aria-labelledby="sq-disc-title"><div class="sq-disc-head"><div><h2 id="sq-disc-title">Explore more from Softqira</h2><p class="sq-disc-note">Discover useful tools and other apps.</p></div><a class="sq-disc-all" href="https://www.softqira.com/apps" rel="noreferrer">Browse all apps <span aria-hidden="true">→</span></a></div><ul class="sq-disc-list" aria-label="Other Softqira products"></ul></section>';
}
export function allowDiscoveryPolicy(policy){
 if(!/\b(?:connect-src|default-src)\b/.test(policy)||policy.includes(discoveryEndpoint))return policy;
 if(/(?:^|;)\s*connect-src\s+[^;]*/.test(policy))return policy.replace(/((?:^|;)\s*connect-src\s+)([^;]*)/,(m,p,s)=>p+s.trim().replace(/^'none'$/,'')+' '+discoveryEndpoint);
 const fallback=policy.match(/(?:^|;)\s*default-src\s+([^;]*)/)?.[1]?.trim()||'';
 return policy.replace(/;?\s*$/,'; connect-src '+(fallback==="'none'"?'':fallback+' ')+discoveryEndpoint);
}
export function injectDiscovery(html,slug){
 if(html.includes('id="sq-product-discovery"')||!/<\/(?:body|html)>/i.test(html))return html;
 const section=discoverySection(slug);if(!section)return html;
 let next=html.replace(/<meta\b[^>]*http-equiv=["']Content-Security-Policy["'][^>]*>/gi,tag=>tag.replace(/(content=["])([^"]*)(["])/i,(_,a,b,c)=>a+allowDiscoveryPolicy(b)+c));
 const assets='<link rel="stylesheet" href="/sq-discovery.css?v=1"><script defer src="/sq-discovery.js?v=1"></script>';
 if(/<\/head>/i.test(next))next=next.replace(/<\/head>/i,assets+'</head>');else if(/<style\b/i.test(next))next=next.replace(/<style\b/i,assets+'<style');else return html;
 // Place before the ordinary footer where it exists; otherwise after the app
 // render root, not inside a form, dialog, order workflow or user profile.
 return /<footer(?:\s|>)/i.test(next)?next.replace(/<footer(?=\s|>)/i,section+'<footer'):next.replace(/<\/(?:body|html)>/i,m=>section+m);
}
