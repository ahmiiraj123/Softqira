const labels={week:'Weekly',month:'Monthly',year:'Yearly'};
const dateFormat=new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
const percentFormat=new Intl.NumberFormat('en-GB',{maximumFractionDigits:1});
function date(value){
 if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))return null;
 const parsed=new Date(value+'T00:00:00Z');
 return Number.isFinite(parsed.valueOf())&&parsed.toISOString().slice(0,10)===value?parsed:null;
}
function step(value,delta){const d=date(value);d.setUTCDate(d.getUTCDate()+delta);return d.toISOString().slice(0,10);}

export function attendanceTrend(summary){
 const trend=Array.isArray(summary?.trend)?summary.trend:[];
 return trend.filter(p=>date(p?.start_date)&&p.start_date>=summary.start_date&&p.start_date<=summary.today&&p.start_date<=summary.end_date&&
  Number.isInteger(p.marked)&&p.marked>0&&Number.isInteger(p.attended)&&p.attended>=0&&p.attended<=p.marked)
  .slice(0,12).map(p=>({...p,percent:100*p.attended/p.marked}));
}

export async function mountStudentAttendanceRate(root,{call,current,errorText=()=>''}){
 if(!current())return;
 const doc=root.ownerDocument;
 const el=(tag,value='',cls='')=>{const n=doc.createElement(tag);n.textContent=value;if(cls)n.className=cls;return n;};
 const button=label=>{const n=el('button',label,'quiet');n.type='button';return n;};
 const card=el('section','','card stack'),filters=el('div','','row'),pager=el('div','','row'),body=el('div','','stack');
 filters.setAttribute('role','group');filters.setAttribute('aria-label','Attendance period');
 pager.setAttribute('role','group');pager.setAttribute('aria-label','Choose dates');
 body.setAttribute('aria-live','polite');
 const last=button('Previous period'),next=button('Next period'),currentPeriod=button('Current period');
 const filterButtons={};
 let period='month',anchor=null,summary=null,revision=0;
 for(const [key,label] of Object.entries(labels)){
  const pick=filterButtons[key]=button(label);
  pick.addEventListener('click',()=>{if(!current()||period===key)return;period=key;void load();});filters.append(pick);
 }
 last.addEventListener('click',()=>{if(!current()||last.disabled||!summary)return;anchor=step(summary.start_date,-1);void load();});
 next.addEventListener('click',()=>{if(!current()||next.disabled||!summary)return;const d=step(summary.end_date,1);anchor=d>=summary.today?null:d;void load();});
 currentPeriod.addEventListener('click',()=>{if(!current()||currentPeriod.disabled)return;anchor=null;void load();});
 pager.append(last,next,currentPeriod);
 card.append(el('h3','Attendance rate by day'),filters,pager,body);
 root.replaceChildren(card);
 async function load(){
  const run=++revision,active=()=>current()&&revision===run;
  if(!active())return;
  const selectedPeriod=period,selectedAnchor=anchor;
  summary=null;
  for(const [key,pick] of Object.entries(filterButtons)){
   pick.setAttribute('aria-pressed',String(key===selectedPeriod));
   pick.className=key===selectedPeriod?'action':'quiet';
  }
  last.disabled=next.disabled=true;currentPeriod.disabled=selectedAnchor===null;
  body.replaceChildren(el('p','Loading attendance…','muted'));
  let result;
  try{
   result=await call('schools_my_attendance_summary',{p_period:selectedPeriod,p_anchor:selectedAnchor});
   if(!result||result.period!==selectedPeriod||![result.start_date,result.end_date,result.today].every(date)||
      result.end_date<result.start_date||result.start_date>result.today||
      ![result.present,result.late,result.absent].every(n=>Number.isInteger(n)&&n>=0))
    throw Error('Invalid attendance summary');
   const denominator=result.present+result.late+result.absent,rate=result.attendance_percent;
   if(denominator>0&&(typeof rate!=='number'||!Number.isFinite(rate)||rate<0||rate>100))throw Error('Invalid attendance percentage');
  }catch(error){
   if(!active())return;
   const err=el('p',errorText(error)||'Unable to load attendance.','note warn');err.setAttribute('role','alert');
   const retry=button('Try again');retry.addEventListener('click',()=>{if(active())void load();});body.replaceChildren(err,retry);return;
  }
  if(!active())return;
  summary=result;
  const end=summary.end_date<summary.today?summary.end_date:summary.today;
  const currentRange=summary.end_date>=summary.today;
  if(currentRange)anchor=null;
  last.disabled=false;next.disabled=currentRange;currentPeriod.disabled=currentRange;
  const range=el('p',dateFormat.format(date(summary.start_date))+' – '+dateFormat.format(date(end)),'muted');
  const denominator=summary.present+summary.late+summary.absent;
  if(!denominator){
   body.replaceChildren(range,el('p','No attendance counted for this period. Excused and unmarked days are not counted.','muted'));return;
  }
  const numerator=summary.present+summary.late;
  const trend=attendanceTrend(summary);
  const chart=el('section','','stack');
  if(trend.length){
   chart.append(el('h4','Attendance trend'),el('p','Only periods with recorded attendance are plotted.','muted'));
   for(const point of trend){
    const caption=dateFormat.format(date(point.start_date))+' · '+percentFormat.format(point.percent)+'% · '+point.attended+' of '+point.marked+' days';
    const line=el('label',caption),bar=el('progress');
    bar.max=100;bar.value=point.percent;bar.className='student-performance-bar';line.append(bar);chart.append(line);
   }
  }
  body.replaceChildren(range,el('strong',percentFormat.format(summary.attendance_percent)+'%','attendance-rate-value'),
   el('p',numerator+' of '+denominator+' counted '+(denominator===1?'day':'days')+'. Present and late count as attended. Excused and unmarked days are not counted.','muted'),...(trend.length?[chart]:[]));
 }
 return load();
}
