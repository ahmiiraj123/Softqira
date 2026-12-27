const host='https://rjtqpzdybheyvbobelml.supabase.co';
const origin='https://schools-workspace-live.pages.dev';
export const launchEligible=(site,config)=>[origin,'https://schools.softqira.com'].includes(site)&&config?.url===host&&/^sb_publishable_[a-z0-9_-]+$/i.test(config.key||'');
export const validChallenge=token=>typeof token==='string'&&token.length>0&&token.length<=2048;
export const admissionReady=value=>value?.enabled===true&&value.open===true&&siteKeyOK(value.siteKey)&&goodBranches(value.branches).length>0;
export function closedNotice(nextOpeningDate,now=new Date()){
 const base='Admissions are currently closed.';
 if(typeof nextOpeningDate!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(nextOpeningDate))return base+' Please check back for the next intake.';
 const d=new Date(nextOpeningDate+'T00:00:00Z');
 if(!Number.isFinite(d.getTime())||d.toISOString().slice(0,10)!==nextOpeningDate||d.toISOString().slice(0,10)<now.toISOString().slice(0,10))return base+' Please check back for the next intake.';
 return base+' The next expected opening date is '+new Intl.DateTimeFormat('en-GB',{dateStyle:'long',timeZone:'UTC'}).format(d)+'.';
}
const siteKeyOK=key=>typeof key==='string'&&/^[a-z0-9_-]{12,100}$/i.test(key);
const uuid=value=>typeof value==='string'&&/^[a-z0-9]{8}(?:-[a-z0-9]{4}){3}-[a-z0-9]{12}$/i.test(value);
const goodBranches=items=>Array.isArray(items)?items.filter(x=>uuid(x?.id)&&typeof x.name==='string'&&x.name.trim()):[];
const clean=(data,key)=>String(data.get(key)||'').trim();
export const admissionPayload=(data,captchaToken)=>({action:'apply',branchId:clean(data,'branch'),intendedGrade:clean(data,'grade'),contactName:clean(data,'name'),contactEmail:clean(data,'email'),adultContact:data.get('adult')==='yes',captchaToken,website:clean(data,'website')});
export const careerPayload=(data,vacancy,challenge_token)=>({action:'apply',school_slug:'dsc',vacancy_id:vacancy,name:clean(data,'name'),email:clean(data,'email'),message:clean(data,'message'),challenge_token});
const add=(parent,tag,copy)=>{const e=parent.ownerDocument.createElement(tag);if(copy!==undefined)e.textContent=copy;parent.append(e);return e;};
let captchaLoader;
function widgetLoad(){
 if(window.turnstile)return Promise.resolve(window.turnstile);
 if(!captchaLoader)captchaLoader=new Promise((resolve,reject)=>{
  const script=add(document.head,'script');script.src='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';script.async=true;script.defer=true;
  const limit=setTimeout(()=>reject(Error('Verification timed out')),10000);
  script.onerror=()=>{clearTimeout(limit);reject(Error('Verification unavailable'));};
  script.onload=()=>{clearTimeout(limit);window.turnstile?resolve(window.turnstile):reject(Error('Verification unavailable'));};
 }).catch(error=>{captchaLoader=null;throw error;});
 return captchaLoader;
}
function field(form,label,name,type,options={}){
 const wrapper=add(form,'label',label),input=add(wrapper,type==='textarea'||type==='select'?type:'input');
 if(type!=='textarea'&&type!=='select')input.type=type;
 Object.assign(input,{name,required:true},options);return input;
}
async function formGuard(form,{sitekey,action,submit,success,verifyResult,onClosed}){
 const spot=add(form,'div'),button=add(form,'button','Submit application'),message=add(form,'p');
 message.setAttribute('role','status');button.type='submit';button.disabled=true;
 let token='',provider,id,busy=false,complete=false;
 const sync=()=>button.disabled=busy||complete||!validChallenge(token);
 message.textContent='Loading verification…';
 try{
  provider=await widgetLoad();id=provider.render(spot,{sitekey,action,theme:'light',callback:value=>{token=value;message.textContent='';sync();},'expired-callback':()=>{token='';sync();},'error-callback':()=>{token='';sync();message.textContent='Verification is unavailable. Please try again later.';}});
  if(!validChallenge(token))message.textContent='Complete verification to submit.';
 }catch{message.textContent='Online verification could not load. Please try again later.';}
 form.addEventListener('submit',async(event)=>{
  event.preventDefault();if(busy||complete||!validChallenge(token))return;
  busy=true;sync();message.textContent='Submitting…';
  try{
   const response=await submit(new FormData(form),token);
   if(!verifyResult(response))throw Error('not confirmed');
   complete=true;const receipt=add(form.parentNode,'p',success);receipt.setAttribute('role','status');receipt.tabIndex=-1;
   form.remove();receipt.focus();
  }catch(error){
   if(error?.status===409&&onClosed){complete=true;onClosed(error.nextOpeningDate);return;}
   token='';provider?.reset(id);message.textContent='We couldn’t confirm your submission. You can try again after verification.';
  }finally{busy=false;sync();}
 });
}
async function init(){
 const jobs=document.getElementById('jobs-status'),admissions=document.getElementById('admissions-status'),config=window.SCHOOLS_PILOT;
 if(!launchEligible(location.origin,config)){
  if(jobs)jobs.textContent='Current vacancies cannot be checked from this preview.';
  if(admissions)admissions.textContent='Online admissions are unavailable in this preview.';
  return;
 }
 function request(edge,body){
  return fetch(host+'/functions/v1/'+edge,{method:'POST',headers:{apikey:config.key,'Content-Type':'application/json'},credentials:'omit',cache:'no-store',redirect:'error',body:JSON.stringify(body),signal:AbortSignal.timeout(15000)}).then(async r=>{if(!r.ok){const info=await r.json().catch(()=>null);throw Object.assign(Error('unavailable'),{status:r.status,nextOpeningDate:info?.nextOpeningDate??null});}return r.json();});
 }
 async function loadAdmissions(){
  const read=await request('schools-public-admissions',{action:'options'});
  if(read?.enabled===true&&read.open===false){admissions.textContent=closedNotice(read.nextOpeningDate);return;}
  if(!admissionReady(read)){admissions.textContent='Applications are temporarily unavailable. Please check with your branch office.';return;}
  const mount=document.getElementById('admissions-form'),form=add(mount,'form');
  admissions.textContent='Send an admissions enquiry. This is not an offer of a school place. An adult should provide their own contact details.';
  const branch=field(form,'Preferred branch','branch','select');add(branch,'option','Choose a branch').value='';
  for(const b of goodBranches(read.branches))add(branch,'option',b.name).value=b.id;
  field(form,'Intended grade or class','grade','text',{maxLength:40});
  field(form,'Adult contact name','name','text',{maxLength:100,autocomplete:'name'});
  field(form,'Adult contact email','email','email',{maxLength:254,autocomplete:'email'});
  field(form,'I’m an adult providing my own contact details','adult','checkbox',{value:'yes'});
  const spam=field(form,'Leave blank','website','text',{required:false,tabIndex:-1,autocomplete:'off'});spam.parentNode.hidden=true;
  add(form,'p','Do not include student names, documents, grades or other personal information.');
  await formGuard(form,{sitekey:read.siteKey,action:'public_admissions',
   submit:(data,token)=>request('schools-public-admissions',admissionPayload(data,token)),
   success:'Your admissions enquiry has been received.',verifyResult:r=>r?.received===true,
   onClosed:nextDate=>{form.remove();admissions.textContent=closedNotice(nextDate);}});
 }
 async function loadJobs(){
  const results=await request('schools-careers',{action:'list',school_slug:'dsc'});
  if(!Array.isArray(results?.vacancies))throw Error('unexpected vacancies');
  const vacancies=results.vacancies.filter(row=>uuid(row?.id)&&typeof row.title==='string');
  const careerKey=results.siteKey??results.site_key??config.careersTurnstileSiteKey;
  const list=document.getElementById('jobs-list');
  jobs.textContent=vacancies.length?'Select an open position to read more.':'There are no vacancies listed right now.';
  for(const v of vacancies){
   const card=add(list,'article');add(card,'h3',v.title);
   const details=[v.role,v.location].filter(x=>typeof x==='string'&&x.trim());
   if(details.length)add(card,'p',details.join(' · '));
   if(typeof v.description==='string')add(card,'p',v.description);
   if(/^\d{4}-\d{2}-\d{2}$/.test(v.closing_date||'')){const date=new Date(v.closing_date+'T00:00:00Z');if(Number.isFinite(date.getTime()))add(card,'p','Closes '+new Intl.DateTimeFormat('en-GB',{dateStyle:'medium',timeZone:'UTC'}).format(date));}
   if(!siteKeyOK(careerKey)||results.applications_enabled!==true){add(card,'p','Online applications are not available for this position right now.');continue;}
   const disclosure=add(card,'details');add(disclosure,'summary','Apply online');
   disclosure.addEventListener('toggle',()=>{
    if(!disclosure.open||disclosure.dataset.started)return;
    disclosure.dataset.started='true';const form=add(disclosure,'form');
    field(form,'Your name','name','text',{maxLength:100,autocomplete:'name'});
    field(form,'Email address','email','email',{maxLength:254,autocomplete:'email'});
    field(form,'Short introduction','message','textarea',{maxLength:2000,required:false,rows:4});
    add(form,'p','Do not include documents, IDs or sensitive personal details.');
    void formGuard(form,{sitekey:careerKey,action:'schools-careers',
     submit:(data,token)=>request('schools-careers',careerPayload(data,v.id,token)),
     success:'Your job application has been received.',verifyResult:r=>r?.ok===true});
   });
  }
 }
 await Promise.allSettled([
  ...(admissions?[loadAdmissions().catch(()=>{admissions.textContent='Admissions availability could not be checked. Please visit your branch office.';})]:[]),
  ...(jobs?[loadJobs().catch(()=>{jobs.textContent='Vacancies could not be checked right now. Please try again later.';})]:[])
 ]);
}
if(typeof document!=='undefined')void init();
