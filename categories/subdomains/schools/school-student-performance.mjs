const pageSize=10;
const graphSize=24;
const statuses={pass:'Pass',fail:'Fail',missed:'Missed',not_attempted:'Fail · Not attempted',not_recorded:'Not recorded',graded:'Graded',pending:'Awaiting result',submitted:'Submitted',in_progress:'In progress',excused:'Excused'};
const noScore=new Set(['missed','not_attempted','not_recorded','pending','submitted','in_progress','excused']);
const toNumber=value=>typeof value==='number'||typeof value==='string'&&value.trim()!==''?Number(value):NaN;
const number=new Intl.NumberFormat('en-GB',{maximumFractionDigits:2});
const kind=row=>row.source==='online'?'Online quiz':row.source==='physical'?'In-class test':row.source==='exam'?'Exam':row.source==='assignment'?'Assignment':null;
export async function mountStudentPerformance(root,{call,current,studentId,branchId=null,studentName='',view='performance',errorText=()=>''}){
 const doc=root.ownerDocument;
 const el=(tag,text='',className='')=>{const n=doc.createElement(tag);n.textContent=text;if(className)n.className=className;return n;};
 const button=label=>{const n=el('button',label,'quiet');n.type='button';return n;};
 let revision=0,offset=0,verifiedStudentId=studentId??null,latest=null,firstPage=null;
 const inClass=view==='in_class',request=inClass?'schools_my_in_class_results':'schools_assessment_performance';
 const status=row=>Object.hasOwn(statuses,row.status)?statuses[row.status]:'Not recorded';
 const name=row=>row.title||'Assessment';
 const date=row=>typeof row.assessment_date==='string'&&/^\d{4}-\d{2}-\d{2}/.test(row.assessment_date)?row.assessment_date.slice(0,10):'Date not recorded';
 function marks(row){
  const points=toNumber(row.marks),max=toNumber(row.max_marks);
  return !noScore.has(row.status)&&Number.isFinite(points)&&points>=0&&Number.isFinite(max)&&max>0&&points<=max?{points,max}:null;
 }
 function summary(records){
  const card=el('section','','card stack');
  card.append(el('h3','Performance summary'));
  const scores=records.map(marks).filter(Boolean);
  if(scores.length){
   const percent=scores.reduce((sum,{points,max})=>sum+100*points/max,0)/scores.length;
   card.append(el('strong',number.format(percent)+'% average score','attendance-rate-value'));
  }else card.append(el('p','No scored assessments yet.','muted'));
  const list=el('ul');
  for(const [source,label] of [['exam','Exam'],['assignment','Assignment'],['online','Online quiz'],['physical','In-class test']]){
   const results=records.filter(r=>r.source===source);
   const scored=results.filter(marks).length;
   list.append(el('li',label+' · '+scored+' scored of '+results.length));
  }
  card.append(list,el('p','Based on up to 100 recent results. Each scored result counts equally; missing marks are not counted as zero.','muted'));
  return card;
 }
 function graph(records){
  const card=el('section','','card stack'),heading=el('h3','Score graph');
  card.append(heading);
  const plotted=records.flatMap(row=>{const score=marks(row);return score?[{row,...score}]:[];}).slice(0,graphSize).reverse();
  if(!plotted.length){card.append(el('p','No recent scored assessments to plot.','muted'));return card;}
  card.append(el('p','Latest '+plotted.length+' scored assessments, oldest first. Percentages make scores with different totals comparable. Missed tests are not counted as zero.','muted'));
  for(const {row,points,max} of plotted){
   const pct=points/max*100,caption=[kind(row),name(row),date(row)].filter(Boolean).join(' · ')+' · '+number.format(pct)+'%';
   const label=el('label',caption),bar=el('progress');
   bar.max=100;bar.value=pct;bar.className='student-performance-bar';label.append(bar);card.append(label);
  }
  return card;
 }
 function history(records){
  const card=el('section','','card stack');card.append(el('h3',inClass?'In-class test results':'Assessment history'));
  for(const row of records){
   const item=el('article','','row');
   const summary=el('div');
   summary.append(el('strong',name(row)),el('div',[
    date(row),inClass?null:kind(row),row.class_name,row.subject_name
   ].filter(Boolean).join(' · '),'muted'));
   const score=marks(row);
   if(inClass&&toNumber(row.passing_marks)>0)summary.append(el('div','Passing marks: '+number.format(toNumber(row.passing_marks)),'muted'));
   const result=[status(row),score?number.format(score.points)+' / '+number.format(score.max):null].filter(Boolean).join(' · ');
   item.append(summary,el('span',result,'badge'));card.append(item);
  }
  return card;
 }
 async function load(nextOffset){
  const run=++revision,active=()=>current()&&revision===run;
  if(!active())return;
  const loading=el('p','Loading performance…','muted');loading.setAttribute('role','status');root.replaceChildren(loading);
  let data;
  try{
   data=nextOffset===0&&firstPage?firstPage:await call(request,inClass?{p_limit:pageSize+1,p_offset:nextOffset}:{p_student_id:studentId??null,p_branch_id:branchId,p_limit:nextOffset===0?100:pageSize+1,p_offset:nextOffset});
   const candidate=verifiedStudentId??data?.[0]?.student_id;
   if(!Array.isArray(data)||data.some(row=>typeof candidate!=='string'||row?.student_id!==candidate||(inClass&&row.source!=='physical')))throw Error('Unverified student records');
   if(active()){
    if(candidate)verifiedStudentId=candidate;
    if(nextOffset===0){firstPage=data;latest=data;}
   }
  }catch(error){
   if(!active())return;
   const err=el('p',errorText(error)||'Unable to load student performance.','note warn');err.setAttribute('role','alert');
   const retry=button('Try again');retry.addEventListener('click',()=>{if(active())void load(nextOffset);});
   root.replaceChildren(err,retry);return;
  }
  if(!active())return;
  if(!data.length&&nextOffset>0)return load(Math.max(0,nextOffset-pageSize));
  offset=nextOffset;
  const wrap=el('div','','stack');
  if(studentName)wrap.append(el('p',studentName,'eyebrow'));
  if(!inClass)wrap.append(summary(latest??data),graph(latest??data));
  if(!data.length)wrap.append(el('p',inClass?'No in-class test results have been published for you yet.':'No assessment results are available for this student yet.','note'));
  else{
   wrap.append(history(data.slice(0,pageSize)));
   if(offset>0||data.length>pageSize){
    const pages=el('div','','row');
    if(offset>0){const prev=button('Previous results');prev.addEventListener('click',()=>{if(active())void load(offset-pageSize);});pages.append(prev);}
    if(data.length>pageSize){const next=button('Older results');next.addEventListener('click',()=>{if(active())void load(offset+pageSize);});pages.append(next);}
    wrap.append(pages);
   }
  }
  root.replaceChildren(wrap);
 }
 return load(0);
}
