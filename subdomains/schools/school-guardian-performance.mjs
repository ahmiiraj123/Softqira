import {guardianAttendanceChildren} from './school-guardian-attendance.mjs?v=1';
import {mountStudentAttendanceRate} from './school-student-attendance-rate.mjs?v=2';
import {mountStudentPerformance} from './school-student-performance.mjs?v=unified-1';

export async function mountGuardianPerformance(root,{
 call,current=()=>true,errorText=()=> 'Try again.',
 mountResults=mountStudentPerformance,mountAttendance=mountStudentAttendanceRate
}){
 if(!current())return;
 const doc=root.ownerDocument;
 const node=(tag,text,cls)=>{const el=doc.createElement(tag);if(text!=null)el.textContent=text;if(cls)el.className=cls;return el;};
 const controls=node('header',null,'card row'),label=node('label','Child'),picker=node('select'),
  status=node('p','Loading verified links…','muted'),frame=node('section',null,'stack');
 picker.setAttribute('aria-label','Child');label.append(picker);controls.append(label);controls.hidden=true;
 status.setAttribute('role','status');frame.setAttribute('aria-label','Linked child performance');
 root.replaceChildren(controls,status,frame);
 let sequence=0,children=[];
 const option=(id,name)=>{const el=node('option',name);el.value=id;return el;};
 const retry=()=>{
  const btn=node('button','Refresh linked children','quiet');btn.type='button';
  btn.addEventListener('click',()=>void load());return btn;
 };
 function reset(){
  children=[];controls.hidden=true;picker.replaceChildren();frame.replaceChildren();
 }
 function denied(){
  sequence++;reset();
  status.textContent='This child’s performance is no longer available. Refresh the verified links.';
  frame.append(retry());
 }
 async function pick(id){
  if(!current())return;
  const child=children.find(c=>c.id===id);
  if(!child){
   sequence++;frame.replaceChildren();status.textContent='Choose a child to view their performance.';return;
  }
  const revision=++sequence,active=()=>current()&&revision===sequence;
  picker.value=id;status.textContent='Performance for '+child.display_name;
  const results=node('section',null,'stack'),attendance=node('section',null,'stack');
  frame.replaceChildren(results,attendance);
  const bound=async(method,args={})=>{
   if(!active())throw Error('Performance view changed.');
   const result=method==='schools_assessment_performance';
   if(!result&&method!=='schools_my_attendance_summary')throw Error('Performance request is not available.');
   try{
    const payload={p_student_id:id,...(result?
     {p_limit:args.p_limit,p_offset:args.p_offset}:
     {p_period:args.p_period,p_anchor:args.p_anchor??null})};
    const value=await call(result?'schools_guardian_assessment_performance':'schools_guardian_performance_attendance',payload);
    if(!active())throw Error('Performance view changed.');
    return value;
   }catch(e){
    if(active()&&(e?.code==='42501'||e?.status===403))denied();
    throw e;
   }
  };
  const error=e=>errorText(e)||'Could not load child performance.';
  try{
   await Promise.all([
    mountResults(results,{current:active,studentId:id,errorText:error,call:bound}),
    mountAttendance(attendance,{current:active,errorText:error,call:bound})
   ]);
  }catch(e){
   if(active()){status.textContent='Could not load child performance. '+error(e);frame.replaceChildren(retry());}
  }
 }
 async function load(){
  if(!current())return;
  const revision=++sequence,active=()=>current()&&revision===sequence;
  reset();status.textContent='Loading verified links…';
  try{
   const rows=await call('schools_guardian_attendance_children',{});
   if(!active())return;
   children=guardianAttendanceChildren(rows);
   if(!children.length){status.textContent='No verified child accounts are linked to this school.';return;}
   if(children.length===1){await pick(children[0].id);return;}
   picker.replaceChildren(option('','Choose a child'),...children.map(c=>option(c.id,c.display_name)));
   picker.value='';controls.hidden=false;status.textContent='Choose a child to view their performance.';
  }catch(e){
   if(active()){status.textContent='Could not load verified links. '+errorText(e);frame.replaceChildren(retry());}
  }
 }
 picker.addEventListener('change',()=>pick(picker.value));
 await load();
}
