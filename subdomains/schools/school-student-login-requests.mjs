const add=(root,tag,label,cls)=>{const n=(root.ownerDocument??document).createElement(tag);if(label!=null)n.textContent=label;if(cls)n.className=cls;root.append(n);return n;};
const action=(root,text,handler,kind='quiet')=>{const n=add(root,'button',text,kind);n.type='button';n.addEventListener('click',handler);return n;};
const status=(root,text)=>{const n=add(root,'p',text,'muted');n.setAttribute('role','status');return n;};

export function mountBlockedStudentRequests(root,{rows,current,submit,checkAccess,errorText}){
 let busy=false;
 function render(){
  if(!current())return;
  root.replaceChildren();
  add(root,'h2','No student dashboard access');
  add(root,'p','Your sign-in worked, but your school has deactivated your student access. You can ask the school to restore it.');
  const feedback=status(root,'');
  for(const row of rows){
   const section=add(root,'div',null,'student-login-request');
   add(section,'h3',row.school_name||'Your school');
   const state=status(section,row.status==='pending'?'Request sent. Waiting for the school to approve it.':row.status==='declined'?'The school declined the previous request.':'Student access is blocked by the school.');
   if(row.status!=='pending'){
    const request=action(section,row.status==='declined'?'Request access again':'Request access',async()=>{
     if(!current()||busy||request.disabled)return;
     busy=true;request.disabled=true;state.textContent='Sending your request…';
     try{
      const result=await submit(row.school_id);if(!current())return;
      if(!Array.isArray(result)||!result.some(x=>x.school_id===row.school_id&&x.status==='pending'))throw Error();
      rows=rows.flatMap(x=>x.school_id===row.school_id?result.filter(k=>k.school_id===x.school_id):[x]);render();
     }catch(e){if(current()){state.textContent=errorText(e);request.disabled=false;}}
     finally{busy=false;}
    },'action');
   }
   const check=action(section,'Check access',async()=>{
    if(!current()||busy||check.disabled)return;
    busy=true;check.disabled=true;feedback.textContent='Checking with your school…';
    try{
     const result=await checkAccess(row.school_id);if(!current()||result===true)return;
     if(Array.isArray(result)&&result.length){rows=result;render();}
     else feedback.textContent='Student access has not been restored yet.';
    }catch(e){if(current())feedback.textContent=errorText(e);}
    finally{busy=false;if(current())check.disabled=false;}
   });
  }
 }
 render();
}

export async function mountStudentLoginReview(root,{current,call,errorText}){
 let generation=0;
 async function load(message=''){
  const run=++generation, active=()=>current()&&run===generation;
  if(!active())return;
  root.replaceChildren();const info=status(root,'Loading student login requests…');
  try{
   const rows=await call({});if(!active())return;
   if(!Array.isArray(rows))throw Error();
   info.textContent=message||(rows.length?rows.length+' pending student login request'+(rows.length===1?'.':'s.'):'No pending student login requests.');
   for(const row of rows){
    const card=add(root,'article',null,'card student-login-request');
    add(card,'h3',row.student_name||'Student');
    const date=new Date(row.requested_at);
    add(card,'p',[row.student_number,Number.isFinite(+date)?'Requested '+date.toLocaleString():null].filter(Boolean).join(' · '),'muted');
    const decisions=add(card,'div',null,'row');
    let busy=false;
    for(const [decision,title,description] of [
     ['approve','Approve and activate','Restore this student’s dashboard access. Their existing profile and records will stay linked.'],
     ['decline','Decline','Keep this student’s login deactivated. No records will change.'],
    ]){
     const prompt=add(decisions,'details');add(prompt,'summary',title);add(prompt,'p',description);
     const b=action(prompt,decision==='approve'?'Confirm activation':'Confirm decline',async()=>{
      if(!active()||busy||b.disabled)return;
      busy=true;b.disabled=true;info.textContent='Saving school decision…';
      try{
       const result=await call({p_request_id:row.request_id,p_decision:decision});if(!active())return;
       if(result?.request_id!==row.request_id||result.status!==(decision==='approve'?'approved':'declined'))throw Error();
       await load(decision==='approve'?'Student access approved and activated.':'Request declined. Student access remains inactive.');
      }catch(e){if(active())info.textContent=e?.code==='40001'?'This request changed. Refresh the list before deciding.':errorText(e);}
      finally{busy=false;b.disabled=false;}
     },decision==='approve'?'action':'quiet');
    }
   }
  }catch(e){if(active())info.textContent=errorText(e);}
 }
 return load();
}
