document.addEventListener('DOMContentLoaded',async()=>{
 const S=Softqira,grid=document.getElementById('reel-grid'),pager=document.getElementById('reel-pager');if(!grid||!pager)return;
 const q=(new URLSearchParams(location.search).get('q')||'').slice(0,160);let page=1,sequence=0,abort=null;
 const previous=S.el('button','btn quiet','← Previous'),next=S.el('button','btn quiet','Next →'),position=S.el('span','catalogue-page-label');
 previous.type=next.type='button';previous.onclick=()=>load(page-1,true);next.onclick=()=>load(page+1,true);pager.append(previous,position,next);
 const placeholder='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="5" y="2" width="14" height="20" rx="3"/><path d="m10 8 5 4-5 4z"/></svg>';
 // A local still from the original Founder intro template. Catalogue-supplied
 // covers remain supported, with the bundled still as a reliable fallback.
 const founderCover=S.safePath('tools/reel/media/founder-intro-cover.webp');
 function coverFor(art,r){
  const fallback=r.id==='intro'?founderCover:null;
  const thumbnail=S.safeMedia(r.thumbnail)||fallback;
  if(!thumbnail){art.innerHTML=placeholder;return}
  const im=S.el('img','reel-cover-image');
  const describe=source=>source===fallback?'Founder intro template preview':(r.name||'Reel')+' template preview';
  const show=source=>{im.alt=describe(source);im.classList.toggle('reel-cover-founder',source===fallback);im.src=source};
  im.loading='lazy';im.decoding='async';im.referrerPolicy='no-referrer';
  im.addEventListener('error',()=>{
   if(fallback&&im.src!==fallback)show(fallback)
   else art.innerHTML=placeholder;
  });
  show(thumbnail);art.append(im);
 }
 function render(items){
  grid.replaceChildren();
  for(const r of items){
   const card=S.el('article','card'),art=S.el('div','reel-thumbnail');
   coverFor(art,r);
   const target=S.safeHttps(r.href),a=S.el(target?'a':'button','btn primary',target?'Edit reel →':'Unavailable');if(target)a.href=target;else{a.disabled=true;a.setAttribute('aria-disabled','true')}
   card.append(art,S.el('h3','',r.name),S.el('p','',r.description||'Customisable video template'),a);grid.append(card);
  }
  if(!items.length)grid.append(S.el('p','empty','No matching reel templates.'));
 }
 async function load(target=1,scroll=false){
  abort?.abort();abort=new AbortController();const ticket=++sequence;grid.setAttribute('aria-busy','true');
  const headers={'content-type':'application/json',accept:'application/json'},grant=sessionStorage.getItem('sq_unlock_reel');if(/^[a-f0-9]{64}$/.test(grant||''))headers['x-tool-grant']=grant;
  try{
   const response=await fetch('/api/public-catalog',{method:'POST',credentials:'omit',cache:'no-store',signal:abort.signal,headers,body:JSON.stringify({view:'reels',q,page:Math.max(1,target)})});
   if(!response.ok)throw Error(response.status===403?'This tool is unavailable or requires the access password.':'Unable to load templates. Please retry.');
   const data=await response.json();if(ticket!==sequence)return;
   if(!Array.isArray(data.items))throw Error('Unable to load templates. Please retry.');
   page=data.page;render(data.items);position.textContent='Page '+page+' of '+data.pages;previous.disabled=page<=1;next.disabled=page>=data.pages;pager.hidden=data.pages<=1;
   if(scroll)grid.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});
  }catch(e){
   if(ticket!==sequence||e.name==='AbortError')return;
   pager.hidden=true;grid.replaceChildren(S.el('p','notice',e.message||'Unable to load templates. Please retry.'));
  }finally{if(ticket===sequence)grid.removeAttribute('aria-busy')}
 }
 await S.guard('reel');
 let blocked=!!document.getElementById('sq-block');
 new MutationObserver(()=>{
  const now=!!document.getElementById('sq-block');if(blocked&&!now)void load();blocked=now;
 }).observe(document.body,{childList:true});
 void load();
});
