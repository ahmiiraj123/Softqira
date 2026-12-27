const clean=s=>typeof s==='string'?s.trim():'';
const value=v=>typeof v==='string'?Date.parse(v):NaN;
const time=(n,zone,options)=>{try{return new Intl.DateTimeFormat('en-GB',{...options,timeZone:zone||'UTC'}).format(n);}catch{return new Intl.DateTimeFormat('en-GB',{...options,timeZone:'UTC'}).format(n);}};
const dated=(n,zone)=>time(n,zone,{weekday:'short',day:'numeric',month:'short',hour:'numeric',minute:'2-digit'});
const score=v=>Number.isSafeInteger(v)&&v>=0?v:null;
const unique=list=>[...new Set((Array.isArray(list)?list:[]).map(clean).filter(Boolean))];
export function nextClassLesson(data,className,now=Date.now()){
 const serverNow=value(data?.server_now),from=Number.isFinite(serverNow)?serverNow:now;
 return (Array.isArray(data?.lessons)?data.lessons:[])
  .filter(r=>clean(r?.class_name)===clean(className)&&value(r?.begins_at)>=from)
  .sort((a,b)=>value(a.begins_at)-value(b.begins_at))[0]??null;
}
export function nextClassExam(groups,now=Date.now()){
 return (Array.isArray(groups)?groups:[]).flatMap(g=>(Array.isArray(g?.papers)?g.papers:[])
  .filter(p=>p?.schedule_published===true&&value(p.scheduled_at)>=now)
  .map(p=>({...p,groupName:g.name,zone:g.time_zone}))).sort((a,b)=>value(a.scheduled_at)-value(b.scheduled_at))[0]??null;
}
export function homeworkToShow(rows,submissions,now=Date.now()){
 const done=new Set((Array.isArray(submissions)?submissions:[]).map(r=>r?.assignment_id));
 return (Array.isArray(rows)?rows:[]).filter(r=>r?.published===true&&['online','physical'].includes(r.submission_type)&&!done.has(r.id)&&value(r.due_at)>=now)
  .sort((a,b)=>value(a.due_at)-value(b.due_at)).slice(0,5).map(r=>({...r,handIn:r.submission_type==='physical'}));
}
export async function mountMyClass(root,{assigned,current,go,loadDetails,loadTimetable,loadHomework,loadExams,loadParticipants,notice='',now=Date.now}){
 if(!current())return;
 const doc=root.ownerDocument;
 const el=(tag,text='',classes='')=>{const n=doc.createElement(tag);if(text)n.textContent=text;if(classes)n.className=classes;return n;};
 root.className='myclass-dashboard';
 const hero=el('header','','myclass-hero'),badge=el('div','','myclass-hero-badge');
 badge.setAttribute('aria-hidden','true');badge.textContent='✦';
 const intro=el('div');intro.append(el('p','STUDENT WORKSPACE','myclass-kicker'),el('h1','My Class'),el('h2',clean(assigned.name)||'Your class','myclass-class-name'));
 const meta=el('ul','','myclass-pills');
 for(const label of [clean(assigned.school_branches?.name),clean(assigned.academic_year)].filter(Boolean))meta.append(el('li',label));
 intro.append(meta);hero.append(intro,badge);root.append(hero);
 if(notice){const n=el('p',notice,'note');n.setAttribute('role','status');root.append(n);}
 const grid=el('div','','myclass-grid');root.append(grid);
 const dead=(label)=>el('p',label,'myclass-muted');
 const button=(label,target)=>{const b=el('button',label,'quiet myclass-action');b.type='button';b.addEventListener('click',()=>{if(current())go(target);});return b;};
 function card(title,tag,shortcut,target,wide=false){
  const pane=el('section','','card myclass-card'+(wide?' myclass-wide':''));
  const heading=el('div','','myclass-card-top');heading.append(el('span',tag,'myclass-tag'),el('h2',title));
  const body=el('div','','myclass-body');body.append(dead('Loading…'));body.setAttribute('aria-live','polite');pane.append(heading,body);
  if(shortcut)pane.append(button(shortcut,target));grid.append(pane);return {pane,body};
 }
 const lesson=card('Next lesson','01','Open Timetable','Timetable');
 const exam=card('Next exam','02','Open Exams','Exams');
 const subjects=card('Subjects & teachers','03',null,null,true);
 const homework=card('Homework due','04','Open Learning','Learning');
 const attendance=card('Attendance this month','05','Open Attendance','Attendance');
 const peers=card('Class Participants','06',null,null,true);
 function renderPair(body,title,detail){body.replaceChildren(el('strong',title,'myclass-value'),dead(detail));}
 function on(card,load,render){
  return Promise.resolve().then(()=>current()?load():null).then(data=>{if(current())render(data);}).catch(()=>{if(current())card.body.replaceChildren(dead('Could not load this section. Refresh to try again.'));});
 }
 const details=()=>loadDetails();const results=await Promise.allSettled([
  on(lesson,loadTimetable,data=>{
   const next=nextClassLesson(data,assigned.name,now());
   if(!next){lesson.body.replaceChildren(dead('No upcoming lesson is scheduled.'));return;}
   renderPair(lesson.body,clean(next.subject)||'Scheduled lesson',[dated(value(next.begins_at),data?.time_zone),clean(next.room)?'Room '+clean(next.room):''].filter(Boolean).join(' · '));
  }),
  on(exam,loadExams,data=>{
   const next=nextClassExam(data,now());
   if(!next){exam.body.replaceChildren(dead('No upcoming exam has been published.'));return;}
   renderPair(exam.body,[clean(next.groupName),clean(next.subject)].filter(Boolean).join(' · ')||'Scheduled exam',dated(value(next.scheduled_at),next.zone));
  }),
  on(subjects,details,data=>{
   if(!Array.isArray(data?.subjects))throw Error('Invalid subjects');
   const list=el('ul','','myclass-subjects');
   for(const subject of data.subjects.filter(s=>clean(s?.name))){
    const names=unique(subject.teacher_names),row=el('li');
    row.append(el('strong',clean(subject.name)),el('span',names.join(', ')||'Teacher not assigned','myclass-muted'));list.append(row);
   }
   subjects.body.replaceChildren(list.children.length?list:dead('No subjects have been assigned yet.'));
   if(clean(data.class_teacher))intro.append(el('p','Class Teacher: '+clean(data.class_teacher),'myclass-homeroom'));
  }),
  on(homework,loadHomework,data=>{
   if(!Array.isArray(data?.assignments)||!Array.isArray(data?.submissions))throw Error('Invalid homework');
   const rows=homeworkToShow(data.assignments,data.submissions,now()),list=el('ul','','myclass-list');
   for(const row of rows){
    const li=el('li');li.append(el('strong',clean(row.title)||'Assignment'),dead(dated(value(row.due_at),data.zone)+(row.handIn?' · Hand in on paper':'')));list.append(li);
   }
   homework.body.replaceChildren(rows.length?list:dead('No upcoming homework to hand in.'));
  }),
  on(attendance,details,data=>{
   const a=data?.attendance;if(!a)throw Error('Missing attendance');
   const categories=[['Present','present'],['Absent','absent'],['Late','late'],['Excused','excused'],['Unmarked','unmarked']];
   const list=el('dl','','myclass-attendance');
   for(const [label,key] of categories){const n=score(a[key]);if(n===null)throw Error('Invalid attendance');
    const row=el('div','','myclass-'+key);row.append(el('dt',label),el('dd',String(n)));list.append(row);}
   const help=dead('Counts include finished lessons only. Unmarked is not counted as absent.');
   attendance.body.replaceChildren(list,help);
  }),
  on(peers,()=>loadParticipants(0),data=>{
   if(data?.enabled===false){peers.pane.hidden=true;return;}
   if(!Array.isArray(data?.names))throw Error('Invalid participants');
   const list=el('ul','','myclass-participants');
   const append=names=>{for(const name of names.map(clean).filter(Boolean)){
    const item=el('li');const avatar=el('span',[...name][0]?.toLocaleUpperCase()||'•','myclass-avatar');
    avatar.setAttribute('aria-hidden','true');item.append(avatar,el('span',name));list.append(item);
   }};
   append(data.names);peers.body.replaceChildren(list.children.length?list:dead('No class participants to show.'));
   if(!data.has_more)return;
   let offset=50;const more=el('button','Show more participants','quiet myclass-action');more.type='button';
   const message=dead('');message.setAttribute('role','status');peers.body.append(more,message);
   more.addEventListener('click',async()=>{
    if(!current()||more.disabled)return;more.disabled=true;
    try{const page=await loadParticipants(offset);if(!current())return;if(!Array.isArray(page?.names)||!page.enabled)throw Error();
     append(page.names);offset+=50;more.hidden=!page.has_more;message.textContent='';
    }catch{if(current())message.textContent='Could not load more participants. Try again.';}
    finally{if(current())more.disabled=false;}
   });
  })
 ]);
 return results;
}
