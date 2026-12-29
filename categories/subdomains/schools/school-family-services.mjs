const escape=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const rows=x=>Array.isArray(x)?x:[];
const asTime=value=>{const time=typeof value==='number'?value:typeof value==='string'?Date.parse(value):NaN;return Math.abs(time)<=8.64e15?time:NaN;};
const meetingStates=new Set(['requested','confirmed','declined','cancelled']);
const closed=new Set(['declined','cancelled']);
const groupDefinitions=[
 ['today','Today','No appointments today.'],
 ['upcoming','Upcoming','No future appointments.'],
 ['past','Past & closed','No past or closed appointments.']
];
function safeZone(value){
 if(typeof value!=='string'||value.length>100)return null;
 try{new Intl.DateTimeFormat('en-GB',{timeZone:value});return value;}catch{return null;}
}
function localSettings(timeZone,deviceTimeZone){
 const school=safeZone(timeZone);
 if(school)return {timeZone:school,source:'school'};
 const device=safeZone(deviceTimeZone??Intl.DateTimeFormat().resolvedOptions().timeZone);
 return device?{timeZone:device,source:'device'}:{timeZone:'UTC',source:'fallback'};
}
function dayFormat(timeZone){
 const format=new Intl.DateTimeFormat('en-GB',{year:'numeric',month:'2-digit',day:'2-digit',timeZone});
 return time=>{
  const parts=Object.fromEntries(format.formatToParts(time).map(({type,value})=>[type,value]));
  return parts.year+'-'+parts.month+'-'+parts.day;
 };
}
export function groupFamilyAppointments(appointments,{now=Date.now(),timeZone,deviceTimeZone}={}){
 const zone=localSettings(timeZone,deviceTimeZone),group={...zone,today:[],upcoming:[],past:[]};
 const reference=asTime(now);
 if(!Number.isFinite(reference))return group;
 const day=dayFormat(zone.timeZone),currentDay=day(reference);
 for(const row of rows(appointments)){
  if(!row||!meetingStates.has(row.status))continue;
  const time=asTime(row.starts_at);
  if(!Number.isFinite(time))continue;
  const date=day(time),actionable=!closed.has(row.status)&&time>reference;
  const name=closed.has(row.status)||date<currentDay?'past':date===currentDay?'today':'upcoming';
  group[name].push({row,time,actionable});
 }
 for(const key of ['today','upcoming','past'])group[key].sort((a,b)=>key==='past'?b.time-a.time:a.time-b.time);
 return group;
}
export function attachFamilyServicesStyles(doc=globalThis.document){
 if(!doc?.head||doc.querySelector?.('link[data-school-family-services-style]'))return;
 const link=doc.createElement('link');
 link.rel='stylesheet';link.href='./school-family-services.css?v=1';
 link.setAttribute?.('data-school-family-services-style','');
 if(link.dataset)link.dataset.schoolFamilyServicesStyle='';
 doc.head.append(link);
}
const fixedHTML=value=>typeof value==='string'?value:'';
const meetingStatus=(status,actionable)=>status==='requested'?(actionable?'Pending confirmation':'Not confirmed'):
 ({confirmed:'Confirmed',declined:'Declined',cancelled:'Cancelled'})[status];
