import {ensureStudentExamStyle,loadStudentExamSchedules,studentResultMarkup} from './school-student-exams.mjs?v=share-buttons-1';
import {downloadExamResultCard} from './school-exam-result-card.mjs?v=report-design-3';
import {samePublishedMarks} from './school-result-verifier.mjs?v=direct-marks-1';
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const array=x=>Array.isArray(x)?x:[];
const option=(id,label)=>'<option value="'+esc(id)+'">'+esc(label)+'</option>';
const dateText=(value,zone)=>{const d=new Date(value);return Number.isFinite(+d)?new Intl.DateTimeFormat(undefined,{
 timeZone:zone||undefined,year:'numeric',month:'short',day:'numeric',hour:'numeric',minute:'2-digit',timeZoneName:'short'
}).format(d):'Not scheduled';};
const pageSize=30, marksSize=50;
const button=(key,label,id='')=>'<button type="button" class="'+(key==='create'?'action exam-create-action':key==='open'||key==='paper'?'quiet exam-open-action':'quiet')+'" data-exam-action="'+key+'" data-id="'+esc(id)+'">'+label+'</button>';
const badge=(t,tone='neutral')=>'<span class="exam-badge exam-badge--'+tone+'"><span aria-hidden="true"></span>'+esc(t)+'</span>';
const primaryIcon=key=>'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'+(key==='exams'?'<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M8 3v4m8-4v4M4 10h16m-12 5h4"/>':'<path d="M7 3h7l4 4v14H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z"/><path d="M14 3v5h5m-10 5h6m-6 4h6"/>')+'</svg>';
const emptyIcon='<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M5 5h14v14H5zM8 9h8m-8 3h8m-8 3h5"/></svg>';
const sectionTitles={latest:'Latest exam','past-exams':'Past exams',upcoming:'Upcoming & ongoing','student-ongoing':'Ongoing','student-upcoming':'Upcoming','student-past':'Past exams',
 'latest-result':'Latest result','past-results':'Past results',work:'Enter & publish results',review:'Waiting approval'};
const publishedResultsView=view=>['results','latest-result','past-results'].includes(view);
const isSingleView=view=>view==='latest'||view==='latest-result';
const scheduleView=view=>['latest','past-exams','upcoming','student-ongoing','student-upcoming','student-past'].includes(view);
export function examFeedPage(view,staff,offset){
 const feed=view==='latest'||view==='past-exams'?(staff?'latest':'history'):
  view==='latest-result'||view==='past-results'?'results':view==='work'?'latest':view;
 return {feed,limit:isSingleView(view)?1:pageSize+1,
  offset:isSingleView(view)?0:Math.max(0,offset)+(view==='past-results'||view==='past-exams'?1:0)};
}
const navButton=(action,id,title,selected)=>'<button type="button" class="quiet" data-exam-action="'+action+'" data-id="'+id+'" aria-pressed="'+String(selected)+'">'+(action==='panel'?primaryIcon(id):'')+esc(title)+'</button>';
export function examNavigationMarkup({panel='exams',view='upcoming',editable=false,teacher=false,owner=false,student=false}={}){
 const choices=panel==='exams'?(student?['student-ongoing','student-upcoming','student-past']:['latest','past-exams','upcoming']):['latest-result','past-results',...(editable||teacher?['work']:[]),...(owner?['review']:[])];
 return {choices,
  primary:navButton('panel','exams','Exams',panel==='exams')+navButton('panel','results','Results',panel==='results'),
  secondary:choices.length>1?choices.map(v=>navButton('view',v,sectionTitles[v],v===view)).join(''):''};
}
export function examCorrectionChanges(fields,rows){
 const changes=[];
 for(const row of rows){
  const value=String(fields['score-'+row.student_id]??'').trim();if(!value)continue;
  if(!/^(?:100(?:\.0{1,2})?|[0-9]{1,2}(?:\.\d{1,2})?)$/.test(value)||Number(value)>100)return null;
  if(Number(value)!==Number(row.score_percent))changes.push({student_id:row.student_id,score_percent:Number(value)});
 }
 return changes;
}
export async function examReportCards(exam,loadMarks){
 const papers=array(exam.papers).filter(p=>p.published===true);
 const roster=new Map();
 for(const paper of papers){
  for(let offset=0;;offset+=51){
   const marks=await loadMarks(paper.id,51,offset);
   for(const mark of marks){
    if(!mark.student_id)continue;
    if(!roster.has(mark.student_id))roster.set(mark.student_id,{studentName:mark.student_name??'Student',scores:new Map()});
    roster.get(mark.student_id).scores.set(paper.id,mark.score_percent);
   }
   if(marks.length<51)break;
   if(offset>=5049)throw Error('This exam has too many results to download in one request.');
  }
 }
 return [...roster.values()].map(({studentName,scores})=>({studentName,rows:papers.map(p=>{
  const score=scores.get(p.id)??null;
  return {subject:p.subject,scheduledAt:p.scheduled_at,releasedAt:p.result_date,score,remark:examResultRemark(score,exam.passing_percentage)};
 })}));
}
const reportButton=(exam,view,student=false)=>publishedResultsView(view)&&array(exam.papers).some(p=>p.published===true)?
 (student?'<div class="exam-download-options">'+button('download-shared','Download shareable PDF',exam.id)+button('download-card','Download private copy',exam.id)+
 '<p class="muted">Anyone with the QR on the shareable PDF can view subject marks without signing in. Your name and ID do not appear on the verification page.</p></div>':button('download-card','Download result card',exam.id)):'';

