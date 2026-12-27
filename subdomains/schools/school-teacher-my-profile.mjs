const uuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const text=x=>typeof x==='string'?x:'';
const length=x=>Array.from(x).length;
const control=/[\u0000-\u001f\u007f-\u009f]/;
export function validateTeacherProfile(preferred,phone,bio,qualifications,experience,languages){
 const n=text(preferred).trim(),p=text(phone).trim(),b=text(bio).replaceAll('\r\n','\n').trim();
 if(length(n)>100||control.test(n))return {error:'Enter a preferred name of up to 100 characters, or leave it blank.'};
 if(p&&(length(p)>40||!/^\+?[0-9() .-]+$/.test(p)||!/^\d{5,15}$/.test(p.replace(/[^0-9]/g,''))))
  return {error:'Enter a phone number with 5–15 digits, or leave it blank.'};
 if(length(b)>500||control.test(b.replace(/[\n\t]/g,'')))return {error:'Enter a short bio of up to 500 characters, or leave it blank.'};
 const q=text(qualifications).trim(), years=text(experience).trim(), l=text(languages).trim();
 if(length(q)>200||control.test(q))return {error:'Enter qualifications in up to 200 characters.'};
 if(years&&(!/^\d{1,3}$/.test(years)||Number(years)>100))return {error:'Enter whole years of teaching experience from 0 to 100.'};
 if(length(l)>120||control.test(l))return {error:'Enter languages in up to 120 characters.'};
 return {p_preferred_name:n||null,p_contact_phone:p||null,p_bio:b||null,p_qualifications:q||null,
  p_experience_years:years?Number(years):null,p_languages:l||null};
}

