export function normalizeTeacherActions(result){
 if(!Array.isArray(result?.actions)||result.actions.length>120)return null;
 const keys=new Set();
 const safe=(s,max)=>typeof s==='string'&&s.trim().length>0&&s.length<=max&&!/[\x00-\x1f\x7f]/.test(s);
 const actions=[];
 for(const p of result.actions){
  if(!/^[a-z][a-z0-9_]{1,62}$/.test(p?.key??'')||keys.has(p.key)||
   !safe(p.label,100)||!safe(p.description,400)||typeof p.allowed!=='boolean')return null;
  keys.add(p.key);actions.push({key:p.key,label:p.label,description:p.description,allowed:p.allowed});
 }
 return actions;
}

export async function mountTeacherActionEditor(root,{current,read,save,errorText,onBusy=()=>{}}){
 const doc=root.ownerDocument,create=(name,txt,parent=root)=>{
  const n=doc.createElement(name);if(txt!==undefined)n.textContent=txt;parent.append(n);return n;
 };
 let busy=false,currentRows=[];
 const intro=create('p','Choose what this teacher can do. An action never grants access to another school or unassigned class.');
 const status=create('p','Loading teacher actions…');status.setAttribute('role','status');
 const box=create('div');box.className='stack';
 function show(){
  box.replaceChildren();if(!currentRows.length){create('p','No teacher actions are available.',box);return;}
  for(const row of currentRows){
   const card=create('article',undefined,box);card.className='card';
   const title=create('h3',row.label,card),text=create('p',row.description,card);title.className='teacher-action-name';text.className='muted';
   const badge=create('span',row.allowed?'Allowed':'Not allowed',card);badge.className='badge';
   const button=create('button',row.allowed?'Revoke':'Allow',card);button.type='button';button.className='quiet';
   button.setAttribute('aria-label',(row.allowed?'Revoke ':'Allow ')+row.label);
   button.disabled=busy;button.dataset.teacherAction=row.key;
   button.addEventListener('click',async()=>{
    if(!current()||busy)return;
    busy=true;onBusy(true);for(const b of box.querySelectorAll('button'))b.disabled=true;status.textContent='Saving '+row.label+'…';
    try{
     const next=normalizeTeacherActions(await save(row.key,!row.allowed));
     if(!current())return;
     if(!next?.some(a=>a.key===row.key&&a.allowed===!row.allowed))throw Error();
     currentRows=next;status.textContent=row.label+(row.allowed?' revoked.':' allowed.');
    }catch(e){if(current())status.textContent=errorText(e);}
    finally{busy=false;onBusy(false);if(current()){show();[...box.querySelectorAll('button')].find(b=>b.dataset.teacherAction===row.key)?.focus();}}
   });
  }
 }
 async function load(){
  try{
   const rows=normalizeTeacherActions(await read());if(!current())return;
   if(rows===null)throw Error();currentRows=rows;status.textContent='';show();
  }catch(e){if(current()){
   status.textContent=errorText(e);box.replaceChildren();
   const retry=create('button','Retry',box);retry.type='button';retry.addEventListener('click',()=>void load());
  }}
 }
 await load();
}
