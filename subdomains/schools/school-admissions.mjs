export const STAGES={enquiry:'Inquiry',applied:'Applied',interview:'Interview',accepted:'Accepted',rejected:'Rejected',enrolled:'Enrolled'};
const transitions={enquiry:['applied','rejected'],applied:['interview','accepted','rejected'],interview:['accepted','rejected'],accepted:['rejected']};
const UUID=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
export const isId=v=>typeof v==='string'&&UUID.test(v);
export function nextStages(stage,manager){return (transitions[stage]??[]).filter(x=>manager||!['accepted','rejected'].includes(x))}
export function studentEmail(details){
 const e=String(details?.applicant_email??'').trim(), g=String(details?.guardian_email??'').trim();
 return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)&&e.toLowerCase()!==g.toLowerCase()?e:'';
}
const add=(p,t,label)=>{const n=document.createElement(t);if(label!==undefined)n.textContent=String(label);p.append(n);return n};
const button=(p,label,fn,type='quiet')=>{const b=add(p,'button',label);b.type='button';b.className=type;b.addEventListener('click',fn);return b};
const info=(p,label)=>{const e=add(p,'p',label);e.className='muted';e.setAttribute('role','status');return e};
const option=(s,id,label)=>{const o=add(s,'option',label);o.value=id};
const labeled=(p,label,t)=>{const l=add(p,'label',label);return add(l,t)};
const displayStage=stage=>STAGES[stage]??'Unknown';
const pipeline=['enquiry','applied','interview','accepted','enrolled'];
function stagePath(parent,stage){
 const track=add(parent,'ol');track.className='admission-pipeline';
 track.setAttribute('aria-label','Admission stages');
 for(const key of stage==='rejected'?[...pipeline.slice(0,4),'rejected']:pipeline){
  const item=add(track,'li',displayStage(key));if(key===stage)item.setAttribute('aria-current','step');
 }
 return track;
}
const textField=(p,label,kind,value,max,required=false)=>{
 const i=labeled(p,label,kind==='textarea'?'textarea':'input');
 if(kind!=='textarea')i.type=kind;
 i.value=value??'';i.maxLength=max;i.required=required;i.autocomplete='off';if(kind==='textarea')i.rows=4;
 return i;
};
export function resultCardLabel(name){
 const m=/^(Grade|Year|Class)\s+(\d{1,2})(?:\b|$)/i.exec(String(name??'').trim());
 return m&&Number(m[2])>=2&&Number(m[2])<=14?(m[1].toLowerCase()==='year'?'Year':'Grade')+' '+(Number(m[2])-1)+' result card':'Previous grade result card';
}
const date=v=>{const n=new Date(v);return Number.isFinite(+n)?n.toLocaleDateString():'—'};
const contactFields=[['Applicant phone','tel','applicant_phone',40],['Applicant email','email','applicant_email',254],
 ['Parent or guardian name','text','guardian_name',120],['Parent or guardian phone','tel','guardian_phone',40],
 ['Parent or guardian email','email','guardian_email',254]];
