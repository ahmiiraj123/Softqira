import {overviewBars} from './school-overview-bars.mjs?v=1';
const text=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const count=n=>Number.isSafeInteger(n)&&n>=0?n:0;
const number=n=>new Intl.NumberFormat().format(count(n));
const dateLabel=(value,options)=>{const d=new Date(value);return Number.isFinite(+d)?new Intl.DateTimeFormat(undefined,{timeZone:'UTC',...options}).format(d):'—'};
const dayLabel=day=>dateLabel(day+'T00:00:00Z',{weekday:'short',day:'numeric',month:'short'});
const lessonTime=(when,zone)=>{const opts={weekday:'short',day:'numeric',month:'short',hour:'numeric',minute:'2-digit',timeZoneName:'short'};
 try{return dateLabel(when,{...opts,timeZone:zone})}catch{return dateLabel(when,opts)}};
const kinds=[['present','Present'],['late','Late'],['absent','Absent'],['excused','Excused'],['unmarked','Unmarked']];
const stages=[['inquiry','Inquiry'],['applied','Applied'],['interview','Interview'],['accepted','Accepted'],['enrolled','Enrolled'],['rejected','Rejected']];
const dataTable=(labels,rows)=>'<div class="scroll"><table class="table"><thead><tr>'+labels.map(k=>'<th scope="col">'+text(k)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map(value=>'<td>'+text(value)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
const empty=copy=>'<p class="overview-empty">'+text(copy)+'</p>';
const metric=(label,value,help='')=>'<article class="overview-metric"><span>'+text(label)+'</span><strong>'+text(value)+'</strong>'+(help?'<small>'+text(help)+'</small>':'')+'</article>';
const heading=(tag,title,sub='')=>'<header class="overview-card-heading"><p class="overview-label">'+text(tag)+'</p><h2>'+text(title)+'</h2>'+(sub?'<p>'+text(sub)+'</p>':'')+'</header>';
export function renderSchoolAdminOverview(v){
 if(!v||!['all','branch'].includes(v.scope)||!Array.isArray(v.week)||!Array.isArray(v.absent)||!Array.isArray(v.upcoming)||!Array.isArray(v.branches)||!v.totals||!v.admissions||!v.today)throw new Error('Missing overview');
 const all=v.scope==='all', totals=v.totals,d=v.today, admissions=v.admissions, zone=v.time_zone;
 const attendanceBase=count(d.present)+count(d.late)+count(d.absent);
 const percent=attendanceBase?Math.round((count(d.present)+count(d.late))*100/attendanceBase)+'%':'—';
 const maximum=Math.max(1,...v.week.map(day=>count(day.marked)+count(day.unmarked)));
 const bars=v.week.map(day=>{
  const accessible=kinds.map(([key,label])=>label+' '+number(day[key])).join(', ');
  const parts=kinds.map(([key])=>'<span class="overview-state-'+key+'" style="width:'+Math.min(100,(count(day[key])*100/maximum)).toFixed(2)+'%" aria-hidden="true"></span>').join('');
  return '<div class="overview-day"><span>'+text(dayLabel(day.day))+'</span><div class="overview-bar" role="img" aria-label="'+text(accessible)+'">'+parts+'</div><small>'+number(day.marked)+' marked</small></div>';
 }).join('');
 const legend='<ul aria-label="Attendance legend" class="overview-legend">'+kinds.map(([key,label])=>'<li><i class="overview-state-'+key+'"></i>'+text(label)+'</li>').join('')+'</ul>';
 const todayCounts='<dl class="overview-counts">'+kinds.map(([key,label])=>'<div><dt><i class="overview-state-'+key+'"></i>'+label+'</dt><dd>'+number(d[key])+'</dd></div>').join('')+'</dl>';
 return '<div class="school-overview">'+
  '<section class="overview-banner"><div><p class="overview-label">School operations</p><h2>'+text(all?'All branches':v.branch_name||'Selected branch')+'</h2>'+
  '<p>'+text(all?'Combined data across '+number(totals.branches)+' '+(count(totals.branches)===1?'branch':'branches'):'Numbers are limited to this branch')+'</p></div><span class="overview-date">'+text(dayLabel(v.date))+' · '+text(zone||'UTC')+'</span></section>'+
  '<div class="overview-metrics">'+metric('Students',number(totals.students),'Enrolled')+metric('Classes',number(totals.classes),'In this view')+
  metric('Attendance today',percent,attendanceBase?'Present or late, out of non-excused marks':'Not enough marks yet')+metric('Open admissions',number(admissions.open),'Inquiry through accepted')+'</div>'+
  '<div class="overview-two"><section class="card overview-panel">'+heading('Last 7 days','Weekly attendance','Missing marks are not counted as absences.')+
  '<div class="overview-chart">'+bars+'</div>'+legend+'</section>'+
  '<section class="card overview-panel">'+heading('Daily register','Today’s attendance',number(d.marked)+' of '+number(totals.students)+' students marked')+todayCounts+'</section></div>'+
  (all?'<section class="card overview-panel">'+heading('All branches','Branch comparison')+
  (v.branches.length?overviewBars('Students enrolled by branch',v.branches.map(b=>[b.name,count(b.students)]))+dataTable(['Branch','Students','Classes','Present incl. late','Absent','Unmarked','Open admissions'],v.branches.map(b=>[b.name,number(b.students),number(b.classes),number(b.attending),number(b.absent),number(b.unmarked),number(b.open_applications)])):empty('No branches are configured.'))+'</section>':'')+
  '<div class="overview-two"><section class="card overview-panel">'+heading('Today','Absent students',count(d.absent)>20?'Showing 20 of '+number(d.absent)+' recorded absences.':'Students marked absent in the daily register.')+
  (v.absent.length?dataTable(['Student','Class',...(all?['Branch']:[])],v.absent.map(s=>[[s.display_name,s.student_number].filter(Boolean).join(' · '),s.class_name,...(all?[s.branch_name]:[])])):empty('No students marked absent today.'))+'</section>'+
  '<section class="card overview-panel">'+heading('Admissions','Application stages')+overviewBars('Admissions by stage',stages.map(([key,label])=>[label,count(admissions[key])]))+'</section></div>'+
  '<section class="card overview-panel">'+heading('Next 7 days','Upcoming timetable','Up to six current or upcoming lessons.')+
  (v.upcoming.length?dataTable(['Subject','Class',...(all?['Branch']:[]),'Starts','Room'],v.upcoming.map(l=>[l.subject,l.class_name,...(all?[l.branch_name]:[]),lessonTime(l.begins_at,zone),l.room||'—'])):empty('No lessons scheduled in this period.'))+'</section></div>';
}
