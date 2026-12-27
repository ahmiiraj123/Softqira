const uuid=value=>typeof value==='string'&&/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value);
const decimalDigits=d=>Number.isInteger(d)&&d>=0&&d<=6;
const digitsFor=data=>data?.minor_digits;
function minor(value,digits){
 const clean=String(value??'').trim();
 if(!/^(?:0|[1-9]\d{0,14})(?:\.\d{1,6})?$/.test(clean))throw Error('Enter a valid deduction amount.');
 const [whole,fraction='']=clean.split('.');
 if(fraction.length>digits)throw Error('Use no more than '+digits+' decimal places.');
 const exact=BigInt(whole)*10n**BigInt(digits)+BigInt(fraction.padEnd(digits,'0')||'0');
 if(exact<1n||exact>BigInt(Number.MAX_SAFE_INTEGER))throw Error('Enter a positive deduction amount.');
 return Number(exact);
}
export function attendanceDeductionText(amount,currency,digits){
 if(!decimalDigits(digits)||!Number.isSafeInteger(Number(amount))||amount==null)return '—';
 try{return new Intl.NumberFormat(undefined,{style:'currency',currency,minimumFractionDigits:digits,maximumFractionDigits:digits}).format(Number(amount)/10**digits);}catch{return '—';}
}
export function attendanceDeductionPayload(row,data,form){
 if(!uuid(row?.employee_id)||!/^\d{4}-\d{2}-\d{2}$/.test(row?.work_date??'')||row?.status!=='present'||data?.can_edit!==true)
  throw Error('A Present employee and payroll edit access are required.');
 if(!/^[A-Z]{3}$/.test(data.currency??'')||!decimalDigits(digitsFor(data)))throw Error('Set the employee’s salary currency first.');
 const amount=minor(form?.amount,digitsFor(data)),reason=String(form?.reason??'').trim();
 if(reason.length<1||reason.length>300)throw Error('Enter a clear reason, up to 300 characters.');
 if(data.status==='present'&&data.max_minor!=null&&amount>Number(data.max_minor))throw Error('The deduction cannot exceed pay for this day.');
 return {employee_id:row.employee_id,work_date:row.work_date,attendance_revision:row.updated_at??null,
  revision:data.revision??null,currency:data.currency,amount_minor:amount,reason};
}
export function openAttendanceDeductionDialog(root,{row,call,current=()=>true,onSaved=()=>{},errorText}){
 const doc=root.ownerDocument,el=(tag,value,cls)=>{const n=doc.createElement(tag);if(value!=null)n.textContent=String(value);if(cls)n.className=cls;return n;};
 if(!current())return;
 const dialog=el('dialog',null,'platform-dialog'),title=el('h2','Daily salary deduction'),context=el('p',(row.display_name||'Employee')+' · '+row.work_date,'muted');
 const close=el('button','Close','quiet');close.type='button';
 const feedback=el('p','Loading daily pay…','muted');feedback.setAttribute('role','status');
 const formArea=el('div',null,'stack');dialog.append(title,context,formArea,feedback,close);
 dialog.setAttribute('aria-label','Daily salary deduction');root.append(dialog);
 if(typeof dialog.showModal!=='function'){dialog.remove();return;}
 let busy=false;
 const active=()=>current()&&dialog.open;
 close.addEventListener('click',()=>{if(!busy)dialog.close();});
 dialog.addEventListener('cancel',e=>{if(busy)e.preventDefault();});
 dialog.addEventListener('close',()=>dialog.remove(),{once:true});
 dialog.showModal();
 const detail={employee_id:row.employee_id,work_date:row.work_date};
 const failure=e=>{feedback.textContent=e?.code==='40001'?'This entry changed or its payroll bill has already been generated. Refresh before trying again.':errorText?.(e)||e?.message||'Could not save this deduction.';};
  async function submit(action,args,buttons=[]){
   if(busy||!active())return;
   busy=true;close.disabled=true;for(const c of buttons)c.disabled=true;
   feedback.textContent='Saving…';
   try{const result=await call(action,args);if(active()){dialog.close();await onSaved(result,action);}}
   catch(e){if(active())failure(e);}
   finally{busy=false;if(active()){close.disabled=false;for(const c of buttons)c.disabled=false;}}
  }
 function draw(data){
  if(!active())return;
  feedback.textContent='';
  const digits=digitsFor(data);
  const clear=data?.can_clear===true&&Number(data.amount_minor)>0?el('button','Remove deduction','quiet'):null;
  if(clear){
   clear.type='button';
   clear.addEventListener('click',()=>void submit('clear',{...detail,revision:data.revision},[clear,...formArea.querySelectorAll('button[type=submit]')]));
  }
  if(row.status!=='present'||data?.can_edit!==true||!decimalDigits(digits)||!data?.currency){
   feedback.textContent=!data?.currency?'Set a supported salary rule for this employee before adding a deduction.':'This deduction isn’t editable here.';
   if(clear)formArea.append(clear);
   return;
  }
  const max=data.max_minor;
  if(data.status==='present'&&max!=null)formArea.append(el('p','Pay available for deduction today: '+attendanceDeductionText(max,data.currency,digits),'muted'));
  else formArea.append(el('p','Present and the deduction will be saved together. The deduction cannot exceed the day’s payable salary.','muted'));
  const form=el('form',null,'stack'),amtLabel=el('label','Deduction amount ('+data.currency+')'),amt=el('input');
  amt.type='text';amt.inputMode='decimal';amt.required=true;amt.maxLength=21;
  if(Number(data.amount_minor)>0&&(!data.deduction_currency||data.deduction_currency===data.currency))amt.value=(Number(data.amount_minor)/10**digits).toFixed(digits);
  amtLabel.append(amt);
  const reasonLabel=el('label','Reason'),reason=el('textarea');reason.maxLength=300;reason.required=true;reason.value=data.reason||'';
  reasonLabel.append(reason);
  const actions=el('div',null,'row'),save=el('button','Save deduction','action');save.type='submit';actions.append(save);
  if(clear)actions.append(clear);
  form.addEventListener('submit',e=>{e.preventDefault();if(!active()||busy)return;
   try{const args=attendanceDeductionPayload(row,data,{amount:amt.value,reason:reason.value});void submit('save_present',args,clear?[save,clear]:[save]);}
   catch(e){feedback.textContent=e.message;}
  });
  form.append(amtLabel,reasonLabel,actions);formArea.append(form);
 }
 void Promise.resolve().then(()=>call('read',detail)).then(draw).catch(e=>{if(active())failure(e);});
}
