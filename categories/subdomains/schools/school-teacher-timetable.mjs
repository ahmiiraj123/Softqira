import {timetableMarkup} from './school-timetable-review.mjs?v=teacher-classes-1';
const uuid=v=>typeof v==='string'&&/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(v);
export function mountTeacherTimetable(root,{active,call,errorText=()=>''}){
 const el=(tag,text='',cls='')=>{const n=root.ownerDocument.createElement(tag);n.textContent=text;if(cls)n.className=cls;return n;};
 const button=(label,action,cls='quiet')=>{const n=el('button',label,cls);n.type='button';n.addEventListener('click',action);return n;};
 const status=(text,role='status')=>{const node=el('p',text,'muted');node.setAttribute('role',role);return node;};
 const pane=el('section','','card stack teacher-timetable-links'),list=el('div','','attendance-class-grid');
 pane.append(el('h2','My linked classes'),el('p','Choose a class to see your scheduled periods.','muted'),list);
 let seq=0,closed=false,showingList=false;
 const live=n=>!closed&&n===seq&&active();
 const failed=(target,err,retry)=>target.replaceChildren(status(errorText(err)||'Could not load your timetable.','alert'),button('Try again',retry));
 async function loadList(){
  const n=++seq;showingList=true;root.replaceChildren(pane);list.replaceChildren(status('Loading linked classes…'));
  try{
   const data=await call(null);if(!live(n))return;
   if(!Array.isArray(data?.classes))throw Error();
   const classes=data.classes.filter(c=>uuid(c?.id)&&typeof c?.name==='string'&&typeof c?.branch_name==='string');
   if(!classes.length){list.replaceChildren(status('No classes are linked to your account in this view.'));return;}
   const cards=classes.map(c=>{
    const b=button('',()=>{if(!closed&&active()&&showingList)void open(c,b);},'attendance-class-card');
    b.append(el('strong',c.name),el('small',c.branch_name));return b;
   });
   list.replaceChildren(...cards);
  }catch(e){if(live(n))failed(list,e,loadList);}
 }
 async function open(klass,trigger){
  showingList=false;
  const n=++seq,header=el('section','','card stack'),body=el('section','','stack');
  const back=button('Back to linked classes',()=>{
   if(!live(n))return;
   root.replaceChildren(pane);
   seq++;showingList=true;trigger.focus?.();
  });
  header.append(back,el('h2',klass.name),el('p',klass.branch_name,'muted'));
  body.append(status('Loading your scheduled periods…'));
  root.replaceChildren(header,body);back.focus?.();
  try{
   const data=await call(klass.id);if(!live(n))return;
   if(!Array.isArray(data?.slots)||typeof data?.time_zone!=='string')throw Error();
   const rows=data.slots.filter(r=>r?.class_id===klass.id).slice(0,500);
   if(!rows.length){body.replaceChildren(status('No periods are scheduled for you in this class in the next 35 days.'));return;}
   const intro=status('Today and upcoming periods · '+data.time_zone);
   const table=el('div');table.innerHTML=timetableMarkup(rows,{zone:data.time_zone,showTeacher:false});
   body.replaceChildren(intro,table,...(data.truncated?[status('Showing the first 500 periods in the next 35 days.')]:[]));
  }catch(e){if(live(n))failed(body,e,()=>{if(live(n))void open(klass,trigger);});}
 }
 void loadList();return ()=>{closed=true;seq++;};
}
