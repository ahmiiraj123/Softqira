const statuses={
 present:{label:'Present',short:'Present',bg:'#dcfce7',ink:'#14532d',border:'#86d39e'},
 absent:{label:'Absent',short:'Absent',bg:'#fee2e2',ink:'#7f1d1d',border:'#f5a8a8'},
 excused:{label:'Excused / approved leave',short:'Excused',bg:'#ede9fe',ink:'#4c1d95',border:'#c6b4f2'},
 late:{label:'Late',short:'Late',bg:'#fef3c7',ink:'#78350f',border:'#e0bf65'},
 unmarked:{label:'Unmarked',short:'Unmarked',bg:'#f1f5f9',ink:'#334155',border:'#cbd5e1'},
 future:{label:'Future',short:'Future',bg:'#f8fafc',ink:'#526277',border:'#e2e8f0'}
};
const weekdayLabels=['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];
const dateOk=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&v>='0001-01-01'&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
const monthOk=v=>typeof v==='string'&&/^\d{4}-\d{2}$/.test(v)&&dateOk(v+'-01');
const utcDate=v=>new Date(v+'T00:00:00Z');
const monthLabel=new Intl.DateTimeFormat(undefined,{month:'long',year:'numeric',timeZone:'UTC'});
const dayLabel=new Intl.DateTimeFormat(undefined,{weekday:'long',day:'numeric',month:'long',year:'numeric',timeZone:'UTC'});
const lessonStatuses=['present','absent','excused','late','unmarked'];
const percentage=new Intl.NumberFormat(undefined,{maximumFractionDigits:1,style:'percent'});
const countOf=(counts,key)=>Number.isSafeInteger(counts?.[key])&&counts[key]>=0?counts[key]:0;
export function lessonShares(counts){
 const total=lessonStatuses.reduce((sum,key)=>sum+countOf(counts,key),0);
 return lessonStatuses.flatMap(status=>{
  const count=countOf(counts,status);
  return count&&total?[{status,count,percent:count/total*100}]:[];
 });
}
export function lessonBackground(counts){
 const parts=lessonShares(counts);
 if(parts.length<2)return statuses[parts[0]?.status??'unmarked'].bg;
 let start=0;
 const stops=parts.map((p,i)=>{
  const left=start;start=i===parts.length-1?100:start+p.percent;
  return statuses[p.status].bg+' '+left.toFixed(8).replace(/\.?0+$/,'')+'% '+start.toFixed(8).replace(/\.?0+$/,'')+'%';
 });
 return 'linear-gradient(90deg,'+stops.join(',')+')';
}
const tally=counts=>lessonShares(counts).map(p=>p.count+' '+statuses[p.status].short).join(', ');
function periodTime(row,zone){
 try{
  const fmt=new Intl.DateTimeFormat('en-GB',{hour:'2-digit',minute:'2-digit',timeZone:zone||'UTC'});
  return fmt.format(new Date(row.begins_at))+' – '+fmt.format(new Date(row.ends_at));
 }catch{return 'Time unavailable';}
}

export function calendarMonthShift(month,amount){
 if(!monthOk(month)||!Number.isInteger(amount))return null;
 const d=utcDate(month+'-01');d.setUTCMonth(d.getUTCMonth()+amount);
 const result=d.toISOString().slice(0,7);
 return monthOk(result)?result:null;
}
export function studentCalendarCells(month,days,today){
 if(!monthOk(month)||!dateOk(today)||!Array.isArray(days))return [];
 const first=utcDate(month+'-01'),next=new Date(first);next.setUTCMonth(first.getUTCMonth()+1);
 const total=Math.round((next-first)/86400000),weekday=(first.getUTCDay()+6)%7,byDate=new Map();
 for(const row of days){
  if(dateOk(row?.date)&&row.date.slice(0,7)===month&&Object.hasOwn(statuses,row.status))byDate.set(row.date,row);
 }
 return [...Array(weekday).fill(null),...Array.from({length:total},(_,index)=>{
  const date=month+'-'+String(index+1).padStart(2,'0');
  const row=byDate.get(date),mark=row?.status;
  const status=date>today?'future':mark==='future'||!mark?'unmarked':mark;
  if(status==='future'||!row?.lesson_counts||typeof row.lesson_counts!=='object')return {date,number:index+1,status};
  const counts=Object.fromEntries(lessonStatuses.map(key=>[key,countOf(row.lesson_counts,key)]));
  const parts=lessonShares(counts);
  return {date,number:index+1,status,counts,display:parts.length>1?'mixed':parts[0]?.status??'no-lessons'};
 })];
}

export async function mountStudentAttendanceCalendar(root,{rpc,current=()=>true,errorText=()=> 'Try again.',detailsDialog=false}){
 const doc=root.ownerDocument??document;
 const node=(tag,value,cls)=>{const el=doc.createElement(tag);if(value!=null)el.textContent=String(value);if(cls)el.className=cls;return el;};
 const attr=(el,rows)=>{for(const [key,value] of Object.entries(rows))el.setAttribute(key,value);return el;};
 const button=(label,fn,type='button')=>{const b=node('button',label,'quiet');b.type=type;if(fn)b.addEventListener('click',fn);return b;};
 const note=(message,error=false)=>attr(node('p',message,error?'note warn':'muted'),{role:error?'alert':'status'});
 let generation=0,month=null,currentMonth=null;
 async function show(target=null,focus=null){
  if(!current())return;
  const run=++generation,active=()=>generation===run&&current();
  const shell=node('div',null,'student-attendance-calendar'),heading=node('h2','Attendance calendar');
  const eyebrow=node('p','LESSON ATTENDANCE','student-attendance-eyebrow');
  const header=node('header',null,'student-attendance-intro');
  const symbol=node('span','▦','student-attendance-symbol');symbol.setAttribute('aria-hidden','true');
  const headerText=node('div');headerText.append(eyebrow,heading);header.append(symbol,headerText);
  const message=note('Loading monthly attendance…'),body=node('section',null,'stack');
  function toolbar(displayMonth){
   const controls=node('form',null,'row student-attendance-calendar-nav');
   const previous=calendarMonthShift(displayMonth,-1),next=calendarMonthShift(displayMonth,1);
   const goBack=button('Previous month',()=>{if(active()&&previous)void show(previous,'back');});
   const goNext=button('Next month',()=>{if(active()&&next&&next<=currentMonth)void show(next,'next');});
   goBack.disabled=!previous;goNext.disabled=!next||next>currentMonth;
   goBack.setAttribute('data-arrow','left');goNext.setAttribute('data-arrow','right');
   const label=node('label','Choose month'),field=node('input');field.type='month';field.required=true;
   field.max=currentMonth;field.min='0001-01';field.value=displayMonth;label.append(field);
   controls.append(goBack,label,button('Go',null,'submit'),goNext);
   controls.addEventListener('submit',event=>{
    event.preventDefault();if(!active())return;
    if(monthOk(field.value)&&field.value<=currentMonth)void show(field.value,'month');
    else{message.textContent='Choose a valid month no later than '+monthLabel.format(utcDate(currentMonth+'-01'))+'.';field.focus();}
   });
   return {controls,back:goBack,next:goNext,month:field};
  }
  shell.append(header,...(currentMonth&&month?[toolbar(target??month).controls]:[]),message,body);root.replaceChildren(shell);
  try{
   const data=await rpc('schools_my_attendance_summary',{p_period:'month',p_anchor:target?target+'-01':null});
   if(!active())return;
   const selected=dateOk(data?.start_date)&&data.start_date.slice(0,7);
   if(data?.period!=='month'||!selected||!dateOk(data?.today)||!Array.isArray(data?.days)||target&&target!==selected)throw new Error('Invalid monthly attendance');
   currentMonth=data.today.slice(0,7);month=selected;
   const nav=toolbar(month);shell.replaceChildren(header,nav.controls,message,body);
   if(focus) (nav[focus]?.disabled?nav.month:nav[focus])?.focus();
   const title=monthLabel.format(utcDate(month+'-01')),cells=studentCalendarCells(month,data.days,data.today);
   message.textContent='Attendance for '+title+' · school time zone: '+(data.time_zone||'UTC')+'.';
   const help=node('p','Each coloured segment is a share of the lessons on that date. Select a date to see the subjects and marks.','student-attendance-help');
   const heads=node('div',null,'student-attendance-weekdays');
   for(const name of weekdayLabels)heads.append(attr(node('abbr',name.slice(0,3)),{title:name,'aria-label':name}));
   const calendar=attr(node('ol',null,'student-attendance-days'),{role:'list','aria-label':title+' attendance'});
   const detail=attr(node('section',null,'student-attendance-detail'),{'aria-live':'polite','aria-label':'Selected date details'});
   const dialog=detailsDialog?attr(node('dialog',null,'platform-dialog'),{'aria-label':'Lesson attendance details'}):null;
   const modal=typeof dialog?.showModal==='function';
   let selection=0,selectedButton=null;
   if(modal){
    const close=button('Close',()=>dialog.close());
    dialog.append(close,detail);
    dialog.addEventListener('close',()=>{
     selection++;
     selectedButton?.setAttribute('aria-pressed','false');
     selectedButton?.focus();
     selectedButton=null;
    });
   }else detail.append(node('h3','Lesson details'),node('p','Select a date above to see which subjects you attended.','muted'));
   const monthTotals=Object.fromEntries(lessonStatuses.map(k=>[k,0]));
   for(const cell of cells)for(const key of lessonStatuses)monthTotals[key]+=countOf(cell?.counts,key);
   const summary=node('div',null,'student-attendance-totals');
   for(const key of lessonStatuses){
    const block=node('div',null,'student-attendance-total');block.setAttribute('data-mark',key);
    block.append(node('span',statuses[key].short),node('strong',monthTotals[key]));summary.append(block);
   }
   const showTotals=cells.some(cell=>cell?.counts);
   async function openDay(cell,b){
    if(!active()||b.disabled)return;
    if(selectedButton)selectedButton.setAttribute('aria-pressed','false');
    selectedButton=b;b.setAttribute('aria-pressed','true');
    const seq=++selection,live=()=>active()&&seq===selection&&(!modal||dialog.open);
    const heading=node('h3',dayLabel.format(utcDate(cell.date))),stats=node('ul',null,'student-attendance-breakdown');
    const shares=lessonShares(cell.counts);
    for(const p of shares){
     const chip=node('li',statuses[p.status].short+' · '+p.count+' ('+percentage.format(p.percent/100)+')');
     chip.setAttribute('data-mark',p.status);stats.append(chip);
    }
    const rows=node('div',null,'student-attendance-lesson-rows');rows.append(note('Loading lessons…'));
    detail.replaceChildren(heading,...(shares.length?[stats]:[]),rows);
    if(modal){if(!dialog.open)dialog.showModal();}
    else detail.scrollIntoView?.({block:"nearest"});
    try{
     const day=await rpc('schools_my_attendance_day',{p_day:cell.date});
     if(!live())return;
     if(day?.date!==cell.date||!Array.isArray(day.lessons))throw Error('Invalid attendance details');
     if(!day.lessons.length){rows.replaceChildren(note('No lesson attendance to show for this date.'));return;}
     const list=node('ul',null,'student-attendance-lesson-list');
     for(const lesson of day.lessons){
      const status=lessonStatuses.includes(lesson?.status)?lesson.status:'unmarked';
      const row=node('li'),copy=node('div');copy.append(node('strong',lesson.subject||'Lesson'),node('p',periodTime(lesson,day.time_zone),'muted'));
      const mark=node('span',statuses[status].short,'student-attendance-mark');mark.setAttribute('data-mark',status);
      row.append(copy,mark);list.append(row);
     }
     rows.replaceChildren(list);
    }catch(error){
     if(live())rows.replaceChildren(note('Could not load lesson details. '+errorText(error),true),button('Retry',()=>void openDay(cell,b)));
    }
   }
   for(const cell of cells){
    if(!cell){calendar.append(attr(node('li'),{'aria-hidden':'true'}));continue;}
    const model=statuses[cell.status],shown=cell.display;
    const text=shown==='mixed'?'Mixed':shown==='no-lessons'?'No lessons':statuses[shown]?.short??model.short;
    const caption=dayLabel.format(utcDate(cell.date))+': '+(cell.counts?tally(cell.counts)||'No lessons':model.label);
    const item=attr(node('li',null,'student-attendance-day'),{'data-status':shown||cell.status,'aria-label':caption});
    const pick=attr(button('',null),{'aria-label':caption,'aria-pressed':'false'});
    pick.className='student-attendance-tile';
    if(modal)pick.setAttribute('aria-haspopup','dialog');
    if(cell.date===data.today){item.setAttribute('aria-current','date');pick.setAttribute('aria-current','date');}
    if(cell.status==='future'){item.setAttribute('aria-disabled','true');pick.disabled=true;}
    const background=cell.counts?lessonBackground(cell.counts):model.bg;
    pick.setAttribute('style','background:'+background+';border-color:'+(shown==='mixed'?'#c6d5dd':statuses[shown]?.border??model.border));
    pick.append(attr(node('time',cell.number),{datetime:cell.date}),node('span',text,'student-attendance-tile-caption'));
    if(!pick.disabled)pick.addEventListener('click',()=>openDay(cell,pick));
    item.append(pick);calendar.append(item);
   }
   const legend=attr(node('ul',null,'student-attendance-legend'),{'aria-label':'Attendance legend'});
   for(const [key,model] of Object.entries(statuses)){
    const n=node('li',model.label);n.setAttribute('data-mark',key);legend.append(n);
   }
   body.append(help,...(showTotals?[summary]:[]),heads,calendar,legend,modal?dialog:detail);

  }catch(error){if(active()){message.textContent='Could not load the attendance calendar. '+errorText(error);message.setAttribute('role','alert');body.append(button('Retry',()=>{if(active())void show(target,focus);}));}}
 }
 await show();
}
