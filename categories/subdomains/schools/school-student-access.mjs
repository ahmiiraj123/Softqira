const ui=(root,tag,title,cls)=>{const n=(root.ownerDocument??document).createElement(tag);if(title!=null)n.textContent=title;if(cls)n.className=cls;root.append(n);return n;};
const button=(root,text,action,submit=false)=>{
 const n=ui(root,'button',text,submit?'action':'quiet');n.type=submit?'submit':'button';
 if(action)n.addEventListener('click',action);return n;
};
const status=(root,text)=>{const n=ui(root,'p',text,'muted');n.setAttribute('role','status');return n;};
const guardianErrors={
 not_authorized:'Sign in as the School Owner and verify your authenticator before sending a guardian invitation.',
 mail_not_configured:'School email delivery is not configured.',
 invalid_request:'Check the guardian email. It must not be this student’s own login email.',
 guardian_already_linked:'This guardian already has a link to this student.',
 invite_in_progress:'An invitation for this guardian and student is already pending.',
 invite_needs_review:'Delivery could not be confirmed. Do not resend until the invitation has been reviewed.',
 temporarily_unavailable:'The invitation service is temporarily unavailable.',
};
export function mountStudentAccess(root,{studentId,call,current,sendGuardian=null,errorText}){
 const params={p_student_id:studentId}, guardians=ui(root,'section',null,'card student-access-panel');
 ui(guardians,'h3','Guardian access');
 const guardianMessage=status(guardians,'Loading guardian links…');
 const guardianRows=ui(guardians,'div',null,'stack');
 const fetchGuardians=async(confirm='')=>{
  try{
   const data=await call('schools_guardian_access_summary',params);if(!current())return;
   if(!Array.isArray(data?.guardians)||!Number.isInteger(data.pending))throw Error();
   guardianRows.replaceChildren();
   guardianMessage.textContent=confirm||(data.guardians.length?'Verified guardians linked to this student.':'No verified guardians are linked.')+
    (data.pending?' '+data.pending+' pending invitation'+(data.pending===1?'.':'s.'):'');
   for(const g of data.guardians){
    const row=ui(guardianRows,'div',null,'row between');ui(row,'span',(g.email||'Verified guardian')+(g.active?'':' · Login inactive'));
    const revoke=ui(row,'details');ui(revoke,'summary','Remove guardian access');
    ui(revoke,'p','This removes access to this student only. Other children and accounts are unchanged.');
    button(revoke,'Remove access',async e=>{
     const b=e.currentTarget;if(!current()||b.disabled)return;b.disabled=true;
     try{await call('schools_set_guardian_link',{...params,p_user_id:g.id,p_active:false});if(current())void fetchGuardians('Guardian access removed from this student.');}
     catch(err){if(current()){guardianMessage.textContent=errorText(err);b.disabled=false;}}
    });
   }
  }catch(e){if(current())guardianMessage.textContent=errorText(e);}
 };
 void fetchGuardians();
 if(sendGuardian){
  const invite=ui(guardians,'details');ui(invite,'summary','Link guardian');
  const form=ui(invite,'form',null,'student-guardian-invite');
  const mail=ui(ui(form,'label','Guardian email'),'input');mail.type='email';mail.name='guardian_email';mail.required=true;mail.maxLength=254;mail.autocomplete='email';
  const verified=ui(form,'label',null,'student-access-check'),check=ui(verified,'input');check.type='checkbox';check.required=true;
  ui(verified,'span','I checked this email and verified this person is allowed to access this student’s records.');
  ui(form,'p','Save link sends an email. The guardian must accept before access is granted.','muted');
  const msg=status(form,''),save=button(form,'Save link',null,true);
  form.addEventListener('submit',async e=>{
   e.preventDefault();if(!current()||save.disabled||!check.checked||!mail.value.trim()||!form.checkValidity())return;
   save.disabled=true;msg.textContent='Requesting invitation…';
   try{
    const result=await sendGuardian({kind:'guardian',student_id:studentId,email:mail.value.trim(),verified:true});
    if(!current())return;
    if(result?.status!=='invite_requested')throw Error();
    form.reset();msg.textContent='Invitation requested. Access will begin when the guardian accepts.';
    void fetchGuardians();
   }catch(err){if(current())msg.textContent=guardianErrors[err?.code]??'The invitation could not be confirmed.';
   }finally{if(current())save.disabled=false;}
  });
 }else ui(guardians,'p','A School Owner must use the dedicated Schools workspace to send guardian invitations.','muted');
 const login=ui(root,'section',null,'card student-access-panel');
 ui(login,'h3','Student login');
 const loginStatus=status(login,'Checking student login…'), loginActions=ui(login,'div');
 let version=0;
 async function reload(message=''){
  const revision=++version;const active=()=>current()&&revision===version;
  loginActions.replaceChildren();
  try{
   const state=await call('schools_student_login_control',params);if(!active())return;
   if(state?.linked!==true){loginStatus.textContent='No student login yet. Use the student invitation on the enrolled application to create one.';return;}
   if(typeof state.enabled!=='boolean'||typeof state.revision!=='string')throw Error();
   loginStatus.textContent=message||('Student login is '+(state.enabled?'active.':'deactivated.'));
   const next=!state.enabled,label=next?'Activate student login':'Deactivate student login';
   const prompt=ui(loginActions,'details');ui(prompt,'summary',label);
   ui(prompt,'p',next?'Restore access for this student’s linked login.':'Block this student’s school login access. Their records and guardian access stay unchanged.');
   button(prompt,label,async e=>{
    const b=e.currentTarget;if(!active()||b.disabled)return;b.disabled=true;
    try{
     const saved=await call('schools_student_login_control',{...params,p_enabled:next,p_expected_enabled:state.enabled,p_expected_revision:state.revision});
     if(!active())return;
     if(saved?.linked!==true||saved.enabled!==next)throw Error();
     void reload(next?'Student login activated.':'Student login deactivated. Student records were kept.');
    }catch(err){if(active()){if(err?.code==='40001')void reload('Login status changed. Review it again.');else{loginStatus.textContent=errorText(err);b.disabled=false;}}}
   });
  }catch(e){if(active())loginStatus.textContent=errorText(e);}
 }
 void reload();
}
