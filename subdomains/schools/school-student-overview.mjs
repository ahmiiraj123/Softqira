import {overviewBars,resultPercent} from './school-overview-bars.mjs?v=1';
const stamp=value=>typeof value==='string'?Date.parse(value):NaN;
const statuses={pass:'Pass',fail:'Fail',missed:'Missed',not_attempted:'Fail · Not attempted',graded:'Graded',not_recorded:'Not recorded',excused:'Excused'};
const pretty=new Intl.NumberFormat('en-GB',{maximumFractionDigits:1});
const week=7*24*60*60*1000;
const accents={
 Timetable:['schedule','School day','Schedule'],
 Learning:['learning','Due this week','Learning'],
 Exams:['exams','Published schedule','Exams'],
 Calendar:['calendar','School calendar','Events'],
 'My performance':['progress','Progress','Results'],
 Attendance:['attendance','Daily register','Attendance']
};
const shortDate=new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',timeZone:'UTC'});
const localDate=new Intl.DateTimeFormat('en-GB',{dateStyle:'medium',timeStyle:'short'});
const dateOnly=value=>typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)?stamp(value+'T00:00:00Z'):NaN;
const sources={online:'Quiz',physical:'In-class test',assignment:'Assignment',exam:'Exam'};
const count=value=>Number.isSafeInteger(value)&&value>=0?value:null;
const number=value=>typeof value==='number'||typeof value==='string'&&value.trim()?Number(value):NaN;

