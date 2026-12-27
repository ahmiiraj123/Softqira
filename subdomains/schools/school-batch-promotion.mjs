const node=(parent,tag,text)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;parent.append(n);return n;};
export function selectionIds(students,checked){
 return students.filter(s=>checked.has(s.id)).map(s=>s.id);
}
export async function openBatchPromotion({host,active,call,complete,errorText}){
 const dialog=document.createElement('dialog');
 dialog.className='class-promotion-dialog';dialog.setAttribute('aria-label','Promote batch');
 host.append(dialog);
 dialog.addEventListener('close',()=>dialog.remove(),{once:true});
 dialog.showModal();
 const live=()=>active()&&dialog.open;
 node(dialog,'h2','Promote batch');
 node(dialog,'p','Move selected students to another class in this branch. Student IDs and recorded history are kept.');
 const state=node(dialog,'p','Loading the class roster…');state.setAttribute('role','status');
 const form=node(dialog,'form');
 const panel=node(form,'div');panel.className='stack';
 const actions=node(form,'div');actions.className='row';
 const submit=node(actions,'button','Promote selected students');submit.type='submit';submit.className='action';submit.disabled=true;
 const close=node(actions,'button','Cancel');close.type='button';close.className='quiet';
 let pending=false;
 close.addEventListener('click',()=>{if(!pending)dialog.close()});
 dialog.addEventListener('cancel',event=>{if(pending)event.preventDefault()});
 try{
  const preview=await call(null,null,null);if(!live())return;
  const {students,targets}=preview;
  if(!Array.isArray(students)||!Array.isArray(targets))throw Error();
  state.textContent='';
  if(!students.length||!targets.length){state.textContent=students.length?'Create a destination class in this branch first.':'No students in this class.';return;}
  const target=node(node(panel,'label','Destination class'),'select');target.required=true;
  node(target,'option','Choose a class').value='';
  for(const c of targets)node(target,'option',c.name+' · '+c.year).value=c.id;
  const controls=node(panel,'div');controls.className='row';
  const select=node(controls,'button','Select all');select.type='button';select.className='quiet';
  const clear=node(controls,'button','Clear selection');clear.type='button';clear.className='quiet';
  const list=node(panel,'div');list.className='stack';list.style.maxHeight='32vh';list.style.overflow='auto';
  const rows=students.map(s=>{
   const label=node(list,'label'), q=node(label,'input');q.type='checkbox';q.checked=true;
   node(label,'span',' '+s.name+' · '+s.number);return [s.id,q];
  });
  const ack=node(panel,'label'), review=node(ack,'input');review.type='checkbox';review.required=true;
  node(ack,'span',' I reviewed the students and understand their new class takes effect immediately.');
  const selected=()=>selectionIds(students,new Set(rows.filter(([,q])=>q.checked).map(([id])=>id)));
  const update=()=>{const count=selected().length;state.textContent=count+' of '+students.length+' students selected.';submit.disabled=pending||!count||!target.value||!review.checked;};
  function revise(){review.checked=false;update();}
  target.addEventListener('change',revise);list.addEventListener('change',revise);review.addEventListener('change',update);
  select.addEventListener('click',()=>{for(const [,q] of rows)q.checked=true;revise()});
  clear.addEventListener('click',()=>{for(const [,q] of rows)q.checked=false;revise()});
  update();
  form.addEventListener('submit',async event=>{
   event.preventDefault();
   if(!live()||pending||submit.disabled||!targets.some(c=>c.id===target.value))return;
   const ids=selected();pending=true;submit.disabled=true;close.disabled=true;
   for(const item of panel.querySelectorAll('input,select,button'))item.disabled=true;
   state.textContent='Promoting the selected students…';
   try{
    const result=await call(target.value,ids,students.map(s=>s.id));if(!live())return;
    if(!Number.isInteger(result?.moved)||result.moved!==ids.length)throw Error();
    dialog.close();complete(result.moved);
   }catch(error){
    if(!live())return;
    pending=false;close.disabled=false;
    if(error.code==='40001'){state.textContent=errorText(error);return;}
    for(const item of panel.querySelectorAll('input,select,button'))item.disabled=false;
    review.checked=false;submit.disabled=true;state.textContent=errorText(error);
   }
  });
 }catch(error){if(live())state.textContent=errorText(error);}
}
