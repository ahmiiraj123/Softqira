/* Mount using the authenticated, route-scoped workspace clients. */
export const RECOMMENDED_MEMBERSHIPS = [
  {name:'Essential', caption:'Core school operations', features:['Admissions and student records','Attendance and timetable','Parent and student portals','School announcements']},
  {name:'Growth', caption:'For schools managing fees and activities', features:['Admissions and student records','Attendance and timetable','Parent and student portals','School announcements','Fees and bank payment slips','Exams and reporting','Library and transport']},
  {name:'Complete', caption:'For finance, people and campus teams', features:['Admissions and student records','Attendance and timetable','Parent and student portals','School announcements','Fees and bank payment slips','Exams and reporting','Library and transport','Staff attendance and leave','Payroll and campus operations']},
];
const featureOptions=RECOMMENDED_MEMBERSHIPS.at(-1).features;
const maximumMinor=1000000000000;
const currencyFormat=c=>new Intl.NumberFormat('en-GB',{style:'currency',currency:c});
const decimals=c=>currencyFormat(c).resolvedOptions().maximumFractionDigits;
export function majorToMinor(value,currency){
 const raw=String(value??'').trim(), units=decimals(currency);
 if(!/^\d+(?:\.\d+)?$/.test(raw)||raw.length>40)throw Error('Enter a valid non-negative price.');
 const [whole,part='']=raw.split('.');
 if(part.length>units)throw Error('Enter no more than '+units+' decimal places for '+currency+'.');
 const minor=Number(BigInt(whole)*10n**BigInt(units)+BigInt(part.padEnd(units,'0')||'0'));
 if(!Number.isSafeInteger(minor)||minor>maximumMinor)throw Error('The price is over the allowed maximum.');
 return minor;
}
function minorToMajor(price,currency){
 const size=decimals(currency);
 return (Number(price)/10**size).toFixed(size);
}
function cleanFeatures(values){
 const unique=[...new Set(values.map(v=>v.trim()).filter(Boolean))];
 if(unique.length>30||unique.some(v=>v.length>160))throw Error('Use up to 30 features, each no more than 160 characters.');
 return unique;
}
function iso(d){return d.toISOString().slice(0,10);}
function displayDate(v){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(v??''))return '—';
 return new Intl.DateTimeFormat('en-GB',{dateStyle:'medium',timeZone:'UTC'}).format(new Date(v+'T12:00:00Z'));
}
export function periodEnd(start,interval){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(start??''))return '';
 const year=Number(start.slice(0,4)),month=Number(start.slice(5,7))-1,day=Number(start.slice(8,10));
 if(year<100||year>9998||month<0||month>11||day<1||day>31)return '';
 try{
   if(iso(new Date(Date.UTC(year,month,day)))!==start)return '';
   const next=month+(interval==='yearly'?12:1), last=new Date(Date.UTC(year,next+1,0)).getUTCDate();
   return iso(new Date(Date.UTC(year,next,Math.min(day,last))));
 }catch{return '';}
}
export function assignmentState(a,today){
 return a.ended_at?'Ended':a.starts_on>today?'Scheduled':a.ends_on<=today?'Ended':'Current';
}
export function overlapsAssignment(items,start,end){
 return items.find(a=>a.starts_on<end&&a.ends_on>start);
}
function price(v){
 const format=currencyFormat(v.currency), major=Number(v.price_minor)/10**decimals(v.currency);
 return format.format(major)+(v.billing_interval==='yearly'?' / year':' / month');
}
const adminErrors=new Map([
 ['Only one membership start is allowed per calendar month; upgrade the existing membership or start next month','This school already started a membership in that calendar month. If the earlier term is still open, resume it or change its plan. Otherwise, decline the request so the owner can submit a fresh request in a later eligible month.'],
 ['Assignment overlaps existing entitlement','These dates overlap an existing membership. Edit the existing membership, or decline the request and ask for a new one in an eligible term.'],
 ['The requested membership dates overlap another active or scheduled membership; review the schedule','The requested dates overlap another active or scheduled membership. Review the school’s schedule before approving.'],
 ['A membership already started or is scheduled in the requested UTC calendar month; use an eligible existing membership or review the schedule','Another membership starts in the same UTC calendar month. Reuse an eligible membership or review the school’s schedule.'],
 ['The requested membership term is no longer available; ask the owner to submit a new request','The requested term has expired. Decline this request so the owner can submit a new one.'],
 ['Select valid membership dates','Enter valid dates with the end date after today.'],
 ['Invalid membership dates','Enter an end date after the start date.'],
 ['Choose an ended membership that started this month and is still within its original term','This membership can no longer be resumed. Refresh and choose an eligible membership or a later start date.'],
 ['Pending request not found','This request is no longer pending. Refresh to see its current status.'],
 ['Active or scheduled membership not found','This membership is no longer active or scheduled. Refresh to see its current status.'],
 ['Plan not active','That plan is no longer active. Choose another plan or decline the request.'],
 ['School not active','This school is not active. Check its status before changing memberships.'],
 ['Platform authorization required','This action requires verified Platform Admin access.'],
]);
function readableError(error,fallback){
 if(error?.code==='22023'||error?.code==='42501')return adminErrors.get(error.serverMessage)??fallback;

 if(error?.name==='MembershipValidation')return error.message;
 return fallback;
}
function invalid(message){const e=Error(message);e.name='MembershipValidation';return e;}
function mountStyle(doc){
 if(doc.querySelector('link[data-schools-memberships]'))return;
 const css=doc.createElement('link');css.rel='stylesheet';css.href=new URL('./school-memberships.css',import.meta.url).href;
 css.dataset.schoolsMemberships='';doc.head.append(css);
}

