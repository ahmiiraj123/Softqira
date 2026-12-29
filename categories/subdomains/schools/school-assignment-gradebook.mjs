const validMark=/^(?:\d{1,5})(?:\.\d{1,2})?$/;
export function assignmentGradingRule(total,passing){
 const t=String(total??'').trim(), p=String(passing??'').trim();
 if(!validMark.test(t)||!validMark.test(p)||Number(t)<0.01||Number(t)>10000||Number(p)<0.01||Number(p)>Number(t))return null;
 return {total:Number(t),passing:Number(p)};
}
export function assignmentScore(raw,total){
 const s=String(raw??'').trim();return validMark.test(s)&&Number(s)<=Number(total)?Number(s):null;
}
const pageSize=40;
export async function mountAssignmentGradebook(root,{call,current=()=>true,onError=()=> 'Could not load grades.'}){
 const doc=root.ownerDocument,el=(tag,text)=>{const n=doc.createElement(tag);if(text!==undefined)n.textContent=String(text);return n;};
 function button(text,type='button'){const n=el('button',text);n.type=type;n.className=type==='submit'?'action':'quiet';return n;}
 const panel=el('section');panel.className='card assignment-gradebook';
 const title=el('h3','Assignment grades'),meta=el('p'),status=el('p','Loading grades…'),view=el('div');
 status.setAttribute('role','status');panel.append(title,meta,status,view);root.replaceChildren(panel);
 let page=0,generation=0;
 const mounted=()=>current()&&root.isConnected!==false;
 function gradeLine(holder,row,total){
  const label=row.status==='pass'?'Pass':row.status==='fail'?'Fail':'Not graded';
  const tag=el('strong',row.score==null?label:String(row.score)+' / '+String(total)+' · '+label);
  tag.className='badge '+(row.status==='pass'?'green':row.status==='fail'?'red':'');holder.replaceChildren(tag);
 }
 async function load(){
  const n=++generation;const active=()=>mounted()&&n===generation;
  status.textContent='Loading grades…';view.replaceChildren();
  try{
   const data=await call('read',{p_offset:page*pageSize,p_limit:pageSize+1});
   if(!active())return;
   const rule=assignmentGradingRule(data?.total,data?.passing);
   if(!rule||!Array.isArray(data.rows))throw Error();
   meta.textContent='Total marks: '+rule.total+' · Passing marks: '+rule.passing;
   status.textContent='';
   title.textContent=data.can_grade?'Grade assignment':'Assignment grades';
   if(!data.rows.length)status.textContent=data.can_grade?'No submitted work is ready to grade.':'No grade has been recorded yet.';
   const groups=el('div');groups.className='assignment-grade-list';view.append(groups);
   for(const row of data.rows.slice(0,pageSize)){
    const item=el('article');item.className='assignment-grade-row';
    const heading=el('h4',row.student_name||'Student'),display=el('div');item.append(heading,display);gradeLine(display,row,rule.total);
    if(data.can_grade&&row.editable===true){
     const form=el('form'),label=el('label','Marks for '+(row.student_name||'student')),input=el('input'),save=button('Save grade','submit'),feedback=el('p');
     form.className='row';input.type='number';input.min='0';input.max=String(rule.total);input.step='0.01';input.required=true;
     input.value=row.score==null?'':String(row.score);
     feedback.setAttribute('role','status');label.append(input);form.append(label,save,feedback);item.append(form);
     form.addEventListener('submit',async e=>{
      e.preventDefault();if(!active()||save.disabled)return;
      const score=assignmentScore(input.value,rule.total);
      if(score===null){feedback.textContent='Enter marks from 0 to '+rule.total+'.';return;}
      save.disabled=input.disabled=true;feedback.textContent='Saving…';
      try{
       const out=await call('save',{p_student_id:row.student_id,p_score:score});
       if(!active())return;
       if(out?.score!==score||!['pass','fail'].includes(out?.status))throw Error();
       gradeLine(display,out,out.total);feedback.textContent='Grade saved.';
      }catch(e){if(active())feedback.textContent=onError(e);}
      finally{if(active())save.disabled=input.disabled=false;}
     });
    }
    groups.append(item);
   }
   const pager=el('div');pager.className='row';
   const prev=button('Previous pupils'),next=button('Next pupils');
   prev.addEventListener('click',()=>{if(active()&&page){page--;void load();}});
   next.addEventListener('click',()=>{if(active()&&data.rows.length>pageSize){page++;void load();}});
   if(page)pager.append(prev);if(data.rows.length>pageSize)pager.append(next);view.append(pager);
  }catch(e){if(active())status.textContent=onError(e);}
 }
 await load();
}
