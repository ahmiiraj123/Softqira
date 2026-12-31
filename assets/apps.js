document.addEventListener('DOMContentLoaded',()=>{
 const grid=document.getElementById('app-grid'),{el}=Softqira;
 if(!grid||!window.SoftqiraCatalogue)return;
 function renderPage(items,favorites){
  grid.replaceChildren();
  for(const mode of ['shared','independent']){
   const group=items.filter(a=>a.accountMode===mode);if(!group.length)continue;
   const segment=el('section','catalog-segment'),heading=el('div','catalog-segment-heading'),label=el('div'),cards=el('div','grid');
   label.append(el('h3','',mode==='shared'?'Shared Softqira Account':'Independent Apps'),el('p','',mode==='shared'?'Use your existing Softqira sign-in.':'Each app has its own sign-in or independent access.'));
   heading.append(label,el('span','segment-count',group.length+' '+(group.length===1?'app':'apps')+' on this page'));segment.append(heading,cards);grid.append(segment);
   for(const a of group){
    const locked=a.status==='locked',active=a.status==='open'&&a.href==='https://'+a.slug+'.softqira.com/',prototype=['bloodlink','by-tahira-booking','bitepilot'].includes(a.slug);
    const card=el('article','card app-card'),icon=el('div','iconbox'),row=el('div','row');
    icon.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="3"/><path d="M3 9h18m-6 4 3 3-3 3m-3-3H7"/></svg>';
    row.append(el('span','subtitle',a.category),el('span','status'+(!active?' locked':''),locked?'Locked':active?(prototype?'Preview live':'Live'):'Coming Soon'));
    const thumbnail=Softqira.safeMedia(a.thumbnail);if(thumbnail){const img=el('img');img.src=thumbnail;img.alt='';img.loading='lazy';img.referrerPolicy='no-referrer';img.style.cssText='width:100%;aspect-ratio:16/9;object-fit:cover;border-radius:12px';card.append(img)}
    const top=el('div','catalog-card-top');top.append(icon,favorites.button(a.slug,a.name));card.append(top,row,el('h3','',a.name),el('p','',a.description),el('div','app-domain',a.slug+'.softqira.com'));
    const link=el(active?'a':'button','btn '+(active?'primary':'quiet'),active?'Open app →':locked?'Locked':'Coming Soon');if(active)link.href=a.href;else{link.disabled=true;link.setAttribute('aria-disabled','true')}card.append(link);
    if(typeof a.info==='string'&&/^\/products\/[a-z0-9-]+\/$/.test(a.info)){const info=el('a','btn quiet','Learn more');info.href=a.info;card.append(info)}cards.append(card);
   }
  }
 }
 SoftqiraCatalogue.init({view:'apps',grid,controls:document.getElementById('app-filters'),pager:document.getElementById('app-pager'),count:document.getElementById('app-count'),notice:document.getElementById('app-favorite-note'),errorNote:document.getElementById('app-status-note'),renderPage});
});
