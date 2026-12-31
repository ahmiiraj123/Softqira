/* Catalogue controls shared by the two public directory pages. Each response
   is a server-selected page; no browser-held master catalogue. */
(function(){
 'use strict';
 const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e};
 async function request(payload,signal){
  const response=await fetch('/api/public-catalog',{method:'POST',credentials:'omit',cache:'no-store',headers:{'content-type':'application/json',accept:'application/json'},body:JSON.stringify(payload),signal});
  if(!response.ok)throw Error('Live catalogue could not load.');
  const data=await response.json();
  if(!Array.isArray(data.items)||!Number.isInteger(data.total)||!Number.isInteger(data.page)||!Number.isInteger(data.pages))throw Error('Invalid catalogue page.');
  return data;
 }
 function init({view,grid,controls,pager,count,notice,errorNote,renderPage,onResponse=()=>{}}){
  let category='',favoriteOnly=false,q=(new URLSearchParams(location.search).get('q')||'').slice(0,160);
  let current=null,sequence=0,abort=null,lastFavoriteIds='',page=1;
  const plural=view==='tools'?'tools':'apps',noun=view==='tools'?'tool':'app';
  const previous=el('button','btn quiet','← Previous'),next=el('button','btn quiet','Next →'),pageLabel=el('span','catalogue-page-label');
  previous.type=next.type='button';previous.onclick=()=>load(page-1,true);next.onclick=()=>load(page+1,true);
  pager.append(previous,pageLabel,next);pager.hidden=true;
  const categoryWrap=el('label','catalogue-filter'),categoryText=el('span','catalogue-filter-label','Filter'),select=el('select','catalogue-select');
  select.setAttribute('aria-label','Filter '+plural+' by category');categoryWrap.append(categoryText,select);
  const favoritesWrap=el('span','catalogue-favorite'),queryWrap=el('span','catalogue-query');
  controls.append(categoryWrap,favoritesWrap,queryWrap);
  const allOption=el('option','',view==='tools'?'All tools':'All apps');allOption.value='';select.append(allOption);
  function setCategories(cats){
   const values=['',...cats];if(!values.includes(category))category='';
   select.replaceChildren(...values.map(c=>{const option=el('option','',c||allOption.textContent);option.value=c;return option}));select.value=category;
  }
  select.onchange=()=>{category=select.value;load(1)};
  function updateQuery(){
   queryWrap.replaceChildren();queryWrap.hidden=!q;
   if(!q)return;
   const label=el('span','catalogue-query-label','Search: '+q),clear=el('button','btn quiet','×');clear.type='button';clear.setAttribute('aria-label','Clear catalogue search');
   clear.onclick=()=>{q='';const u=new URL(location.href);u.searchParams.delete('q');history.replaceState(history.state,'',u);updateQuery();load(1)};
   queryWrap.append(label,clear);
  }
  updateQuery();
  function favoriteControl(){
   const old=document.activeElement===favoritesWrap.firstElementChild;
   const button=favorites.filter(favoriteOnly,()=>{favoriteOnly=!favoriteOnly;favoriteControl();load(1)});
   favoritesWrap.replaceChildren(button);if(old)button.focus({preventScroll:true});
  }
  const favorites=SoftqiraFavorites.create(noun,()=>{
   const ids=favorites.ids().join(',');
   if(favoriteOnly&&ids!==lastFavoriteIds){lastFavoriteIds=ids;load(page)}
   else if(current){renderCurrent()}
  },notice);
  favoriteControl();
  function renderCurrent(){
   if(!current)return;const prevId=document.activeElement?.dataset.favoriteId;
   if(!current.items.length)grid.replaceChildren(favoriteOnly?favorites.empty(plural):el('div','empty','No '+plural+' match your search.'));
   else renderPage(current.items,favorites);
   if(prevId){const btn=[...grid.querySelectorAll('[data-favorite-id]')].find(x=>x.dataset.favoriteId===prevId);(btn||favoritesWrap.querySelector('.favorite-filter'))?.focus({preventScroll:true})}
  }
  async function load(target=1,scroll=false){
   abort?.abort();abort=new AbortController();const ticket=++sequence;
   grid.setAttribute('aria-busy','true');errorNote&&(errorNote.textContent='');previous.disabled=next.disabled=true;
   const payload={view,page:Math.max(1,target),category,q};
   if(favoriteOnly){payload.favorites=favorites.ids();lastFavoriteIds=payload.favorites.join(',')}
   try{
    const data=await request(payload,abort.signal);if(ticket!==sequence)return;
    current=data;page=data.page;
    count.textContent=data.total+' '+(data.total===1?noun:plural);setCategories(data.categories||[]);
    renderCurrent();onResponse(data);
    const range=data.total?'Showing '+((data.page-1)*data.pageSize+1)+'–'+Math.min(data.total,data.page*data.pageSize)+' of '+data.total:'';
    pageLabel.textContent='Page '+data.page+' of '+data.pages+(range?' · '+range:'');previous.disabled=data.page<=1;next.disabled=data.page>=data.pages;pager.hidden=data.pages<=1;
    if(scroll)grid.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});
   }catch(err){
    if(ticket!==sequence||err.name==='AbortError')return;
    current=null;count.textContent='';pager.hidden=true;
    const msg=el('div','empty','The live catalogue is temporarily unavailable. Please try again. '),retry=el('button','btn quiet','Retry');retry.type='button';retry.onclick=()=>load(target);msg.append(retry);grid.replaceChildren(msg);
    if(errorNote)errorNote.textContent='Live availability could not be checked.';
   }finally{if(ticket===sequence)grid.removeAttribute('aria-busy')}
  }
  void favorites.refresh();
  void load();
  return {load,favorites};
 }
 window.SoftqiraCatalogue={init,request};
})();
