const units={monthly:'per month',per_day:'per day',per_hour:'per hour',per_period:'per period'};
const numeric=(n,min=0)=>Number.isSafeInteger(n)&&n>=min;
const blank=v=>v==null||String(v).trim()==='';
export function parsePayrollMinor(value,digits,zero=false){
 const s=String(value??'').trim();
 if(!numeric(digits)||digits>3||!/^\d+(?:\.\d+)?$/.test(s))return null;
 const [whole,frac='']=s.split('.');if(frac.length>digits)return null;
 const result=Number(whole+frac.padEnd(digits,'0'));return numeric(result,zero?0:1)?result:null;
}
const asMinor=n=>n==null?null:Number(n);
export function proportionalDeduction(base,rate,override){
 if(!numeric(base)||!numeric(rate,1)||!numeric(override,1))return null;
 const calculated=(BigInt(base)*BigInt(override)+BigInt(rate)/2n)/BigInt(rate);
 return calculated>BigInt(Number.MAX_SAFE_INTEGER)?null:Number(calculated);
}
const amount=(minor,digits)=>minor===null||minor===undefined?'':(Number(minor)/10**digits).toFixed(digits);
const money=(n,c,d)=>n===null||n===undefined?'Not set':new Intl.NumberFormat(undefined,{style:'currency',currency:c,minimumFractionDigits:d,maximumFractionDigits:d}).format(n/10**d);
const knownBasis=b=>Object.hasOwn(units,b);
function elements(root){
 const doc=root.ownerDocument;
 if(!doc.querySelector('link[data-payroll-rules-style]')){
  const css=doc.createElement('link');css.rel='stylesheet';css.href='./school-payroll-rule-templates.css?v=1';css.setAttribute('data-payroll-rules-style','');doc.head.append(css);
 }
 const el=(tag,value='',cls='')=>{const n=doc.createElement(tag);n.textContent=value;if(cls)n.className=cls;return n;};
 const button=(label,fn,cls='quiet')=>{const b=el('button',label,cls);b.type='button';b.addEventListener('click',fn);return b;};
 const field=(form,label,control)=>{const wrap=el('label',label);wrap.append(control);form.append(wrap);return control;};
 const input=(type='text')=>{const n=el('input');n.type=type;if(type==='text')n.maxLength=120;return n;};
 const options=(select,rows,value)=>{select.replaceChildren(...rows.map(([id,name])=>{const n=el('option',name);n.value=id;return n;}));select.value=value;};
 const submit=(form,label)=>{const b=el('button',label,'action');b.type='submit';form.append(b);return b;};
 const feedback=()=>{const p=el('p','','pay-rule-feedback');p.setAttribute('role','status');return p;};
 const wrap=e=>{root.classList.add('pay-rule-workspace');root.replaceChildren(e);};
 return {el,button,field,input,options,submit,feedback,wrap};
}
export async function mountPayrollRuleCatalog(root,{active=()=>true,currency,minorDigits=2,list,save,errorText=()=>''}){
 if(!active())return;
 const {el,button,field,input,options,submit,feedback,wrap}=elements(root);
 const panel=el('section','','stack pay-rule-panel'),head=el('header','','pay-rule-header'),copy=el('div'),body=el('div','','pay-rule-list'),editor=el('div'),message=feedback();
 copy.append(el('h2','Pay Rules'),el('p','Create reusable rules here. Assign a rule to a teacher from their profile.','muted'));
 let busy=false,ready=false,edits=0,savedRules=[];
 const mounted=()=>active()&&root.isConnected!==false&&root.contains(panel);
 const add=button('Create pay rule',()=>{if(mounted()&&!busy&&ready)edit(null);},'action');add.disabled=true;
 head.append(copy,add);panel.append(head,message,editor,body);wrap(panel);
 function render(){
  body.replaceChildren();
  if(!savedRules.length){body.append(el('p','No pay rules yet. Create a rule to get started.','muted'));return;}
  for(const r of savedRules){
   const row=el('article','','pay-rule-item'),main=el('div'),head=el('div','','row');
   const code=r.currency||currency,d=r.minor_digits??minorDigits;
   head.append(el('strong',r.name),el('span',r.active===false?'Archived':'Active','pay-rule-tag'));
   main.append(head,el('p',money(asMinor(r.rate_minor),code,d)+' '+(units[r.basis]||'')),el('small','Deduction per day: '+money(asMinor(r.deduction_day_minor),code,d)+' · per hour: '+money(asMinor(r.deduction_hour_minor),code,d),'muted'));
   row.append(main,button('Edit rule',()=>{if(mounted()&&!busy)edit(r);}));body.append(row);
  }
 }
 async function refresh(){
  message.textContent='Loading pay rules…';
  try{const data=await list();if(!mounted())return;if(!Array.isArray(data))throw Error();savedRules=data;ready=true;add.disabled=false;render();message.textContent='';}
  catch(e){if(mounted()){message.textContent=errorText(e)||'Pay rules could not load.';body.replaceChildren(button('Try again',refresh));}}
 }
 function edit(rule){
  const epoch=++edits,form=el('form','','card stack pay-rule-form'),grid=el('div','','pay-rule-grid'),preview=el('div','','pay-rule-preview'),note=feedback();
  const code=rule?.currency||currency,d=rule?.minor_digits??minorDigits;
  form.append(el('h3',rule?'Edit pay rule':'New pay rule'));
  const name=field(grid,'Rule name',input());name.value=rule?.name||'';name.required=true;
  const basis=field(grid,'Pay basis',el('select'));options(basis,Object.entries(units).map(([k,v])=>[k,v[0].toUpperCase()+v.slice(1)]),rule?.basis||'monthly');basis.disabled=!!rule;
  const rate=field(grid,'Base salary / rate ('+code+')',input()),day=field(grid,'Deduction per day ('+code+')',input()),hour=field(grid,'Deduction per hour ('+code+')',input());
  const read=()=>({name:name.value.trim(),basis:basis.value,rate_minor:parsePayrollMinor(rate.value,d),deduction_day_minor:blank(day.value)?null:parsePayrollMinor(day.value,d,true),deduction_hour_minor:blank(hour.value)?null:parsePayrollMinor(hour.value,d,true)});
  for(const [i,val] of [[rate,rule?.rate_minor],[day,rule?.deduction_day_minor],[hour,rule?.deduction_hour_minor]]){i.inputMode='decimal';i.maxLength=18;i.value=amount(val,d);}
  rate.required=true;
  const update=()=>{const v=read();preview.replaceChildren(el('strong','Deduction preview · configuration only'),el('p',v.rate_minor===null?'Enter the base rate to preview this rule.':money(v.rate_minor,code,d)+' '+units[v.basis]));
   if(v.rate_minor!==null&&numeric(2*v.rate_minor,1)){
    const prorate=minor=>minor===null?'Not set':money(proportionalDeduction(minor,v.rate_minor,2*v.rate_minor),code,d);
    preview.append(el('p','Example: at twice the base rate, the deductions would be '+prorate(v.deduction_day_minor)+' per day and '+prorate(v.deduction_hour_minor)+' per hour.'));
   }
  };
  for(const i of [rate,basis,day,hour])i.addEventListener('input',update);update();
  const actions=el('div','','row');form.append(grid,preview,actions,note);const commit=submit(actions,'Save rule');
  actions.append(button('Cancel',()=>{if(!busy&&epoch===edits){edits++;editor.replaceChildren();}}));
  form.addEventListener('submit',async e=>{
   e.preventDefault();if(!mounted()||busy||epoch!==edits)return;
   const data=read();
   if(!data.name||!knownBasis(data.basis)||data.rate_minor===null||(!blank(day.value)&&data.deduction_day_minor===null)||(!blank(hour.value)&&data.deduction_hour_minor===null)){note.textContent='Enter a name, a positive base rate, and valid non-negative deductions. Leave a deduction blank if it does not apply.';return;}
   busy=true;add.disabled=commit.disabled=true;note.textContent='Saving rule…';
   try{await save({id:rule?.id??null,input:{...data,currency:code,active:rule?.active??true,updated_at:rule?.updated_at??null}});if(mounted()&&epoch===edits){edits++;editor.replaceChildren();await refresh();message.textContent='Pay rule saved. No existing pay runs changed.';}}
   catch(ex){if(mounted()&&epoch===edits)note.textContent=errorText(ex)||'Rule was not saved. Your entries are still here.';}
   finally{busy=false;if(mounted())add.disabled=commit.disabled=false;}
  });
  editor.replaceChildren(form);name.focus?.();
 }
 await refresh();
}

