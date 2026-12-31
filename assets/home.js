document.addEventListener('DOMContentLoaded',()=>{
 const S=Softqira,{el}=S,grid=document.getElementById('tool-grid');
 if(!grid||!window.SoftqiraCatalogue)return;
 const validTarget=value=>{try{const u=new URL(value);return u.origin==='https://www.softqira.com'&&u.pathname.startsWith('/tools/')&&!u.username&&!u.password?u.href:null}catch{return null}};
 function renderPage(items,favorites){
  grid.replaceChildren();
  for(const t of items){
   const favoriteId=t.pdfModes?.find(m=>favorites.has(m.id))?.id||t.favoriteId||t.id;
   const card=el('article','card'),icon=el('div','iconbox');
   icon.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(t.id==='qrcode'?'<path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h3v3h-3zM21 14v7h-7"/>':t.pdfModes?'<path d="M6 3h8l4 4v14H6zM14 3v5h4M9 13h6m-6 4h6"/>':'<rect x="3" y="4" width="18" height="16" rx="3"/><path d="m10 8 6 4-6 4z"/>')+'</svg>';
   const badge=el('span','status'+(t.status!=='open'?' locked':''),t.status==='locked'?'Locked':t.status!=='open'?'Status unavailable':t.featured?'Featured':'Available'),row=el('div','row');row.append(el('span','subtitle',t.category),badge);
   const thumbnail=S.safeMedia(t.thumbnail);if(thumbnail){const img=el('img');img.src=thumbnail;img.alt='';img.loading='lazy';img.referrerPolicy='no-referrer';img.style.cssText='width:100%;aspect-ratio:16/9;object-fit:cover;border-radius:12px';card.append(img)}
   const top=el('div','catalog-card-top');top.append(icon,favorites.button(favoriteId,t.name));card.append(top,row,el('h3','',t.name),el('p','',t.description));
   const link=el(t.status==='open'?'a':'button','btn '+(t.status==='open'?'primary':'quiet'),t.status==='open'?'Open tool →':t.status==='locked'&&t.passwordProtected?'Unlock tool':'Unavailable');
   if(t.status==='open'){const target=validTarget(t.href);if(target)link.href=target;else link.setAttribute('aria-disabled','true')}
   else if(t.status==='locked'&&t.passwordProtected&&validTarget(t.unlockHref))link.onclick=async()=>{const target=validTarget(t.unlockHref);if(await S.unlock(t.id))location.href=target};
   else link.disabled=true;
   card.append(link);grid.append(card);
  }
 }
 SoftqiraCatalogue.init({view:'tools',grid,controls:document.getElementById('categories'),pager:document.getElementById('tool-pager'),count:document.getElementById('tool-count'),notice:document.getElementById('tool-favorite-note'),renderPage,onResponse:c=>{S.ads(document.getElementById('home-ads'),c.ads||[],'home');S.ads(document.getElementById('catalog-ads'),c.ads||[],'catalog')}});
});
