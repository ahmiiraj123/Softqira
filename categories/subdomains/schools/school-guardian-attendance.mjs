import {mountStudentAttendanceCalendar} from './school-student-attendance-calendar.mjs?v=guardian-dialog-1';
const uuid=id=>typeof id==='string'&&/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id);
export function guardianAttendanceChildren(rows){
 if(!Array.isArray(rows))throw Error('Linked children could not be loaded.');
 const children=new Map();
 for(const row of rows)if(uuid(row?.id)&&!children.has(row.id)){
  const name=typeof row.display_name==='string'?row.display_name.trim():'';
  children.set(row.id,{id:row.id,display_name:name||'Linked student'});
 }
 return [...children.values()];
}
export async function mountGuardianAttendanceCalendar(root,{call,current=()=>true,errorText=()=> 'Try again.',mountCalendar=mountStudentAttendanceCalendar}){
 if(!current())return;
 const doc=root.ownerDocument;
 const node=(tag,text,cls)=>{const el=doc.createElement(tag);if(text!=null)el.textContent=text;if(cls)el.className=cls;return el;};
 const header=node('header',null,'card row'),label=node('label','Child'),picker=node('select'),status=node('p',null,'muted'),frame=node('section',null,'stack');
 frame.setAttribute('aria-label','Linked child attendance');
 status.setAttribute('role','status');header.hidden=true;label.append(picker);header.append(label);
 root.replaceChildren(header,status,frame);
 let sequence=0,children=[],chosen=null;
 const summary='schools_guardian_attendance_summary',day='schools_guardian_attendance_day';
 function error(error,fallback){
  status.textContent=fallback;
  if(error?.code!=='42501')status.textContent+=' '+errorText(error);
 }
 function retry(){
  const button=node('button','Refresh linked children','quiet');button.type='button';
  button.addEventListener('click',()=>void load());return button;
 }
 async function selectChild(id){
  if(!current()||!children.some(child=>child.id===id))return;
  const child=children.find(row=>row.id===id),revision=++sequence;
  const active=()=>current()&&sequence===revision;
  chosen=id;picker.value=id;
  status.textContent='Attendance for '+child.display_name;
  const calendar=node('div',null,'stack');
  frame.replaceChildren(calendar);
  try{await mountCalendar(calendar,{current:active,errorText,detailsDialog:true,rpc:async(method,args={})=>{
   if(!active())throw Error('Attendance view changed.');
   const target=method==='schools_my_attendance_summary'?summary:method==='schools_my_attendance_day'?day:null;
   if(!target)throw Error('Attendance request is not available.');
   const payload=target===summary?{p_student_id:id,p_anchor:args.p_anchor??null}:{p_student_id:id,p_day:args.p_day};
   try{
    const result=await call(target,payload);
    if(!active())throw Error('Attendance view changed.');
    return result;
   }catch(e){
    if(active()&&(e?.code==='42501'||e?.status===403)){
     sequence++;children=[];chosen=null;header.hidden=true;picker.replaceChildren();
     status.textContent='Attendance for this child is no longer available. Refresh the verified links.';
     frame.replaceChildren(retry());
    }
    throw e;
   }
  }});}catch(e){if(active()){error(e,'Could not load attendance.');frame.replaceChildren(retry());}}
 }
 async function load(){
  if(!current())return;
  const revision=++sequence;const active=()=>current()&&sequence===revision;
  header.hidden=true;status.textContent='Loading verified links…';frame.replaceChildren();
  try{
   const rows=await call('schools_guardian_attendance_children',{});
   if(!active())return;
   children=guardianAttendanceChildren(rows);
   if(!children.length){chosen=null;status.textContent='No verified child accounts are linked to this school.';return;}
   picker.replaceChildren(...children.map(child=>{const option=node('option',child.display_name);option.value=child.id;return option;}));
   header.hidden=children.length===1;
   await selectChild(children.some(child=>child.id===chosen)?chosen:children[0].id);
  }catch(e){
   if(!active())return;
   error(e,'Could not load verified links.');frame.replaceChildren(retry());
  }
 }
 picker.addEventListener('change',()=>void selectChild(picker.value));
 await load();
}
