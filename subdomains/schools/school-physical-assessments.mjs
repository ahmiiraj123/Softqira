const escape=value=>String(value??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
const option=(id,label)=>'<option value="'+escape(id)+'">'+escape(label)+'</option>';
const scoreLabel={pass:'Pass',fail:'Fail',missed:'Missed',not_recorded:'Not recorded'};
const pageSize=25;
const scoped=(school,rpc)=>(name,params={})=>rpc(name,{p_school_id:school,...params});
const select=(el,key)=>el.querySelector('[data-in-class="'+key+'"]');
const numeric=(x,min,max)=>String(x??'').trim()!==''&&Number.isFinite(Number(x))&&Number(x)>=min&&Number(x)<=max;
const twoDecimals=x=>Math.abs(Number(x)*100-Math.round(Number(x)*100))<0.000001;
const dateValid=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x;

export function checkInClassMarks(values,roster,max,publish){
 const rows=[];
 for(const [index,student] of roster.entries()){
  const value=values.get('m'+index);
  if(values.has('missed'+index)){rows.push({student_id:student.student_id,marks:null,missed:true});continue;}
  if(String(value??'').trim()===''){
   if(publish)return {error:'Enter marks or select Missed for every student before publishing.',index};
   continue;
  }
  if(!numeric(value,0,max)||!twoDecimals(value))return {error:'Marks must be between 0 and '+max+', with no more than two decimal places.',index};
  rows.push({student_id:student.student_id,marks:Number(value),missed:false});
 }
 if(publish&&!roster.length)return {error:'There are no students on this roster to publish.'};
 return {rows};
}

export async function mountPhysicalAssessments(root,{school,branch,active,rpc,errorText}){
 const call=scoped(school,rpc);
 let offset=0,choices=null,sequence=0;
 const current=n=>active()&&n===sequence;
 const explain=e=>e.code==='40001'?'This draft changed in another session. Reopen the test to review the latest marks.':e.code==='22023'&&e.serverMessage?e.serverMessage:errorText?.(e)||'The request could not be completed. Try again.';
 async function list(notice=''){
  const seq=++sequence;
  root.innerHTML='<p role="status">Loading in-class tests…</p>';
  try{
   const [rows,pairs]=await Promise.all([
    call('schools_physical_assessments',{p_branch_id:branch,p_limit:pageSize+1,p_offset:offset}),
    choices??call('schools_assignment_choices',{p_branch_id:branch})
   ]);
   if(!current(seq))return;
   if(!Array.isArray(rows)||!Array.isArray(pairs))throw new Error('Bad assessment list');
   choices=pairs;
   const shown=rows.slice(0,pageSize);
   root.innerHTML='<div class="row between"><h2>In-class tests</h2><button type="button" class="action" data-in-class="new"'+(choices.length?'':' disabled')+'>Record a test</button></div>'+
    '<p>Enter marks for a test or quiz students took in class. Nothing is shared with students until you publish.</p>'+
    (notice?'<p class="note" role="status">'+escape(notice)+'</p>':'')+
    (!choices.length?'<p class="muted">No assigned classes and subjects are available in this branch.</p>':'')+
    (shown.length?'<div class="stack">'+shown.map((row,i)=>'<article class="card row between"><div><h3>'+escape(row.title)+'</h3><p class="muted">'+escape([row.class_name,row.subject_name,row.assessed_on].filter(Boolean).join(' · '))+' · '+(row.published?'Published':'Draft')+(Number.isInteger(row.recorded_count)&&Number.isInteger(row.roster_count)?' · '+row.recorded_count+' / '+row.roster_count+' recorded':'')+'</p></div><button type="button" class="quiet" data-in-class="open-'+i+'">'+(row.published?'View results':'Edit marks')+'</button></article>').join('')+'</div>':'<p class="muted">No in-class tests yet.</p>')+
    '<div class="row">'+(offset?'<button type="button" class="quiet" data-in-class="previous">Previous</button>':'')+(rows.length>pageSize?'<button type="button" class="quiet" data-in-class="next">Next</button>':'')+'</div>';
   select(root,'new')?.addEventListener('click',()=>{if(current(seq)&&choices.length)create();});
   select(root,'previous')?.addEventListener('click',()=>{offset=Math.max(0,offset-pageSize);void list();});
   select(root,'next')?.addEventListener('click',()=>{offset+=pageSize;void list();});
   shown.forEach((row,i)=>select(root,'open-'+i)?.addEventListener('click',()=>{if(current(seq))void detail(row.id);}));
  }catch(e){if(current(seq)){root.innerHTML='<p class="note" role="status">'+escape(explain(e))+'</p><button type="button" class="quiet" data-in-class="retry">Retry</button>';select(root,'retry')?.addEventListener('click',()=>void list());}}
 }
 function create(){
  const seq=++sequence;
  const classOptions=[...new Map(choices.map(x=>[x.class_id,x.class_name])).entries()];
  root.innerHTML='<div class="row between"><h2>Record an in-class test</h2><button type="button" class="quiet" data-in-class="back">Back to tests</button></div>'+
   '<form class="form-grid" data-in-class="form"><label>Class<select name="class_id" required>'+option('','Choose a class')+classOptions.map(([id,name])=>option(id,name)).join('')+'</select></label>'+
   '<label>Subject<select name="subject_id" required disabled>'+option('','Choose a class first')+'</select></label>'+
   '<label>Test or quiz name<input required name="title" maxlength="120"></label><label>Test date<input required type="date" name="date"></label>'+
   '<label>Maximum marks<input name="max_marks" required type="number" min="1" max="100000" step="0.01"></label>'+
   '<label>Passing marks<input name="passing_marks" required type="number" min="1" step="0.01" aria-describedby="in-class-pass-hint"></label>'+
   '<p id="in-class-pass-hint" class="span muted">Set the minimum score needed to pass, up to the maximum marks.</p>'+
   '<button type="submit" class="action">Create draft and enter marks</button><p class="span" role="status"></p></form>';
  const form=select(root,'form'),cls=form.elements.namedItem('class_id'),subject=form.elements.namedItem('subject_id'),passing=form.elements.namedItem('passing_marks'),maxInput=form.elements.namedItem('max_marks'),back=select(root,'back');
  const setStatus=msg=>{form.querySelector('[role=status]').textContent=msg;};
  maxInput.addEventListener('input',()=>{passing.max=maxInput.value;});
  cls.addEventListener('change',()=>{
   const subjects=choices.filter(x=>x.class_id===cls.value);
   subject.innerHTML=option('','Choose a subject')+subjects.map(x=>option(x.subject_id,x.subject_name)).join('');
   subject.disabled=!subjects.length;
  });
  let busy=false;
  back.addEventListener('click',()=>{if(!busy)void list();});
  form.addEventListener('submit',async e=>{
   e.preventDefault();if(!current(seq)||busy)return;
   const values=new FormData(form),title=String(values.get('title')??'').trim(),date=values.get('date'),max=values.get('max_marks'),passingMarks=values.get('passing_marks');
   if(!choices.some(x=>x.class_id===cls.value&&x.subject_id===subject.value)||!title||title.length>120||!dateValid(date)||!numeric(max,1,100000)||!twoDecimals(max)||(!numeric(passingMarks,1,Number(max))||!twoDecimals(passingMarks))){setStatus('Choose an assigned class and subject, a name and date, and valid maximum and passing marks.');return;}
   const submit=form.querySelector('button[type=submit]');
   busy=true;submit.disabled=true;back.disabled=true;setStatus('Creating draft…');
   try{
    const saved=await call('schools_save_physical_assessment',{p_class_id:cls.value,p_subject_id:subject.value,p_title:title,p_assessed_on:date,p_max_marks:Number(max),p_passing_marks:Number(passingMarks),p_entries:[],p_publish:false});
    if(!current(seq))return;
    if(typeof saved?.id!=='string'||saved.published!==false)throw new Error('Bad draft response');
    await detail(saved.id);
   }catch(error){if(current(seq))setStatus(explain(error));}
   finally{busy=false;submit.disabled=false;back.disabled=false;}
  });
 }
 async function detail(id,notice=''){
  const seq=++sequence;
  root.innerHTML='<p role="status">Loading student marks…</p>';
  try{
   const row=await call('schools_physical_assessment',{p_assessment_id:id});
   if(!current(seq))return;
   if(row?.id!==id||!Array.isArray(row.entries)||!numeric(row.max_marks,1,100000))throw new Error('Bad assessment detail');
   const roster=row.entries,readOnly=row.published===true,max=Number(row.max_marks);
   root.innerHTML='<div class="row between"><h2>'+escape(row.title)+'</h2><button type="button" class="quiet" data-in-class="back">Back to tests</button></div>'+
    '<p class="muted">'+escape([row.class_name,row.subject_name,row.assessed_on].filter(Boolean).join(' · '))+' · Maximum '+escape(max)+(row.passing_marks==null?'':' · Pass at '+escape(row.passing_marks))+'</p>'+
    (notice?'<p role="status" class="note">'+escape(notice)+'</p>':'')+
    '<p>'+(readOnly?'Published results.':'Enter a mark or choose Missed. Drafts may leave students unrecorded. Publishing shares the results and locks this record.')+'</p>'+
    '<form data-in-class="form"><div class="stack">'+roster.map((r,i)=>'<div class="card row between"><span><strong>'+escape(r.student_name)+'</strong>'+(r.student_number?'<br><span class="muted">'+escape(r.student_number)+'</span>':'')+'</span>'+
       (readOnly?'<span>'+escape(r.marks==null?'—':r.marks+' / '+max)+' · '+escape(scoreLabel[r.status]??'Recorded')+'</span>':
        '<label>Marks<input aria-label="Marks for '+escape(r.student_name)+'" name="m'+i+'" type="number" min="0" max="'+max+'" step="0.01" value="'+escape(r.marks??'')+'"'+(r.status==='missed'?' disabled':'')+'></label>'+
        '<label class="row"><input aria-label="Mark '+escape(r.student_name)+' missed" type="checkbox" name="missed'+i+'"'+(r.status==='missed'?' checked':'')+'> Missed</label>')+'</div>').join('')+
    (!roster.length?'<p class="muted">There are no students in this assessment roster.</p>':'')+'</div>'+
    (readOnly?'':'<p role="status"></p><label class="row"><input type="checkbox" name="confirm"> I’ve reviewed these marks and want to publish them.</label>'+
      '<div class="row"><button type="submit" class="quiet" value="draft">Save draft</button><button type="submit" class="action" value="publish">Publish results</button></div>')+'</form>';
   const form=select(root,'form'),back=select(root,'back');
   let busy=false;
   back.addEventListener('click',()=>{if(!busy)void list();});
   if(readOnly)return;
   roster.forEach((_,i)=>{
    const missed=form.elements.namedItem('missed'+i),mark=form.elements.namedItem('m'+i);
    missed.addEventListener('change',()=>{mark.disabled=missed.checked;});
   });
   const status=form.querySelector('[role=status]');
   form.addEventListener('submit',async event=>{
    event.preventDefault();if(!current(seq)||busy)return;
    const publish=event.submitter?.value==='publish',values=new FormData(form),result=checkInClassMarks(values,roster,max,publish);
    if(result.error){status.textContent=result.error;form.elements.namedItem('m'+result.index)?.focus();return;}
    if(publish&&!values.has('confirm')){status.textContent='Confirm that you’ve reviewed the marks before publishing.';form.elements.namedItem('confirm').focus();return;}
    busy=true;back.disabled=true;
    const controls=[...form.elements].filter(x=>!x.disabled);controls.forEach(x=>{x.disabled=true;});
    status.textContent=publish?'Publishing results…':'Saving draft…';
    try{
     const saved=await call('schools_save_physical_assessment',{p_assessment_id:id,p_class_id:row.class_id,p_subject_id:row.subject_id,p_title:row.title,p_assessed_on:row.assessed_on,p_max_marks:max,p_passing_marks:row.passing_marks??null,p_entries:result.rows,p_publish:publish,p_expected_updated_at:row.updated_at??null});
     if(!current(seq))return;
     if(saved?.id!==id||saved.published!==publish)throw new Error('Unconfirmed save');
     await detail(id,publish?'Results published.':'Draft saved.');
    }catch(error){if(current(seq))status.textContent=explain(error);}
    finally{busy=false;back.disabled=false;controls.forEach(x=>{x.disabled=false;});}
   });
  }catch(error){
   if(!current(seq))return;
   root.innerHTML='<p class="note" role="status">'+escape(explain(error))+'</p><button type="button" class="quiet" data-in-class="retry">Retry</button> <button type="button" class="quiet" data-in-class="back">Back to tests</button>';
   select(root,'retry')?.addEventListener('click',()=>void detail(id,notice));select(root,'back')?.addEventListener('click',()=>void list());
  }
 }
 await list();
}
