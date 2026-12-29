import {guardianAttendanceChildren} from './school-guardian-attendance.mjs?v=1';
import {mountStudentLeave} from './school-student-leave.mjs?v=1';
const validId=id=>typeof id==='string'&&/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id);
export async function mountGuardianLeave(root,{call,current=()=>true,errorText=()=> 'Try again.',mountForm=mountStudentLeave}){
 if(!current())return;
 const doc=root.ownerDocument;
 const el=(tag,text,cls)=>{const e=doc.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;return e;};
 const chooser=el('section',null,'card stack'),choices=el('fieldset',null,'stack');
 const historyLabel=el('label','Leave history for '),picker=el('select'),notice=el('p',null,'muted'),frame=el('section',null,'stack');
 const selection=el('p',null,'muted'),summary=el('p',null,'muted');
 for(const live of [notice,selection,summary])live.setAttribute('role','status');
 chooser.hidden=true;historyLabel.append(picker);chooser.append(choices,selection,historyLabel,summary);
 frame.setAttribute('aria-label','Linked child leave requests');
 root.replaceChildren(chooser,notice,frame);
 let sequence=0,children=[],boxes=[],busy=false;
 const refresh=()=>{const b=el('button','Refresh linked children','quiet');b.type='button';b.addEventListener('click',()=>void loadChildren());return b;};
 const option=(value,label)=>{const o=el('option',label);o.value=value;return o;};
 const selected=()=>children.length===1?[children[0].id]:boxes.filter(b=>b.checked).map(b=>b.value).sort();
 function syncSelection(){
  const count=selected().length;
  selection.textContent=count?count+(count===1?' child selected.':' children selected. Each child gets a separate request.'):'Select at least one child before sending a request.';
 }
 function invalidate(){
  sequence++;children=[];boxes=[];chooser.hidden=true;choices.replaceChildren();picker.replaceChildren();
  selection.textContent=summary.textContent='';
  notice.textContent='Linked child leave access changed. Refresh to see your current links.';frame.replaceChildren(refresh());
 }
 async function open(childId){
  const child=children.find(c=>c.id===childId);
  if(!current()||busy||!child)return;
  const run=++sequence,active=()=>current()&&run===sequence;
  picker.value=childId;notice.textContent='Viewing leave history for '+child.display_name+'.';
  const container=el('div',null,'stack');frame.replaceChildren(container);
  // The date form is shared with Student Leave. Capture submit before its
  // handler so keyboard submit is also blocked until a child is selected.
  container.addEventListener('submit',e=>{
   if(active()&&!selected().length){e.preventDefault();e.stopImmediatePropagation();syncSelection();boxes[0]?.focus?.();}
  },true);
  try{
   await mountForm(container,{current:active,errorText,requestAllowed:true,reviewAllowed:false,rpc:async(method,args={})=>{
    if(!active())throw Error('Leave view changed.');
    const request=method==='schools_request_student_leave_range';
    if(method!=='schools_student_leave_workspace'&&!request)throw Error('Only requesting leave is available here.');
    if(request&&busy)throw Error('A leave request is already being sent.');
    const ids=request?selected():[];
    if(request&&(!ids.length||ids.length>20))throw Error('Select between one and twenty linked children.');
    if(request){busy=true;picker.disabled=true;for(const box of boxes)box.disabled=true;summary.textContent='';}
    try{
     if(!request){
      const value=await call('schools_guardian_leave_workspace',{p_student_id:childId});
      if(!active())throw Error('Leave view changed.');
      return {...value,can_request:true,can_review:false};
     }
     const submitted=await call('schools_request_guardian_leave_batch',{
      p_student_ids:ids,p_day:args.p_day,p_ends_on:args.p_ends_on,p_from_time:args.p_from_time??null,p_reason:args.p_reason??null
     });
     if(!active())throw Error('Leave view changed.');
     const results=submitted?.requests, actual=new Set(Array.isArray(results)?results.map(r=>r.student_id):[]);
     if(!Array.isArray(results)||results.length!==ids.length||actual.size!==ids.length||ids.some(id=>!actual.has(id))
       ||results.some(r=>!validId(r.id)||r.status!=='pending'))throw Error('The leave requests could not be confirmed. Refresh history before retrying.');
     summary.textContent=results.length===1?'One pending request was sent.':results.length+' separate pending requests were sent.';
     return submitted;
    }catch(error){
     if(active()&&(error?.code==='42501'||error?.status===403))invalidate();
     throw error;
    }finally{if(request){busy=false;picker.disabled=false;for(const box of boxes)box.disabled=false;syncSelection();}}
   }});
   if(active())syncSelection();
  }catch(e){if(active()){notice.textContent='Could not load leave requests. '+errorText(e);frame.replaceChildren(refresh());}}
 }
 async function loadChildren(){
  if(!current()||busy)return;
  const run=++sequence,active=()=>current()&&sequence===run;
  chooser.hidden=true;notice.textContent='Loading verified child links…';frame.replaceChildren();
  try{
   const rows=await call('schools_guardian_attendance_children',{});
   if(!active())return;
   children=guardianAttendanceChildren(rows);boxes=[];
   if(!children.length){notice.textContent='No verified child accounts are linked to this school.';return;}
   choices.replaceChildren(el('legend','Request leave for'));
   if(children.length===1)choices.append(el('strong',children[0].display_name));
   else for(const child of children){
    const entry=el('label'),box=el('input');box.type='checkbox';box.value=child.id;
    entry.append(box,el('span',' '+child.display_name));box.addEventListener('change',syncSelection);boxes.push(box);choices.append(entry);
   }
   picker.replaceChildren(...children.map(child=>option(child.id,child.display_name)));
   historyLabel.hidden=children.length===1;chooser.hidden=false;syncSelection();await open(children[0].id);
  }catch(e){if(active()){notice.textContent='Could not load verified links. '+errorText(e);frame.replaceChildren(refresh());}}
 }
 picker.addEventListener('change',()=>{if(current()&&!busy)void open(picker.value);});
 await loadChildren();
}
