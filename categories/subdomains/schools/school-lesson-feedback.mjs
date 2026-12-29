const questions=[
 ['teacher_satisfaction','How satisfied were you with the teaching in this lesson?'],
 ['teacher_clarity','How clearly did the teacher explain the lesson?'],
 ['school_environment','How satisfied were you with the learning environment?'],
 ['school_resources','How satisfied were you with the learning resources?']
];
export function payload(id,values){
 if(typeof id!=='string'||!id||values.length!==questions.length||values.some(v=>!['1','2','3','4','5'].includes(v)))return null;
 return Object.fromEntries([['p_lesson_id',id],...questions.map(([key],i)=>['p_'+key,Number(values[i])])]);
}
export function resultRows(rows){
 if(!Array.isArray(rows))throw Error('Unexpected summary');
 return rows.flatMap(r=>{
  const scores=[r?.school_environment,r?.school_resources];
  return /^\d{4}-(0[1-9]|1[0-2])-01$/.test(r?.month)&&scores.every(x=>Number.isFinite(x)&&x>=1&&x<=5)?[{month:r.month,scores}]:[];
 }).sort((a,b)=>b.month.localeCompare(a.month));
}
function ui(root){
 return (tag,copy,container=root)=>{
  const node=root.ownerDocument.createElement(tag);
  if(copy!==undefined)node.textContent=copy;
  container.append(node);return node;
 };
}
export async function mountLessonFeedback(root,{call,current=()=>true}){
 root.className+=' lesson-feedback-view';
 const add=ui(root),status=add('p'),refresh=add('button','Refresh eligible lessons'),cards=add('div');
 refresh.type='button';refresh.className='quiet';cards.className='stack';
 status.setAttribute('role','status');status.setAttribute('aria-live','polite');
 add('p','Feedback is optional. Lessons appear after they finish and your Present attendance is visible to you, including approved corrections. Teachers and school leaders see only grouped ratings, never your individual answers.');
 let pending=false,posting=false;const done=new Set();
 async function load(confirmation=''){
  if(!current()||pending||posting)return;
  pending=refresh.disabled=true;cards.replaceChildren();status.textContent='Loading eligible lessons…';
  try{
   const list=await call('schools_my_lesson_feedback',{});
   if(!current())return;
   if(!Array.isArray(list))throw Error('Unexpected lessons');
   const unique=new Map(list.filter(r=>r?.lesson_id&&!done.has(r.lesson_id)).map(r=>[r.lesson_id,r]));
   status.textContent=confirmation||(unique.size?'Choose a lesson to rate.':'No lessons are waiting for feedback.');
   for(const row of unique.values()){
    const card=add('details',undefined,cards);card.className='card lesson-feedback-card';
    add('summary',row.subject_name||'Lesson',card);
    const time=new Date(row.ends_at);
    add('p',[row.class_name,row.teacher_name,Number.isFinite(time.getTime())?time.toLocaleString():null].filter(Boolean).join(' · '),card);
    const form=add('form',undefined,card),groups=[];form.className='stack';
    add('p','1 = lowest, 5 = highest. Submit all four answers, or skip this lesson.',form);
    for(const [key,label] of questions){
     const group=add('fieldset',undefined,form);groups.push(group);group.className='lesson-feedback-question';
     add('legend',label,group);
     const choices=add('div',undefined,group);choices.className='lesson-feedback-options';
     const icons=[];
     const paint=value=>icons.forEach((icon,index)=>{
      const filled=index<value;
      icon.textContent=filled?'★':'☆';
      icon.style.color=filled?'#9a5700':'#596579';
     });
     for(let n=1;n<=5;n++){
      const wrapper=add('label',undefined,choices),control=add('input',undefined,wrapper);
      wrapper.style.position='relative';wrapper.style.cursor='pointer';
      wrapper.style.display='inline-flex';wrapper.style.alignItems='center';wrapper.style.justifyContent='center';
      wrapper.style.width='44px';wrapper.style.minHeight='44px';wrapper.style.borderRadius='6px';
      control.type='radio';control.name=key;control.value=String(n);control.required=true;
      control.setAttribute('aria-label',n===1?'1 star':n+' stars');
      control.style.position='absolute';control.style.width='1px';control.style.height='1px';
      control.style.minHeight='0';control.style.opacity='0';
      const icon=add('span',undefined,wrapper);icon.className='lesson-feedback-star';
      icon.setAttribute('aria-hidden','true');icon.style.fontSize='28px';icon.style.lineHeight='1';
      icons.push(icon);
      control.addEventListener('change',()=>{if(control.checked)paint(n);});
      control.addEventListener('focus',()=>{wrapper.style.outline='2px solid #3454a4';wrapper.style.outlineOffset='1px';});
      control.addEventListener('blur',()=>{wrapper.style.outline='';wrapper.style.outlineOffset='';});
     }
     paint(0);
    }
    const button=add('button','Submit feedback',form);button.type='submit';button.className='action';
    const feedback=add('p',undefined,form);feedback.setAttribute('role','status');
    form.addEventListener('submit',async e=>{
     e.preventDefault();if(!current()||posting||pending||done.has(row.lesson_id))return;
     const data=new FormData(form),fields=payload(row.lesson_id,questions.map(([key])=>data.get(key)));
     if(!fields){feedback.textContent='Choose a rating for each question.';return;}
     posting=refresh.disabled=button.disabled=true;groups.forEach(group=>group.disabled=true);
     feedback.textContent='Submitting feedback…';
     try{
      const result=await call('schools_submit_lesson_feedback',fields);
      if(result?.submitted!==true)throw Error('Unconfirmed submission');
      if(!current())return;
      done.add(row.lesson_id);card.remove();status.textContent='Thank you. Your feedback was submitted.';
      refresh.focus();
     }catch{if(current())feedback.textContent='Feedback could not be confirmed. You can retry or refresh to check whether the lesson is still eligible.';}
     finally{if(current()){posting=refresh.disabled=button.disabled=false;groups.forEach(group=>group.disabled=false);}}
    });
   }
  }catch{if(current())status.textContent='Could not load eligible lessons. Try refreshing.';}
  finally{if(current())pending=refresh.disabled=false;}
 }
 refresh.addEventListener('click',()=>void load());await load();
}
export async function mountSchoolPerformance(root,{call,current=()=>true}){
 root.className+=' school-performance-view';
 const add=ui(root),notice=add('p','Monthly student ratings cover the learning environment and resources. Results appear only when the month’s feedback window closes and at least five different students have responded. Individual ratings are not shown.'),status=add('p'),retry=add('button','Refresh ratings'),cards=add('div');
 notice.className='muted';retry.type='button';retry.className='quiet';status.setAttribute('role','status');
 cards.className='stack';
 async function load(){
  if(!current()||retry.disabled)return;
  retry.disabled=true;cards.replaceChildren();status.textContent='Loading monthly ratings…';
  try{
   const rows=resultRows(await call('schools_school_feedback_summary',{}));
   if(!current())return;
   status.textContent=rows.length?'': 'No monthly ratings are ready to show yet.';
   const formatter=new Intl.DateTimeFormat(undefined,{month:'long',year:'numeric',timeZone:'UTC'});
   for(const row of rows){
    const panel=add('section',undefined,cards);panel.className='card stack school-performance-month';
    add('h2',formatter.format(new Date(row.month+'T00:00:00Z')),panel);
    ['Learning environment','Learning resources'].forEach((label,i)=>{
     const item=add('label',label+' · '+row.scores[i].toFixed(1)+' / 5',panel),bar=add('meter',undefined,item);
     bar.min=0;bar.max=5;bar.value=row.scores[i];bar.style.display='block';bar.style.width='100%';
    });
   }
  }catch{if(current())status.textContent='Could not load monthly ratings. Try refreshing.';}
  finally{if(current())retry.disabled=false;}
 }
 retry.addEventListener('click',()=>void load());await load();
}
