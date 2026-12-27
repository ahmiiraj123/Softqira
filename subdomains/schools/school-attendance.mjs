import {downloadAttendanceRosterPdf} from './school-attendance-roster-pdf.mjs?v=1';
let lastAttendanceDialogId=0;
const marks=['present','late','absent','excused'];
const uuid=value=>/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(String(value));
const name=value=>String(value??'');
const label=value=>value?name(value).replace(/^./,x=>x.toUpperCase()):'Unmarked';
export function attendanceMode(roles){
 const admin=roles.some(r=>['owner','administrator','principal','vice_principal'].includes(r));
 return {admin,staff:admin||roles.includes('teacher'),teacher:roles.includes('teacher'),corrector:roles.some(r=>r==='owner'||r==='administrator')};
}
export function matchingLessons(rows,classId='',subjectId=''){
 return rows.filter(r=>(!classId||r.class_id===classId)&&(!subjectId||r.subject_id===subjectId));
}
export function lessonMark(scope,lessonId,studentId,mark){
 if(!uuid(lessonId)||!uuid(studentId)||!marks.includes(mark))return null;
 return {p_school_id:scope,p_lesson_id:lessonId,p_student_id:studentId,p_status:mark};
}
const fmt=new Intl.DateTimeFormat('en-GB',{timeZone:'UTC',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
function time(date){const d=new Date(date);return Number.isFinite(d.getTime())?fmt.format(d):'—'}
function lessonLabel(row){return time(row.begins_at)+'–'+time(row.ends_at)+' UTC';}
const units=[['total','Total students'],['present','Present'],['absent','Absent'],['late','Late'],['unmarked','Unmarked'],['excused','Excused']];
const markKey=value=>marks.includes(value)?value:'unmarked';
const order=(a,b)=>name(a.name).localeCompare(name(b.name),undefined,{numeric:true,sensitivity:'base'});
const utcDay=()=>new Date().toISOString().slice(0,10);
const previousUtcDay=()=>new Date(Date.now()-86400000).toISOString().slice(0,10);
const isPastRegisterDate=(value,today)=>{
 if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value)||value>=today)return false;
 const parsed=new Date(value+'T00:00:00Z');
 return Number.isFinite(parsed.getTime())&&parsed.toISOString().slice(0,10)===value;
};