export async function mountTeacherMyProfile(root,{schoolId,url,key,token,getToken=()=>token,current=()=>true,decorateAvatar=null}){
 const doc=root.ownerDocument;
 const el=(tag,label)=>{const n=doc.createElement(tag);if(label!==undefined)n.textContent=label;return n;};
 const section=el('section'),status=el('p','Loading your profile…');
 status.setAttribute('role','status');
 section.append(el('h2','My teacher profile'),status);root.replaceChildren(section);
 const mounted=()=>current()&&root.isConnected!==false&&root.contains(section);
 const rpc=async (path,body)=>{
  const live=await getToken();
  if(!live||!mounted())throw Error('No active profile session');
  const response=await fetch(new URL('/rest/v1/rpc/'+path,url),{method:'POST',credentials:'omit',cache:'no-store',
   headers:{apikey:key,Authorization:'Bearer '+live,'Content-Type':'application/json'},
   body:JSON.stringify({p_school_id:schoolId,...body})});
  if(!response.ok)throw Error('Profile unavailable');
  const value=await response.json();
  if(!value||value.role!=='teacher')throw Error('Profile unavailable');
  return value;
 };
 if(!uuid.test(schoolId||'')){status.textContent='Select your school to view this profile.';return;}
 let profile;
 try{profile=await rpc('schools_my_teacher_profile',{});}
 catch{if(mounted())status.textContent='Could not load your teacher profile. Check your school access and try again.';return;}
 if(!mounted())return;
 status.textContent='';
 section.className='teacher-profile-layout';
 const header=el('div'),avatar=el('span'),heading=el('h2'),badge=el('p','Teacher');
 header.className='teacher-profile-hero';avatar.className='teacher-profile-avatar';avatar.setAttribute('aria-hidden','true');
 const updateName=profile=>{
  const name=text(profile.preferred_name)||text(profile.official_display_name)||'My teacher profile';
  heading.textContent=name;avatar.textContent=Array.from(name.split(/\s+/).filter(Boolean).slice(0,2),word=>Array.from(word)[0]).join('').toLocaleUpperCase();
  if(typeof decorateAvatar==='function')decorateAvatar(avatar);
 };
 const headingSlot=el('div');headingSlot.append(badge,heading);header.append(avatar,headingSlot);updateName(profile);
 const panel=(title,copy)=>{
  const pane=el('section');pane.className='card teacher-profile-panel';
  pane.append(el('h3',title));if(copy)pane.append(el('p',copy));return pane;
 };
 const account=panel('School account','These details are managed by your school.');
 const facts=el('dl');
 const value=(title,observed)=>facts.append(el('dt',title),el('dd',observed||'Not available'));
 value('Login email',profile.login_email);value('Role','Teacher');
 if(profile.official_display_name)value('School staff name',profile.official_display_name);
 account.append(facts);
 const subjects=panel('My Subjects','Subjects and classes linked by your school.');
 const grouped=new Map();
 for(const row of Array.isArray(profile.subjects)?profile.subjects:[]){
  if(!row?.subject_id||!text(row.subject_name))continue;
  if(!grouped.has(row.subject_id))grouped.set(row.subject_id,{name:row.subject_name,classes:new Set()});
  if(text(row.class_name))grouped.get(row.subject_id).classes.add(row.class_name);
 }
 if(grouped.size){
  const list=el('ul');list.className='teacher-profile-subjects';
  for(const subject of grouped.values()){
   const entry=el('li');entry.append(el('strong',subject.name));
   if(subject.classes.size)entry.append(el('small',[...subject.classes].join(' · ')));
   list.append(entry);
  }
  subjects.append(list);
 }else subjects.append(el('p',Array.isArray(profile.subjects)?'No subjects are linked to your account yet.':'Linked subjects are not available right now.'));
 const side=el('aside');side.className='teacher-profile-side';side.append(account,subjects);
 const form=el('form');form.className='teacher-profile-form';
 const personal=panel('Personal details','Only you can edit these optional profile details.');
 const professional=panel('Professional details','These are self-reported and do not change your official staff record.');
 const group=(pane)=>{
  const fields=el('div');fields.className='teacher-profile-fields';pane.append(fields);return fields;
 };
 const pg=group(personal),wg=group(professional);
 const field=(group,label,name,tag,options,wide=false)=>{
  const parent=el('label',label);
  if(wide)parent.className='teacher-profile-wide';
  const input=Object.assign(el(tag),{name},options);
  parent.append(input);group.append(parent);return input;
 };
 const preferred=field(pg,'Preferred name','preferred_name','input',{value:text(profile.preferred_name),maxLength:100,autocomplete:'nickname',type:'text'});
 const phone=field(pg,'Contact phone','contact_phone','input',{value:text(profile.contact_phone),maxLength:40,autocomplete:'tel',type:'tel'});
 const bio=field(pg,'Short bio','bio','textarea',{value:text(profile.bio),maxLength:500,rows:4},true);
 const qualifications=field(wg,'Qualifications','qualifications','input',{value:text(profile.qualifications),maxLength:200,type:'text',placeholder:'e.g. B.Ed., MSc Mathematics'},true);
 const experience=field(wg,'Teaching experience (years)','experience_years','input',{value:profile.experience_years==null?'':String(profile.experience_years),type:'number',min:0,max:100,step:1,inputMode:'numeric'});
 const languages=field(wg,'Languages','languages','input',{value:text(profile.languages),maxLength:120,type:'text',placeholder:'e.g. Urdu, English'});
 const inputs=[preferred,phone,bio,qualifications,experience,languages];
 const actions=el('div'),save=el('button','Save profile'),feedback=el('p');
 actions.className='teacher-profile-actions';save.type='submit';save.className='action';feedback.setAttribute('role','status');
 actions.append(save,feedback);form.append(personal,professional,actions);
 const grid=el('div');grid.className='teacher-profile-grid';grid.append(form,side);section.replaceChildren(header,status,grid);
 form.addEventListener('submit',async event=>{
  event.preventDefault();if(!mounted()||save.disabled)return;
  const fields=validateTeacherProfile(...inputs.map(input=>input.value));
  if(fields.error){feedback.textContent=fields.error;return;}
  [save,...inputs].forEach(input=>input.disabled=true);feedback.textContent='Saving your profile…';
  try{
   const saved=await rpc('schools_save_my_teacher_profile_v2',fields);
   if(!mounted())return;
   for(const field of inputs)field.value=saved[field.name]==null?'':String(saved[field.name]);
   updateName(saved);
   feedback.textContent='Profile saved.';
  }catch{if(mounted())feedback.textContent='Could not save your profile. Check your school access and try again.';}
  finally{if(mounted())[save,...inputs].forEach(input=>input.disabled=false);}
 });
}
