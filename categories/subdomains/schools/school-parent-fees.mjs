import {formatBillingMoney} from './school-billing-money.mjs?v=1';
import {invoiceLines} from './school-billing-documents.mjs?v=fee-document-dialogs-1';
import {resultCardPDF} from './school-exam-result-card.mjs?v=1';
const size=12;

export function parentBankAvailable(data){
 return Number(data?.outstanding_minor)>0&&typeof data.bank?.account==='string'&&data.bank.account.trim().length>0;
}
function wrap(g,value,width){
 const rows=[];let line='';
 for(const c of String(value??'').replace(/[\u0000-\u001f\u007f]/g,' ')){
  if(line&&g.measureText(line+c).width>width){rows.push(line);line='';}line+=c;
 }
 return [...rows,line];
}
export async function downloadParentFeePdf(data,bank,doc,current){
 if(!current()||(bank&&!parentBankAvailable(data)))return false;
 const w=595,h=842,scale=2,model=invoiceLines(data,bank),images=[];
 const canvas=doc.createElement('canvas');canvas.width=w*scale;canvas.height=h*scale;
 const g=canvas.getContext('2d',{alpha:false});if(!g)throw Error('PDF is unavailable on this device.');
 g.scale(scale,scale);
 let y;
 function start(){
  g.fillStyle='#fff';g.fillRect(0,0,w,h);
  g.fillStyle='#173f4c';g.fillRect(0,0,w,108);
  g.fillStyle='#fff';g.font='bold 25px system-ui';g.fillText(model.title,40,50,w-80);
  g.font='15px system-ui';g.fillText(data.issuer_name||'School',40,78,w-80);
  g.fillStyle='#173f4c';g.font='14px system-ui';y=142;
 }
 async function page(){
  if(!current())return;
  g.fillStyle='#435660';g.font='11px system-ui';g.fillText(bank?'Bank transfer instructions only. This document is not a receipt.':'This invoice is not proof of payment.',40,803,w-80);
  const jpeg=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.94));
  if(!jpeg||jpeg.type!=='image/jpeg')throw Error('Could not create the PDF.');
  if(current())images.push(new Uint8Array(await jpeg.arrayBuffer()));
 }
 start();
 const rows=data.issuer_address?[['School address',data.issuer_address],...model.lines]:model.lines;
 for(const [label,value] of rows){
  if(!current())return false;
  g.font='14px system-ui';
  const values=wrap(g,value,w-88);
  if(y>730){await page();start();}
  g.fillStyle='#173f4c';g.font='bold 11px system-ui';g.fillText(label,40,y,w-80);y+=19;
  g.font='14px system-ui';
  for(const line of values){
   if(y>752){await page();start();}
   g.fillText(line,40,y,w-80);y+=17;
  }
  y+=12;
 }
 await page();if(!current()||!images.length)return false;
 const url=URL.createObjectURL(resultCardPDF(images,w*scale,h*scale));
 const a=doc.createElement('a');a.href=url;
 a.download=(bank?'school-challan-':'school-invoice-')+String(data.reference||'document').replace(/[^a-z0-9-]/gi,'').slice(0,48)+'.pdf';
 try{doc.body.append(a);a.click();return true;}
 finally{a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);}
}

