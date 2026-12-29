const safeTime=value=>typeof value==='string'?Date.parse(value):NaN;
const currentClock=()=>typeof performance!=='undefined'?performance.now():Date.now();
function localDay(value,zone){
 const parts=new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date(value));
 const fields=Object.fromEntries(parts.map(p=>[p.type,p.value]));
 return fields.year+'-'+fields.month+'-'+fields.day;
}
export function mountTodayTimetable(root,{call,active=()=>true,viewer='student',errorText=()=>'',clock=currentClock}){
 const doc=root.ownerDocument;
 const el=(tag,text,klass)=>{const n=doc.createElement(tag);if(text!==undefined)n.textContent=text;if(klass)n.className=klass;return n;};
 const message=(text,error=false)=>{const p=el('p',text,error?'note warn':'muted');p.setAttribute('role',error?'alert':'status');return p;};
 const heading=()=>el('h2','Today');
 let disposed=false,sequence=0,model=null,opening=false;
 const allowed=()=>!disposed&&active();
 const label=(value,zone,day)=>{
  const dayTag=localDay(value,zone);
  const style=dayTag===day?{hour:'numeric',minute:'2-digit'}:{weekday:'short',hour:'numeric',minute:'2-digit'};
  return new Intl.DateTimeFormat(undefined,{timeZone:zone,...style}).format(new Date(value));
 };
 function render(now){
  if(!allowed()||!model)return;
  const {zone,today,periods,running}=model;
  const banner=el('header',undefined,'timetable-today-heading');
  banner.append(heading(),el('p',new Intl.DateTimeFormat(undefined,{timeZone:zone,weekday:'long',day:'numeric',month:'long'}).format(new Date(now))+' · '+zone,'muted'));
  if(!running){root.replaceChildren(banner,message('No active timetable in your view.'));return;}
  if(!periods.length){root.replaceChildren(banner,message(viewer==='teacher'?'You have no assigned periods today.':'No periods are scheduled for your class today.'));return;}
  const list=el('ul',undefined,'timetable-today-periods');
  for(const p of periods){
   const item=el('li',undefined,'timetable-today-period'),id=el('div'),timing=el('div');
   const status=now>=p.end?'Finished':now>=p.start?'In progress':'Upcoming';
   id.append(el('strong',p.subject||'Subject'),el('small',[p.className,viewer==='teacher'?p.branch:null,p.room?'Room '+p.room:'Room not assigned'].filter(Boolean).join(' · '),'muted'));
   timing.append(el('span',label(p.start,zone,today)+' – '+label(p.end,zone,today)),el('span',status,status==='In progress'?'badge green':'badge'));
   item.append(id,timing);list.append(item);
  }
  root.replaceChildren(banner,list);
 }
 async function load(){
  if(!allowed()||opening)return;
  const run=++sequence;opening=true;
  root.replaceChildren(heading(),message('Loading today’s periods…'));
  try{
   const data=await call();if(!allowed()||run!==sequence)return;
   const now=safeTime(data?.server_now),zone=data?.time_zone,today=data?.today;
   if(!Array.isArray(data?.periods)||typeof zone!=='string'||!Number.isFinite(now)||localDay(now,zone)!==today||typeof data.rolling_active!=='boolean')throw Error('Invalid timetable');
   const periods=data.periods.map(row=>({start:safeTime(row?.begins_at),end:safeTime(row?.ends_at),
    subject:row?.subject_name,className:row?.class_name,branch:row?.branch_name,room:row?.room}))
    .filter(p=>Number.isFinite(p.start)&&Number.isFinite(p.end)&&p.end>p.start&&localDay(p.start,zone)<=today&&localDay(p.end-1,zone)>=today).sort((a,b)=>a.start-b.start);
   model={zone,today,periods,running:data.rolling_active,baseline:now,observed:clock()};
   render(now);
  }catch(e){
   if(allowed()&&run===sequence){
    model=null;
    const retry=el('button','Retry','quiet');retry.type='button';retry.addEventListener('click',()=>void load());
    const detail=e?.code?errorText(e):'';
    root.replaceChildren(heading(),message('Could not load today’s timetable.'+(detail?' '+detail:''),true),retry);
   }
  }finally{if(run===sequence)opening=false;}
 }
 function update(){
  if(!allowed()||!model||opening)return;
  const now=model.baseline+Math.max(0,clock()-model.observed);
  if(localDay(now,model.zone)!==model.today)void load();else render(now);
 }
 const timer=setInterval(update,30000);timer?.unref?.();
 doc.addEventListener?.('visibilitychange',update);
 void load();
 return ()=>{disposed=true;sequence++;clearInterval(timer);doc.removeEventListener?.('visibilitychange',update);};
}
