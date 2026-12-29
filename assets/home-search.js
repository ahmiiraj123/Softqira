document.addEventListener('DOMContentLoaded',()=>{
  'use strict';
  const form=document.getElementById('site-search-form'),input=document.getElementById('site-search'),clear=document.getElementById('site-search-clear'),status=document.getElementById('site-search-status'),results=document.getElementById('site-search-results'),more=document.getElementById('site-search-more'),examples=document.getElementById('site-search-examples');
  if(!form||!input||!window.SoftqiraSearch)return;
  const search=window.SoftqiraSearch;
  let entries=search.buildIndex(null),pending=false,ready=false,partial=false,limit=8;
  function node(tag,cls,value){const e=document.createElement(tag);if(cls)e.className=cls;if(value)e.textContent=value;return e}
  const json=async path=>{const response=await fetch(path,{cache:'no-cache'});if(!response.ok)throw Error('Search catalog unavailable');return response.json()};
  async function load(){
    if(pending||ready)return;
    pending=true;render();
    const [catalog,directory,hosted,categories]=await Promise.allSettled([Softqira.api('/catalog'),json('/app-directory.json'),json('/hosted-tool-directory.json'),json('/category-registry.json')]);
    entries=search.buildIndex(catalog.status==='fulfilled'?catalog.value:null,directory.status==='fulfilled'?directory.value:[],hosted.status==='fulfilled'?hosted.value:[],categories.status==='fulfilled'?categories.value:[]);
    partial=catalog.status==='rejected'||directory.status==='rejected'||categories.status==='rejected';
    pending=false;ready=true;render();
  }
  function render(){
    const q=input.value.trim();clear.hidden=!q;examples.hidden=!!q;results.replaceChildren();more.hidden=true;
    if(!q){status.textContent='';return}
    const ranked=search.rank(entries,q);
    const detail=pending?' Loading public catalog…':partial?' Some catalog results are unavailable. Try refreshing.':'';
    status.textContent=ranked.length?ranked.length+' result'+(ranked.length!==1?'s':'')+'.'+detail:pending?'Searching the catalog…':(partial?'No matches in the available public pages. Some catalog results could not load.':'No matching public tools, apps, categories, services or pages. Try another phrase.');
    for(const item of ranked.slice(0,limit)){
      const li=node('li','site-search-item'),a=node('a','site-search-result');
      a.href=item.href;
      const body=node('div','site-search-copy'),head=node('div','site-search-title');
      head.append(node('strong','',item.name),node('span','site-search-kind',item.kind));
      body.append(head,node('p','',item.description));
      const action=node('div','site-search-action');
      if(item.status)action.append(node('span','site-search-state',item.status));
      const arrow=node('span','site-search-arrow','→');arrow.setAttribute('aria-hidden','true');
      action.append(arrow);a.append(body,action);li.append(a);results.append(li);
    }
    more.hidden=ranked.length<=limit;
  }
  function change(){limit=8;render();if(input.value.trim())void load()}
  input.addEventListener('input',change);
  form.addEventListener('submit',e=>{e.preventDefault();change()});
  input.addEventListener('keydown',e=>{if(e.key==='Escape'&&input.value){e.preventDefault();input.value='';change()}});
  clear.addEventListener('click',()=>{input.value='';change();input.focus()});
  examples.addEventListener('click',e=>{const b=e.target.closest('button[data-query]');if(!b)return;input.value=b.dataset.query;change();input.focus()});
  more.addEventListener('click',()=>{const firstNew=limit;limit+=12;render();results.querySelectorAll('a')[firstNew]?.focus()});
  render();
});
