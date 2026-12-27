import {payrollMonthBounds,payrollTotals,payrollMonthLabel} from './school-payroll-month.mjs?v=1';
export function payrollRuleGross(rateMinor,completedUnits,max=1000000000000) {
 const raw=String(completedUnits??'').trim();
 if(!/^\d{1,8}$/.test(raw)||!Number.isSafeInteger(Number(rateMinor))||Number(rateMinor)<=0)return null;
 const total=Number(rateMinor)*Number(raw);
 return Number.isSafeInteger(total)&&total<=max?total:null;
}
export async function mountPayroll(root,{api,rpc,schoolId,canPrepare=false,canApprove=false,canOpenTeachers=false,mountAttendanceReview=null}) {
 const el=(tag,text)=>{const v=document.createElement(tag);if(text!==undefined)v.textContent=text;return v};
 const state=el('p','Loading payroll…'),view=el('section'),runsPanel=el('section');
 root.classList?.add('payroll-workspace');runsPanel.className='card stack payroll-runs-panel';view.className='stack';
 if(document.head&&!document.querySelector?.('link[data-payroll-style]')){
  const css=el('link');css.rel='stylesheet';css.href='./school-payroll-workspace.css?v=1';css.setAttribute('data-payroll-style','');document.head.append(css);
 }
 state.setAttribute('role','status');
 runsPanel.append(el('h2',canPrepare?'Pay runs':'My payslips'),el('p','Internal records only. Approving a payroll does not pay staff or calculate taxes.'),state,view);
 if(canPrepare){
  const intro=el('section');intro.className='card stack payroll-salary-note';
  intro.append(el('h2','Teacher salaries'),el('p','Set each teacher’s monthly, daily or hourly rate in Teachers → Salary. This panel is for payroll drafts and payslips.'));
  const link=el('button','Open Teachers');link.type='button';link.className='quiet';link.dataset.target='Teachers';
  if(canOpenTeachers)intro.append(link);
  if(typeof mountAttendanceReview==='function'){
   const review=el('details'),body=el('div');review.className='card stack payroll-attendance-review';
   review.append(el('summary','Create payroll from attendance'),body);
   let revision=0;
   review.addEventListener('toggle',async()=>{
    const n=++revision,current=()=>review.open&&review.isConnected&&revision===n;
    if(!current()){body.replaceChildren();return;}
    body.textContent='Loading attendance payroll review…';
    try{await mountAttendanceReview(body,current,async result=>{
     if(!current()||result?.status!=='draft')return;
     await loadRuns();if(current())state.textContent='Attendance payroll draft added. Review and approve it separately.';
    });}catch{if(current())body.textContent='Could not load the attendance payroll review. Close and reopen to retry.';}
   });
   root.replaceChildren(intro,review,runsPanel);
  }else root.replaceChildren(intro,runsPanel);
 }else root.replaceChildren(runsPanel);
 const encode=encodeURIComponent, base='/rest/v1/', scope='school_id=eq.'+encode(schoolId);
 const money=(x,c)=>{const f=new Intl.NumberFormat(undefined,{style:'currency',currency:c});return f.format(Number(x)/10**f.resolvedOptions().maximumFractionDigits)};
 const renderWait=async fn=>{state.textContent='Saving…';try{await fn();await refresh();state.textContent='Saved.';}catch{state.textContent='Could not save. Check the entries and your permissions.'}};
 function form(fields,caption,fn){
  const f=el('form');for(const [name,title,type,options,preset] of fields){
   const l=el('label',title+' '),i=el(options?'select':'input');i.name=name;i.required=true;
   if(options){for(const [key,label] of options){const o=el('option',label);o.value=key;i.append(o);}}
   else{i.type=type;if(type==='number'){i.min='0';i.max='1000000000000';i.step='1';}if(preset!==undefined)i.value=preset;}
   l.append(i);f.append(l);
  }
  const b=el('button',caption);b.type='submit';f.append(b);
  f.addEventListener('submit',e=>{e.preventDefault();const v=Object.fromEntries(new FormData(f));b.disabled=true;void renderWait(()=>fn(v)).finally(()=>b.disabled=false);});
  return f;
 }
 function payRuleCalculator(editor,run){
  const employee=editor.querySelector('[name=employee]'),gross=editor.querySelector('[name=gross]');
  if(!employee||!gross)return;
  const region=el('section'),note=el('p'),controls=el('div');note.setAttribute('role','status');
  region.append(note,controls);editor.insertBefore(region,editor.querySelector('[type=submit]'));
  let generation=0,currentRule=null;
  async function check(){
   const id=employee.value,n=++generation;currentRule=null;controls.replaceChildren();note.textContent='';
   if(!id)return;
   try{
    const rule=await rpc('schools_teacher_pay_rule',{p_school_id:schoolId,p_teacher_id:id});
    if(!editor.isConnected||n!==generation)return;
    if(rule?.configured!==true||!['monthly','per_day','per_hour','per_period'].includes(rule.basis))return;
    if(rule.currency!==run.currency){note.textContent='This teacher’s rate uses '+rule.currency+'. Open payroll in that currency to use it.';return;}
    currentRule=rule;
    const unit={monthly:'month',per_day:'day',per_hour:'hour',per_period:'period'}[rule.basis],digits=Number(rule.minor_digits);
    const amount=new Intl.NumberFormat(undefined,{style:'currency',currency:rule.currency,
     minimumFractionDigits:digits,maximumFractionDigits:digits}).format(Number(rule.rate_minor)/10**digits);
    if(['monthly','per_hour'].includes(rule.basis)){note.textContent='Configured salary: '+amount+' per '+unit+'. Enter the approved gross for this payroll period.';return;}
    note.textContent='Configured rate: '+amount+' per '+unit+'. Enter the approved number of payable '+unit+'s.';
    const label=el('label','Payable '+unit+'s'),units=el('input'),use=el('button','Use calculated gross');
    units.type='number';units.min='0';units.step='1';units.inputMode='numeric';use.type='button';use.className='quiet';label.append(units);controls.append(label,use);
    use.addEventListener('click',()=>{
     if(!editor.isConnected||n!==generation||currentRule!==rule||employee.value!==id)return;
     const computed=payrollRuleGross(rule.rate_minor,units.value);
     if(computed===null){note.textContent='Enter a valid whole number of payable '+unit+'s.';return;}
     gross.value=String(computed);note.textContent='Gross amount filled in. Review the payroll line before saving.';
    });
   }catch{if(editor.isConnected&&n===generation)note.textContent='No accessible teacher pay rule. You can enter gross pay manually.';}
  }
  employee.addEventListener('change',()=>{gross.value='';void check();});void check();
 }
 async function refresh(){
  const runs=await api(base+'school_payroll_runs?'+scope+'&order=starts_on.desc&limit=30');
  if(!Array.isArray(runs))throw Error('Missing payroll periods');
  const list=el('section');list.className='stack payroll-run-list';
  if(canPrepare){
   const counts=el('div');counts.className='payroll-run-metrics';
   for(const [label,count] of [['Drafts',runs.filter(r=>r.status==='draft').length],['Approved or closed',runs.filter(r=>['approved','closed'].includes(r.status)).length]]){
    const card=el('div');card.className='payroll-run-metric';card.append(el('strong',String(count)),el('span',label));counts.append(card);
   }
   list.append(counts,el('p','Counts reflect the latest '+runs.length+' loaded periods.'));
  }
  if(canPrepare)list.append(form([['month','Payroll month','month'],['currency','Currency code','text',null,'GBP']],
   'Create monthly draft',v=>{
    const range=payrollMonthBounds(v.month);if(!range)throw Error('Invalid payroll month');
    return rpc('schools_open_payroll',{p_school_id:schoolId,p_starts_on:range.starts_on,p_ends_on:range.ends_on,p_currency:v.currency.trim().toUpperCase()});
   }));
  if(!runs.length)list.append(el('p',canPrepare?'No payroll periods.':'No approved payslips.'));
  for(const r of runs){
   const panel=el('details'),summary=el('summary'),detail=el('div');
   panel.className='payroll-run';summary.className='payroll-run-summary';detail.className='stack payroll-run-detail';
   const month=String(r.starts_on??'').slice(0,7),bounds=payrollMonthBounds(month);
   const heading=bounds?.starts_on===r.starts_on&&bounds.ends_on===r.ends_on?payrollMonthLabel(month):r.starts_on+' to '+r.ends_on;
   const title=el('strong',heading),badge=el('span',r.status==='draft'?'Draft':String(r.status??'').replaceAll('_',' '));
   badge.className=r.status==='draft'?'payroll-run-badge draft':'payroll-run-badge';
   const currency=el('small',r.currency);summary.append(title,currency,badge);panel.append(summary,detail);list.append(panel);
   panel.addEventListener('toggle',async()=>{
    if(!panel.open)return;
    detail.replaceChildren(el('p','Loading…'));
    try{
     const rows=await api(base+'school_payroll_lines?'+scope+'&run_id=eq.'+encode(r.id)+'&order=employee_name.asc&limit=101');
     detail.replaceChildren();
     if(!rows.length)detail.append(el('p','No payroll lines.'));
     const totals=rows.length<=100?payrollTotals(rows):null;
     if(totals){const metrics=el('div');metrics.className='payroll-run-metrics';for(const [label,key] of [['Gross','gross_minor'],['Deductions','deductions_minor'],['Net','net_minor']]){const card=el('div');card.className='payroll-run-metric';card.append(el('strong',money(totals[key],r.currency)),el('span',label));metrics.append(card);}detail.append(metrics);}
     else if(rows.length)detail.append(el('p','Full run totals are unavailable for this list.'));
     for(const row of rows.slice(0,100))detail.append(el('p',row.employee_name+' · Gross '+money(row.gross_minor,r.currency)+' · Deductions '+money(row.deductions_minor,r.currency)+' · Net '+money(row.net_minor,r.currency)));
     if(r.status==='draft'&&canPrepare){
      const options=await rpc('schools_payroll_staff_options',{p_school_id:schoolId,p_query:''});
      if(options.length){
       const editor=form([['employee','Employee',null,options.map(x=>[x.user_id,x.display_name])],['gross','Gross in minor units','number'],['deductions','Deductions in minor units','number']],
        'Save payroll line',v=>rpc('schools_save_payroll_line',{p_school_id:schoolId,p_run_id:r.id,p_employee_id:v.employee,p_gross_minor:Number(v.gross),p_deductions_minor:Number(v.deductions)}));
       detail.append(editor);
       payRuleCalculator(editor,r);
      }
      else detail.append(el('p','Add staff to the HR directory before preparing payroll.'));
     }
     if(r.status==='draft'&&canApprove&&rows.length>100)detail.append(el('p','Approval is unavailable here because this page does not show all lines.'));
     if(r.status==='draft'&&canApprove&&rows.length&&rows.length<=100){
      detail.append(form([['confirm','Type APPROVE to freeze the period','text']],'Approve and freeze payroll',v=>{
       if(v.confirm!=='APPROVE')throw Error('Confirmation required');
       return rpc('schools_approve_payroll',{p_school_id:schoolId,p_run_id:r.id});
      }));
     }
    }catch{detail.replaceChildren(el('p','Could not load this payroll period.'));}
   });
  }
  view.replaceChildren(list);
 }
 async function loadRuns(){
  try{await refresh();state.textContent='';}
  catch{state.textContent='Could not load payroll for this school.';}
 }
 await loadRuns();
}

