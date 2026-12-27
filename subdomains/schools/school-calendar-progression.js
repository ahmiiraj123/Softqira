import {monthDays,dayEvents,monthWindow} from "./school-calendar-month.mjs?v=1";
import {calendarEventFile} from "./school-calendar-export.mjs?v=1";
(() => {
"use strict";
const allowed=["owner","principal","vice_principal","administrator"];
const eventCols="id,title,starts_at,ends_at,published", progressionCols="id,student_id,from_class_id,to_class_id,decision,effective_day";
function add(root,tag,text){const n=root.ownerDocument.createElement(tag);if(text!==undefined)n.textContent=text;root.append(n);return n;}
function field(root,label,type){const wrapper=add(root,"p");const l=add(wrapper,"label",label+" ");const i=add(l,type==="select"?"select":"input");if(type!=="select")i.type=type;i.required=type!=="checkbox";return i;}
function option(i,value,label){const o=add(i,"option",label);o.value=value;}
const formatDate=x=>new Intl.DateTimeFormat(undefined,{dateStyle:"medium",timeStyle:"short"}).format(new Date(x));
function local(x){const t=new Date(x);return new Date(t.getTime()-60000*t.getTimezoneOffset()).toISOString().slice(0,16);}
window.mountSchoolsCalendarProgression=function(container,{url,key,token,getToken=()=>token,schoolId,roles,mode="calendar"}) {
 const origin=new URL(url);if(origin.protocol!=="https:"||!/^[a-z0-9]+\.supabase\.co$/.test(origin.hostname)||!/^sb_publishable_/.test(key)||!token||!/^[0-9a-f-]{36}$/i.test(schoolId))throw Error("A verified school session is required.");
 const ctrl=new AbortController(),signal=ctrl.signal,can=roles.some(r=>allowed.includes(r));
 container.replaceChildren();const root=add(container,"section"),view=add(root,"section");
 root.className=mode==="calendar"?"school-month-calendar":"school-progression-history";
 let generation=0, month=monthWindow(new Date()).start;
 async function api(table,select,filters={},method="GET",data){
  const u=new URL("/rest/v1/"+table,origin);u.searchParams.set("school_id","eq."+schoolId);if(select)u.searchParams.set("select",select);for(const [k,v] of Object.entries(filters))u.searchParams.set(k,v);
  const res=await fetch(u,{method,signal,headers:{apikey:key,Authorization:"Bearer "+await getToken(),"Content-Type":"application/json",Prefer:"return=representation"},body:data===undefined?undefined:JSON.stringify(data)});
  if(!res.ok){const reason=await res.json().catch(()=>({}));throw Error(reason.code==="23505"?"This student already has a recorded decision for that class.":res.status===401?"Your session expired. Sign in again.":"Couldn’t complete the request. Check the fields and your access.");}return res.json();
 }
 async function screen(which,focusShift){
  const g=++generation;const active=()=>g===generation&&!signal.aborted;view.replaceChildren();
  add(view,"h3",which==="calendar"?"School calendar":"Student progression and alumni");
  const hint=add(view,"p","Loading…");hint.setAttribute("role","status");
  try{
   if(which==="calendar"){
    const heading=add(view,"div");heading.className="row school-calendar-heading";
    const prev=add(heading,"button","Previous month"),caption=add(heading,"strong",new Intl.DateTimeFormat(undefined,{month:"long",year:"numeric"}).format(month)),next=add(heading,"button","Next month"),today=add(heading,"button","This month");
    caption.setAttribute("aria-live","polite");
    for(const [button,shift] of [[prev,-1],[next,1],[today,0]]){
     button.type="button";button.className="quiet";button.addEventListener("click",()=>{
      if(!active())return;
      month=shift?new Date(month.getFullYear(),month.getMonth()+shift,1):monthWindow(new Date()).start;
      void screen(which,shift);
     },{signal});
     if(focusShift===shift)button.focus();
    }
    const {start,end}=monthWindow(month);
    async function loadRows(){
     const result=[];
     for(let offset=0;active();){
      const batch=await api("school_calendar_events",eventCols,{starts_at:"lt."+end.toISOString(),ends_at:"gt."+start.toISOString(),order:"starts_at.asc,id.asc",limit:"100",offset:String(offset)});
      if(!active())return [];
      if(!Array.isArray(batch))throw Error("Calendar results were not available.");
      result.push(...batch);if(batch.length<100)break;offset+=batch.length;
     }
     return result;
    }
    let rows=await loadRows();
    if(!active())return;
    hint.textContent="Times use your device time zone. Select a date to see its events.";
    const grid=add(view,"div");grid.className="school-calendar-grid";
    const weekday=new Intl.DateTimeFormat(undefined,{weekday:"short"}),label=new Intl.DateTimeFormat(undefined,{dateStyle:"full"});
    for(let d=1;d<=7;d++){const cell=add(grid,"span",weekday.format(new Date(2026,5,d)));cell.className="school-calendar-weekday";}
    const dlg=add(view,"dialog");dlg.className="platform-dialog school-calendar-day";
    const header=add(dlg,"header"),headingText=add(header,"div");header.className="school-calendar-dialog-heading";
    add(headingText,"p","School calendar").className="school-calendar-eyebrow";
    const dayTitle=add(headingText,"h2"),dismiss=add(header,"button","Close");
    const body=add(dlg,"div");body.className="school-calendar-dialog-body";
    const details=add(body,"div"),notice=add(body,"p");
    notice.className="school-calendar-dialog-notice";notice.setAttribute("role","status");
    dayTitle.id="school-calendar-day-title";dayTitle.tabIndex=-1;dlg.setAttribute("aria-labelledby",dayTitle.id);
    dismiss.type="button";dismiss.className="quiet";dismiss.addEventListener("click",()=>dlg.close(),{signal});
    let selected=null,trigger=null,editTarget=null,saving=false,revision=0,editor,startEdit;
    const cells=[];
    const tag=n=>n+(n===1?" event":" events");
    const updateCell=(date,button,badge)=>{
     const count=dayEvents(rows,date).length;
     button.className="school-calendar-cell"+(count?" has-events":"");
     button.setAttribute("aria-label",label.format(date)+", "+tag(count));
     badge.hidden=!count;badge.textContent=count?tag(count):"";
    };
    const updateGrid=()=>cells.forEach(cell=>updateCell(...cell));
    dlg.addEventListener("close",()=>{
     revision++;selected=null;if(editor)editor.hidden=true;
     if(active())trigger?.focus();trigger=null;
    },{signal});
    function drawDate(){
     if(!selected)return;
     details.replaceChildren();
     const events=dayEvents(rows,selected);
     if(!events.length)add(details,"p","No events on this date.").className="school-calendar-no-events";
     else {
      const list=add(details,"ul");list.className="school-calendar-event-stack";
      for(const event of events){
       const item=add(list,"li");item.className="school-calendar-event-card";
       const description=add(item,"div");add(description,"strong",event.title);
       add(description,"p",formatDate(event.starts_at)+" to "+formatDate(event.ends_at));
       if(!event.published)add(description,"span","Draft").className="school-calendar-draft";
       const actions=add(item,"div");actions.className="school-calendar-event-actions";
       if(event.published){
        const b=add(actions,"button","Add to calendar");b.type="button";b.className="quiet";
        b.setAttribute("aria-label","Add "+event.title+" to calendar");
        b.addEventListener("click",()=>{
         if(!active()||!dlg.open||!selected)return;
         try{
          const contents=calendarEventFile(event,schoolId);
          const href=URL.createObjectURL(new Blob([contents],{type:"text/calendar;charset=utf-8"}));
          const link=add(item,"a");link.hidden=true;link.href=href;link.download="school-event.ics";
          try{link.click();notice.textContent="Open the downloaded event in your calendar, then save it.";}
          finally{link.remove();setTimeout(()=>URL.revokeObjectURL(href),1000);}
         }catch{notice.textContent="Couldn’t download this calendar event.";}
        },{signal});
       }
       if(can){const b=add(actions,"button","Edit");b.type="button";b.className="quiet";b.disabled=saving;
        b.setAttribute("aria-label","Edit "+event.title);b.addEventListener("click",()=>startEdit(event,b),{signal});}
      }
     }
     if(can){const b=add(details,"button","Add event on this date");b.type="button";b.className="action";
      b.disabled=saving;b.addEventListener("click",()=>startEdit(null,b),{signal});}
    }
    if(can){
     editor=add(body,"form");editor.className="school-calendar-event-editor";editor.hidden=true;
     const title=add(editor,"h3","Add calendar entry"),name=field(editor,"Event title","text"),from=field(editor,"Start","datetime-local"),
      to=field(editor,"End","datetime-local"),pub=field(editor,"Publish to school members","checkbox"),actions=add(editor,"div");
     actions.className="row";
     const save=add(actions,"button","Save event"),cancel=add(actions,"button","Cancel");
     save.type="submit";save.className="action";cancel.type="button";cancel.className="quiet";name.maxLength=120;
     let editTrigger=null;
     const at=(d,h)=>new Date(d.getFullYear(),d.getMonth(),d.getDate(),h);
     startEdit=(event,button)=>{
      if(!active()||!dlg.open||!selected||saving)return;
      editTarget=event?.id||null;editTrigger=button;title.textContent=editTarget?"Edit calendar entry":"Add calendar entry";
      name.value=event?.title||"";from.value=local(event?.starts_at||at(selected,9));to.value=local(event?.ends_at||at(selected,10));
      pub.checked=event?.published===true;notice.textContent="";editor.hidden=false;name.focus();
     };
     cancel.addEventListener("click",()=>{if(saving)return;editor.hidden=true;notice.textContent="";editTrigger?.focus();},{signal});
     editor.addEventListener("submit",async e=>{
      e.preventDefault();
      if(!active()||!dlg.open||!selected||editor.hidden||saving)return;
      const opened=revision,target=editTarget,date=selected;
      const current=()=>active()&&dlg.open&&revision===opened;
      const begin=new Date(from.value),finish=new Date(to.value),eventName=name.value.trim();
      if(!eventName){notice.textContent="Enter an event title.";name.focus();return;}
      if(!(finish>begin)){notice.textContent="End must be after start.";to.focus();return;}
      if(!target&&begin.toDateString()!==date.toDateString()){notice.textContent="The event must start on the selected date.";from.focus();return;}
      const attributes={title:eventName,starts_at:begin.toISOString(),ends_at:finish.toISOString(),published:pub.checked};
      saving=true;save.disabled=true;cancel.disabled=true;notice.textContent="Saving event…";
      let saved=false;
      try{
       const changed=target?await api("school_calendar_events",eventCols,{id:"eq."+target},"PATCH",attributes):
        await api("school_calendar_events",eventCols,{},"POST",{school_id:schoolId,...attributes});
       if(!Array.isArray(changed)||changed.length!==1||!changed[0]?.id)throw Error("Event was not saved.");
       if(!active())return;
       saved=true;rows=[...rows.filter(r=>r.id!==changed[0].id),changed[0]].sort((a,b)=>Date.parse(a.starts_at)-Date.parse(b.starts_at));
       updateGrid();
       if(current()){editor.hidden=true;notice.textContent="Event saved.";drawDate();dayTitle.focus();}
       rows=await loadRows();if(active())updateGrid();
      }catch(err){if(current())notice.textContent=saved?"Event saved. The calendar could not refresh.":err.message;}
      finally{
       saving=false;save.disabled=false;cancel.disabled=false;
       if(active()&&dlg.open&&editor.hidden)drawDate();
      }
     },{signal});
    }
    const currentDay=new Date().toDateString();
    for(const date of monthDays(month)){
     if(!date){const blank=add(grid,"span");blank.setAttribute("aria-hidden","true");continue;}
     const day=add(grid,"button");day.type="button";day.setAttribute("aria-haspopup","dialog");
     if(date.toDateString()===currentDay)day.setAttribute("aria-current","date");
     add(day,"strong",date.getDate());const badge=add(day,"span");
     cells.push([date,day,badge]);updateCell(date,day,badge);
     day.addEventListener("click",()=>{
      if(!active()||dlg.open)return;
      selected=date;trigger=day;revision++;dayTitle.textContent=label.format(date);notice.textContent="";
      if(editor)editor.hidden=true;
      drawDate();dlg.showModal();dayTitle.focus();
     },{signal});
    }
   }else {
    const [rows,students,classes]=await Promise.all([api("school_student_progression",progressionCols,{order:"effective_day.desc",limit:"150"}),api("school_students","id,class_id,display_name,student_number",{order:"display_name.asc",limit:"200"}),api("school_classes","id,name,academic_year",{order:"academic_year.desc",limit:"200"})]);if(!active())return;
    hint.textContent="Progression records preserve historical classes. Recording a decision does not change enrollment.";
    const labels={promote:"Promotion recorded",retain:"Retention recorded",graduate:"Graduated",withdraw:"Withdrew"};
    if(can){const form=add(view,"form");add(form,"h4","Record a decision");const stu=field(form,"Student","select"),decision=field(form,"Decision","select"),target=field(form,"Destination class","select"),day=field(form,"Effective date","date");option(stu,"","Choose a student");for(const st of students)option(stu,st.id,st.display_name+" ("+st.student_number+")");for(const [k,v] of Object.entries(labels))option(decision,k,v);option(target,"","Choose a class");for(const c of classes)option(target,c.id,c.name+" · "+c.academic_year);
     function toggle(){target.required=decision.value==="promote";target.closest("p").hidden=!target.required;}toggle();decision.addEventListener("change",toggle,{signal});const save=add(form,"button","Record progression");
     form.addEventListener("submit",async e=>{e.preventDefault();save.disabled=true;try{const st=students.find(s=>s.id===stu.value);if(!st)throw Error("Select a student.");if(target.required&&target.value===st.class_id)throw Error("Choose a different destination class.");const changed=await api("school_student_progression",progressionCols,{},"POST",{school_id:schoolId,student_id:st.id,from_class_id:st.class_id,to_class_id:target.required?target.value:null,decision:decision.value,effective_day:day.value});if(changed.length!==1)throw Error("Decision was not recorded.");if(active())screen(which);}catch(err){if(active())hint.textContent=err.message;}finally{save.disabled=false;}},{signal});
    }
    const filter=field(view,"Show","select");option(filter,"all","All decisions");option(filter,"graduate","Graduates only");const items=add(view,"ul"),cls=id=>classes.find(c=>c.id===id);
    const draw=()=>{items.replaceChildren();const visible=rows.filter(r=>filter.value==="all"||r.decision===filter.value);if(!visible.length)add(items,"li","No records match.");for(const r of visible){const item=add(items,"li"),st=students.find(s=>s.id===r.student_id),old=cls(r.from_class_id),next=cls(r.to_class_id);add(item,"strong",(st?.display_name||"Student")+" · "+labels[r.decision]);add(item,"p",r.effective_day+" · "+(old?.name||"Previous class")+(next?" → "+next.name:""));}};
    filter.addEventListener("change",draw,{signal});draw();
   }
  }catch(e){if(active())hint.textContent=e.message;}
 }
 void screen(mode);
 return ()=>{ctrl.abort();root.remove();};
};
})();