export function mountAdmissions(root,{rpc,readClasses,branches,manager,owner,active,errorText,requestInvite,resultCard,openStudent,branchId=null}){
 let viewEpoch=0,disposed=false;
 const selectedBranch=isId(branchId)?branchId:null;
 const shownBranches=selectedBranch?branches.filter(b=>b.id===selectedBranch):branches;
 const size=25, can=()=>!disposed&&active()&&root.isConnected;
 root.replaceChildren();root.className='stack';
 const top=add(root,'section');top.className='card';
 const bar=add(top,'div');bar.className='row between';
 add(bar,'h2','Admissions');
 const newButton=button(bar,'New admission',()=>editor(null),'action');
 newButton.disabled=!shownBranches.length;
 const notice=info(top,shownBranches.length?'':'This branch is unavailable, or no school branches are configured.');
 add(top,'h3','Incoming applications');
 const incoming={root:add(top,'div'),offset:0,status:'pending',stage:null,epoch:0};
 add(top,'h3','Accepted · ready to enrol');
 const ready={root:add(top,'div'),offset:0,status:null,stage:'accepted',epoch:0};
 const history=add(root,'section');history.className='card';
 add(history,'h2','Admission history');
 const filterField=labeled(history,'History status','select');
 for(const [key,label] of [['','All'],...Object.entries(STAGES)])option(filterField,key,label);
 const historyList={root:add(history,'div'),offset:0,status:null,stage:null,epoch:0};
 const panel=add(root,'dialog');panel.className='platform-dialog admission-dialog';
 panel.setAttribute('aria-labelledby','admission-stage-heading');
 let dirty=false;
 panel.addEventListener('cancel',e=>{e.preventDefault();requestClose()});
 function show(){if(!panel.open)panel.showModal();}
 function requestClose(){
  if(!dirty){close();return}
  if(allConfirm)return;
  allConfirm=add(panel,'section');allConfirm.className='card';
  add(allConfirm,'p','Discard unsaved application changes?');
  button(allConfirm,'Keep editing',()=>{allConfirm.remove();allConfirm=null}).focus();
  button(allConfirm,'Discard changes',close);
 }
 let allConfirm=null;
 filterField.addEventListener('change',()=>{historyList.stage=filterField.value||null;historyList.offset=0;void list(historyList)});
 function close(){viewEpoch++;dirty=false;allConfirm=null;if(panel.open)panel.close();panel.replaceChildren();}
 async function list(view){
  if(!can())return;
  const generation=++view.epoch,results=view.root;results.replaceChildren();info(results,'Loading applications…');
  try{
   const rows=await rpc('schools_admissions_list',{p_limit:size+1,p_offset:view.offset,p_status:view.status,p_stage:view.stage,p_branch_id:selectedBranch});
   if(!can()||generation!==view.epoch)return;
   if(!Array.isArray(rows))throw Error();
   results.replaceChildren();
   if(!rows.length)info(results,view===ready?'No accepted applicants are waiting to enrol.':'No applications in this view.');
   else{
    const grid=add(results,'div');grid.className='lookup-results';
    for(const r of rows.slice(0,size)){
     if(!isId(r.id)||(selectedBranch&&r.branch_id!==selectedBranch))continue;
     const row=add(grid,'article');row.className='admission-record';
     const topLine=add(row,'div');topLine.className='row between';
     const a=add(topLine,'div');add(a,'strong',r.applicant_name??'Unnamed applicant');
     const branch=branches.find(b=>b.id===r.branch_id);
     let text=[branch?.name??'Branch unavailable',r.intended_class_name,date(r.created_at)].filter(Boolean).join(' · ');
     if(r.student_number)text+=' · '+r.student_number;
     info(a,text);
     const actions=add(topLine,'div');actions.className='row';
     const stage=add(actions,'strong',displayStage(r.stage));stage.className='badge admission-current-stage';
     const readyToEnrol=r.stage==='accepted'&&manager;
     button(actions,readyToEnrol?'Enrol':r.stage==='enrolled'?'Admission record':'Review application',()=>{void open(r.id,readyToEnrol)},readyToEnrol?'action':'quiet');
     stagePath(row,r.stage);
    }
   }
   if(view.offset||rows.length>size){
    const pager=add(results,'div');pager.className='row';
    if(view.offset)button(pager,'Previous',()=>{view.offset=Math.max(0,view.offset-size);void list(view)});
    if(rows.length>size)button(pager,'Next',()=>{view.offset+=size;void list(view)});
   }
  }catch(e){if(can()&&generation===view.epoch){results.replaceChildren();info(results,'Could not load admissions. '+errorText(e));button(results,'Retry',()=>void list(view))}}
 }
 function refreshLists(){void list(incoming);void list(ready);void list(historyList);}
 async function open(id,showEnrol=false){
  const run=++viewEpoch;panel.replaceChildren();show();info(panel,'Loading private application…');
  try{
   const row=await rpc('schools_admission_details',{p_admission_id:id});
   if(can()&&run===viewEpoch&&row?.id===id&&(!selectedBranch||row.branch_id===selectedBranch))editor(row,'',showEnrol);else if(can()&&run===viewEpoch)throw Error();
  }catch(e){if(can()&&run===viewEpoch){panel.replaceChildren();info(panel,'Could not open this application. '+errorText(e));button(panel,'Close',close)}}
 }
 function editor(row,good='',showEnrol=false){
  if(!can())return;
  const run=++viewEpoch;dirty=false;allConfirm=null;panel.replaceChildren();show();
  const current=()=>can()&&run===viewEpoch;
  const line=add(panel,'div');line.className='row between';
  const heading=add(line,'h2',row?row.applicant_name:'New admission');heading.id='admission-stage-heading';heading.tabIndex=-1;heading.focus();
  button(line,'Close',requestClose);
  const status=info(panel,good);
  const details=row?.details??{};
  const stage=row?.stage??'enquiry', locked=['enrolled','rejected'].includes(stage)||(stage==='accepted'&&!manager);
  const intended=row?.intended_class_id??details.intended_class_id;
  if(row){
   info(panel,'Current stage: '+displayStage(stage));
   stagePath(panel,stage);
  }
  if(row&&manager&&stage==='accepted'&&showEnrol){
   if(row.intended_class_name)info(panel,'Applied for '+row.intended_class_name);
   mountEnrol(panel,row,current);
   button(panel,'Review full application',()=>editor(row));
   return;
  }
  if(row&&!locked)mountStageChange(panel,row,current);
  if(locked){
   info(panel,displayStage(stage)+(row?.student_number?' · '+row.student_number:''));
   if(row?.intended_class_name)info(panel,'Applied for '+row.intended_class_name);
   for(const [label,,key] of contactFields)if(details[key]){add(panel,'strong',label);add(panel,'p',details[key])}
   if(manager)for(const [label,key] of [['Previous school','previous_school'],['Previous grade','previous_grade'],['Previous academic year','previous_academic_year'],['Previous result summary','previous_result_summary'],['Admissions history','history_notes']])if(details[key]){add(panel,'strong',label);add(panel,'p',details[key])}
   if(row&&owner)mountResult(panel,row,current,resultCard,resultCardLabel(row.intended_class_name));
  }else{
   const form=add(panel,'form');form.className='admission-wizard';form.noValidate=true;
   form.addEventListener('input',()=>{dirty=true});
   form.addEventListener('change',()=>{dirty=true});
   const progress=info(form,'');const steps=[];
   const makeStep=label=>{const node=add(form,'section');node.className='form-grid';const title=add(node,'h3',label);title.className='span';title.tabIndex=-1;steps.push({node,title,fields:[]});return node;};
   const destination=makeStep('Class and branch');
   const branch=labeled(destination,'Branch','select');branch.required=true;
   option(branch,'','Choose a branch');
   for(const b of shownBranches)option(branch,b.id,b.name);
   branch.value=selectedBranch??row?.branch_id??(shownBranches.length===1?shownBranches[0].id:'');
   if(selectedBranch)branch.disabled=true;
   const cls=labeled(destination,'Class applying for','select');cls.required=true;
   const classStatus=info(destination,'');
   const chosen=labeled(destination,'Stage','select');
   for(const k of row?[stage]:['enquiry','applied'])option(chosen,k,displayStage(k));
   chosen.value=stage;
   if(row)chosen.disabled=true;
   steps[0].fields=[branch,cls,...(row?[]:[chosen])];
   const people=makeStep('Student and guardian');
   const name=textField(people,'Applicant name','text',row?.applicant_name,100,true);
   const fields=contactFields.map(([label,kind,key,max])=>[key,textField(people,label,kind,details[key],max)]);
   steps[1].fields=[name,...fields.map(x=>x[1])];
   const prior=makeStep('Previous education and results');
   const resultLabel=info(prior,'Choose a class to see the suggested result card.');
   let resultTitle='Previous grade result card', resultHeading=null;
   if(manager){
    const school=textField(prior,'Previous school','text',details.previous_school,120);
    const grade=textField(prior,'Previous grade','text',details.previous_grade,40);
    const summary=textField(prior,'Previous result summary (optional)','textarea',details.previous_result_summary,400);
    summary.placeholder='e.g. Grade 7 passed, 78%';
    const notes=textField(prior,'Admissions history notes (education only)','textarea',details.history_notes,1000);
    const education=[['previous_school',school],['previous_grade',grade],['previous_result_summary',summary],['history_notes',notes]];
    fields.push(...education);steps[2].fields=education.map(row=>row[1]);
    info(prior,'Record only known education details. Do not add medical, safeguarding or identity documents.');
    if(row)resultHeading=mountResult(prior,row,current,resultCard,resultTitle);
    else info(prior,'Save the application first to see whether a private result PDF can be attached.');
   }else info(prior,'A school manager can record educational history and attach the private result card after the application has been saved.');
   const nav=add(form,'div');nav.className='row admission-step-nav';
   const back=button(nav,'Back',()=>jump(step-1));
   const next=button(nav,'Next',()=>{if(valid(step))jump(step+1)},'action');
   const save=add(nav,'button',row?'Save changes':'Create admission');save.type='submit';save.className='action';
   let step=0, lookup=0, available=[];
   function updateLabel(){
    const target=available.find(c=>c.id===cls.value);
    resultTitle=resultCardLabel(target?.name??row?.intended_class_name);
    if(resultHeading)resultHeading.textContent=resultTitle+' PDF';
    resultLabel.textContent=target&&resultTitle!=='Previous grade result card'?'For '+target.name+', ask for the '+resultTitle+'. Record the student’s actual previous grade if different.':'Enter the previous grade and attach a previous result card only if the student has one. First-time pupils do not need one.';
   }
   async function loadClasses(preset=''){
    const query=++lookup, branchId=branch.value;available=[];
    cls.replaceChildren();option(cls,'','Choose a branch first');cls.disabled=true;classStatus.textContent='';updateLabel();
    if(!isId(branchId)||!shownBranches.some(b=>b.id===branchId))return;
    classStatus.textContent='Loading classes…';
    try{
     const options=await readClasses(branchId);
     if(!current()||query!==lookup||branch.value!==branchId)return;
     if(!Array.isArray(options))throw Error();
     available=options.filter(c=>isId(c.id)&&c.branch_id===branchId);
     cls.replaceChildren();option(cls,'','Choose a class');
     for(const c of available)option(cls,c.id,c.name+(c.academic_year?' · '+c.academic_year:''));
     cls.disabled=false;cls.value=available.some(c=>c.id===preset)?preset:'';
     classStatus.textContent=available.length?'':'No classes in this branch. Add a class before saving a new application.';
     updateLabel();
    }catch(e){if(current()&&query===lookup){classStatus.textContent='Unable to load classes. '+errorText(e);cls.disabled=false;}}
   }
   branch.addEventListener('change',()=>{void loadClasses()});
   cls.addEventListener('change',updateLabel);
   function valid(n){
    if(n===0&&(!available.some(c=>c.id===cls.value&&c.branch_id===branch.value))){
     status.textContent='Choose a class in the selected branch before continuing.';cls.focus();return false;
    }
    for(const f of steps[n].fields)if(f.reportValidity&&!f.reportValidity())return false;
    if(n===1&&!name.value.trim()){status.textContent='Enter the applicant name.';name.focus();return false;}
    return true;
   }
   function jump(n,focus=true){
    step=Math.max(0,Math.min(steps.length-1,n));
    for(const [i,s] of steps.entries())s.node.hidden=i!==step;
    progress.textContent='Step '+(step+1)+' of '+steps.length+': '+steps[step].title.textContent;
    back.hidden=step===0;next.hidden=step===steps.length-1;save.hidden=!next.hidden;
    if(focus)steps[step].title.focus();
   }
   jump(good?2:0,false);void loadClasses(intended??'');
   form.addEventListener('submit',async e=>{
    e.preventDefault();if(!current()||save.disabled)return;
    if(step!==steps.length-1){if(valid(step))jump(step+1);return;}
    for(let i=0;i<steps.length;i++){
     const candidates=steps[i].fields;
     if((i===0&&!available.some(c=>c.id===cls.value&&c.branch_id===branch.value))||(i===1&&!name.value.trim())||candidates.some(x=>x.checkValidity&&!x.checkValidity())){jump(i);valid(i);return;}
    }
    save.disabled=true;status.textContent='Saving application…';
    try{
     const saved=await rpc('schools_save_admission_details',{p_branch_id:branch.value,p_applicant_name:name.value.trim(),p_stage:chosen.value,
      p_admission_id:row?.id??null,p_revision:row?.revision??null,p_details:{...Object.fromEntries(fields.map(([k,n])=>[k,n.value.trim()||null])),intended_class_id:cls.value}});
     if(current()){if(!isId(saved?.id))throw Error();editor(saved,row?'Changes saved.':'Application created. You can now attach a private result PDF if available.');refreshLists()}
    }catch(e){if(current()){status.textContent='Changes not saved. '+errorText(e);save.disabled=false}}
   });
  }
  if(manager&&stage==='accepted'&&row)mountEnrol(panel,row,current);
  if(stage==='enrolled'&&row){
   if(openStudent&&isId(row.student_id))button(panel,'Open in Students',()=>{if(current())openStudent(row.student_id,row.student_number);},'action');
   mountInvite(panel,row,current);
  }
 }
 function mountStageChange(parent,row,current){
  const stages=nextStages(row.stage,manager);
  if(!stages.length)return;
  const form=add(parent,'form');form.className='row admission-stage-action';
  const step=labeled(form,'Change stage','select');step.required=true;
  option(step,'','Choose next stage');for(const next of stages)option(step,next,displayStage(next));
  if(stages.includes('interview'))step.value='interview';else if(stages.length===2&&stages.includes('applied'))step.value='applied';
  const save=add(form,'button','Save stage');save.type='submit';save.className='action';
  const message=info(form,'');
  form.addEventListener('submit',async event=>{
   event.preventDefault();if(!current()||save.disabled||!stages.includes(step.value))return;
   if(dirty){message.textContent='Save or discard your application edits before changing the stage.';return;}
   save.disabled=true;const next=step.value;message.textContent='Saving stage…';
   try{
    const saved=await rpc('schools_save_admission_details',{p_branch_id:row.branch_id,p_applicant_name:row.applicant_name,p_stage:next,p_admission_id:row.id,p_revision:row.revision,p_details:{}});
    if(current()){if(saved?.id!==row.id||saved.stage!==next)throw Error();editor(saved,'Stage updated to '+displayStage(next)+'.',next==='accepted');refreshLists();}
   }catch(e){if(current()){message.textContent='Stage not updated. '+errorText(e);save.disabled=false;}}
  });
 }
 function mountEnrol(parent,row,current){
  const block=add(parent,'section');add(block,'h3','Enrol accepted applicant');
  info(block,'The class must belong to the application branch. The student number is generated automatically.');
  const form=add(block,'form');form.className='form-grid';
  const intended=row.intended_class_id??row.details?.intended_class_id;
  const cls=labeled(form,'Class in the selected branch','select');cls.required=true;option(cls,'','Loading classes…');
  const explicit=studentEmail(row.details);
  let check=null;
  if(explicit){
   const label=add(form,'label');
   check=add(label,'input');check.type='checkbox';
   add(label,'span','Confirm '+explicit+' belongs to the student and may be used for their future login invitation.');
  }else info(form,'No distinct student email is available. You can still enrol. The owner can add the student’s own email before inviting them.');
  const enroll=add(form,'button','Enrol student');enroll.type='submit';enroll.className='action';enroll.disabled=true;
  const state=info(block,'');
  void (async()=>{
   try{
    const classes=await readClasses(row.branch_id);if(!current())return;
    cls.replaceChildren();option(cls,'','Select a class');
    for(const c of classes)if(isId(c.id)&&c.branch_id===row.branch_id&&(!intended||c.id===intended))option(cls,c.id,c.name+(c.academic_year?' · '+c.academic_year:''));
    if(intended){cls.value=intended;cls.disabled=true;}
    enroll.disabled=cls.children.length<2;
    if(enroll.disabled)state.textContent='No classes found for this branch. Create a class in this branch first.';
   }catch(e){if(current())state.textContent='Unable to load classes. '+errorText(e)}
  })();
  form.addEventListener('submit',async e=>{
   e.preventDefault();if(!current()||enroll.disabled||!isId(cls.value))return;
   enroll.disabled=true;state.textContent='Enrolling student…';
   try{
    const enrolled=await rpc('schools_enrol_admission_record',{p_admission_id:row.id,p_class_id:intended?null:cls.value,p_revision:row.revision,p_student_email_confirmed:check?.checked===true});
    if(current()){
     if(!isId(enrolled?.student_id)||!enrolled?.student_number)throw Error();
     if(openStudent){openStudent(enrolled.student_id,enrolled.student_number);return;}
     editor(enrolled,'Enrolled. Student number: '+enrolled.student_number+'. No invitation was sent.');refreshLists();
    }
   }catch(e){if(current()){state.textContent='Not enrolled. '+errorText(e);enroll.disabled=false}}
  });
 }
 function mountInvite(parent,row,current){
  const block=add(parent,'section');
  add(block,'h3','Student login');
  if(!isId(row.student_id)){info(block,'This historical enrolment has no application link. Manage any student login from the Students section.');return}
  if(row.student_has_account){info(block,'The student has a linked account.');return}
  if(!owner){info(block,'The school owner can invite the student after their own email is confirmed.');return}
  if(!row.student_login_email){info(block,'Set the student’s own email in their student profile before sending an invitation. A guardian is not invited from this application.');return}
  if(!requestInvite){info(block,'Email invitations are not available here yet. No login was created or sent.');return}
  info(block,'This sends an invitation to '+row.student_login_email+' so the student can set up or link their own login. It does not create a password for them.');
  const status=info(block,'');
  const send=button(block,'Request student invitation',async()=>{
   if(!current()||send.disabled)return;
   send.disabled=true;status.textContent='Requesting invitation…';
   try{
    const res=await requestInvite({kind:'student',student_id:row.student_id,email:row.student_login_email});
    if(current()){if(res?.status!=='invite_requested')throw Error();status.textContent='Invitation accepted for sending. Email delivery has not been verified.'}
   }catch(e){if(current()){status.textContent='Invitation not confirmed. '+errorText(e);send.disabled=false}}
  });
 }
 refreshLists();return ()=>{disposed=true;incoming.epoch++;ready.epoch++;historyList.epoch++;close();root.replaceChildren()};
}

