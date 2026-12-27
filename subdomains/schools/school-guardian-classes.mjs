const uuid=v=>typeof v==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(v);
const safe=(value,max=160)=>typeof value==='string'?value.trim().slice(0,max):'';
const teachers=list=>[...new Set((Array.isArray(list)?list:[]).map(x=>safe(x)).filter(x=>x&&!x.includes('@')&&!uuid(x)))];
export function guardianClassSelection(rows,requested=null){
 const seen=new Set(),classes=[];
 for(const r of Array.isArray(rows)?rows:[]){
  const name=safe(r?.name);
  if(!uuid(r?.id)||seen.has(r.id)||!name||!Array.isArray(r.children))continue;
  const children=r.children.map(x=>({name:safe(x?.name)})).filter(x=>x.name);
  if(!children.length)continue;
  const legacy=Array.isArray(r.subjects)?r.subjects:[];
  const source=Array.isArray(r.subject_details)?r.subject_details:legacy;
  const subjects=source.map(x=>typeof x==='string'?{name:safe(x),teacherNames:[]}:
   {name:safe(x?.name),teacherNames:teachers(x?.teacher_names)}).filter(item=>item.name);
  classes.push({id:r.id,name,branch:safe(r.branch),academicYear:safe(r.academic_year,40),children,subjects});
  seen.add(r.id);
 }
 return {classes,selected:requested?classes.find(x=>x.id===requested)??null:classes.length===1?classes[0]:null};
}
export async function mountGuardianClasses(root,{current,read,initial=null}){
 if(!current())return;
 const doc=root.ownerDocument;
 const el=(tag,text='',cls='')=>{const n=doc.createElement(tag);n.textContent=text;if(cls)n.className=cls;return n;};
 const page=el('div','','myclass-dashboard');
 const status=el('p','Loading your linked classes…','myclass-muted');status.setAttribute('role','status');
 page.append(status);root.replaceChildren(page);
 let selectedId=initial,signature=null,run=0;
 async function load(quiet=false,snapshot){
 if(!current())return;
 const revision=++run,active=()=>current()&&revision===run;
 try{
  const result=snapshot===undefined?await read():snapshot;if(!active())return;
  if(!Array.isArray(result))throw Error('No response');
  let {classes,selected}=guardianClassSelection(result,selectedId);
  if(!selected&&classes.length===1)selected=classes[0];
  const nextSignature=JSON.stringify(classes);
  if(quiet&&signature===nextSignature)return;
  signature=nextSignature;selectedId=selected?.id??null;
  page.replaceChildren();
  if(!classes.length){page.append(el('p','No classes have been linked to your account yet.','myclass-muted'));return;}
  const details=el('div','','myclass-dashboard guardian-class-detail');details.setAttribute('aria-live','polite');
  if(classes.length>1){
   const filter=el('div','','card myclass-card'),label=el('label','Choose your child’s class','myclass-body'),select=el('select');
   select.setAttribute('aria-label','Choose your child’s class');
   if(!selected){const option=el('option','Select a linked class');option.value='';select.append(option);}
   for(const row of classes){
    const option=el('option',[row.name,row.branch,row.academicYear].filter(Boolean).join(' · '));option.value=row.id;select.append(option);
   }
   select.value=selected?.id??'';label.append(select);filter.append(label);page.append(filter);
   select.onchange=()=>{if(current()){
    const picked=classes.find(x=>x.id===select.value);selectedId=picked?.id??null;paint(picked);
   }};
  }
  page.append(details);paint(selected);
  function card(grid,title,order){
   const panel=el('section','','card myclass-card myclass-wide'),head=el('div','','myclass-card-top'),label=el('span',order,'myclass-tag');
   label.setAttribute('aria-hidden','true');head.append(label,el('h3',title));
   const body=el('div','','myclass-body');panel.append(head,body);grid.append(panel);return body;
  }
  function paint(item){
   if(!current())return;
   details.replaceChildren();
   if(!item){details.append(el('p','Select a linked class to see its details.','myclass-muted'));return;}
   const hero=el('header','','myclass-hero'),copy=el('div'),pills=el('ul','','myclass-pills');
   copy.append(el('p','PARENT WORKSPACE','myclass-kicker'),el('h2',item.name,'myclass-class-name'));
   for(const itemText of [item.branch,item.academicYear].filter(Boolean))pills.append(el('li',itemText));
   if(item.branch||item.academicYear)copy.append(pills);
   const badge=el('div','✦','myclass-hero-badge');badge.setAttribute('aria-hidden','true');
   hero.append(copy,badge);
   const grid=el('div','','myclass-grid');details.append(hero,grid);
   const subjects=card(grid,'Subjects & teachers','01');
   if(item.subjects.length){
    const list=el('ul','','myclass-subjects');
    for(const course of item.subjects){
     const row=el('li');
     row.append(el('strong',course.name),el('span',course.teacherNames.join(', ')||'Teacher not assigned','myclass-muted'));
     list.append(row);
    }
    subjects.append(list);
   }else subjects.append(el('p','No subjects have been assigned yet.','myclass-muted'));
   const children=card(grid,'Your children in this class','02'),pupils=el('ul','','myclass-participants');
   for(const child of item.children){
    const row=el('li'),initial=el('span',[...child.name][0]?.toLocaleUpperCase()||'•','myclass-avatar');
    initial.setAttribute('aria-hidden','true');row.append(initial,el('span',child.name));pupils.append(row);
   }
   children.append(pupils);
  }
 }catch(error){
  if(!active())return;
  const denied=error?.code==='42501'||error?.status===401||error?.status===403;
  if(quiet&&!denied&&signature!==null)return;
  signature=null;selectedId=null;
  status.textContent=denied?'Linked class access changed.':'Could not load your linked classes. Try refreshing the page.';
  page.replaceChildren(status);
 }
 }
 await load();
 return {refresh:(snapshot)=>load(true,snapshot)};
}
