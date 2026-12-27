import {ensureStudentExamStyle,studentResultMarkup} from './school-student-exams.mjs?v=share-buttons-1';
const uuid=v=>typeof v==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(v);
const text=(value,max=160)=>typeof value==='string'?value.trim().slice(0,max):'';
const choices=[
 ['ongoing','Ongoing'],['upcoming','Upcoming'],['past','Past']
];
const results=[
 ['latest','Latest result'],['past-results','Past results']
];
const empty={
 ongoing:'No ongoing exams.',upcoming:'No upcoming exams.',past:'No past exams.',
 latest:'No published results yet.','past-results':'No older published results.'
};
const batch=25;
function date(value,zone){
 if(typeof value!=='string'||!Number.isFinite(Date.parse(value)))return '';
 const options={dateStyle:'medium',timeStyle:'short'};
 try{return new Intl.DateTimeFormat('en-GB',{...options,timeZone:zone||'UTC'}).format(new Date(value));}
 catch{return new Intl.DateTimeFormat('en-GB',{...options,timeZone:'UTC'}).format(new Date(value));}
}
function score(value){
 if(typeof value!=='number'&&!(typeof value==='string'&&value.trim()))return null;
 const n=Number(value);return Number.isFinite(n)&&n>=0&&n<=100?n:null;
}
const asRows=value=>Array.isArray(value)?value:[];
const marks=row=>asRows(row?.papers).map(p=>{
 const percent=score(p?.score);
 return {subject:text(p?.subject)||'Subject',score:percent,remark:percent!==null&&['Pass','Fail'].includes(p?.remark)?p.remark:'Not set'};
}).filter(r=>r.score!==null);

