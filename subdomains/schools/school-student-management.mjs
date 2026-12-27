// Administrative profile actions. The server authorizes and scopes every mutation.
export function mountStudentManagement(root,{profile,current,call,onMoved,onDeleted,errorText}){
 if(typeof onDeleted!=='function'||!current()||!profile?.id)return;
 const doc=root.ownerDocument;
 const el=(tag,text='',className='')=>{
  const n=doc.createElement(tag);n.textContent=text;if(className)n.className=className;return n;
 };
 const button=(label,style='quiet',type='button')=>{
  const n=el('button',label,style);n.type=type;return n;
 };
 const box=el('section','','card stack'),actions=el('div','','row');
 const move=button('Move class'),remove=button('Delete student');
 move.setAttribute('aria-haspopup','dialog');remove.setAttribute('aria-haspopup','dialog');
 actions.append(move,remove);box.append(el('h3','Manage enrolment'),actions);root.append(box);
 const params={p_student_id:profile.id};
 let openDialog=null;
 function message(error){
  if(error?.code==='40001')return 'This student’s enrolment changed. Refresh the profile before trying again.';
  if(error?.code==='23503')return 'This student has linked records or history and cannot be deleted.';
  return errorText(error);
 }
 async function show(action){
  if(!current()||openDialog)return;
  const moving=action==='move', trigger=moving?move:remove;
  const dialog=el('dialog','','platform-dialog');
  openDialog=dialog;
  dialog.setAttribute('aria-labelledby','student-management-title');
  const title=el('h2',moving?'Move class':'Delete student');
  title.id='student-management-title';
  const form=el('form','','stack'),description=el('p');
  const feedback=el('p','','muted');feedback.setAttribute('role','status');
  const footer=el('div','','row'),cancel=button('Cancel');
  const submit=button(moving?'Move student':'Delete permanently',moving?'action':'quiet','submit');
  let pending=false,loaded=false;
  submit.disabled=true;
  function live(){return current()&&openDialog===dialog&&dialog.open;}
  cancel.addEventListener('click',()=>{if(live()&&!pending)dialog.close();});
  dialog.addEventListener('cancel',event=>{if(pending)event.preventDefault();});
  dialog.addEventListener('close',()=>{
   dialog.remove();
   if(openDialog===dialog)openDialog=null;
   if(current())trigger.focus();
  },{once:true});
  footer.append(cancel,submit);form.append(description,footer,feedback);dialog.append(title,form);box.append(dialog);
  dialog.showModal();cancel.focus();
  description.textContent=moving?'Choose a different class for '+profile.display_name+'. Their previous records stay where they are.':'Permanently delete '+profile.display_name+'? Only unused student records can be deleted. This cannot be undone.';
  const knownClass=profile.class_id??null;
  let pick=null, allowed=new Map();
  feedback.textContent='Checking this student’s enrolment…';
  try{
   const context=await call('schools_manage_student_record',{...params,p_action:'context'});
   if(!live())return;
   if(!context||context.student_id!==profile.id||!Object.hasOwn(context,'class_id')||(context.class_id??null)!==knownClass)throw Object.assign(Error('Stale student'),{code:'40001'});
   feedback.textContent='';
   if(moving){
    if(!Array.isArray(context.classes))throw Error('Invalid class choices');
    allowed=new Map(context.classes.filter(c=>typeof c?.id==='string'&&c.id!==knownClass).map(c=>[c.id,c]));
    if(!allowed.size){feedback.textContent='There are no other classes in this student’s branch.';return;}
    const label=el('label','New class'),empty=el('option','Choose a class');
    pick=el('select');pick.name='student-class';pick.required=true;empty.value='';pick.append(empty);
    for(const [id,c] of allowed){
     const o=el('option',[c.name||'Class',c.academic_year].filter(Boolean).join(' · '));o.value=id;pick.append(o);
    }
    pick.value='';label.append(pick);form.insertBefore(label,footer);
    pick.addEventListener('change',()=>{submit.disabled=!allowed.has(pick.value);});
   }else{
    if(context.can_delete===false){feedback.textContent='This student has linked records or history and cannot be deleted.';return;}
    submit.disabled=false;
   }
   loaded=true;
  }catch(error){if(live())feedback.textContent=message(error);return;}
  form.addEventListener('submit',async event=>{
   event.preventDefault();
   const destination=pick?.value;
   if(!live()||!loaded||pending||submit.disabled||(moving&&!allowed.has(destination)))return;
   pending=submit.disabled=cancel.disabled=true;
   if(pick)pick.disabled=true;
   feedback.textContent=moving?'Moving student…':'Deleting student…';
   try{
    const result=await call('schools_manage_student_record',{...params,p_action:action,p_expected_class_id:knownClass,...(moving?{p_class_id:destination}:{})});
    if(!live())return;
    if(result?.student_id!==profile.id||(moving?result.class_id!==destination:result.deleted!==true))throw Error('Change not confirmed');
    dialog.close();
    if(moving)await onMoved(allowed.get(destination).name||'the selected class');
    else onDeleted();
   }catch(error){if(live())feedback.textContent=message(error);}
   finally{if(live()){pending=cancel.disabled=false;submit.disabled=moving&&!allowed.has(pick.value);if(pick)pick.disabled=false;}}
  });
 }
 move.addEventListener('click',()=>void show('move'));
 remove.addEventListener('click',()=>void show('delete'));
}