export function teacherCorrectionRow(row,{allowed=false,published=false}={}){
 return allowed===true&&row?.leave_locked!==true&&row?.legacy_locked!==true&&uuid(row?.student_id)&&
  (published===true||row.draft===true)&&marks.includes(row.status);
}
export async function mountSchoolsAttendance(root,{school,schoolName,branchName,roles,rpc,teacherLockedCorrection=false,live=()=>true,branchId=null,initialClass=null,onReturnToClass=null,downloadRoster=downloadAttendanceRosterPdf}){
 const doc=root.ownerDocument;
 const el=(tag,txt,cls)=>{const n=doc.createElement(tag);if(txt!==undefined)n.textContent=txt;if(cls)n.className=cls;return n;};
 const caps=attendanceMode(roles);
 const staged=new Map(), pendingSaves=new Set(), pageSize=50, bulkLimit=1000, lockedClass=uuid(initialClass)?initialClass:'';
 let day=utcDay(),past=false,pastReady=false,
  classId=lockedClass,subjectId='',lessonId='',statusFilter='',offset=0,lessons=[],lessonKey='',dashboard=null,dashboardDay='',generation=0;
 const settings=el('div',undefined,'row attendance-settings'), output=el('div',undefined,'stack');
 const p=el('p',undefined,'muted');root.replaceChildren(settings,p,output);
 let boundaryTimer=null,renderedLesson='';
 const active=serial=>live()&&serial===generation;
 const scope=()=>({p_school_id:school});
 const option=(value,text)=>{const o=el('option',text);o.value=value;return o;};
 function field(labelText,key,control){
  const id='attendance-'+key;control.id=id;const l=el('label',labelText);l.htmlFor=id;const w=el('div');w.append(l,control);return w;
 }
 function picker(key,title,values,value,empty,onChange){
  const n=el('select');n.append(option('',empty),...values.map(r=>option(r.id,r.name)));n.value=value;n.addEventListener('change',()=>onChange(n.value));return field(title,key,n);
 }
 function button(txt,onClick,cls='quiet'){
  const b=el('button',txt,cls);b.type='button';b.addEventListener('click',onClick);return b;
 }
 function message(txt,cls='muted'){const n=el('p',txt,cls);n.setAttribute('role',cls==='note warn'?'alert':'status');return n;}
 function clearSelection(){classId=lockedClass;subjectId='';lessonId='';statusFilter='';offset=0;}
 function resetFilter(){statusFilter='';offset=0;}
 function goList(){clearSelection();void load();}
 const back=()=>lockedClass&&typeof onReturnToClass==='function'?button('Back to class',onReturnToClass):null;
 function goSubjects(){subjectId='';lessonId='';resetFilter();void load();}
 function openPast(){
  past=true;pastReady=false;generation++;clearTimeout(boundaryTimer);boundaryTimer=null;
  clearSelection();renderSettings();
  output.replaceChildren(message('Choose a past date, then load its attendance.'));
  settings.querySelector?.('#attendance-date')?.focus?.();
 }
 function backToday(){
  past=false;pastReady=false;day=utcDay();clearSelection();invalidate();renderSettings();void load();
 }
 function renderSettings(){
  const returnLink=back();
  settings.replaceChildren(...(returnLink?[returnLink]:[]));
  if(!past){
   settings.append(el('strong','Today · '+day+' (UTC)'),button('Load past attendance',openPast),
    button('Refresh attendance',()=>{const today=utcDay();if(day!==today){day=today;clearSelection();renderSettings();}invalidate();void load();}));
  }else{
   const form=el('form',undefined,'row attendance-history-form'),date=el('input'),submit=el('button','Load attendance','quiet'),feedback=message('');
   date.type='date';date.required=true;date.max=previousUtcDay();date.value=pastReady?day:'';
   submit.type='submit';
   form.append(field('Past attendance date (UTC)','date',date),submit,feedback);
   form.addEventListener('submit',e=>{
    e.preventDefault();if(!live()||!past)return;
    if(!isPastRegisterDate(date.value,utcDay())){feedback.textContent='Choose a valid date before today.';return;}
    pastReady=true;day=date.value;clearSelection();invalidate();renderSettings();void load();
   });
   settings.append(button('Back to today',backToday),form);
   if(pastReady)settings.append(el('strong','Showing '+day+' (UTC)'));
  }
  p.textContent=lockedClass?'Showing attendance for the selected class only.':caps.staff?(caps.admin?(caps.teacher?'Review all permitted periods. You can also mark your own assigned lessons while they are in progress.':'Review attendance by class, subject and scheduled period. Teachers record marks for their assigned periods before the editing deadline.'):'You only see classes and scheduled periods assigned to you. Open a class and subject to mark a period.'):'Read-only attendance for the pupils linked to your account.';
 }

 function summary(title,stats,drilldown=null){
  const area=el('section',undefined,'card attendance-summary'), grid=el('div',undefined,'attendance-summary-grid');
  if(!stats||!Number.isInteger(stats.total))return area;
  const details=drilldown?el('dialog',undefined,'attendance-roster-dialog'):null;
  const dialogId=details?'attendance-roster-'+(++lastAttendanceDialogId):'';
  let request=0,hot=null;
  if(details){
   details.id=dialogId;details.setAttribute('aria-labelledby',dialogId+'-title');
   details.setAttribute('aria-describedby',dialogId+'-context');
   details.addEventListener('close',()=>{
    request++;details.replaceChildren();
    hot?.setAttribute('aria-expanded','false');
    const previous=hot;hot=null;
    if(active(drilldown.serial))previous?.focus?.();
   });
  }
  function open(key,caption,tile){
   if(!details||hot||!active(drilldown.serial))return;
   const revision=++request;
   hot=tile;tile.setAttribute('aria-expanded','true');
   const heading=el('h2',key==='total'?'All students':caption+' students');
   heading.id=dialogId+'-title';heading.tabIndex=-1;
   const context=el('p',drilldown.day+' (UTC) · '+(drilldown.className||(branchId?'Selected branch':'All branches')),'muted');
   context.id=dialogId+'-context';
   const items=el('ul',undefined,'attendance-student-grid attendance-drilldown-list');
   const feedback=message(''),actions=el('div',undefined,'row');
   const close=button('Close',()=>details.close());
   const download=button('Download list (PDF)',exportList);download.disabled=true;
   const exportFeedback=message('');
   close.setAttribute('aria-label','Close student list');
   const head=el('header',undefined,'attendance-roster-heading'),intro=el('div'),body=el('div',undefined,'attendance-roster-body');
   intro.append(heading,context);head.append(intro,close);body.append(download,exportFeedback,items,feedback,actions);
   details.replaceChildren(head,body);details.showModal();heading.focus?.();
   let cursor=0,loaded=0,more=true,busy=false,exporting=false;
   const liveRequest=()=>active(drilldown.serial)&&details.open&&revision===request;
   const readPage=async offset=>{
    const page=await rpc('schools_attendance_status_roster',{...scope(),p_day:drilldown.day,p_branch_id:branchId,
     p_class_id:drilldown.classId,p_status:key,p_limit:pageSize,p_offset:offset});
    if(!Array.isArray(page?.roster)||typeof page.has_more!=='boolean'||(page.has_more&&!page.roster.length))throw Error();
    return page;
   };
   async function exportList(){
    if(!liveRequest()||!loaded||exporting)return;
    exporting=true;download.disabled=true;exportFeedback.textContent='Preparing the complete list…';
    const rows=[],seen=new Set();
    try{
     let remaining=true;
     while(remaining){
      const page=await readPage(rows.length);
      if(!liveRequest())return;
      for(const row of page.roster){
       if(!uuid(row?.student_id)||seen.has(row.student_id))throw Error();
       seen.add(row.student_id);rows.push(row);
      }
      remaining=page.has_more;
     }
     if(!rows.length){exportFeedback.textContent='No students match this status now.';return;}
     const exported=await downloadRoster({rows,schoolName,branchName:branchName||(branchId?'Selected branch':'All branches'),
      className:drilldown.className,day:drilldown.day,filterLabel:caption},'attendance-'+key+'-'+drilldown.day+'.pdf',doc,liveRequest);
     if(liveRequest()&&exported!==false)exportFeedback.textContent='Attendance PDF ready.';
    }catch{if(liveRequest())exportFeedback.textContent='The list could not be downloaded. Try again.';}
    finally{exporting=false;if(liveRequest())download.disabled=loaded===0;}
   }
   async function loadMore(){
    if(!liveRequest()||busy||!more)return;
    busy=true;actions.replaceChildren();feedback.textContent='Loading students…';
    try{
     const page=await readPage(cursor);
     if(!liveRequest())return;
     for(const row of page.roster){
      const status=markKey(row.status);
      const item=el('li',undefined,'attendance-student'),nameLine=el('div',undefined,'attendance-student-title');
      nameLine.append(el('strong',name(row.display_name)||'Student'),el('small',[row.student_number,row.class_name,row.branch_name].filter(Boolean).join(' · '),'muted'),
       el('span',label(status),'attendance-chip attendance-'+status));
      item.append(nameLine);items.append(item);
     }
     loaded+=page.roster.length;cursor+=page.roster.length;more=page.has_more;download.disabled=exporting||loaded===0;
     feedback.textContent=loaded?(more?'Showing '+loaded+' students. More are available.':loaded+' '+(loaded===1?'student':'students')+' shown.'):'No students match this status.';
     if(more)actions.append(button('Show more students',loadMore));
    }catch{if(liveRequest()){feedback.textContent='The student list could not load.';actions.append(button('Retry student list',loadMore));}}
    finally{busy=false;}
   }
   void loadMore();
  }
  area.append(el('h2',title),grid);
  for(const [key,caption] of units){
   const css='attendance-metric attendance-'+key;
   const item=drilldown?button(undefined,()=>open(key,caption,item),css+' attendance-metric-button'):el('div',undefined,css);
   if(drilldown){item.setAttribute('aria-expanded','false');item.setAttribute('aria-haspopup','dialog');item.setAttribute('aria-controls',dialogId);item.setAttribute('aria-label',caption+': '+stats[key]+'. Show students');}
   item.append(el('strong',Number.isSafeInteger(stats[key])&&stats[key]>=0?String(stats[key]):'—'),el('span',caption));grid.append(item);
  }
  if(drilldown)area.append(details);
  return area;
 }
 function classCards(classes){
  const panel=el('section',undefined,'card');panel.append(el('h2','Classes'));
  if(!classes.length){panel.append(message('No classes in this attendance view.'));return panel;}
  const grid=el('div',undefined,'attendance-class-grid');
  for(const row of [...classes].sort(order)){
   if(!uuid(row.id))continue;
   const card=button(row.name||'Class',()=>{classId=row.id;subjectId='';lessonId='';resetFilter();void load();},'attendance-class-card');
   if(row.branch_name)card.append(el('small',row.branch_name));
   if(row.summary)card.append(el('small',String(row.summary.present)+' present · '+String(row.summary.unmarked)+' unmarked'));
   grid.append(card);
  }
  panel.append(grid);return panel;
 }
 function invalidate(){lessonKey='';dashboardDay='';}
 function subjectCards(c){
  const panel=el('section',undefined,'card attendance-subjects'),grid=el('div',undefined,'attendance-class-grid');
  panel.append(el('h2',name(c.name)+' · Subjects'),grid);
  const rows=Array.isArray(c.subjects)?c.subjects.filter(r=>uuid(r.id)):[];
  if(!rows.length)panel.append(message(caps.admin?'No subjects or scheduled periods are available for this class on this date.':'No scheduled subjects are assigned to you in this class on this date.'));
  for(const subject of [...rows].sort(order)){
   const card=button(subject.name||'Subject',()=>{subjectId=subject.id;lessonId='';resetFilter();void load();},'attendance-class-card');
   if(subject.summary)card.append(el('small',String(subject.summary.present)+' present · '+String(subject.summary.unmarked)+' unmarked'));
   grid.append(card);
  }
  return panel;
 }
 function renderStudents({rows,has_more,title,editable,correctable=false,teacherCorrection=false,published=false,markAllowed=()=>false,serial,lesson=null,allowFilter=true,editingRows=[],bulkComplete=true,syncPublication=()=>{}}){
  const panel=el('section',undefined,'card attendance-students'), head=el('div',undefined,'row between'), grid=el('div',undefined,'attendance-student-grid');
  const report=message('');
  const eligible=editingRows.filter(row=>uuid(row.student_id)&&row.leave_locked!==true&&row.mark_locked!==true&&row.legacy_locked!==true);
  const changes=staged.get(lesson)??new Map(), controls=new Map();
  const saved=new Map(eligible.map(r=>[r.student_id,markKey(r.status)]));
  let selectAllButtons=[],save=null;
  if(lesson&&editable)staged.set(lesson,changes);
  const sync=()=>{
   const busy=pendingSaves.has(lesson);
   for(const b of selectAllButtons)b.disabled=busy;
   for(const c of controls.values())c.pick.disabled=busy;
   if(save)save.disabled=busy||changes.size===0;
   if(!busy)report.textContent=changes.size?changes.size+' unsaved '+(changes.size===1?'mark':'marks')+'.':'';
   syncPublication();
  };
  function stage(row,value){
   if(!marks.includes(value)||value===saved.get(row.student_id))changes.delete(row.student_id);
   else changes.set(row.student_id,value);
   const c=controls.get(row.student_id);
   if(c){const status=changes.get(row.student_id)??saved.get(row.student_id);
    c.pick.value=status==='unmarked'?'':status;c.chip.textContent=label(status);
    c.profile.className='attendance-student attendance-'+status;}
  }
  head.append(el('h2',title));
  if(allowFilter){
   const criteria=units.filter(([key])=>key!=='total').map(([id,name])=>({id,name}));
   head.append(picker('status','Attendance status',criteria,statusFilter,'All statuses',value=>{statusFilter=value;offset=0;void load();}));
  }
  panel.append(head);
  if(editable&&eligible.length){
   const form=el('form',undefined,'row attendance-bulk-actions');
   if(bulkComplete){
    selectAllButtons=[['present','Present all'],['absent','Absent all']].map(([mark,caption])=>button(caption,()=>{
     if(!active(serial)||pendingSaves.has(lesson)||!markAllowed())return;
     for(const row of eligible)stage(row,mark);
     sync();
    }));
    form.append(...selectAllButtons);
   }else form.append(message('This roster exceeds the class-wide limit. Save marks for the displayed page.'));
   save=el('button','Save attendance','action');save.type='submit';form.append(save);panel.append(form);
   panel.append(message(bulkComplete?'Bulk choices apply to every editable pupil in this lesson, even if filtered. Review marks before saving.':'Review marks before saving.'));
   form.addEventListener('submit',async e=>{
    e.preventDefault();
    if(!active(serial)||save.disabled||pendingSaves.has(lesson)||!changes.size)return;
    if(!markAllowed()){await load('The attendance editing window has closed. Unsaved choices were not recorded.');return;}
    const batch=[...changes].map(([student_id,status])=>({student_id,status}));
    pendingSaves.add(lesson);sync();report.textContent='Saving attendance…';
    try{
     const result=await rpc('schools_mark_lesson_attendance_bulk',{...scope(),p_lesson_id:lesson,p_marks:batch});
     if(result?.saved_count!==batch.length)throw Error('Batch unconfirmed');
     changes.clear();pendingSaves.delete(lesson);
     if(active(serial)||(live()&&renderedLesson===lesson)){invalidate();await load('Attendance saved. Publish the register when all pupils are marked.');}
    }catch(e){
     pendingSaves.delete(lesson);
     if(active(serial)&&['P0018','P0019','P0020','42501'].includes(e?.code)){
      invalidate();await load('No marks in this batch were saved. The lesson, register or a pupil’s access changed.');
     }else if(active(serial)){sync();report.textContent='Attendance save was not confirmed. Review or retry the same marks.';}
     else if(live()&&renderedLesson===lesson)await load('Attendance save was not confirmed. Review before retrying.');
    }
   });
  }
  panel.append(report,grid);
  for(const row of rows){
   if(!uuid(row.student_id))continue;
   const locked=row.leave_locked===true;
   const state=markKey(row.status);
   const profile=el('article',undefined,'attendance-student attendance-'+state);
   const title=el('div',undefined,'attendance-student-title'),chip=el('span',label(state),'attendance-chip');
   title.append(el('strong',name(row.display_name)),el('small',name(row.student_number)),chip);
   if(locked)title.append(el('span','Approved leave','muted'));
   if(row.legacy_locked===true)title.append(el('span','Existing mark locked','muted'));
   if(row.draft===true)title.append(el('span','Draft mark','muted'));
   if(row.correction_applied===true)title.append(el('span','Audited correction','muted'));
   profile.append(title);
   if(editable&&saved.has(row.student_id)){
    const pick=el('select');
    pick.append(option('','Select status'),...marks.map(value=>option(value,label(value))));
    profile.append(field('Status for '+name(row.display_name),'mark-'+row.student_id,pick));
    controls.set(row.student_id,{pick,chip,profile});
    const selected=changes.get(row.student_id)??state;
    pick.value=selected==='unmarked'?'':selected;chip.textContent=label(selected);profile.className='attendance-student attendance-'+selected;
    pick.addEventListener('change',()=>{if(active(serial)&&!pendingSaves.has(lesson)){stage(row,pick.value);sync();}});
   }
   const teacherCorrect=!correctable&&teacherCorrectionRow(row,{allowed:teacherCorrection,published});
   if(correctable||teacherCorrect){
    const details=el('details'),summary=el('summary','Make an audited correction');
    const form=el('form',undefined,'attendance-mark-form'),pick=el('select'),reason=el('textarea'),submit=el('button','Save audited correction','quiet'),feedback=message('');
    pick.append(option('','Select correction status'),...marks.map(value=>option(value,label(value))));
    pick.required=true;reason.required=true;reason.maxLength=500;reason.rows=2;submit.type='submit';
    form.append(message(locked?'This correction overrides approved leave for this period. The reason is recorded in the private audit trail.':'This correction is recorded in the private audit trail. Do not include sensitive personal or medical details.'),
     field('Corrected status for '+name(row.display_name),'correction-'+row.student_id,pick),
     field('Reason for correction (required)','reason-'+row.student_id,reason),submit,feedback);
    form.addEventListener('submit',async e=>{
     e.preventDefault();
     if(!active(serial)||submit.disabled||!marks.includes(pick.value))return;
     const explanation=String(reason.value??'').trim();
     if(!explanation||explanation.length>500){feedback.textContent='Enter a reason of 1–500 characters.';return;}
     const args=lessonMark(school,lesson,row.student_id,pick.value);if(!args)return;
     submit.disabled=true;feedback.textContent='Saving audited correction…';
     try{const result=await rpc(teacherCorrect?'schools_teacher_correct_locked_lesson_attendance':'schools_correct_lesson_attendance',{...args,p_reason:explanation});
      if(result?.corrected!==true)throw Error('Correction unconfirmed');
      if(active(serial)){invalidate();await load('Attendance correction saved and audited.');}
     }catch{if(active(serial))feedback.textContent='Correction not confirmed. Refresh the register and check your access before trying again.';}
     finally{if(active(serial))submit.disabled=false;}
    });
    details.append(summary,form);profile.append(details);
   }
   grid.append(profile);
  }
  if(!rows.length)panel.append(message('No students match this view.'));
  const pages=el('div',undefined,'row');
  if(offset>0)pages.append(button('Previous students',()=>{offset=Math.max(0,offset-pageSize);void load();}));
  if(has_more)pages.append(button('Next students',()=>{offset+=pageSize;void load();}));
  panel.append(pages);sync();return panel;
 }
 function periodPublication(meta,lesson,serial){
  const panel=el('section',undefined,'card attendance-publication');
  const status=meta?.status,phase=meta?.phase;
  const observed=globalThis.performance?.now()??0, serverNow=Date.parse(meta?.server_now), start=Date.parse(meta?.starts_at??lesson.begins_at),end=Date.parse(meta?.ends_at??lesson.ends_at);
  const lock=meta?.lock_at?Date.parse(meta.lock_at):end;
  const markAllowed=()=>status==='draft'&&phase!=='upcoming'&&meta?.can_mark===true&&Number.isFinite(serverNow)&&Number.isFinite(start)&&Number.isFinite(lock)&&serverNow>=start&&serverNow+((globalThis.performance?.now()??observed)-observed)<lock;
  panel.append(el('h2','Attendance register'));
  if(status==='published')panel.append(message('Published · teacher marks are locked.'));
  else if(phase==='upcoming')panel.append(message('Upcoming · teachers can mark attendance once this period starts.'));
  else if(phase==='ongoing')panel.append(message('In progress · teacher marks are saved as drafts until published.'));
  else if(phase==='ended')panel.append(message(Number.isFinite(lock)&&serverNow<lock?'Period ended · unpublished marks can be edited until '+new Date(lock).toLocaleString()+'.':'Editing deadline passed · teacher marks are locked. A complete draft can still be published.'));
  else panel.append(message('Register availability could not be confirmed. Refresh attendance before making changes.'));
  let publishControl=null;
  const syncPublication=()=>{if(publishControl)publishControl.disabled=pendingSaves.has(lesson.id)||Boolean(staged.get(lesson.id)?.size);};
  const remaining=meta?.remaining;
  if(status!=='published'&&Number.isSafeInteger(remaining)&&remaining>=0)panel.append(message(remaining===0?'All pupils are marked or covered by approved leave.':remaining+' '+(remaining===1?'pupil still needs':'pupils still need')+' a mark or approved leave.'));
  if(caps.teacher&&status==='draft'&&['ongoing','ended'].includes(phase)&&meta?.can_publish===true&&remaining===0){
   const form=el('form',undefined,'attendance-mark-form'),publish=el('button','Publish attendance','action'),note=message('');
   publishControl=publish;publish.type='submit';form.append(message('Save any changed marks before publishing. Publishing locks teacher marks for this period.'),publish,note);panel.append(form);syncPublication();
   form.addEventListener('submit',async e=>{
    e.preventDefault();if(!active(serial)||publish.disabled||staged.get(lesson.id)?.size||pendingSaves.has(lesson.id))return;
    publish.disabled=true;note.textContent='Publishing attendance…';
    try{
     const outcome=await rpc('schools_publish_lesson_attendance',{...scope(),p_lesson_id:lesson.id});
     if(outcome?.published!==true)throw Error('Publication unconfirmed');
     if(active(serial)){invalidate();await load('Attendance published and locked.');}
    }catch(e){
     if(active(serial)&&(e?.code==='P0019'||e?.code==='P0020'))await load('Attendance was not published. The register changed or some pupils still need a mark.');
     else if(active(serial))note.textContent='Publication not confirmed. Refresh the register before trying again.';
    }finally{if(active(serial))publish.disabled=false;}
   });
  }
  const boundary=phase==='upcoming'?start:serverNow<lock?lock:NaN;
  const delay=boundary-serverNow;
  if(status!=='published'&&Number.isFinite(delay)&&delay>=0){
   boundaryTimer=setTimeout(()=>{if(active(serial))void load(phase!=='upcoming'&&staged.get(lesson.id)?.size&&!pendingSaves.has(lesson.id)?'The attendance editing window has closed. Unsaved choices were not recorded.':'');},Math.min(2147483000,Math.max(250,delay+150)));
   boundaryTimer?.unref?.();
  }
  return {panel,editable:caps.teacher&&markAllowed(),markAllowed,correctable:caps.corrector&&meta?.can_correct===true,syncPublication};
 }
 async function load(confirmation=''){
  if(past&&!pastReady)return;
  const serial=++generation;renderedLesson='';clearTimeout(boundaryTimer);boundaryTimer=null;output.replaceChildren(message('Loading attendance…'));
  const chosenClass=classId, chosenLesson=lessonId, chosenDate=day, chosenSubject=subjectId;
  try{
   let panels=[];
   if(caps.staff){
    if(dashboardDay!==chosenDate){
     const data=await rpc('schools_attendance_subject_dashboard',{...scope(),p_day:chosenDate,p_branch_id:branchId});
     if(!active(serial))return;
     if(!Array.isArray(data?.classes)||!Number.isSafeInteger(data?.summary?.total))throw Error();
     dashboard=data;dashboardDay=chosenDate;
    }
    const c=dashboard.classes.find(r=>r.id===chosenClass);
    if(lockedClass&&!c){output.replaceChildren(message('Attendance for this class is not available in the selected branch and date.'));return;}
    if(chosenClass&&!c){goList();return;}
    if(!c){
     panels=[summary('Overall attendance',dashboard.summary,caps.admin?{serial,day:chosenDate,classId:null}:null),message('Each student counts once. With multiple periods, the first applicable status is Present, Late, Unmarked, Absent, then Excused.'),classCards(dashboard.classes)];
     if(!dashboard.classes.length)panels.push(message(caps.admin?'No classes are available in this date and branch view.':'No lessons are assigned to you on this date in this branch. Choose another date or ask your school administrator to check the timetable.'));
    }else if(!chosenSubject){
     panels=[...(lockedClass?[]:[button('Back to classes',goList)]),summary(name(c.name)+' attendance summary',c.summary,caps.admin?{serial,day:chosenDate,classId:c.id,className:c.name}:null),subjectCards(c)];
    }else{
     const subject=c.subjects?.find(r=>r.id===chosenSubject);
     if(!subject){goSubjects();return;}
     const key=chosenDate+'|'+chosenClass+'|'+chosenSubject;
     if(lessonKey!==key){
      const data=await rpc('schools_attendance_lessons',{...scope(),p_day:chosenDate,p_class_id:chosenClass,p_subject_id:chosenSubject,...(branchId?{p_branch_id:branchId}:{})});
      if(!active(serial))return;
      if(!Array.isArray(data))throw Error();
      lessons=matchingLessons(data,chosenClass,chosenSubject).filter(r=>uuid(r.id));
      lessonKey=key;
     }
     const eligible=[...lessons].sort((a,b)=>Date.parse(a.begins_at)-Date.parse(b.begins_at)||a.id.localeCompare(b.id));
     const lesson=eligible.find(r=>r.id===chosenLesson)??eligible[0];
     const options=el('section',undefined,'card attendance-lesson-options');
     options.append(el('h2',name(c.name)+' · '+name(subject.name)));
     panels=[button('Back to subjects',goSubjects),summary(name(subject.name)+' attendance summary',subject.summary),options];
     if(!lesson){
      options.append(message(caps.admin?'No scheduled periods for this subject and date. Check the timetable before marking attendance.':'No periods for this subject are assigned to you on this date.'));
     }else{
      if(eligible.length>1){
       const periods=el('div',undefined,'attendance-period-list');periods.setAttribute('aria-label','Scheduled periods');
       for(const item of eligible){
        const period=button(lessonLabel(item),()=>{lessonId=item.id;resetFilter();void load();});
        period.setAttribute('aria-pressed',String(item.id===lesson.id));periods.append(period);
       }
       options.append(periods);
      }else options.append(message(lessonLabel(lesson)));
      const fetchRoster=(status,at)=>rpc('schools_attendance_lesson_workspace',{...scope(),p_lesson_id:lesson.id,p_status:status||null,p_limit:pageSize,p_offset:at});
      const [outcome,teacherCorrection]=await Promise.all([fetchRoster(statusFilter,offset),
       caps.teacher&&teacherLockedCorrection?rpc('schools_teacher_locked_attendance_can_correct',{...scope(),p_lesson_id:lesson.id}).catch(()=>false):false]);
      if(!active(serial))return;
      if(!Array.isArray(outcome?.roster))throw Error();
      const register=periodPublication(outcome.publication,lesson,serial);
      let roster=outcome.roster, hasMore=outcome.has_more, editingRows=[], bulkComplete=true;
      if(register.editable){
       let page=statusFilter||offset?await fetchRoster('',0):outcome;
       if(!active(serial))return;
       const all=[];
       for(let next=0;;next+=pageSize){
        if(!Array.isArray(page.roster))throw Error();
        all.push(...page.roster);
        if(!page.has_more)break;
        if(all.length>=bulkLimit){bulkComplete=false;break;}
        page=await fetchRoster('',next+pageSize);if(!active(serial))return;
       }
       // The database revalidates every mark. Drop local selections for pupils who became locked.
       if(bulkComplete){
        editingRows=all;
        const allowed=new Map(all.filter(r=>!r.leave_locked&&!r.mark_locked&&!r.legacy_locked).map(r=>[r.student_id,markKey(r.status)]));
        const draft=staged.get(lesson.id);
        if(draft&&!pendingSaves.has(lesson.id))for(const [id,value] of draft)if(!allowed.has(id)||allowed.get(id)===value)draft.delete(id);
        const filtered=statusFilter?all.filter(r=>markKey(r.status)===statusFilter):all;
        roster=filtered.slice(offset,offset+pageSize);hasMore=filtered.length>offset+pageSize;
       }else{
        editingRows=roster;
        if(!pendingSaves.has(lesson.id))staged.delete(lesson.id);
       }
      }else if(!pendingSaves.has(lesson.id))staged.delete(lesson.id);
      renderedLesson=lesson.id;
      panels.push(register.panel,summary('Selected period attendance',outcome.summary),renderStudents({rows:roster,has_more:hasMore,title:'Students · '+name(subject.name),editable:register.editable,correctable:register.correctable,teacherCorrection:teacherCorrection===true,published:outcome.publication?.status==='published',markAllowed:register.markAllowed,serial,lesson:lesson.id,editingRows,bulkComplete,syncPublication:register.syncPublication}));
     }
    }
   }else{
    const data=await rpc('schools_attendance_family_rollup',{...scope(),p_day:chosenDate,p_branch_id:branchId,p_limit:pageSize,p_offset:offset});
    if(!active(serial))return;
    if(!Array.isArray(data?.roster))throw Error();
    panels=[renderStudents({rows:data.roster,has_more:data.has_more,title:'Attendance for this date',editable:false,serial,allowFilter:false})];
   }
   if(active(serial))output.replaceChildren(...(confirmation?[message(confirmation)]:[]),...panels);
  }catch(e){if(active(serial))output.replaceChildren(message(e?.code==='PGRST202'?'Attendance is not available on the connected backend.':'Could not load attendance. Refresh and try again.','note warn'));}
 }
 renderSettings();await load();
}
