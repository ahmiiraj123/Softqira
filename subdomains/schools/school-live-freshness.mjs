// Read-only freshness coordination. It does not fetch, store credentials, write
// records, or render anything by itself. A mounted view supplies safe callbacks.
const starts=['change','focus','visible','online','manual','scope','poll'];
const ownScope=value=>{
 if(!value||typeof value!=='object')return null;
 const {schoolId,accountId,viewKey}=value;
 if(![schoolId,accountId,viewKey].every(v=>typeof v==='string'&&v.length>0&&v.length<=512))return null;
 return Object.freeze({schoolId,accountId,viewKey});
};
const keyFor=scope=>scope?JSON.stringify([scope.schoolId,scope.accountId,scope.viewKey]):null;
const validStamp=value=>typeof value==='string'&&value.length>0&&value.length<=512;
const interval=(n,fallback,min,max)=>Number.isFinite(n)?Math.max(min,Math.min(max,Math.round(n))):fallback;
export function createWorkspaceFreshness({
 getScope,mayRefresh=()=>false,read,apply,document:doc=globalThis.document,window:win=globalThis.window,
 now=()=>globalThis.performance?.now()??Date.now(),setTimer=(fn,ms)=>setTimeout(fn,ms),clearTimer=id=>clearTimeout(id),
 pollMs=30000,maxPollMs=120000,minGapMs=2500,timeoutMs=12000
}={}){
 if(typeof getScope!=='function'||typeof read!=='function'||typeof apply!=='function')throw TypeError('Freshness needs scope, read and apply callbacks.');
 const base=interval(pollMs,30000,500,300000),cap=interval(maxPollMs,Math.max(base,120000),base,600000),
  guardGap=interval(minGapMs,2500,0,60000),deadline=interval(timeoutMs,12000,250,90000);
 let running=false,scope=null,key=null,stamp=null,lastAttempt=-Infinity,quiet=0,failures=0,
  wake=null,wakeAt=Infinity,work=null,again=null;
 const foreground=()=>running&&!doc?.hidden&&doc?.visibilityState!=='hidden'&&win?.navigator?.onLine!==false;
 const scopeNow=()=>{try{return ownScope(getScope());}catch{return null;}};
 const safe=()=>{try{return mayRefresh(scope)===true;}catch{return false;}};
 const withTimer=(fn,ms)=>{const id=setTimer(fn,ms);id?.unref?.();return id;};
 function cancelWake(){
  if(wake!==null)clearTimer(wake);
  wake=null;wakeAt=Infinity;
 }
 function abortWork(){
  const old=work;work=null;again=null;
  if(old){clearTimer(old.timer);old.controller.abort();}
 }
 function pause(){cancelWake();abortWork();}
 function detectScope(){
  const next=scopeNow(),nextKey=keyFor(next);
  if(nextKey===key)return false;
  pause();scope=next;key=nextKey;stamp=null;lastAttempt=-Infinity;quiet=0;failures=0;
  return true;
 }
 function queue(delay,reason){
  if(!foreground()||!scope)return;
  const wait=Math.max(delay,guardGap-(now()-lastAttempt),0),at=now()+wait;
  if(wake!==null&&wakeAt<=at)return;
  cancelWake();wakeAt=at;
  wake=withTimer(()=>{wake=null;wakeAt=Infinity;void run(reason);},wait);
 }
 const nextQuiet=()=>Math.min(cap,Math.round(base*1.25**quiet));
 const nextFailure=()=>Math.min(cap,base*2**failures);
 function currentRecord(record){return work===record&&foreground()&&record.key===keyFor(scopeNow());}
 function timeout(record){
  if(work!==record)return;
  const changed=detectScope();
  if(changed){queue(0,'scope');return;}
  abortWork();
  failures=Math.min(10,failures+1);
  queue(nextFailure(),'poll');
 }
 async function run(reason){
  const changed=detectScope();
  if(!foreground()||!scope)return;
  if(work){again??=reason;return;}
  if(!safe()){queue(base,'poll');return;}
  if(!foreground()||key!==keyFor(scopeNow())){syncScope();return;}
  const record={key,scope,controller:new AbortController(),timer:null};
  work=record;lastAttempt=now();record.timer=withTimer(()=>timeout(record),deadline);
  let outcome='deferred';
  try{
   const why=changed?'scope':reason;
   const result=await read({scope:record.scope,signal:record.controller.signal,reason:why});
   if(!currentRecord(record)||!safe()||!currentRecord(record))return;
   if(!result||!validStamp(result.stamp))throw Error('Invalid freshness snapshot.');
   if(result.stamp===stamp){outcome='unchanged';return;}
   // Apply must be synchronous. Returning false leaves the version unapplied.
   const applied=apply({scope:record.scope,data:result.data,reason:why,stamp:result.stamp});
   if(applied&&typeof applied.then==='function'){
    Promise.resolve(applied).catch(()=>{});
    throw Error('Freshness apply must be synchronous.');
   }
   if(applied!==false&&currentRecord(record)){stamp=result.stamp;outcome='changed';}
  }catch{
   if(currentRecord(record))outcome='failed';
  }finally{
   if(work===record){
    clearTimer(record.timer);work=null;
    const pending=again;again=null;
    if(detectScope()){queue(0,'scope');return;}
    if(!foreground()||!scope)return;
    if(outcome==='failed'){failures=Math.min(10,failures+1);queue(nextFailure(),'poll');return;}
    if(outcome==='changed'){quiet=0;failures=0;}
    if(outcome==='unchanged'){quiet=Math.min(10,quiet+1);failures=0;}
    queue(pending?0:outcome==='deferred'?base:nextQuiet(),pending??'poll');
   }
  }
 }
 function syncScope(){
  const changed=detectScope();
  if(changed)queue(0,'scope');
  else if(!work&&wake===null)queue(base,'poll');
 }
 function requestRefresh(reason='manual'){
  if(!running)return;
  const changed=detectScope();
  if(!foreground()||!scope)return;
  const why=changed?'scope':starts.includes(reason)?reason:'manual';
  if(work){again??=why;return;}
  queue(0,why);
 }
 function seed(value){
  if(!running||!validStamp(value))return false;
  detectScope();if(!scope)return false;
  abortWork();stamp=value;quiet=0;failures=0;
  if(wake===null)queue(base,'poll');
  return true;
 }
 const visibility=()=>{if(foreground())requestRefresh('visible');else pause();};
 const focus=()=>requestRefresh('focus'),online=()=>requestRefresh('online'),offline=()=>pause();
 function start(){
  if(running)return;
  running=true;
  doc?.addEventListener?.('visibilitychange',visibility);
  win?.addEventListener?.('focus',focus);
  win?.addEventListener?.('online',online);
  win?.addEventListener?.('offline',offline);
  syncScope();
 }
 function stop(){
  if(!running)return;
  running=false;pause();scope=null;key=null;stamp=null;lastAttempt=-Infinity;quiet=0;failures=0;
  doc?.removeEventListener?.('visibilitychange',visibility);
  win?.removeEventListener?.('focus',focus);
  win?.removeEventListener?.('online',online);
  win?.removeEventListener?.('offline',offline);
 }
 return Object.freeze({start,stop,syncScope,requestRefresh,seed});
}
