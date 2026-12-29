(() => {
"use strict";
const cols="id,student_id,kind,term_label,start_day,end_day,document,approved_at";
const title={report_card:"Report card",achievement_certificate:"Achievement certificate"};
function el(parent,tag,text){const item=parent.ownerDocument.createElement(tag);if(text!==undefined)item.textContent=text;parent.append(item);return item}
function showDoc(doc,row) {
 const from=row.start_day,to=row.end_day;const d=row.document;
 el(doc,"h2",title[row.kind]);el(doc,"p",d.school_name);el(doc,"h3",d.student_name);
 el(doc,"p",row.term_label+" · "+from+" to "+to+" (UTC)"); 
 if(row.kind==="achievement_certificate"){el(doc,"p",d.achievement);} else {
  const table=el(doc,"table"), head=el(table,"thead"),tr=el(head,"tr"); for(const h of ["Date","Subject","Assessment","Score"])el(tr,"th",h).scope="col";
  const body=el(table,"tbody");for(const item of d.marks){const line=el(body,"tr");for(const part of [item.date,item.subject,item.exam,item.score_percent+"%"])el(line,"td",part);}
 }
 el(doc,"p","Approved "+row.approved_at.slice(0,10)+" · For authorized school and family use");
}
window.mountSchoolsAcademicReports=function(container,{url,key,token,getToken=()=>token,schoolId,roles,branchId=null,recordsPopup=false}) {
 const origin=new URL(url);if(origin.protocol!=="https:"||!/^[a-z0-9]+\.supabase\.co$/.test(origin.hostname)||!key.startsWith("sb_publishable_")||!token||!/^[a-f0-9-]{36}$/i.test(schoolId))throw Error("An authorized school session is required.");
 const controller=new AbortController(),signal=controller.signal;
 const can=roles.some(r=>["owner","principal","vice_principal","administrator"].includes(r));container.replaceChildren();
 const root=el(container,"section");el(root,"h3",recordsPopup?"Report cards and certificates":"Academic reports");
 if(branchId)el(root,"p","Showing academic documents for students in the selected branch.");
 const status=el(root,"p","Loading approved documents…");status.setAttribute("role","status");
 const list=el(root,"section");
 async function send(path,params={},data){const u=new URL("/rest/v1/"+path,origin);for(const [k,v] of Object.entries(params))u.searchParams.set(k,v);
  const response=await fetch(u,{method:data?"POST":"GET",signal,headers:{apikey:key,Authorization:"Bearer "+await getToken(),"Content-Type":"application/json"},body:data?JSON.stringify(data):undefined});
  if(!response.ok){const error=await response.json().catch(()=>({}));const explain={"23505":"A document of that type for this term already exists.","22023":"Check dates and details. Report cards require at least one published mark in the term.","42501":"This account does not have access to that action."};throw Error(explain[error.code]||"The school server could not complete this request.");}return response.json();}
 async function load(){try{const rows=await send("school_academic_documents",{select:cols+(branchId?',student_scope:school_students!inner(class_scope:school_classes!inner(branch_id))':''),school_id:"eq."+schoolId,...(branchId?{'student_scope.class_scope.branch_id':'eq.'+branchId}:{}),order:"approved_at.desc",limit:"100"});if(signal.aborted)return;list.replaceChildren();status.textContent=rows.length?"Approved documents (latest 100)":"No approved documents yet.";
  for(const row of rows){const card=el(list,"article");const details=el(card,"details"), label=el(details,"summary",title[row.kind]+" · "+row.document.student_name+" · "+row.term_label);
   const printed=el(details,"div");showDoc(printed,row);
   const b=el(details,"button","Print or save PDF");b.type="button";b.addEventListener("click",()=>{const w=window.open("","_blank","popup");if(!w){status.textContent="Allow pop-ups to print this document.";return;}w.opener=null;w.document.title=title[row.kind];const sheet=el(w.document.body,"main");sheet.style.cssText="max-width:44rem;margin:3rem auto;font:16px/1.6 system-ui;padding:2rem";showDoc(sheet,row);if(sheet.querySelector("table"))sheet.querySelector("table").style.cssText="width:100%;text-align:left";w.focus();w.print();},{signal});
  }
 }catch(e){if(!signal.aborted)status.textContent=e.message;}}
 function input(parent,label,type){const row=el(parent,"p"),wrap=el(row,"label",label+" "),control=el(wrap,type==="select"?"select":"input");if(type!=="select")control.type=type;control.required=true;return control;}
 function option(select,v,text){const o=el(select,"option",text);o.value=v;}
 function formFeedback(form){const status=el(form,"p");status.setAttribute("role","status");return status;}
 if(can){
  const section=el(root,"section");el(section,"h3","Approve a document");const form=el(section,"form");
  const student=input(form,"Student","select");option(student,"","Choose a student");
  const kind=input(form,"Document type","select");for(const [k,v] of Object.entries(title))option(kind,k,v);
  const term=input(form,"Term name","text");term.maxLength=80;
  const start=input(form,"Start date (UTC)","date"),end=input(form,"End date (UTC)","date");
  const achievement=input(form,"Achievement","text");achievement.maxLength=160;
  function toggle(){achievement.required=kind.value==="achievement_certificate";achievement.closest("p").hidden=!achievement.required;}kind.addEventListener("change",toggle,{signal});toggle();
  const approve=el(form,"button","Approve document");const feedback=formFeedback(form);
  send("school_students",{select:"id,display_name,student_number"+(branchId?",class_scope:school_classes!inner(branch_id)":""),school_id:"eq."+schoolId,...(branchId?{"class_scope.branch_id":"eq."+branchId}:{}),order:"display_name.asc",limit:"200"}).then(rows=>{for(const st of rows)option(student,st.id,st.display_name+" ("+st.student_number+")");if(rows.length===200)feedback.textContent="Showing the first 200 students.";}).catch(e=>{if(!signal.aborted)feedback.textContent=e.message;});
  form.addEventListener("submit",async e=>{e.preventDefault();approve.disabled=true;try{await send("rpc/schools_issue_academic_document",{},{p_school_id:schoolId,p_student_id:student.value,p_kind:kind.value,p_term_label:term.value,p_start_day:start.value,p_end_day:end.value,p_achievement:achievement.required?achievement.value:null});feedback.textContent="Document approved.";await load();}catch(e){if(!signal.aborted)feedback.textContent=e.message;}finally{approve.disabled=false;}},{signal});
  if(branchId)el(root,"p","Switch to all branches to run a school-wide summary.");
  else {const summary=el(root,"section");el(summary,"h3","School summary");const sform=el(summary,"form"),from=input(sform,"Start date (UTC)","date"),to=input(sform,"End date (UTC)","date"),get=el(sform,"button","Run summary"),result=formFeedback(sform);
  sform.addEventListener("submit",async e=>{e.preventDefault();get.disabled=true;result.textContent="Loading…";try{const r=await send("rpc/schools_academic_summary",{},{p_school_id:schoolId,p_start_day:from.value,p_end_day:to.value});const a=r.attendance,m=r.exams;result.textContent="Attendance records: "+a.recorded+" · Present "+a.present+" · Absent "+a.absent+" · Late "+a.late+" · Excused "+a.excused+". Published marks: "+m.published_marks+" · Average: "+(m.average_score===null?"No published marks":m.average_score+"%")+"."; }catch(e){if(!signal.aborted)result.textContent=e.message;}finally{get.disabled=false;}},{signal});}
 }
 load();
 return ()=>{controller.abort();root.remove();};
};
})();