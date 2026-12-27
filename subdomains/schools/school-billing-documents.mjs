import {mountBankConnection} from './school-bank-match.mjs?v=2';
import {billingCurrencies,bankPreset,formatBillingMoney} from './school-billing-money.mjs?v=1';
const el=(root,tag,text='')=>{const n=root.ownerDocument.createElement(tag);n.textContent=text;root.append(n);return n;};
const option=(parent,value,label)=>{const n=el(parent,'option',label);n.value=value;return n;};
function field(form,title,name,{value='',limit=120,required=false,textarea=false}={}){
 const l=el(form,'label',title);const n=el(l,textarea?'textarea':'input');n.name=name;n.value=value??'';n.maxLength=limit;n.required=required;
 if(!textarea){n.type='text';n.autocomplete='off';}
 return n;
}
function formButton(parent,label,type='button'){const b=el(parent,'button',label);b.type=type;return b;}
function choices(form,label,key,values,initial){
 const s=el(el(form,'label',label),'select');s.name=key;
 for(const [key,name] of values)option(s,key,name);
 s.value=initial??'';
 return s;
}
const currencies=billingCurrencies.map(code=>[code,code]);
const localeNames=new Intl.DisplayNames(['en'],{type:'region',fallback:'none'});
const countries=(()=>{const all=[];for(let a=65;a<=90;a++)for(let b=65;b<=90;b++){
 const k=String.fromCharCode(a,b),n=localeNames.of(k);
 if(n&&!['EU','EZ','UN','ZZ','QO'].includes(k))all.push([k,n]);
 }return [['','Choose a country'],...all.sort((a,b)=>a[1].localeCompare(b[1]))];})();
