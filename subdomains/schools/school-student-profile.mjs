import {mountStudentManagement} from './school-student-management.mjs?v=1';
import {mountStudentAccess} from './school-student-access.mjs?v=1';
const fields=[
 ['display_name','Student name','text',100],
 ['preferred_name','Preferred name','text',100],
 ['contact_email','Contact email','email',254],
 ['contact_phone','Contact phone','tel',40],
];
const genderChoices=[['','Not recorded'],['female','Female'],['male','Male'],['non_binary','Non-binary'],['another','Another gender'],['prefer_not_to_say','Prefer not to say']];
async function mountGender(root,{call,active,studentId,errorText}){
 const {el,button,nodeStatus}=ui(root);
 const params={p_student_id:studentId},heading=el('h3','Gender');
 const feedback=nodeStatus('Loading gender…');root.append(heading,feedback);
 try{
  const record=await call('schools_student_gender',params);if(!active())return;
  if(!record||!Object.hasOwn(record,'gender')||!genderChoices.some(([v])=>v===(record.gender??'')))throw Error('Invalid gender record');
  let saved=record.gender??'';
  const form=el('form','','student-gender-form'),wrap=el('label','Gender (optional)'),pick=el('select'),save=button('Save gender',true);
  pick.name='student-gender';
  for(const [value,caption] of genderChoices){const option=el('option',caption);option.value=value;pick.append(option);}
  pick.value=saved;wrap.append(pick);form.append(wrap,save);feedback.textContent='';
  form.addEventListener('submit',async event=>{
   event.preventDefault();if(!active()||save.disabled)return;
   const selected=pick.value;if(!genderChoices.some(([value])=>value===selected))return;
   if(selected===saved){feedback.textContent='No change to save.';return;}
   save.disabled=pick.disabled=true;feedback.textContent='Saving gender…';
   try{const result=await call('schools_set_student_gender',{...params,p_gender:selected||null});if(!active())return;
    if(!result||!Object.hasOwn(result,'gender')||(result.gender??'')!==selected)throw Error('Gender save unconfirmed');
    saved=selected;feedback.textContent='Gender saved.';
   }catch(error){if(active())feedback.textContent=errorText(error);}
   finally{if(active())save.disabled=pick.disabled=false;}
  });
  root.replaceChildren(heading,form,feedback);
 }catch(error){if(active())feedback.textContent=errorText(error);}
}
function ui(root){
 const d=root.ownerDocument??document;
 const el=(tag,text='',cls='')=>{const n=d.createElement(tag);n.textContent=text;if(cls)n.className=cls;return n;};
 const button=(label,submit=false)=>{
  const n=el('button',label,submit?'action':'quiet');
  n.type=submit?'submit':'button';return n;
 };
 const nodeStatus=(text='',error=false)=>{
  const n=el('p',text,error?'note warn':'muted');n.setAttribute('role',error?'alert':'status');return n;
 };
 return {el,button,nodeStatus};
}
function safeChanges(base,inputs){
 const changes={};
 for(const [key] of fields){
  if(!inputs[key])continue;
  const value=inputs[key].value.trim();
  if(value!==String(base[key]??''))changes[key]=value||null;
 }
 return changes;
}
function compare(el,changes,bases){
 const group=el('dl');
 for(const [key,label] of fields){
  if(!Object.hasOwn(changes??{},key))continue;
  const name=el('dt',label);
  const value=el('dd',bases?String(bases[key]??'Not recorded')+' → '+String(changes[key]??'Clear this field'):String(changes[key]??'Clear this field'));
  group.append(name,value);
 }
 return group;
}
export async function mountStudentProfile(root,{call,current,studentId=null,own=false,decorateAvatar=null,sendGuardian=null,onDeleted=null,errorText=()=>'Unable to load the student profile.'}){
 const {el,button,nodeStatus}=ui(root);
 const args=own?{}:{p_student_id:studentId};
 let generation=0;
 async function load(confirmation=''){
  const run=++generation;
  const active=()=>current()&&run===generation;
  if(!active())return;
  root.replaceChildren(nodeStatus('Loading student profile…'));
  let profile;
  try{profile=await call('schools_student_profile',args);}
  catch(error){if(active())root.replaceChildren(nodeStatus(errorText(error),true),retry());return;}
  if(!active())return;
  if(!profile?.id||(!own&&profile.id!==studentId)){root.replaceChildren(nodeStatus(own?'No student record is linked to your account. Ask your school administrator to link it.':'This student profile is unavailable.',true));return;}
  const info=el('div','','student-profile-layout stack');
  const header=el('section','','card student-profile-hero');
  const display=String(profile.display_name??'Student profile');
  const initials=display.trim().split(/\s+/u).filter(Boolean).slice(0,2).map(word=>[...word][0].toLocaleUpperCase()).join('')||'?';
  const avatar=el('span',initials,'student-profile-avatar');avatar.setAttribute('aria-hidden','true');if(own&&typeof decorateAvatar==='function')decorateAvatar(avatar);
  const identity=el('div');identity.append(el('p','Student profile','eyebrow'),el('h2',display));
  header.append(avatar,identity);info.append(header);
  const facts=el('section','','card student-profile-facts');
  facts.append(el('h3','Official details'),el('p','Contact details do not change sign-in credentials.','muted'));
  const identifiers=el('div','','student-profile-identifiers'), copyStatus=nodeStatus();
  for(const [label,value] of [['Student number',profile.student_number],['Student ID',profile.id]]){
   const block=el('div','','student-profile-row'),caption=el('label',label),copy=button('Copy '+label.toLowerCase()),input=el('input');
   input.type='text';input.readOnly=true;input.value=value??'';
   caption.append(input);block.append(caption,copy);
   copy.disabled=!value;
   copy.addEventListener('click',async()=>{
    if(!active()||!value)return;
    try{await navigator.clipboard.writeText(value);if(active())copyStatus.textContent=label+' copied.';}
    catch{if(active()){input.focus();input.select();copyStatus.textContent='Select and copy the '+label.toLowerCase()+' from this field.';}}
   });
   identifiers.append(block);
  }
  const official=el('dl','','student-profile-facts-grid');
  for(const [key,label] of fields){const cell=el('div');cell.append(el('dt',label),el('dd',String(profile[key]??'Not recorded')));official.append(cell);}
  facts.append(official,identifiers,copyStatus);info.append(facts);
  if(confirmation)info.append(nodeStatus(confirmation));
  const pending=profile.pending_request;
  if(own&&pending?.status!=='pending'&&['rejected','approved'].includes(profile.last_request?.status)){
   info.append(nodeStatus(profile.last_request.status==='approved'?'Your last request was approved. The official details above are current.':'Your last request was declined. You can request a correction again.'));
  }
  if(pending?.status==='pending'){
   const box=el('section','','student-profile-row');
   box.append(el('h3','Awaiting school approval'),el('p','The details above stay unchanged until the school approves this request.'),compare(el,pending.changes),retry());
   info.append(box);
  }
  if(!own||pending?.status!=='pending'){
   const form=el('form','','card form-grid student-profile-edit'),inputs={};
   form.append(el('h3',own?'Request a correction':'Edit student details','span'));
   for(const [key,label,type,max] of fields){
    const control=el('input'),wrap=el('label',label);
    control.name=key;control.type=type;control.maxLength=max;control.required=key==='display_name';
    control.value=profile[key]??'';wrap.append(control);form.append(wrap);inputs[key]=control;
   }
   const submit=button(own?'Submit changes for approval':'Save student details',true),feedback=nodeStatus();
   feedback.className='span muted';form.append(submit,feedback);
   form.addEventListener('submit',async e=>{
    e.preventDefault();if(!active()||submit.disabled)return;
    const changes=safeChanges(profile,inputs);
    if(Object.hasOwn(changes,'display_name')&&!changes.display_name){feedback.textContent='Enter a student name.';return;}
    if(!Object.keys(changes).length){feedback.textContent='No details have changed.';return;}
    if(typeof profile.revision!=='string'||!profile.revision){feedback.textContent='The profile could not be verified. Refresh it before submitting.';return;}
    submit.disabled=true;feedback.textContent='Saving…';
    try{
     await call(own?'schools_request_student_profile_change':'schools_update_student_profile',{p_student_id:profile.id,p_revision:profile.revision,p_changes:changes});
     if(active())await load(own?'Request submitted. Your official details have not changed.':'Student details saved.');
    }catch(error){if(active())feedback.textContent=error?.code==='40001'?'The school changed this profile while it was open. Refresh and review the current details before submitting again.':errorText(error);}
    finally{if(active())submit.disabled=false;}
   });
   info.append(form);
  }
  const gender=own?null:el('section','','card student-profile-gender');
  if(gender)info.append(gender);
  if(!own&&onDeleted)mountStudentManagement(info,{profile,current:active,call,onDeleted,errorText,onMoved:name=>load('Student moved to '+name+'.')});
  root.replaceChildren(info);
  if(gender&&active())void mountGender(gender,{call,active,studentId:profile.id,errorText});
  if(!own&&active())mountStudentAccess(info,{studentId:profile.id,call,current:active,sendGuardian,errorText});
 }
 function retry(){const n=button('Refresh student profile');n.addEventListener('click',()=>void load());return n;}
 return load();
}
export async function mountStudentProfileRequests(root,{call,current,errorText=()=>'Unable to load student profile requests.'}){
 const {el,button,nodeStatus}=ui(root);
 const pageSize=20;
 let offset=0,generation=0;
 async function load(confirmation=''){
  const run=++generation,active=()=>current()&&run===generation;
  if(!active())return;
  root.replaceChildren(nodeStatus('Loading pending profile requests…'));
  let records;
  try{records=await call('schools_student_profile_requests',{p_limit:pageSize+1,p_offset:offset});if(!Array.isArray(records))throw Error('Invalid list');}
  catch(error){if(active())root.replaceChildren(nodeStatus(errorText(error),true),refresh());return;}
  if(!active())return;
  if(!records.length&&offset>0){offset-=pageSize;return load(confirmation);}
  const pane=el('div','','stack');
  pane.append(el('h2','Pending student profile requests'),refresh());
  if(confirmation)pane.append(nodeStatus(confirmation));
  if(!records.length)pane.append(el('p','No pending student profile requests.'));
  for(const item of records.slice(0,pageSize)){
   if(item.status!=='pending')continue;
   const card=el('article','','card student-profile-row');
   card.append(el('h3',item.display_name??'Student'),el('p',item.student_number??'','muted'),compare(el,item.changes,item.base_values??{}));
   const actions=el('form','','row'),approve=button('Approve changes',true),decline=button('Decline changes',true),feedback=nodeStatus();
   approve.value='approve';decline.value='reject';actions.append(approve,decline,feedback);
   actions.addEventListener('submit',async e=>{
    e.preventDefault();
    const decision=e.submitter?.value;
    if(!active()||approve.disabled||!['approve','reject'].includes(decision))return;
    approve.disabled=decline.disabled=true;feedback.textContent='Saving decision…';
    try{
     await call('schools_review_student_profile_change',{p_request_id:item.id,p_decision:decision});
     if(active())await load(decision==='approve'?'Request approved. Official student details updated.':'Request declined. Official student details unchanged.');
    }catch(error){if(active())feedback.textContent=error?.code==='40001'?'The official details changed after this request. Decline it and ask the student to review the current details and submit again.':errorText(error);}
    finally{if(active())approve.disabled=decline.disabled=false;}
   });
   card.append(actions);pane.append(card);
  }
  const pages=el('div','','row');
  if(offset>0){const prev=button('Previous');prev.addEventListener('click',()=>{offset-=pageSize;void load();});pages.append(prev);}
  if(records.length>pageSize){const next=button('Next');next.addEventListener('click',()=>{offset+=pageSize;void load();});pages.append(next);}
  pane.append(pages);root.replaceChildren(pane);
 }
 function refresh(){const n=button('Refresh requests');n.addEventListener('click',()=>{offset=0;void load();});return n;}
 return load();
}

