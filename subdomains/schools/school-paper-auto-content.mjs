const MAX_SECTIONS=12,MAX_QUESTIONS=50,MAX_OPTIONS=8,MIN_OPTIONS=2;
const take=(x,n)=>Array.isArray(x)?x.slice(0,n):[];
const text=(v,n)=>typeof v==='string'?v.slice(0,n):'';
const decimal=v=>typeof v==='number'&&Number.isFinite(v)?String(v):text(v,12);
const question=()=>({type:'free',text:'',marks:'',options:['','']});
const section=i=>({name:'Section '+String.fromCharCode(65+i),total:'',questions:[question()]});
export function normalizeAutoSections(input){
 return take(input,MAX_SECTIONS).map((s,i)=>({
  name:typeof s?.name==='string'?text(s.name,120):section(i).name,
  total:decimal(s?.total),
  questions:take(s?.questions,MAX_QUESTIONS).map(q=>({
   type:q?.type==='mcq'?'mcq':'free',text:text(q?.text,4000),marks:decimal(q?.marks),
   options:take(q?.options,MAX_OPTIONS).map(x=>text(x,500))
  }))
 }));
}
export function autoMarkMinor(value){
 const s=decimal(value).trim();
 if(!/^\d{1,7}(?:\.\d{1,2})?$/.test(s))return null;
 const [whole,fraction='']=s.split('.');
 return 100*Number(whole)+Number(fraction.padEnd(2,'0'));
}
export function formatAutoMinor(n){
 return Number.isSafeInteger(n)&&n>=0?(n/100).toFixed(n%100===0?0:2).replace(/(\.\d)0$/,'$1'):'—';
}
const sum=values=>values.length&&values.every(v=>v!==null)?values.reduce((a,b)=>a+b,0):null;
export function autoMarkTotals(sections){
 const normalized=normalizeAutoSections(sections);
 const sectionComputedMinor=normalized.map(s=>sum(s.questions.map(q=>autoMarkMinor(q.marks))));
 const sectionStatedMinor=normalized.map(s=>autoMarkMinor(s.total));
 return {sectionComputedMinor,sectionStatedMinor,computedMinor:sum(sectionComputedMinor),statedMinor:sum(sectionStatedMinor)};
}
export function validateAutoPaper(input,maxMarks){
 const max=autoMarkMinor(maxMarks),sections=normalizeAutoSections(input);
 if(max===null||max<=0)return 'Enter positive maximum marks, with up to two decimal places.';
 if(!sections.length)return 'Add at least one section.';
 const totals=autoMarkTotals(sections);
 for(const [i,s] of sections.entries()){
  const name=s.name.trim();
  if(!name)return 'Enter a heading for section '+(i+1)+'.';
  if(!s.questions.length)return name+' needs at least one question.';
  if(totals.sectionStatedMinor[i]===null)return 'Enter total marks for '+name+', with up to two decimal places.';
  for(const [j,q] of s.questions.entries()){
   const label=name+', question '+(j+1);
   if(!q.text.trim())return label+' needs question text.';
   if(autoMarkMinor(q.marks)===null)return label+' needs marks of zero or more, with up to two decimal places.';
   if(q.type==='mcq'&&(q.options.length<MIN_OPTIONS||q.options.some(o=>!o.trim())))return label+' needs between 2 and 8 completed answer options.';
  }
  if(totals.sectionComputedMinor[i]!==totals.sectionStatedMinor[i])
   return name+' states '+formatAutoMinor(totals.sectionStatedMinor[i])+' marks, but its questions add up to '+formatAutoMinor(totals.sectionComputedMinor[i])+'.';
 }
 if(max!==totals.statedMinor)
  return 'The paper states '+formatAutoMinor(max)+' maximum marks, but the sections add up to '+formatAutoMinor(totals.statedMinor)+'.';
 return '';
}
export function mountAutoPaperContent(root,{sections,active=()=>true,onChange=()=>{},confirmReduction}){
 if(!active())return;
 const doc=root.ownerDocument;
 if(!doc.querySelector('link[data-auto-paper-style]')){
  const link=doc.createElement('link');link.rel='stylesheet';link.href='./school-paper-auto-content.css?v=1';
  link.setAttribute('data-auto-paper-style','');doc.head.append(link);
 }
 const e=(tag,body='',cls='')=>{const el=doc.createElement(tag);el.textContent=body;if(cls)el.className=cls;return el;};
 const b=(body,run,cls='quiet')=>{const button=e('button',body,cls);button.type='button';button.addEventListener('click',()=>{if(active())run();});return button;};
 const scroll=e('div','','auto-paper-sections stack'),top=e('div','','auto-paper-content-heading'),overall=e('p','','auto-mark-summary');
 overall.setAttribute('role','status');
 const keep=confirmReduction??(message=>doc.defaultView?.confirm(message)??false);
 const chairs=new WeakMap();
 const change=()=>{if(active()){summaries();onChange();}};
 const topTitle=e('div');topTitle.append(e('h2','Sections and questions'),e('p','Set the section marks, then enter each question. A printed paper does not include answer keys.','muted'));
 const addSection=b('Add section',()=>{
  if(sections.length>=MAX_SECTIONS)return;
  const next=section(sections.length);sections.push(next);scroll.append(renderSection(next));change();chairs.get(next)?.name.focus?.();
 },'action');
 const numberOfSections=e('select');for(let n=1;n<=MAX_SECTIONS;n++){const option=e('option',String(n));option.value=String(n);numberOfSections.append(option);}
 numberOfSections.addEventListener('change',()=>{
  if(!active())return;
  const target=Number(numberOfSections.value),prior=sections.length;
  if(!Number.isInteger(target)||target<1||target>MAX_SECTIONS){numberOfSections.value=String(Math.max(1,prior));return;}
  if(target<prior&&sections.slice(target).some(s=>s.total.trim()||s.questions.some(q=>q.text.trim()||q.marks.trim()||q.options.some(o=>o.trim())))&&!keep('Reduce the section count? This removes the last '+(prior-target)+' section(s).')){
   numberOfSections.value=String(prior);return;
  }
  while(sections.length<target)sections.push(section(sections.length));
  if(target<prior)sections.splice(target);
  scroll.replaceChildren(...sections.map(renderSection));change();
 });
 top.append(topTitle,label('Number of sections',numberOfSections),addSection);root.replaceChildren(top,overall,scroll);
 function label(title,el){const wrap=e('label',title);wrap.append(el);return wrap;}
 function entry(title,value,edit,{area=false,size=12,numeric=false}={}){
  const el=e(area?'textarea':'input');el.value=value;el.maxLength=size;
  if(area)el.rows=3;else{el.type='text';if(numeric)el.inputMode='decimal';}
  el.addEventListener('input',()=>{if(active()){edit(el.value);change();}});return [label(title,el),el];
 }
 function summaries(){
  const marks=autoMarkTotals(sections);
  overall.textContent='Question marks: '+formatAutoMinor(marks.computedMinor)+' · Stated section marks: '+formatAutoMinor(marks.statedMinor);
  numberOfSections.value=String(Math.max(1,sections.length));
  addSection.disabled=sections.length>=MAX_SECTIONS;
  sections.forEach((s,i)=>{
   const sectionUi=chairs.get(s);if(!sectionUi)return;
   const a=marks.sectionComputedMinor[i],b=marks.sectionStatedMinor[i];
   sectionUi.total.textContent='Question marks: '+formatAutoMinor(a)+' / '+formatAutoMinor(b)+(a!==null&&b!==null&&a!==b?' · totals do not match':'');
   sectionUi.total.classList.toggle('is-mismatched',a!==null&&b!==null&&a!==b);
  });
 }
 function renderQuestion(q,i){
  const box=e('article','','auto-paper-question stack'),head=e('div','','auto-paper-question-head'),type=e('select'),answers=e('div','','auto-paper-options stack');
  for(const [key,caption] of [['free','Written response'],['mcq','Multiple choice']]){
   const opt=e('option',caption);opt.value=key;type.append(opt);
  }
  type.value=q.type;head.append(e('strong','Question '+(i+1)),label('Question type',type),entry('Marks',q.marks,v=>q.marks=v,{numeric:true})[0]);
  function renderOptions(focusAt=-1){
   answers.replaceChildren();
   if(q.type!=='mcq')return;
   const entries=[];
   q.options.forEach((value,j)=>{
    const row=e('div','','auto-paper-option'),part=entry('Option '+String.fromCharCode(65+j),value,v=>q.options[j]=v,{size:500});
    entries.push(part[1]);row.append(part[0]);
    if(q.options.length>MIN_OPTIONS)row.append(b('Remove option '+String.fromCharCode(65+j),()=>{
     if(q.options[j].trim()&&!keep('Remove this answer option?'))return;
     q.options.splice(j,1);renderOptions(Math.min(j,q.options.length-1));change();
    }));
    answers.append(row);
   });
   if(q.options.length<MAX_OPTIONS)answers.append(b('Add answer option',()=>{q.options.push('');renderOptions(q.options.length-1);change();}));
   entries[focusAt]?.focus?.();
  }
  type.addEventListener('change',()=>{if(!active())return;q.type=type.value==='mcq'?'mcq':'free';if(q.type==='mcq')while(q.options.length<MIN_OPTIONS)q.options.push('');renderOptions();change();});
  box.append(head,entry('Question text',q.text,v=>q.text=v,{area:true,size:4000})[0],answers);
  renderOptions();
  return box;
 }
 function renderSection(s){
  const card=e('section','','card auto-paper-section stack'),meta=e('div','','auto-paper-section-meta'),questions=e('div','','stack'),total=e('p','','auto-mark-summary');
  const [title,name]=entry('Section heading',s.name,v=>s.name=v,{size:120}),stated=entry('Section total marks',s.total,v=>s.total=v,{numeric:true})[0];
  const count=e('select');for(let n=1;n<=MAX_QUESTIONS;n++){const option=e('option',String(n));option.value=String(n);count.append(option);}
  if(!s.questions.length)s.questions.push(question());
  count.value=String(s.questions.length);
  const drawQuestions=()=>questions.replaceChildren(...s.questions.map(renderQuestion));
  count.addEventListener('change',()=>{
   if(!active())return;
   const target=Number(count.value),prior=s.questions.length;
   if(!Number.isSafeInteger(target)||target<1||target>MAX_QUESTIONS){count.value=String(prior);return;}
   if(target<prior&&s.questions.slice(target).some(q=>q.text.trim()||q.marks.trim()||q.options.some(o=>o.trim()))&&!keep('Reduce the question count? This removes the last '+(prior-target)+' question(s).')){count.value=String(prior);return;}
   while(s.questions.length<target)s.questions.push(question());
   if(target<prior)s.questions.splice(target);
   drawQuestions();change();
  });
  meta.append(title,label('Number of questions',count),stated,b('Remove section',()=>{
   if(s.questions.some(q=>q.text.trim()||q.marks.trim()||q.options.some(o=>o.trim()))&&!keep('Remove this section and its questions?'))return;
   const index=sections.indexOf(s);if(index>=0)sections.splice(index,1);
   card.remove();change();addSection.focus?.();
  }));
  card.append(meta,total,questions);chairs.set(s,{name,total});drawQuestions();return card;
 }
 sections.forEach(s=>scroll.append(renderSection(s)));summaries();
}
