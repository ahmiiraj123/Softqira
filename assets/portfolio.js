document.addEventListener('DOMContentLoaded',()=>{
 const S=Softqira,{el}=S,services=document.getElementById('services'),design=document.getElementById('design'),kind=document.getElementById('kind');
 const selection=document.getElementById('service-category'),servicesPager=document.getElementById('service-pager'),designPager=document.getElementById('design-pager');
 function serviceCard(s){
  const card=el('article','service-card glass'),icon=el('div','tile-icon');
  icon.innerHTML='<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M8 6l-6 6 6 6m8-12 6 6-6 6M14 3l-4 18"/></svg>';
  const a=el('a','btn service-btn enquire','Enquire →');a.href='#enquire';a.dataset.service=s.name;
  card.append(icon,el('h3','',s.name),el('p','',s.description),a);return card;
 }
 async function request(payload,signal){
  const response=await fetch('/api/public-catalog',{method:'POST',credentials:'omit',cache:'no-store',signal,headers:{'content-type':'application/json',accept:'application/json'},body:JSON.stringify(payload)});
  if(!response.ok)throw Error('Service availability is temporarily unavailable.');
  const data=await response.json();if(!Array.isArray(data.items))throw Error('Unable to load services.');return data;
 }
 function pagerFor(nav,load){
  if(!nav)return null;
  const prev=el('button','btn quiet','← Previous'),next=el('button','btn quiet','Next →'),status=el('span','catalogue-page-label');let current=1;
  prev.type=next.type='button';prev.onclick=()=>load(current-1,true);next.onclick=()=>load(current+1,true);nav.append(prev,status,next);
  return {update(data){current=data.page;prev.disabled=current<=1;next.disabled=current>=data.pages;status.textContent='Page '+current+' of '+data.pages;nav.hidden=data.pages<=1},hide(){nav.hidden=true}};
 }
 let serviceAbort,designAbort,serviceTicket=0,designTicket=0,loadedServices=false,loadedDesign=false,loadedOptions=false;
 function selectedGroup(){return selection?.value||''}
 const serviceNav=pagerFor(servicesPager,loadServices),designNav=pagerFor(designPager,loadDesign);
 async function loadServices(page=1,scroll=false){
  if(!services)return;
  serviceAbort?.abort();serviceAbort=new AbortController();const ticket=++serviceTicket;
  const groups=[...services.querySelectorAll('[data-group]')],target=groups[0]?.querySelector('.grid');if(target)target.setAttribute('aria-busy','true');
  try{
   const data=await request({view:'services',page:Math.max(1,page),category:selectedGroup()},serviceAbort.signal);if(ticket!==serviceTicket)return;
   for(const group of groups){const list=data.items.filter(s=>s.category===group.dataset.group),grid=group.querySelector('.grid');grid?.replaceChildren(...list.map(serviceCard));group.hidden=!list.length;}
   if(!data.items.length&&groups.length){groups[0].hidden=false;target?.append(el('p','empty','No matching services.'))}
   serviceNav?.update(data);loadedServices=true;
   if(scroll)services.querySelector('.page-heading')?.scrollIntoView({block:'start',behavior:'instant'});
  }catch(e){
   if(ticket!==serviceTicket||e.name==='AbortError')return;
   groups.forEach((g,i)=>{g.hidden=i!==0;g.querySelector('.grid')?.replaceChildren()});
   const msg=el('p','empty','Service availability is temporarily unavailable. '),retry=el('button','btn quiet','Retry');retry.type='button';retry.onclick=()=>loadServices(page);msg.append(retry);target?.append(msg);serviceNav?.hide();
  }finally{if(ticket===serviceTicket&&target)target.removeAttribute('aria-busy')}
 }
 async function loadDesign(page=1,scroll=false){
  const grid=design?.querySelector('.grid');if(!grid)return;
  designAbort?.abort();designAbort=new AbortController();const ticket=++designTicket;grid.setAttribute('aria-busy','true');
  try{
   const data=await request({view:'services',page:Math.max(1,page),category:'creative'},designAbort.signal);if(ticket!==designTicket)return;
   grid.replaceChildren(...data.items.map(serviceCard));if(!data.items.length)grid.append(el('p','empty','No design services are currently listed.'));
   designNav?.update(data);loadedDesign=true;if(scroll)grid.scrollIntoView({block:'start',behavior:'instant'});
  }catch(e){
   if(ticket!==designTicket||e.name==='AbortError')return;
   const msg=el('p','empty','Service availability is temporarily unavailable. '),retry=el('button','btn quiet','Retry');retry.type='button';retry.onclick=()=>loadDesign(page);msg.append(retry);grid.replaceChildren(msg);designNav?.hide();
  }finally{if(ticket===designTicket)grid.removeAttribute('aria-busy')}
 }
 // Only service names, not full service cards, are requested when the enquiry
 // view is opened. Very large option sets can be extended one server page at a time.
 let optionPage=1,optionNames=[],optionPending=false;
 const moreOptions=el('button','btn quiet','Load more services');moreOptions.type='button';moreOptions.hidden=true;
 if(kind)kind.parentElement.append(moreOptions);
 moreOptions.onclick=()=>loadOptions(optionPage+1);
 async function loadOptions(page=1){
  if(!kind||optionPending)return;optionPending=true;moreOptions.disabled=true;
  try{
   const data=await request({view:'service-options',page});
   const previous=kind.value;optionPage=data.page;optionNames=[...new Set([...(page===1?[]:optionNames),...data.items.map(s=>s.name).filter(Boolean)])];
   if(previous&&previous!=='Other'&&!optionNames.includes(previous))optionNames.push(previous);
   kind.replaceChildren(new Option('Choose',''),...optionNames.filter(x=>x!=='Other').map(name=>new Option(name,name)),new Option('Other','Other'));kind.value=previous;moreOptions.hidden=data.page>=data.pages;loadedOptions=true;
  }catch{/* Keep the original enquiry choices and any chosen service available. */}
  finally{optionPending=false;moreOptions.disabled=false}
 }
 selection?.addEventListener('change',()=>loadServices());
 function showView(){
  const hash=location.hash.slice(1).split('?')[0];
  if(hash==='services'&&!loadedServices)void loadServices();
  if(hash==='design'&&!loadedDesign)void loadDesign();
  if((['enquire','contact'].includes(hash)||document.body.classList.contains('sq-contact-page'))&&!loadedOptions)void loadOptions();
 }
 window.addEventListener('hashchange',showView);showView();
});
