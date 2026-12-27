const roles=['principal','vice_principal','administrator','receptionist','accountant','hr_manager','teacher','librarian','transport_manager','driver','exam_officer','support_staff','nurse'];
export const label=s=>String(s??'').replaceAll('_',' ').replace(/\b\w/g,x=>x.toUpperCase());
const node=(tag,value)=>{const n=document.createElement(tag);if(value!==undefined)n.textContent=value;return n;};
const button=(txt,kind='quiet')=>Object.assign(node('button',txt),{type:'button',className:kind});
const status=()=>{const p=node('p');p.className='muted';p.setAttribute('role','status');return p;};
const field=(form,text,el)=>{const l=node('label',text);l.append(el);form.append(l);};
const messages={not_authorized:'Only a verified school owner can invite staff. Check your authenticator and role.',mail_not_configured:'School email delivery is not configured.',invalid_request:'Check the email address and staff role.',invite_in_progress:'An invitation is already pending for this person.',invite_needs_review:'Delivery could not be confirmed. Ask a platform administrator to review it before retrying.',temporarily_unavailable:'The invitation service is temporarily unavailable.'};
export function mountStaffInvite(root,{ready,active,send}){
 root.replaceChildren(node('h2','Invite staff by email'),node('p','Choose a role and send an invitation. The recipient must accept before access is added.'));
 if(!ready){root.append(node('p','Open the dedicated Schools workspace to send email invitations.'));return;}
 const form=node('form'), email=Object.assign(node('input'),{type:'email',name:'email',required:true,maxLength:254,autocomplete:'email'}), role=node('select'), message=status();
 form.className='form-grid';
 field(form,'Staff email',email);role.required=true;
 role.append(Object.assign(node('option','Choose a role'),{value:'',selected:true,disabled:true}));
 for(const r of roles)role.append(Object.assign(node('option',label(r)),{value:r}));
 field(form,'Role',role);
 const submit=button('Send invitation','action');submit.type='submit';form.append(submit,message);root.append(form);
 let busy=false;
 form.addEventListener('submit',async ev=>{
  ev.preventDefault();if(busy||!active()||!form.reportValidity()||!roles.includes(role.value))return;
  busy=true;submit.disabled=true;message.textContent='Requesting the invitation…';
  try{
   const response=await send({email:email.value.trim(),role:role.value});
   if(!active())return;
   if(response?.status!=='invite_requested')throw Object.assign(new Error(),{code:response?.code});
   form.reset();message.textContent='Invitation requested. The recipient can accept it after signing in.';
  }catch(e){if(active())message.textContent=messages[e?.code]??'Invitation could not be confirmed. Try again later.';}
  finally{busy=false;submit.disabled=false;}
 });
}

export function mountPendingStaffInvites(root,{items,active,accept,refresh}){
 root.className='card';root.replaceChildren(node('h2','School invitations'));
 const message=status();
 root.append(node('p','Accept an invitation to add that school to your workspace.'));
 for(const i of items){
  if(!i?.invite_id||!i.school_id)continue;
  const row=node('div'), text=node('span',String(i.school_name??'School')+' · '+(i.kind==='guardian'?'Guardian':label(i.role))), action=button('Accept invitation');
  row.className='row between';row.append(text,action);root.append(row);
  let busy=false, accepted=false;
  action.addEventListener('click',async()=>{
   if(busy||!active())return;
   busy=true;action.disabled=true;message.textContent=accepted?'Refreshing school access…':'Accepting the invitation…';
   try{
    if(!accepted){
     const out=await accept(i.invite_id);
     if(!active())return;
     if(out?.school_id!==i.school_id)throw Error();
     accepted=true;
    }
    await refresh(i.school_id);
    if(!active())return;
    row.remove();message.textContent='Invitation accepted. Your school access was updated.';
    if(root.querySelectorAll('button').length===0)root.remove();
   }catch{
    if(active()){if(accepted)action.textContent='Refresh school access';message.textContent=accepted?'Invitation accepted, but school access could not refresh. Try again.':'This invitation could not be accepted. It may have expired or been replaced.';}
   }finally{busy=false;action.disabled=false;}
  });
 }
 root.append(message);
}