export async function mountStudentOverview(root,{current,loadToday,loadLearning,loadExams=async()=>[],loadEvents=async()=>({items:[]}),loadResults,loadExamAverages=async()=>[],loadAttendance,go,now=Date.now,errorText=()=>''}){
 if(!current())return;
 const doc=root.ownerDocument;
 const el=(tag,text='',cls='')=>{const n=doc.createElement(tag);n.textContent=text;if(cls)n.className=cls;return n;};
 const page=el('div','','student-overview-vision');
 const stylesheet=el('link');stylesheet.rel='stylesheet';stylesheet.href='./school-student-overview-style.css?v=1';
 const hero=el('header','','student-overview-hero'),heroCopy=el('div','','student-overview-hero-copy');
 heroCopy.append(el('p','Student workspace','student-overview-hero-eyebrow'),el('h2','Your school day'),
  el('p','Keep track of your lessons, deadlines and progress in one place.','student-overview-hero-description'));
 const quick=el('div','','student-overview-quick-links');
 for(const [target,caption] of [['Timetable','View timetable'],['Learning','View learning']]){
  const link=el('button',caption,'student-overview-quick-link');link.type='button';
  link.addEventListener('click',()=>{if(current())go(target);});quick.append(link);
 }
 heroCopy.append(quick);
 const agenda=el('aside','','student-overview-hero-agenda');
 const agendaLabel=el('p','Today’s timetable','student-overview-agenda-label');
 const agendaTitle=el('p','Checking your schedule…','student-overview-agenda-title');
 const agendaDetail=el('p','','student-overview-agenda-detail');
 agenda.setAttribute('aria-live','polite');
 agenda.append(agendaLabel,agendaTitle,agendaDetail);hero.append(heroCopy,agenda);
 const grid=el('div','','student-overview-grid');
 function updateAgenda(label,title,detail=''){
  agendaLabel.textContent=label;agendaTitle.textContent=title;agendaDetail.textContent=detail;
 }
 page.append(hero,grid);
 function list(rows){
  const group=el('ul','','student-overview-list');
  for(const [title,detail,chip] of rows){const item=el('li');item.append(el('strong',title),el('div',detail,'muted'));if(chip)item.append(el('span',chip,'student-overview-chip'));group.append(item);}
  return group;
 }
 function card(title,target,shortcut,loader,render){
  const [key,eyebrow,mark]=accents[target];
  const section=el('section','','card student-overview-card student-overview-card-'+key),body=el('div','','stack student-overview-card-body'),link=el('button',shortcut,'quiet student-overview-card-link');
  const header=el('header','','student-overview-card-header'),copy=el('div');
  copy.append(el('p',eyebrow,'student-overview-card-eyebrow'),el('h2',title));
  header.append(copy,el('span',mark,'student-overview-card-mark'));
  body.setAttribute('aria-live','polite');link.type='button';link.addEventListener('click',()=>{if(current())go(target);});
  section.append(header,body,link);grid.append(section);
  let run=0;
  async function load(){
   const revision=++run,active=()=>current()&&run===revision;
   if(!active())return;
   body.replaceChildren(el('p','Loading…','muted'));
   try{const data=await loader();if(active())body.replaceChildren(render(data));}
   catch(e){
    if(!active())return;
    if(target==='Timetable')updateAgenda('Today’s timetable','Schedule unavailable','Retry the timetable card below.');
    const feedback=el('p',errorText(e)||'Unable to load this section.','note warn');
    const retry=el('button','Retry '+title.toLowerCase(),'quiet');retry.type='button';retry.addEventListener('click',()=>{if(active())void load();});
    body.replaceChildren(feedback,retry);
   }
  }
  return load;
 }
 const timetable=card('Today’s timetable','Timetable','Open timetable',loadToday,data=>{
  if(!Array.isArray(data?.periods)||typeof data.time_zone!=='string'||!Number.isFinite(stamp(data.server_now)))throw Error('Invalid timetable response');
  if(data.rolling_active===false){updateAgenda('Today’s timetable','No active timetable');return el('p','No active timetable in your view.','muted');}
  const timed=new Intl.DateTimeFormat('en-GB',{timeZone:data.time_zone,hour:'2-digit',minute:'2-digit'});
  const now=stamp(data.server_now);
  const all=data.periods.map(p=>({p,start:stamp(p?.begins_at),end:stamp(p?.ends_at)})).filter(x=>Number.isFinite(x.start)&&x.end>x.start).sort((a,b)=>a.start-b.start);
  const remaining=all.filter(x=>x.end>now);
  if(!all.length){updateAgenda('Today’s timetable','No lessons scheduled','There are no published lessons for today.');return el('p','No periods are scheduled for today.','muted');}
  const schoolDay=new Intl.DateTimeFormat('en-GB',{timeZone:data.time_zone,weekday:'long',day:'numeric',month:'long'}).format(now);
  const nextPeriod=remaining[0];
  if(nextPeriod){
   const {p,start,end}=nextPeriod;
   updateAgenda(start<=now?'In progress':'Next up',p.subject_name||'Scheduled period',
    [timed.format(start)+' – '+timed.format(end),p.room?'Room '+p.room:null,schoolDay].filter(Boolean).join(' · '));
  }else updateAgenda('Today’s timetable','Lessons finished',schoolDay);
  const panel=el('div','','stack'),chart=el('div');
  chart.innerHTML=overviewBars('Today’s lesson progress',[['Finished',all.length-remaining.length,'present'],['Remaining',remaining.length]],{maximum:all.length});
  panel.append(chart);
  const next=remaining[0]?.start;
  panel.append(list(all.map(({p,start,end})=>[
   p.subject_name||'Scheduled period',[timed.format(start)+' – '+timed.format(end),p.room?'Room '+p.room:null,end<=now?'Finished':start<=now?'In progress':null].filter(Boolean).join(' · '),start===next&&start>now?'Next lesson':null
  ])));return panel;
 });
 const learning=card('Assignments and quizzes · next 7 days','Learning','Open learning',loadLearning,rows=>{
  if(!Array.isArray(rows))throw Error('Invalid learning response');
  const time=now(),today=new Date(time).toDateString();
  const tasks=rows.filter(r=>r?.published===true&&stamp(r.due_at)>=time&&stamp(r.due_at)<time+week).sort((a,b)=>stamp(a.due_at)-stamp(b.due_at));
  if(!tasks.length)return el('p','No published assignment or quiz deadlines in the next 7 days.','muted');
  return list(tasks.map(r=>[r.title||'Untitled task',(r.submission_type==='quiz'?'Quiz':'Assignment')+' · Due '+localDate.format(stamp(r.due_at)),new Date(r.due_at).toDateString()===today?'Due today':null]));
 });
 const exams=card('Exam papers · next 7 days','Exams','Open exams',loadExams,groups=>{
  if(!Array.isArray(groups))throw Error('Invalid exam schedule');
  const time=now(),dates=groups.flatMap(g=>Array.isArray(g?.papers)?g.papers.filter(p=>{
   const when=stamp(p?.scheduled_at);return p?.schedule_published===true&&when>=time&&when<time+week;
  }).map(p=>({p,g,when:stamp(p.scheduled_at)})):[]).sort((a,b)=>a.when-b.when);
  if(!dates.length)return el('p','No published exam papers in the next 7 days.','muted');
  return list(dates.map(({p,g,when})=>{
   let scheduled=localDate.format(when);
   try{if(g.time_zone)scheduled=new Intl.DateTimeFormat('en-GB',{dateStyle:'medium',timeStyle:'short',timeZone:g.time_zone}).format(when)+' · School time';}catch{}
   return [[g.name||'Exam',p.subject].filter(Boolean).join(' · '),scheduled];
  }));
 });
 const events=card('Upcoming events','Calendar','Open Calendar',loadEvents,data=>{
  if(!Array.isArray(data?.items))throw Error('Invalid events');
  const threshold=now();
  const upcoming=data.items.filter(r=>r?.published===true&&stamp(r.starts_at)>=threshold)
   .sort((a,b)=>stamp(a.starts_at)-stamp(b.starts_at)).slice(0,4);
  if(!upcoming.length)return el('p','No upcoming events have been published.','muted');
  let clock;
  try{if(data.timeZone)clock=new Intl.DateTimeFormat('en-GB',{dateStyle:'medium',timeStyle:'short',timeZone:data.timeZone});}catch{}
  return list(upcoming.map(event=>[
   event.title||'School event',
   (clock??localDate).format(stamp(event.starts_at))+(clock?' · School time':' · Device time')
  ]));
 });
 const results=card('Recent assessments','My performance','View my performance',async()=>{
  const [individual,averages]=await Promise.allSettled([loadResults(),loadExamAverages()]);
  if(individual.status==='rejected'&&averages.status==='rejected')throw individual.reason;
  return {individual:individual.value,averages:averages.value,examUnavailable:averages.status==='rejected'};
 },data=>{
  const individuals=(Array.isArray(data.individual)?data.individual:[]).filter(r=>r&&r.source!=='exam'&&Object.hasOwn(statuses,r.status));
  const exams=(Array.isArray(data.averages)?data.averages:[]).filter(r=>typeof r?.name==='string'&&Number.isFinite(r.average_percent)&&r.average_percent>=0&&r.average_percent<=100&&Number.isSafeInteger(r.published_subjects)&&r.published_subjects>0).map(r=>({
   title:r.name,assessment_date:r.release_day,source:'exam_average',status:'graded',
   marks:r.average_percent,max_marks:100,published_subjects:r.published_subjects
  }));
  const results=[...exams,...individuals].sort((a,b)=>(dateOnly(b.assessment_date)||0)-(dateOnly(a.assessment_date)||0));
  if(!results.length)return el('p',data.examUnavailable?'Exam averages could not load.':'No assessment result has been recorded yet.','muted');
  const panel=el('div','','stack');
  const graded=results.map(r=>({r,pct:resultPercent(r),when:dateOnly(r.assessment_date)})).filter(x=>x.pct!==null&&Number.isFinite(x.when)).slice(0,5).reverse();
  if(graded.length>=2){
   const chart=el('div');chart.innerHTML=overviewBars('Recent scores, oldest first',graded.map(({r,pct,when})=>[[shortDate.format(when),r.title||'Assessment',r.subject_name].filter(Boolean).join(' · '),pct]),{maximum:100,suffix:'%'});
   panel.append(el('h3','Recent scores'),el('p','Exam scores are averages of published subjects only.','muted'),chart);
  }
  panel.append(list(results.slice(0,5).map(r=>{
   const when=dateOnly(r.assessment_date);
   const label=Number.isFinite(when)?shortDate.format(when):null;
   if(r.source==='exam_average')return [r.title,[pretty.format(r.marks)+'% average',r.published_subjects+' published '+(r.published_subjects===1?'subject':'subjects'),label].filter(Boolean).join(' · '),'Exam summary'];
   const p=number(r.marks),max=number(r.max_marks),score=resultPercent(r)===null?null:pretty.format(p)+' / '+pretty.format(max);
   return [r.title||'Assessment',[statuses[r.status],score,r.subject_name,sources[r.source],label].filter(Boolean).join(' · ')];
  })));
  if(data.examUnavailable)panel.append(el('p','Exam averages could not load.','muted'));
  return panel;
 });
 const attendance=card('This month’s attendance','Attendance','Open attendance',loadAttendance,data=>{
  if(!data||!Object.hasOwn(data,'attendance_percent'))throw Error('Invalid attendance response');
  const amount=data.attendance_percent;
  if(amount!==null&&(typeof amount!=='number'||!Number.isFinite(amount)||amount<0||amount>100))throw Error('Invalid attendance percentage');
  const counts=[['Present',count(data.present),'present'],['Late',count(data.late),'late'],
   ['Absent',count(data.absent),'absent'],['Excused',count(data.excused),'excused']];
  const hasRecords=counts.some(([,n])=>n>0);
  if(amount===null&&!hasRecords)return el('p','No attendance counted this month yet.','muted');
  const summary=el('div','','student-overview-attendance stack');
  if(amount!==null){
   const meter=el('meter','','student-overview-meter');meter.min=0;meter.max=100;meter.value=amount;meter.setAttribute('aria-label','This month’s attendance percentage');
   summary.append(el('strong',pretty.format(amount)+'%','attendance-rate-value'),meter,el('p','Present and late count as attended. Excused and unmarked days don’t count toward the rate.','muted'));
  }
  if(hasRecords){
   const chart=el('div');chart.innerHTML=overviewBars('Recorded days this month',counts);summary.append(chart);
   const absences=(Array.isArray(data.days)?data.days:[]).filter(d=>d?.status==='absent'&&Number.isFinite(dateOnly(d.date))).sort((a,b)=>b.date.localeCompare(a.date));
   if(absences.length)summary.append(el('h3','Recorded absences'),list(absences.map(d=>[shortDate.format(dateOnly(d.date)),'Absent'])));
  }
  return summary;
 });
 root.replaceChildren(stylesheet,page);
 return Promise.allSettled([timetable(),learning(),exams(),events(),results(),attendance()]);
}