const suggestCountry=currency=>({PKR:'PK',GBP:'GB',USD:'US'}[currency]??'');
const message=(e,fallback)=>e?.serverMessage||fallback;
export async function mountBillingSettings(panel,{call,current}){
 const show=()=>current()&&panel.isConnected;
 const rpc=(action,input={})=>call('schools_billing_settings',{p_action:action,p_input:input});
 panel.replaceChildren();el(panel,'h2','Billing settings');
 const st=el(panel,'p','Loading billing settings…');st.setAttribute('role','status');
 let cfg, banking, profileBusy=false, bankSeq=0;
 try{cfg=await rpc('read');if(!show())return;st.textContent='';}
 catch(e){if(show())st.textContent=message(e,'Billing settings could not load.');return;}
 panel.classList.add('school-billing-panel');
 const identity=el(panel,'section');identity.className='school-billing-section';el(identity,'h3','Invoice settings');
 const form=el(identity,'form');form.className='form-grid';
 const country=choices(form,'School country','country',countries,cfg.country??suggestCountry(cfg.currency));country.required=true;
 const currency=choices(form,'Invoice currency','currency',currencies,cfg.currency);
 const issuer=field(form,'Name on the invoice','issuer_name',{value:cfg.issuer_name});
 const address=field(form,'Billing address (optional)','issuer_address',{value:cfg.issuer_address,limit:400,textarea:true});
 const save=formButton(form,'Save billing settings','submit');save.className='action';
 const profileNote=el(identity,'p','This currency is used for new class fee rates. Existing bills are never converted.');
 profileNote.className='muted';
 const holder=el(panel,'section');holder.className='school-billing-section';el(holder,'h3','Bank details for challans');
 el(holder,'p','Show the school’s bank details on unpaid invoices in the matching currency.');
 const statement=el(panel,'section');statement.className='school-billing-section';el(statement,'h3','Bank statement imports');
 el(statement,'p','Map the columns once, then review and record verified bank credits.');
 if(!cfg.bank_verified){
  el(holder,'p','Verify your owner login with your authenticator to view or change bank details.');
  el(statement,'p','Verify your owner login with your authenticator to import statements.');
 } else {
  mountBankConnection(statement,{call,current:show,currency:cfg.currency});
  const bankCurrency=choices(holder,'Bank account currency','currency',currencies,cfg.currency);
  const bankBox=el(holder,'div');
  banking=async()=>{
   const seq=++bankSeq;bankBox.replaceChildren();el(bankBox,'p','Loading bank details…');
   const cur=bankCurrency.value;
   try{
    const res=await rpc('read_bank',{currency:cur});
    if(!show()||seq!==bankSeq)return;
    const val=res.bank??{};
    bankBox.replaceChildren();const f=el(bankBox,'form');f.className='form-grid';
    const co=choices(f,'Bank country','bank_country',countries,val.country??cfg.country??suggestCountry(cur));co.required=true;
    const bankName=field(f,'Bank name','bank_name',{value:val.bank_name,required:true});
    const holderName=field(f,'Account holder','recipient_name',{value:val.recipient_name,required:true});
    const account=field(f,'Account number','account',{value:val.account,limit:64,required:true});
    const routing=field(f,'Routing / branch code','routing',{value:val.routing,limit:64});
    const swift=field(f,'SWIFT / BIC (optional)','swift',{value:val.swift,limit:20});
    const note=field(f,'Additional bank instructions (optional)','instructions',{value:val.instructions,limit:500,textarea:true});
    const updateLabels=()=>{
     const preset=bankPreset(co.value);
     account.parentElement.firstChild.textContent=preset.account;
     routing.parentElement.firstChild.textContent=preset.routing+(co.value==='GB'||co.value==='US'?'':' (optional)');
     routing.required=(co.value==='GB'&&cur==='GBP')||(co.value==='US'&&cur==='USD');
    };
    co.addEventListener('change',updateLabels);updateLabels();
    const saveBank=formButton(f,'Save bank details','submit');
    const disable=formButton(f,'Disable bank slips for '+cur);
    disable.disabled=!res.bank;
    const bs=el(bankBox,'p',res.bank?'Bank details are enabled for '+cur+'.':'No bank details for '+cur+'.');
    bs.setAttribute('role','status');
    const write=async disabling=>{
     if(!show()||seq!==bankSeq||saveBank.disabled)return;
     saveBank.disabled=disable.disabled=true;
     try{
      const out=await rpc(disabling?'disable_bank':'save_bank',{currency:cur,country:co.value||cfg.country||suggestCountry(cur)||'GB',
       ...(disabling?{}:{bank_name:bankName.value,recipient_name:holderName.value,account:account.value,routing:routing.value,swift:swift.value,instructions:note.value})});
      if(!show()||seq!==bankSeq)return;
      if(Boolean(out.bank)===disabling)throw Error('Bank settings not confirmed');
      if(disabling){for(const n of [bankName,holderName,account,routing,swift,note])n.value='';}
      bs.textContent=disabling?'Bank slips disabled for '+cur+'.':'Bank details saved for '+cur+'.';
      disable.disabled=disabling;
     }catch(e){if(show()&&seq===bankSeq){bs.textContent=message(e,'Could not confirm the bank settings.');disable.disabled=!res.bank;}}
     finally{if(show()&&seq===bankSeq)saveBank.disabled=false;}
    };
    f.addEventListener('submit',e=>{e.preventDefault();void write(false);});
    disable.addEventListener('click',()=>{if(window.confirm('Disable bank slips for '+cur+'?'))void write(true);});
   }catch(e){if(show()&&seq===bankSeq)bankBox.textContent=message(e,'Could not load bank details.');}
  };
  bankCurrency.addEventListener('change',()=>void banking());
  void banking();
 }
 form.addEventListener('submit',async e=>{
  e.preventDefault();if(profileBusy||!show())return;
  profileBusy=true;save.disabled=true;st.textContent='Saving billing settings…';
  try{cfg=await rpc('save_profile',{country:country.value,currency:currency.value,issuer_name:issuer.value,issuer_address:address.value});
   if(show()){st.textContent='Billing settings saved. Previously issued invoices are unchanged.';statement.dispatchEvent(new CustomEvent('billing-currency',{detail:cfg.currency}));}}
  catch(error){if(show())st.textContent=message(error,'Billing settings could not be saved.');}
  finally{profileBusy=false;save.disabled=false;}
 });
}
export function invoiceLines(d,bankSlip=false){
 const preset=bankPreset(bankSlip? d.bank?.country??d.country:d.country), money=n=>formatBillingMoney(n,d.currency,d.minor_digits,preset.locale);
 const localDate=value=>{
  const m=/^\d{4}-\d{2}-\d{2}/.exec(value??'');if(!m)return null;
  const parsed=new Date(m[0]+'T00:00:00Z');
  return Number.isFinite(+parsed)?new Intl.DateTimeFormat(preset.locale,{dateStyle:'medium',timeZone:'UTC'}).format(parsed):m[0];
 };
 const lines=[
  ['Invoice reference',d.reference],['Student',d.student_name],['Student number',d.student_number],['Class',d.class_name],
  ['Bill',d.label],['Issued',localDate(d.issued_at)],['Due date',localDate(d.due_date)],['Currency',d.currency]
 ];
 if(d.tuition_minor!=null)lines.push(['Tuition',money(d.tuition_minor)]);
 if(Array.isArray(d.extras))for(const x of d.extras)lines.push([x.label,money(x.amount_minor)]);
 lines.push(['Billed',money(d.amount_minor)],['Paid',money(d.paid_minor)],['Outstanding',money(d.outstanding_minor)]);
 if(bankSlip&&d.bank)lines.push(['Bank',d.bank.bank_name],['Account holder',d.bank.recipient_name],
  [preset.account,d.bank.account],[preset.routing,d.bank.routing],['SWIFT / BIC',d.bank.swift],['Bank instructions',d.bank.instructions]);
 return {title:bankSlip?preset.title:'Fee invoice',lines:lines.filter(([,value])=>value!=null&&value!=='')};
}
function printDocument(w,d,bankSlip){
 const doc=w.document,model=invoiceLines(d,bankSlip);
 doc.title=model.title+' · '+d.reference;
 const style=el(doc.head,'style',
 'body{font:16px system-ui,sans-serif;max-width:46rem;margin:2.5rem auto;padding:0 1rem;color:#172a25}h1{margin-bottom:.3rem}p{white-space:pre-wrap}dl>div{display:grid;grid-template-columns:minmax(8rem,32%) 1fr;gap:.8rem;padding:.55rem 0;border-top:1px solid #d4ddd9;break-inside:avoid}dt{font-weight:600}dd{margin:0;white-space:pre-wrap;overflow-wrap:anywhere}footer{margin-top:1.2rem}button{padding:.6rem .9rem}@media print{button{display:none}body{margin:0}h1{break-after:avoid}}');
 const main=el(doc.body,'main');el(main,'h1',model.title);el(main,'h2',d.issuer_name);
 if(d.issuer_address)el(main,'p',d.issuer_address).dir='auto';
 const list=el(main,'dl');for(const [name,value] of model.lines){const row=el(list,'div');el(row,'dt',name).dir='auto';el(row,'dd',String(value)).dir='auto';}
 el(main,'footer',bankSlip?'Use the payment reference above. This slip does not transfer funds or confirm receipt of money.':'This is an invoice, not proof of payment.');
 formButton(main,'Print / Save PDF').addEventListener('click',()=>w.print());
 w.focus();w.print();
}
export async function mountInvoiceDocuments(panel,{invoiceId,call,current,mode='combined'}){
 const show=()=>current()&&panel.isConnected, load=()=>call('schools_fee_invoice_document',{p_invoice_id:invoiceId});
 panel.replaceChildren();if(mode==='combined'){const title=el(panel,'h2','Invoice & payment options');title.tabIndex=-1;title.focus();}
 const status=el(panel,'p','Loading invoice…');status.setAttribute('role','status');
 let invoice;
 try{invoice=await load();if(!show())return;if(invoice?.invoice_id!==invoiceId)throw Error('Invoice unavailable');}
 catch{if(show())status.textContent='Could not load this invoice.';return;}
 const due=Number(invoice.outstanding_minor)>0,paymentAllowed=due&&mode!=='invoice';
 if(mode!=='combined'){
  const model=invoiceLines(invoice,mode==='payment'&&due),ledger=el(panel,'dl');
  ledger.className='student-fees-dialog-lines';
  for(const [name,value] of model.lines){const row=el(ledger,'div');el(row,'dt',name);el(row,'dd',value);}
 }
 status.textContent=paymentAllowed?'Payment is recorded after the school receives it. No money is collected from this page.':!due?'This invoice has no outstanding balance.':'';
 if(paymentAllowed){
  const school=el(panel,'details');el(school,'summary','Pay at school');
  el(school,'p','Contact the finance office to pay in person. Quote the invoice reference '+invoice.reference+'.');
 }
 const bill=mode!=='payment'?formButton(panel,'Print invoice / Save PDF'):null;
 const slip=paymentAllowed&&invoice.bank?formButton(panel,bankPreset(invoice.bank.country).title+' / Save PDF'):null;
 if(!slip&&paymentAllowed)el(panel,'p','No bank details are set up for this invoice’s currency. Contact the school finance office.');
 for(const [button,isBank] of [[bill,false],[slip,true]])button?.addEventListener('click',async()=>{
  if(!show()||button.disabled)return;
  const w=window.open('','_blank');
  if(!w){status.textContent='Allow pop-ups to open the print view.';return;}
  w.opener=null;button.disabled=true;
  try{
   const data=await load();
   if(!show()||data?.invoice_id!==invoiceId||(isBank&&(!data.bank||Number(data.outstanding_minor)<=0))){w.close();if(show())status.textContent='The invoice or payment details changed. Reopen the invoice.';return;}
   printDocument(w,data,isBank);
  }catch{w.close();if(show())status.textContent='Could not prepare the document for printing.';}
  finally{button.disabled=false;}
 });
}
