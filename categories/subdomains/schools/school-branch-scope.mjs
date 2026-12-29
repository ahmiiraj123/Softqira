const text=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const COUNT=v=>Number.isSafeInteger(v)&&v>=0?v:0;
const days=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
const dayText=d=>/^\d{4}-\d\d-\d\d$/.test(d??'')?days[new Date(d+'T00:00:00Z').getUTCDay()]:'';
export const scopedPages=new Set(['Overview','Timetable settings','Create timetable','Timetable draft','Classes','Teachers','Admissions','Students','Student details','Student requests','Attendance','Leave','Timetable','Learning','Exams']);
const direct=new Set(['school_classes','school_admissions','school_branch_preferences','school_canteen_items','school_hostel_rooms','school_inventory_items','school_visits']);
const classOwned=new Set(['school_students','school_lessons','school_assignments','school_exams','school_assignment_feedback','school_assignment_submissions','school_exam_results']);
export function branchQuery(table,query,id) {
 if(!id)return query;
 if(table==='school_branches')query.set('id','eq.'+id);
 else if(direct.has(table))query.set('branch_id','eq.'+id);
 else if(classOwned.has(table)){
  query.set('select',query.get('select')+',branch_scope:school_classes!inner(branch_id)');
  query.set('branch_scope.branch_id','eq.'+id);
 } else if(table==='school_attendance'){
  query.set('select',query.get('select')+',branch_scope:school_students!inner(school_classes!inner(branch_id))');
  query.set('branch_scope.school_classes.branch_id','eq.'+id);
 }
 return query;
}
export function renderBranchOverview(value){
 if(!value||!Array.isArray(value.week)||!Array.isArray(value.absent))throw new Error('Missing branch overview');
 const v=value.today??{};
 const cards=[['Students',value.students],['Classes',value.classes],['Present today',v.present],['Absent today',v.absent],['Unmarked today',v.unmarked]];
 const bars=value.week.map(d=>{
  const counts=['present','late','absent','excused'].map(k=>COUNT(d[k]));
  const total=counts.reduce((a,b)=>a+b,0);
  const names=['Present','Late','Absent','Excused'];
  const label=total?names.map((n,i)=>n+' '+counts[i]).join(', '):'No attendance recorded';
  const segments=counts.map((n,i)=>total&&n?'<span class="branch-bar-part part-'+i+'" style="flex:'+n+'" aria-hidden="true"></span>':'').join('');
  return '<div class="branch-bar-row" aria-label="'+text(d.date+' '+label)+'"><span>'+text(dayText(d.date))+'</span><div class="branch-bar'+(total?'':' blank')+'">'+segments+'</div><small>'+text(total?label:'Not marked')+'</small></div>';
 }).join('');
 return '<section class="card"><h2>'+text(value.branch_name)+'</h2><p class="muted">Daily attendance · '+text(v.date)+'</p><div class="branch-metrics">'+cards.map(([k,n])=>'<article><span>'+text(k)+'</span><strong>'+COUNT(n)+'</strong></article>').join('')+'</div></section>'+
  '<section class="card"><h2>Weekly attendance</h2><p class="muted">Recorded daily marks over the last seven days. Missing marks are not counted as absences.</p><div class="branch-bars">'+bars+'</div></section>'+
  '<section class="card"><h2>Absent students today</h2>'+(value.absent.length?'<ul class="branch-absent">'+value.absent.map(s=>'<li><strong>'+text(s.display_name)+'</strong><span>'+text([s.student_number,s.class_name].filter(Boolean).join(' · '))+'</span></li>').join('')+'</ul>':'<p class="muted">No students have been marked absent today.</p>')+'</section>';
}
