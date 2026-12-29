const ID=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const isId=v=>typeof v==='string'&&ID.test(v);
const el=(parent,tag,text)=>{
 const n=(parent.ownerDocument??document).createElement(tag);
 if(text!==undefined)n.textContent=String(text);
 parent.append(n);return n;
};
const button=(parent,label,fn)=>{
 const b=el(parent,'button',label);b.type='button';b.className='quiet';b.addEventListener('click',fn);return b;
};
const notice=(parent,label,role='status')=>{const n=el(parent,'p',label);n.className='muted';n.setAttribute('role',role);return n;};
export function nextSubjectIds(ids,subjectId,wasLinked,link){
 if(!Array.isArray(ids)||!isId(subjectId)||ids.some(id=>!isId(id)))throw Error('Invalid subject list');
 const current=new Set(ids);
 if(current.has(subjectId)!==wasLinked){const e=Error('Class subject links changed. Refresh this profile before editing.');e.code='subject_profile_conflict';throw e;}
 if(link)current.add(subjectId);else current.delete(subjectId);
 return Array.from(current);
}
export function mountSubjectProfile(dialog,{subject,read,rpc,current,manageable,errorText,onChange=()=>{},branchName,branchId,editable=manageable,rename}){
 let loadVersion=0,disposed=false,changed=false,pending=false,query='',editing=false,rows=[],page=0;
 const size=20, panel=dialog.querySelector('[data-subject-profile-body]');
 const active=()=>!disposed&&dialog.open&&current();
 const stop=()=>{if(pending)return;dialog.close();};
 const close=dialog.querySelector('[data-close-subject-profile]');
 close.addEventListener('click',stop);
 dialog.addEventListener('cancel',e=>{if(pending)e.preventDefault();});
 dialog.addEventListener('close',()=>{disposed=true;loadVersion++;onChange(changed);},{once:true});
 const error=e=>e?.code==='subject_profile_conflict'?e.message:errorText(e);
 async function all(table,fields,filters,order){
  const results=[];
  for(let offset=0;;offset+=200){
   if(!active())throw Error('Profile no longer open');
   const chunk=await read(table,fields,{filters,order,limit:200,offset});
   if(!Array.isArray(chunk))throw Error('Unexpected records');
   results.push(...chunk);if(chunk.length<200)return results;
  }
 }
 async function load(message=''){
  const run=++loadVersion;
  panel.replaceChildren();
  notice(panel,'Loading classes and teacher assignments…');
  try{
   const [classes,links,teacherLinks,teachers,branches]=await Promise.all([
    all('school_classes','id,branch_id,name,academic_year,room_number',branchId?{branch_id:branchId}:{},'name.asc,academic_year.desc,id.asc'),
    all('school_class_subjects','class_id',{subject_id:subject.id},'class_id.asc'),
    manageable?all('school_teacher_subjects','class_id,teacher_user_id',{subject_id:subject.id},'class_id.asc,teacher_user_id.asc'):[],
    manageable?rpc('schools_timetable_teachers',{}):[],
    all('school_branches','id,name',{},'name.asc,id.asc')
   ]);
   if(!active()||run!==loadVersion)return;
   if(!Array.isArray(teachers))throw Error('Unexpected teacher list');
   const classesWithSubject=new Set(links.map(row=>row.class_id)), names=new Map(branches.map(row=>[row.id,row.name]));
   const teachersById=new Map(teachers.filter(t=>isId(t.user_id)).map(t=>[t.user_id,t]));
   const choices=teachers.filter(t=>isId(t.user_id)&&t.membership_active===true);
   const labels=t=>[t.display_name,t.email].filter(Boolean).join(' · ')||'Teacher';
   rows=classes.filter(row=>isId(row.id)&&(!branchId||row.branch_id===branchId)).map(c=>({...c,linked:classesWithSubject.has(c.id),branch:names.get(c.branch_id)??'Branch',
       teachers:teacherLinks.filter(t=>t.class_id===c.id&&isId(t.teacher_user_id)).map(t=>({id:t.teacher_user_id,label:teachersById.has(t.teacher_user_id)?labels(teachersById.get(t.teacher_user_id)):'Teacher account · inactive or unavailable'}))}));
   panel.replaceChildren();
   const header=el(panel,'div');header.className='subject-profile-section-head';
   const heading=el(header,'div');el(heading,'h3','Linked classes');
   const count=rows.filter(r=>r.linked).length;
   notice(heading,[branchName||'All permitted branches',count+' linked '+(count===1?'class':'classes')].join(' · '));
   const edit=editable?button(header,editing?'Done':'Edit',()=>{if(pending)return;editing=!editing;query='';page=0;render();(editing?settings.querySelector('input:not([type=hidden]), button'):edit)?.focus?.();}):null;
   const settings=el(panel,'section');settings.className='subject-profile-settings stack';
   if(rename)settings.append(rename.cloneNode(true));
   const add=el(settings,'div');add.className='stack';
   if(manageable)el(add,'h3','Link another class');
   const searchLabel=el(add,'label','Find an available class');const search=el(searchLabel,'input');search.type='search';search.value=query;search.placeholder='Class, grade, year or branch';
   const available=el(add,'div');available.className='subject-profile-available stack';
   add.hidden=!manageable;
   const result=el(panel,'div');result.className='stack';
   if(message)notice(panel,message);
   const status=notice(panel,'');
   async function mutate(task,success){
    if(!active()||pending)return;
    pending=true;status.textContent='Saving subject links…';close.disabled=true;
    try{await task();if(active()){changed=true;await load(success);}}
    catch(e){if(active())status.textContent=error(e);}
    finally{pending=false;close.disabled=false;}
   }
   async function classLink(c,link){
    const records=await all('school_class_subjects','subject_id',{class_id:c.id},'subject_id.asc');
    const ids=records.map(r=>r.subject_id),next=nextSubjectIds(ids,subject.id,c.linked,link);
    if(!active())return;
    await rpc('schools_set_class_subjects',{p_class_id:c.id,p_expected:ids,p_subject_ids:next});
   }
   function render(){
    if(edit){edit.textContent=editing?'Done':'Edit';edit.setAttribute('aria-expanded',String(editing));}
    settings.hidden=!editing;
    search.value=query;
    const text=query.trim().toLowerCase();
    available.replaceChildren();
    if(editing&&manageable){
     const candidates=rows.filter(c=>!c.linked&&(!text||[c.name,c.academic_year,c.branch,c.room_number].some(x=>String(x??'').toLowerCase().includes(text))));
     if(!candidates.length)notice(available,'No available classes match.');
     for(const c of candidates.slice(0,20)){
      const entry=el(available,'div');entry.className='subject-profile-available-row';
      el(entry,'span',[c.name,c.branch,c.academic_year].filter(Boolean).join(' · '));
      button(entry,'Link class',()=>void mutate(()=>classLink(c,true),'Subject linked to '+c.name+'.'));
     }
     if(candidates.length>20)notice(available,'Showing the first 20 classes. Search to find a specific class.');
    }
    const matches=rows.filter(c=>c.linked);
    page=Math.min(page,Math.max(0,Math.ceil(matches.length/size)-1));result.replaceChildren();
    if(!matches.length){notice(result,'No classes are linked to this subject yet.');return;}
    for(const c of matches.slice(page*size,(page+1)*size)){
     const card=el(result,'article');card.className='card subject-profile-class';el(card,'h3',c.name);
     notice(card,[c.branch,c.academic_year,c.room_number&&'Room '+c.room_number,c.linked?'Linked':'Not linked'].filter(Boolean).join(' · '));
     if(manageable){
      if(c.teachers.length){
       for(const teacher of c.teachers){
        const section=el(card,'div');section.className='row';
        el(section,'span',teacher.label);
        if(editing)button(section,'Remove teacher link',()=>void mutate(async()=>{
         const links=await all('school_teacher_subjects','teacher_user_id',{class_id:c.id,subject_id:subject.id},'teacher_user_id.asc');
         if(!links.some(link=>link.teacher_user_id===teacher.id)){const e=Error('Teacher links changed. Reopen the subject before saving.');e.code='subject_profile_conflict';throw e;}
         if(active())await rpc('schools_set_class_teacher_subject',{p_class_id:c.id,p_user_id:teacher.id,p_subject_id:subject.id,p_active:false});
        },'Teacher link removed. Published lessons were not changed.'));
       }
       if(editing)notice(card,'Remove the current teacher link before assigning another teacher or unlinking this class.');
      }else if(editing){
       if(choices.length){
        const form=el(card,'form');form.className='row';
        const label=el(form,'label','Assign teacher');const select=el(label,'select');select.required=true;
        const first=el(select,'option','Choose an active teacher');first.value='';
        for(const t of choices){const option=el(select,'option',labels(t));option.value=t.user_id;}
        const save=el(form,'button','Assign teacher');save.type='submit';save.className='action';
        form.addEventListener('submit',e=>{e.preventDefault();if(!choices.some(t=>t.user_id===select.value))return;
         void mutate(()=>rpc('schools_set_class_teacher_subject',{p_class_id:c.id,p_user_id:select.value,p_subject_id:subject.id,p_active:true}),'Teacher assigned to this class and subject.');
        });
       }else notice(card,'No active teachers are available.');
       const form=el(card,'form');form.className='row';
       const label=el(form,'label');const check=el(label,'input');check.type='checkbox';check.required=true;
       el(label,'span','Confirm unlinking this class');const submit=el(form,'button','Unlink class');submit.type='submit';submit.className='quiet';
       form.addEventListener('submit',e=>{e.preventDefault();if(check.checked)void mutate(()=>classLink(c,false),'Subject unlinked from the class. Published records were not changed.');});
      }else notice(card,'No teacher assigned.');
     }
    }
    if(matches.length>size){
     const controls=el(result,'div');controls.className='row';
     if(page>0)button(controls,'Previous',()=>{page--;render();});
     if((page+1)*size<matches.length)button(controls,'Next',()=>{page++;render();});
    }
   }
   search.addEventListener('input',()=>{query=search.value;render();});
   render();
  }catch(e){if(active()&&run===loadVersion){panel.replaceChildren();notice(panel,error(e),'alert');button(panel,'Retry',()=>void load());}}
 }
 return load();
}

