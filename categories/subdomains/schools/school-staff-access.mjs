import {parsePayrollMinor} from './school-payroll-rule-templates.mjs';
const protectedRoles=new Set(['owner','student','parent']);
const salariedRoles=new Set(['principal','vice_principal','administrator','receptionist','accountant','hr_manager','librarian','transport_manager','driver','exam_officer','support_staff','nurse']);
const units={monthly:'Monthly',per_day:'Per day',per_hour:'Per hour',per_period:'Per period'};
const uuid=v=>typeof v==='string'&&/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(v);
const title=value=>String(value??'').replaceAll('_',' ').replace(/^./,x=>x.toUpperCase());
export function staffAccessActions(row,{rows,userId,canRemove,canSalary}){
 const owner=rows.some(r=>r.user_id===row.user_id&&r.role==='owner');
 const safe=uuid(row.user_id)&&row.user_id!==userId&&!owner&&!protectedRoles.has(row.role);
 return {toggle:safe,changeRole:safe&&row.active===true,remove:safe&&row.active===false&&canRemove===true,
  salary:safe&&row.active===true&&canSalary===true&&salariedRoles.has(row.role)&&
   !rows.some(r=>r.user_id===row.user_id&&r.role==='teacher'&&r.active===true)};
}
function elements(root){
 const doc=root.ownerDocument;
 if(!doc.querySelector('link[data-staff-access-style]')){
  const link=doc.createElement('link');link.rel='stylesheet';link.href='./school-staff-access.css?v=1';link.setAttribute('data-staff-access-style','');doc.head.append(link);
 }
 const el=(tag,text='',cls='')=>{const e=doc.createElement(tag);e.textContent=text;if(cls)e.className=cls;return e;};
 const button=(text,fn,cls='quiet')=>{const n=el('button',text,cls);n.type='button';n.addEventListener('click',fn);return n;};
 const option=(value,label)=>{const p=el('option',label);p.value=value;return p;};
 const input=(type,name,value='')=>Object.assign(el('input'),{type,name,value});
 const field=(heading,control)=>{const l=el('label',heading);l.append(control);return l;};
 const status=()=>{const p=el('p','','muted');p.setAttribute('role','status');return p;};
 const submit=(label,cls='action')=>Object.assign(el('button',label,cls),{type:'submit'});
 return {el,button,option,input,field,status,submit};
}
export async function mountStaffAccess(root,{active=()=>true,rows=[],userId,canRemove=false,roleChoices=[],loadNames,loadAvatars,mountInvite,mountSalary,errorText=()=>''}){
 if(!active())return;
 const {el,button,option,input,field,status,submit}=elements(root),wrap=el('div','','staff-access-workspace stack'),header=el('header','','staff-access-hero'),heading=el('div');
 const staff=rows.filter(r=>r&&uuid(r.user_id)&&typeof r.role==='string'&&typeof r.active==='boolean'&&!['student','parent'].includes(r.role));
 const names=new Map(staff.filter(r=>typeof r.display_name==='string').map(r=>[r.user_id,r.display_name]));
 heading.append(el('h2','Staff access'),el('p','Manage access to this school. Changes here never remove a person’s account in another school.','muted'));
 const counts=el('dl','','staff-access-counts');
 for(const [label,n] of [['Active memberships',staff.filter(r=>r.active).length],['Inactive memberships',staff.filter(r=>!r.active).length]]){const card=el('div');card.append(el('dt',label),el('dd',String(n)));counts.append(card);}
 header.append(heading,counts);
 const links=el('nav','','row');links.setAttribute('aria-label','Staff management links');
 for(const [caption,target] of [['Staff directory and leave','Staff & leave'],['Staff time','Staff time'],['Employee Attendance','Employee Attendance']]){
  const n=button(caption,()=>{});n.dataset.target=target;links.append(n);
 }
 const invite=el('details','','card staff-access-invite'),inviteBody=el('div');invite.append(el('summary','Invite staff'),inviteBody);
 const roster=el('section','','card stack'),filters=el('div','','staff-access-filters'),search=input('search','staff-search'),state=el('select'),filterRole=el('select'),list=el('div','','staff-access-roster'),live=status();
 state.append(option('','All statuses'),option('active','Active'),option('inactive','Inactive'));
 filterRole.append(option('','All roles'),...[...new Set(staff.map(r=>r.role))].sort().map(r=>option(r,title(r))));
 filters.append(field('Search staff',search),field('Access status',state),field('Role',filterRole));
 roster.append(el('h3','Current memberships'),filters,live,list);
 wrap.append(header,links,...(typeof mountInvite==='function'?[invite]:[]),roster);root.replaceChildren(wrap);
 const current=()=>active()&&root.isConnected!==false&&root.contains(wrap);
 const nameOf=row=>row.user_id===userId?'Your account':names.get(row.user_id)||'School account';
 let modal=null,shown=0,avatarOffset=0,avatarsBusy=false;const photos=new Map();
 function avatar(row){
  const src=photos.get(row.user_id);if(!src||!row.active)return null;
  const image=el('img','','staff-access-avatar');image.alt='';image.loading='lazy';image.width=image.height=40;image.src=src;return image;
 }
 async function nextAvatars(){
  if(!current()||avatarsBusy||avatarOffset===null||typeof loadAvatars!=='function')return;
  avatarsBusy=true;
  try{
   const result=await loadAvatars(staff,avatarOffset);if(!current())return;
   for(const [id,src] of result.photos)photos.set(id,src);
   avatarOffset=result.nextOffset;
  }catch{avatarOffset=null;}
  finally{avatarsBusy=false;if(current()&&!modal)render();}
 }
 function makeForm(row,key){
  const form=el('form','','stack staff-access-action-form');form.dataset.form=key;
  form.append(input('hidden','user',row.user_id),input('hidden','role',row.role));return form;
 }
 function profile(row,trigger){
  if(!current()||modal)return;
  const perms=staffAccessActions(row,{rows,userId,canRemove,canSalary:typeof mountSalary==='function'});
  const node=el('dialog','','staff-access-profile'),top=el('header','','staff-access-profile-head'),content=el('div','','stack staff-access-profile-body'),caption=el('div','','stack');
  const id='staff-access-profile-title';node.setAttribute('aria-labelledby',id);
  const heading=el('h3',nameOf(row));heading.id=id;
  const portrait=avatar(row);if(portrait)caption.append(portrait);
  caption.append(heading,el('span',title(row.role)+' · '+(row.active?'Active':'Inactive'),'muted'));
  const close=button('Close',()=>node.close());top.append(caption,close);node.append(top,content);modal=node;wrap.append(node);
  let profileRevision=0;
  const panelActive=()=>current()&&modal===node;
  node.addEventListener('close',()=>{profileRevision++;node.remove();if(modal===node)modal=null;trigger.focus?.();},{once:true});
  content.append(el('p','Access changes apply only to this school. Deactivation preserves the staff member’s activity and records.','muted'));
  if(perms.toggle){const form=makeForm(row,'membership');form.append(input('hidden','active',String(!row.active)),submit(row.active?'Deactivate access':'Reactivate access','quiet'),status());content.append(form);}
  if(perms.changeRole){
   const form=makeForm(row,'staffRole'),pick=el('select');pick.name='newrole';pick.required=true;
   pick.append(option('','Choose a role'),...roleChoices.filter(next=>next!==row.role&&!protectedRoles.has(next)&&!rows.some(x=>x.user_id===row.user_id&&x.role===next&&x.active)).map(next=>option(next,title(next))));
   const box=el('details','','staff-access-disclosure');box.append(el('summary','Change role'));
   form.append(field('New role',pick),el('p','The old role will be deactivated. The staff profile and its history stay.','muted'),submit('Save role change'),status());box.append(form);content.append(box);
  }
  if(perms.salary){
   const area=el('div'),salary=button('Salary',async()=>{
    if(!panelActive())return;const revision=++profileRevision;salary.disabled=true;
    const salaryActive=()=>panelActive()&&revision===profileRevision;
    area.replaceChildren(el('p','Loading staff salary…','muted'));
    try{await mountSalary(area,row,salaryActive);}catch(e){if(salaryActive()){area.replaceChildren(el('p',errorText(e)||'Staff salary could not load.','note warn'));salary.disabled=false;}}
   });
   content.append(salary,area);
  }
  if(perms.remove){
   const form=makeForm(row,'staffRemove'),confirm=input('text','confirmation');confirm.required=true;confirm.pattern='REMOVE';confirm.autocomplete='off';confirm.maxLength=6;
   const box=el('details','','staff-access-disclosure staff-access-remove');box.append(el('summary','Remove unused membership'));
   form.append(el('p','Permanently removes only this inactive membership. If there are linked school records, the removal is blocked. Leave the membership deactivated instead.','muted'),field('Type REMOVE to confirm',confirm),submit('Permanently remove membership','quiet'),status());box.append(form);content.append(box);
  }else if(perms.toggle&&!row.active&&!canRemove){
   content.append(el('p','Verify your sign-in with MFA to remove an unused inactive membership.','muted'));
  }
  if(!perms.toggle)content.append(el('p','Access controls are not available for this account.','muted'));
  if(typeof node.showModal==='function')node.showModal();else node.setAttribute('open','');
  close.focus?.();
 }
 function render(){
  if(!current())return;
  const q=search.value.trim().toLowerCase();
  const visible=staff.filter(r=>(!filterRole.value||r.role===filterRole.value)&&(!state.value||(state.value==='active')===r.active)&&(!q||[nameOf(r),title(r.role)].some(s=>s.toLowerCase().includes(q))));
  live.textContent='Showing '+visible.length+' of '+staff.length+' loaded memberships.';
  list.replaceChildren();
  if(!visible.length){list.append(el('p',q?'No memberships match your search.':'No memberships match these filters.','muted'));return;}
  const data=visible.slice(0,shown||25);
  for(const row of data){
   const card=el('article','','staff-access-person'),identity=el('div'),chip=el('span',row.active?'Active':'Inactive','staff-access-chip'+(row.active?' is-active':''));
   const portrait=avatar(row);if(portrait)identity.append(portrait);
   identity.append(el('strong',nameOf(row)),el('p',title(row.role),'muted'));
   const open=button('View profile',()=>profile(row,open));open.setAttribute('aria-label','View profile: '+nameOf(row)+', '+title(row.role));
   card.append(identity,chip,open);list.append(card);
  }
  if(visible.length>data.length)list.append(button('Show more memberships',()=>{shown=data.length+25;render();}));
  if(typeof loadAvatars==='function'&&avatarOffset!==null&&!avatarsBusy)list.append(button('Load more profile photos',()=>void nextAvatars()));
 }
 for(const n of [search,state,filterRole])n.addEventListener('input',()=>{shown=0;render();});
 render();
 if(typeof loadAvatars==='function'&&staff.length)void nextAvatars();
 if(typeof mountInvite==='function')Promise.resolve().then(()=>{if(current())return mountInvite(inviteBody,current);}).catch(e=>{if(current())inviteBody.textContent=errorText(e)||'Invitation controls could not load.';});
 if(typeof loadNames==='function')try{
  const entries=await loadNames();if(!current()||!Array.isArray(entries))return;
  for(const row of entries)if(uuid(row?.user_id)&&typeof row.display_name==='string')names.set(row.user_id,row.display_name);render();
 }catch{}
}

