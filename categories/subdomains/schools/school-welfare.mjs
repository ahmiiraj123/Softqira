export async function mountSchoolWelfare(root,{url,key,token,getToken=()=>token,schoolId,roles=[]}){
 const n=(tag,text)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;return e;};
 const box=n('section'), state=n('p','Checking availability…'), items=n('div');
 state.setAttribute('role','status');box.append(n('h2','Nurse follow-ups'),state,items);root.replaceChildren(box);
 if(!token||!schoolId||!roles.includes('nurse')){state.textContent='Not available for this account.';return;}
 async function api(path,method='GET',body){
  const res=await fetch(new URL('/rest/v1/'+path,url),{method,credentials:'omit',cache:'no-store',headers:{apikey:key,Authorization:'Bearer '+await getToken(),'Content-Type':'application/json',Prefer:'return=representation'},...(body?{body:JSON.stringify(body)}:{})});
  const payload=await res.json().catch(()=>null);
  if(!res.ok)throw Object.assign(Error('Request rejected'),{code:payload?.code});return payload;
 }
 function action(f,label,run){const b=n('button',label);b.type='submit';f.append(b);f.onsubmit=async e=>{e.preventDefault();b.disabled=true;try{await run();}catch(err){state.textContent=err.code==='23505'?'An open follow-up already exists.':'Could not save. Check availability and your access.';}finally{b.disabled=false;}};}
 async function refresh(msg){
  const ctx=await api('rpc/schools_welfare_context','POST',{p_school:schoolId});
  items.replaceChildren();
  if(ctx?.enabled!==true){state.textContent='This school has not enabled this workflow.';return;}
  const q='school_id=eq.'+encodeURIComponent(schoolId);
  const rows=await api('school_welfare_followups?'+q+'&select=id,student_id,follow_up_on,closed_at&order=closed_at.asc.nullsfirst,follow_up_on.asc&limit=100');
  const students=new Map(ctx.roster.map(x=>[x.student_id,x.display_name]));
  if(students.size){
   const f=n('form'), sl=n('label','Assigned student '), dl=n('label','Follow-up date '), student=n('select'), date=n('input');
   for(const [id,name] of students)student.add(new Option(name,id));
   date.type='date';date.required=true;sl.append(student);dl.append(date);f.append(sl,dl);
   action(f,'Schedule follow-up',async()=>{await api('school_welfare_followups','POST',{school_id:schoolId,student_id:student.value,follow_up_on:date.value});await refresh('Follow-up scheduled.');});
   items.append(f);
  }
  for(const row of rows){
   const c=n('article');c.append(n('h3',students.get(row.student_id)||'Assigned student'),n('p',row.follow_up_on+(row.closed_at?' · Closed':' · Open')));
   if(!row.closed_at){
    const f=n('form');action(f,'Close follow-up',async()=>{const changed=await api('school_welfare_followups?'+q+'&id=eq.'+encodeURIComponent(row.id),'PATCH',{close_request:true});if(changed?.length!==1)throw Error('Not changed');await refresh('Follow-up closed.');});c.append(f);
   }items.append(c);
  }
  state.textContent=msg||(!students.size?'No students are assigned to you.':'Scheduling only. Do not enter clinical or safeguarding information.');
 }
 try{await refresh();}catch{state.textContent='The follow-up workflow could not be loaded.';}
}
