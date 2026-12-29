const escapeText=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const validId=value=>typeof value==='string'&&/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value);
const option=(id,name)=>'<option value="'+escapeText(id)+'">'+escapeText(name)+'</option>';
const date=value=>{
 if(typeof value!=='string'||!/^\d{4}-\d\d-\d\d/.test(value))return '';
 const parsed=new Date(value.slice(0,10)+'T00:00:00Z');
 return Number.isNaN(+parsed)?'':new Intl.DateTimeFormat(undefined,{year:'numeric',month:'short',day:'numeric',timeZone:'UTC'}).format(parsed);
};

export async function mountStudentFollowups(root,{current,listClasses,load,assign,resolve,errorText}){
 root.innerHTML='<article class="card stack"><h2>Attendance and homework follow-ups</h2>'+
  '<p>Two or more absent dates in the last 30 days trigger a follow-up. Only completed lessons with published attendance count. Unmarked and excused lessons don’t count.</p>'+
  '<p>For newly published online homework, a missing submission is shown only after the deadline for pupils recorded on its original roster. Paper work and quizzes aren’t counted.</p>'+
  '<label for="student-followup-class">Class</label><select id="student-followup-class" disabled><option value="">Loading classes…</option></select>'+
  '<p role="status" class="muted" data-followup-status></p></article><div class="stack" data-followup-results></div>';
 const picker=root.querySelector('select'), message=root.querySelector('[data-followup-status]');
 const results=root.querySelector('[data-followup-results]');
 let chosen='', offset=0, sequence=0, pending=false;
 const announce=text=>{if(current())message.textContent=text;};
 const clear=()=>results.replaceChildren();

 const render=(data,banner)=>{
  const prefix='<div class="row">';
  const assignees=(Array.isArray(data?.assignees)?data.assignees:[]).filter(a=>validId(a?.user_id));
  const rows=(Array.isArray(data?.rows)?data.rows:[]).filter(row=>validId(row?.student_id));
  results.innerHTML=rows.map(row=>{
   const title='<h3>'+escapeText(row.student_name)+'</h3>';
   const count=Number.isInteger(row.absent_days)&&row.absent_days>=0&&row.absent_days<=30?row.absent_days:0;
   const missing=Number.isInteger(row.missing_online_homework)&&row.missing_online_homework>0?row.missing_online_homework:0;
   const evidence=(count||!missing?'<p class="muted">'+count+' absent '+(count===1?'date':'dates')+' in the last 30 days'+
    (date(row.latest_absence)?' · Most recent '+escapeText(date(row.latest_absence)):'')+'</p>':'')+
    (missing?'<p class="muted">No online submission recorded for '+missing+' overdue '+(missing===1?'assignment':'assignments')+' in the last 30 days.</p>':'');
   const allowed=Array.isArray(row.assignable_user_ids)?new Set(row.assignable_user_ids):null;
   const options=assignees.filter(a=>!allowed||allowed.has(a.user_id)).map(a=>option(a.user_id,a.name)).join('');
   const task=row.followup;
   const id=escapeText(row.student_id);
   const assignForm=row.can_assign&&options?'<form data-assign-student="'+id+'"><label for="staff-'+id+'">Assign to</label>'+
    '<div class="row"><select required id="staff-'+id+'" name="assignee">'+options+'</select>'+
    '<button type="submit" class="action">Assign follow-up</button></div></form>':'';
   const taskId=escapeText(task?.id);
   const details=validId(task?.id)?'<div class="card"><strong>'+ (task.status==='resolved'?'Completed':'Assigned')+'</strong>'+
    ' · '+escapeText(task.assignee)+(task.kind==='homework'?' · Online homework':task.kind==='mixed'?' · Attendance and online homework':'')+(task.status==='resolved'
     ?'<p>'+escapeText(task.outcome)+'</p>'
     :'<form data-resolve-task="'+taskId+'"><label for="note-'+taskId+'">Private staff outcome</label>'+
      '<textarea id="note-'+taskId+'" name="outcome" rows="3" maxlength="500" required placeholder="Briefly record what was agreed. Avoid unnecessary personal details."></textarea>'+
      '<div class="row"><button type="submit" class="action">Save and close follow-up</button></div></form>')+'</div>'
    :row.assigned_elsewhere?'<p class="muted">Already assigned.</p>':'';
   return '<article class="card stack">'+title+evidence+details+assignForm+'</article>';
  }).join('')+(rows.length?'':'<p class="empty">No attendance or online homework follow-ups for this class.</p>')+
   (offset>0||data?.has_more?prefix+(offset>0?'<button type="button" data-followup-page="back" class="quiet">Previous</button>':'')+
    (data?.has_more?'<button type="button" data-followup-page="next" class="quiet">Next</button>':'')+'</div>':'');
  announce(banner||((rows.length?rows.length+' shown on this page. ': '')+'Outcomes are only visible to authorized staff.'));
 };
 const show=async (banner='')=>{
  const version=++sequence, cls=chosen, start=offset;
  clear();
  if(!cls){announce('Choose a class to see follow-ups.');return;}
  announce('Loading follow-ups…');
  try{
   const data=await load(cls,start);
   if(current()&&version===sequence)render(data,banner);
  }catch(error){if(current()&&version===sequence)announce(errorText(error));}
 };
 picker.addEventListener('change',()=>{
  if(pending||!current())return;
  chosen=validId(picker.value)?picker.value:'';
  offset=0;void show();
 });
 results.addEventListener('click',event=>{
  const control=event.target.closest('button[data-followup-page]');
  if(!control||pending||!current())return;
  offset=Math.max(0,offset+(control.dataset.followupPage==='next'?30:-30));
  void show();
 });
 results.addEventListener('submit',async event=>{
  event.preventDefault();
  const form=event.target, student=form.dataset.assignStudent, task=form.dataset.resolveTask;
  if(!current()||pending||!validId(chosen)||!(validId(student)||validId(task)))return;
  const values=new FormData(form), assignee=values.get('assignee'), outcome=String(values.get('outcome')??'').trim();
  if(student&&!validId(assignee)){announce('Choose an assignee.');return;}
  if(task&&(!outcome||outcome.length>500)){announce('Enter a brief outcome (1–500 characters).');return;}
  const button=form.querySelector('button[type=submit]');
  pending=true;picker.disabled=true;if(button)button.disabled=true;
  announce('Saving…');
  try{
   if(student)await assign(chosen,student,assignee);
   else await resolve(task,outcome);
   if(current())await show(student?'Follow-up assigned.':'Outcome saved.');
  }catch(error){if(current())announce(errorText(error));}
  finally {pending=false;if(current()){picker.disabled=false;if(button&&button.isConnected)button.disabled=false;}}
 });
 try{
  const data=await listClasses();
  if(!current())return;
  const classes=(Array.isArray(data?.classes)?data.classes:[]).filter(c=>validId(c?.id));
  if(!classes.length){picker.innerHTML='<option>No linked classes</option>';announce('No classes are available in this workspace.');return;}
  picker.innerHTML='<option value="">Choose a class</option>'+classes.map(c=>option(c.id,c.academic_year?c.name+' · '+c.academic_year:c.name)).join('');
  picker.disabled=false;
  if(classes.length===1){picker.value=chosen=classes[0].id;await show();}
  else announce('Choose a class to see follow-ups.');
 }catch(error){if(current()){picker.innerHTML='<option>Classes unavailable</option>';announce(errorText(error));}}
}
