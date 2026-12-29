import {formatBillingMoney} from './school-billing-money.mjs?v=1';

const uuid=value=>typeof value==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(value);
const ledgerKey=row=>row.currency+':'+row.minor_digits;
const minor=value=>(typeof value==='number'||typeof value==='string'&&/^-?\d+$/.test(value))&&Number.isSafeInteger(Number(value))?Number(value):null;
const moneyRow=row=>row&&typeof row.currency==='string'&&/^[A-Z]{3}$/.test(row.currency)&&Number.isInteger(row.minor_digits)&&row.minor_digits>=0&&row.minor_digits<=4;
const feeDate=value=>{
 if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))return null;
 const parsed=Date.parse(value);
 return Number.isFinite(parsed)&&new Date(parsed).toISOString().slice(0,10)===value?value:null;
};
const permissionDenied=error=>error?.code==='42501'||[401,403].includes(error?.status);
function feeActions(data,child){
 if(!Array.isArray(data?.totals)||!Array.isArray(data.bills))throw Error('Fee data is unavailable');
 const totals=new Set(), result=[];
 for(const row of data.totals){
  if(!moneyRow(row)||totals.has(ledgerKey(row)))throw Error('Fee data is unavailable');
  totals.add(ledgerKey(row));
  const amount=minor(row.outstanding_minor);
  if(amount===null||amount<0)throw Error('Fee data is unavailable');
  if(!amount)continue;
  const known=data.bills.filter(bill=>moneyRow(bill)&&ledgerKey(bill)===ledgerKey(row)&&minor(bill.outstanding_minor)>0);
  const dates=known.map(bill=>feeDate(bill.due_date));
  // The server total is not limited to the loaded monthly page. Label an
  // earliest date only when every penny is accounted for by dated bills.
  const complete=known.reduce((sum,bill)=>sum+minor(bill.outstanding_minor),0)===amount&&dates.every(Boolean);
  result.push({child:child.name,currency:row.currency,minor:amount,digits:row.minor_digits,dueDate:complete?dates.sort()[0]??null:null});
 }
 return result.sort((a,b)=>String(a.dueDate??'9999').localeCompare(String(b.dueDate??'9999'))||a.currency.localeCompare(b.currency));
}

export async function loadParentActionInbox({current,loadChildren,loadFees,loadMeetings,school,guardian,now=Date.now()}){
 if(!current())return null;
 const source=await loadChildren();
 if(!current())return null;
 if(!Array.isArray(source))throw Error('Linked children are unavailable');
 const children=new Map();
 for(const child of source)if(uuid(child?.id)&&!children.has(child.id)){
  const name=typeof child.display_name==='string'&&child.display_name.trim()?child.display_name.trim():'Linked student';
  children.set(child.id,{id:child.id,name});
 }
 const result={childCount:children.size,fees:[],meetings:[],unavailable:[],moreMeetings:false};
 if(!children.size)return result;
 const revoked=new Set();
 const [,meetings]=await Promise.all([
  (async()=>{
   if(!loadFees)return;
   const linked=[...children.values()];
   let failed=false;
   for(let i=0;i<linked.length&&current();i+=4){
    const rows=await Promise.all(linked.slice(i,i+4).map(async child=>{
     try{return feeActions(await loadFees(child.id),child);}
     catch(error){failed=true;if(permissionDenied(error))revoked.add(child.id);return [];}
    }));
    result.fees.push(...rows.flat());
   }
   if(failed)result.unavailable.push('fees');
  })(),
  (async()=>{
   if(!loadMeetings)return null;
   try{
    const rows=await loadMeetings(now);
    if(!Array.isArray(rows))throw Error('Meeting data is unavailable');
    return rows;
   }catch{result.unavailable.push('meetings');return null;}
  })()
 ]);
 if(!current())return null;
 const seen=new Set();
 for(const row of meetings??[]){
  if(!uuid(row?.id)||seen.has(row.id)||row.school_id!==school||row.guardian_user_id!==guardian||!children.has(row.student_id)||revoked.has(row.student_id)||row.status!=='confirmed')continue;
  const date=typeof row.starts_at==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}.*(?:Z|[+-]\d{2}:\d{2})$/i.test(row.starts_at)?Date.parse(row.starts_at):NaN;
  if(!Number.isFinite(date)||date<=now)continue;
  seen.add(row.id);
  result.meetings.push({child:children.get(row.student_id).name,date});
 }
 result.meetings.sort((a,b)=>a.date-b.date);
 result.moreMeetings=result.meetings.length>50;
 result.meetings=result.meetings.slice(0,50);
 return result;
}