function mountResult(parent,row,current,transfer,label){
 const block=add(parent,'section');block.className='span card';
 const heading=add(block,'h3',label+' PDF');
 const feedback=info(block,'');
 const controls=add(block,'div');
 if(!transfer){feedback.textContent='Private PDF upload and viewing are unavailable on this site.';return heading;}
 const errorMessage=e=>{
  if(e?.status===403)return 'You do not have access to this application’s result card.';
  if(e?.status===409)return 'This application already has a result card. It cannot be replaced here.';
  if(e?.status===413)return 'Choose a PDF no larger than 5 MB.';
  if(e?.status===503)return 'Private PDF transfer is unavailable. The application remains saved; no upload was confirmed.';
  return 'The result card action could not be confirmed.';
 };
 const draw=async()=>{
  feedback.textContent='Checking private PDF availability…';controls.replaceChildren();
  try{
   const status=await transfer('status',row.id);if(!current())return;
   if(status?.enabled!==true){
    feedback.textContent='Private PDF transfer is not enabled. No file was uploaded.';return;
   }
   if(status.stored===true){
    feedback.textContent='A private result card is attached.';
    const view=button(controls,'Download private PDF',async()=>{
     if(!current()||view.disabled)return;
     view.disabled=true;feedback.textContent='Preparing a private link…';
     try{
      const data=await transfer('download',row.id);if(!current())return;
      if(!(data instanceof Blob)||data.type!=='application/pdf')throw Error();
      const url=URL.createObjectURL(data),a=add(controls,'a','Download result PDF');
      a.href=url;a.download='previous-result-card.pdf';a.rel='noopener noreferrer';a.referrerPolicy='no-referrer';
      try{a.click();feedback.textContent='The private PDF was prepared for download.';}
      finally{a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);view.disabled=false;}
     }catch(e){if(current()){feedback.textContent=errorMessage(e);view.disabled=false;}}
    });
   }else if(status.stored===false&&!['enrolled','rejected'].includes(row.stage)){
    feedback.textContent='Attach one PDF up to 5 MB. The file cannot be replaced here.';
    const file=labeled(controls,'Result card PDF','input');file.type='file';file.accept='application/pdf,.pdf';
    const save=button(controls,'Upload private result PDF',async()=>{
     if(!current()||save.disabled)return;
     const f=file.files?.[0];
     if(!f||f.type!=='application/pdf'||f.size<8||f.size>5242880){feedback.textContent='Choose a PDF no larger than 5 MB.';return;}
     save.disabled=true;feedback.textContent='Uploading and checking the PDF…';
     try{
      const result=await transfer('upload',row.id,f);
      if(!current())return;
      if(result?.stored!==true)throw Error();
      void draw();
     }catch(e){if(current()){feedback.textContent=errorMessage(e);save.disabled=false;}}
    });
   }else feedback.textContent='No result card is attached to this application.';
  }catch(e){if(current()){feedback.textContent=errorMessage(e);button(controls,'Retry file check',()=>void draw());}}
 };
 void draw();return heading;
}
