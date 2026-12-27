'use strict';
// A dedicated origin is required; storage is never read on shared GitHub Pages.
function schoolsTabSession(win, configuredOrigin, authOrigin, now=()=>Date.now()){
 const idleMs=24*60*60*1000;
 let storage=null,familyStorage=null,key='',familyKey='';
 try{
  const u=new URL(configuredOrigin);
  if(u.protocol==='https:'&&u.origin===configuredOrigin&&u.origin===win.location.origin
     &&u.hostname.includes('.')&&!/(^|\.)(github\.io|githubusercontent\.com|supabase\.co)$/.test(u.hostname)
     &&win.top===win&&typeof authOrigin==='string'&&/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(authOrigin)){
   storage=win.sessionStorage;key='schools-tab-session-v2:'+authOrigin;
   if(typeof win.navigator?.locks?.request==='function'){familyStorage=win.localStorage;familyKey='schools-family-session-v1:'+authOrigin;}
  }
 }catch{}
 const clear=()=>{try{storage?.removeItem(key);storage?.removeItem('schools-tab-session-v1:'+authOrigin)}catch{}};
 const isToken=t=>typeof t==='string'&&t.length<=8192&&/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(t);
 const isRefresh=t=>typeof t==='string'&&t.length>0&&t.length<=4096&&/^[A-Za-z0-9._~-]+$/.test(t);
 const parseFamily=()=>{
  if(!familyStorage)return null;
  try{
   const v=JSON.parse(familyStorage.getItem(familyKey)??'null');
   if(!isToken(v?.access_token)||!isRefresh(v?.refresh_token)||!Number.isFinite(v?.expiresAt)
    ||!Number.isFinite(v?.lastOnline)||typeof v.familyId!=='string'||!v.familyId)return null;
   return {...v,family:true};
  }catch{return null;}
 };
 const clearFamily=(familyId)=>{
  if(!familyStorage)return;
  const prior=parseFamily();
  if(prior&&(!familyId||prior.familyId===familyId))try{familyStorage.removeItem(familyKey);}catch{}
 };
 return {
  clear,
  readFamily:parseFamily,
  clearFamily,
  familyAvailable:()=>!!familyStorage,
  familyChanged:event=>!!familyStorage&&event.storageArea===familyStorage&&(event.key===familyKey||event.key===null),
  familyLock:callback=>familyStorage?win.navigator.locks.request(familyKey,callback):callback(),
  saveFamily(session,expectedRefresh=null){
   const current=parseFamily();
   if(!familyStorage||!isToken(session?.access_token)||!isRefresh(session?.refresh_token)
    ||!Number.isFinite(session?.expiresAt)||!Number.isFinite(session?.lastOnline)||!session?.familyId)return false;
   if(expectedRefresh!==null&&(current?.familyId!==session.familyId||current?.refresh_token!==expectedRefresh))return false;
   try{
    familyStorage.setItem(familyKey,JSON.stringify({access_token:session.access_token,refresh_token:session.refresh_token,
     expiresAt:session.expiresAt,lastOnline:session.lastOnline,familyId:session.familyId}));
    clear();return true;
   }catch{return false;}
  },
  save(session){
   if(!storage)return;
   const expiresAt=session?.expiresAt,lastOnline=session?.lastOnline,current=now();
   if(!isToken(session?.access_token)||!isRefresh(session?.refresh_token)||!Number.isFinite(expiresAt)
    ||!Number.isFinite(lastOnline)||lastOnline>current||(session?.familyEligible!==true&&current-lastOnline>=idleMs)){clear();return;}
   try{storage.setItem(key,JSON.stringify({access_token:session.access_token,refresh_token:session.refresh_token,expiresAt,lastOnline,familyEligible:session.familyEligible===true}));
    storage.removeItem('schools-tab-session-v1:'+authOrigin);}catch{clear()}
  },
  restore(){
   if(!storage)return null;
   try{
    const navigation=win.performance.getEntriesByType('navigation')[0]?.type;
    if(navigation!=='reload'&&navigation!=='back_forward'){clear();return null}
    const saved=JSON.parse(storage.getItem(key)??'null'),current=now();
    if(!isToken(saved?.access_token)||!isRefresh(saved?.refresh_token)||!Number.isFinite(saved?.expiresAt)
     ||!Number.isFinite(saved?.lastOnline)||saved.lastOnline>current||(saved.familyEligible!==true&&current-saved.lastOnline>=idleMs)){clear();return null;}
    if(saved.familyEligible!==true)delete saved.familyEligible;
    return saved;
   }catch{clear();return null}
  }
 };
}