export function mountMembershipGate(root,{gate,request,refresh}){
 const doc=root.ownerDocument??document;
 mountStyle(doc);
 const make=(tag,text,cls)=>{const n=doc.createElement(tag);if(text)n.textContent=text;if(cls)n.className=cls;return n;};
 const wrap=make('section','','membership-panel');
 const status=make('p','','membership-message');
 status.setAttribute('role','status');
 const retry=make('button','Check membership status','membership-button membership-secondary');
 retry.type='button';retry.addEventListener('click',refresh);
 if(gate.state==='pending'){
   wrap.append(make('h2','Awaiting approval'),make('p','The platform administrator is reviewing your membership request. The school workspace opens once the membership is active.'));
 }else if(gate.state==='scheduled'){
   wrap.append(make('h2','Membership scheduled'),make('p',gate.assignment?.starts_on?'Access starts '+displayDate(gate.assignment.starts_on)+'.':'Access starts on the approved start date.'));
 }else if(gate.can_request===true){
   wrap.append(make('h2','Choose a membership'),make('p',gate.state==='rejected'?'The previous request was not approved. You can submit another plan for review.':'Choose an active plan and send it to the platform administrator for approval. No payment is taken.'));
   const plans=Array.isArray(gate.plans)?gate.plans:[];
   if(!plans.length){wrap.append(make('p','No plans are available right now. Check back or contact your platform administrator.'));}
   else{
     const f=make('form','','membership-form'),label=make('label','Membership plan','membership-field'),choice=make('select'),details=make('p','','membership-muted');
     const blank=make('option','Select an active plan');blank.value='';choice.append(blank);choice.required=true;
     for(const plan of plans){const opt=make('option',plan.name+' · '+price(plan));opt.value=plan.id;choice.append(opt);}
     choice.addEventListener('change',()=>{details.textContent=plans.find(p=>p.id===choice.value)?.features?.join(' · ')??'';});
     const submit=make('button','Request membership','membership-button membership-primary');submit.type='submit';
     let saving=false;
     f.addEventListener('submit',async e=>{
       e.preventDefault();if(saving||!plans.some(p=>p.id===choice.value))return;
       saving=true;submit.disabled=true;retry.disabled=true;status.textContent='Submitting request…';
       try{await request(choice.value);status.textContent='Request submitted.';refresh();}
       catch{status.textContent='Could not send the request. Check membership status before trying again.';submit.disabled=false;retry.disabled=false;saving=false;}
     });
     label.append(choice);f.append(label,details,submit);wrap.append(f);
   }
 }else{
   wrap.append(make('h2','School workspace unavailable'),make('p','A current membership is required. Ask your school owner or platform administrator to check the school’s membership.'));
 }
 wrap.append(retry,status);root.replaceChildren(wrap);
}
export async function mountMembershipPlans(root,{api,rpc,platform=false,schoolId=null,schoolName='',schoolStatus=null,assignmentOnly=false,approvalWorkflow=false,requestsOnly=false,onRequestChange=()=>{}}){
 const doc=root.ownerDocument??document;
 mountStyle(doc);
 const el=(tag,text,classes)=>{const n=doc.createElement(tag);if(text!==undefined)n.textContent=text;if(classes)n.className=classes;return n;};
 const add=(parent,...children)=>{parent.append(...children);return parent;};
 const panel=(heading,desc)=>add(el('section',undefined,'membership-panel'),el('h3',heading),el('p',desc,'membership-muted'));
 const note=(text,kind='info')=>{const n=el('p',text,'membership-message membership-'+kind);n.setAttribute('role',kind==='error'?'alert':'status');return n;};
 const field=(title,input)=>add(el('label',undefined,'membership-field'),el('span',title),input);
 const group=()=>el('div',undefined,'membership-fields');
 const btn=(text,kind='secondary')=>{const n=el('button',text,'membership-button membership-'+kind);n.type='button';return n;};
 const input=(type,value='')=>{const n=el('input');n.type=type;n.value=value;return n;};
 const select=(opts,selected='')=>{
   const n=el('select');
   for(const [value,label] of opts){const o=el('option',label);o.value=value;n.append(o);}
   n.value=selected;return n;
 };
 const body=el('div',undefined,'membership-content');
 const area=add(el('section',undefined,'school-memberships-ui'),body);
 root.replaceChildren(area);
 let mutation=false, data={plans:[],items:[],current:[],requests:[]}, question=null;
 const isAttached=()=>area.parentNode===root&&root.isConnected!==false;

 function formatItem(a,today){
   const badge=assignmentState(a,today), row=el('li',undefined,'membership-assignment');
   const text=add(el('div'),el('strong',a.plan_name),el('p',price(a)+' · '+displayDate(a.starts_on)+' to '+displayDate(a.ends_on)+' (end date not included)','membership-muted'));
   return add(row,text,el('span',badge+(a.trial?' · Trial':''),'membership-badge membership-'+badge.toLowerCase()));
 }
 function history(items,today){
   if(!items.length)return el('p','No recorded assignments.','membership-empty');
   const d=el('details',undefined,'membership-details'), list=el('ul',undefined,'membership-list');
   for(const a of items)list.append(formatItem(a,today));
   return add(d,el('summary','Assignment history ('+items.length+')'),list);
 }
 function handleForm(form,button,status,act,fallback){
   button.type='submit';form.append(button,status);
   form.addEventListener('submit',async e=>{
     e.preventDefault();if(mutation||!isAttached())return;
     mutation=true;button.disabled=true;status.textContent='Saving…';status.classList.remove('membership-error');
     try{
       const success=await act();
       if(!isAttached())return;
       await refresh(success);
     }catch(error){
       if(isAttached()){
         status.classList.add('membership-error');
         status.textContent=readableError(error,fallback);
       }
     }finally{mutation=false;if(isAttached())button.disabled=false;}
   });
 }
 function planFields(p){
   const form=el('form',undefined,'membership-form');
   const name=input('text',p?.name??''), amount=input('text',p?minorToMajor(p.price_minor,p.currency):''), currency=input('text',p?.currency??'GBP');
   name.required=true;name.maxLength=120;amount.required=true;amount.inputMode='decimal';amount.placeholder='0.00';
   currency.maxLength=3;currency.minLength=3;currency.required=true;currency.pattern='[A-Za-z]{3}';
   const interval=select([['monthly','Monthly'],['yearly','Yearly']],p?.billing_interval??'monthly');
   const features=el('fieldset',undefined,'membership-features');
   features.append(el('legend','Included features'));
   const checks=new Map();
   for(const feature of featureOptions){const c=input('checkbox');c.checked=p?.features?.includes(feature)??false;checks.set(feature,c);features.append(add(el('label'),c,el('span',feature)));}
   const custom=el('textarea');custom.rows=2;custom.value=(p?.features??[]).filter(f=>!checks.has(f)).join('\n');
   function applyPreset(plan){name.value=plan.name;for(const [f,c] of checks)c.checked=plan.features.includes(f);name.focus();}
   add(form,add(group(),field('Plan name',name),field('Price',amount),field('Currency (ISO code)',currency),field('Billing interval',interval)),
      el('p','The price is recorded for reference only. No money is collected.','membership-muted'),features,field('Other features (one per line)',custom));
   const status=note('');
   handleForm(form,btn(p?'Save draft changes':'Create draft','primary'),status,async()=>{
     const code=currency.value.trim().toUpperCase(), title=name.value.trim();
     if(!title||title.length>120||!/^[A-Z]{3}$/.test(code))throw invalid('Enter a plan name and a three-letter currency code.');
     let minor, fs;
     try{minor=majorToMinor(amount.value,code);fs=cleanFeatures([...checks].filter(([,c])=>c.checked).map(([f])=>f).concat(custom.value.split(/\r?\n/)));}catch(e){throw invalid(e.message);}
     await rpc('schools_save_plan',{p_name:title,p_billing_interval:interval.value,p_price_minor:minor,p_currency:code,p_features:fs,p_plan_id:p?.id??null});
     return p?'Draft changes saved.':'Draft created. Activate it before assigning it to a school.';
   },'Could not save this draft. Your entries are still here. Refresh the catalogue if someone else changed its status.');
   return {form,applyPreset};
 }
 function statusAction(plan,target){
   const holder=el('div',undefined,'membership-plan-action'), b=btn(target==='active'?'Activate draft':'Archive plan',target==='active'?'primary':'quiet');
   b.addEventListener('click',()=>{
     if(mutation||!isAttached())return;
     if(question)question();
     const prompt=el('div',undefined,'membership-confirm');
     const verify=btn(target==='active'?'Activate plan':'Confirm archive',target==='active'?'primary':'danger');
     const cancel=btn('Cancel','quiet');const status=note('');
     const remove=()=>{prompt.remove();b.hidden=false;question=null;};
     const message=target==='active'?'An active plan can be assigned, but its terms can no longer be edited.':'Archiving stops new assignments. Existing school history is preserved.';
     b.hidden=true;holder.append(add(prompt,el('p',message),add(el('div',undefined,'membership-actions'),verify,cancel),status));question=remove;
     cancel.addEventListener('click',()=>{if(!mutation){remove();b.focus();}});
     verify.focus();
     verify.addEventListener('click',async()=>{
       if(mutation||!isAttached())return;
       mutation=true;verify.disabled=true;status.textContent='Saving…';
       try{await rpc('schools_set_plan_status',{p_plan_id:plan.id,p_status:target});if(isAttached())await refresh(target==='active'?'Plan activated.':'Plan archived.');}
       catch{if(isAttached()){status.classList.add('membership-error');status.textContent='Could not change this plan. It may have changed in another session.';}}
       finally{mutation=false;if(isAttached())verify.disabled=false;}
     });
   });
   return add(holder,b);
 }
 function catalogue(){
   const wrap=panel('Plan catalogue','Review draft, active and archived plans. Only active plans can be assigned.');
   const create=panel('Create a membership plan','Use a suggested tier as a starting point, or create your own. The suggestions do not set a price or change product permissions.');
   const draft=planFields(null), recommendations=el('div',undefined,'membership-recommendations');
   for(const rec of RECOMMENDED_MEMBERSHIPS){
     const use=btn('Use '+rec.name,'quiet');
     use.addEventListener('click',()=>draft.applyPreset(rec));
     recommendations.append(add(el('article',undefined,'membership-tier'),el('h4',rec.name),el('p',rec.caption,'membership-muted'),use));
   }
   add(create,recommendations,draft.form);
   for(const status of ['active','draft','archived']){
     const items=data.plans.filter(p=>p.status===status), list=el('div',undefined,'membership-catalogue');
     wrap.append(el('h4',status[0].toUpperCase()+status.slice(1)+' plans ('+items.length+')'));
     if(!items.length){wrap.append(el('p','None yet.','membership-empty'));continue;}
     for(const p of items){
       const card=el('article',undefined,'membership-tier');
       add(card,add(el('div',undefined,'membership-card-heading'),el('h5',p.name),el('span',status,'membership-badge membership-'+status)),el('p',price(p),'membership-price'));
       if(p.features?.length){const features=el('ul',undefined,'membership-includes');for(const f of p.features)features.append(el('li',f));card.append(features);}
       if(p.status==='draft'){const details=el('details',undefined,'membership-details');card.append(add(details,el('summary','Edit draft'),planFields(p).form),statusAction(p,'active'));}
       if(p.status!=='archived')card.append(statusAction(p,'archived'));
       list.append(card);
     }
     wrap.append(list);
   }
   return [create,wrap];
 }
 function changeMembership(action,school,params={}){
   return rpc('schools_admin_manage_membership',{p_school_id:school,p_action:action,...params});
 }
 function canResume(item,today){
   return !!item?.id&&!!item.ended_at&&item.starts_on<=today&&item.ends_on>today&&item.starts_on.slice(0,7)===today.slice(0,7);
 }
 function nextMonth(today){return periodEnd(today.slice(0,7)+'-01','monthly');}
 function adminForm({heading,action,schoolId:school=schoolId,assignment=null,request=null,today,startOn=today}){
   const f=el('form',undefined,'membership-form'), feedback=note('');
   const active=data.plans.filter(p=>p.status==='active');
   const choose=['assign','upgrade','resume'].includes(action);
   const dates=['assign','edit_dates'].includes(action);
   const choices=active.filter(p=>action!=='upgrade'||p.id!==assignment?.plan_id);
   const pick=select([['','Select an active plan'],...choices.map(p=>[p.id,p.name+' · '+price(p)])]);
   if(choose){pick.required=true;f.append(field('Active membership plan',pick));}
   const start=input('date',assignment?.starts_on??startOn), end=input('date',assignment?.ends_on??'');
   let editedEnd=false;
   const autoEnd=()=>{const p=active.find(p=>p.id===(request?.plan_id??pick.value));if(p&&!editedEnd&&action!=='edit_dates')end.value=periodEnd(start.value,p.billing_interval);};
   if(dates){
     start.required=true;end.required=true;
     pick.addEventListener('change',()=>{editedEnd=false;autoEnd();});start.addEventListener('change',autoEnd);end.addEventListener('input',()=>{editedEnd=true;});autoEnd();
     f.append(add(group(),field('Start date',start),field('End date (not included)',end)));
   }
   if(action==='assign')f.append(note('Only one membership can start in a calendar month. For earlier access, use an eligible existing term instead of creating another.'));
   if(action==='resume')f.append(note('Restores access for the existing term through '+displayDate(assignment.ends_on)+' (end date not included). It does not create a second membership.'));
   if(action==='approve_resume')f.append(note('Reuses the '+assignment.plan_name+' membership record and applies the requested dates shown above. It does not create a second membership.'));
   if(action==='end'||action==='reject'){
     const confirm=input('checkbox');confirm.required=true;
     f.append(add(el('label',undefined,'membership-trial'),confirm,el('span',action==='end'?'Confirm ending or cancelling this membership':'Confirm declining this request')));
   }
   if(choose&&!choices.length){f.replaceChildren(note('No other active plans are available.'));return f;}
   const success={assign:'Membership assigned.',upgrade:'Plan updated on the existing membership.',edit_dates:'Membership dates updated.',end:'Membership ended or cancelled.',approve:'Request approved.',approve_resume:'Request approved and existing membership resumed.',resume:'Existing membership resumed.',reject:'Request declined.'};
   handleForm(f,btn(heading,action==='end'||action==='reject'?'secondary':'primary'),feedback,async()=>{
     if(dates&&(!start.value||!end.value||end.value<=start.value))throw invalid('Enter an end date after the start date.');
     if(choose&&!choices.some(p=>p.id===pick.value))throw invalid('Select an active plan.');
     await changeMembership(action,school,{
       ...(choose?{p_plan_id:pick.value}:{}),
       ...(dates?{p_starts_on:start.value,p_ends_on:end.value}:{}),
       ...(assignment?{p_assignment_id:assignment.id}:{}),
       ...(request?{p_request_id:request.id}:{}),
     });
     if(request)void onRequestChange();
     else if(['assign','resume'].includes(action))void onRequestChange();
     return success[action]+' No payment was taken.';
   },dates?'The membership could not be updated. Review the dates and refresh to check for another membership.':'The membership could not be updated. Refresh to check for another membership or a changed request.');
   return f;
 }
 function approvals(today){
   const block=panel('Membership approvals','The requested term starts on the submission date. The school cannot access its workspace until you approve the request.');
   const pending=data.requests.filter(r=>r.status==='pending'&&(!schoolId||r.school_id===schoolId));
   if(!pending.length)block.append(el('p','No pending requests.','membership-empty'));
   for(const r of pending){
     const details=el('details',undefined,'membership-details');
     const heading=(r.school_name||'School')+' · '+(r.plan_name||'Requested plan');
     add(details,el('summary',heading));
     const validTerm=/^\d{4}-\d{2}-\d{2}$/.test(r.starts_on??'')&&/^\d{4}-\d{2}-\d{2}$/.test(r.ends_on??'')&&r.ends_on>r.starts_on;
     if(validTerm)details.append(el('p','Requested start: '+displayDate(r.starts_on)+' · End: '+displayDate(r.ends_on)+' (end date not included).','membership-muted'));
     if(!validTerm)details.append(note('The requested dates could not be loaded. Refresh before approving this request.'));
     else if(r.ends_on<=today)details.append(note('This request has expired. Decline it so the owner can submit a new one.'));
     else if(!data.plans.some(p=>p.id===r.plan_id&&p.status==='active'))details.append(note('This plan is no longer active. Decline this request so the owner can choose again.'));
     else {
       const resume=r.resume_assignment;
       const mayResume=Boolean(resume?.id&&resume.ended_at&&resume.starts_on<=today&&resume.ends_on>today&&resume.starts_on.slice(0,7)===r.starts_on.slice(0,7));
       const monthConflict=r.started_this_month===true||mayResume;
       if(monthConflict)details.append(note(mayResume
         ?'A membership already started in the requested calendar month. Approve by reusing the existing membership.'
         :'A membership already started or is scheduled in the requested calendar month. Review the school’s membership history before deciding this request.'));
       if(mayResume)details.append(adminForm({heading:'Approve and resume existing membership',action:'approve_resume',schoolId:r.school_id,assignment:resume,request:r,today}));
       if(!monthConflict)details.append(adminForm({heading:'Approve request',action:'approve',schoolId:r.school_id,request:r,today}));
     }
     details.append(adminForm({heading:'Decline request',action:'reject',schoolId:r.school_id,request:r,today}));
     block.append(details);
   }
   return block;
 }
 function manageAssignments(today){
   const selected=panel('Membership for '+(schoolName||'selected school'),'Manage the school’s membership dates or upgrade the same membership. No charge or renewal is created.');
   const ongoing=data.items.filter(a=>assignmentState(a,today)!=='Ended');
   if(!ongoing.length)selected.append(el('p','This school has no current or scheduled plan.','membership-empty'));
   for(const a of ongoing){
     const row=el('article',undefined,'membership-tier'),summary=el('ul',undefined,'membership-list');
     row.append(add(summary,formatItem(a,today)));
     for(const [label,action] of [['Change or upgrade plan','upgrade'],['Edit membership dates','edit_dates'],['End membership','end']]){
       const d=el('details',undefined,'membership-details');
       row.append(add(d,el('summary',label),adminForm({heading:label,action,assignment:a,today})));
     }
     selected.append(row);
   }
   if(!ongoing.some(a=>assignmentState(a,today)==='Current')&&(!schoolStatus||schoolStatus==='active')){
     const candidate=data.items.find(a=>canResume(a,today)&&!overlapsAssignment(ongoing,a.starts_on,a.ends_on));
     if(candidate){
       const r=el('details',undefined,'membership-details');
       selected.append(add(r,el('summary','Resume or upgrade '+candidate.plan_name),adminForm({heading:'Resume existing membership',action:'resume',assignment:candidate,today})));
     }
     const d=el('details',undefined,'membership-details');
     const started=data.items.some(a=>a.starts_on<=today&&a.starts_on.slice(0,7)===today.slice(0,7));
     selected.append(add(d,el('summary','Assign a membership'),adminForm({heading:'Assign membership',action:'assign',today,startOn:started?nextMonth(today):today})));
   }
   selected.append(history(data.items,today));return selected;
 }
 function assignmentPanel(today){
   const selected=panel('Membership for '+(schoolName||'selected school'),'Select an active plan and save the school’s entitlement. No charge, invoice or renewal is created.');
   const ongoing=data.items.filter(a=>assignmentState(a,today)!=='Ended');
   if(ongoing.length){const list=el('ul',undefined,'membership-list');for(const a of ongoing)list.append(formatItem(a,today));selected.append(list);}
   else selected.append(el('p','This school has no current or scheduled plan.','membership-empty'));
   const active=data.plans.filter(p=>p.status==='active');
   if(schoolStatus&&schoolStatus!=='active')selected.append(note('Plans can only be assigned to active schools.'));
   else if(!active.length)selected.append(note('Activate a draft plan in the catalogue to make it available here.'));
   else{
     const f=el('form',undefined,'membership-form'), choice=select([['','Select an active plan'],...active.map(p=>[p.id,p.name+' · '+price(p)])]);
     const lastEnd=ongoing.reduce((latest,a)=>a.ends_on>latest?a.ends_on:latest,today);
     const start=input('date',lastEnd), end=input('date'), trial=input('checkbox'), feedback=note('');
     choice.required=true;start.required=true;end.required=true;
     let customized=false;
     const updateEnd=()=>{const item=active.find(p=>p.id===choice.value);if(item&&!customized)end.value=periodEnd(start.value,item.billing_interval);};
     choice.addEventListener('change',()=>{customized=false;updateEnd();});start.addEventListener('change',updateEnd);end.addEventListener('input',()=>{customized=true;});
     add(f,field('Active membership plan',choice),add(group(),field('Start date',start),field('End date (not included)',end)),
         add(el('label',undefined,'membership-trial'),trial,el('span','Mark as a trial')));
     handleForm(f,btn('Save school membership','primary'),feedback,async()=>{
       if(!active.some(p=>p.id===choice.value)||!start.value||!end.value||end.value<=start.value)throw invalid('Choose an active plan and an end date after the start date.');
       const existing=overlapsAssignment(data.items,start.value,end.value);
       if(existing)throw invalid('These dates overlap '+existing.plan_name+'. Choose dates starting on or after '+displayDate(existing.ends_on)+' or ending on or before it starts.');
       await rpc('schools_assign_plan',{p_school_id:schoolId,p_plan_id:choice.value,p_starts_on:start.value,p_ends_on:end.value,p_trial:trial.checked});
       return 'School membership saved. No payment was taken.';
     },'Could not save the assignment. Your selections are still here. Check the dates and refresh if another operator changed the school or plan.');
     selected.append(f);
   }
   if(!assignmentOnly)selected.append(history(data.items,today));return selected;
 }
 async function refresh(message=''){
   const today=iso(new Date());
   try{
     if(platform){
       const [plans,items,requests]=await Promise.all([rpc('schools_list_plans',{}),schoolId&&!requestsOnly?rpc('schools_list_plan_assignments',{p_school_id:schoolId}):[],approvalWorkflow&&(schoolId||requestsOnly)?rpc('schools_admin_membership_requests',{}):[]]);
       data={plans:plans??[],items:items??[],current:[],requests:requests??[]};
     }else{
       if(!schoolId)throw Error('Missing school');
       const [items,current]=await Promise.all([api('/rest/v1/school_plan_assignments?school_id=eq.'+encodeURIComponent(schoolId)+'&order=starts_on.desc&limit=100'),rpc('schools_current_plan',{p_school_id:schoolId})]);
       data={plans:[],items:items??[],current:current??[]};
     }
     if(!isAttached())return;
     const next=[];
     if(message)next.push(note(message,'success'));
     if(platform){
       if(approvalWorkflow&&(schoolId||requestsOnly))next.push(approvals(today));
       if(schoolId&&!requestsOnly)next.push(approvalWorkflow?manageAssignments(today):assignmentPanel(today));
       if(!requestsOnly&&!assignmentOnly)next.push(...catalogue());
       else if(!requestsOnly&&!schoolId)next.push(note('Select a school before assigning a membership.'));
     }else{
       const own=panel('Current membership','Read-only. Contact your platform administrator to request a change.');
       if(data.current.length){const list=el('ul',undefined,'membership-list');for(const a of data.current)list.append(formatItem(a,today));own.append(list);}
       else own.append(el('p','No active membership is recorded.','membership-empty'));
       own.append(history(data.items,today));next.push(own);
     }
     body.replaceChildren(...next);question=null;
   }catch{
     if(!isAttached())return;
     // Keep current controls intact if a post-save reload failed.
     const retry=btn('Retry');
     retry.addEventListener('click',()=>{if(!mutation)void refresh(message);});
     const error=add(el('div'),note(message?'The change was saved, but the page could not reload.':'Membership information could not load.','error'),retry);
     if(message&&body.firstChild)body.prepend(error);else body.replaceChildren(error);
   }
 }
 body.append(note('Loading membership information…'));
 await refresh();
}
