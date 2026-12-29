const monthPattern=/^\d{4}-(0[1-9]|1[0-2])-01$/;
const attendanceFields=['present','absent','paid_leave','unpaid_leave','holiday'];
const monthLabel=new Intl.DateTimeFormat(undefined,{month:'long',year:'numeric',timeZone:'UTC'});
const displayMonth=date=>monthLabel.format(new Date(date+'T00:00:00Z'));
export function teacherAttendanceRows(rows){
 if(!Array.isArray(rows))throw Error('Attendance data unavailable');
 return rows.filter(row=>monthPattern.test(row?.month)&&attendanceFields.every(k=>Number.isInteger(row[k])&&row[k]>=0&&row[k]<=31))
  .map(row=>({...row,rate:row.present+row.absent?Math.round(100*row.present/(row.present+row.absent)):null}))
  .sort((a,b)=>b.month.localeCompare(a.month));
}
export function teacherFeedbackRows(rows){
 if(!Array.isArray(rows))throw Error('Feedback data unavailable');
 const valid=x=>Number.isFinite(x)&&x>=1&&x<=5;
 return rows.filter(row=>monthPattern.test(row?.month)&&valid(row.teacher_satisfaction)&&valid(row.teacher_clarity))
  .map(row=>({month:row.month,satisfaction:row.teacher_satisfaction,clarity:row.teacher_clarity}))
  .sort((a,b)=>b.month.localeCompare(a.month));
}
export async function mountTeacherPerformance(root,{call,current=()=>true}){
 const add=(parent,tag,label)=>{
  const n=root.ownerDocument.createElement(tag);if(label!==undefined)n.textContent=label;parent.append(n);return n;
 };
 const section=(heading,legend)=>{
  const panel=add(root,'section');panel.className='card stack teacher-performance-section';
  add(panel,'h2',heading);add(panel,'p',legend).className='muted';
  return panel;
 };
 const attendance=section('My attendance','Based on your recorded Employee Attendance. The bar uses present and absent days only. Approved leave, holidays and unmarked days are not counted as absences.');
 const feedback=section('Student feedback','Monthly averages appear after the feedback window closes and at least five different students respond. Individual answers are never displayed.');
 const status=(panel,copy)=>{const p=add(panel,'p',copy);p.setAttribute('role','status');return p;};
 const aStatus=status(attendance,'Loading attendance…'),fStatus=status(feedback,'Loading feedback…');
 const month=(panel,key)=>{
  const row=add(panel,'section');row.className='stack school-performance-month';
  add(row,'h3',displayMonth(key));return row;
 };
 const bar=(row,label,value,max)=>{
  const wrapper=add(row,'label',label);const meter=add(wrapper,'meter');
  meter.min=0;meter.max=max;meter.value=value;meter.style.display='block';meter.style.width='100%';
 };
 await Promise.all([
  (async()=>{
   try{
    const data=teacherAttendanceRows(await call('schools_my_teacher_attendance_summary',{}));if(!current())return;
    aStatus.textContent=data.length?'':'No staff attendance has been recorded for you yet.';
    for(const item of data){
     const row=month(attendance,item.month);
     if(item.rate!==null)bar(row,`Attendance · ${item.rate}%`,item.rate,100);
     else add(row,'p','No present or absent days were recorded.');
     add(row,'p',`${item.present} present · ${item.absent} absent · ${item.paid_leave} paid leave · ${item.unpaid_leave} unpaid leave · ${item.holiday} holiday`);
    }
   }catch{if(current())aStatus.textContent='Could not load your attendance. Try opening this page again.';}
  })(),
  (async()=>{
   try{
    const data=teacherFeedbackRows(await call('schools_my_teacher_feedback_summary',{}));if(!current())return;
    fStatus.textContent=data.length?'':'No monthly feedback is ready to show yet.';
    for(const item of data){
     const row=month(feedback,item.month);
     bar(row,`Teaching satisfaction · ${item.satisfaction.toFixed(1)} / 5`,item.satisfaction,5);
     bar(row,`Clarity of explanations · ${item.clarity.toFixed(1)} / 5`,item.clarity,5);
    }
   }catch{if(current())fStatus.textContent='Could not load your feedback. Try opening this page again.';}
  })()
 ]);
}
