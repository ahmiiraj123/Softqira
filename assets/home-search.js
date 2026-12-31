document.addEventListener('DOMContentLoaded',()=>{
 'use strict';
 const form=document.getElementById('site-search-form'),input=document.getElementById('site-search'),clear=document.getElementById('site-search-clear'),status=document.getElementById('site-search-status'),results=document.getElementById('site-search-results'),more=document.getElementById('site-search-more'),examples=document.getElementById('site-search-examples');
 if(!form||!input||!clear||!status||!results||!more)return;
 let pending=null,timer=0,sequence=0,page=1;
 function node(tag,cls,value){const e=document.createElement(tag);if(cls)e.className=cls;if(value)e.textContent=value;return e}
 const pager=node('nav','site-search-pager'),prev=node('button','btn quiet','← Previous'),position=node('span','site-search-page-label');
 pager.setAttribute('aria-label','Search pagination');pager.hidden=true;prev.type='button';more.type='button';more.textContent='Next →';more.hidden=false;
 more.parentNode.insertBefore(pager,more);pager.append(prev,position,more);
 function render(data){
  results.replaceChildren();
  status.textContent=data.total?data.total+' result'+(data.total===1?'':'s')+'.':'No matching public tools, apps, categories, services or pages. Try another phrase.';
  for(const item of data.items){
   const li=node('li','site-search-item'),a=node('a','site-search-result');
   a.href=item.href;
   const body=node('div','site-search-copy'),head=node('div','site-search-title');
   head.append(node('strong','',item.name),node('span','site-search-kind',item.kind));
   body.append(head,node('p','',item.description));
   const action=node('div','site-search-action');if(item.status)action.append(node('span','site-search-state',item.status));
   const arrow=node('span','site-search-arrow','→');arrow.setAttribute('aria-hidden','true');action.append(arrow);a.append(body,action);li.append(a);results.append(li);
  }
  page=data.page;pager.hidden=data.pages<=1;prev.disabled=data.page<=1;more.disabled=data.page>=data.pages;
  position.textContent='Page '+data.page+' of '+data.pages;
  // The hero can use the authorised first page already supplied by the server.
  // Do not publish, store or pass along the actual search terms.
  document.dispatchEvent(new CustomEvent('sq:search-page',{detail:{items:data.items,page:data.page}}));
 }
 function reset(){
  clearTimeout(timer);pending?.abort();pending=null;sequence++;page=1;pager.hidden=true;results.replaceChildren();results.removeAttribute('aria-busy');
 }
 async function load(requestPage=1){
  const q=input.value.trim().slice(0,160);reset();if(!q)return;
  const ticket=sequence;pending=new AbortController();status.textContent='Searching the catalogue…';results.setAttribute('aria-busy','true');
  try{
   const response=await fetch('/api/public-catalog',{method:'POST',credentials:'omit',cache:'no-store',signal:pending.signal,headers:{'content-type':'application/json',accept:'application/json'},body:JSON.stringify({view:'search',q,page:requestPage})});
   if(!response.ok)throw Error('Catalogue unavailable');
   const data=await response.json();if(ticket!==sequence)return;
   if(!Array.isArray(data.items)||!Number.isInteger(data.page)||!Number.isInteger(data.pages))throw Error('Invalid page');
   render(data);
  }catch(err){
   if(ticket!==sequence||err.name==='AbortError')return;
   status.textContent='Search is temporarily unavailable. Try again in a moment.';
  }finally{if(ticket===sequence){results.removeAttribute('aria-busy');pending=null}}
 }
 function change(immediate=false){
  reset();const q=input.value.trim();clear.hidden=!q;if(examples)examples.hidden=!!q;
  status.textContent=q?'Searching the catalogue…':'';
  if(q){if(immediate)void load();else timer=setTimeout(()=>load(),220)}
 }
 input.addEventListener('input',()=>change());
 form.addEventListener('submit',e=>{e.preventDefault();change(true)});
 input.addEventListener('keydown',e=>{if(e.key==='Escape'&&input.value){e.preventDefault();input.value='';change()}});
 clear.addEventListener('click',()=>{input.value='';change();input.focus()});
 examples?.addEventListener('click',e=>{const b=e.target.closest('button[data-query]');if(!b)return;input.value=b.dataset.query;change(true);input.focus()});
 prev.addEventListener('click',async()=>{await load(page-1);if(!pager.hidden&&!prev.disabled)prev.focus();else results.querySelector('a')?.focus()});
 more.addEventListener('click',async()=>{await load(page+1);if(!pager.hidden&&!more.disabled)more.focus();else results.querySelector('a')?.focus()});
 change();
});