export async function mountTeacherSalary(root,{active=()=>true,currency,minorDigits=2,list,load,loadLegacy,save,errorText=()=>''}){
 if(!active())return;
 const {el,field,input,options,submit,feedback,wrap,button}=elements(root);
 const panel=el('section','','stack pay-rule-panel'),message=feedback(),body=el('div');
 panel.append(el('h2','Salary rule'),el('p','Choose a reusable rule, then optionally set a different base rate for this teacher. Existing pay runs do not change.','muted'),message,body);wrap(panel);
 let busy=false,epoch=0;
 const current=()=>active()&&root.isConnected!==false&&root.contains(panel);
 async function refresh(){
  const stamp=++epoch;message.textContent='Loading salary rules…';
  try{
   const [templates,setting,legacy]=await Promise.all([list(),load(),loadLegacy?Promise.resolve().then(loadLegacy).catch(()=>null):null]);
   if(!current()||stamp!==epoch)return;
   if(!Array.isArray(templates)||typeof setting?.configured!=='boolean')throw Error();
   const original=templates.find(r=>r.id===setting.template_id),allowed=templates.filter(t=>t.active!==false||t.id===setting.template_id);
   // An unavailable current choice is never silently cleared.
   if(setting.configured&&!original){message.textContent='The assigned rule could not be loaded. Reload before making changes.';return;}
   const form=el('form','','stack pay-rule-form'),grid=el('div','','pay-rule-grid'),preview=el('div','','pay-rule-preview'),note=feedback();
   const rule=field(grid,'Pay rule template',el('select')),override=field(grid,'Individual base salary / rate override',input());override.inputMode='decimal';override.maxLength=18;
   options(rule,[['','No template'],...allowed.map(t=>[t.id,t.name+(t.active===false?' (archived)':'')])],setting.template_id||'');
   override.value=amount(setting.override_rate_minor,original?.minor_digits??minorDigits);
   const fallback=legacy?.configured===true?legacy:setting.legacy;
   const existing=fallback?.configured===true?el('p','Existing individual rule: '+money(asMinor(fallback.rate_minor),fallback.currency||currency,fallback.minor_digits??minorDigits)+' '+(units[fallback.basis]||'')+'. This rule is preserved even when a template is selected.','muted'):null;
   const render=()=>{
    const t=allowed.find(r=>r.id===rule.value);override.disabled=!t;override.placeholder=t?'Use '+money(asMinor(t.rate_minor),t.currency,digits(t)):'Select a template first';
    preview.replaceChildren(el('strong','Effective salary and deductions'));
    if(!t){preview.append(el('p',existing?'No template selected. The existing individual rule is unaffected.':'No template selected.'));return;}
    const base=asMinor(t.rate_minor),n=blank(override.value)?base:parsePayrollMinor(override.value,digits(t));
    if(n===null){preview.append(el('p','Enter a valid positive override rate.'));return;}
    const scale=n=>n==null?null:proportionalDeduction(asMinor(n),base,blank(override.value)?base:parsePayrollMinor(override.value,digits(t)));
    preview.append(el('p',money(n,t.currency,digits(t))+' '+units[t.basis]),el('p','Deduction per day: '+money(scale(t.deduction_day_minor),t.currency,digits(t))+' · per hour: '+money(scale(t.deduction_hour_minor),t.currency,digits(t))),
     el('small','An override scales both deductions in proportion to the template’s base rate.','muted'));
   };
   const digits=t=>t.minor_digits??minorDigits;
   rule.addEventListener('change',()=>{override.value='';render();});override.addEventListener('input',render);
   if(existing)form.append(existing);form.append(grid,preview);const commit=submit(form,'Save salary rule');form.append(note);body.replaceChildren(form);render();message.textContent='';
   form.addEventListener('submit',async e=>{
    e.preventDefault();if(!current()||busy||stamp!==epoch)return;
    const picked=allowed.find(t=>t.id===rule.value);
    const value=picked&&!blank(override.value)?parsePayrollMinor(override.value,digits(picked)):null;
    if(picked&&!blank(override.value)&&value===null){note.textContent='Enter a positive override with the correct number of decimal places.';return;}
    if(!picked&&!setting.configured){note.textContent='No template has been assigned.';return;}
    busy=commit.disabled=rule.disabled=override.disabled=true;note.textContent='Saving salary rule…';
    try{await save({template_id:picked?.id??null,override_rate_minor:value,updated_at:setting.updated_at??null,template_updated_at:picked?.updated_at??null});if(current()){await refresh();message.textContent='Salary rule saved. No existing pay runs changed.';}}
    catch(ex){if(current())note.textContent=errorText(ex)||'Salary rule was not saved. Your entries are still here.';}
    finally{busy=false;if(current()&&stamp===epoch){commit.disabled=rule.disabled=false;override.disabled=!picked;}}
   });
  }catch(e){if(current()&&stamp===epoch){message.textContent=errorText(e)||'Salary rules could not load.';body.replaceChildren(button('Try again',refresh));}}
 }
 await refresh();
}
