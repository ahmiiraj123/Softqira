import {isViewAccessDenied,mountedLiveView} from './school-mounted-live-view.mjs?v=1';
import {guardianAttendanceChildren} from './school-guardian-attendance.mjs?v=1';
const dayMs=86400000;
const clockNow=()=>globalThis.performance?.now()??Date.now();
export function guardianTimetableDayShift(value,amount){
 if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value)||!Number.isInteger(amount))return null;
 const d=Date.parse(value+'T00:00:00Z');
 if(!Number.isFinite(d)||new Date(d).toISOString().slice(0,10)!==value)return null;
 const shifted=new Date(d+amount*dayMs);
 return Number.isFinite(+shifted)?shifted.toISOString().slice(0,10):null;
}
const validDay=value=>typeof value==='string'&&guardianTimetableDayShift(value,0)===value;
function localDay(instant,timeZone){
 const f=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone,year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(instant).map(x=>[x.type,x.value]));
 return f.year+'-'+f.month+'-'+f.day;
}
export function guardianTimetableModel(data){
 const zone=data?.time_zone,server=Date.parse(data?.server_now);
 if(typeof zone!=='string'||!Number.isFinite(server)||!Array.isArray(data?.periods)||
   ![data.date,data.today,data.min_date,data.max_date].every(validDay)||
   !(data.min_date<=data.date&&data.date<=data.max_date&&data.min_date<=data.today&&data.today<=data.max_date)||
   localDay(server,zone)!==data.today||typeof data.rolling_active!=='boolean')throw Error('Invalid timetable.');
 const periods=data.periods.map(p=>({subject:p?.subject_name,className:p?.class_name,room:p?.room,
  start:Date.parse(p?.begins_at),end:Date.parse(p?.ends_at)}))
  .filter(p=>Number.isFinite(p.start)&&Number.isFinite(p.end)&&p.end>p.start&&localDay(p.start,zone)<=data.date&&localDay(p.end-1,zone)>=data.date)
  .sort((a,b)=>a.start-b.start||a.end-b.end);
 return {date:data.date,today:data.today,min:data.min_date,max:data.max_date,zone,server,running:data.rolling_active,periods};
}
export async function mountGuardianTimetable(root,{call,current=()=>true,errorText=()=> 'Try again.',clock=clockNow,freshnessScope,freshnessFactory}){
 let generation=0,disposed=false,timer=null,children=[],chosen=null;
 const active=()=>!disposed&&current();
 const stop=()=>{if(timer!==null)clearInterval(timer);timer=null;};
 if(!active())return ()=>{};
 let loaded=null,busy=false,controls=null;
 const cleanup=()=>{disposed=true;generation++;stop();freshness.stop();};
 const doc=root.ownerDocument;
 if(doc.head&&!doc.querySelector('[data-student-schedule-style]')){
  const css=doc.createElement('link');
  css.rel='stylesheet';css.href=new URL('./school-student-timetable-style.css?v=1',import.meta.url).href;
  css.setAttribute('data-student-schedule-style','');doc.head.append(css);
 }
 const el=(tag,label,cls)=>{const e=doc.createElement(tag);if(label!=null)e.textContent=label;if(cls)e.className=cls;return e;};
 const button=(label,press)=>{const b=el('button',label,'quiet');b.type='button';b.addEventListener('click',press);return b;};
 const heading=el('header',null,'card row'),childLabel=el('label','Child'),select=el('select'),status=el('p',null,'muted'),pane=el('section',null,'stack');
 heading.hidden=true;childLabel.append(select);heading.append(childLabel);status.setAttribute('role','status');
 pane.setAttribute('aria-label','Linked child timetable');root.replaceChildren(heading,status,pane);
 const retryLinks=()=>button('Refresh linked children',()=>void loadChildren());
 const scopeKey=()=>active()&&chosen&&loaded?['guardian-timetable',chosen,loaded.date].join(':'):null;
 const freshness=mountedLiveView({scope:freshnessScope,doc,factory:freshnessFactory,key:scopeKey,
  safe:()=>!!loaded&&!busy&&controls?.date.value===loaded.date&&doc.activeElement!==controls?.date,
  projection:value=>value?.denied?value:{...value,server:undefined},
  async read(signal){
   const id=chosen,date=loaded.date;
   try{
    const data=guardianTimetableModel(await call('schools_guardian_timetable_day',{p_student_id:id,p_day:date},{signal}));
    if(data.date!==date)throw Error('Unexpected timetable date.');
    return data;
   }catch(error){if(isViewAccessDenied(error))return {denied:true};throw error;}
  },
  apply(data){
   if(!active()||busy||!loaded||controls?.date.value!==loaded.date||doc.activeElement===controls?.date)return false;
   if(data.denied){clearRevoked();return true;}
   const child=children.find(c=>c.id===chosen),run=generation;
   if(!child||data.date!==loaded.date)return false;
   const focused=Object.keys(controls).find(key=>controls[key]===doc.activeElement);
   loaded=data;paint(data,child,focused,()=>active()&&run===generation);return true;
  }
 });
 function clearRevoked(){
  generation++;stop();loaded=null;controls=null;children=[];chosen=null;heading.hidden=true;select.replaceChildren();freshness.syncScope();
  status.textContent='Timetable for this child is no longer available.';pane.replaceChildren(retryLinks());
 }
 async function draw(day=null,focused=null){
  if(!active()||!children.some(c=>c.id===chosen))return;
  stop();const run=++generation,id=chosen,child=children.find(c=>c.id===id);
  const live=()=>active()&&run===generation;
  busy=true;loaded=null;controls=null;freshness.syncScope();
  status.textContent='Timetable for '+child.display_name;
  pane.replaceChildren(el('p','Loading timetable…','muted'));
  try{
   const data=guardianTimetableModel(await call('schools_guardian_timetable_day',{p_student_id:id,p_day:day}));
   if(!live())return;
   if(day&&day!==data.date)throw Error('Unexpected timetable date.');
   loaded=data;paint(data,child,focused,live);freshness.seed(data);
  }catch(e){
   if(!live())return;
   if(isViewAccessDenied(e))clearRevoked();
   else{
    loaded=null;controls=null;
    status.textContent='Could not load this day. '+errorText(e);pane.replaceChildren(button('Retry',()=>void draw(day)));
   }
  }finally{if(active()&&(run===generation||!chosen)){busy=false;freshness.syncScope();}}
 }
 function paint(data,child,focused,live){
   stop();
   const fmt=new Intl.DateTimeFormat(undefined,{timeZone:'UTC',weekday:'long',day:'numeric',month:'short'});
   const timeFmt=new Intl.DateTimeFormat('en-GB',{timeZone:data.zone,hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
   const time=value=>{
    const date=localDay(value,data.zone);
    return timeFmt.format(value)+(date===data.date?'':' ('+fmt.format(new Date(date+'T00:00:00Z'))+')');
   };
   const nav=el('form',null,'row timetable-day-nav'),label=el('label','Choose date'),field=el('input');field.type='date';
   field.value=data.date;field.min=data.min;field.max=data.max;field.required=true;label.append(field);
   const prev=button('Previous day',()=>void draw(guardianTimetableDayShift(data.date,-1),'prev')),
    next=button('Next day',()=>void draw(guardianTimetableDayShift(data.date,1),'next')),
    today=button('Today',()=>void draw(null,'today')),go=el('button','Go','quiet');
   prev.disabled=data.date<=data.min;next.disabled=data.date>=data.max;today.disabled=data.date===data.today;go.type='submit';
   nav.append(prev,today,label,go,next);nav.addEventListener('submit',e=>{
    e.preventDefault();if(!live())return;
    if(validDay(field.value)&&field.value>=data.min&&field.value<=data.max)void draw(field.value,'date');
    else{status.textContent='Choose a date within 30 days of today.';field.focus();}
   });
   const hero=el('section',null,'card student-schedule-hero');
   hero.append(el('p','LESSON AGENDA','student-schedule-kicker'),el('h2','Class schedule'),
    el('p','Published periods for '+child.display_name+' · '+data.zone),nav);
   const agenda=el('div',null,'student-schedule-agenda');
   const card=el('section',null,'card student-schedule-day'),dayHead=el('header'),dayCopy=el('div'),dayHeading=el('h3');
   const dateTime=el('time',fmt.format(new Date(data.date+'T00:00:00Z')));dateTime.setAttribute('datetime',data.date);
   dayHeading.append(dateTime);
   dayCopy.append(el('p',data.date===data.today?'Today':data.date<data.today?'Past':'Upcoming','student-schedule-kicker'),dayHeading);
   const count=data.running?data.periods.length:0;
   dayHead.append(dayCopy,el('span',count+(count===1?' lesson':' lessons')));card.append(dayHead);
   if(!data.running)card.append(el('p','No active timetable for this child.','muted'));
   else if(!count)card.append(el('p',data.date<data.today?'No verified schedule history for this date.':'No published periods for this date.','muted'));
   const marks=[];
   if(count){
    const periods=el('ol');
    for(const p of data.periods){
     const item=el('li'),info=el('div'),badge=el('span');
     info.append(el('strong',p.subject||'Scheduled lesson'),el('span',[p.className,p.room?'Room '+p.room:'Room not assigned'].filter(Boolean).join(' · '),'student-schedule-meta'),badge);
     item.append(el('span',time(p.start)+'–'+time(p.end),'student-schedule-time'),info);
     periods.append(item);marks.push({badge,p});
    }
    card.append(periods);
   }
   agenda.append(card);pane.replaceChildren(hero,agenda);controls={prev,next,today,date:field,go};
   const observed=clock(),repaint=()=>{
    if(!live())return;
    const now=data.server+Math.max(0,clock()-observed);
    if(data.date===data.today&&localDay(now,data.zone)!==data.today){if(!doc.hidden&&doc.visibilityState!=='hidden')void draw();return;}
    for(const {badge,p} of marks){
     const started=now>=p.start,finished=now>=p.end;
     badge.textContent=finished?'Finished':started?'In progress':'Upcoming';
     badge.className=started&&!finished?'badge green':'badge';
    }
   };
   repaint();
   if(data.date===data.today){
    const tick=setInterval(()=>{if(live())repaint();else clearInterval(tick);},30000);
    tick?.unref?.();timer=tick;
   }
   if(focused){const target=controls[focused];(target?.disabled?field:target)?.focus();}
 }
 async function loadChildren(){
  if(!active())return;
  stop();const run=++generation;loaded=null;controls=null;freshness.syncScope();heading.hidden=true;status.textContent='Loading verified links…';pane.replaceChildren();
  try{
   const rows=await call('schools_guardian_attendance_children',{});
   if(!active()||run!==generation)return;
   children=guardianAttendanceChildren(rows);
   if(!children.length){chosen=null;status.textContent='No verified child accounts are linked to this school.';return;}
   select.replaceChildren(...children.map(c=>{const option=el('option',c.display_name);option.value=c.id;return option;}));
   chosen=children.some(c=>c.id===chosen)?chosen:children[0].id;
   select.value=chosen;heading.hidden=children.length===1;
   await draw();
  }catch(e){
   if(active()&&run===generation){status.textContent='Could not load verified links.';pane.replaceChildren(retryLinks());}
  }
 }
 select.addEventListener('change',()=>{
  if(!active()||select.value===chosen||!children.some(c=>c.id===select.value))return;
  chosen=select.value;void draw();
 });
 await loadChildren();return cleanup;
}