export async function mountParentActionInbox(root,options){
 const {current,loadFees,loadMeetings,go}=options;
 if(!current())return;
 const doc=root.ownerDocument;
 if(!doc.querySelector('link[data-parent-action-inbox]')){
  const css=doc.createElement('link');css.rel='stylesheet';css.href='./school-parent-action-inbox.css?v=1';
  css.setAttribute('data-parent-action-inbox','');doc.head.append(css);
 }
 const el=(tag,label='',cls='')=>{const n=doc.createElement(tag);n.textContent=label;if(cls)n.className=cls;return n;};
 const button=(label,click,cls='quiet')=>{
  const n=el('button',label,cls);n.type='button';
  n.addEventListener('click',()=>{if(current())click();});return n;
 };
 const message=el('p','','muted parent-action-inbox-message');message.setAttribute('role','status');
 const content=el('div','','parent-action-inbox-grid');
 root.replaceChildren(message,content);
 const feeDateFormat=new Intl.DateTimeFormat('en',{dateStyle:'medium',timeZone:'UTC'});
 const meetingFormat=new Intl.DateTimeFormat('en',{dateStyle:'medium',timeStyle:'short'});
 const time=(date,label)=>{const t=el('time',label);t.setAttribute('datetime',date);return t;};
 const dateLine=(label,value)=>{const p=el('p',label,'muted');if(value)p.append(value);return p;};
 function lane(label,identifier,items,unavailable,empty,next,limited=false){
  const section=el('section','','card parent-action-inbox-lane'), heading=el('h2',label);
  heading.id='parent-action-inbox-'+identifier;section.setAttribute('aria-labelledby',heading.id);
  section.append(heading);
  if(unavailable)section.append(el('p','Some '+label.toLowerCase()+' could not be checked. Refresh the inbox to try again.','muted'));
  if(!items.length&&!unavailable)section.append(el('p',empty,'muted'));
  if(items.length){const list=el('ul','','parent-action-inbox-list');list.append(...items);section.append(list);}
  if(limited)section.append(el('p','Showing the next 50 appointments.','muted'));
  section.append(next);
  return section;
 }
 const item=(child)=>{const li=el('li');li.append(el('h3',child));return li;};
 async function refresh(){
  if(!current())return;
  message.textContent='Loading actions for your linked children…';
  content.replaceChildren();
  try{
   const data=await loadParentActionInbox({...options,now:options.now??Date.now()});
   if(!current()||!data)return;
   if(!data.childCount){message.textContent='No verified linked children are available.';return;}
   message.textContent=loadFees||loadMeetings?'':'No action sources are enabled for this school.';
   if(data.unavailable.length){
    message.textContent='The inbox is showing available information only.';
   }
   if(loadFees)content.append(lane('Outstanding fees','fees',data.fees.map(row=>{
    const li=item(row.child);
    li.append(el('p',formatBillingMoney(row.minor,row.currency,row.digits),'parent-action-inbox-amount'),
     row.dueDate?dateLine('Earliest due: ',time(row.dueDate,feeDateFormat.format(new Date(row.dueDate)))):dateLine('See Fees & finance for due dates.'));
    return li;
   }),data.unavailable.includes('fees'),'No outstanding fees.',button('Review fees',()=>go('Fees & finance'))));
   if(loadMeetings)content.append(lane('Upcoming appointments','appointments',data.meetings.map(row=>{
    const li=item(row.child);
    li.append(el('p','Confirmed parent–teacher meeting'),dateLine('Device time: ',time(new Date(row.date).toISOString(),meetingFormat.format(row.date))));
    return li;
   }),data.unavailable.includes('meetings'),'No upcoming confirmed appointments.',button('Open appointments',()=>go('Family services')),data.moreMeetings));
  }catch{if(current())message.textContent='Linked children could not be checked. Refresh the inbox to try again.';}
  finally{if(current())content.append(button('Refresh inbox',()=>void refresh(),'quiet parent-action-inbox-refresh'));}
 }
 await refresh();
}
