export async function mountMonthlyPayroll(root,{api,rpc,schoolId,canPrepare=false,canOpenTeachers=false,onOwnCreditShown=null}) {
 const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n};
 const btn=(text,fn,cls='quiet')=>{const n=el('button',text,cls);n.type='button';n.addEventListener('click',fn);return n};
 const call=(action,input={})=>rpc('schools_monthly_salary',{p_school_id:schoolId,p_action:action,p_input:input});
 const money=(amount,c,d)=>{if(amount==null||!c)return '—';try{const f=new Intl.NumberFormat(undefined,{style:'currency',currency:c});return f.format(Number(amount)/10**(d??f.resolvedOptions().maximumFractionDigits));}catch{return '—'}};
 const monthName=m=>new Date(m+'T12:00:00Z').toLocaleDateString(undefined,{month:'long',year:'numeric',timeZone:'UTC'});
 const basisName=b=>({monthly:'Monthly',per_day:'Per day',per_hour:'Per hour',per_period:'Per period'})[b]??'Not configured';
 const minutes=m=>Math.floor(Number(m||0)/60)+'h '+Math.round(Number(m||0)%60)+'m';
 const statusName=s=>({accruing:'Accruing',pending_generation:'Awaiting generation',generated:'Awaiting credit',credited:'Credited',unrecorded:'No attendance record',clock_in_open:'Clock-in open',clocked:'Clocked',paid_leave:'Paid leave',unpaid_leave:'Unpaid leave'})[s]??String(s||'').replaceAll('_',' ');
 if(!document.querySelector('link[data-monthly-payroll]')){const link=el('link');link.rel='stylesheet';link.href='./school-monthly-payroll.css?v=1';link.dataset.monthlyPayroll='';document.head.append(link)}
 root.classList.add('monthly-payroll');
 const shell=el('section',undefined,'mp-shell'),header=el('header',undefined,'mp-header'),headText=el('div'),controls=el('div',undefined,'mp-actions');
 headText.append(el('h2',canPrepare?'Monthly payroll':'My salary'),el('p',canPrepare?'Track earnings, review generated bills and record payments.':'Follow your attendance and earnings before payday.'));
 const reload=btn('Refresh',()=>void load());controls.append(reload);header.append(headText,controls);
 const nav=el('nav',undefined,'mp-tabs'),notice=el('p','Loading payroll…','mp-notice'),body=el('section',undefined,'mp-content');
 notice.setAttribute('role','status');shell.append(header,nav,notice,body);root.replaceChildren(shell);
 let cfg,months=[],tab='current',chosen,offset=0,revision=0,selected=null;
 const tabs=[['current','This month'],['past','Past bills'],['legacy','Previous payroll records']];
 if(canPrepare)tabs.splice(2,0,['settings','Settings']);
 for(const [id,label] of tabs){const b=btn(label,()=>{tab=id;offset=0;selected=null;void load()},'mp-tab');b.dataset.tab=id;nav.append(b)}
 const mark=()=>Array.from(nav.children).forEach(b=>{b.setAttribute('aria-pressed',String(b.dataset.tab===tab));b.classList.toggle('active',b.dataset.tab===tab)});
 const net=r=>r.net_minor==null?null:Number(r.net_minor)-Number(r.manual_minor??0);
 const value=(r,a)=>money(a,r.currency,r.minor_digits);
 function card(label,val,sub){const c=el('div',undefined,'mp-metric');c.append(el('span',label),el('strong',val));if(sub)c.append(el('small',sub));return c}
 function field(label,input){const l=el('label',label);l.append(input);return l}
 function badge(s){const e=el('span',statusName(s),'mp-badge '+s);return e}
 function metricGrid(rows,live){const grid=el('div',undefined,'mp-metrics');const known=rows.filter(r=>!r.issue&&r.currency);const currencies=[...new Set(known.map(r=>r.currency))];
  if(currencies.length===1){const r=known[0],sum=key=>known.reduce((a,x)=>a+Number(x[key]??0),0);grid.append(card(live?'Gross earned':'Gross salary',value(r,sum('gross_minor')),'Loaded bills'),card('Deductions',value(r,sum('deduction_minor')+sum('manual_minor'))),card(live?'Estimated net':'Net payable',value(r,known.reduce((a,x)=>a+net(x),0))));}
  else if(currencies.length>1)grid.append(card('Currencies',String(currencies.length),'Amounts shown individually'));
  grid.append(card(live?'Employees shown':'Bills shown',String(rows.length),live?'Live estimate':rows.filter(x=>x.status==='credited').length+' credited'));return grid}
 function dataTable(headers){const wrap=el('div',undefined,'mp-table-scroll'),table=el('table'),head=el('thead'),tr=el('tr'),tbody=el('tbody');for(const h of headers)tr.append(el('th',h));head.append(tr);table.append(head,tbody);wrap.append(table);return {wrap,tbody}}
 function showError(e){notice.textContent=e?.message&&e.message.length<220?e.message:'Could not complete payroll action. Please try again.'}
 async function detail(row,target,mon){
  const serial=++revision;selected=row.employee_id;target.replaceChildren(el('p','Loading daily breakdown…'));notice.textContent='';
  try{
   const r=await call('detail',{month:mon,employee_id:row.employee_id});if(serial!==revision||!target.isConnected)return;
   target.replaceChildren();const title=el('div',undefined,'mp-detail-head');title.append(el('h3',r.employee_name+' · '+monthName(mon)),badge(r.status));target.append(title);
   if(r.issue){target.append(el('p',r.issue+' — set a supported salary rule before crediting.','mp-warning'));}
   else{
    const metrics=el('div',undefined,'mp-metrics');metrics.append(card('Salary basis',basisName(r.basis),value(r,r.rate_minor)),card('Paid activity',r.basis==='per_hour'?minutes(r.worked_minutes):String(r.worked_days)+' days'),card('Automatic deductions',value(r,r.deduction_minor)),card(['accruing','pending_generation'].includes(r.status)?'Attendance-based estimate':'Net bill',value(r,net(r))));target.append(metrics);
    if(r.template)target.append(el('p','Pay rule: '+r.template+' · Absence deduction '+value(r,r.deduction_day_minor)+' / day · Shortfall '+value(r,r.deduction_hour_minor)+' / hour','mp-muted'));
    if(Number(r.unresolved_days)>0)target.append(el('p',r.unresolved_days+' days have missing or incomplete attendance. Review them before marking this bill credited. Unrecorded days are not treated as absence.','mp-warning'));
    const t=dataTable(['Date','Attendance','Scheduled','Payable time','Gross','Deductions','Net']);
    for(const d of r.daily??[]){
     const tr=el('tr');
     for(const x of [new Date(d.date+'T12:00:00Z').toLocaleDateString(undefined,{day:'numeric',month:'short',timeZone:'UTC'}),statusName(d.status)+(d.pending_attendance?' · Pending review':d.open_clock?' · Open clock':''),minutes(d.scheduled_minutes),minutes(d.worked_minutes),value(r,d.gross_minor)])tr.append(el('td',x));
     const deduction=el('td',value(r,d.deduction_minor));
     if(typeof d.attendance_deduction_reason==='string'&&d.attendance_deduction_reason.trim()&&Number(d.attendance_deduction_requested_minor)>0){
      const applied=Number(d.attendance_deduction_minor)||0,requested=Number(d.attendance_deduction_requested_minor);
      deduction.append(el('p','Staff attendance: '+value(r,applied)+' · '+d.attendance_deduction_reason,'mp-muted'));
      if(applied<requested)deduction.append(el('p','Limited to the amount payable for this date.','mp-muted'));
     }
     tr.append(deduction,el('td',value(r,d.net_minor)));t.tbody.append(tr);
    }
    target.append(el('h4','Daily earnings'),t.wrap);
   }
   if(r.adjustments?.length){target.append(el('h4','Additional deductions'));for(const a of r.adjustments){const item=el('div',undefined,'mp-adjustment');item.append(el('span',a.reason),el('strong',value(r,a.amount_minor)));target.append(item)}}
   if(r.credited_at){
    target.append(el('p','Credited on '+new Date(r.credited_at).toLocaleString()+(r.credit_note?' · '+r.credit_note:''),'mp-success'));
    if(r.status==='credited'&&typeof onOwnCreditShown==='function')void Promise.resolve(onOwnCreditShown({employeeId:r.employee_id,month:mon})).catch(()=>{});
   }
   if(canPrepare&&cfg.can_edit&&r.status==='generated'){
    const actions=el('section',undefined,'mp-review');actions.append(el('h4','Bill controls'));
    const runAction=async(action,input,button)=>{button.disabled=true;try{await call(action,{month:mon,employee_id:r.employee_id,...input});await load();}catch(e){showError(e);button.disabled=false}};
    const ref=btn('Recalculate from current attendance & salary',()=>{if(confirm('Recalculate this unpaid bill using current salary settings and attendance? Existing manual deductions will be retained.'))void runAction('refresh',{},ref)});actions.append(ref);
    if(!r.issue&&net(r)>0){const f=el('form',undefined,'mp-form'),amount=el('input'),why=el('input'),submit=el('button','Add deduction','action');amount.type='number';amount.min=String(1/10**(r.minor_digits??2));amount.step=amount.min;amount.max=String(net(r)/10**(r.minor_digits??2));amount.required=true;why.required=true;why.maxLength=500;why.placeholder='Reason for deduction';f.append(field('Amount ('+r.currency+')',amount),field('Explanation',why),submit);f.addEventListener('submit',e=>{e.preventDefault();void runAction('deduct',{amount_minor:Math.round(Number(amount.value)*10**(r.minor_digits??2)),reason:why.value},submit)});actions.append(f)}
    if(!r.issue){const f=el('form',undefined,'mp-form'),note=el('input'),credit=el('button','Mark as credited','action');note.required=Number(r.unresolved_days)>0;note.maxLength=500;note.placeholder=note.required?'Explain attendance review':'Payment reference or note';f.append(field(note.required?'Attendance review explanation':'Payment note (optional)',note),credit);f.addEventListener('submit',e=>{e.preventDefault();if(confirm('Confirm this salary was actually paid? This records payment; it does not transfer money. The bill will be locked.'))void runAction('credit',{reason:note.value},credit)});actions.append(f)}target.append(actions);
   }
  }catch(e){if(serial===revision&&target.isConnected){target.replaceChildren(el('p','Could not load this bill.'));showError(e)}}
 }
 async function showList(mon,serial){
  const rows=await call('list',{month:mon,offset});if(serial!==revision)return;
  body.append(metricGrid(rows,tab==='current'));const list=el('div',undefined,'mp-list');body.append(list);
  if(!rows.length){list.append(el('p',tab==='current'?'No employees or salary activity available.':'No generated bills for this month yet.','mp-empty'));if(offset>0)list.append(btn('Previous page',()=>{offset=Math.max(0,offset-50);void load()}));return}
  for(const r of rows){const item=el('article',undefined,'mp-bill'),line=el('button',undefined,'mp-bill-line'),left=el('div'),right=el('div'),section=el('section',undefined,'mp-detail');line.type='button';section.hidden=true;
   left.append(el('strong',r.employee_name),el('small',basisName(r.basis)+(r.issue?' · '+r.issue:'')));right.append(el('strong',value(r,net(r))),badge(r.status));line.append(left,right,el('span','›','mp-chevron'));line.setAttribute('aria-expanded','false');item.append(line,section);list.append(item);
   line.addEventListener('click',()=>{const open=section.hidden;for(const x of list.querySelectorAll('.mp-detail')){x.hidden=true;x.previousElementSibling.setAttribute('aria-expanded','false')}if(!open){selected=null;revision++;return}section.hidden=false;line.setAttribute('aria-expanded','true');void detail(r,section,mon)});
  }
  const pager=el('div',undefined,'mp-actions');const prev=btn('Previous',()=>{offset=Math.max(0,offset-50);void load()}),next=btn('Next',()=>{offset+=50;void load()});prev.disabled=offset===0;next.disabled=rows.length<50;pager.append(prev,el('span','Page '+(Math.floor(offset/50)+1)),next);body.append(pager)
 }
 async function legacy(serial){const base='/rest/v1/',scope='school_id=eq.'+encodeURIComponent(schoolId);const runs=await api(base+'school_payroll_runs?'+scope+'&order=starts_on.desc&limit=30&offset='+offset);if(serial!==revision)return;body.append(el('p','Read-only records created using the previous payroll workflow.','mp-muted'));
  for(const r of runs){const p=el('details',undefined,'mp-bill'),s=el('summary',monthName(r.starts_on)+' · '+r.status),d=el('div',undefined,'mp-detail');p.append(s,d);body.append(p);p.addEventListener('toggle',async()=>{if(!p.open)return;d.textContent='Loading…';try{const lines=await api(base+'school_payroll_lines?'+scope+'&run_id=eq.'+encodeURIComponent(r.id)+'&order=employee_name.asc&limit=100');d.replaceChildren();for(const l of lines)d.append(el('p',l.employee_name+' · '+money(l.net_minor,r.currency)+' net · '+money(l.deductions_minor,r.currency)+' deductions'));if(!lines.length)d.append(el('p','No accessible lines.'))}catch{d.textContent='Could not load records.'}})}
  const p=el('div',undefined,'mp-actions'),a=btn('Previous',()=>{offset=Math.max(0,offset-30);void load()}),b=btn('Next',()=>{offset+=30;void load()});a.disabled=!offset;b.disabled=runs.length<30;p.append(a,b);body.append(p)
 }
 async function load(){
  const serial=++revision;selected=null;mark();notice.textContent='Loading payroll…';reload.disabled=true;
  try{
   cfg=await call('settings');if(serial!==revision||!root.isConnected)return;
   body.replaceChildren();
   if(tab==='current'){body.append(el('h3',monthName(cfg.current_month)),el('p','Live estimate through '+cfg.today+'. Days without a staff attendance mark or a completed clock record are pending and are not counted in the monthly estimate.','mp-muted'));await showList(cfg.current_month,serial)}
   else if(tab==='past'){months=await call('months');if(serial!==revision)return;const prev=new Date(cfg.current_month+'T12:00:00Z');prev.setUTCMonth(prev.getUTCMonth()-1);const previous=prev.toISOString().slice(0,10);months=[...new Set([previous,...months])].sort().reverse();if(!chosen||!months.includes(chosen))chosen=months[0];const select=el('select');for(const m of months){const o=el('option',monthName(m));o.value=m;select.append(o)}select.value=chosen;select.addEventListener('change',()=>{chosen=select.value;offset=0;void load()});body.append(field('Bill month',select),el('p','Bills generate on day '+cfg.generation_day+' of the following month.','mp-muted'));await showList(chosen,serial)}
   else if(tab==='legacy')await legacy(serial);
   else {const panel=el('section',undefined,'mp-setting');panel.append(el('h3','Automatic bill generation'),el('p','After a calendar month ends, its salary bills are generated automatically on the selected day of the next month. No bank transfer is made.'));const f=el('form',undefined,'mp-form'),day=el('select');for(let i=1;i<=28;i++){const o=el('option',String(i));o.value=String(i);day.append(o)}day.value=String(cfg.generation_day);day.disabled=!cfg.can_edit;const save=el('button','Save settings','action');save.disabled=!cfg.can_edit;f.append(field('Generation day of the next month',day),save);f.addEventListener('submit',async e=>{e.preventDefault();save.disabled=true;try{cfg=await call('settings',{generation_day:Number(day.value)});notice.textContent='Generation day saved.'}catch(e){showError(e)}finally{save.disabled=false}});panel.append(f,el('p','Automatic billing starts with '+monthName(cfg.first_month)+'. The current month remains an estimate until it closes.','mp-muted'));if(canOpenTeachers){const link=btn('Open Teachers salary settings',()=>{});link.dataset.target='Teachers';panel.append(link)}body.append(panel)}
   if(serial===revision)notice.textContent='';
  }catch(e){if(serial===revision)showError(e)}finally{if(serial===revision)reload.disabled=false}
 }
 await load();
 const timer=setInterval(()=>{if(!root.isConnected){clearInterval(timer);return}if(tab==='current'&&!selected&&!document.hidden&&!reload.disabled)void load()},60000);
}
