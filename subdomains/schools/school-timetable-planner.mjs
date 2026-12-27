
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const DAYS=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
const list=x=>Array.isArray(x)?x:[];
const choice=(value,name)=>'<option value="'+esc(value)+'">'+esc(name)+'</option>';
const key=(c,s,t='')=>[c,s,t].join('/');
const clock=(value,zone)=>{try{return new Intl.DateTimeFormat(undefined,{timeZone:zone,weekday:'short',day:'numeric',month:'short',hour:'numeric',minute:'2-digit',timeZoneName:'short'}).format(new Date(value))}catch{return '—'}};
const table=(header,rows)=>'<div class="scroll"><table class="table"><thead><tr>'+header.map(v=>'<th scope="col">'+esc(v)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(v=>'<td>'+esc(v)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
const settingsSections=[['hours','School hours'],['weekly','Weekly periods'],['rooms','Rooms'],['teachers','Teacher assignments']];
const sectionHead=(title,description,badge='')=>'<header class="tt-settings-section-head"><div><h2>'+title+'</h2><p class="muted">'+description+'</p></div>'+badge+'</header>';
function settingsNavigation(){
 return '<div class="tt-settings-sections" role="group" aria-label="Timetable settings sections">'+settingsSections.map(([id,title],i)=>'<button class="quiet" type="button" data-settings-tab="'+id+'" aria-pressed="'+(i===0)+'" aria-controls="tt-settings-'+id+'">'+title+'</button>').join('')+'</div>';
}
export function bindTimetableSettingsSections(root,form){
 const buttons=[...root.querySelectorAll('[data-settings-tab]')],panels=[...root.querySelectorAll('[data-settings-panel]')],save=form.querySelector('[data-settings-save]');
 const show=id=>{
  if(!buttons.some(b=>b.dataset.settingsTab===id))return;
  for(const b of buttons)b.setAttribute('aria-pressed',String(b.dataset.settingsTab===id));
  for(const p of panels)p.hidden=p.dataset.settingsPanel!==id;
  save.hidden=id!=='hours'&&id!=='weekly';
 };
 for(const b of buttons)b.addEventListener('click',()=>show(b.dataset.settingsTab));
 // Hidden sections keep their original values and validation. If a required
 // field is invalid, reveal its section so the browser can focus it.
 form.addEventListener('invalid',e=>{
  const panel=e.target.closest('[data-settings-panel]');
  if(panel?.hidden)show(panel.dataset.settingsPanel);
  const details=e.target.closest('details');if(details)details.open=true;
 },true);
 return show;
}
export function roomSettingsMarkup(rooms){
 const rows=list(rooms),available=rows.filter(r=>r.available===true).length;
 const counts='<span class="tt-settings-meta">'+available+' available · '+(rows.length-available)+' unavailable</span>';
 return '<section class="card tt-settings-card">'+sectionHead('Rooms','Only available rooms in this branch are used for new periods. Changing a room’s status does not remove existing periods.',counts)+
  '<form data-add-room class="planner-fields tt-settings-add-room"><label>Room name<input type="text" name="label" required maxlength="80" placeholder="e.g. Room 12"></label><label>Availability<select name="available"><option value="true">Available</option><option value="false">Unavailable</option></select></label><button class="action" type="submit">Add room</button></form>'+
  (rows.length?'<ul class="planner-room-list tt-settings-rooms">'+rows.map(r=>'<li><strong>'+esc(r.label)+'</strong><span class="badge '+(r.available?'green':'amber')+'">'+(r.available?'Available':'Unavailable')+'</span>'+
   '<button class="quiet" type="button" data-room-label="'+esc(r.label)+'" data-room-next="'+(!r.available)+'">'+(r.available?'Mark unavailable':'Mark available')+'</button></li>').join('')+'</ul>':'<p class="empty">No rooms listed for this branch.</p>')+
  '<p role="status" data-room-message></p></section>';
}
export function planSettingsMarkup(data){
 const cfg=data.plan.config??{},days=new Set(cfg.days??[1,2,3,4,5]),times=(v,f)=>esc(v??f);
 const requirements=new Map(list(cfg.requirements).map(r=>[key(r.class_id,r.subject_id),r.periods]));
 const linked=list(data.plan.config?cfg.qualifications:data.seedQualifications);
 const teacherNames=new Map(list(data.teachers).map(t=>[t.id,t.name]));
 const classes=list(data.classes).map(c=>({...c,subjects:list(data.subjects).filter(x=>x.class_id===c.id&&x.subject_name)}));
 const hourFields='<div class="planner-fields"><label>Day starts<input type="time" name="start" required value="'+times(cfg.start,'09:00')+'"></label>'+
  '<label>Day ends<input type="time" name="end" required value="'+times(cfg.end,'15:00')+'"></label>'+
  '<label>Period length (minutes)<input type="number" name="minutes" min="15" max="180" required value="'+times(cfg.minutes,45)+'"></label></div>';
 return '<form data-save-planner class="tt-settings-form"><section class="card tt-settings-card" id="tt-settings-hours" data-settings-panel="hours">'+
  sectionHead('School hours','Set the teaching week, lesson length and daily break.','<span class="tt-settings-meta">'+esc(data.plan.time_zone)+'</span>')+
  '<fieldset class="tt-settings-fieldset"><legend>Teaching days</legend><div class="planner-days">'+DAYS.map((day,i)=>'<label class="tt-day"><input type="checkbox" name="day" value="'+(i+1)+'"'+(days.has(i+1)?' checked':'')+'> <span>'+day+'</span></label>').join('')+'</div></fieldset>'+
  '<fieldset class="tt-settings-fieldset"><legend>Daily hours</legend>'+hourFields+'</fieldset>'+
  '<fieldset class="tt-settings-fieldset"><legend>Break <span class="muted">(optional)</span></legend><p class="muted">Leave both times empty if there is no fixed break.</p>'+
  '<div class="planner-fields"><label>Break starts<input type="time" name="break_start" value="'+times(cfg.break_start,'')+'"></label>'+
  '<label>Break ends<input type="time" name="break_end" value="'+times(cfg.break_end,'')+'"></label></div></fieldset></section>'+
  '<section class="card tt-settings-card" id="tt-settings-weekly" data-settings-panel="weekly" hidden>'+
  sectionHead('Weekly periods per class','Open a class to set periods per subject. Leave a subject at zero to skip it.','<span class="tt-settings-meta">'+classes.length+' '+(classes.length===1?'class':'classes')+'</span>')+
  (classes.length?'<div class="tt-grade-list">'+classes.map(c=>'<details><summary><strong>'+esc(c.name)+'</strong><span class="muted">'+c.subjects.length+' subjects</span></summary>'+
   (c.subjects.length?'<div class="planner-fields">'+c.subjects.map(s=>'<label>'+esc(s.subject_name)+'<input type="number" min="0" max="15" data-weekly-period data-class="'+esc(c.id)+'" data-subject="'+esc(s.subject_id)+'" value="'+esc(requirements.get(key(c.id,s.subject_id))??0)+'"></label>').join('')+'</div>':'<p class="muted">Assign subjects to this class first.</p>')+'</details>').join('')+'</div>':'<p class="empty">No classes in this branch.</p>')+'</section>'+
  '<section class="card tt-settings-card" id="tt-settings-teachers" data-settings-panel="teachers" hidden>'+
  sectionHead('Teacher assignments','Read-only here. To change an assignment, use Teachers or open the subject inside its class.')+
  (linked.length?table(['Class','Subject','Teacher'],linked.map(q=>[classes.find(c=>c.id===q.class_id)?.name||'Class',list(data.subjects).find(x=>x.class_id===q.class_id&&x.subject_id===q.subject_id)?.subject_name||'Subject',teacherNames.get(q.teacher_user_id)||'Teacher'])):'<p class="empty">No active teachers are linked to subjects in this branch.</p>')+'</section>'+
  '<div class="tt-settings-save" data-settings-save><button type="submit" class="action">Save timetable settings</button><p role="status" data-planner-message></p></div></form>';
}
function configFromForm(form){
 const d=new FormData(form);
 const requirements=[...form.querySelectorAll('[data-weekly-period]')].filter(i=>Number(i.value)>0).map(i=>({class_id:i.dataset.class,subject_id:i.dataset.subject,periods:Number(i.value)}));
 return {days:d.getAll('day').map(Number),start:d.get('start'),end:d.get('end'),minutes:Number(d.get('minutes')),break_start:d.get('break_start')||null,break_end:d.get('break_end')||null,requirements};
}
export function timetableDraftMarkup(v){
 const slots=list(v.slots).slice().sort((a,b)=>Date.parse(a.begins_at)-Date.parse(b.begins_at)||String(a.class_name).localeCompare(String(b.class_name)));
 const missing=list(v.missing),templateMissing=list(v.template_missing);
 let content='<div class="planner-results"><p class="note">'+esc(slots.length)+' proposed · '+esc(v.already??0)+' already scheduled · '+esc(missing.reduce((n,x)=>n+(Number(x.count)||0),0))+' not placed. Nothing has been published.</p>';
 if(slots.length)content+=table(['Class','Subject','Teacher','Starts','Ends','Room'],slots.map(r=>[r.class_name,r.subject_name,r.teacher_name,clock(r.begins_at,v.time_zone),clock(r.ends_at,v.time_zone),r.room]));
 if(missing.length)content+='<h3>Periods not placed</h3>'+table(['Class','Subject','Remaining','Reason'],missing.map(r=>[r.class_name||'Class removed',r.subject_name||'Subject removed',r.count,r.reason]));
 if(templateMissing.length)content+='<h3>Not in the weekly repeating pattern</h3>'+table(['Class','Subject','Weekly periods','Reason'],templateMissing.map(r=>[r.class_name||'Class removed',r.subject_name||'Subject removed',r.count,r.reason]));
 return content+'</div>';
}
export function mountTimetablePlanner(root,{mode,branches,initial,active,load,rpc,errorText,navigate}){
 let seq=0;
 if(!branches.length){root.innerHTML='<p class="empty">Create a school branch before setting up the timetable.</p>';return ()=>{};}
 root.innerHTML=(mode==='settings'?'<section class="card tt-settings-header"><div><p class="eyebrow">Timetable setup</p><h2>Branch settings</h2><p class="muted">Choose a branch and adjust one section at a time.</p></div><div class="tt-settings-header-controls">':'<section class="card planner-head">')+
  '<label>Branch<select data-plan-branch>'+branches.map(b=>choice(b.id,b.name)).join('')+'</select></label>'+
  '<button class="quiet" type="button" data-switch-planner>'+ (mode==='settings'?'Create timetable':'Timetable settings')+'</button>'+(mode==='settings'?'</div>':'')+'</section><div data-planner-body></div>';
 const selector=root.querySelector('[data-plan-branch]'),body=root.querySelector('[data-planner-body]');
 selector.value=branches.some(b=>b.id===initial)?initial:branches[0].id;
 root.querySelector('[data-switch-planner]').addEventListener('click',()=>{if(active())navigate(mode==='settings'?'Create timetable':'Timetable settings',selector.value)});
 selector.addEventListener('change',render);
 async function render(){
  const branch=selector.value,step=++seq,current=()=>active()&&seq===step&&selector.value===branch; body.innerHTML='<p role="status">Loading branch timetable…</p>';
  try{
   const data=await load(branch);if(!current())return;
   if(mode==='settings'){
    body.innerHTML=settingsNavigation()+planSettingsMarkup(data)+'<div id="tt-settings-rooms" data-settings-panel="rooms" data-rooms-host hidden></div>';
    let rooms=list(data.rooms),roomPending=false;
    const host=body.querySelector('[data-rooms-host]');
    const drawRooms=notice=>{host.innerHTML=roomSettingsMarkup(rooms);host.querySelector('[data-room-message]').textContent=notice??''};
    drawRooms();
    async function saveRoom(label,available){
     if(!current()||roomPending)return;
     const message=host.querySelector('[data-room-message]');label=String(label??'').trim();
     if(!label||label.length>80){message.textContent='Enter a room name.';return;}
     roomPending=true;message.textContent='Saving room…';
     try{
      const ok=await rpc('schools_save_timetable_room',{p_branch_id:branch,p_label:label,p_available:available});
      if(!current())return;
      if(ok!==true)throw new Error('Room save not confirmed');
      const updated=await load(branch);
      if(!current())return;
      rooms=list(updated.rooms);drawRooms('Room saved.');
     }catch(error){if(current())message.textContent=errorText(error);}
     finally{roomPending=false;}
    }
    host.addEventListener('submit',event=>{
     const f=event.target.closest('form[data-add-room]');if(!f)return;
     event.preventDefault();const d=new FormData(f);void saveRoom(d.get('label'),d.get('available')==='true');
    });
    host.addEventListener('click',event=>{
     const button=event.target.closest('[data-room-label]');if(button)void saveRoom(button.dataset.roomLabel,button.dataset.roomNext==='true');
    });
    const form=body.querySelector('form[data-save-planner]'),msg=form.querySelector('[data-planner-message]'),submit=form.querySelector('button[type=submit]');
    const showSettings=bindTimetableSettingsSections(body,form);
    let version=data.plan.version;
    form.addEventListener('submit',async e=>{
     e.preventDefault();if(!current()||submit.disabled)return;
     const cfg=configFromForm(form);
     if(!cfg.days.length){showSettings('hours');msg.textContent='Select at least one teaching day.';return;}
     if(Boolean(cfg.break_start)!==Boolean(cfg.break_end)){showSettings('hours');msg.textContent='Set both break times, or leave both empty.';return;}
     submit.disabled=true;msg.textContent='Saving settings…';
     try{
      const n=await rpc('schools_save_timetable_plan',{p_branch_id:branch,p_version:version,p_config:cfg});
      if(!current())return;
      if(!Number.isInteger(n)||n!==version+1)throw Error('Invalid save');
      version=n;msg.textContent='Timetable settings saved.';
     }catch(err){if(current())msg.textContent=err.code==='40001'?'Settings changed elsewhere. Reload this branch before saving.':errorText(err);}
     finally{if(current())submit.disabled=false;}
    });return;
   }
   if(!data.plan.config?.requirements?.length&&!data.rolling?.active){
    body.innerHTML='<section class="card"><h2>Set up the branch first</h2><p>Save the teaching days, break and weekly subject periods in Timetable settings.</p><button class="quiet" type="button" data-planner-setup>Open timetable settings</button></section>';
    body.querySelector('[data-planner-setup]').addEventListener('click',()=>{if(current())navigate('Timetable settings',branch)});return;
   }

   const schoolZone=data.plan.time_zone||'UTC';
   const local=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:schoolZone,year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date()).map(p=>[p.type,p.value]));
   const schoolToday=local.year+'-'+local.month+'-'+local.day;
   const teacherPairs=new Set(list(data.plan.config?.qualifications).map(q=>key(q.class_id,q.subject_id)));
   const noTeacher=list(data.plan.config?.requirements).filter(q=>!teacherPairs.has(key(q.class_id,q.subject_id))).length;
   const hasRoom=list(data.rooms).some(r=>r.available===true);
   let rollingState=data.rolling??{};
   const rollingPanel=()=>'<section class="card" data-rolling-panel><h2>Rolling timetable</h2>'+
    (rollingState.active?'<p>Active'+(rollingState.starts_on?' · Starts '+esc(rollingState.starts_on):'')+(rollingState.next_month?' · Next month: '+esc(rollingState.next_month.slice(0,7)):'')+'</p>'+
      (rollingState.last_month?'<p class="muted">Last considered: '+esc(rollingState.last_month.slice(0,7))+' · '+esc(rollingState.last_added??0)+' added · '+esc(rollingState.last_skipped??0)+' skipped</p>':'')+
      '<button type="button" class="quiet" data-stop-rolling>Stop rolling timetable</button><p class="muted">Stopping hides this branch timetable and prevents future months from being generated. Past periods and attendance are kept.</p>':'<p>Not active for this branch.</p>')+
    (rollingState.last_note?'<p class="muted">'+esc(rollingState.last_note)+'</p>':'')+'<p role="status" data-rolling-message></p></section>';
   body.innerHTML='<div data-rolling-host>'+rollingPanel()+'</div>'+
    '<section class="card"><h2>Generate Rolling Monthly timetable</h2><p>Starts on the selected school date and repeats every month until stopped. Existing periods are kept; conflicts are reported and skipped.</p>'+
    (!hasRoom?'<p class="note">No room is marked available in this branch.</p>':'')+
    (noTeacher?'<p class="note">'+noTeacher+' class–subject assignments with weekly periods have no active linked teacher. Link them from Teachers, Classes or Subjects.</p>':'')+
    '<form data-preview-plan><label>Start date (school time: '+esc(schoolZone)+')<input type="date" name="start_on" value="'+esc(schoolToday)+'" min="'+esc(schoolToday)+'" required></label>'+
    '<button class="action" type="submit">Generate draft</button><p role="status" data-draft-message></p></form></section>'+
    '<section class="card" data-generated-plan hidden></section>';
   const form=body.querySelector('form'),startInput=form.elements.start_on,
    msg=form.querySelector('[data-draft-message]'),submit=form.querySelector('button[type=submit]'),result=body.querySelector('[data-generated-plan]');
   const rollingHost=body.querySelector('[data-rolling-host]');
   let publishing=false;
   rollingHost.addEventListener('click',async e=>{
    const b=e.target.closest('[data-stop-rolling]');if(!b||!current()||b.disabled||publishing)return;
    b.disabled=true;const status=rollingHost.querySelector('[data-rolling-message]');status.textContent='Stopping future months…';
    try{rollingState=await rpc('schools_rolling_timetable_control',{p_branch_id:branch,p_stop:true});if(current())rollingHost.innerHTML=rollingPanel();}
    catch(error){if(current()){status.textContent=errorText(error);b.disabled=false}}
   });

   if(data.draftState){
    result.hidden=false;
    result.innerHTML='<p class="note">This branch already has a saved draft. Open it to continue editing, or approve replacement before generating a new one.</p><button type="button" class="quiet" data-open-saved-draft>Open saved draft</button>';
    result.querySelector('[data-open-saved-draft]').addEventListener('click',()=>{if(current())navigate('Timetable draft',branch)});
    const replacement=document.createElement('label');
    replacement.innerHTML='<input type="checkbox" name="replace_draft"> Replace the existing unpublished draft';
    form.insertBefore(replacement,submit);
   }
   form.addEventListener('submit',async e=>{
    e.preventDefault();if(!current()||submit.disabled||publishing)return;
    const day=startInput.value;
    if(rollingState.active){msg.textContent='Stop the existing rolling timetable before starting another.';return;}
    if(data.draftState&&!form.elements.replace_draft?.checked){msg.textContent='Open the saved draft, or tick the replacement box first.';return;}
    submit.disabled=true;selector.disabled=true;startInput.disabled=true;
    msg.textContent='Generating and saving the draft…';
    try{
     const saved=await rpc('schools_timetable_draft_checkout',{p_branch_id:branch,p_action:'generate',p_revision:data.draftState?.revision??0,p_input:{mode:'rolling',start:day,draft_id:data.draftState?.draft_id}});
     if(!current())return;
     if(!saved?.draft||!Number.isInteger(saved.revision))throw Error('Draft not saved');
     navigate('Timetable draft',branch);
    }catch(error){if(current())msg.textContent=errorText(error);}
    finally{if(current()){submit.disabled=false;selector.disabled=false;startInput.disabled=false;}}
   });
  }catch(error){if(current())body.innerHTML='<p role="alert">'+esc(errorText(error))+'</p>';}
 }
 void render();return ()=>{seq++;};
}
