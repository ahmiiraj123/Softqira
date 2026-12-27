import {createWorkspaceFreshness} from './school-live-freshness.mjs?v=1';

export const isViewAccessDenied=error=>error?.code==='42501'||[401,403].includes(error?.status);

// View keys contain only already-authorized local selectors, never credentials.
// Keep one comparison per mounted view; no persistent cache or network in this adapter.
export function mountedLiveView({scope,key,safe,read,apply,projection=value=>value,doc,
 factory=createWorkspaceFreshness}){
 if(!scope?.schoolId||!scope?.accountId)return {seed(){},syncScope(){},stop(){}};
 let priorKey=null,prior=null,version=0;
 const stamp=(key,value)=>{
  const next=JSON.stringify(projection(value));
  if(key!==priorKey||next!==prior){priorKey=key;prior=next;version++;}
  return String(version);
 };
 const coordinator=factory({
  document:doc,window:doc.defaultView,
  getScope:()=>{const viewKey=key();return viewKey?{schoolId:scope.schoolId,accountId:scope.accountId,viewKey}:null;},
  mayRefresh:()=>safe(),
  async read({scope:current,signal}){
   const value=await read(signal);
   if(signal.aborted||key()!==current.viewKey)throw Error('View changed');
   return {stamp:stamp(current.viewKey,value),data:value};
  },
  apply:({data})=>apply(data)
 });
 coordinator.start();
 return {seed(value){const current=key();if(current)coordinator.seed(stamp(current,value));},
  syncScope:()=>coordinator.syncScope(),stop:()=>coordinator.stop()};
}
