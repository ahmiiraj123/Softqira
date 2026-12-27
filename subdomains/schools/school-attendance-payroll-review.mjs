import {payrollMonthBounds,payrollTotals,payrollMonthLabel} from './school-payroll-month.mjs?v=1';
const UUID=/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;
const bases={monthly:'Monthly',per_day:'Per day',per_hour:'Per hour',per_period:'Per period'};
const num=v=>(typeof v==='number'||typeof v==='string'&&/^\d+$/.test(v))&&Number.isSafeInteger(Number(v))&&Number(v)>=0?Number(v):null;
export function attendancePayrollMonth(month,currentMonth){
 if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)||month<'1900-01'||!/^\d{4}-(0[1-9]|1[0-2])$/.test(currentMonth)||month>=currentMonth)return null;
 return payrollMonthBounds(month);
}
export function attendancePayrollReady(result,scope,currentMonth){
 const range=attendancePayrollMonth(scope.month,currentMonth);
 if(!range||result?.ready!==true||result.month!==scope.month||result.currency!==scope.currency||result.starts_on!==range.starts_on||
  result.ends_on!==range.ends_on||typeof result.preview_revision!=='string'||!result.preview_revision||result.existing_run_id||(Array.isArray(result.issues)&&result.issues.length))return false;
 if(!Array.isArray(scope.employee_ids)||!scope.employee_ids.length||scope.employee_ids.length>100||new Set(scope.employee_ids).size!==scope.employee_ids.length||
  !scope.employee_ids.every(id=>UUID.test(id))||!Array.isArray(result.lines)||result.lines.length!==scope.employee_ids.length)return false;
 const ids=new Set(scope.employee_ids);
 for(const row of result.lines){
  if(!ids.delete(row.employee_id)||!Array.isArray(row.issues)||row.issues.length||
   ['rate_minor','gross_minor','deductions_minor','net_minor'].some(k=>num(row[k])===null))return false;
  if(Number(row.deductions_minor)>Number(row.gross_minor)||Number(row.gross_minor)-Number(row.deductions_minor)!==Number(row.net_minor))return false;
 }
 return true;
}
const monthAt=(instant,timeZone)=>{
 const p=new Intl.DateTimeFormat('en-CA',{timeZone,year:'numeric',month:'2-digit'}).formatToParts(instant);
 return p.find(x=>x.type==='year').value+'-'+p.find(x=>x.type==='month').value;
};
const previous=month=>{
 const [y,m]=month.split('-').map(Number);
 return new Date(Date.UTC(y,m-2,1)).toISOString().slice(0,7);
};
const issueNames={month_not_closed:'This month has not closed in the school’s time zone.',period_already_exists:'A payroll period already exists.',ineligible_employee:'This employee is not eligible.',missing_attendance:'Attendance or an explicit nonworking status is missing.',missing_salary:'A salary rate has not been configured.',currency_mismatch:'The salary currency does not match this payroll.',legacy_per_period:'Per-period salary needs manual payroll review.',reconcile_work_minutes:'Scheduled and confirmed worked minutes need reconciliation.',amount_exceeds_limit:'A calculated amount exceeds the payroll limit.'};
const issueText=x=>typeof x==='string'?(issueNames[x]||x.replaceAll('_',' ')):typeof x?.message==='string'?x.message:typeof x?.code==='string'?(issueNames[x.code]||x.code.replaceAll('_',' ')):'Review this attendance record.';
export async function mountAttendancePayrollReview(root,{
 active=()=>true,currency,minorDigits=2,timeZone='UTC',now=()=>new Date(),loadRoster,preview,generate,errorText=()=>'',onCreated
}){
 if(!active())return;
 const doc=root.ownerDocument;
 if(!doc.querySelector('link[data-attendance-payroll-style]')){
  const link=doc.createElement('link');link.rel='stylesheet';link.href='./school-attendance-payroll-review.css?v=1';
  link.setAttribute('data-attendance-payroll-style','');doc.head.append(link);
 }
 const e=(tag,text='',cls='')=>{const n=doc.createElement(tag);n.textContent=text;if(cls)n.className=cls;return n;};
 const button=(text,fn,cls='quiet')=>{const n=e('button',text,cls);n.type='button';n.addEventListener('click',fn);return n;};
 const label=(text,control)=>{const n=e('label',text);n.append(control);return n;};
 const live=e('p','','muted');live.setAttribute('role','status');
 const panel=e('section','','attendance-payroll-review stack'),header=e('header','','attendance-payroll-heading'),
  selector=e('section','','card stack'),people=e('div','','attendance-payroll-people'),resultBox=e('section','','stack attendance-payroll-result');
 panel.append(header,selector,live,resultBox);root.replaceChildren(panel);
 const current=()=>active()&&root.isConnected!==false&&root.contains(panel);
 let roster=[],selected=new Set(),version=0,previewDelay=null,pending=false,building=false,ticket=null,receipt=null;
 const month=e('input');month.type='month';month.required=true;
 const today=()=>monthAt(now(),timeZone);
 month.value=month.max=previous(today());month.min='1900-01';
 header.append(e('h2','Attendance payroll review'),e('p','Review the full month of employee attendance before you create a payroll draft. This never approves a pay run, pays anyone, or sends money.','muted'));
 const selectedNote=e('p','','muted');selectedNote.setAttribute('role','status');
 const all=button('Select all loaded staff',()=>{if(building||!current()||roster.length>100)return;selected=new Set(roster.map(r=>r.id));invalidate();drawRoster();});
 const clear=button('Clear selection',()=>{if(building||!current())return;selected.clear();invalidate();drawRoster();});
 const tools=e('div','','row');tools.append(all,clear);
 const check=e('input');check.type='checkbox';
 const attest=label('I reviewed the full month, including employment dates and working or nonworking days, for every selected employee',check);
 const build=button('Create payroll draft',create,'action'),ask=button('Preview payroll',runPreview,'action');
 const actions=e('div','','row');actions.append(ask);
 const fields=e('div','','attendance-payroll-fields');fields.append(label('Closed payroll month',month),e('p','Payroll currency: '+currency,'muted'));
 selector.append(fields,e('h3','Employees'),tools,selectedNote,people,actions);
 const picked=()=>({month:month.value,employee_ids:[...selected].sort(),currency});
 const snapshot=s=>JSON.stringify(s);
 function locks(){
  const range=attendancePayrollMonth(month.value,today());
  ask.disabled=building||pending||!range||!selected.size||selected.size>100;
  all.disabled=building||!roster.length||roster.length>100;clear.disabled=building||!selected.size;month.disabled=building;
  check.disabled=building||!ticket;build.disabled=building||!check.checked||!ticket||snapshot(picked())!==ticket.sig||
    Date.now()-ticket.at>15*60*1000||!attendancePayrollReady(ticket.data,picked(),today());
  for(const n of people.querySelectorAll('input'))n.disabled=building;
 }
 function invalidate(){
  clearTimeout(previewDelay);
  version++;pending=false;ticket=null;receipt=null;check.checked=false;
  resultBox.replaceChildren();live.textContent='';locks();
  if(current()&&!ask.disabled)previewDelay=setTimeout(()=>void runPreview(),350);
 }
 month.addEventListener('input',invalidate);month.addEventListener('change',locks);check.addEventListener('input',locks);
 function drawRoster(){
  people.replaceChildren();selectedNote.textContent=selected.size+' selected of '+roster.length+' loaded eligible staff. Maximum 100 per draft.';
  if(!roster.length){people.append(e('p','No eligible staff were returned.','muted'));locks();return;}
  for(const row of roster){
   const c=e('input');c.type='checkbox';c.checked=selected.has(row.id);
   c.addEventListener('input',()=>{if(!current()||building)return;if(c.checked){if(selected.size>=100){c.checked=false;live.textContent='Select no more than 100 employees in one draft.';return;}selected.add(row.id);}else selected.delete(row.id);
    invalidate();selectedNote.textContent=selected.size+' selected of '+roster.length+' loaded eligible staff. Maximum 100 per draft.';
   });
   const person=label(row.name,c);person.className='attendance-payroll-person';people.append(person);
  }
  locks();
 }
 function display(data,scope){
  const lines=Array.isArray(data?.lines)?data.lines:[],known=new Map(roster.map(r=>[r.id,r.name])),section=e('section','','card stack'),heading=e('div','','attendance-payroll-preview-heading');
  heading.append(e('h3','Month review'),e('p',(payrollMonthLabel(scope.month)??scope.month)+' · '+currency,'muted'));section.append(heading);
  const cash=value=>num(value)===null?'Not available':new Intl.NumberFormat(undefined,{style:'currency',currency,minimumFractionDigits:minorDigits,maximumFractionDigits:minorDigits}).format(Number(value)/10**minorDigits);
  const totals=attendancePayrollReady(data,scope,today())?payrollTotals(lines):null;
  if(totals){
   const group=e('dl','','attendance-payroll-numbers');
   for(const [label,key] of [['Gross','gross_minor'],['Deductions','deductions_minor'],['Net','net_minor']]){
    const item=e('div');item.append(e('dt',label),e('dd',cash(totals[key])));group.append(item);
   }
   section.append(e('h4','Selected employee totals · preview only'),group);
  }
  for(const x of lines.filter(row=>scope.employee_ids.includes(row?.employee_id))){
   const row=e('article','','attendance-payroll-entry'),top=e('header');
   top.append(e('strong',typeof x.display_name==='string'?x.display_name:known.get(x.employee_id)||'Employee'),e('span',(bases[x.basis]||'Salary basis unavailable')+' · '+cash(x.rate_minor),'muted'));row.append(top);
   const vals=e('dl','','attendance-payroll-numbers');
   for(const [k,v] of [['Gross',cash(x.gross_minor)],['Deductions',cash(x.deductions_minor)],['Net',cash(x.net_minor)],['Marked days',num(x.marked_days)??'Not available'],['Unpaid days',num(x.unpaid_days)??'Not available'],['Scheduled minutes',num(x.scheduled_minutes)??'Not available'],['Unpaid minutes',num(x.unpaid_minutes)??'Not available']]){
    const cell=e('div');cell.append(e('dt',k),e('dd',String(v)));vals.append(cell);
   }
   row.append(vals);
   if(Array.isArray(x.issues)&&x.issues.length){const issues=e('ul','','attendance-payroll-issues');for(const item of x.issues)issues.append(e('li',issueText(item)));row.append(issues);}
   const missing=Array.isArray(x.missing_dates)?x.missing_dates.filter(day=>typeof day==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(day)):[];
   if(missing.length)row.append(e('p','Dates needing attendance: '+missing.join(', '),'attendance-payroll-issues'));
   section.append(row);
  }
  if(Array.isArray(data?.issues)&&data.issues.length){const issues=e('ul','','attendance-payroll-issues');for(const item of data.issues)issues.append(e('li',issueText(item)));section.append(issues);}
  if(!lines.length)section.append(e('p','No reviewed salary lines were returned. No draft can be created.','note warn'));
  if(data?.existing_run_id)section.append(e('p','A pay run already exists for this month. No duplicate draft can be created.','note warn'));
  if(!attendancePayrollReady(data,scope,today()))section.append(e('p','Resolve the missing or incomplete evidence before trying again. A blank or unmarked attendance entry is not treated as unpaid.','note warn'));
  else{const form=e('div','','attendance-payroll-confirm stack');form.append(attest,build);section.append(form);}
  resultBox.replaceChildren(section);locks();
 }
 async function runPreview(){
  clearTimeout(previewDelay);
  if(!current()||pending||building||!attendancePayrollMonth(month.value,today())||!selected.size||selected.size>100)return;
  const seq=++version,scope=picked(),sig=snapshot(scope);pending=true;ticket=null;receipt=null;check.checked=false;
  resultBox.replaceChildren();live.textContent='Checking the full month of attendance…';locks();
  try{
   const data=await preview(scope);if(!current()||seq!==version||sig!==snapshot(picked()))return;
   if(!data||!Array.isArray(data.lines))throw Error();
   if(attendancePayrollReady(data,scope,today()))ticket={data,sig,at:Date.now()};
   display(data,scope);live.textContent=ticket?'Preview is ready to review.':'Preview found issues that block draft creation.';
  }catch(e){if(current()&&seq===version)live.textContent=errorText(e)||'Unable to preview this month. No draft was created.';}
  finally{if(current()&&seq===version){pending=false;locks();}}
 }
 async function create(){
  if(!current()||building||receipt||!check.checked)return;
  const scope=picked();
  if(!ticket||snapshot(scope)!==ticket.sig||Date.now()-ticket.at>15*60*1000||!attendancePayrollReady(ticket.data,scope,today())){
   invalidate();live.textContent='This preview is no longer current. Preview the month again.';return;
  }
  const revision=ticket.data.preview_revision;
  building=true;locks();live.textContent='Creating payroll draft…';
  try{
   const data=await generate({...scope,review_full_month:true,preview_revision:revision});
   if(!current())return;if(data?.status!=='draft'||!UUID.test(data.run_id))throw Error();
   receipt=data;ticket=null;check.checked=false;live.textContent='Payroll draft created. It has not been approved or paid.';locks();
   if(typeof onCreated==='function')try{await onCreated(data);}catch{}
  }catch(e){
   if(current()){ticket=null;check.checked=false;live.textContent=errorText(e)||'Draft creation was not confirmed. Preview again before retrying.';}
  }finally{if(current()){building=false;locks();}}
 }
 async function rosterFetch(){
  live.textContent='Loading eligible staff…';
  try{
   const rows=await loadRoster();if(!current())return;
   if(!Array.isArray(rows))throw Error();
   const map=new Map();
   for(const item of rows){const id=item?.employee_id??item?.user_id;if(UUID.test(id)&&item?.eligible!==false&&!map.has(id))map.set(id,{id,name:typeof item.display_name==='string'?item.display_name:'Staff member'});}
   roster=[...map.values()].slice(0,100);drawRoster();live.textContent=map.size>100?'Only the first 100 eligible records can be selected in this review.':'';
  }catch(e){if(current()){live.textContent=errorText(e)||'Eligible staff could not be loaded.';people.replaceChildren(button('Retry staff list',rosterFetch));locks();}}
 }
 locks();await rosterFetch();
}

