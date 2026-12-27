const UUID=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
export const rpcc={
 slip:'schools_get_bank_payment_slip', get:'schools_get_bank_payment_settings', set:'schools_save_bank_payment_settings'
};
const safe=value=>String(value??'').normalize('NFC').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2060-\u2069]/g,' ').replace(/\s+/g,' ').trim();
const accents=new Map([['€',128],['‚',130],['ƒ',131],['„',132],['…',133],['†',134],['‡',135],['ˆ',136],['‰',137],['Š',138],['‹',139],['Œ',140],['Ž',142],['‘',145],['’',146],['“',147],['”',148],['•',149],['–',150],['—',151],['˜',152],['™',153],['š',154],['›',155],['œ',156],['ž',158],['Ÿ',159]]);
const win=c=>{const n=c.codePointAt(0);return n>=32&&n<=126||n>=160&&n<=255?n:accents.get(c)};
const literal=value=>[...safe(value)].map(c=>{
 const b=win(c)??63;
 return b>126||b===40||b===41||b===92?'\\'+b.toString(8).padStart(3,'0'):String.fromCharCode(b);
}).join('');
const previewable=s=>[...s].every(c=>win(c)!==undefined);
const limit=(v,max)=>safe(v).slice(0,max);
const money=minor=>new Intl.NumberFormat('en-GB',{style:'currency',currency:'GBP'}).format(minor/100);
export function slipData(raw,invoiceId){
 if(raw?.configured!==true||!UUID.test(invoiceId)||raw.invoice_id!==invoiceId||raw.currency!=='GBP'||
    !Number.isSafeInteger(Number(raw.outstanding_minor))||Number(raw.outstanding_minor)<=0||
    !/^\d{6}$/.test(raw.sort_code)||!/^\d{8}$/.test(raw.account_number)||
    typeof raw.sort_code!=='string'||typeof raw.account_number!=='string')return null;
 const recipient=safe(raw.recipient_name), reference=safe(raw.reference);
 if(!recipient||recipient.length>120||!previewable(recipient)||!reference||reference.length>64||!previewable(reference))return null;
 const d=/^\d{4}-\d{2}-\d{2}$/.test(raw.due_date??'')?new Date(raw.due_date+'T00:00:00Z'):null;
 const due=d&&!Number.isNaN(+d)?new Intl.DateTimeFormat('en-GB',{timeZone:'UTC',day:'numeric',month:'short',year:'numeric'}).format(d):'Not specified';
 return {school:limit(raw.school_name,120), label:limit(raw.invoice_label,120), reference, amount:money(Number(raw.outstanding_minor)), due,
 invoiceReference:limit(raw.invoice_reference,64),
 recipient, sort:raw.sort_code.match(/../g).join('-'), account:raw.account_number,instructions:limit(raw.instructions,500)};
}
// Conservative horizontal measure in em units for Helvetica, including wide capitals.
const em=c=>/[MW@%ÆŒæœ]/.test(c)?1:/[A-Z0-9£€]/.test(c)?.78:/[mwx]/.test(c)?.85:/[ilI1.,:;!' ]/.test(c)?.42:.71;
function lines(v,width){
 const result=[];let line='', weight=0;
 const limit=Math.min(width*.66,38);
 for(const word of safe(v).split(' ')){
  const chars=[...word], weighted=chars.reduce((sum,c)=>sum+em(c),0);
  if(line&&weight+em(' ')+weighted>limit){result.push(line);line='';weight=0}
  if(line){line+=' ';weight+=em(' ')}
  for(const c of chars){
   if(weight+em(c)>limit){result.push(line);line='';weight=0}
   line+=c;weight+=em(c);
  }
 }
 if(line)result.push(line);
 return result;
}
export function makeSlipPdf(raw,invoiceId,now=new Date()){
 const data=slipData(raw,invoiceId);if(!data)throw Error('Bank slip unavailable');
 const cmds=[];
 const rect=(x,y,w,h,color)=>cmds.push(color+' rg '+x+' '+y+' '+w+' '+h+' re f');
 const tx=(str,x,y,size=12,bold=false,color='0.13 0.20 0.28')=>cmds.push('BT '+color+' rg /'+(bold?'B':'R')+' '+size+' Tf 1 0 0 1 '+x+' '+y+' Tm ('+literal(str)+') Tj ET');
 rect(0,0,595,842,'1 1 1');
 rect(0,829,595,13,'0.08 0.28 0.32');
 tx('SCHOOL FEES  /  PAYMENT INSTRUCTIONS',48,793,10,true,'0.08 0.28 0.32');
 tx('Bank payment slip',48,744,31,true);
 lines(data.school,62).slice(0,3).forEach((s,i)=>tx(s,48,718-i*15,13,true));
 tx('Generated '+now.toISOString().slice(0,16).replace('T',' ')+' UTC',48,680,9);
 rect(48,606,499,68,'0.92 0.96 0.95');
 tx('OUTSTANDING AMOUNT',62,651,10,true);
 tx(data.amount+' GBP',62,623,20,true);
 tx('UNPAID   /   NOT A RECEIPT',290,631,12,true,'0.38 0.21 0.08');
 const fields=[
  ['INVOICE',data.invoiceReference?data.label+' / '+data.invoiceReference:data.label,63],
  ['PAYMENT REFERENCE',data.reference,42],
  ['ACCOUNT NAME',data.recipient,55],
  ['SORT CODE / ACCOUNT NUMBER',data.sort+'    /    '+data.account,63],
  ['DUE DATE',data.due,63]
 ];
 if(data.instructions)fields.push(['SCHOOL INSTRUCTIONS',data.instructions,72]);
 const annotated=fields.map(([name,value,width])=>[name,lines(value,width)]);
 const lineCount=annotated.reduce((sum,[,rows])=>sum+rows.length,0);
 const gap=10, step=Math.min(16,Math.floor((579-120-fields.length*(18+gap))/Math.max(1,lineCount)));
 let y=579;
 for(const [name,rows] of annotated){
  tx(name,48,y,9,true,'0.08 0.28 0.32');y-=18;
  for(const row of rows){tx(row,48,y,Math.min(13,step-1),name==='PAYMENT REFERENCE');y-=step}
  y-=gap;
 }
 rect(48,109,499,1,'0.78 0.84 0.86');
 tx('Use the exact reference in your own bank app or at your bank.',48,88,10,true);
 tx('This slip does not transfer funds or confirm payment. Check the live invoice',48,71,10);
 tx('before paying; the school will update the balance after verifying your payment.',48,56,10);
 const stream=cmds.join('\n')+'\n';
 const objects=['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Kids [3 0 R] /Count 1 >>','<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /R 4 0 R /B 5 0 R >> >> /Contents 6 0 R >>','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>','<< /Length '+stream.length+' >>\nstream\n'+stream+'endstream'];
 let pdf='%PDF-1.4\n';const offsets=[0];
 objects.forEach((o,i)=>{offsets.push(pdf.length);pdf+=(i+1)+' 0 obj\n'+o+'\nendobj\n'});
 const xref=pdf.length;
 pdf+='xref\n0 '+offsets.length+'\n0000000000 65535 f \n'+offsets.slice(1).map(n=>String(n).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n';
 return new TextEncoder().encode(pdf);
}
const add=(root,tag,label)=>{const node=document.createElement(tag);if(label)node.textContent=label;root.append(node);return node};
export function mountPaymentOptions(panel,{invoiceId,call,current,schoolLabel,invoiceReference}){
 const show=()=>current()&&panel.isConnected;let fetching=false;
 panel.replaceChildren();
 const heading=add(panel,'h2','Fee payment options');heading.tabIndex=-1;
 if(schoolLabel)add(panel,'p',schoolLabel);
 const methods=add(panel,'ul');
 const card=add(methods,'li');const unavailable=add(card,'button','Pay by card (not available)');unavailable.type='button';unavailable.disabled=true;
 add(card,'p','Online card payments are not available yet.');
 const school=add(methods,'li');const schoolNote=add(school,'details');add(schoolNote,'summary','Pay at school');
 add(schoolNote,'p','Contact the school finance office or visit in person. Ask which payment methods they accept and quote your invoice reference. The school records the payment after receiving it.');
 if(invoiceReference)add(schoolNote,'p','Invoice reference: '+invoiceReference);
 const bank=add(methods,'li');add(bank,'p','Pay at bank using your own bank. The slip provides your school’s bank details, the current amount due and the reference to include.');
 const button=add(bank,'button','Download bank payment slip (PDF)');button.type='button';button.className='quiet';
 const status=add(bank,'p','Checking whether a bank slip is available…');status.setAttribute('role','status');
 const unavailableBank='A bank slip is not available for this invoice. The school may not have set up bank payments, the balance may be paid, or it may not be a GBP invoice.';
 const check=()=>call(rpcc.slip,{p_invoice_id:invoiceId});
 button.disabled=true;
 void (async()=>{
  try{
   const enabled=!!slipData(await check(),invoiceId);
   if(show()){button.disabled=!enabled;status.textContent=enabled?'':unavailableBank}
  }catch{if(show())status.textContent='Bank payment details could not be verified. Reopen payment options or contact the school finance office.'}
 })();
 button.addEventListener('click',async()=>{
  if(!show()||fetching)return;
  fetching=true;button.disabled=true;status.textContent='Checking the current invoice balance…';
  try{
   const raw=await check();
   if(!show())return;
   if(!slipData(raw,invoiceId)){button.dataset.unavailable='true';status.textContent=unavailableBank;return}
   const pdf=makeSlipPdf({...raw,invoice_reference:raw.invoice_reference??invoiceReference},invoiceId);
   const url=URL.createObjectURL(new Blob([pdf],{type:'application/pdf'}));
   const a=add(bank,'a');a.href=url;a.download='school-bank-payment-slip.pdf';a.click();a.remove();
   setTimeout(()=>URL.revokeObjectURL(url),30000);
   status.textContent='Bank slip downloaded. No payment was made.';
  }catch{if(show())status.textContent='Could not verify bank payment details. Try again or contact the school finance office.'}
  finally{fetching=false;if(show())button.disabled=button.dataset.unavailable==='true'}
 });
 return heading;
}
export async function mountBankSettings(panel,{call,current}){
 const show=()=>current()&&panel.isConnected;
 panel.replaceChildren();
 add(panel,'h2','Bank payment details');
 add(panel,'p','These details appear on unpaid GBP invoice slips. Check them against your school’s bank records. Saving does not collect or verify money.');
 let configured=false;
 const status=add(panel,'p','Checking payment settings…');status.setAttribute('role','status');
 try {
  const settings=await call(rpcc.get,{});
  if(!show())return;
  configured=settings?.configured===true;
  status.textContent=configured?'Bank slips are available for eligible invoices.':'No bank details are configured.';
  const f=add(panel,'form');f.className='grid';
  function input(title,limit,key,pattern){
   const label=add(f,'label',title);const node=add(label,'input');node.type='text';node.name=key;node.required=true;node.maxLength=limit;node.autocomplete='off';
   if(pattern){node.inputMode='numeric';node.pattern=pattern}
   node.value=settings?.[key]??'';return node;
  }
  const recipient=input('School bank account name',120,'recipient_name');
  const sort=input('Sort code (6 digits)',8,'sort_code','[0-9]{6}|([0-9]{2}-){2}[0-9]{2}');
  const account=input('Account number (8 digits)',8,'account_number','[0-9]{8}');
  const note=add(add(f,'label','Optional instructions'),'textarea');note.maxLength=500;note.value=settings?.instructions??'';
  const save=add(f,'button','Save bank details');save.type='submit';
  const disable=add(f,'button','Disable bank payment slips');disable.type='button';disable.className='quiet';disable.disabled=!configured;
  async function persist(disabling){
   if(!show()||save.disabled)return;
   const sortCode=sort.value.replace(/[^0-9]/g,'');
   if(!disabling&&(!previewable(safe(recipient.value))||!/^\d{6}$/.test(sortCode))){status.textContent='Enter a valid account name and a six-digit sort code.';return}
   save.disabled=disable.disabled=true;
   try{
    const r=await call(rpcc.set,{p_recipient_name:disabling?null:recipient.value.trim(),p_sort_code:disabling?null:sortCode,
     p_account_number:disabling?null:account.value,p_instructions:disabling?null:note.value.trim()||null});
    if(!show())return;
    if(r?.configured!==!disabling)throw Error('Unconfirmed bank settings');
    configured=!disabling;
    if(disabling)recipient.value=sort.value=account.value=note.value='';
    status.textContent=disabling?'Bank payment slips disabled.':'Bank payment details saved.';
    disable.disabled=disabling;
   }catch{if(show()){disable.disabled=settings?.configured!==true;status.textContent='Could not confirm the change to bank payment details.'}}
   finally{if(show())save.disabled=false}
  }
  f.addEventListener('submit',e=>{e.preventDefault();void persist(false)});
  disable.addEventListener('click',()=>{if(window.confirm('Disable bank payment slips for this school?'))void persist(true)});
 }catch(e){if(show())status.textContent=e?.status===401||e?.status===403?'Verified owner sign-in with two-step verification is required for bank settings.':'Bank payment settings are unavailable.'}
}
