// Favorites are account-scoped bookmarks, never local authentication state.
(()=>{
 const endpoint='https://accounts.softqira.com/api/favorites', accounts='https://accounts.softqira.com/';
 const valid=id=>typeof id==='string'&&/^[a-z0-9](?:[a-z0-9-]{0,98}[a-z0-9])?$/.test(id);
 const icon='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="m12 3 2.8 5.8 6.4.9-4.6 4.5 1.1 6.4-5.7-3-5.7 3 1.1-6.4L2.8 9.7l6.4-.9z"/></svg>';
 function create(kind,onChange,notice){
  let status='loading',items=new Set(),flight,pending=new Set(),error='';
  const notify=()=>{notice.textContent=error;onChange()};
  const signedOut=()=>{status='signedout';items.clear();error='';notify()};
  const request=(method,payload)=>fetch(endpoint,{method,mode:'cors',credentials:'include',cache:'no-store',...(payload?{headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)}:{})});
  async function refresh(){
   if(flight||pending.size)return flight;
   flight=(async()=>{try{
    const r=await request('GET');
    if(r.status===401){signedOut();return}
    if(!r.ok)throw Error();
    const p=await r.json();if(!Array.isArray(p.favorites))throw Error();
    items=new Set(p.favorites.filter(x=>x.kind===kind&&valid(x.itemId)).map(x=>x.itemId));
    status='ready';error='';notify();
   }catch{items.clear();status='error';error='Favorites are temporarily unavailable. Try again.';notify()}finally{flight=null}})();
   return flight;
  }
  async function toggle(id){
   if(!valid(id)||pending.has(id))return;
   if(status==='loading'||status==='error'){await refresh();if(status==='error')return}
   if(status==='signedout'){location.assign(accounts);return}
   if(status!=='ready'||pending.has(id))return;
   if(flight)await flight;
   if(status==='signedout'){location.assign(accounts);return}
   if(status!=='ready')return;
   const saved=!items.has(id);pending.add(id);error='';notify();
   try{
    const r=await request('PUT',{kind,itemId:id,saved});
    if(r.status===401){signedOut();return}
    if(r.status===409){error='Favorite limit reached. Remove a favorite before adding another.';return}
    if(!r.ok)throw Error();
    const result=await r.json();if(result.kind!==kind||result.itemId!==id||result.saved!==saved)throw Error();
    saved?items.add(id):items.delete(id);
   }catch{error='Could not save this favorite. Please try again.'}
   finally{pending.delete(id);notify()}
  }
  function button(id,name){
   const b=document.createElement('button');b.type='button';b.className='favorite-toggle';b.dataset.favoriteId=id;
   b.innerHTML=icon;b.setAttribute('aria-label',(items.has(id)?'Remove ':'Add ')+name+(items.has(id)?' from favorites':' to favorites'));b.setAttribute('aria-pressed',String(items.has(id)));b.title=b.getAttribute('aria-label');b.disabled=!valid(id)||pending.has(id);b.onclick=()=>toggle(id);return b;
  }
  function filter(active,onClick){
   const b=document.createElement('button');b.type='button';b.className='pill favorite-filter';b.innerHTML=icon+'<span>My Favorites</span>';b.setAttribute('aria-pressed',String(active));b.onclick=onClick;return b;
  }
  function empty(noun){
   const e=document.createElement('div');e.className='empty favorite-empty';
   if(status==='signedout'){e.textContent='Sign in to save your favorite '+noun+' and access them on any device. ';const a=document.createElement('a');a.href=accounts;a.textContent='Sign in';e.append(a)}
   else if(status==='loading')e.textContent='Loading your favorites…';
   else if(status==='error'){e.textContent='Your favorites could not load. ';const b=document.createElement('button');b.type='button';b.className='btn quiet';b.textContent='Retry';b.onclick=refresh;e.append(b)}
   else e.textContent='No favorite '+noun+' match. Use the star on a card to save it.';
   return e;
  }
  window.addEventListener('focus',refresh);window.addEventListener('pageshow',refresh);
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')refresh()});
  return {refresh,button,filter,empty,has:id=>items.has(id),ids:()=>[...items]};
 }
 window.SoftqiraFavorites={create};
})();
