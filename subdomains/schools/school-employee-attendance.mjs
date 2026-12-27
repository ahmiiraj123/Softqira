import {openAttendanceDeductionDialog} from './school-employee-deductions.mjs?v=1';
const states={unmarked:'Unmarked',present:'Present',absent:'Absent',paid_leave:'Paid leave',unpaid_leave:'Unpaid leave',holiday:'Holiday'};
const writable=Object.keys(states).filter(name=>name!=='unmarked');
const uuid=value=>typeof value==='string'&&/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(value);
const validDay=value=>typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)&&
 !Number.isNaN(Date.parse(value+'T00:00:00Z'))&&new Date(value+'T00:00:00Z').toISOString().slice(0,10)===value;
const describe=role=>String(role??'').replaceAll('_',' ').replace(/^./,s=>s.toUpperCase());
const dateFormat=new Intl.DateTimeFormat('en-GB',{dateStyle:'full',timeZone:'UTC'});
const clockDay=()=>new Date().toISOString().slice(0,10);
export function employeeAttendancePayload(row,draft,day){
 if(!uuid(row?.employee_id)||!validDay(day)||!writable.includes(draft?.status))throw Error('Choose an attendance status.');
 return {employee_id:row.employee_id,work_date:day,status:draft.status,updated_at:row.updated_at??null};
}
const makeDraft=row=>({status:row.status??'unmarked'});
const same=(a,b)=>a.status===b.status;

