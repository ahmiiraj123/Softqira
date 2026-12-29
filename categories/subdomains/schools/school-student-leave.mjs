const idPattern=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const asDate=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&v>='0001-01-01'&&v<='9999-12-30'&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
const asTime=v=>/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(String(v??''));
export function leavePayload(day,today,time,reason='',end=day){
 if(!asDate(day)||!asDate(today)||day<today)return {error:'Choose today or a future date.'};
 if(!asDate(end)||end<day)return {error:'Choose a To date on or after the From date.'};
 if(day===today&&!asTime(time))return {error:'Enter the time your leave starts today.'};
 const clean=String(reason??'').trim();
 if(clean.length>280)return {error:'Keep the optional reason under 280 characters.'};
 return {p_day:day,p_ends_on:end,p_from_time:day===today?time:null,p_reason:clean||null};
}
function addStudentLeaveStyle(doc){
 if(doc.querySelector('link[data-student-leave-style]'))return;
 const link=doc.createElement('link');link.rel='stylesheet';link.href='./school-student-leave-style.css?v=1';
 link.dataset.studentLeaveStyle='';doc.head.append(link);
}
const shownDate=day=>new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}).format(new Date(day+'T00:00:00Z'));
export async function mountStudentLeave(root,{branchId=null,requestAllowed,reviewAllowed,rpc,current=()=>true,errorText=()=>'Try again.'}){
 const doc=root.ownerDocument??document;
 const el=(tag,label,cls)=>{const n=doc.createElement(tag);if(label!==undefined)n.textContent=String(label);if(cls)n.className=cls;return n;};
 const status=(label,alert=false)=>{const n=el('p',label,alert?'note warn':'muted');n.setAttribute('role',alert?'alert':'status');return n;};
 const button=(label,fn,submit=false)=>{const n=el('button',label,submit?'action':'quiet');n.type=submit?'submit':'button';if(fn)n.addEventListener('click',fn);return n;};
 const field=(label,tag,type)=>{const wrap=el('label',label), n=el(tag);if(type)n.type=type;wrap.append(n);return [wrap,n];};
 let generation=0,busy=false,draft=null;
 async function load(message=''){
  const run=++generation, active=()=>run===generation&&current();
  root.replaceChildren(status('Loading student leave…'));
  try{
   const data=await rpc('schools_student_leave_workspace',{p_branch_id:branchId});
   if(!active())return;
   if(!Array.isArray(data?.requests)||!asDate(data?.today))throw Error('Invalid leave workspace');
   const canRequest=requestAllowed===true&&data.can_request===true,canReview=reviewAllowed===true&&data.can_review===true;
   if(!canRequest&&!canReview){root.replaceChildren(status('You do not have access to student leave in this workspace.',true));return;}
   const studentView=canRequest&&!canReview&&!reviewAllowed;
   const content=el('div',undefined,studentView?'stack student-leave-layout':'stack');
   const timezone=status('Times on this page use the school time zone: '+(data.time_zone||'UTC')+'.');
   const refresh=button('Refresh leave requests',()=>{if(!busy&&active())void load();});
   if(studentView){
    addStudentLeaveStyle(doc);
    const hero=el('div',undefined,'student-leave-hero'), copy=el('div');
    const icon=doc.createElementNS('http://www.w3.org/2000/svg','svg');
    icon.setAttribute('viewBox','0 0 24 24');icon.setAttribute('aria-hidden','true');
    const path=doc.createElementNS('http://www.w3.org/2000/svg','path');
    path.setAttribute('d','M8 3v4m8-4v4M3.5 10h17M6 5.5h12A2.5 2.5 0 0 1 20.5 8v11A2.5 2.5 0 0 1 18 21.5H6A2.5 2.5 0 0 1 3.5 19V8A2.5 2.5 0 0 1 6 5.5ZM9 15l2 2 4-4');
    icon.append(path);
    copy.append(el('p','Student attendance','student-leave-eyebrow'),el('h2','Plan time away from school'),el('p','Send a request for one day or a date range, then check whether it’s been approved.'),timezone);
    hero.append(icon,copy);content.append(hero);
    if(message){const success=status(message);success.className='student-leave-notice';content.append(success);}
   }else{
    content.append(timezone);
    if(message)content.append(status(message));
    content.append(refresh);
   }
   async function save(call,success,feedback,buttons,clearDraft=false){
    if(!active()||busy)return;
    busy=true;for(const button of buttons)button.disabled=true;feedback.textContent='Saving…';
    try{await call();if(active()){if(clearDraft)draft=null;await load(success);}}
    catch(e){if(active())feedback.textContent='Not saved. '+errorText(e);}
    finally{busy=false;if(active())for(const button of buttons)button.disabled=false;}
   }
   if(canRequest){
    const form=el('form',undefined,'card form-grid'),[dateWrap,day]=field('From date','input','date'),[endWrap,end]=field('To date (inclusive)','input','date'),[timeWrap,time]=field('Leave starts at (school time)','input','time'),[whyWrap,why]=field('Reason (optional)','textarea');
    day.value=asDate(draft?.start)&&draft.start>=data.today?draft.start:data.today;
    end.value=asDate(draft?.end)&&draft.end>=day.value?draft.end:day.value;
    day.min=data.today;day.max=end.max='9999-12-30';day.required=end.required=true;
    time.value=draft?.time??'';
    time.step='60';why.maxLength=280;why.rows=2;why.value=draft?.reason??'';
    const hint=status('For one day, choose the same From and To date. If leave starts today, enter the start time. Later dates are full school days.');
    const feedback=status('');
    const request=button('Send leave request',null,true);
    let previousStart=day.value;
    const remember=()=>{draft={start:day.value,end:end.value,time:time.value,reason:why.value};};
    function syncDate(){
     const today=day.value===data.today;
     timeWrap.hidden=!today;time.required=today;time.disabled=!today;
     end.min=asDate(day.value)?day.value:data.today;
     if(asDate(day.value)&&(!end.value||end.value===previousStart||end.value<day.value))end.value=day.value;
     if(asDate(day.value))previousStart=day.value;
     remember();
    }
    day.addEventListener('change',syncDate);day.addEventListener('input',syncDate);
    for(const input of [end,time,why]){input.addEventListener('change',remember);input.addEventListener('input',remember);}
    syncDate();
    const privacy=status('Use a short reason. Do not include medical records, safeguarding information or documents.');
    if(studentView){
     form.className='card student-leave-form';
     hint.className='student-leave-hint';privacy.className='student-leave-hint';
     feedback.className='student-leave-feedback';
     const dates=el('div',undefined,'student-leave-dates'), footer=el('div',undefined,'student-leave-actions');
     dates.append(dateWrap,endWrap,timeWrap);footer.append(request,feedback);
     form.append(el('h2','New leave request'),hint,dates,whyWrap,privacy,footer);
    }else form.append(el('h2','Request student leave','span'),hint,dateWrap,endWrap,timeWrap,whyWrap,privacy,request,feedback);
    form.addEventListener('submit',e=>{
     e.preventDefault();if(!active()||!canRequest||busy)return;
     const payload=leavePayload(day.value,data.today,time.value,why.value,end.value);
     if(payload.error){feedback.textContent=payload.error;return;}
     remember();
     void save(()=>rpc('schools_request_student_leave_range',payload),'Leave request sent. Attendance changes only once it is approved.',feedback,[request],true);
    });
    content.append(form);
   }
   const queue=el('section',undefined,'card stack');
   const queueTitle=el('h2',canReview?'Student leave requests':'My leave requests');
   if(studentView){
    queue.className='card student-leave-history';
    const heading=el('div',undefined,'student-leave-history-head');heading.append(queueTitle,refresh);queue.append(heading);
   }else queue.append(queueTitle);
   const allowed=data.requests.filter(row=>idPattern.test(row.id??'')&&asDate(row.leave_day)&&['pending','approved','rejected'].includes(row.status));
   if(!allowed.length){
    const empty=status(studentView?'You haven’t sent any leave requests yet.':'No leave requests to show.');
    if(studentView)empty.className='student-leave-empty';
    queue.append(empty);
   }
   for(const row of allowed){
    const card=el('article',undefined,'card stack student-leave-request');
    if(canReview)card.append(el('h3',row.student_name||'Student'));
    const last=asDate(row.ends_on)&&row.ends_on>=row.leave_day?row.ends_on:row.leave_day;
    const label=last===row.leave_day?row.leave_day+' · '+(row.from_time?'From '+String(row.from_time).slice(0,5):'Whole day'):
     row.leave_day+' to '+last+' (inclusive)'+(row.from_time?' · First day from '+String(row.from_time).slice(0,5):' · Full school days');
    const stateLabel=row.status==='pending'?'Pending approval':row.status==='approved'?'Approved':'Rejected';
    if(studentView){
     card.className='student-leave-card';
     const rowHead=el('div',undefined,'student-leave-card-head'), dates=el('div');
     dates.append(el('h3',last===row.leave_day?shownDate(row.leave_day):shownDate(row.leave_day)+' to '+shownDate(last)),
      el('p',last===row.leave_day?(row.from_time?'Starts at '+String(row.from_time).slice(0,5):'Whole school day'):
       (row.from_time?'First day starts at '+String(row.from_time).slice(0,5):'Full school days')+' · Both dates included'));
     const badge=el('span',stateLabel,'student-leave-badge');badge.dataset.leaveState=row.status;
     rowHead.append(dates,badge);card.append(rowHead);
    }else card.append(el('strong',label),status(stateLabel));
    if(row.reason)card.append(el('p',row.reason));
    if(canReview&&row.status==='pending'){
     const actions=el('div',undefined,'row'),feedback=status('');
     const decide=decision=>save(()=>rpc('schools_review_student_leave',{p_request_id:row.id,p_decision:decision}),decision==='approved'?'Leave approved. The applicable attendance is now marked as approved leave.':'Leave request rejected. Attendance was not changed.',feedback,[approve,reject]);
     const approve=button('Approve leave',()=>void decide('approved')),reject=button('Reject leave',()=>void decide('rejected'));
     actions.append(approve,reject);card.append(actions,feedback);
    }
    queue.append(card);
   }
   content.append(queue);root.replaceChildren(content);
  }catch(e){if(active())root.replaceChildren(status('Could not load student leave. '+errorText(e),true),button('Retry',()=>void load()));}
 }
 await load();
}

