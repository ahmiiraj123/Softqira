const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const papers=e=>Array.isArray(e?.papers)?e.papers:[];
function day(value,zone){
 if(!value||!Number.isFinite(+new Date(value)))return '';
 const p=Object.fromEntries(new Intl.DateTimeFormat('en-GB',{timeZone:zone||'UTC',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date(value)).map(x=>[x.type,x.value]));
 return [p.year,p.month,p.day].join('-');
}
export function partitionStudentExams(history,results,now=new Date()){
 const lists={ongoing:[],upcoming:[],past:[]};
 const scheduled=new Set(history.map(row=>row.id));
 for(const row of [...history,...results.filter(row=>!scheduled.has(row.id))]){
  const dates=papers(row).map(p=>p.scheduled_at).filter(x=>x&&Number.isFinite(Date.parse(x))).sort((a,b)=>Date.parse(a)-Date.parse(b));
  const releases=papers(row).filter(p=>p.published===true).map(p=>p.result_date).filter(x=>x&&Number.isFinite(Date.parse(x))).sort((a,b)=>Date.parse(a)-Date.parse(b));
  const today=day(now,row.time_zone),start=day(dates[0],row.time_zone),end=day(dates.at(-1),row.time_zone);
  const allReleased=papers(row).length>0&&papers(row).every(p=>p.published===true);
  const phase=allReleased||!scheduled.has(row.id)||!end||end<today?'past':start>today?'upcoming':'ongoing';
  const sort_at=phase==='past'?((allReleased&&releases.at(-1))||dates.at(-1)):dates[0];
  lists[phase].push({...row,phase,sort_at});
 }
 for(const [phase,rows] of Object.entries(lists)){
  const t=x=>Date.parse(x.sort_at)||0;
  rows.sort((a,b)=>(phase==='past'?t(b)-t(a):t(a)-t(b))||String(a.id).localeCompare(String(b.id)));
 }
 return lists;
}
export async function loadStudentExamSchedules(read,now){
 async function all(feed){
  const out=new Map();
  for(let offset=0;offset<10200;offset+=51){
   const rows=await read(feed,51,offset);
   if(!Array.isArray(rows))throw Error('Exams are unavailable.');
   for(const row of rows)if(!out.has(row.id))out.set(row.id,row);
   if(rows.length<51)return [...out.values()];
  }
  throw Error('The exam list is too large to load right now.');
 }
 const [h,r]=await Promise.all([all('history'),all('results')]);
 return partitionStudentExams(h,r,now);
}
export function studentResultMarkup(exam,card,downloadControls=null){
 const rows=Array.isArray(card?.rows)?card.rows:[];
 const graded=rows.filter(r=>r.score!=null&&String(r.score).trim()!==''&&Number.isFinite(Number(r.score)));
 const avg=graded.length?Math.round(graded.reduce((sum,r)=>sum+Number(r.score),0)/graded.length*10)/10:null;
 return '<article class="student-exam-result"><header class="student-exam-result-hero"><div><p>Latest result</p><h3>'+esc(exam.name)+'</h3><p>'+esc(exam.class_name)+'</p></div>'+
 (avg!=null?'<div class="student-exam-result-average"><strong>'+esc(avg)+'%</strong><span>Average of graded subjects</span></div>':'')+'</header>'+
 '<div class="student-exam-result-body"><h4>Released subjects</h4>'+
 (rows.length?'<ul class="student-exam-result-subjects">'+rows.map(r=>'<li><strong>'+esc(r.subject)+'</strong><span>'+
  (graded.includes(r)?esc(r.score)+'%':'Not graded')+'</span><span class="student-exam-remark" data-tone="'+(r.remark==='Pass'?'good':r.remark==='Fail'?'bad':'neutral')+'">'+esc(r.remark==='Not set'?'—':r.remark)+'</span></li>').join('')+'</ul>':'<p>No released marks to show.</p>')+
 (graded.length?(downloadControls??'<button type="button" class="action" data-exam-action="download-card" data-id="'+esc(exam.id)+'">Download result card</button>'):'')+'</div></article>';
}
export function ensureStudentExamStyle(doc){
 if(!doc?.head||doc.head.querySelector('link[data-school-student-exams]'))return;
 const link=doc.createElement('link');
 link.rel='stylesheet';link.href='./school-student-exams.css?v=1';link.setAttribute('data-school-student-exams','');
 doc.head.append(link);
}
