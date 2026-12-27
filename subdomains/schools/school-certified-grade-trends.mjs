const text=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const isId=value=>typeof value==='string'&&/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value);
const byId=rows=>Array.isArray(rows)?rows.filter(row=>isId(row?.id)):[];
const option=(id,label)=>'<option value="'+text(id)+'">'+text(label)+'</option>';
const schoolDate=value=>/^\d{4}-\d{2}-\d{2}$/.test(value??'')?value:'';
const pct=value=>Number.isFinite(value)&&value>0&&value<=100?value+'%':'Not eligible';

function previewMarkup(data,offset){
 if(data.state==='papers_changed')return '<p class="note warn">A certified paper changed or is no longer released. No scores are shown. A school manager can disable this series and certify a new one.</p>';
 if(data.state!=='ready')return '<p class="empty">This series is not available.</p>';
 const papers=(Array.isArray(data.papers)?data.papers:[]).slice(0,3);
 const rows=Array.isArray(data.rows)?data.rows:[];
 const complete=Number.isSafeInteger(data.complete_students)?data.complete_students:0;
 return '<article class="card stack"><h3>'+text(data.title)+'</h3><p>Rubric: '+text(data.rubric_version)+
  '</p><p class="muted">Latest three certified papers. A match means two consecutive declines totaling at least 15 percentage points. '+
  complete+' current '+(complete===1?'pupil has':'pupils have')+' three usable results. Missing or zero marks are excluded.</p>'+
  (rows.length?'<ul class="stack">'+rows.map(row=>'<li class="card"><strong>'+text(row.student_name)+'</strong><dl>'+
   papers.map((paper,i)=>'<dt>'+text(paper.name)+' · '+text(schoolDate(paper.school_date))+'</dt><dd>'+
    text(pct(row.scores?.[i]))+'</dd>').join('')+'</dl><p class="muted">Change across these papers: '+text(row.drop_points)+
   ' percentage points lower</p></li>').join('')+'</ul>':'<p class="empty">No pupils match this review rule.</p>')+
  ((offset>0||data.has_more)?'<div class="row">'+(offset>0?'<button type="button" data-grade-page="prev" class="quiet">Previous</button>':'')+
    (data.has_more?'<button type="button" data-grade-page="next" class="quiet">Next</button>':'')+'</div>':'')+'</article>';
}

