(()=>{'use strict';
 const account=document.getElementById('sq-game-account');if(!account)return;
 const make=(name,photo)=>{const el=document.createElement(photo?'img':'span');el.className='sq-game-avatar';if(photo){el.alt='';el.addEventListener('error',()=>{if(el.isConnected)el.replaceWith(make(name,null))},{once:true});el.src=photo}else{el.setAttribute('aria-hidden','true');el.textContent=(name||'A').trim().slice(0,1).toUpperCase()}return el};
 let running=false;
 function render(p){
  const name=typeof p?.name==='string'&&p.name.trim()?p.name.trim():'Account';
  const photo=typeof p?.photo==='string'&&p.photo.length<=90000&&/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(p.photo)?p.photo:null;
  const label=document.createElement('span');label.className='sq-game-account-label';label.textContent=p?name.split(/\s+/)[0]:'Sign in';
  account.replaceChildren(make(p?name:'?',photo),label);account.href='https://accounts.softqira.com/'+(p?'profile':'');account.setAttribute('aria-label',p?'Open your Softqira profile':'Sign in to Softqira');
 }
 async function refresh(){
  const games=location.origin==='https://games.softqira.com',bridge=window.SoftqiraSession;if((!games&&!bridge)||running)return;running=true;
  try{
   if(games){const r=await fetch('https://accounts.softqira.com/api/game-profile',{credentials:'include',mode:'cors',cache:'no-store',signal:AbortSignal.timeout(12000)});if(r.status===401){render(null);return}if(!r.ok)return;const data=await r.json();if(typeof data.profile?.name==='string')render(data.profile);return}
   let proof=await bridge.grant();if(!proof){render(null);return}
   const get=t=>fetch(bridge.gateway+'/api/profile',{headers:{Authorization:'Bearer '+t},cache:'no-store',signal:AbortSignal.timeout(12000)});
   let r=await get(proof);
   if(r.status===401){bridge.invalidate();proof=await bridge.grant();if(!proof){render(null);return}r=await get(proof)}
   if(r.status===401){render(null);return}if(!r.ok)return;
   const data=await r.json();if(data.profile&&typeof data.profile.name==='string')render(data.profile);
  }catch{}finally{running=false}
 }
 void refresh();window.addEventListener('focus',refresh);document.addEventListener('visibilitychange',()=>{if(!document.hidden)void refresh()});setInterval(()=>{if(!document.hidden)void refresh()},45000);
})();