export function examListMarkup(exams,{view='latest',firstPage=true,emptyText,student=false}={}){
 const empty={latest:'No exams to show.',upcoming:'No published upcoming or ongoing exams.',results:'No published results to show.',review:'No results waiting for owner approval.',work:'No exam papers available for marks entry.','past-exams':'No older exams to show.','past-results':'No older published results to show.','latest-result':'No published results to show.'};
 return exams.length?exams.map((e,i)=>{
 const dates=array(e.papers).map(p=>p.scheduled_at).filter(x=>x&&Number.isFinite(Date.parse(x))).sort((a,b)=>Date.parse(a)-Date.parse(b));
 const pending=array(e.papers).filter(p=>p.review_state==='pending'||p.correction_state==='pending').length;
 const subjects=array(e.papers).length,isLatest=(view==='results'&&firstPage&&i===0)||view==='latest-result';
 const timeValue=['latest','past-exams'].includes(view)?dates[0]:view!=='work'?e.sort_at:null;
 const timeLabel=['latest','past-exams'].includes(view)?'First paper':['results','latest-result','past-results'].includes(view)?'Published':view==='review'?'Submitted':'Scheduled';
 const state=isLatest?badge('Latest result','success'):view==='upcoming'?badge(e.phase==='ongoing'?'Ongoing':'Upcoming',e.phase==='ongoing'?'success':'info'):
  ['work','review'].includes(view)&&pending?badge(pending+' waiting approval','warning'):'';
 return '<article class="exam-list-card"><div class="exam-list-card-body">'+(state?'<div class="exam-card-state">'+state+'</div>':'')+
 '<h3>'+esc(e.name)+'</h3><p class="exam-card-meta">'+esc(e.class_name)+' · '+subjects+' subject'+(subjects===1?'':'s')+'</p>'+
 (timeValue&&Number.isFinite(Date.parse(timeValue))?'<p class="exam-card-time"><span>'+timeLabel+'</span> <time datetime="'+esc(timeValue)+'">'+esc(dateText(timeValue,e.time_zone))+'</time></p>':'')+
 '</div><div class="exam-card-action">'+button('open',view==='upcoming'?'View dates':['results','latest-result','past-results'].includes(view)?'View results':view==='review'?'Review results':view==='work'?'Open marks':'Open exam',e.id)+reportButton(e,view,student)+'</div></article>';
 }).join(''):'<p class="empty exam-empty">'+emptyIcon+'<span>'+esc(emptyText??empty[view]??empty.latest)+'</span></p>';
}

