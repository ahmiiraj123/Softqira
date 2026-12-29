const staffRoles=['principal','vice_principal','administrator','receptionist','accountant','hr_manager','teacher','librarian','transport_manager','driver','exam_officer','support_staff','nurse'];
const vacancyStatus={draft:'Draft',published:'Published',closed:'Closed'};
const reviewStatus={received:'Received',reviewing:'Reviewing',interview:'Interview',closed:'Closed'};
const label=value=>String(value??'').replaceAll('_',' ').replace(/^./,c=>c.toUpperCase());
const time=new Intl.DateTimeFormat(undefined,{dateStyle:'medium',timeStyle:'short'});
const date=new Intl.DateTimeFormat(undefined,{dateStyle:'long',timeZone:'UTC'});
const dateText=value=>{const d=new Date(value+'T00:00:00Z');return Number.isFinite(+d)?date.format(d):'—';};
const stamp=value=>{const d=new Date(value);return value&&Number.isFinite(+d)?time.format(d):'—';};
const PAGE=25;

export async function mountSchoolRecruitment(root,{call,current=()=>true,errorText}={}){
 if(!current())return;
 const doc=root.ownerDocument,el=(tag,copy,cls)=>{const n=doc.createElement(tag);if(copy!=null)n.textContent=copy;if(cls)n.className=cls;return n;};
 const button=(title,act,cls='quiet')=>{const n=el('button',title,cls);n.type='button';n.addEventListener('click',act);return n;};
 const field=(title,control)=>{const l=el('label',title);l.append(control);return l;};
 const status=(copy='')=>{const p=el('p',copy,'muted');p.setAttribute('role','status');return p;};
 const select=(options,value)=>{const n=el('select');for(const [key,name] of options){const o=el('option',name);o.value=key;n.append(o);}n.value=value;return n;};
 const input=(type,value,max)=>{const n=el('input');n.type=type;n.value=value||'';n.required=true;if(max)n.maxLength=max;return n;};
 const textarea=(value,max,required=false)=>{const n=el('textarea');n.value=value||'';n.maxLength=max;n.required=required;n.rows=5;n.style.width='100%';return n;};
 const error=(err,fallback)=>typeof errorText==='function'?errorText(err)||fallback:fallback;
 const shell=el('section',null,'stack'),intro=el('section',null,'card stack'),toolbar=el('div',null,'row between');
 const caption=el('div');caption.append(el('p','School-wide hiring','eyebrow'),el('h2','Vacancies and applications'));
 toolbar.append(caption,button('New vacancy',e=>openEditor(null,e?.currentTarget),'action'));
 intro.append(toolbar,el('p','Create and publish jobs for staff roles. Applicant contact and review notes are private to the school’s recruitment administrators. Nobody is hired automatically.','muted'));
 const feedback=status(),list=el('div',null,'stack'),pages=el('div',null,'row');
 const dialog=el('dialog',null,'platform-dialog attendance-roster-dialog');
 dialog.setAttribute('aria-labelledby','recruitment-modal-title');
 const head=el('header',null,'attendance-roster-heading'),heading=el('h2');heading.id='recruitment-modal-title';heading.tabIndex=-1;
 const close=button('Close',()=>dialog.close());head.append(heading,close);
 const body=el('div',null,'attendance-roster-body stack');
 dialog.append(head,body);shell.append(intro,feedback,list,pages,dialog);root.replaceChildren(shell);
 let sequence=0,trigger=null,offset=0,loading=false;
 const active=run=>current()&&dialog.open&&run===sequence;
 dialog.addEventListener('close',()=>{sequence++;body.replaceChildren();if(current())trigger?.focus?.();trigger=null;});
 function show(title,origin){
  if(!current()||dialog.open)return null;
  const run=++sequence;trigger=origin??null;heading.textContent=title;body.replaceChildren();dialog.showModal();heading.focus();return run;
 }
 function vacancyCard(v){
  const wrap=el('article',null,'card stack'),header=el('header',null,'row between'),tag=el('span',vacancyStatus[v.status]||'Unavailable','badge');
  header.append(el('h3',v.title),tag);wrap.append(header,el('p',[label(v.role),v.location,'Closes '+dateText(v.closing_date)+' (UTC)'].filter(Boolean).join(' · '),'muted'));
  const tags=el('div',null,'row');
  tags.append(button('View applications',e=>openApplications(v,e?.currentTarget)),
   el('span',Number(v.application_count||0)+' applications','muted'));
  if(v.status==='draft'||v.status==='published')tags.append(button('Edit vacancy',e=>openEditor(v,e?.currentTarget)));
  if(v.status==='draft')tags.append(button('Publish vacancy',e=>openConfirm(v,'publish',e?.currentTarget),'action'));
  if(v.status==='published')tags.append(button('Close vacancy',e=>openConfirm(v,'close',e?.currentTarget)));
  wrap.append(tags);return wrap;
 }
 async function load(reset=false){
  if(!current()||loading)return;
  loading=true;if(reset){offset=0;list.replaceChildren();}pages.replaceChildren();const wait=status('Loading vacancies…');pages.append(wait);
  try{
   const rows=await call('vacancies',{limit:PAGE+1,offset});
   if(!current())return;
   if(!Array.isArray(rows))throw Error();
   if(!rows.length&&!offset)list.append(el('p','No vacancies yet. Create a draft to get started.','empty'));
   const shown=rows.slice(0,PAGE);list.append(...shown.map(vacancyCard));offset+=shown.length;pages.replaceChildren();
   if(rows.length>PAGE)pages.append(button('Show more vacancies',()=>load()));
  }catch(err){if(current()){wait.textContent=error(err,'Vacancies could not load.');pages.append(button('Retry vacancies',()=>load(reset)));}}
  finally{loading=false;}
 }
 function openEditor(v,origin){
  const run=show(v?'Edit vacancy':'Create a vacancy draft',origin);if(run===null)return;
  const form=el('form',null,'stack'),title=input('text',v?.title,120),location=input('text',v?.location,120),closing=input('date',v?.closing_date);
  const roles=select([['','Choose staff role'],...staffRoles.map(r=>[r,label(r)])],v?.role||'');roles.required=true;
  const desc=textarea(v?.description,5000,true),notice=status(),save=el('button',v?'Save vacancy':'Save draft','action');
  save.type='submit';closing.min=new Date().toISOString().slice(0,10);
  form.append(field('Job title',title),field('Staff role',roles),field('Public location',location),
   field('Application closing date (UTC)',closing),field('Public job description',desc),save,notice);
  if(v?.status==='published')form.append(el('p','Saved changes to this published vacancy may appear on the careers site immediately.','muted'));
  let busy=false;
  form.addEventListener('submit',async e=>{
   e.preventDefault();if(!active(run)||busy)return;
   const values={title:title.value.trim(),role:roles.value,location:location.value.trim(),closing_date:closing.value,description:desc.value.trim()};
   if(!values.title||!staffRoles.includes(values.role)||!values.location||!values.closing_date||!values.description){notice.textContent='Complete all vacancy fields.';return;}
   busy=true;save.disabled=true;notice.textContent='Saving vacancy…';
   try{
    const result=await call(v?'edit':'create',v?{...values,id:v.id,updated_at:v.updated_at}:values);
    if(!active(run))return;
    if(!result?.id)throw Error();
    dialog.close();feedback.textContent=v?'Vacancy updated.':'Draft saved. It is not visible to applicants.';await load(true);
   }catch(err){if(active(run))notice.textContent=error(err,'Could not save the vacancy. Your entries are still here.');}
   finally{busy=false;if(active(run))save.disabled=false;}
  });
  body.append(form);
 }
 function openConfirm(v,action,origin){
  const publish=action==='publish',run=show(publish?'Publish this vacancy?':'Close this vacancy?',origin);if(run===null)return;
  body.append(el('p',v.title),el('p',publish?'The job description and application closing date will become public. Contact details of existing applicants will not be published.':
   'This vacancy will be removed from the public careers site and stop accepting applications. Existing applications remain available here.'));
  const note=status();let busy=false;
  const confirm=button(publish?'Publish on careers site':'Stop accepting applications',async()=>{
   if(!active(run)||busy)return;
   busy=true;confirm.disabled=true;note.textContent=publish?'Publishing…':'Closing…';
   try{
    const result=await call(action,{id:v.id,updated_at:v.updated_at});
    if(!active(run))return;
    if(!result?.id)throw Error();
    dialog.close();feedback.textContent=publish?'Vacancy published.':'Vacancy closed.';await load(true);
   }catch(err){if(active(run))note.textContent=error(err,'The vacancy could not be updated.');}
   finally{busy=false;if(active(run))confirm.disabled=false;}
  },'action');body.append(confirm,note);
 }
 async function openApplications(v,origin){
  const run=show('Applications · '+v.title,origin);if(run===null)return;
  const notes=el('p','Private to authorized recruiters. Verify applicant contact details before relying on them.','muted');
  const records=el('div',null,'stack'),navigation=el('div',null,'row');body.append(notes,records,navigation);
  let seen=0,reading=false;
  function applicationCard(a){
   const card=el('article',null,'card stack');
   card.append(el('h3',a.name),el('p',a.email),el('p','Received '+stamp(a.submitted_at),'muted'));
   if(a.message){const message=el('p',a.message);message.style.whiteSpace='pre-wrap';message.style.overflowWrap='anywhere';card.append(message);}
   const form=el('form',null,'stack'), state=select(Object.entries(reviewStatus),a.status), reviewer=textarea(a.review_notes,1500),
    save=el('button','Save review','quiet'),msg=status();
   save.type='submit';
   form.append(field('Review status',state),field('Private review notes',reviewer),save,msg);card.append(form);
   let busy=false,version=a.updated_at;
   form.addEventListener('submit',async e=>{
    e.preventDefault();if(!active(run)||busy||!Object.hasOwn(reviewStatus,state.value))return;
    busy=true;save.disabled=true;msg.textContent='Saving review…';
    try{
     const result=await call('review',{id:a.id,status:state.value,review_notes:reviewer.value.trim(),updated_at:version});
     if(!active(run))return;
     if(!result?.id)throw Error();
     version=result.updated_at;msg.textContent='Review saved.';
    }catch(err){if(active(run))msg.textContent=error(err,'Could not save your review. Your notes are still here.');}
    finally{busy=false;if(active(run))save.disabled=false;}
   });
   return card;
  }
  async function next(){
   if(!active(run)||reading)return;
   reading=true;navigation.replaceChildren();const w=status('Loading applications…');navigation.append(w);
   try{
    const rows=await call('applications',{vacancy_id:v.id,limit:PAGE+1,offset:seen});
    if(!active(run))return;
    if(!Array.isArray(rows))throw Error();
    if(!rows.length&&!seen)records.append(el('p','No applications for this vacancy yet.','empty'));
    const shown=rows.slice(0,PAGE);records.append(...shown.map(applicationCard));seen+=shown.length;navigation.replaceChildren();
    if(rows.length>PAGE)navigation.append(button('Show more applications',next));
   }catch(err){if(active(run)){w.textContent=error(err,'Could not load applications.');navigation.append(button('Retry applications',next));}}
   finally{reading=false;}
  }
  await next();
 }
 await load(true);
}