export async function mountCertifiedGradeTrends(root,{current,workspace,preview,certify,disable,errorText}){
 root.innerHTML='<article class="card stack"><h2>Certified exam trends</h2>'+
  '<p>Only intentionally certified series are reviewed. This panel does not rank pupils, change results, create follow-up cases, or send alerts.</p>'+
  '<label for="grade-trend-class">Class</label><select id="grade-trend-class" disabled><option value="">Loading classes…</option></select>'+
  '<p role="status" class="muted" data-grade-message></p></article><div class="stack" data-grade-content></div><div class="stack" data-grade-preview></div>';
 const classPicker=root.querySelector('#grade-trend-class');
 const status=root.querySelector('[data-grade-message]'), body=root.querySelector('[data-grade-content]');
 const panel=root.querySelector('[data-grade-preview]');
 let selectedClass='', subject='', series='', offset=0, sequence=0, saving=false, manager=false;
 const notice=value=>{if(current())status.textContent=value;};
 const formatError=error=>errorText(error);
 function markup(data){
  manager=data.can_certify===true;
  const series=byId(data.series), subjects=byId(data.subjects), papers=byId(data.papers);
  const opts=subjects.map(s=>option(s.id,s.name)).join('');
  const picker=manager&&opts?'<article class="card stack"><h3>Certify a comparable series</h3>'+
   '<p class="muted">Choose 3–8 released papers on separate dates within 120 days. Use the same rubric version, comparable conditions and the same class and subject.</p>'+
   '<label for="grade-trend-subject">Subject</label><select id="grade-trend-subject"><option value="">Choose a subject</option>'+opts+'</select>'+
   (subject&&papers.length>=3?'<form data-grade-certify class="stack"><label for="grade-trend-title">Series name</label>'+
    '<input id="grade-trend-title" type="text" required maxlength="100" name="title" placeholder="For example, Autumn Maths checkpoints">'+
    '<label for="grade-trend-rubric">Shared rubric version</label><input id="grade-trend-rubric" type="text" required maxlength="100" name="rubric" placeholder="For example, Algebra rubric 2026 v1">'+
    '<fieldset><legend>Released exam papers</legend>'+papers.map(p=>'<label><input type="checkbox" name="paper" value="'+text(p.id)+'"> '+
     text(p.name)+' · '+text(schoolDate(p.school_date))+'</label>').join('')+'</fieldset>'+
    '<label><input type="checkbox" name="certified" required> I confirm these papers use the same rubric and comparable conditions for this class and subject.</label>'+
    '<button type="submit" class="action">Certify series</button></form>':subject?'<p class="muted">This subject needs at least three released papers to certify.</p>':'')+'</article>'
   :manager?'<article class="card"><p>No released papers are available for this class.</p></article>':'';
  body.innerHTML='<article class="card stack"><h3>Active certified series</h3>'+
    (series.length?series.map(s=>'<section class="card stack"><strong>'+text(s.title)+'</strong>'+
      '<p class="muted">'+text(s.subject)+' · Rubric '+text(s.rubric_version)+'</p><div class="row">'+
      '<button class="quiet" type="button" data-grade-open="'+text(s.id)+'">Preview matching pupils</button>'+
      (manager?'<button class="quiet" type="button" data-grade-disable="'+text(s.id)+'">Disable series</button>':'')+'</div></section>').join('')
     :'<p class="empty">No series has been certified for this selection.</p>')+'</article>'+picker;
  const subjectPicker=body.querySelector('#grade-trend-subject');
  if(subjectPicker)subjectPicker.value=subject;
 }
 const show=async (confirmation='')=>{
  const rev=++sequence, cls=selectedClass, sub=subject;
  series='';offset=0;body.replaceChildren();panel.replaceChildren();
  if(!cls){notice('Choose a class to start.');return;}
  notice('Loading certified series…');
  try{
   const data=await workspace(cls,sub||null);
   if(current()&&rev===sequence){markup(data);notice(confirmation);}
  }catch(error){if(current()&&rev===sequence)notice(formatError(error));}
 };
 const showPreview=async()=>{
  const rev=++sequence, opened=series;
  panel.replaceChildren();
  notice('Loading grade trend review…');
  try{
   const data=await preview(opened,offset);
   if(current()&&rev===sequence){
    panel.innerHTML=previewMarkup(data,offset);notice('');
    panel.scrollIntoView({block:'nearest'});
   }
  }catch(error){if(current()&&rev===sequence)notice(formatError(error));}
 };
 async function save(button,action){
  if(saving||!current())return;
  saving=true;
  ++sequence;classPicker.disabled=true;
  const editable=body.querySelector('#grade-trend-subject');
  if(editable)editable.disabled=true;
  button.disabled=true;
  notice('Saving…');
  try{await action();}
  catch(error){if(current())notice(formatError(error));}
  finally{saving=false;if(current()){classPicker.disabled=false;if(editable?.isConnected)editable.disabled=false;if(button.isConnected)button.disabled=false;}}
 }
 classPicker.addEventListener('change',()=>{
  if(!current()||saving)return;
  selectedClass=isId(classPicker.value)?classPicker.value:'';
  subject='';void show();
 });
 body.addEventListener('change',event=>{
  if(!current()||saving||event.target.id!=='grade-trend-subject')return;
  subject=isId(event.target.value)?event.target.value:'';void show();
 });
 body.addEventListener('click',event=>{
  if(!current()||saving)return;
  const button=event.target.closest('button');
  if(isId(button?.dataset.gradeOpen)){series=button.dataset.gradeOpen;offset=0;void showPreview();}
  if(manager&&isId(button?.dataset.gradeDisable)){
   // An explicit confirmation is required even though this touches only
   // optional certification metadata and does not touch a child's records.
   const card=button.closest('section');
   const first=!card.querySelector('[data-grade-confirm-disable]');
   if(first){
    button.hidden=true;
    const form=document.createElement('div');form.className='row';form.dataset.gradeConfirmDisable='';
    form.innerHTML='<p>Disable this series? The exams and results remain unchanged.</p>'+
     '<button class="quiet" type="button" data-grade-apply-disable="'+text(button.dataset.gradeDisable)+'">Confirm disable</button>'+
     '<button class="quiet" type="button" data-grade-cancel-disable>Cancel</button>';
    card.append(form);
    form.querySelector('button').focus();
   }
  }
  if(manager&&isId(button?.dataset.gradeApplyDisable))void save(button,async()=>{
   await disable(button.dataset.gradeApplyDisable);if(current())await show('Series disabled. Results were not changed.');
  });
  if(button?.hasAttribute('data-grade-cancel-disable')){
   const box=button.closest('[data-grade-confirm-disable]'),original=box.parentElement.querySelector('[data-grade-disable]');
   box.remove();original.hidden=false;original.focus();
  }
 });
 body.addEventListener('submit',event=>{
  event.preventDefault();
  if(!manager||!current()||saving||!isId(selectedClass)||!isId(subject)||!event.target.hasAttribute('data-grade-certify'))return;
  const data=new FormData(event.target), title=String(data.get('title')??'').trim(),rubric=String(data.get('rubric')??'').trim();
  const papers=data.getAll('paper').filter(isId), certified=data.get('certified')==='on';
  if(!title||!rubric||!certified||papers.length<3||papers.length>8){notice('Enter a rubric and confirm 3–8 papers from the same class and subject.');return;}
  void save(event.target.querySelector('button[type=submit]'),async()=>{
   const result=await certify(selectedClass,subject,title,rubric,papers,true);
   if(!current())return;
   await show('Series certified.');
   if(current()&&isId(result?.id)){series=result.id;void showPreview();}
  });
 });
 panel.addEventListener('click',event=>{
  const button=event.target.closest('button[data-grade-page]');
  if(!current()||saving||!button||!series)return;
  offset=Math.max(0,offset+(button.dataset.gradePage==='next'?30:-30));void showPreview();
 });
 try{
  const data=await workspace(null,null);
  if(!current())return;
  const classes=byId(data.classes);
  if(!classes.length){classPicker.innerHTML='<option>No class access</option>';notice('No classes are available for certified grade review.');return;}
  classPicker.innerHTML='<option value="">Choose a class</option>'+classes.map(c=>option(c.id,c.name+(c.year?' · '+c.year:''))).join('');
  classPicker.disabled=false;
  if(classes.length===1){selectedClass=classes[0].id;classPicker.value=selectedClass;await show();}
  else notice('Choose a class to start.');
 }catch(error){if(current()){classPicker.innerHTML='<option>Classes unavailable</option>';notice(formatError(error));}}
}