const releasedResult=p=>p.published===true?badge('Result released','success'):'';
export function examResultRemark(score,threshold){
 if(score==null||score===''||!Number.isFinite(Number(score)))return 'Not graded';
 if(threshold==null||threshold===''||!Number.isFinite(Number(threshold)))return 'Not set';
 return Number(score)>=Number(threshold)?'Pass':'Fail';
}
function paperStatus(p){return p.correction_state==='pending'?'Correction waiting approval':p.published?'Result released':p.review_state==='pending'?'Awaiting owner approval':'Draft';}
function paperTone(p){return p.correction_state==='pending'||p.review_state==='pending'?'warning':p.published?'success':'neutral';}
function paperListMarkup(exam,editable,view,student=false){
 const dates=scheduleView(view),manage=editable&&['latest','past-exams'].includes(view),canEditDates=dates&&editable;
 const cols=dates?'<th>Subject</th><th>Scheduled</th><th>Exam dates</th>'+(canEditDates?'<th>Actions</th>':''):'<th>Subject</th><th>Exam date</th><th>Status</th><th></th>';
 return '<section class="exam-detail"><div class="row exam-detail-nav">'+button('back',dates?'Back to exams':'Back to results')+
  (manage&&!exam.legacy?button('add','Add subjects'):'')+reportButton(exam,view,student)+'</div><header class="exam-detail-heading"><p class="exam-eyebrow">'+(dates?'Exam schedule':'Exam results')+'</p><h2>'+esc(exam.name)+'</h2><p>'+esc(exam.class_name)+'</p>'+(manage&&exam.passing_percentage!=null?'<p>Passing percentage: '+esc(exam.passing_percentage)+'%</p>':'')+'</header>'+
  (manage&&exam.has_unpublished_dates?'<form class="exam-date-publish" data-publish-dates><p class="muted">Publish future and ongoing exam dates without releasing any marks.</p>'+
   '<button type="submit" class="action">Publish exam dates</button></form>':'')+
  '<div class="scroll exam-table-wrap"><table class="table exam-table"><thead><tr>'+cols+'</tr></thead><tbody>'+
  array(exam.papers).map(p=>'<tr><td data-label="Subject"><strong>'+esc(p.subject)+'</strong>'+(dates&&p.published===true?'<br>'+releasedResult(p):'')+'</td><td data-label="Scheduled">'+esc(dateText(p.scheduled_at,exam.time_zone))+'</td>'+
   (dates?'<td data-label="Exam dates">'+badge(p.schedule_published?'Published':'Draft',p.schedule_published?'success':'neutral')+'</td>'+
   (canEditDates?'<td class="exam-table-action">'+(!p.published?button('edit-date','Edit date',p.id):'<span class="muted">Date locked</span>')+'</td>':''):'<td data-label="Status">'+(p.correction_state==='pending'&&p.published===true?releasedResult(p)+' ':'')+badge(paperStatus(p),paperTone(p))+'</td><td class="exam-table-action">'+button('paper',
    view==='review'?(p.correction_state==='pending'?'Review correction':'Review marks'):
    view==='work'&&p.published&&p.teacher_can_mark?'View or correct marks':
    view==='work'&&!p.published&&p.review_state!=='pending'&&(editable||p.teacher_can_mark)?'Record marks':'View results',p.id)+'</td>')+'</tr>').join('')+
  '</tbody></table></div></section><div data-exam-paper></div>';
}
function paperChoices(subjects){
 if(!subjects.length)return '<p class="empty">No more subjects are assigned to this class.</p>';
 return '<fieldset class="exam-paper-choices"><legend>Subjects and dates (your local time)</legend>'+subjects.map(s=>'<div class="exam-paper-choice"><label class="exam-check-label"><input type="checkbox" name="subject" value="'+esc(s.id)+'"> '+esc(s.name)+'</label><label data-paper-time hidden>'+esc(s.name)+' date and time<input type="datetime-local" name="when-'+esc(s.id)+'" disabled></label></div>').join('')+'</fieldset>';
}
export async function mountSchoolExams(root,{active,editable,teacher,owner,read,write,publishDates,review,loadClasses,loadSubjects,loadMarks,loadStudents,correction,reschedule,errorText,schoolName,student=false,issueProof=null,resolveProof=null}){
 let exams=[],selected=null,selectedPaper=null,offset=0,markOffset=0,sequence=0,busy=false,more=false;
 student=student&&!editable&&!teacher&&!owner;
 if(student)ensureStudentExamStyle(root.ownerDocument);
 let panelName='exams',view=student?'student-ongoing':'latest',studentSchedules=null;
 const live=n=>active()&&sequence===n;
 root.classList.add('school-exam-workspace');
 root.innerHTML='<div class="exam-navigation"><div class="exam-primary" role="group" aria-label="Main exam panels" data-exam-panels></div><div class="exam-secondary" role="group" aria-label="Sections in this panel" data-exam-views></div></div><p class="exam-main-status" role="status" data-exam-status></p><div data-exam-list></div><div data-exam-dialog></div>';
 const tabs=root.querySelector('[data-exam-views]'),primary=root.querySelector('[data-exam-panels]');
 const drawTabs=()=>{const nav=examNavigationMarkup({panel:panelName,view,editable,teacher,owner,student});primary.innerHTML=nav.primary;tabs.innerHTML=nav.secondary;tabs.hidden=!nav.secondary;};
 drawTabs();
 const pane=root.querySelector('[data-exam-list]'),dialog=root.querySelector('[data-exam-dialog]'),status=root.querySelector('[data-exam-status]');
 const say=t=>{if(active())status.textContent=t??'';};
 const fail=e=>say(errorText(e));
 function drawList(){
  selected=selectedPaper=null;
  drawTabs();
  const studentStatus=view.startsWith('student-');
  const listView=studentStatus?(view==='student-past'?'past-exams':'upcoming'):view;
  const recent=student&&view==='student-past'&&offset===0?exams[0]:null;
  const emptyText=view==='student-ongoing'?'No ongoing exams.':view==='student-upcoming'?'No upcoming exams.':undefined;
  const list=recent&&exams.length===1?'':examListMarkup(recent?exams.slice(1):exams,{view:listView,firstPage:offset===0,emptyText,student});
  pane.innerHTML='<header class="exam-worklist-head"><div><p class="exam-eyebrow">'+(panelName==='exams'?'Schedule':'Results')+'</p><h2>'+esc(sectionTitles[view])+'</h2><p class="muted">'+
   (panelName==='exams'?(student?'Only published exam dates are shown.':'Review schedules and publish exam dates.'):view==='review'?'Approve submitted marks or corrections.':view==='work'?'Record marks for each exam subject.':'Only published marks are shown here.')+
   '</p></div>'+(editable&&view==='latest'?button('create','Create exam'):'')+'</header><div class="exam-card-grid">'+(recent?'<section class="student-exam-recent"><h3>Recent</h3>'+examListMarkup([recent],{view:listView,student})+'</section>':'')+list+'</div>'+
   ((offset||more)?'<nav class="row exam-paging" aria-label="Exam list pages">'+(offset?button('prev','Previous'):'')+(more?button('next','Next'):'')+'</nav>':'');
 }
 async function reload(wanted=null,notice=null){
  const n=++sequence;
  if(student&&view.startsWith('student-')){
   studentSchedules??=loadStudentExamSchedules(read).catch(error=>{studentSchedules=null;throw error;});
   const items=(await studentSchedules)[view.slice('student-'.length)];
   if(!live(n))return;
   exams=items.slice(offset,offset+pageSize);more=items.length>offset+pageSize;drawList();return;
  }
  const q=examFeedPage(view,editable||teacher,offset);
  const rows=await read(q.feed,q.limit,q.offset);
  if(!live(n))return;
  if(!Array.isArray(rows))throw Error('Exams are unavailable');
  exams=rows.slice(0,isSingleView(view)?1:pageSize);more=!isSingleView(view)&&rows.length>pageSize;
  if(student&&view==='latest-result'&&exams.length){
   selected=null;
   const exam=exams[0],cards=await examReportCards(exam,loadMarks);
   if(live(n))pane.innerHTML=studentResultMarkup(exam,cards[0],reportButton(exam,view,true));
   return;
  }
  selected=wanted?exams.find(e=>e.id===wanted)??null:view==='latest-result'?exams[0]??null:null;
  if(selected){
   drawExam();
   if(view==='latest-result'&&selected.papers?.length)await openPaper(selected.papers[0].id);
  }else drawList();
  if(notice)say(notice);
 }
 function drawExam(){
  pane.innerHTML=paperListMarkup(selected,editable,view,student);
  const form=pane.querySelector('[data-publish-dates]');
  form?.addEventListener('submit',async e=>{
   e.preventDefault();if(!selected||!active()||busy||!editable||!['latest','past-exams'].includes(view))return;
   const id=selected.id,legacy=selected.legacy,submit=form.querySelector('button');
   busy=true;submit.disabled=true;say('Publishing exam dates…');
   try{
    const count=await publishDates(id,legacy);
    if(!active())return;
    if(!Number.isInteger(count))throw Error('Date publication could not be confirmed.');
    await reload(id,count?('Published '+count+' subject date'+(count===1?'':'s')+'. No marks were published.'):'No unpublished upcoming dates remain.');
   }catch(error){if(active())fail(error);}
   finally{busy=false;submit.disabled=false;}
  });
 }
 function closeEditor(){const d=dialog.querySelector('dialog');d?.close();dialog.replaceChildren();}
 function editDate(paperId){
  const exam=selected,paper=exam?.papers.find(row=>row.id===paperId);
  if(!paper||paper.published||!reschedule)return;
  const before=new Date(paper.scheduled_at);
  if(!Number.isFinite(+before))return;
  const n=++sequence,local=new Date(+before-before.getTimezoneOffset()*60000).toISOString().slice(0,16);
  dialog.innerHTML='<dialog class="exam-editor" aria-labelledby="exam-date-editor-title"><header><p class="exam-eyebrow">Exam schedule</p>'+
   '<h2 id="exam-date-editor-title">Edit paper date</h2></header><form><p>'+esc(exam.name)+' · '+esc(paper.subject)+'</p>'+
   '<label>New date and time (your local time)<input type="datetime-local" name="when" value="'+esc(local)+'" required></label>'+
   '<p class="muted">'+(paper.schedule_published?'The changed date will replace the published schedule for this subject.':'This paper’s schedule stays in draft.')+'</p>'+
   '<div class="row"><button class="action" type="submit">Save date</button>'+button('cancel','Cancel')+'</div><p role="status" data-editor-message></p></form></dialog>';
  const d=dialog.querySelector('dialog'),f=d.querySelector('form'),save=f.querySelector('[type=submit]'),msg=f.querySelector('[data-editor-message]');
  d.showModal();
  f.addEventListener('submit',async event=>{
   event.preventDefault();if(!live(n)||!d.open||busy)return;
   const when=f.elements.when.value,newDate=new Date(when);
   if(!when||!Number.isFinite(+newDate)){msg.textContent='Choose a valid date and time.';return;}
   if(when===local){closeEditor();say('The date is unchanged.');return;}
   busy=true;save.disabled=true;msg.textContent='Saving date…';
   try{
    const done=await reschedule(paper.id,paper.scheduled_at,newDate.toISOString());
    if(done!==true)throw Error('The date change could not be confirmed.');
    if(live(n)){closeEditor();await reload(exam.id,'Exam date updated for '+paper.subject+'.');}
   }catch(e){if(live(n))msg.textContent=errorText(e);}
   finally{busy=false;save.disabled=false;}
  });
 }
 async function editor(add){
  const n=++sequence;
  const classes=add?[{id:selected.class_id,name:selected.class_name}]:await loadClasses();
  if(!live(n))return;
  dialog.innerHTML='<dialog class="exam-editor" aria-labelledby="exam-editor-title"><header><p class="exam-eyebrow">Exam schedule</p><h2 id="exam-editor-title">'+(add?'Add exam subjects':'Create class exam')+'</h2></header><form data-exam-form="create">'+
   (add?'<p>'+esc(selected.name)+' · '+esc(selected.class_name)+'</p>':
   '<label>Exam name<input name="name" required maxlength="100" list="exam-name-options" placeholder="e.g. Midterm"></label><datalist id="exam-name-options"><option value="Midterm"><option value="Final"><option value="Summer Exam"></datalist><label>Passing percentage (%)<input type="number" name="passing_percentage" min="0" max="100" step="0.01" required></label>')+
   '<label>Class<select name="class_id" required'+(add?' disabled':'')+'>'+option('','Choose a class')+classes.map(c=>option(c.id,c.name)).join('')+'</select></label>'+
   '<div data-subject-choices></div><div class="row exam-editor-actions"><button class="action" type="submit" disabled>'+(add?'Add subjects':'Create draft exam')+'</button>'+button('cancel','Cancel')+'</div><p role="status" data-editor-message></p></form></dialog>';
  const d=dialog.querySelector('dialog'),form=d.querySelector('form'),classSelect=form.elements.class_id,choices=form.querySelector('[data-subject-choices]'),save=form.querySelector('[type=submit]');
  d.showModal();let generation=0;
  async function subjects(){
   const g=++generation,cls=classSelect.value;save.disabled=true;
   choices.textContent=cls?'Loading class subjects…':'Choose a class first.';
   if(!cls)return;
   try {
    const rows=await loadSubjects(cls);
    if(!live(n)||generation!==g||!d.open)return;
    const used=new Set(add?selected.papers.map(p=>p.subject_id):[]);
    choices.innerHTML=paperChoices(rows.filter(s=>!used.has(s.id)));
   } catch(e){if(live(n)&&generation===g)choices.textContent=errorText(e);}
  }
  classSelect.addEventListener('change',()=>void subjects());
  choices.addEventListener('change',e=>{
   if(e.target.name!=='subject')return;
   const field=form.elements['when-'+e.target.value];if(!field)return;
   field.disabled=!e.target.checked;field.required=e.target.checked;field.closest('label').hidden=!e.target.checked;
   save.disabled=!choices.querySelector('input:checked');
  });
  form.addEventListener('submit',async e=>{
   e.preventDefault();if(!live(n)||busy||save.disabled)return;
   const f=new FormData(form), papers=f.getAll('subject').map(subject_id=>({subject_id,scheduled_at:new Date(f.get('when-'+subject_id))}));
   if(!papers.length||papers.some(p=>!Number.isFinite(+p.scheduled_at)))return;
   busy=true;save.disabled=true;
   const msg=form.querySelector('[data-editor-message]');msg.textContent='Saving exam…';
   try{
    const id=await write(add?'add_papers':'create',{...(add?{group_id:selected.id}:{class_id:classSelect.value,name:f.get('name'),passing_percentage:f.get('passing_percentage')}),papers:papers.map(p=>({...p,scheduled_at:p.scheduled_at.toISOString()}))});
    if(!active())return;
    closeEditor();if(!add)offset=0;
    await reload(id,add?'Subjects added. Results are still drafts.':'Exam saved. Results are still drafts.');
    if(!exams.some(x=>x.id===id))say('Exam saved. Find it in the list by its scheduled date.');
   }catch(e){if(active()){if(d.open)msg.textContent=errorText(e);else fail(e);}}
   finally{busy=false;save.disabled=false;}
  });
  if(add){classSelect.value=selected.class_id;await subjects();}
 }
 async function openPaper(paperId,at=0){
  const exam=selected,p=exam?.papers.find(x=>x.id===paperId);if(!p)return;
  const n=++sequence,panel=pane.querySelector('[data-exam-paper]');if(!panel)return;
  selectedPaper=p;markOffset=at;panel.innerHTML='<p role="status">Loading results…</p>';
  const teacherEntry=teacher&&view==='work'&&p.teacher_can_mark===true;
  const canReview=owner&&(view==='work'||view==='review')&&!p.published&&p.review_state==='pending';
  const writable=view==='work'&&!p.published&&p.review_state!=='pending'&&p.review_state!=='approved'&&(teacherEntry||editable);
  const canPublish=editable&&view==='work'&&!p.published&&!p.review_state;
  const canSubmit=teacherEntry&&!p.published&&p.review_state!=='pending';
  const pending=(view==='work'||view==='review')&&p.published&&p.correction_state==='pending'&&(owner||teacherEntry);
  const canCorrect=teacherEntry&&p.published&&!pending;
  const [marks,students,request]=await Promise.all([loadMarks(p.id,marksSize+1,at),writable?loadStudents(exam.class_id):[],pending?correction(p.id,'read',{}):null]);
  if(!live(n))return;
  const names=new Map(students.map(x=>[x.id,x.display_name]));
  const shown=marks.slice(0,marksSize);
  panel.innerHTML='<section class="exam-paper-results"><header class="exam-paper-heading"><div><p class="exam-eyebrow">Subject results</p><h3>'+esc(p.subject)+' results</h3><p>'+esc(dateText(p.scheduled_at,exam.time_zone))+'</p></div>'+badge(paperStatus(p),paperTone(p))+'</header>'+
  (shown.length?'<div class="scroll exam-table-wrap"><table class="table exam-score-table"><thead><tr><th>Student</th><th>Score</th><th>Remark</th></tr></thead><tbody>'+shown.map(m=>'<tr><td>'+esc(m.student_name??names.get(m.student_id)??'Student')+'</td><td>'+esc(m.score_percent)+'%</td><td>'+esc(examResultRemark(m.score_percent,exam.passing_percentage))+'</td></tr>').join('')+'</tbody></table></div>':'<p class="empty">No results to show.</p>')+
  '<div class="row">'+(at?button('mark-prev','Previous results'):'')+(marks.length>marksSize?button('mark-next','More results'):'')+'</div>'+
  (writable&&students.length?'<form data-paper-command="save_mark"><h4>Record a mark</h4><label>Student<select name="student_id" required>'+option('','Choose a student')+students.map(s=>option(s.id,s.display_name)).join('')+'</select></label><label>Score (%)<input type="number" name="score_percent" min="0" max="100" step="0.01" required></label><button type="submit" class="action">Save mark</button></form>':'')+
  (canPublish&&(shown.length||exam.legacy)?'<form data-paper-command="publish"><label><input type="checkbox" required> Publish '+esc(p.subject)+' results for students and guardians</label><button type="submit" class="action">Publish results</button></form>':'')+
  (canSubmit&&shown.length?'<form data-paper-command="submit"><p>Marks stay private until the school owner approves them.</p><button type="submit" class="action">Submit for approval</button></form>':'')+
  (canReview?'<form data-paper-command="approve"><label><input type="checkbox" required> Release '+esc(p.subject)+' results to students and guardians</label><button type="submit" class="action">Approve &amp; publish</button></form>'+
   '<form data-paper-command="return"><button type="submit" class="quiet">Return for corrections</button></form>':'')+
  (canCorrect&&shown.length?'<form data-paper-command="correction_submit" class="exam-correction"><h4>Correct published marks</h4>'+
   '<p>Enter only the scores you want to change. Students keep their current results until the owner approves the correction.</p>'+
   '<div class="exam-correction-grid">'+shown.map(m=>'<label>'+esc(m.student_name??'Student')+' · currently '+esc(m.score_percent)+'%<input type="number" min="0" max="100" step="0.01" name="score-'+esc(m.student_id)+'" placeholder="No change"></label>').join('')+'</div>'+
   '<label>Reason for correction<textarea name="reason" required maxlength="500" rows="3"></textarea></label><button type="submit" class="action">Submit correction for approval</button></form>':'')+
  (request?.id?'<section class="exam-correction exam-review-note"><h4>Correction waiting approval</h4><p class="exam-correction-reason"><strong>Reason:</strong> '+esc(request.reason)+'</p>'+
   '<ul>'+array(request.changes).map(m=>'<li>'+esc(m.student_name??'Student')+': '+esc(m.previous_score_percent)+'% → '+esc(m.score_percent)+'%</li>').join('')+'</ul>'+
   (owner?'<form data-paper-command="correction_approve"><label><input type="checkbox" required> Publish these corrected marks to students and guardians</label><button type="submit" class="action">Approve &amp; publish correction</button></form>'+
   '<form data-paper-command="correction_return"><button type="submit" class="quiet">Return correction</button></form>':'')+'</section>':'')+
  '<p role="status" data-paper-status></p></section>';
  for(const f of panel.querySelectorAll('form'))f.addEventListener('submit',async e=>{
   e.preventDefault();if(!live(n)||busy)return;
   busy=true;const submit=f.querySelector('[type=submit]'), msg=panel.querySelector('[data-paper-status]');submit.disabled=true;
   const action=f.dataset.paperCommand;msg.textContent='Saving…';
   try{
    const data=Object.fromEntries(new FormData(f));
    if(action==='correction_submit'){
     const reason=String(data.reason??'').trim(),changes=examCorrectionChanges(data,shown);
     if(!canCorrect||!reason||reason.length>500||!changes?.length){msg.textContent='Enter a reason and at least one changed score from 0 to 100.';return;}
     await correction(p.id,'submit',{reason,changes});
     await reload(exam.id,'Correction submitted. The currently published result has not changed.');
    }else if(action==='correction_approve'||action==='correction_return'){
     if(!owner||!request?.id)throw Error('Correction is not available.');
     await correction(p.id,action==='correction_approve'?'approve':'return',{correction_id:request.id});
     await reload(exam.id,action==='correction_approve'?'Corrected results published.':'Correction returned. Published results did not change.');
    }else{
    if(action==='save_mark'&&!teacherEntry||action==='publish')await write(action,{paper_id:p.id,...data});
    else await review(p.id,action,data);
    if(!active())return;
    if(action==='publish'||action==='approve')await reload(exam.id,'Results published for '+p.subject+'.');
    else if(action==='submit')await reload(exam.id,'Submitted for owner approval. The results are not published.');
    else if(action==='return')await reload(exam.id,'Returned for corrections. The results are not published.');
    else say('Mark saved.');
    }
    if(selected?.id===exam.id)await openPaper(p.id,at);
   }catch(error){if(active()){msg.textContent=errorText(error);fail(error);}}
   finally{busy=false;submit.disabled=false;}
  });
 }
 async function report(exam,share=false){
  if(busy||!exam||!publishedResultsView(view))return;
  busy=true;say('Preparing result card…');
  try{
   const cards=await examReportCards(exam,loadMarks);
   if(!active())return;
   if(!cards.length){say('No released marks are available to download.');return;}
   if(cards.length===1){
    let verification;
    if(student&&issueProof&&resolveProof){
     try{
      const proof=await issueProof(exam,share===true);
      if(!/^[0-9a-f]{64}$/.test(proof?.token??'')||typeof proof?.reference!=='string')throw Error('Proof unavailable');
      const snapshot=await resolveProof(proof.token);
      if(!active())return;
      if(!snapshot||snapshot.exam_id!==exam.id||snapshot.reference!==proof.reference||!samePublishedMarks(cards[0].rows,snapshot.subjects)){
       say('These marks changed while preparing the PDF. Refresh Results and download again.');return;
      }
      const url=new URL('/verify-result.html',location.origin);url.hash='result-proof='+proof.token;
      verification={reference:proof.reference,url:url.href};
     }catch{if(active())say('Could not issue a verification QR. Please try downloading again.');return;}
    }
    if(active())await downloadExamResultCard({...cards[0],exam,schoolName,verification});
    say('Result card ready.');return;
   }
   say('');
   dialog.innerHTML='<dialog class="exam-editor" aria-labelledby="exam-report-title"><form><h2 id="exam-report-title">Download result card</h2><p>'+esc(exam.name)+' · '+esc(exam.class_name)+'</p><label>Student<select name="student" required>'+option('','Choose student')+cards.map((c,i)=>option(i,c.studentName)).join('')+'</select></label><div class="row"><button class="action" type="submit">Download PDF</button>'+button('cancel','Cancel')+'</div><p data-report-status role="status"></p></form></dialog>';
   const d=dialog.querySelector('dialog'),f=d.querySelector('form');d.showModal();
   f.addEventListener('submit',async event=>{
    event.preventDefault();
    const value=f.elements.student.value,card=value!==''&&cards[Number(value)];
    if(!active()||!card||!d.open||busy)return;
    busy=true;const submit=f.querySelector('[type=submit]');submit.disabled=true;
    try{await downloadExamResultCard({...card,exam,schoolName});if(active()){closeEditor();say('Result card ready.');}}
    catch(error){if(active())f.querySelector('[data-report-status]').textContent=errorText(error);}
    finally{busy=false;submit.disabled=false;}
   });
  }finally{busy=false;}
 }
 root.addEventListener('click',async e=>{
  const b=e.target.closest('button[data-exam-action]');if(!b||!active()||busy)return;
  say('');
  try{
   switch(b.dataset.examAction){
    case 'panel':if(['exams','results'].includes(b.dataset.id)&&panelName!==b.dataset.id){
     panelName=b.dataset.id;view=panelName==='exams'?(student?'student-ongoing':'latest'):'latest-result';
     offset=0;drawTabs();pane.innerHTML='<p role="status">Loading…</p>';await reload();
    }break;
    case 'view':if(examNavigationMarkup({panel:panelName,view,editable,teacher,owner,student}).choices.includes(b.dataset.id)&&view!==b.dataset.id){
     view=b.dataset.id;offset=0;drawTabs();pane.innerHTML='<p role="status">Loading…</p>';await reload();
    }break;
    case 'create':if(editable&&view==='latest')await editor(false);break;
    case 'add':if(editable&&selected&&!selected.legacy&&['latest','past-exams'].includes(view))await editor(true);break;
    case 'edit-date':if(editable&&scheduleView(view))editDate(b.dataset.id);break;
    case 'cancel':sequence++;closeEditor();break;
    case 'open':sequence++;selected=exams.find(x=>x.id===b.dataset.id);if(selected)drawExam();break;
    case 'back':sequence++;drawList();break;
    case 'prev':offset=Math.max(0,offset-pageSize);await reload();break;
    case 'next':offset+=pageSize;await reload();break;
    case 'paper':await openPaper(b.dataset.id);break;
    case 'download-card':await report(exams.find(x=>x.id===b.dataset.id));break;
    case 'download-shared':if(student)await report(exams.find(x=>x.id===b.dataset.id),true);break;
    case 'mark-prev':if(selectedPaper)await openPaper(selectedPaper.id,Math.max(0,markOffset-marksSize));break;
    case 'mark-next':if(selectedPaper)await openPaper(selectedPaper.id,markOffset+marksSize);break;
   }
  }catch(e){fail(e);}
 });
 try{await reload();}catch(e){fail(e);}
}