export async function mountGuardianExams(root,{current,listChildren,read}){
 if(!current())return;
 const doc=root.ownerDocument,el=(tag,value='',cls='')=>{
  const n=doc.createElement(tag);n.textContent=value;if(cls)n.className=cls;return n;
 };
 const button=(label,fn,cls='quiet')=>{
  const n=el('button',label,cls);n.type='button';n.addEventListener('click',()=>{if(current())return fn();});return n;
 };
 ensureStudentExamStyle(doc);
 const pane=el('div','','school-exam-workspace stack'),notice=el('div','','stack');
 notice.setAttribute('aria-live','polite');pane.append(notice);root.replaceChildren(pane);
 let verified=new Map(),selected='',view='ongoing',page=0,run=0;
 const toolbar=el('div','','exam-navigation'),primary=el('div','','exam-primary'),secondary=el('div','','exam-secondary');
 primary.setAttribute('role','group');primary.setAttribute('aria-label','Main exam panels');
 secondary.setAttribute('role','group');secondary.setAttribute('aria-label','Exam views');toolbar.append(primary,secondary);
 const selectPane=el('div','','card'),list=el('div','','stack');
 list.setAttribute('aria-live','polite');
 function showAlert(message,retry=false){
  verified=new Map();selected='';selectPane.replaceChildren();list.replaceChildren();primary.replaceChildren();secondary.replaceChildren();
  pane.replaceChildren(notice);
  notice.replaceChildren(el('p',message,'note warn'));
  if(retry)notice.append(button('Try again',loadChildren));
 }
 async function loadChildren(){
  if(!current())return;
  const n=++run,active=()=>current()&&run===n;
  pane.replaceChildren(notice);notice.replaceChildren(el('p','Loading linked children…','muted'));
  try{
   const raw=await listChildren();if(!active())return;
   if(!Array.isArray(raw))throw Error('Invalid linked children');
   const safe=new Map();
   for(const r of raw){if(uuid(r?.id)&&text(r.display_name)&&!safe.has(r.id))safe.set(r.id,text(r.display_name));}
   verified=safe;
   if(!verified.size){showAlert('No verified linked children are available.');return;}
   selected=verified.has(selected)?selected:[...verified.keys()][0];
   notice.replaceChildren();
   const label=el('label','Child');
   if(verified.size>1){
    const select=el('select');select.setAttribute('aria-label','Choose a child');
    for(const [id,name] of verified){const op=el('option',name);op.value=id;select.append(op);}
    select.value=selected;
    select.addEventListener('change',()=>{
     if(current()&&verified.has(select.value)&&selected!==select.value){
      selected=select.value;page=0;return load();
     }
    });
    label.append(select);selectPane.replaceChildren(label);
   }else selectPane.replaceChildren(el('strong',verified.get(selected)));
   pane.replaceChildren(selectPane,toolbar,notice,list);
   return load();
  }catch(error){
   if(active())showAlert(error?.code==='42501'||error?.status===403?
    'Linked child access changed.':'Could not load linked children.',true);
  }
 }
 function navigation(){
  const inResults=results.some(([id])=>id===view);
  function tab(label,pressed,target){
   const b=button(label,()=>{
    if(view===target)return;
    view=target;page=0;return load();
   },pressed?'action':'quiet');
   b.setAttribute('aria-pressed',String(pressed));return b;
  }
  primary.replaceChildren(tab('Exams',!inResults,inResults?'ongoing':view),tab('Results',inResults,inResults?view:'latest'));
  secondary.replaceChildren(...(inResults?results:choices).map(([id,label])=>tab(label,view===id,id)));
 }
 function examCard(row,showMarks){
  const card=el('article','','card exam-card'),title=el('h3',text(row?.name)||'Exam');
  const subtitle=el('p',[text(row?.class_name),date(row?.sort_at,row?.time_zone)].filter(Boolean).join(' · '),'muted');
  const details=el('details'),label=el('summary',showMarks?'View published results':'View papers');
  details.append(label);
  const papers=el('ul','','student-exam-result-subjects');
  const rows=showMarks?marks(row):asRows(row?.papers).map(r=>({
   subject:text(r?.subject)||'Subject',scheduled:date(r?.scheduled_at,row?.time_zone),published:r?.published===true
  }));
  for(const r of rows){
   const item=el('li');
   item.append(el('strong',r.subject));
   if(showMarks){
    const remark=el('span',r.remark==='Not set'?'—':r.remark,'student-exam-remark');
    remark.setAttribute('data-tone',r.remark==='Pass'?'good':r.remark==='Fail'?'bad':'neutral');
    item.append(el('span',r.score+'%'),remark);
   }else item.append(el('span',r.scheduled||'Date not available'),el('span',r.published?'Result released':'Published schedule','muted'));
   papers.append(item);
  }
  details.append(rows.length?papers:el('p',showMarks?'No released marks to show.':'No published papers to show.','muted'));
  card.append(title,subtitle,details);return card;
 }
 function paint(rows,kind,offset,hasMore){
  const label=([...choices,...results].find(([id])=>id===kind)?.[1]??'Exams');
  const title=el('header','','exam-worklist-head'),group=el('div');
  group.append(el('p',kind==='latest'||kind==='past-results'?'Results':'Schedule','exam-eyebrow'),el('h2',label));title.append(group);
  const grid=el('div','','exam-card-grid'),hasRows=rows.length>0;
  if(kind==='latest'&&rows[0]){
   const report=el('div');report.innerHTML=studentResultMarkup(rows[0],{rows:marks(rows[0])},'');
   grid.append(report);
  }else{
   if(kind==='past'&&offset===0&&rows.length){
    const recent=el('section','','student-exam-recent');
    recent.append(el('h3','Recent'),examCard(rows[0],false));grid.append(recent);rows=rows.slice(1);
   }
   grid.append(...rows.map(row=>examCard(row,kind==='past-results')));
  }
  if(!hasRows)grid.append(el('p',empty[kind],'muted'));
  list.replaceChildren(title,grid);
  if(offset||hasMore){
   const paging=el('nav','','row exam-paging');paging.setAttribute('aria-label','Exam pages');
   if(offset)paging.append(button('Previous',()=>{page=Math.max(0,page-1);return load();}));
   if(hasMore)paging.append(button('Next',()=>{page++;return load();}));
   list.append(paging);
  }
 }
 async function load(quiet=false){
  if(!current()||!verified.has(selected))return;
  const n=++run,id=selected,desired=view,at=page*batch,active=()=>current()&&run===n&&selected===id;
  if(!quiet){notice.replaceChildren();navigation();list.replaceChildren(el('p','Loading exams…','muted'));}
  const result=desired==='latest'||desired==='past-results';
  try{
   const payload=await read(id,result?'results':desired,desired==='latest'?1:batch+1,
    at+(desired==='past-results'?1:0));
   if(!active())return;
   if(!Array.isArray(payload))throw Error('Invalid exam payload');
   paint(payload.slice(0,desired==='latest'?1:batch),desired,at,desired!=='latest'&&payload.length>batch);
  }catch(error){
   if(!active())return;
   if(error?.code==='42501'||error?.status===401||error?.status===403){showAlert('Linked child access changed.',true);return;}
   if(!quiet)list.replaceChildren(el('p','Could not load exams.','note warn'),button('Try again',()=>load()));
  }
 }
 await loadChildren();
 return {refresh:()=>load(true)};
}
