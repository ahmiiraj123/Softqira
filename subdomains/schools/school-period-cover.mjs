// Enhance the existing Published Timetable section; all eligibility and writes remain server checked.
export async function mountPeriodCover(root,{current,call,errorText}){
 const doc=root.ownerDocument;
 const el=(tag,text)=>{const n=doc.createElement(tag);if(text)n.textContent=text;return n;};
 if(!doc.querySelector('link[data-period-cover-style]')){
  const css=el('link');css.rel='stylesheet';css.href='./school-period-cover.css?v=1';css.dataset.periodCoverStyle='';doc.head.append(css);
 }
 root.classList.add('period-cover');
 const heading=el('h2','Substitute cover');
 const help=el('p','See which published periods need cover after approved staff leave. Assign a teacher for one period without changing class assignments.');
 const list=el('div'),status=el('p','Loading substitute cover…'),refresh=el('button','Refresh cover');
 status.setAttribute('role','status');status.className='period-cover-message';
 refresh.type='button';refresh.className='quiet';
 const top=el('div');top.className='period-cover-top';top.append(heading,refresh);
 root.replaceChildren(top,help,status,list);
 let pending=false;
 const displayDate=zone=>{try{return new Intl.DateTimeFormat(undefined,{timeZone:zone,dateStyle:'medium',timeStyle:'short'});}catch{return new Intl.DateTimeFormat();}};
 const dateText=(fmt,value)=>{const d=new Date(value);return Number.isFinite(+d)?fmt.format(d):'Time unavailable';};
 const name=t=>t.display_name||t.email||'Teacher';
 const setPending=value=>{pending=value;refresh.disabled=value;list.inert=value;};
 const render=(data,reopen)=>{
  const fmt=displayDate(data.time_zone);
  const teachers=new Map((data.teachers??[]).filter(t=>t.membership_active===true).map(t=>[t.user_id,t]));
  const rows=data.periods??[];
  const needs=r=>r.needs_cover===true||(r.needs_cover==null&&r.future_leave===true&&!r.covering);
  const group=(key,title,periods,empty)=>{
   const details=el('details');details.className='period-cover-group';details.dataset.coverGroup=key;
   const summary=el('summary',title+' ('+periods.length+')');details.append(summary);
   details.open=key==='needs'||reopen.has(key);
   if(!periods.length){details.append(el('p',empty));return details;}
   for(const r of periods){
    const item=el('article');item.className='period-cover-item';
    const label=el('h3',r.subject_name+' · '+r.class_name);
    const context=el('p',[dateText(fmt,r.begins_at),r.branch_name,r.room].filter(Boolean).join(' · '));
    context.className='period-cover-context';item.append(label,context);
    if(r.covering){
     item.append(el('p',(needs(r)?'Current cover is now on approved leave: ':'Assigned cover: ')+r.teacher_name));
     if(r.original_teacher_name)item.append(el('p','Regular teacher: '+r.original_teacher_name));
    }else item.append(el('p',(needs(r)?'Teacher on approved leave: ':'Scheduled teacher: ')+r.teacher_name));
    if(r.locked){const lock=el('p','Attendance is already recorded. Teacher change is locked.');lock.className='period-cover-locked';item.append(lock);details.append(item);continue;}
    const eligible=(Array.isArray(r.eligible_teacher_ids)?r.eligible_teacher_ids:[...teachers.keys()])
     .filter(id=>id!==r.teacher_user_id&&teachers.has(id));
    if(!eligible.length){item.append(el('p','No available teachers can mark attendance for this period.'));details.append(item);continue;}
    const form=el('form');form.className='period-cover-form';
    const choice=el('label','Available substitute'),pick=el('select'),button=el('button',r.covering?'Change substitute':'Assign substitute');
    button.type='submit';button.className='period-cover-assign';
    pick.required=true;
    const blank=el('option','Choose an available teacher');blank.value='';pick.append(blank);
    for(const id of eligible){const o=el('option',name(teachers.get(id)));o.value=id;pick.append(o);}
    choice.append(pick);form.append(choice,button);item.append(form);details.append(item);
    form.addEventListener('submit',async e=>{
     e.preventDefault();if(!current()||pending||!eligible.includes(pick.value))return;
     const replacement=pick.value;
     const reopen=new Set([...list.querySelectorAll('details[open]')].map(n=>n.dataset.coverGroup));
     setPending(true);status.textContent='Assigning for this period…';
     try{
      const id=await call('schools_save_period_teacher',{p_lesson_id:r.id,p_teacher:replacement,p_expected_teacher:r.teacher_user_id});
      if(!current())return;
      if(id!==r.id)throw Error('Assignment unconfirmed');
     }catch(error){
      if(current()){status.textContent=errorText(error);setPending(false);}
      return;
     }
     // Do not leave old candidate choices writable after a successful assignment.
     list.replaceChildren();
     await load('Substitute assigned for this period only.',reopen);
    });
   }
   return details;
  };
  list.replaceChildren(
   group('needs','Needs cover',rows.filter(needs),'No published periods need cover for approved leave.'),
   group('assigned','Cover assigned',rows.filter(r=>r.covering&&!needs(r)),'No upcoming substitute assignments.'),
   group('today','Other periods today',rows.filter(r=>!needs(r)&&!r.covering),'No other eligible periods today.'));
 };
 async function load(notice='',reopen=new Set()){
  if(!current())return;
  setPending(true);
  try{
   const data=await call('schools_period_cover_options',{});
   if(!current())return;
   if(!data||!Array.isArray(data.periods))throw Error('Invalid cover response');
   render(data,reopen);status.textContent=notice||'Times are shown in the school time zone.';
  }catch(e){if(current()){status.textContent=notice?notice+' The list could not reload. Choose Refresh cover to try again.':errorText(e);list.replaceChildren();}}
  finally{if(current())setPending(false);}
 }
 refresh.addEventListener('click',()=>{if(!pending)void load();});
 await load();
}

export async function mountMyPeriodCover(root,{current,call}){
 try{
  const data=await call();if(!current()||!data?.periods?.length)return;
  const doc=root.ownerDocument,fmt=new Intl.DateTimeFormat(undefined,{timeZone:data.time_zone,dateStyle:'medium',timeStyle:'short'});
  const h=doc.createElement('h2');h.textContent='Cover and make-up lessons';root.hidden=false;root.replaceChildren(h);
  const list=doc.createElement('ul');root.append(list);
  for(const p of data.periods){
   const item=doc.createElement('li');item.textContent=fmt.format(new Date(p.begins_at))+' · '+p.branch_name+' · '+p.class_name+' · '+p.subject_name+' · '+p.room;list.append(item);
  }
 }catch{ /* Preserve the regular timetable if supplementary cover is unavailable. */ }
}