const ticketCategory=category=>category==='feedback'?'Feedback':category==='support'?'Support':'Ticket';
const ticketStatus=status=>status==='resolved'?'Resolved':status==='open'?'Open':'Status unavailable';
const namedStudent=(students,id)=>{
 const name=students?.get?.(id);
 return typeof name==='string'&&name.trim()?name:'Linked student';
};
function renderedTime(format,value){
 const time=asTime(value);
 return Number.isFinite(time)?'<time datetime="'+escape(new Date(time).toISOString())+'">'+escape(format.format(time))+'</time>':'Date unavailable';
}
const pill=(label,key)=>'<span class="family-service-state" data-state="'+escape(key)+'">'+escape(label)+'</span>';
function section(title,empty,items){
 return '<section class="family-service-lane"><header class="family-service-lane-head"><h3>'+escape(title)+'</h3><span aria-label="'+items.length+' items">'+items.length+
  '</span></header>'+(items.length?'<ul class="family-service-cards">'+items.join('')+'</ul>':'<p class="family-service-empty">'+escape(empty)+'</p>')+'</section>';
}
// Values of meetingForm/ticketForm and action callbacks must be fixed, escaped
// HTML templates from the existing trusted workspace form renderer. They are
// the only raw-HTML slots. Names, ticket subjects, labels, and dates are escaped.
export function renderFamilyServices({appointments,tickets,students,viewMeeting=false,meetingForm='',ticketForm='',
 meetingActions,ticketActions,timeZone,deviceTimeZone,now}={}){
 const group=groupFamilyAppointments(appointments,{timeZone,deviceTimeZone,now});
 const format=new Intl.DateTimeFormat('en-GB',{timeZone:group.timeZone,weekday:'short',day:'numeric',month:'short',year:'numeric',hour:'numeric',minute:'2-digit'});
 const zoneLabel=(group.source==='school'?'School time':group.source==='device'?'Device time':'Time zone')+' · '+group.timeZone;
 const buildMeeting=({row,time,actionable})=>{
  const actions=actionable?fixedHTML(meetingActions?.(row)):'';
  const label=meetingStatus(row.status,actionable);
  const marker=row.status==='requested'&&!actionable?'closed':row.status;
  return '<li class="family-service-item"><div class="family-service-item-top"><h4>'+escape(namedStudent(students,row.student_id))+'</h4>'+pill(label,marker)+
   '</div><p class="family-service-time"><span aria-hidden="true">◷</span>'+renderedTime(format,time)+'</p>'+
   (actions?'<div class="family-service-record-actions">'+actions+'</div>':'')+'</li>';
 };
 const buildTicket=row=>{
  const actions=row.status==='open'?fixedHTML(ticketActions?.(row)):'';
  const subject=typeof row.subject==='string'&&row.subject.trim()?row.subject:'Ticket';
  return '<li class="family-service-item"><div class="family-service-item-top"><h4>'+escape(subject)+'</h4>'+pill(ticketStatus(row.status),row.status==='open'?'open':row.status==='resolved'?'resolved':'closed')+
   '</div><p class="family-service-time"><span>'+escape(ticketCategory(row.category))+'</span> · '+renderedTime(format,row.created_at)+'</p>'+
   (actions?'<div class="family-service-record-actions">'+actions+'</div>':'')+'</li>';
 };
 const filtered=rows(tickets).filter(t=>t&&typeof t==='object');
 const open=filtered.filter(t=>t.status==='open').map(buildTicket);
 const history=filtered.filter(t=>t.status!=='open').map(buildTicket);
 const form=template=>template?'<div class="family-service-form">'+fixedHTML(template)+'</div>':'';
 return '<div class="family-services-layout"><header class="family-services-hero"><p>School workspace</p><h2>Family services</h2><p>'+
  (viewMeeting?'Keep track of meetings and reach your school in one place.':'Contact your school and follow your support tickets.')+
  '</p><span class="family-services-zone">'+escape(zoneLabel)+'</span></header>'+
  (viewMeeting?'<section class="family-service-panel"><h2>Parent–teacher meetings</h2><p class="muted">A request is not booked until it is confirmed. Choose a 30-minute slot.</p>'+
   form(meetingForm)+'<div class="family-service-grid">'+groupDefinitions.map(([key,title,empty])=>section(title,empty,group[key].map(buildMeeting))).join('')+'</div></section>':'')+
  '<section class="family-service-panel"><h2>Support &amp; feedback</h2><p class="muted">Use a brief subject. Do not include medical, safeguarding or payment details.</p>'+
  form(ticketForm)+'<div class="family-service-grid family-service-ticket-grid">'+section('Open tickets','No open tickets.',open)+
  section('Ticket history','No closed tickets.',history)+'</div></section></div>';
}