const uuid=v=>typeof v==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(v);
const fmt=(row,key)=>{
 const raw=row[key],n=Number(raw),d=Number(row.minor_digits);
 return raw!=null&&raw!==''&&Number.isSafeInteger(n)&&row.minor_digits!=null&&Number.isInteger(d)&&d>=0&&d<=4&&/^[A-Z]{3}$/.test(row.currency)
  ?formatBillingMoney(n,row.currency,d):'—';
};
const date=(value,month=false)=>{
 const parts=String(value??'').split('-').map(Number);
 if(parts.length!==3||parts.some(n=>!Number.isInteger(n))||parts[0]<1000||parts[0]>9999||parts[1]<1||parts[1]>12||parts[2]<1||parts[2]>31)return '—';
 const d=new Date(Date.UTC(parts[0],parts[1]-1,parts[2]));
 if(d.getUTCMonth()!==parts[1]-1||d.getUTCDate()!==parts[2])return '—';
 return new Intl.DateTimeFormat('en',{timeZone:'UTC',month:'long',year:'numeric',...(month?{}:{day:'numeric'})}).format(d);
};
export function parentFeeStatus(row){
 const due=Number(row.outstanding_minor),paid=Number(row.paid_minor);
 if(row.outstanding_minor==null||row.paid_minor==null||!Number.isSafeInteger(due)||!Number.isSafeInteger(paid))return ['unknown','Status unavailable'];
 return due<=0?['paid','Paid']:paid>0?['part-paid','Part-paid']:['unpaid','Unpaid'];
}
export async function mountParentFees(root,{active,read,readDocument,saveDocument=downloadParentFeePdf}){
 if(!active())return;
 const doc=root.ownerDocument;
 const el=(tag,text='',className='')=>{
  const node=doc.createElement(tag);if(text)node.textContent=text;if(className)node.className=className;return node;
 };
 const button=(label,fn)=>{
  const node=el('button',label,'quiet');node.type='button';node.addEventListener('click',fn);return node;
 };
 const status=el('p','','muted');status.setAttribute('role','status');
 const main=el('div','','student-fees');
 if(!doc.querySelector('link[data-student-fees-style]')){
  const css=doc.createElement('link');css.rel='stylesheet';css.href='./school-student-fees-style.css?v=2';css.dataset.studentFeesStyle='';doc.head.append(css);
 }
 root.replaceChildren(el('h2','Fees & Finance'),status,main);
 const head=el('div'), totals=el('section','','student-fees-summary'), list=el('div','','student-fees-bills'), paging=el('div');
 main.append(head,totals,el('h3','Monthly Billing'),list,paging);
 const select=el('select');const label=el('label','Linked student ');label.append(select);
 const amountList=(row,fields)=>{
  const dl=el('dl','','student-fees-amounts');
  for(const [name,key] of fields){const pair=el('div');pair.append(el('dt',name),el('dd',fmt(row,key)));dl.append(pair);}
  return dl;
 };
 let closeOpen=()=>{};
 async function openDocument(row,studentId,payment,trigger){
  if(!active()||select.value!==studentId||!uuid(row.id)||typeof readDocument!=='function')return;
  closeOpen();
  const dialog=el('dialog','','student-fees-dialog');
  const close=button('Close',()=>dialog.close());
  const stage=el('div','','stack'),message=el('p','Loading invoice…','muted');
  message.setAttribute('role','status');
  dialog.setAttribute('aria-label',payment?'Payment options':'Fee invoice');
  dialog.append(el('h3',payment?'Payment options':'Fee invoice'),close,stage,message);
  const current=()=>active()&&dialog.open&&select.value===studentId;
  const clear=()=>{dialog.remove();if(active()&&select.value===studentId&&trigger.isConnected)trigger.focus();};
  dialog.addEventListener('close',clear,{once:true});
  closeOpen=()=>{if(dialog.open)dialog.close();dialog.remove();};
  root.append(dialog);dialog.showModal();
  const load=async()=>{
   if(!current())throw Error('Invoice view changed.');
   const data=await readDocument(studentId,row.id);
   if(!current()||data?.invoice_id!==row.id||data.student_id!==studentId||!Number.isSafeInteger(Number(data.outstanding_minor))||data.outstanding_minor==null)throw Error('Invoice unavailable.');
   return data;
  };
  function unavailable(){
   trigger.remove();stage.replaceChildren();message.textContent='This invoice has no remaining balance.';
  }
  try{
   const data=await load();
   if(payment&&Number(data.outstanding_minor)<=0){unavailable();return;}
   const bank=payment&&parentBankAvailable(data),lines=el('dl','','student-fees-dialog-lines');
   for(const [name,value] of invoiceLines(data,bank).lines){const pair=el('div');pair.append(el('dt',name),el('dd',String(value)));lines.append(pair);}
   stage.append(lines);
   if(payment){
    message.textContent=bank?'Pay using your own bank app with the listed details and reference. The school updates your balance after confirming receipt.':'No bank transfer is configured for this currency. Contact the school finance office to pay.';
   }else message.textContent='This invoice is not proof of payment.';
   if(!payment||bank){
    const download=button(payment?'Download challan (PDF)':'Download invoice (PDF)',async()=>{
     if(!current()||download.disabled)return;
     download.disabled=true;
     try{
      const fresh=await load();
      if(payment&&Number(fresh.outstanding_minor)<=0){unavailable();return;}
      if(payment&&!parentBankAvailable(fresh)){stage.replaceChildren();message.textContent='Bank transfer is no longer available. Contact the school finance office.';return;}
      if(await saveDocument(fresh,payment,doc,current)&&current())message.textContent=payment?'Challan downloaded. No payment has been made.':'Invoice downloaded.';
     }catch{if(current())message.textContent='Could not download the document. Please try again.';}
     finally{download.disabled=false;}
    });stage.append(download);
   }
  }catch{if(current())message.textContent='Could not open this invoice. Check your linked student and try again.';}
 }
 function paintBill(row,studentId){
  const [state,label]=parentFeeStatus(row), card=el('article','','student-fees-bill'), header=el('header'), title=el('div');
  title.append(el('p',date(row.billing_month,true)),el('h4',row.label||'Monthly school fee'));
  const badge=el('span',label,'student-fees-status');badge.dataset.feeState=state;
  header.append(title,badge);
  card.append(header,amountList(row,[['Total billed','amount_minor'],['Net paid','paid_minor'],['Balance due','outstanding_minor']]),el('p','Due date: '+date(row.due_date),'muted'));
  if(typeof readDocument==='function'&&uuid(row.id)){
   const actions=el('div','','student-fees-actions');
   const invoice=button('Invoice',()=>void openDocument(row,studentId,false,invoice));
   invoice.setAttribute('aria-haspopup','dialog');actions.append(invoice);
   if(Number(row.outstanding_minor)>0){
    const payment=button('Payment options',()=>void openDocument(row,studentId,true,payment));
    payment.setAttribute('aria-haspopup','dialog');actions.append(payment);
   }
   card.append(actions);
  }
  return card;
 }
 let run=0;
 async function load(offset=0){
  const id=select.value, key=++run;
  const current=()=>active()&&key===run&&select.value===id;
  if(!current()||!uuid(id))return;
  if(offset===0){closeOpen();totals.replaceChildren();list.replaceChildren();}
  paging.replaceChildren();status.textContent='Loading fees…';
  try{
   const data=await read(id,offset);if(!current())return;
   if(!Array.isArray(data?.bills)||!Array.isArray(data?.totals)||typeof data.has_more!=='boolean')throw Error();
   if(offset===0){
    if(data.totals.some(row=>!Number.isSafeInteger(Number(row.outstanding_minor))||row.outstanding_minor==null||Number(row.outstanding_minor)<0||fmt(row,'outstanding_minor')==='—'))throw Error();
    const totalRows=data.totals.filter(row=>Number(row.outstanding_minor)>0);
    totals.append(el('h3','Total Due'),...(totalRows.length?totalRows.map(row=>amountList(row,[[row.currency,'outstanding_minor']])):[el('p','No outstanding fees.')]));
    if(!data.bills.length)list.append(el('p','No monthly bills yet.','muted'));
   }
   for(const row of data.bills)list.append(paintBill(row,id));
   if(data.has_more)paging.append(button('Load older bills',()=>void load(offset+size)));
   status.textContent='';
  }catch{
   if(!current())return;
   status.textContent='Fees could not be loaded.';
   paging.append(button('Try again',()=>void load(offset)));
  }
 }
 async function setup(){
  if(!active())return;
  head.replaceChildren();status.textContent='Loading linked students…';
  try{
   const data=await read(null,0);if(!active())return;
   if(!Array.isArray(data?.children))throw Error();
   const children=data.children.filter(x=>uuid(x?.student_id));
   if(!children.length){status.textContent='No verified linked students are available.';main.hidden=true;return;}
   main.hidden=false;
   for(const child of children){
    const option=el('option',child.display_name||'Linked student');option.value=child.student_id;select.append(option);
   }
   head.append(label);await load();
  }catch{
   if(active()){status.textContent='Linked students could not be loaded.';head.append(button('Try again',()=>void setup()));}
  }
 }
 select.addEventListener('change',()=>void load());
 await setup();
}
