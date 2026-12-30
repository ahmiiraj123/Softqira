/* Featured products are chosen from the real, authorised public catalogue.
   No sample data, no new access paths, no authentication/storage changes. */
document.addEventListener('DOMContentLoaded',async()=>{
 'use strict';
 const node=document.getElementById('sq-home-featured'),spot=document.getElementById('sq-spotlight-link');
 if(!node||!spot||!window.SoftqiraSearch||!window.Softqira)return;
 const SVG={qr:'<path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h3v3h-3zM21 14v7h-7"/>',wallet:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 10h18m-14 5h4m5 0h2"/>',reel:'<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 8h18M8 3l3 5m4-5 3 5m-8 4 5 3-5 3z"/>',games:'<path d="M7 7h10a5 5 0 0 1 5 5l-1 5a2 2 0 0 1-3 1l-3-3H9l-3 3a2 2 0 0 1-3-1l-1-5a5 5 0 0 1 5-5ZM6 11h4m-2-2v4m7-1h.01m3 2h.01"/>'};
 const makeIcon=key=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+SVG[key]+'</svg>';
 const make=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text)e.textContent=text;return e};
 const allowed={qrcode:'qr',hisab:'wallet',reel:'reel','games-city-driver':'games'};const summaries={qrcode:'Create and share QR codes',hisab:'Family money tracker',reel:'Create branded video intros','games-city-driver':'Browser driving game'};
 const publicItems=new Map(),dialog=document.getElementById('sq-liquid-detail');
 const read=async url=>{const response=await fetch(url,{cache:'no-cache'});if(!response.ok)throw Error('Directory unavailable');return response.json()};
 const available=i=>i.status==='Live'||i.status==='Available';
 const trustedHref=i=>{try{const u=new URL(i.href,location.origin);return ['https://www.softqira.com','https://hisab.softqira.com','https://games.softqira.com',location.origin].includes(u.origin)&&!u.username&&!u.password?i.href:null}catch{return null}};
 function card(item){const a=make('a','sq-l-product sq-l-product-'+allowed[item.id]);a.href=item.href;a.dataset.featureId=item.id;const art=make('span','sq-l-product-art'),glyph=make('span','sq-l-product-glyph');glyph.innerHTML=makeIcon(allowed[item.id]);art.append(glyph);const copy=make('span','sq-l-product-copy');copy.append(make('span','sq-l-kind',item.kind),make('strong','',item.name),make('small','',summaries[item.id]||item.description));const arrow=make('span','sq-l-product-arrow','→');arrow.setAttribute('aria-hidden','true');a.append(art,copy,arrow);return a}
 function details(item,source){if(!dialog||!window.SoftqiraLiquid?.openSheet)return false;document.getElementById('sq-detail-kind').textContent=item.kind;document.getElementById('sq-detail-icon').innerHTML=makeIcon(allowed[item.id]);document.getElementById('sq-detail-title').textContent=item.name;document.getElementById('sq-detail-description').textContent=item.description;document.getElementById('sq-detail-open').href=item.href;return window.SoftqiraLiquid.openSheet(dialog,source)}
 node.addEventListener('click',e=>{const a=e.target.closest('a[data-feature-id]');if(!a||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||e.button!==0)return;const item=publicItems.get(a.dataset.featureId);if(item&&details(item,a))e.preventDefault()});
 spot.addEventListener('click',e=>{if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||e.button!==0)return;const item=publicItems.get(spot.dataset.featureId);if(item&&details(item,spot))e.preventDefault()});
 try{
  const [catalog,apps,hosted,categories]=await Promise.allSettled([Softqira.api('/catalog'),read('/app-directory.json'),read('/hosted-tool-directory.json'),read('/category-registry.json')]);
  // A failed central status check must never present a protected tool or app as available.
  const c=catalog.status==='fulfilled'?catalog.value:null;
  const entries=SoftqiraSearch.buildIndex(c,apps.status==='fulfilled'?apps.value:[],hosted.status==='fulfilled'?hosted.value:[],categories.status==='fulfilled'?categories.value:[]);
  for(const item of entries){if(!Object.hasOwn(allowed,item.id)||!available(item)||!trustedHref(item))continue;
   if(item.id==='qrcode'){const states=[...(c?.projectStates||[]),...(c?.projects||[])].filter(x=>x.url==='https://qrcode.softqira.com/');if(!states.some(x=>x.stage==='Live'&&x.status==='open')||states.some(x=>['hidden','locked'].includes(x.status)))continue;}
   publicItems.set(item.id,item);
  }
  const qr=publicItems.get('qrcode');if(qr){spot.href=qr.href;spot.dataset.featureId=qr.id;spot.textContent='Open tool →';document.getElementById('sq-spotlight-eyebrow').textContent='Tool spotlight';const title=document.getElementById('sq-spotlight-title'),desktop=make('span','sq-l-desktop-copy'),phone=make('span','sq-l-mobile-copy');desktop.append('Create for',document.createElement('br'),'your next idea.');phone.append('Make it.',document.createElement('br'),'Scan it.');title.replaceChildren(desktop,phone);document.getElementById('sq-spotlight-description').textContent=qr.name;document.body.classList.add('sq-l-qr-available')}
  node.replaceChildren();for(const id of ['qrcode','hisab','reel','games-city-driver']){const item=publicItems.get(id);if(item)node.append(card(item))}
  if(!node.children.length)node.append(make('p','sq-l-feature-loading','Browse Tools and Web Apps for available products.'));
  window.SoftqiraLiquid?.refresh();
 }catch{node.replaceChildren(make('p','sq-l-feature-loading','Featured products could not load. Browse the categories above.'))}
});
