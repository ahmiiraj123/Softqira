import {billingCurrencies,chargeUnits,currencyDigits,formatBillingMoney} from './school-billing-money.mjs';

const uuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const unit={monthly:'per month',per_day:'per day',per_hour:'per hour',per_period:'per period'};
const hasBasis=basis=>Object.hasOwn(unit,basis);
const knownCurrency=c=>billingCurrencies.includes(c);
const minorAmount=(amount,c,digits)=>amount==null?'':(Number(amount)/10**digits).toFixed(digits);
export function validateTeacherPayRule(basis,rate,currency){
 const code=String(currency??'').trim().toUpperCase();
 if(!hasBasis(basis))return {error:'Choose a monthly, daily, hourly or per-period salary.'};
 if(!knownCurrency(code))return {error:'Choose a supported currency.'};
 const minor=chargeUnits(rate,code);
 if(minor===null)return {error:'Enter a positive rate with the correct number of decimal places for the currency.'};
 return {p_basis:basis,p_rate_minor:minor,p_currency:code};
}

export async function mountTeacherPayRules(root,{schoolId,teacherId=null,url,key,token,getToken=()=>token,rpc,showExistingTemplate=false}){
 const doc=root.ownerDocument;
 const el=(tag,label)=>{const n=doc.createElement(tag);if(label!==undefined)n.textContent=label;return n;};
 const section=el('section'),status=el('p'),editor=el('div');
 status.setAttribute('role','status');
 section.append(el('h2','Teacher salary'),
  el('p','Set this teacher’s individual rate. Saving it does not change past payroll or pay anyone.'),status);
 root.replaceChildren(section);
 if(!uuid.test(schoolId||'')||(teacherId&&!uuid.test(teacherId))){status.textContent='Select a school and teacher.';return;}
 const mounted=()=>root.isConnected!==false&&root.contains(section);
 const request=async (route,data)=>{
  if(!mounted())throw Error('No active pay-rule view');
  const payload={...data,p_school_id:schoolId};
  if(typeof rpc==='function')return rpc(route,payload);
  const live=await getToken();
  if(!live||!mounted())throw Error('No active pay-rule session');
  const result=await fetch(new URL('/rest/v1/rpc/'+route,url),{method:'POST',credentials:'omit',cache:'no-store',
   headers:{apikey:key,Authorization:'Bearer '+live,'Content-Type':'application/json'},body:JSON.stringify(payload)});
  if(!result.ok)throw Error('Pay-rule request denied');
  return result.json();
 };
 function label(parent,text,control){const l=el('label',text+' ');l.append(control);parent.append(l);return control;}
 function options(select,items,value){
  select.replaceChildren();
  for(const [key,title] of items){const option=el('option',title);option.value=key;select.append(option);}
  select.value=value;
 }
 let activeTeacher=null,editorLoad=0,writeBusy=false,lockPicker=()=>{};
 async function showTeacher(id){
  activeTeacher=id;
  const ticket=++editorLoad;
  editor.replaceChildren();
  if(!id){status.textContent='Choose a teacher to view their pay rule.';return;}
  status.textContent='Loading this teacher’s pay rule…';
  let rule,previous;
  try{[rule,previous]=await Promise.all([
   request('schools_teacher_pay_rule',{p_teacher_id:id}),
   showExistingTemplate?request('schools_teacher_template_rule',{p_teacher_id:id,p_action:'read'}).catch(()=>null):null
  ]);}
  catch{if(mounted()&&ticket===editorLoad)status.textContent='Could not load this teacher’s pay rule.';return;}
  if(!mounted()||ticket!==editorLoad)return;
  if(!rule||typeof rule.configured!=='boolean'||
   (rule.configured&&(!hasBasis(rule.basis)||!knownCurrency(rule.currency)||!Number.isSafeInteger(Number(rule.rate_minor))||Number(rule.rate_minor)<1))){
   status.textContent='Could not load this teacher’s pay rule.';return;
  }
  status.textContent='';
  const summary=el('p'),form=el('form'),feedback=el('p');
  form.className='form-grid';feedback.setAttribute('role','status');
  const basis=el('select'),currency=el('select'),rate=el('input');
  basis.name='pay_basis';currency.name='currency';rate.name='rate';
  basis.required=currency.required=rate.required=true;
  rate.type='text';rate.inputMode='decimal';rate.maxLength=16;rate.autocomplete='off';
  label(form,'Salary basis',basis);label(form,'Currency',currency);label(form,'Salary or rate',rate);
  const submit=el('button','Save salary');submit.type='submit';
  form.append(submit,feedback);
  const prior=previous?.configured===true&&knownCurrency(previous.currency)&&hasBasis(previous.basis)&&Number.isSafeInteger(Number(previous.rate_minor))?
   el('p','Previous template: '+formatBillingMoney(previous.rate_minor,previous.currency,currencyDigits(previous.currency))+' '+unit[previous.basis]+'. Kept for reference; set an individual salary above to use this teacher’s direct rate.'):null;
  if(prior)prior.className='muted';
  editor.replaceChildren(summary,form,...(prior?[prior]:[]));
  function paint(state){
   const code=state.configured?state.currency:(knownCurrency(state.school_currency)?state.school_currency:'');
   options(basis,[['','Choose salary basis'],['monthly','Per month'],['per_day','Per day'],['per_hour','Per hour'],['per_period','Per period (legacy)']],state.configured?state.basis:'');
   options(currency,[['','Choose currency'],...billingCurrencies.map(c=>[c,c])],code);
   rate.value=state.configured?minorAmount(state.rate_minor,code,currencyDigits(code)):'';
   summary.textContent=state.configured?formatBillingMoney(state.rate_minor,code,currencyDigits(code))+' '+unit[state.basis]:'No pay rule is set for this teacher.';
  }
  paint(rule);
  form.addEventListener('submit',async event=>{
   event.preventDefault();
   if(writeBusy||!mounted()||activeTeacher!==id||ticket!==editorLoad)return;
   const fields=validateTeacherPayRule(basis.value,rate.value,currency.value);
   if(fields.error){feedback.textContent=fields.error;return;}
   writeBusy=true;lockPicker(true);
   submit.disabled=basis.disabled=rate.disabled=currency.disabled=true;feedback.textContent='Saving pay rule…';
   try{
    const saved=await request('schools_save_teacher_pay_rule',{p_teacher_id:id,...fields});
    if(!mounted()||ticket!==editorLoad)return;
    if(!saved||saved.configured!==true||saved.basis!==fields.p_basis||saved.currency!==fields.p_currency||
      Number(saved.rate_minor)!==fields.p_rate_minor)throw Error('Save unconfirmed');
    paint(saved);feedback.textContent='Salary saved.';
   }catch{if(mounted()&&ticket===editorLoad)feedback.textContent='Could not save the pay rule. Check the amount and your payroll access.';}
   finally{writeBusy=false;if(mounted()){
    lockPicker(false);
    if(ticket===editorLoad)submit.disabled=basis.disabled=rate.disabled=currency.disabled=false;
   }}
  });
 }
 if(teacherId){section.append(editor);await showTeacher(teacherId);return;}

 const teacher=el('select'),search=el('input'),searchForm=el('form'),page=el('div'),pickerFeedback=el('p');
 const searchButton=el('button','Find teachers'),prior=el('button','Previous teachers'),next=el('button','More teachers');
 searchButton.type='submit';prior.type=next.type='button';pickerFeedback.setAttribute('role','status');
 teacher.name='teacher_id';search.type='search';search.maxLength=120;search.autocomplete='off';
 label(searchForm,'Search teachers',search);searchForm.append(searchButton);
 label(page,'Teacher',teacher);page.append(prior,next,pickerFeedback);
 section.append(searchForm,page,editor);
 let offset=0,query='',load=0,loading=false,nextPage=false,ids=new Set();
 function pickerState(){
  teacher.disabled=search.disabled=searchButton.disabled=writeBusy||loading;
  prior.disabled=writeBusy||loading||offset===0;next.disabled=writeBusy||loading||!nextPage;
 }
 lockPicker=pickerState;
 async function pageTeachers(){
  const ticket=++load;editorLoad++;activeTeacher=null;editor.replaceChildren();status.textContent='';nextPage=false;ids=new Set();
  options(teacher,[['','Choose a teacher']],'');
  loading=true;pickerState();pickerFeedback.textContent='Loading active teachers…';
  try{
   const result=await request('schools_teacher_pay_rule_options',{p_search:query,p_limit:51,p_offset:offset});
   if(!mounted()||ticket!==load)return;
   if(!Array.isArray(result))throw Error('Invalid teacher list');
   const choices=result.filter(row=>uuid.test(row?.user_id||'')).slice(0,50);
   ids=new Set(choices.map(r=>r.user_id));nextPage=result.length>50;
   options(teacher,[['','Choose a teacher'],...choices.map(r=>[r.user_id,r.display_name||'Teacher'])],'');
   pickerFeedback.textContent=choices.length?'Choose a teacher to view their pay rule.':'No active teachers found.';
  }catch{if(mounted()&&ticket===load)pickerFeedback.textContent='Could not list teachers. Check your payroll access.';}
  finally{if(mounted()&&ticket===load){loading=false;pickerState();}}
 }
 searchForm.addEventListener('submit',async e=>{e.preventDefault();if(writeBusy||loading)return;query=search.value.trim();offset=0;await pageTeachers();});
 prior.addEventListener('click',async()=>{if(prior.disabled)return;offset=Math.max(0,offset-50);await pageTeachers();});
 next.addEventListener('click',async()=>{if(next.disabled)return;offset+=50;await pageTeachers();});
 teacher.addEventListener('change',async()=>{if(!writeBusy&&!loading)await showTeacher(ids.has(teacher.value)?teacher.value:null);});
 await pageTeachers();
}
