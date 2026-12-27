import {overviewBars,resultPercent} from './school-overview-bars.mjs?v=1';
const names={present:'Present',late:'Late',absent:'Absent',excused:'Excused',unmarked:'Unmarked'};
const routes=[
 ['Classes','Open classes'],['Timetable','Open timetable'],
 ['Attendance','Open attendance'],['Fees & finance','Open fees']
];

export async function mountParentOverview(root,{current,loadRoster,loadResults,go}){
 if(!current())return;
 const doc=root.ownerDocument;
 const el=(tag,value='',cls='')=>{const n=doc.createElement(tag);n.textContent=value;if(cls)n.className=cls;return n;};
 const button=(label,handler,cls='quiet')=>{
  const node=el('button',label,cls);node.type='button';
  node.addEventListener('click',()=>{if(current())handler();});return node;
 };
 const navigation=(route,label,cls)=>button(label,()=>go(route),cls);
 const page=el('div','','student-overview-vision');
 const stylesheet=el('link');stylesheet.rel='stylesheet';stylesheet.href='./school-student-overview-style.css?v=1';
 const hero=el('header','','student-overview-hero'),copy=el('div','','student-overview-hero-copy');
 copy.append(el('p','Parent workspace','student-overview-hero-eyebrow'),el('h2','Your children at a glance'),
  el('p','Check attendance and recent marks, or go straight to classes, timetable and fees.','student-overview-hero-description'));
 const quick=el('div','','student-overview-quick-links');
 for(const [route,label] of routes)quick.append(navigation(route,label,'student-overview-quick-link'));
 copy.append(quick);
 const agenda=el('aside','','student-overview-hero-agenda');
 const selection=el('div','','stack');selection.setAttribute('aria-live','polite');
 agenda.append(el('p','Linked children','student-overview-agenda-label'),selection);
 hero.append(copy,agenda);
 const feedback=el('div','','stack');feedback.setAttribute('aria-live','polite');
 const grid=el('div','','student-overview-grid');
 function card(title,eyebrow,mark,kind){
  const panel=el('section','','card student-overview-card student-overview-card-'+kind);
  const head=el('header','','student-overview-card-header'),label=el('div');
  label.append(el('p',eyebrow,'student-overview-card-eyebrow'),el('h2',title));
  head.append(label,el('span',mark,'student-overview-card-mark'));
  const body=el('div','','stack student-overview-card-body');body.setAttribute('aria-live','polite');
  panel.append(head,body);return {panel,body};
 }
 const attendance=card('Attendance today','Daily register','Attendance','attendance');
 const results=card('Recent assessments','Published scores','Results','progress');
 grid.append(attendance.panel,results.panel);
 page.append(hero,feedback);
 root.replaceChildren(stylesheet,page);
 let roster=new Map(), rosterRun=0, marksRun=0;

 function clearChildren(message,warning=false,retry=false){
  marksRun++;
  roster=new Map();
  selection.replaceChildren();
  attendance.body.replaceChildren();
  results.body.replaceChildren();
  page.replaceChildren(hero,feedback);
  const status=el('p',message,warning?'note warn':'muted');
  feedback.replaceChildren(status);
  if(retry)feedback.append(button('Retry overview',()=>void load()));
 }

 async function showChild(id){
  if(!current()||!roster.has(id))return;
  const revision=++marksRun, active=()=>current()&&revision===marksRun&&roster.has(id);
  const child=roster.get(id);
  const label=Object.hasOwn(names,child.status)?names[child.status]:'Not available';
  const item=el('li');
  item.append(el('strong',label),el('div','Today’s daily register · UTC','muted'));
  const list=el('ul','','student-overview-list');list.append(item);
  attendance.body.replaceChildren(list,navigation('Attendance','View monthly attendance','quiet student-overview-card-link'));
  results.body.replaceChildren(el('p','Loading published marks…','muted'));
  try{
   const rows=await loadResults(id);
   if(!active())return;
   if(!Array.isArray(rows))throw Error('Missing published marks');
   const scores=rows.filter(r=>r&&r.published!==false&&(!r.student_id||r.student_id===id))
    .map(r=>[r.title||'Assessment',resultPercent(r)]).filter(([,score])=>score!==null).slice(0,4);
   if(!scores.length){results.body.replaceChildren(el('p','No published marks yet.','muted'));return;}
   const chart=el('div');chart.innerHTML=overviewBars('Recent published marks',scores,{maximum:100,suffix:'%'});
   results.body.replaceChildren(chart);
  }catch(error){
   if(!active())return;
   if(error?.code==='42501'||error?.status===401||error?.status===403){
    clearChildren('Linked child access changed. Reload the overview to check again.',true,true);return;
   }
   results.body.replaceChildren(el('p','Could not load published marks.','note warn'),
    button('Retry marks',()=>{if(active())void showChild(id);}));
  }
 }

 async function load(){
  if(!current())return;
  const revision=++rosterRun, active=()=>current()&&revision===rosterRun;
  clearChildren('Loading linked children…');
  try{
   const data=await loadRoster();
   if(!active())return;
   if(!Array.isArray(data?.roster))throw Error('Missing linked children');
   for(const child of data.roster){
    if(typeof child?.student_id==='string'&&child.student_id&&!roster.has(child.student_id))roster.set(child.student_id,child);
   }
   if(!roster.size){clearChildren('No verified linked children are available in this view.');return;}
   feedback.replaceChildren();
   if(data.has_more)feedback.append(el('p','Showing the first 10 linked children.','muted'));
   page.append(grid);
   const [first]=roster.keys();
   if(roster.size===1)selection.append(el('p',roster.get(first).display_name||'Linked child','student-overview-agenda-title'));
   else{
    const label=el('label','Choose a child','student-overview-agenda-detail');
    const picker=el('select');
    picker.setAttribute('aria-label','Choose a child');
    for(const [id,child] of roster){const option=el('option',child.display_name||'Linked child');option.value=id;picker.append(option);}
    picker.value=first;
    picker.addEventListener('change',()=>{if(active()&&roster.has(picker.value))void showChild(picker.value);});
    label.append(picker);selection.append(label);
   }
   await showChild(first);
  }catch{if(active())clearChildren('Could not load linked children.',true,true);}
 }
 return load();
}