export async function mountEmployeeAttendance(root,{call,current=()=>true,canWrite=false,deductions=null,day=clockDay(),errorText}={}){
 if(!current())return;
 const doc=root.ownerDocument,el=(tag,text,cls)=>{const n=doc.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n;};
 if(doc.head&&!doc.querySelector?.('link[data-employee-attendance-style]')){
  const css=el('link');css.rel='stylesheet';css.href='./school-employee-attendance.css?v=status-only-1';css.setAttribute('data-employee-attendance-style','');doc.head.append(css);
 }
 const button=(label,handler,cls='quiet')=>{const b=el('button',label,cls);b.type='button';b.addEventListener('click',handler);return b;};
 const option=(value,label)=>{const o=el('option',label);o.value=value;return o;};
 const input=(type,label)=>{const i=el('input');i.type=type;i.setAttribute('aria-label',label);return i;};
 const wrap=(title,control)=>{const w=el('label',title);w.append(control);return w;};
 const select=(label,options,value)=>{const n=el('select');n.setAttribute('aria-label',label);n.append(...options.map(x=>option(...x)));n.value=value;return n;};
 const roleCanWrite=()=>typeof canWrite==='function'?canWrite()===true:canWrite===true;
 const formatError=(error,fallback)=>typeof errorText==='function'?errorText(error)||fallback:fallback;
 const setFeedback=(text,error=false)=>{feedback.textContent=text;feedback.className=error?'employee-attendance-feedback note warn':'employee-attendance-feedback muted';};
 let selected=validDay(day)?day:clockDay(),pendingDate=null,generation=0,busy=false,loading=false,available=false;
 let roster=[],prior=new Map(),drafts=new Map(),savedDeductions=new Map(),filter='',editorControls=[];
 const shell=el('section',null,'employee-attendance');
 const mast=el('header',null,'employee-attendance-header'),title=el('div');
 title.append(el('p','Staff register','employee-attendance-eyebrow'),el('h2','Employee attendance'),
  el('p','Review the school-wide staff register. Saved attendance can inform payroll previews; it does not issue a payment.','muted'));
 const datePick=input('date','Attendance date');datePick.value=selected;datePick.required=true;
 const dateTools=el('div',null,'employee-attendance-date');
 const loadDate=button('Load date',changeDate);dateTools.append(wrap('Date',datePick),loadDate);
 mast.append(title,dateTools);
 const feedback=el('p',null,'employee-attendance-feedback muted');feedback.setAttribute('role','status');
 const confirm=el('section',null,'note warn employee-attendance-confirm');confirm.hidden=true;confirm.setAttribute('aria-label','Unsaved attendance changes');
 const discard=button('Discard changes and switch date',()=>{if(current()&&!busy&&pendingDate)void load(pendingDate);});
 confirm.append(el('p','There are unsaved attendance changes. Save them before switching, or discard them.'),discard,
  button('Keep editing',()=>{pendingDate=null;confirm.hidden=true;datePick.value=selected;}));
 const dateTitle=el('h3',null,'employee-attendance-day');
 const sums=el('ul',null,'employee-attendance-stats');sums.setAttribute('aria-label','Attendance totals');
 const search=input('search','Search employees');search.placeholder='Search name or role';
 const controls=el('div',null,'employee-attendance-controls');
 controls.append(wrap('Find an employee',search));
 search.addEventListener('input',()=>{filter=search.value.trim().toLocaleLowerCase();drawRoster();});
 const bulk=select('Bulk attendance status',[['','Choose status'],...writable.map(s=>[s,states[s]])],'');
 const apply=button('Apply to visible employees',bulkApply);
 if(roleCanWrite()){
  const bar=el('div',null,'employee-attendance-bulk');
  bar.append(wrap('Set status in bulk',bulk),apply);controls.append(bar);
 }
 const list=el('div',null,'employee-attendance-list');list.setAttribute('aria-label','Employee roster');
 const actions=el('footer',null,'employee-attendance-save');
 const unsaved=el('span','No unsaved changes','muted');unsaved.setAttribute('role','status');
 const save=button('Save attendance',saveAttendance,'action');
 if(roleCanWrite())actions.append(unsaved,save);
 shell.append(mast,feedback,confirm,dateTitle,sums,controls,list,actions);root.replaceChildren(shell);
 const visible=()=>roster.filter(r=>!filter||(r.display_name+' '+describe(r.staff_role)).toLocaleLowerCase().includes(filter));
 const active=serial=>current()&&generation===serial;
 function rowModel(row){
  const entry=prior.get(row.employee_id);
  return entry?{...row,...entry}:row;
 }
 function draftFor(row){return drafts.get(row.employee_id)??makeDraft(rowModel(row));}
 function stage(row,state){
  if(!current()||busy||!roleCanWrite()||row.historical)return;
  if(same(state,makeDraft(rowModel(row))))drafts.delete(row.employee_id);
  else drafts.set(row.employee_id,state);
 }
 function updateBar(){
  const counts=Object.fromEntries(Object.keys(states).map(k=>[k,0]));
  for(const row of roster)counts[draftFor(row).status]++;
  sums.replaceChildren(...Object.entries(states).map(([key,label])=>{
   const a=el('li',null,'employee-attendance-stat employee-attendance-'+key);a.append(el('strong',counts[key]),el('span',label));return a;
  }));
  unsaved.textContent=drafts.size?drafts.size+' '+(drafts.size===1?'unsaved entry':'unsaved entries'):'No unsaved changes';
  save.disabled=!available||busy||!drafts.size||!roleCanWrite();
  apply.disabled=!available||busy||!visible().some(row=>!row.historical)||!roleCanWrite();
  bulk.disabled=apply.disabled;
  for(const node of editorControls)node.disabled=busy||loading||!roleCanWrite();
  datePick.disabled=busy||loading;loadDate.disabled=busy||loading;search.disabled=!available;
 }
 function drawRoster(){
  editorControls=[];
  const rows=visible();
  if(!rows.length){
   list.replaceChildren(el('p',loading?'Loading employees…':available?(roster.length?'No employees match your search.':'No employees are available in the staff roster.'):'No roster loaded.','empty'));
   updateBar();return;
  }
  list.replaceChildren(...rows.map(row=>{
   const model=rowModel(row),entry=draftFor(row);
   const wrapRow=el('article',null,'employee-attendance-row');
   const identity=el('header',null,'employee-attendance-identity');
   identity.append(el('h4',row.display_name||'Employee'),el('p',describe(row.staff_role)||(row.historical?'Historical employee':'Staff member'),'muted'));
   const pill=el('span',states[entry.status],'employee-attendance-pill employee-attendance-'+entry.status);identity.append(pill);
   wrapRow.append(identity);
   if(!roleCanWrite()||row.historical)return wrapRow;
   const who=row.display_name||'employee',info=el('div',null,'employee-attendance-row-fields');
   const allowed=model.updated_at?writable:['unmarked',...writable];
   const marking=select('Attendance status for '+who,allowed.map(s=>[s,states[s]]),entry.status);
   editorControls.push(marking);
   info.append(wrap('Attendance status',marking));
   let adjustment=null,existing=savedDeductions.get(row.employee_id);
   if(deductions?.canManage()){
    adjustment=button(existing?'Edit deduction':'Add deduction',()=>{
     const serial=generation,date=selected;
     const currentRow=rowModel(row);
     if(!current()||busy||loading||!deductions.canManage()||(draftFor(row).status!=='present'&&!existing))return;
     openAttendanceDeductionDialog(root,{
      row:{...currentRow,work_date:date,status:draftFor(row).status},
      current:()=>active(serial)&&selected===date&&deductions.canManage(),
      call:(action,input)=>deductions.call(action,input),
      onSaved:(result,action)=>{
       if(!active(serial)||result?.employee_id!==row.employee_id||result?.work_date!==date)return;
       if(action==='save_present'&&result.status==='present'&&typeof result.attendance_updated_at==='string'){
        prior.set(row.employee_id,{...currentRow,work_date:date,updated_at:result.attendance_updated_at,status:'present'});
        drafts.delete(row.employee_id);
       }
       if(Number(result.amount_minor)>0)savedDeductions.set(row.employee_id,result);else savedDeductions.delete(row.employee_id);
       setFeedback(action==='clear'?'Deduction removed.':'Present and deduction saved.');drawRoster();
      }
     });
    });
    adjustment.setAttribute('aria-label',(existing?'Edit deduction for ':'Add deduction for ')+who);
    adjustment.hidden=entry.status!=='present'&&!existing;
    editorControls.push(adjustment);info.append(adjustment);
   }
   marking.addEventListener('change',()=>{
    pill.textContent=states[marking.value];pill.className='employee-attendance-pill employee-attendance-'+marking.value;
    stage(row,{status:marking.value});if(adjustment)adjustment.hidden=marking.value!=='present'&&!existing;updateBar();
   });
   wrapRow.append(info);
   return wrapRow;
  }));
  updateBar();
 }
 async function allPages(action,args,serial){
  const rows=[];
  for(let offset=0;active(serial);){
   const page=await call(action,{...args,limit:100,offset});
   if(!active(serial))return [];
   if(!Array.isArray(page)||page.length>100)throw Error('Invalid roster page.');
   rows.push(...page);if(page.length<100)return rows;offset+=page.length;
  }
  return [];
 }
 async function load(date){
  if(!current()||busy||!validDay(date))return;
  const serial=++generation;loading=true;available=false;pendingDate=null;confirm.hidden=true;
  selected=date;datePick.value=date;drafts=new Map();prior=new Map();savedDeductions=new Map();roster=[];setFeedback('Loading employee attendance…');
  dateTitle.textContent=dateFormat.format(new Date(date+'T00:00:00Z'));
  drawRoster();
  try{
   const deductionList=deductions?.canManage()?Promise.resolve().then(()=>deductions.call('list',{work_date:date})).catch(()=>[]):[];
   const [employees,marked,adjustments]=await Promise.all([allPages('roster',{},serial),allPages('list',{starts_on:date,ends_on:date},serial),deductionList]);
   if(!active(serial))return;
   const ids=new Map();
   if(Array.isArray(adjustments))for(const d of adjustments)if(uuid(d?.employee_id)&&d.work_date===date&&Number(d.amount_minor)>0)savedDeductions.set(d.employee_id,d);
   for(const row of employees)if(uuid(row?.employee_id)&&typeof row.display_name==='string')ids.set(row.employee_id,row);
   for(const row of marked)if(uuid(row?.employee_id)&&row.work_date===date&&writable.includes(row.status)&&typeof row.updated_at==='string'){
    prior.set(row.employee_id,row);
    if(!ids.has(row.employee_id))ids.set(row.employee_id,{employee_id:row.employee_id,display_name:row.display_name||'Employee',historical:true});
   }
   roster=[...ids.values()].sort((a,b)=>a.display_name.localeCompare(b.display_name,undefined,{sensitivity:'base'})||a.employee_id.localeCompare(b.employee_id));
   available=true;setFeedback(roleCanWrite()?'Choose a status, then save attendance. Clock records are managed in Staff time.':'You have read-only access to these attendance records.');
  }catch(err){if(active(serial))setFeedback(formatError(err,'Could not load employee attendance. Try loading the date again.'),true);}
  finally{if(active(serial)){loading=false;drawRoster();}}
 }
 async function changeDate(){
  if(!current()||busy||loading)return;
  const value=datePick.value;
  if(!validDay(value)){setFeedback('Choose a valid attendance date.',true);return;}
  if(drafts.size){pendingDate=value;confirm.hidden=false;discard.focus();return;}
  return load(value);
 }
 function bulkApply(){
  if(!available||busy||!roleCanWrite()||!current())return;
  if(!writable.includes(bulk.value)){setFeedback('Choose a status to apply to the visible roster.',true);return;}
  let eligible=0;
  for(const row of visible()){
   if(row.historical)continue;
   eligible++;
   stage(row,{status:bulk.value});
  }
  setFeedback('Staged status for '+eligible+' visible '+(eligible===1?'employee':'employees')+'. Review the statuses before saving.');
  drawRoster();
 }
 async function saveAttendance(){
  if(!available||busy||!drafts.size||!roleCanWrite()||!current())return;
  const serial=generation,prepared=[];
  for(const row of roster)if(drafts.has(row.employee_id)){
   try{prepared.push([row,employeeAttendancePayload(rowModel(row),draftFor(row),selected)]);}
   catch(err){setFeedback(row.display_name+': '+err.message,true);return;}
  }
  busy=true;setFeedback('Saving attendance…');updateBar();
  let saved=0, failed=0;
  try{
   for(const [row,body] of prepared){
    if(!active(serial)||!roleCanWrite())return;
    try{
     const result=await call('save',body);
     if(!active(serial))return;
     if(!result||result.employee_id!==row.employee_id||result.work_date!==selected||result.status!==body.status||typeof result.updated_at!=='string')throw Error();
     prior.set(row.employee_id,result);drafts.delete(row.employee_id);saved++;
    }catch{if(!active(serial))return;failed++;}
   }
   if(failed)setFeedback(saved+' saved. '+failed+' not saved; edits are still shown. Reload the date if another administrator changed a record.',true);
   else{pendingDate=null;confirm.hidden=true;setFeedback('Attendance saved for '+saved+' '+(saved===1?'employee':'employees')+'.');}
  }finally{if(active(serial)){busy=false;drawRoster();}}
 }
 await load(selected);
}
