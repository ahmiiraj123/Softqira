import {overviewBars} from './school-overview-bars.mjs?v=1';
const count=value=>Number.isSafeInteger(value)&&value>=0?value:null;
const number=value=>count(value)===null?'—':new Intl.NumberFormat().format(value);
const clock=(value,options)=>new Intl.DateTimeFormat(undefined,{timeZone:'UTC',...options}).format(value);
const lessonClock=value=>clock(value,{hour:'numeric',minute:'2-digit'});
const classSort=(a,b)=>a.name.localeCompare(b.name,undefined,{numeric:true,sensitivity:'base'})||String(a.branch_name??'').localeCompare(String(b.branch_name??''));
const shortcuts=[['Classes','Open classes'],['Students','Open students'],['Attendance','Open attendance'],['Timetable','Open timetable']];
const panelText=value=>String(value??'').trim().toLowerCase();
const safeDate=value=>typeof value==='string'&&Number.isFinite(Date.parse(value));

export async function mountTeacherOverview(root,{current=()=>true,rpc,schoolId,branchId=null,branchName='',panels=[],navigate,errorText}){
 if(!current())return;
 const doc=root.ownerDocument;
 const el=(tag,content,css)=>{
  const node=doc.createElement(tag);
  if(content!==undefined)node.textContent=String(content);
  if(css)node.className=css;
  return node;
 };
 const notice=(content,css='overview-empty',role='status')=>{
  const node=el('p',content,css);node.setAttribute('role',role);return node;
 };
 const day=new Date(), p_day=day.toISOString().slice(0,10);
 const scope={p_school_id:schoolId,p_day,p_branch_id:branchId};
 root.replaceChildren(notice('Loading your teaching overview…'));
 const run=fn=>Promise.resolve().then(()=>current()?rpc(fn,scope):null);
 const [register,schedule]=await Promise.allSettled([run('schools_attendance_subject_dashboard'),run('schools_attendance_lessons')]);
 if(!current())return;
 const overview=el('div',undefined,'school-overview teacher-overview');
 const banner=el('section',undefined,'overview-banner');
 const identity=el('div');
 identity.append(el('p','Teacher workspace','overview-label'),el('h2','My teaching overview'),
  el('p',branchId?'Linked classes in '+(branchName||'the selected branch')+'.':'Linked classes across your permitted branches.'));
 banner.append(identity,el('span',clock(day,{weekday:'short',day:'numeric',month:'short'})+' · UTC','overview-date'));
 overview.append(banner);
 const dashboard=register.status==='fulfilled'&&register.value&&Array.isArray(register.value.classes)&&register.value.summary&&
  register.value.classes.every(c=>c&&typeof c.id==='string'&&typeof c.name==='string'&&Array.isArray(c.subjects))?register.value:null;
 const classes=dashboard?[...dashboard.classes].sort(classSort):null;
 const classIds=classes?new Set(classes.map(c=>c.id)):null;
 const lessons=schedule.status==='fulfilled'&&Array.isArray(schedule.value)&&schedule.value.every(l=>l&&typeof l.id==='string'&&
  typeof l.class_id==='string'&&safeDate(l.begins_at)&&safeDate(l.ends_at)&&Date.parse(l.ends_at)>Date.parse(l.begins_at))
  ?schedule.value.filter(l=>!classIds||classIds.has(l.class_id)).sort((a,b)=>Date.parse(a.begins_at)-Date.parse(b.begins_at)):null;
 const metrics=el('div',undefined,'overview-metrics');
 const metric=(title,value,detail)=>{
  const box=el('article',undefined,'overview-metric');
  box.append(el('span',title),el('strong',value),el('small',detail));return box;
 };
 const marked=dashboard?['present','late','absent','excused'].map(key=>count(dashboard.summary[key])):null;
 metrics.append(metric('Linked classes',number(classes?.length),classes?'In this view':'Could not load classes'),
  metric('Students',number(dashboard?.summary.total),count(dashboard?.summary.total)===null?'Could not load register totals':'In your class registers'),
  metric('Periods today',number(lessons?.length),lessons?'On the UTC school register':'Could not load today’s schedule'),
  metric('Recorded attendance',number(marked&&marked.every(n=>n!==null)?marked.reduce((a,b)=>a+b,0):null),marked?'Present, late, absent or excused':'Could not load attendance totals'));
 overview.append(metrics);
 const allowed=new Set((Array.isArray(panels)?panels:panels instanceof Set?[...panels]:[]).map(panelText));
 const quick=el('div',undefined,'row');
 if(typeof navigate==='function')for(const [panel,caption] of shortcuts)if(allowed.has(panelText(panel))){
  const link=el('button',caption,'quiet');link.type='button';link.addEventListener('click',()=>{if(current())navigate(panel);});quick.append(link);
 }
 if(quick.childElementCount>0)overview.append(quick);
 const panel=(area,title,caption)=>{
  const card=el('section',undefined,'card overview-panel');
  const heading=el('header',undefined,'overview-card-heading');
  heading.append(el('p',area,'overview-label'),el('h2',title),el('p',caption));card.append(heading);return card;
 };
 const warning=(title,result)=>{
  let detail='';
  if(result.status==='rejected'&&typeof errorText==='function')try{detail=errorText(result.reason)||'';}catch{}
  return notice(title+(detail?' '+detail:' Refresh to try again.'),'note warn','alert');
 };
 const table=(columns,rows)=>{
  const scroll=el('div',undefined,'scroll'),t=el('table',undefined,'table'),thead=el('thead'),head=el('tr'),body=el('tbody');
  for(const column of columns){const cell=el('th',column);cell.scope='col';head.append(cell);}
  for(const row of rows){const tr=el('tr');for(const value of row)tr.append(el('td',value??'—'));body.append(tr);}
  thead.append(head);t.append(thead,body);scroll.append(t);return scroll;
 };
 const classCard=panel('Your assignments','Linked classes','Only current teaching links are included.');
 if(!classes)classCard.append(warning('Your linked classes could not load.',register));
 else if(!classes.length)classCard.append(notice(branchId?'You have no linked classes in this branch.':'No classes are linked to your account yet.'));
 else classCard.append(table(['Class',...(!branchId?['Branch']:[]),'Assigned subjects','Students'],classes.map(c=>[
  c.name,...(!branchId?[c.branch_name||'—']:[]),c.subjects.map(s=>s?.name).filter(Boolean).join(', ')||'—',number(c.summary?.total)
 ])));
 const scheduleCard=panel('Today · UTC','My periods','Only periods assigned to you are included.');
 if(!lessons)scheduleCard.append(warning('Your schedule could not load.',schedule));
 else if(!lessons.length)scheduleCard.append(notice('You have no assigned periods scheduled for today (UTC).'));
 else scheduleCard.append(table(['Period','Class','Subject','Status'],lessons.map(l=>{
  const start=new Date(l.begins_at),end=new Date(l.ends_at);
  const endDay=end.toISOString().slice(0,10)===start.toISOString().slice(0,10)?'':clock(end,{day:'numeric',month:'short'})+' ';
  return [lessonClock(start)+' – '+endDay+lessonClock(end),l.class_name||'—',l.subject_name||'—',
   day<start?'Upcoming':day<end?'In progress':'Finished'];
 })));
 const visuals=el('div',undefined,'overview-two');
 if(lessons&&lessons.length){
  const periods=panel('Today · UTC','Lesson progress','Your assigned periods by status.'),chart=el('div');
  chart.innerHTML=overviewBars('Period status',[
   ['Upcoming',lessons.filter(l=>day<new Date(l.begins_at)).length],
   ['In progress',lessons.filter(l=>day>=new Date(l.begins_at)&&day<new Date(l.ends_at)).length,'late'],
   ['Finished',lessons.filter(l=>day>=new Date(l.ends_at)).length,'present']
  ],{maximum:lessons.length});periods.append(chart);visuals.append(periods);
 }
 if(dashboard){
  const marks=panel('Today · UTC','Attendance breakdown','Only linked class registers are included.'),chart=el('div');
  chart.innerHTML=overviewBars('Attendance status',Object.entries({present:'Present',late:'Late',absent:'Absent',excused:'Excused',unmarked:'Unmarked'}).map(([key,label])=>[label,count(dashboard.summary[key]),key]));
  marks.append(chart);visuals.append(marks);
 }
 if(visuals.childElementCount)overview.append(visuals);
 overview.append(scheduleCard,classCard);
 root.replaceChildren(overview);
}