export async function mountStaffSalaryEditor(root,{active=()=>true,currency='GBP',minorDigits=2,load,save,errorText=()=>''}){
 if(!active())return;
 const {el,button,option,input,field,status,submit}=elements(root),panel=el('section','','card stack staff-salary-editor'),message=status();
 panel.append(el('h4','Staff salary'),el('p','Set the rate for this staff member. This does not alter existing pay runs or issue payment.','muted'),message);root.replaceChildren(panel);
 let state=null,busy=false,seq=0;
 const current=()=>active()&&root.isConnected!==false&&root.contains(panel);
 async function refresh(){
  const ticket=++seq;message.textContent='Loading salary…';
  try{
   const data=await load();if(!current()||ticket!==seq)return;
   if(typeof data?.configured!=='boolean'||(data.configured&&(!Object.hasOwn(units,data.basis)||!Number.isSafeInteger(Number(data.rate_minor))||Number(data.rate_minor)<1)))throw Error();
   state=data;paint();
  }catch(ex){if(current()&&ticket===seq){message.textContent=errorText(ex)||'Staff salary could not be loaded.';panel.append(button('Try again',refresh));}}
 }
 function paint(){
  const code=state.currency||state.school_currency||currency,d=state.minor_digits??minorDigits,form=el('form','','stack'),basis=el('select'),rate=input('text','salary_rate'),out=status();
  panel.replaceChildren(el('h4','Staff salary'),el('p','Configure the salary rate only. Existing pay runs stay unchanged.','muted'),message,form);
  basis.required=true;basis.append(option('','Choose a pay basis'),...Object.entries(units).filter(([p])=>p!=='per_period'||state.basis==='per_period').map(([value,label])=>option(value,label)));
  basis.value=state.basis||'';rate.value=state.configured?(Number(state.rate_minor)/10**d).toFixed(d):'';
  rate.required=true;rate.inputMode='decimal';rate.maxLength=18;message.textContent=state.configured?'Current salary rate is configured.':'No salary rate has been set.';
  form.append(field('Pay basis',basis),field('Salary / rate ('+code+')',rate));const commit=submit('Save salary');form.append(commit,out);
  form.addEventListener('submit',async event=>{
   event.preventDefault();if(!current()||busy)return;
   const minor=parsePayrollMinor(rate.value,d);
   if(minor===null||!Object.hasOwn(units,basis.value)||(basis.value==='per_period'&&state.basis!=='per_period')){out.textContent='Choose a pay basis and enter a positive rate with the right number of decimal places.';return;}
   busy=commit.disabled=rate.disabled=basis.disabled=true;out.textContent='Saving salary…';
   try{
    const data=await save({basis:basis.value,currency:code,rate_minor:minor,updated_at:state.updated_at??null});
    if(!current())return;
    if(data?.configured!==true||Number(data.rate_minor)!==minor)throw Error();
    state=data;paint();message.textContent='Salary saved. Existing pay runs were not changed.';
   }catch(ex){if(current())out.textContent=errorText(ex)||'Salary was not saved. Your entries remain here.';}
   finally{busy=commit.disabled=rate.disabled=basis.disabled=false;}
  });
 }
 await refresh();
}
