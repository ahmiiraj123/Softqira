(() => {
"use strict";
const types = [
 ["Subjects","school_subjects",[["name","Subject name"]],["name"]],
 ["Timetable","school_lessons",[["class_id","Class","class"],["subject_id","Subject","subject"],["teacher_user_id","Assigned teacher account ID"],["begins_at","Starts","datetime-local"],["ends_at","Ends","datetime-local"],["room","Room"]],["class_id","subject_id","room","begins_at","ends_at"]],
 ["Assignments","school_assignments",[["class_id","Class","class"],["subject_id","Subject","subject"],["title","Title"],["instructions","Instructions","textarea"],["due_at","Due","datetime-local"],["published","Publish to families","checkbox"]],["title","instructions","due_at","published"]],
 ["Exams","school_exams",[["class_id","Class","class"],["subject_id","Subject","subject"],["name","Exam name"],["scheduled_at","Scheduled","datetime-local"]],["name","scheduled_at","published"]],
 ["Exam results","school_exam_results",[["exam_id","Exam","exam"],["student_id","Student","student"],["score_percent","Score (%)","number"]],["exam_id","student_id","score_percent"]]
];
function el(tag,text){const e=document.createElement(tag);if(text!==undefined)e.textContent=text;return e}
function date(v){return new Intl.DateTimeFormat(undefined,{dateStyle:"medium",timeStyle:"short"}).format(new Date(v))}
window.mountSchoolsAcademicOps = function(container,{url,key,token,schoolId,roles}) {
 const endpoint = new URL(url);
 if(endpoint.protocol!=="https:"||!/^[a-z0-9]+\.supabase\.co$/.test(endpoint.hostname)||!/^sb_publishable_/.test(key)||!token||!/^[0-9a-f-]{36}$/i.test(schoolId)) throw Error("Missing verified school session");
 const controller=new AbortController(),scope=controller.signal;
 const lead=roles.some(r=>["owner","principal","vice_principal","administrator","exam_officer"].includes(r));
 const teacher=roles.includes("teacher");
 const root=el("section"), h=el("h2","Academic operations"), nav=el("nav"), view=el("section");
 nav.setAttribute("aria-label","Academic modules");root.append(h,nav,view);container.replaceChildren(root);
 const lookups={};
 const refs={class:["school_classes","id,name"],subject:["school_subjects","id,name"],exam:["school_exams","id,class_id,name"],student:["school_students","id,class_id,display_name"]};
 const refNames={class_id:"class",subject_id:"subject",exam_id:"exam",student_id:"student"};
 const labels={class_id:"Class",subject_id:"Subject",exam_id:"Exam",student_id:"Student",name:"Name",room:"Room",begins_at:"Starts",ends_at:"Ends",title:"Title",instructions:"Instructions",due_at:"Due",published:"Visibility",scheduled_at:"Scheduled",score_percent:"Score"};
 let latest=0;
 async function request(table,params={},method="GET",data) {
  const u=new URL("/rest/v1/"+table,endpoint.origin);
  u.searchParams.set("school_id","eq."+schoolId);
  Object.entries(params).forEach(([k,v])=>u.searchParams.set(k,v));
  const response=await fetch(u,{method,signal:scope,headers:{apikey:key,Authorization:"Bearer "+token,"Content-Type":"application/json",Prefer:"return=representation"},body:data===undefined?undefined:JSON.stringify(data)});
  if(!response.ok) {const detail=await response.json().catch(()=>({}));throw Error(detail.code==="23P01"?"This time overlaps a lesson for the class, teacher, or room.":response.status===401?"Your session expired. Sign in again.":response.status===403?"You don’t have permission for this change.":detail.code==="23505"?"That record already exists.":"Couldn’t complete the request. Check the fields and try again.")}
  return response.json();
 }
 async function loadRef(name){let [table,select]=refs[name];return lookups[name]=await request(table,{select,limit:"200"});}
 function val(col,v){if(v===undefined||v===null)return "—";if(col==="published")return v?"Published":"Draft";if(col.endsWith("_at"))return date(v);if(col==="score_percent")return v+"%";const r=refNames[col];return r?(lookups[r]||[]).find(x=>x.id===v)?.name||(lookups[r]||[]).find(x=>x.id===v)?.display_name||"Not listed":String(v);}
 async function show(index) {
  const generation=++latest;const [label,tab,fields,cols]=types[index];
  const header=el("h3",label), status=el("p","Loading…"); status.setAttribute("role","status");view.replaceChildren(header,status);
  const can=lead||(teacher&&tab==="school_assignments");
  [...nav.children].forEach((b,i)=>b.setAttribute("aria-pressed",String(i===index)));
  try {
   let [rows]=await Promise.all([request(tab,{select:"*",limit:"100",order:(tab==="school_exam_results"?"exam_id":"id")+".asc"}),...new Set([...cols.map(c=>refNames[c]),...fields.map(f=>f[2])].filter(x=>refs[x])).values()].map((v,i)=>i===0?v:loadRef(v)));
   if(scope.aborted||generation!==latest)return;
   status.textContent=rows.length?"Showing up to 100 records.":"No records to show.";
   if(rows.length) {
    const t=el("table"),th=el("thead"),tr=el("tr"),body=el("tbody"),wrap=el("div"); wrap.style.overflowX="auto";wrap.setAttribute("role","region");wrap.setAttribute("aria-label",label+" records");wrap.tabIndex=0;
    for(const col of cols){const cell=el("th",labels[col]);cell.scope="col";tr.append(cell);}if(lead&&tab==="school_exams")tr.append(el("th","Action"));th.append(tr);t.append(th,body);wrap.append(t);view.append(wrap);
    for(const row of rows){const rr=el("tr");for(const col of cols)rr.append(el("td",val(col,row[col])));if(lead&&tab==="school_exams"){const cell=el("td"),b=el("button",row.published?"Unpublish results":"Publish results");b.type="button";b.addEventListener("click",async()=>{b.disabled=true;try{const changed=await request(tab,{id:"eq."+row.id},"PATCH",{published:!row.published});if(changed.length!==1)throw Error("No access to update that exam.");if(generation===latest)show(index)}catch(e){if(generation===latest&&!scope.aborted)status.textContent=e.message;}finally{b.disabled=false;}},{signal:scope});cell.append(b);rr.append(cell)}body.append(rr)}
   }
   if(can){
    const form=el("form"),fieldset=el("fieldset"),submit=el("button","Save"),feedback=el("p");feedback.setAttribute("role","status");fieldset.append(el("legend","Add "+label.toLowerCase()+" record"));
    const controls={};for(const [name,label,type] of fields){const l=el("label",label+" ");const i=refs[type]?el("select"):type==="textarea"?el("textarea"):el("input");if(i.tagName==="INPUT")i.type=type||"text";i.required=type!=="checkbox";i.name=name;i.autocomplete="off";if(type==="number"){i.min="0";i.max="100";i.step=".01";}if(type==="textarea")i.maxLength=6000;
     if(refs[type]){const empty=el("option","Choose "+label.toLowerCase()); empty.value="";i.append(empty);for(const opt of lookups[type]){const o=el("option",opt.name||opt.display_name);o.value=opt.id;i.append(o);}}
     controls[name]=i;l.append(i);const line=el("p");line.append(l);fieldset.append(line);}
    form.append(fieldset,submit,feedback);view.append(form);
    form.addEventListener("submit",async e=>{e.preventDefault();submit.disabled=true;feedback.textContent="Saving…";try{
      const data={school_id:schoolId};for(const [name,,type] of fields){const i=controls[name];data[name]=type==="checkbox"?i.checked:type==="number"?Number(i.value):type==="datetime-local"?new Date(i.value).toISOString():i.value.trim();}
      if(tab==="school_lessons")data.room=data.room.toLowerCase();
      if(tab==="school_exam_results"){const exam=lookups.exam.find(r=>r.id===data.exam_id),student=lookups.student.find(r=>r.id===data.student_id);if(!exam||!student||student.class_id!==exam.class_id)throw Error("Select a student in this exam’s class.");data.class_id=exam.class_id;}
      const changed=await request(tab,{},"POST",data);if(changed.length!==1)throw Error("Changes were not saved.");if(generation===latest)await show(index);
    }catch(e){if(generation===latest&&!scope.aborted)feedback.textContent=e.message;}finally{submit.disabled=false;}},{signal:scope});
   }
  } catch(e){if(!scope.aborted&&generation===latest)status.textContent=e.message;}
 }
 types.forEach(([label],index)=>{const b=el("button",label);b.type="button";b.addEventListener("click",()=>show(index),{signal:scope});nav.append(b);});
 show(0);
 return ()=>{controller.abort();root.remove()};
};
})();