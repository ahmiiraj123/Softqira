const display=value=>String(value??'').replaceAll('_',' ');
export function filterStaffLeave(rows,decisions,{status='',category='',from='',to='',user=null}={}){
 return rows.filter(row=>(!user||row.employee_id===user)&&(!status||(decisions.get(row.id)||'pending')===status)&&
  (!category||row.category===category)&&(!from||row.ends_on>=from)&&(!to||row.starts_on<=to));
}
export function staffLeaveCounts(rows,decisions){
 const counts={pending:0,approved:0,rejected:0};
 for(const row of rows){const state=decisions.get(row.id)||'pending';if(Object.hasOwn(counts,state))counts[state]++;}
 return counts;
}
export async function mountSchoolHr(root, {url,key,token,getToken=()=>token,schoolId,userId,roles=[],initialView=''}) {
 const elt=(tag,text)=>{const n=document.createElement(tag); if(text!==undefined)n.textContent=text; return n;};
 const container=elt('section'), status=elt('p','Loading staff and leave…');
 container.className='staff-leave-workspace stack';
 const css='./school-hr-leave.css?v=1';
 if(!document.querySelector('link[data-hr-style]')){const style=elt('link');style.rel='stylesheet';style.href=css;style.setAttribute('data-hr-style','');document.head.append(style);}
 const section=(className='card stack')=>Object.assign(elt('section'),{className});
 const action=(title,handler)=>{const n=elt('button',title);n.type='button';n.className='quiet';n.addEventListener('click',handler);return n;};
 status.setAttribute('role','status');
 container.append(elt('h2','Staff and leave'),status); root.replaceChildren(container);
 const hr=roles.some(r=>['owner','administrator','hr_manager'].includes(r));
 const owner=roles.includes('owner');
 const staffRoles=['owner','principal','vice_principal','administrator','receptionist','accountant','hr_manager','teacher','librarian','transport_manager','driver','exam_officer','support_staff','nurse'];
 const canRequestOwnLeave=!owner&&roles.some(role=>staffRoles.includes(role));
 const query='school_id=eq.'+encodeURIComponent(schoolId);
 const uuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
 if(!uuid.test(schoolId||'') || !uuid.test(userId||'') || !token){status.textContent='Sign in and select a school.';return;}
 const read=async(path,method='GET',body)=>{
   const response=await fetch(new URL('/rest/v1/'+path,url),{method,credentials:'omit',cache:'no-store',
     headers:{apikey:key,Authorization:'Bearer '+await getToken(),'Content-Type':'application/json',Prefer:'return=representation'},
     ...(body?{body:JSON.stringify(body)}:{})});
   const data=await response.json().catch(()=>null);
   if(!response.ok)throw Object.assign(new Error('Request failed'),{code:data?.code});return data;
 };
 const controls=section(),nav=elt('nav'),dashboard=section('hr-dashboard'),my=section(),directoryPane=section(),review=section();
 nav.className='row hr-navigation';nav.setAttribute('aria-label','Staff and leave views');
 const views=[...(!owner?[['my','My Leave',my]]:[]),...(hr?[['review','Review Requests',review],['directory','Staff Directory',directoryPane]]:[])];
 let view=views.some(([key])=>key===initialView)?initialView:(hr?'review':'my');
 const activate=(key)=>{view=key;for(const [id,,pane,tab] of views){pane.hidden=id!==view;tab.setAttribute('aria-pressed',String(id===view));}};
 for(const entry of views){const [id,label,pane]=entry;const tab=action(label,()=>activate(id));entry.push(tab);nav.append(tab);pane.setAttribute('aria-label',label);}
 container.append(dashboard,nav,...views.map(([, , pane])=>pane));activate(view);
 root.setAttribute('aria-busy','true');
 const field=(form,title,tag,opts={})=>{const l=elt('label',title+' '), x=Object.assign(elt(tag),opts);l.append(x);form.append(l);return x;};
 const choices=(form,title,values)=>{const x=field(form,title,'select'); for(const r of values)x.add(new Option(r.replaceAll('_',' '),r));return x;};
 function submit(form,label,cb){const b=elt('button',label);b.type='submit';b.className='action';form.append(b);form.onsubmit=async e=>{e.preventDefault();b.disabled=true;
  try{await cb();}catch(err){status.textContent=err.code==='23505'?'This record already exists. Reload to see the current state.':'Could not save. Check the information and your access.';}finally{b.disabled=false;}};}
 try{
   const [directory,leaves,roster]=await Promise.all([
    read('school_staff_directory?'+query+'&select=user_id,staff_role,display_name,department&order=display_name&limit=100'),
    read('school_leave_requests?'+query+'&select=id,employee_id,starts_on,ends_on,category&order=requested_at.desc&limit=50'),
    hr?read('rpc/schools_staff_onboarding_roster','POST',{p_school_id:schoolId}).catch(()=>null):null
   ]);
   const decisions=leaves.length?await read('school_leave_decisions?'+query+'&select=request_id,decision&request_id=in.('+leaves.map(x=>x.id).join(',')+')'):[];
   const byId = new Map(decisions.map(x=>[x.request_id,x]));
   status.textContent=hr?'Up to 100 staff records and 50 recent leave requests.':'Your staff record and recent leave requests.';
   const refresh=async(msg)=>{if(!root.contains(container)||!root.isConnected)return;await mountSchoolHr(root,{url,key,token,getToken,schoolId,userId,roles,initialView:view});const s=root.querySelector('[role=status]');if(root.isConnected&&s)s.textContent=msg+' '+s.textContent;};
   if(!root.contains(container)||!root.isConnected)return;
   const own=filterStaffLeave(leaves,byId,{user:userId}),counts=staffLeaveCounts(hr?leaves:own,byId);
   for(const [label,count] of [['Pending requests',counts.pending],['Approved',counts.approved],['Rejected',counts.rejected],...(hr?[['Staff records',directory.length]]:[])]){
    const card=section('hr-count card');card.append(elt('strong',String(count)),elt('span',label));dashboard.append(card);
   }
   dashboard.setAttribute('aria-label','Counts for records loaded in this view');
   if(!owner)my.append(elt('h2','My Leave'));
   directoryPane.append(elt('h2','Staff Directory'),controls);
   review.append(elt('h2','Review Requests'));
   if(hr){
     const form=elt('form');form.append(elt('h3','Set up a staff record'));
     const enrolled=new Set(directory.map(row=>row.user_id));
     const candidates=Array.isArray(roster)?roster.filter(x=>uuid.test(x?.user_id??'')&&staffRoles.includes(x.role)&&!enrolled.has(x.user_id)):[];
     if(!candidates.length){
       form.append(elt('p',roster===null?'The staff roster could not be loaded. Reload this page to try again.':'There are no staff accounts awaiting setup in the loaded roster. Invite new staff in Staff access.'));
       if(roles.includes('owner')){const link=elt('button','Open Staff access');link.type='button';link.dataset.target='Staff access';form.append(link);}
     }else{
       const member=field(form,'Approved staff account','select',{required:true}), name=field(form,'Display name','input',{required:true,maxLength:120}), department=field(form,'Department','input',{maxLength:120});
       const initial=new Option('Choose a staff account','',true,true);initial.disabled=true;member.add(initial);
       candidates.forEach((row,i)=>member.add(new Option(String(row.display_name||'Staff account')+' · '+row.role.replaceAll('_',' '),String(i))));
       member.onchange=()=>{const chosen=candidates[Number(member.value)];if(chosen)name.value=String(chosen.display_name??'').slice(0,120);};
       submit(form,'Save staff record',async()=>{const chosen=member.value===''?null:candidates[Number(member.value)];if(!chosen||!root.contains(form))throw new Error();
         await read('school_staff_directory','POST',{school_id:schoolId,user_id:chosen.user_id,staff_role:chosen.role,display_name:name.value.trim(),department:department.value.trim()||null});await refresh('Staff record saved.');});
     }
     controls.append(form);
   }
   if(canRequestOwnLeave){
     const form=elt('form');form.append(elt('h3','Request leave for yourself'),elt('p','Your request stays pending until an authorised colleague approves it.'));
     const from=field(form,'Start date','input',{required:true,type:'date'}), to=field(form,'End date','input',{required:true,type:'date'}), category=choices(form,'Category',['annual','personal','other']);
     submit(form,'Request leave',async()=>{if(!root.contains(form)||!from.value||!to.value||to.value<from.value)throw new Error('Incorrect date order');const id=await read('rpc/schools_request_staff_leave','POST',{p_school_id:schoolId,p_starts_on:from.value,p_ends_on:to.value,p_category:category.value});if(!uuid.test(id||''))throw new Error('Leave request unconfirmed');if(root.contains(form))await refresh('Leave request submitted for approval.');});
     my.append(form);
   }
   const ds=section('hr-card-list'),search=elt('input');search.type='search';search.placeholder='Search staff by name, role or department';search.setAttribute('aria-label','Search staff');
   if(hr){directoryPane.append(search,ds);search.addEventListener('input',drawDirectory);}
   function drawDirectory(){
    ds.replaceChildren();const needle=search.value?.trim().toLowerCase()||'';
    const filtered=directory.filter(row=>[row.display_name,display(row.staff_role),row.department].some(x=>String(x??'').toLowerCase().includes(needle)));
    if(!filtered.length)ds.append(elt('p',needle?'No staff match your search.':'No staff records available.'));
    for(const row of filtered){
     const item=Object.assign(elt('article'),{className:'hr-list-card'});item.append(elt('strong',row.display_name),Object.assign(elt('p',display(row.staff_role)+(row.department?' · '+row.department:'')),{className:'muted'}));
     const editPanel=elt('details');editPanel.append(elt('summary','Edit details'));
     const edit=elt('form'),name=field(edit,'Name','input',{required:true,maxLength:120,value:row.display_name}),dept=field(edit,'Department','input',{maxLength:120,value:row.department||''});
     submit(edit,'Save staff details',async()=>{const written=await read('school_staff_directory?'+query+'&user_id=eq.'+encodeURIComponent(row.user_id),'PATCH',{display_name:name.value.trim(),department:dept.value.trim()||null});if(written?.length!==1)throw new Error();await refresh('Staff details saved.');});
     editPanel.append(edit);item.append(editPanel);ds.append(item);
    }
   }
   if(hr)drawDirectory();
   function requests(pane,personal){
    const filter=elt('fieldset'),legend=elt('legend','Filter requests');
    filter.className='hr-filters';filter.append(legend);
    const menu=(title,values)=>{const n=field(filter,title,'select');for(const [id,label] of values)n.add(new Option(label,id));return n;};
    const state=menu('Status',[['','All statuses'],['pending','Pending'],['approved','Approved'],['rejected','Rejected']]);
    const category=menu('Category',[['','All categories'],['annual','Annual'],['personal','Personal'],['other','Other']]);
    const from=field(filter,'From','input',{type:'date'}),to=field(filter,'To','input',{type:'date'});
    if(!personal)state.value='pending';
    const list=section('hr-card-list'),counter=elt('p');counter.className='muted';counter.setAttribute('role','status');
    const draw=()=>{
     list.replaceChildren();
     if(from.value&&to.value&&from.value>to.value){counter.textContent='The end date must be on or after the start date.';return;}
     const data=filterStaffLeave(leaves,byId,{status:state.value,category:category.value,from:from.value,to:to.value,user:personal?userId:null});
     counter.textContent='Showing '+data.length+' of '+(personal?own.length:leaves.length)+' loaded requests.';
     if(!data.length)list.append(elt('p','No leave requests match the selected filters.'));
     for(const row of data){
      const who=directory.find(x=>x.user_id===row.employee_id)?.display_name,mark=byId.get(row.id)?.decision||'pending';
      const item=Object.assign(elt('article'),{className:'hr-list-card'}),head=Object.assign(elt('header'),{className:'row'});
      const badge=Object.assign(elt('span',display(mark)),{className:'hr-status hr-status-'+(Object.hasOwn(counts,mark)?mark:'pending')});
      head.append(elt('strong',personal?display(row.category)+' leave':who||'Staff member'),badge);
      item.append(head,elt('p',row.starts_on+(row.ends_on===row.starts_on?'':' to '+row.ends_on)+(personal?'':' · '+display(row.category))));
      if(!personal&&mark==='pending'&&row.employee_id!==userId){
       const form=elt('form'),decision=choices(form,'Decision',['approved','rejected']);
       const placeholder=new Option('Choose a decision','',true,true);placeholder.disabled=true;decision.prepend(placeholder);decision.value='';decision.required=true;
       submit(form,'Save decision',async()=>{if(!['approved','rejected'].includes(decision.value)||!root.contains(form))throw new Error();await read('school_leave_decisions','POST',{school_id:schoolId,request_id:row.id,decision:decision.value});await refresh('Decision saved.');});item.append(form);
      }else if(!personal&&mark==='pending'&&row.employee_id===userId)item.append(Object.assign(elt('p','A colleague must review your request.'),{className:'muted'}));
      list.append(item);
     }
    };
    for(const el of [state,category,from,to])el.addEventListener('input',draw);
    filter.append(action('Clear filters',()=>{state.value=category.value=from.value=to.value='';draw();}));pane.append(filter,counter,list);draw();
   }
   if(!owner)requests(my,true);
   if(hr)requests(review,false);
 }catch{status.textContent='Staff or leave could not be loaded for this school.';}
 finally{root.removeAttribute('aria-busy');}
}
