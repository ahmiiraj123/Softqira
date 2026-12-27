import {overviewBars} from './school-overview-bars.mjs?v=1';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const roles=['principal','vice_principal','administrator','receptionist','accountant','hr_manager','teacher','librarian','transport_manager','driver','exam_officer','support_staff','nurse'];
const label=v=>String(v??'').replace(/[_.]/g,' ').replace(/^./,c=>c.toUpperCase());
const number=v=>v!==undefined&&v!==null&&Number.isFinite(Number(v))?new Intl.NumberFormat('en-GB').format(Number(v)):'—';
const date=v=>{const d=new Date(v);return v&&!isNaN(d)?new Intl.DateTimeFormat('en-GB',{dateStyle:'medium',timeStyle:'short',timeZone:'Europe/London'}).format(d):'—'};
const table=(head,rows)=>'<div class="scroll"><table class="table"><thead><tr>'+head.map(x=>'<th scope="col">'+esc(x)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(x=>'<tr>'+x.map(y=>'<td>'+y+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
const no=t=>'<p class="empty">'+esc(t)+'</p>';
const uuid=v=>typeof v==='string'&&/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(v);
const opt=(v,t,selected)=>'<option value="'+esc(v)+'"'+(selected?' selected':'')+'>'+esc(t)+'</option>';
const note=t=>'<p class="note">'+esc(t)+'</p>';
const pager=(offset,count)=>'<div class="row tenant-actions">'+(offset?'<button type="button" class="quiet" data-platform-page="-50">Previous</button>':'')+(count>50?'<button type="button" class="quiet" data-platform-page="50">Next</button>':'')+'</div>';
export const schoolFeatureCatalog=[{key:'library',label:'Library',detail:'Catalogue, copies and loans'},{key:'transport',label:'Transport',detail:'Routes, stops and allocations'},{key:'inventory',label:'Inventory',detail:'Stock levels and item movements'},{key:'visitors',label:'Visitors',detail:'Visitor sign-in and visit records'},{key:'canteen',label:'Canteen',detail:'Menus and prices'},{key:'hostel',label:'Hostel',detail:'Rooms, beds and occupancy'}];
export function schoolFeatureChecklist(flags={}){return '<fieldset class="span platform-features"><legend>School features</legend><p class="muted">Core school operations are always included. Choose the optional modules to enable. Finish any open visits or hostel check-outs before disabling those modules.</p><div class="platform-feature-options">'+schoolFeatureCatalog.map(f=>'<label><input type="checkbox" name="school_feature" value="'+f.key+'"'+(flags[f.key]===true?' checked':'')+'><span><strong>'+esc(f.label)+'</strong><small>'+esc(f.detail)+'</small></span></label>').join('')+'</div></fieldset>';}
const events={'platform.owner.assign_first':'First owner assigned','platform.staff.activate':'Staff access enabled','platform.staff.deactivate':'Staff access disabled','school.create':'School created','school.status.pending':'School set to pending','school.status.active':'School activated','school.status.suspended':'School suspended'};
export async function mountPlatformAdmin(element,{view,rpc,school,active,provisionOwner,inviteBlockedLabel='Email invitations are not configured.',errorText=()=>'The action could not be completed.'}){
 let offset=0,filter=view==='Audit history'&&uuid(school?.id)?school.id:'',loading=false,request=0;
 const message=document.createElement('div');message.setAttribute('role','status');
 const body=document.createElement('div');element.replaceChildren(message,body);
 const info=async()=>{
  const [data,plans]=await Promise.all([rpc('schools_super_admin_overview',{}),
   Promise.resolve().then(()=>rpc('schools_list_plans',{})).catch(()=>null)]);
  const planBars=Array.isArray(plans)?'<section class="overview-panel"><h2>Membership plan catalogue</h2>'+
   overviewBars('Membership plan status',[
    ['Active',plans.filter(p=>p?.status==='active').length,'present'],['Draft',plans.filter(p=>p?.status==='draft').length,'late'],
    ['Archived',plans.filter(p=>p?.status==='archived').length,'unmarked']
   ])+'</section>':'';
  const rows=Array.isArray(data?.schools)?data.schools:[], totals=data?.totals??{};
  const metric=(heading,value,sub)=>'<article class="platform-metric"><span>'+esc(heading)+'</span><b>'+number(value)+'</b><small>'+esc(sub)+'</small></article>';
  return '<header class="platform-banner"><div><div class="eyebrow">Platform overview</div><h2>Schools at a glance</h2><p>Track onboarding and active schools without exposing individual records.</p></div><button type="button" class="quiet" data-target="Platform schools">Manage schools</button></header>'+
  '<section class="platform-metrics" aria-label="School status totals">'+metric('All schools',totals.schools,'Across the platform')+metric('Active',totals.active,'Available to use')+metric('Pending',totals.pending,'In onboarding')+metric('Suspended',totals.suspended,'Access paused')+'</section>'+
  '<section class="overview-panel"><h2>School status breakdown</h2>'+overviewBars('School status',[
   ['Active',totals.active,'present'],['Pending',totals.pending,'late'],['Suspended',totals.suspended,'absent']
  ],{maximum:totals.schools})+'</section>'+
  planBars+'<div class="platform-subhead"><h2>Latest schools</h2><button type="button" class="quiet" data-target="Audit history">View audit history</button></div><p class="muted">Showing '+number(data?.returned_count??rows.length)+' of '+number(data?.total_count??totals.schools)+' schools. Counts only; no individual student records.</p>'+
  (rows.length?table(['School','Status','Active staff','Student records'],rows.map(x=>['<div class="platform-school-cell"><strong>'+esc(x.name)+'</strong><small>'+esc(x.slug)+'</small></div>','<span class="badge">'+esc(label(x.status))+'</span>',number(x.active_staff),number(x.student_count)])):no('No schools yet.'));
 };
 const activity=async()=>{
  const rows=await rpc('schools_super_admin_activity',{p_school_id:filter||null,p_limit:51,p_offset:offset});
  const list=Array.isArray(rows)?rows:[];
  return (school?.id?'<p class="muted">Selected school: <strong>'+esc(school.name)+'</strong>. Use Choose school in the header to change your selection.</p>':'<p class="muted">All schools. Use Choose school in the header to filter.</p>')+'<p class="muted">Platform and school management events only. Times are shown in London time.</p>'+
   (list.length?table(['When','School','Activity'],list.slice(0,50).map(x=>[esc(date(x.occurred_at)),esc(x.school_name??'Platform'),esc(events[x.action]??label(x.action))])):no('No matching activity.'))+pager(offset,list.length);
 };
 const access=async()=>{
  if(!uuid(school?.id))return note('Choose a school to set up its first owner, optional features and staff access. Owners create the remaining school accounts.')+'<button type="button" class="quiet" data-choose-school>Choose a school</button>';
  const result=await rpc('schools_platform_list_staff_memberships',{p_school_id:school.id,p_limit:51,p_offset:offset});
  const rows=Array.isArray(result)?result:[];
  const locked=school.status==='suspended';
  const badges='<header class="platform-banner"><div><div class="eyebrow">School access</div><h2>'+esc(school.name)+'</h2><p>Set up the first owner, choose enabled modules, and review existing staff permissions.</p></div><button type="button" class="quiet" data-target="Platform schools">Back to schools</button></header>';
  const flags=await rpc('schools_feature_flags',{p_school_id:school.id}).catch(()=>null);
  const featureForm=flags&&schoolFeatureCatalog.every(f=>typeof flags[f.key]==='boolean')?locked?note('Module changes are disabled while the school is suspended.'):'<form data-platform-edit="features" class="form-grid">'+schoolFeatureChecklist(flags)+'<button class="action">Save school features</button></form>':note('School features could not be loaded. No feature permissions have been changed.');
  const invite=typeof provisionOwner==='function'?'<section><h3>Create and invite an owner</h3><p>The owner sets their own password from the invitation. This does not create any other staff accounts.</p><form data-platform-edit="invite-owner" class="form-grid"><label>New owner email<input type="email" name="email" maxlength="254" required autocomplete="off"></label><label><input type="checkbox" name="confirm" value="yes" required> I verified this email address.</label><button class="action">Create and invite owner</button></form></section>':'<section><h3>Create and invite an owner</h3><p>'+esc(inviteBlockedLabel)+'</p><button type="button" class="quiet" disabled>Create and invite owner</button></section>';
  const ownerForm=!locked&&!offset&&!rows.some(x=>x.role==='owner'&&x.active)?'<div class="platform-onboard">'+invite+'<section><h3>Link an existing account</h3><form data-platform-edit="owner" class="form-grid"><label>Confirmed account email<input name="email" type="email" autocomplete="off" maxlength="254" required></label><button class="quiet">Link first owner</button><p class="span muted">No invitation is sent. This cannot replace an existing owner.</p></form></section></div>':'';
  return badges+(locked?note('This school is suspended. Access changes are disabled.'):ownerForm)+featureForm+'<div class="platform-subhead"><h2>Existing staff access</h2></div><p class="muted">The School Owner creates and manages other accounts. This table controls access for existing staff roles.</p>'+
   (rows.length?table(['School account','Role','Access','Change access'],rows.slice(0,50).map(x=>{
    const action=locked||x.role==='owner'||!roles.includes(x.role)||!uuid(x.user_id)?'—':
     '<form data-platform-edit="staff" class="row"><input type="hidden" name="user" value="'+esc(x.user_id)+'"><input type="hidden" name="role" value="'+esc(x.role)+'"><label>Access <select name="active">'+opt('true','Active',x.active)+opt('false','Inactive',!x.active)+'</select></label><button class="quiet">Save</button></form>';
    return [esc(x.email??'Email unavailable'),esc(label(x.role)),x.active?'Active':'Inactive',action];
   })):no('No staff accounts assigned.'))+pager(offset,rows.length);
 };
 const render=async(status='')=>{
  const id=++request;message.textContent=status||'Loading…';body.replaceChildren();
  try{const html=await (view==='Platform overview'?info():view==='Audit history'?activity():access());if(active()&&id===request){body.innerHTML=html;message.textContent=status;}}
  catch(error){if(active()&&id===request){message.textContent=errorText(error);body.innerHTML='<button type="button" class="quiet" data-platform-retry>Try again</button>';}}
 };
 element.addEventListener('click',e=>{const b=e.target.closest('button');if(!b||!active()||loading)return;
  if(b.hasAttribute('data-platform-retry')){void render();return;}
  if(b.hasAttribute('data-platform-page')){const step=Number(b.dataset.platformPage);if(step!==50&&step!==-50)return;offset=Math.max(0,offset+step);void render();}
 });
 element.addEventListener('submit',async e=>{
  const f=e.target.closest('form[data-platform-edit]');if(!f)return;e.preventDefault();if(!active()||loading)return;
  const d=new FormData(f),kind=f.dataset.platformEdit;
  if(view!=='School access'||!uuid(school?.id)||school.status==='suspended')return;
  const button=f.querySelector('button');button.disabled=true;loading=true;message.textContent='Saving access change…';
  try{
   if(kind==='owner')await rpc('schools_platform_assign_first_owner',{p_school_id:school.id,p_owner_email:String(d.get('email')??'').trim()});
   else if(kind==='invite-owner'){
    if(typeof provisionOwner!=='function'||d.get('confirm')!=='yes')return;
    await provisionOwner({school_id:school.id,owner_email:String(d.get('email')??'').trim()});
   } else if(kind==='features'){
    const marked=new Set(d.getAll('school_feature'));
    await rpc('schools_set_feature_flags',{p_school_id:school.id,p_features:Object.fromEntries(schoolFeatureCatalog.map(f=>[f.key,marked.has(f.key)]))});
   } else if(kind==='staff'){
    const user=String(d.get('user')??''),role=String(d.get('role')??''),enabled=d.get('active');
    if(!uuid(user)||!roles.includes(role)||!['true','false'].includes(enabled))return;
    await rpc('schools_platform_set_staff_membership',{p_school_id:school.id,p_user_id:user,p_role:role,p_active:enabled==='true'});
   } else return;
   if(active())await render(kind==='owner'?'First owner assigned.':kind==='invite-owner'?'Invitation requested. Delivery is not confirmed.':kind==='features'?'School features saved.':'Staff access saved.');
  }catch(error){const inviteErrors={mail_not_configured:'School email delivery is not configured. No invitation was sent.',existing_account:'This email already has an account. Use Link first owner once it is confirmed.',owner_already_assigned:'This school already has an owner.',invite_in_progress:'An invitation is already being processed. Do not submit it again yet.',invite_needs_review:'The invitation needs review. Recheck this exact school and email before retrying.'};if(active())message.textContent=kind==='invite-owner'&&inviteErrors[error?.code]?inviteErrors[error.code]:kind==='invite-owner'&&(!error?.status||error.status===546)?'Invitation outcome is not confirmed. Reopen this school and check the same email before trying again.':(error?.status===409||error?.code==='23505'||error?.code==='23514'&&kind==='owner')?'This school already has an active owner, or access changed. Refresh and try again.':error?.code==='P0002'&&kind==='owner'?'No confirmed account matches that email. Create and verify the account first.':errorText(error);}
  finally{loading=false;button.disabled=false;}
 });
 await render();
}
