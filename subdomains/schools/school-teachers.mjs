const make=(root,tag,label)=>{const e=document.createElement(tag);if(label!=null)e.textContent=label;root.append(e);return e};
const button=(root,label,action,style='quiet')=>{const e=make(root,'button',label);e.type='button';e.className=style;e.addEventListener('click',action);return e};
const status=(root,label)=>{const e=make(root,'p',label);e.setAttribute('role','status');return e};
const byName=(a,b)=>a.name.localeCompare(b.name,undefined,{numeric:true,sensitivity:'base'});
export function filterTeachers(rows,query){
 const q=query.trim().toLocaleLowerCase();
 return rows.filter(t=>t.name.toLocaleLowerCase().includes(q)).sort((a,b)=>Number(b.active)-Number(a.active)||byName(a,b));
}
export const teacherInitials=name=>name.trim().split(/\s+/u).filter(Boolean).slice(0,2).map(word=>[...word][0].toLocaleUpperCase()).join('')||'?';
export function teacherAvatar(value,origin=globalThis.location?.origin){
 if(typeof value!=='string'||!origin)return null;
 try{
  const url=new URL(value,origin);
  return url.origin===origin&&url.protocol==='https:'&&!url.username&&!url.password?url.href:null;
 }catch{return null;}
}
function avatar(root,teacher,shared=null){
 const box=make(root,'span');box.className='teacher-avatar';box.setAttribute('aria-hidden','true');
 const fallback=make(box,'span',teacherInitials(teacher.name)),photo=shared||teacherAvatar(teacher.avatar_url);
 if(photo){
  const img=make(box,'img');img.alt='';img.loading='lazy';img.referrerPolicy='no-referrer';img.hidden=true;
  img.addEventListener('load',()=>{img.hidden=false;fallback.hidden=true;});img.src=photo;
 }
}
export const teacherPanelChoices=[
 ['classes','Classes'],['students','Students'],['attendance','Attendance'],['timetable','Timetable'],
 ['learning','Learning'],['exams','Exams'],['academic_settings','Academic settings'],['academic_reports','Academic reports'],
 ['staff_time','Staff time'],['library','Library'],['calendar_progression','Calendar & progression'],
 ['canteen','Canteen'],['transport','Transport'],['payroll','Payroll'],['family_services','Family services'],['staff_leave','Staff & leave']
];
export async function mountSchoolTeachers(root,{call,active,errorText,branchName,panelAccess,actionAccess,mountPayRules,loadAvatars}){
 let seq=0,busy=false,teachers=[],teacher=null,classes=[],profileActive=false,focusReturn=null,avatarOffset=0,avatarsLoading=false;const photos=new Map();
 const directory=make(root,'section');directory.className='card';
 make(directory,'h2','Teacher directory');
 make(directory,'p',branchName?'Teachers are shared across the school. Class choices are limited to '+branchName+'.':'Choose a teacher to manage their class subjects.');
 const search=make(make(directory,'label','Find a teacher'),'input');search.type='search';search.placeholder='Search by name';
 const report=status(directory,'Loading teachers…'),grid=make(directory,'div');grid.className='teachers-profile-grid';
 const main=make(root,'section');main.className='card';main.hidden=true;
 const live=run=>active()&&run===seq;
 function drawDirectory(){
  grid.replaceChildren();
  const filtered=filterTeachers(teachers,search.value||'');
  report.textContent=filtered.length?filtered.length+' teacher'+(filtered.length===1?'':'s'):'No teachers found.';
  for(const t of filtered){
   const tile=button(grid,null,()=>{if(!busy){focusReturn=tile;void openTeacher(t);}},'teacher-profile-card');
   avatar(tile,t,photos.get(t.id));make(tile,'strong',t.name);if(!t.active)make(tile,'small','Inactive');
  }
  if(avatarOffset!==null&&typeof loadAvatars==='function'&&teachers.length){
   const more=button(grid,avatarsLoading?'Loading profile photos…':'Load more profile photos',()=>void fetchAvatars());more.disabled=avatarsLoading;
  }
 }
 async function fetchAvatars(){
  if(!active()||avatarsLoading||avatarOffset===null||typeof loadAvatars!=='function')return;
  avatarsLoading=true;
  try{
   const {photos:incoming,nextOffset}=await loadAvatars(teachers,avatarOffset);if(!active())return;
   for(const [id,src] of incoming)photos.set(id,src);
   avatarOffset=nextOffset;
  }catch{avatarOffset=null;}
  finally{avatarsLoading=false;if(active()&&!directory.hidden)drawDirectory();}
 }
 function backDirectory(){if(busy||!active())return;seq++;main.hidden=true;main.replaceChildren();directory.hidden=false;focusReturn?.focus?.();}
 search.addEventListener('input',drawDirectory);
 try{const result=await call({});if(!active())return;teachers=result.teachers;if(!Array.isArray(teachers))throw Error();drawDirectory();if(typeof loadAvatars==='function'&&teachers.length)void fetchAvatars();}
 catch(e){if(active())report.textContent=errorText(e);return;}
 const title=(label,back,action,edit=null,pay=null)=>{
  main.replaceChildren();main.hidden=false;
  const actions=make(main,'div');actions.className='row between';
  button(actions,back,action);
  if(edit)button(actions,'Edit access',edit).setAttribute('aria-haspopup','dialog');
  if(pay)button(actions,'Salary',pay).setAttribute('aria-haspopup','dialog');
  if(teacher&&photos.has(teacher.id))avatar(main,teacher,photos.get(teacher.id));
  const head=make(main,'h2',label);head.tabIndex=-1;head.focus?.();
 };
 async function openTeacher(t){
  if(!active())return;
  const run=++seq;teacher=t;directory.hidden=true;
  title(t.name,'Back to teachers',backDirectory);
  const hint=status(main,'Loading classes…');
  try{
   const data=await call({p_teacher_id:t.id});if(!live(run))return;
   if(!Array.isArray(data.classes))throw Error();classes=data.classes;profileActive=data.active===true;drawClasses();
  }catch(e){if(live(run))hint.textContent=errorText(e);}
 }
 function drawClasses(restoreId=null){
  if(!active()||busy)return;seq++;
  title(teacher.name,'Back to teachers',backDirectory,profileActive&&typeof actionAccess?.read==='function'&&typeof actionAccess?.save==='function'?()=>void editActionAccess(teacher):
   profileActive&&typeof panelAccess?.read==='function'&&typeof panelAccess?.save==='function'?()=>void editPanelAccess(teacher):null,
   profileActive&&typeof mountPayRules==='function'?()=>void editPayRules(teacher):null);
  make(main,'p',profileActive?'Choose a class to review or update its subjects.':'This teacher is inactive. Existing links can be viewed.');
  if(!classes.length){make(main,'p','No classes are available in this view.');return;}
  const cards=make(main,'div');cards.className='teachers-class-grid';
  const sorted=[...classes].sort((a,b)=>Number(b.linked)-Number(a.linked)||(a.branch??'').localeCompare(b.branch??'')||byName(a,b));
  for(const c of sorted){
   const tile=button(cards,null,()=>{if(!busy)void openClass(c);},'teacher-class-card');
   make(tile,'strong',c.name);make(tile,'small',[c.branch,c.year].filter(Boolean).join(' · '));
   const count=Number.isInteger(c.subjects_count)?c.subjects_count:null;
   const badge=make(tile,'span',count!=null?(count?count+' subject'+(count===1?'':'s')+' linked':'Not linked'):(c.linked?'Linked':'Not linked'));
   badge.className=c.linked?'teacher-class-badge is-linked':'teacher-class-badge';
   if(restoreId===c.id)tile.focus?.();
  }
 }
 async function editPayRules(t){
  if(!active()||busy||!profileActive||teacher?.id!==t.id)return;
  const run=seq,dialog=make(main,'dialog');dialog.className='platform-dialog teacher-panel-access-dialog';
  dialog.setAttribute('aria-label','Salary for '+t.name);
  const header=make(dialog,'header');header.className='row between';
  make(header,'h2','Salary · '+t.name);
  button(header,'Close',()=>dialog.close());
  const pane=make(dialog,'div');pane.textContent='Loading pay rules…';
  const current=()=>dialog.open&&live(run)&&teacher?.id===t.id;
  dialog.addEventListener('close',()=>dialog.remove(),{once:true});
  dialog.showModal();
  try{await mountPayRules(pane,t.id,current);}catch(e){if(current())pane.textContent=errorText(e);}
 }
 async function editActionAccess(t){
  if(!active()||busy||!profileActive||teacher?.id!==t.id)return;
  const run=seq,dialog=make(main,'dialog');dialog.className='platform-dialog teacher-panel-access-dialog';
  dialog.setAttribute('aria-labelledby','teacher-action-access-title');
  const header=make(dialog,'div');header.className='row between';
  const heading=make(header,'h2','Edit teacher actions · '+t.name);heading.id='teacher-action-access-title';
  let saving=false;const close=button(header,'Close',()=>{if(!saving)dialog.close();});
  dialog.addEventListener('cancel',e=>{if(saving)e.preventDefault();});
  dialog.addEventListener('close',()=>dialog.remove(),{once:true});
  const pane=make(dialog,'div'),current=()=>dialog.open&&live(run)&&teacher?.id===t.id;
  dialog.showModal();
  try{
   const {mountTeacherActionEditor}=await import('./school-teacher-action-editor.mjs?v=1');
   if(current())await mountTeacherActionEditor(pane,{current,errorText,read:()=>actionAccess.read(t.id),
    save:(action,allowed)=>actionAccess.save(t.id,action,allowed),onBusy:value=>{saving=value;close.disabled=value;}});
  }catch(e){if(current())status(pane,errorText(e));}
 }
 async function editPanelAccess(t){
  if(!active()||busy||!profileActive||teacher?.id!==t.id)return;
  const run=seq,dialog=make(main,'dialog');
  dialog.className='platform-dialog teacher-panel-access-dialog';
  dialog.setAttribute('aria-labelledby','teacher-panel-access-title');
  const header=make(dialog,'div');header.className='row between';
  const heading=make(header,'h2','Edit access · '+t.name);heading.id='teacher-panel-access-title';
  let saving=false;
  const close=button(header,'Close',()=>{if(!saving)dialog.close();});
  dialog.addEventListener('cancel',e=>{if(saving)e.preventDefault();});
  dialog.addEventListener('close',()=>dialog.remove(),{once:true});
  const content=make(dialog,'div');
  const current=()=>dialog.open&&live(run)&&teacher?.id===t.id;
  const codes=new Set(teacherPanelChoices.map(([id])=>id));
  const valid=result=>typeof result?.can_mark_attendance==='boolean'&&Array.isArray(result?.panels)&&new Set(result.panels).size===result.panels.length&&result.panels.every(code=>codes.has(code));
  async function load(){
   if(!current())return;
   content.replaceChildren();const hint=status(content,'Loading teacher access…');
   try{
    const result=await panelAccess.read(t.id);if(!current())return;
    if(!valid(result))throw Error();
    hint.textContent='Choose the panels shown in this teacher’s workspace. Mark and publish attendance is a separate permission. These settings do not grant access to other classes or change other roles.';
    const form=make(content,'form');
    const fields=make(form,'fieldset');make(fields,'legend','Teacher panels');
    const boxes=teacherPanelChoices.map(([code,label])=>{
     const row=make(fields,'label');row.className='row';
     const input=make(row,'input');input.type='checkbox';input.value=code;input.checked=result.panels.includes(code);
     make(row,'span',label);return input;
    });
    const marking=make(fields,'label');marking.className='row';
    const canMark=make(marking,'input');canMark.type='checkbox';canMark.checked=result.can_mark_attendance;
    make(marking,'span','Mark and publish attendance');
    let saved=new Set(result.panels),savedCanMark=result.can_mark_attendance;
    const report=status(form,''),save=make(form,'button','Save access');save.type='submit';save.className='action';
    const selected=()=>boxes.filter(box=>box.checked).map(box=>box.value);
    const update=()=>{const next=selected();save.disabled=saving||(next.length===saved.size&&next.every(code=>saved.has(code))&&canMark.checked===savedCanMark);};
    for(const box of [...boxes,canMark])box.addEventListener('change',update);
    update();
    form.addEventListener('submit',async e=>{
     e.preventDefault();if(!current()||saving||save.disabled)return;
     const panels=selected(),markAttendance=canMark.checked;saving=true;close.disabled=true;fields.disabled=true;update();report.textContent='Saving access…';
     try{
      const confirmed=await panelAccess.save(t.id,panels,markAttendance);if(!current())return;
      if(!valid(confirmed)||confirmed.can_mark_attendance!==markAttendance||confirmed.panels.length!==panels.length||confirmed.panels.some(code=>!panels.includes(code)))throw Error();
      saved=new Set(confirmed.panels);savedCanMark=confirmed.can_mark_attendance;report.textContent='Teacher access saved.';
     }catch(e){if(current())report.textContent=errorText(e);}
     finally{saving=false;if(current()){close.disabled=false;fields.disabled=false;update();}}
    });
   }catch(e){if(current()){hint.textContent=errorText(e);button(content,'Retry',()=>void load());}}
  }
  dialog.showModal();await load();
 }
 async function openClass(c){
  if(!active()||busy)return;
  const run=++seq;
  title(c.name,'Back to classes',()=>drawClasses(c.id));
  make(main,'p',[teacher.name,c.branch,c.year].filter(Boolean).join(' · '));
  const message=status(main,'Loading class subjects…');
  try{
   const snapshot=await call({p_teacher_id:teacher.id,p_class_id:c.id});if(!live(run))return;
   if(!Array.isArray(snapshot.subjects)||!Array.isArray(snapshot.selected)||typeof snapshot.linked!=='boolean')throw Error();
   message.textContent='Select the subjects this teacher should teach. Removing all subjects unlinks the class.';
   const form=make(main,'form');form.className='teachers-subject-editor';
   const fields=make(form,'fieldset');make(fields,'legend','Class subjects');
   const chips=make(fields,'div');chips.className='teacher-subject-chips';
   const allowed=snapshot.subjects.map(s=>{
    const originallySelected=snapshot.selected.includes(s.id),occupied=s.assigned_elsewhere===true&&!originallySelected;
    const label=make(chips,'label');label.className='teacher-subject-chip'+(occupied?' is-occupied':'');
    const input=make(label,'input');input.type='checkbox';input.checked=originallySelected;input.disabled=occupied||!profileActive;
    const words=make(label,'span');make(words,'strong',s.name);
    if(occupied)make(words,'small',s.assigned_teacher?'Assigned to '+s.assigned_teacher:'Assigned to another teacher');
    return [s.id,input];
   });
   if(!allowed.length)make(fields,'p','No subjects are available for this class.');
   if(!profileActive)return;
   const summary=status(form,''),review=make(make(form,'label',' I reviewed these subject assignments.'),'input');review.type='checkbox';
   const save=make(form,'button','Save assignments');save.type='submit';save.className='action';
   const selectedIds=()=>allowed.filter(([,box])=>box.checked).map(([id])=>id);
   const changed=ids=>ids.length!==snapshot.selected.length||ids.some(id=>!snapshot.selected.includes(id))||snapshot.linked!==(ids.length>0);
   let stale=false;
   function update(){
    const ids=selectedIds();
    summary.textContent=ids.length?ids.length+' subject'+(ids.length===1?'':'s')+' selected. The class will be linked.':'No subjects selected. The class will not be linked.';
    save.disabled=stale||busy||!review.checked||!changed(ids);review.disabled=stale||busy||!changed(ids);
   }
   fields.addEventListener('change',()=>{review.checked=false;update();});review.addEventListener('change',update);update();
   form.addEventListener('submit',async e=>{
    e.preventDefault();if(!live(run)||busy||save.disabled||!review.checked)return;
    const ids=selectedIds();if(!changed(ids))return;
    busy=true;fields.disabled=true;update();message.textContent='Saving assignments…';
    try{
     const result=await call({p_teacher_id:teacher.id,p_class_id:c.id,p_subject_ids:ids,p_expected_subjects:snapshot.selected,p_expected_linked:snapshot.linked});
     if(!live(run))return;
     if(result.linked!==(ids.length>0)||!Array.isArray(result.selected)||result.selected.length!==ids.length||result.selected.some(id=>!ids.includes(id)))throw Error();
     c.linked=result.linked;c.subjects_count=ids.length;
     snapshot.selected=result.selected;snapshot.linked=result.linked;review.checked=false;
     message.textContent=result.linked?'Class and subjects saved.':'Class unlinked.';
    }catch(e){if(live(run)){
     stale=['40001','23505','P0004'].includes(e.code);
     message.textContent=stale?'These assignments changed. Reload this class and review them again.':errorText(e);
     if(stale)button(main,'Reload class assignments',()=>void openClass(c));
    }}finally{busy=false;if(live(run)){fields.disabled=stale;update();}}
   });
  }catch(e){if(live(run))message.textContent=errorText(e);}
 }
}
