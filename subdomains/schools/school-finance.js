// Integrate into the authenticated app: mountFinance(root,{request,schoolId,canWrite}).
// request(path, options) is the host's authorized Supabase REST client; paths are relative to /rest/v1/.
export async function mountFinance(root,{request,schoolId,canWrite}) {
 const node=(tag,value)=>{const e=document.createElement(tag);if(value!==undefined)e.textContent=value;return e;};
 const title=node('h2','Fees and receipts'), status=node('p','Loading invoices…'), active=node('section'), listing=node('section');
 status.setAttribute('role','status');root.replaceChildren(title,status,active,listing);
 const tenant='school_id=eq.'+encodeURIComponent(schoolId);
 const money=(amount,currency)=>new Intl.NumberFormat(undefined,{style:'currency',currency}).format(Number(amount)/100);
 const rpc=(name,data)=>request('rpc/'+name,{method:'POST',body:JSON.stringify(data)});
 function form(label,fields,submit) {
  const f=node('form'), button=node('button',label);button.type='submit';
  for(const [name,title,type,opts] of fields){
   const lbl=node('label',title+' '), input=node(opts?'select':'input');
   input.name=name;input.required=true;if(!opts)input.type=type;
   if(type==='number'){input.min='1';input.max='1000000000000';input.step='1';}
   for(const [id,text] of opts||[]){const op=node('option',text);op.value=id;input.append(op);}
   lbl.append(input);f.append(lbl);
  }
  f.append(button);let key, fingerprint;
  f.addEventListener('submit',async e=>{
   e.preventDefault();
   const values=Object.fromEntries(new FormData(f));
   const next=JSON.stringify(values);if(next!==fingerprint){key=crypto.randomUUID();fingerprint=next;}
   button.disabled=true;
   try {await submit(values,key);f.reset();key=fingerprint=undefined;status.textContent='Saved.';await refresh();}
   catch {status.textContent='Could not save or confirm the change. Retry with the same details to avoid a duplicate.';}
   finally{button.disabled=false;}
  });
  return f;
 }
 async function showReceipts(invoice, target) {
  target.setAttribute('aria-busy','true');
  try {
   const rows=await request('school_fee_payments?'+tenant+'&invoice_id=eq.'+encodeURIComponent(invoice.id)+'&order=recorded_at.desc&limit=100');
   target.replaceChildren(node('h4','Recorded receipts'));
   if(!rows.length)target.append(node('p','No payments recorded.'));
   for(const r of rows)target.append(node('p',money(r.amount_minor,invoice.currency)+' · '+r.method.replaceAll('_',' ')+' · '+r.receipt_reference));
  } catch {target.replaceChildren(node('p','Receipts could not be loaded.'));}
  finally {target.removeAttribute('aria-busy');}
 }
 async function refresh() {
  const rows=await request('school_fee_balances?'+tenant+'&order=due_date.asc,id.asc&limit=100');
  listing.replaceChildren(node('h3','Invoices'));
  if(!rows.length)listing.append(node('p','No invoices are available.'));
  for(const i of rows){
   const card=node('article'), receipts=node('section'), link=node('button','View receipts');
   link.type='button';link.addEventListener('click',()=>void showReceipts(i,receipts));
   card.append(node('h4',i.label),node('p','Due '+i.due_date+' · Total '+money(i.amount_minor,i.currency)+' · Outstanding '+money(i.outstanding_minor,i.currency)),link,receipts);
   if(canWrite&&Number(i.outstanding_minor)>0)card.append(form('Record external payment',[
    ['amount','Amount in minor units','number'],['method','Method',null,[['cash','Cash'],['bank_transfer','Bank transfer'],['card_external','Card paid externally']]]
   ],(v,key)=>rpc('schools_record_fee_payment',{p_school_id:schoolId,p_invoice_id:i.id,p_amount_minor:Number(v.amount),p_method:v.method,p_request_id:key})));
   listing.append(card);
  }
 }
 try {
  if(canWrite) {
   // Accountant access to a student roster may be intentionally disabled; issue by verified internal student UUID.
   active.append(node('h3','Issue a fee invoice'),form('Issue invoice',[
    ['student','Verified student record ID','text'],['label','Fee description','text'],['amount','Amount in minor units','number'],['due','Due date','date']
   ],(v,key)=>rpc('schools_issue_fee',{p_school_id:schoolId,p_student_id:v.student,p_label:v.label,p_currency:'GBP',p_amount_minor:Number(v.amount),p_due_date:v.due,p_request_id:key})));
  }
  await refresh();status.textContent='';
 } catch {status.textContent='Could not load fees for this school.';}
}
