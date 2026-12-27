(() => {
'use strict';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=new Intl.NumberFormat('en-GB',{style:'currency',currency:'GBP'});
const london=new Intl.DateTimeFormat('en-GB',{dateStyle:'medium',timeStyle:'short',timeZone:'Europe/London'});
const statusNames={completed:'Completed',cancelled:'Cancelled',noshow:'No-show',no_show:'No-show',waiting:'Waiting',called:'Called',serving:'Serving'};
const closed=b=>['completed','cancelled','no_show','noshow'].includes(b?.status);
const key=b=>String(b.ticket_number??b.number??'');
const payment=v=>v==='paid'?'Paid':v==='unpaid'?'Unpaid':'Not recorded';
function badge(v){return '<span class="bb-pay bb-pay-'+(v==='paid'||v==='unpaid'?v:'unknown')+'">'+payment(v)+'</span>';}
function select(b){
 const v=b.payment_status;
 return '<select class="bb-payment-select" aria-label="Payment status for B'+esc(key(b).padStart(3,'0'))+'" data-bb-payment="'+esc(key(b))+'">'+
 (v!=='paid'&&v!=='unpaid'?'<option value="" disabled selected>Not recorded</option>':'')+
 '<option value="unpaid" '+(v==='unpaid'?'selected':'')+'>Unpaid</option><option value="paid" '+(v==='paid'?'selected':'')+'>Paid</option></select>';
}
function button(b){return '<button type="button" class="bb-print" data-bb-print="'+esc(key(b))+'">Print Bill</button>';}
const billCss=`
*{box-sizing:border-box}html{background:#f3f5ee;color:#1e261e}body{font:15px/1.45 system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;margin:0}
.ticket-wrap{max-width:680px;margin:auto;padding:28px 20px 44px}.preview-tools{display:flex;justify-content:space-between;align-items:center;gap:10px;margin:0 0 12px;color:#48574b;font-size:13px}
#printCopy{border:1px solid #3c5536;color:#fff;background:#354b2f;border-radius:9px;padding:8px 14px;min-height:44px;font:inherit;font-weight:700;cursor:pointer}
#printCopy:focus-visible{outline:2px solid #354b2f;outline-offset:3px}.sheet{background:#fff;border:1px solid #dce5d8;border-radius:16px;box-shadow:0 14px 32px #26342114;padding:28px;overflow-wrap:anywhere}
.brandline{display:flex;align-items:center;justify-content:space-between;align-items:flex-start;gap:12px;padding-bottom:14px;border-bottom:2px solid #385436}
.brand{font:700 clamp(24px,5vw,34px)/1.1 Georgia,serif;margin:0}.bookref{font:700 13px/1.3 system-ui,sans-serif;text-align:right;white-space:nowrap;padding-top:4px;font-variant-numeric:tabular-nums}
.overline{color:#40543e;font-size:10px;font-weight:750;letter-spacing:.12em;text-transform:uppercase;margin:0 0 4px}.title{margin:17px 0 8px;font-weight:750;font-size:21px;line-height:1.2}
.details{margin:0 0 18px;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0 16px}.details div{padding:8px 0;border-bottom:1px solid #e4e9e1}
dt{font-size:11px;font-weight:700;color:#4b5a4d;text-transform:uppercase;letter-spacing:.05em}dd{margin:3px 0 0;font-weight:650;line-height:1.3}
table{border-collapse:collapse;width:100%;text-align:left}.services th,.services td{padding:9px 0}.services thead th{font-size:11px;letter-spacing:.05em;text-transform:uppercase;border-bottom:1px solid #a6b4a3;color:#40543e}
.services tbody td{border-bottom:1px solid #e4e9e1}.amount-row{display:flex;justify-content:space-between;align-items:baseline;gap:8px;border-top:2px solid #385436;margin-top:18px;padding-top:11px;font-weight:750}
.amount{font:700 26px/1.15 Georgia,serif;white-space:nowrap;font-variant-numeric:tabular-nums}.missing{font:650 14px/1.2 system-ui,sans-serif;white-space:normal;text-align:right}
.payment-line{display:flex;justify-content:space-between;align-items:baseline;gap:8px;margin-top:9px}.payment-tag{border:1px solid #879783;border-radius:999px;font-size:12px;line-height:1.2;font-weight:750;padding:3px 8px;text-align:center}
.paid{background:#eaf3e6;color:#204328}.unpaid{background:#fff7e4;color:#624918}.unknown{background:#f1f3ed;color:#465044}
.footer-note{color:#465044;font-size:12px;line-height:1.4;margin:11px 0 0}.discount{margin:7px 0 0;color:#465044;font-size:12px}
@media screen and (max-width:420px){.ticket-wrap{padding:14px 11px 22px}.sheet{padding:16px}.brandline{gap:7px}.title{margin-top:13px}.details{gap:0 10px}.amount{font-size:23px}}
@page{margin:8mm}
@media print{
 html,body{background:white;color:#111}body{font-size:11pt}.ticket-wrap{max-width:155mm;margin:auto;padding:0}.preview-tools{display:none!important}
 .sheet{box-shadow:none;border:0;border-radius:0;padding:0}.brandline{border-bottom-color:#111}.brand{font-size:25pt}.services tr,.details div,.amount-row,.payment-line{break-inside:avoid}
 .brandline,.title{break-after:avoid-page}.amount-row{border-color:#111}.payment-tag{color:#111;background:white;border-color:#555}
 .footer-note,.discount,dt,.overline,.services thead th{color:#242424}
}
@media print and (max-width:108mm){
 @page{margin:4mm}
 body{font-size:9.5pt}.brand{font-size:17pt}.bookref{font-size:9pt}.title{font-size:13pt;margin-top:10px}.brandline{padding-bottom:8px}.details{margin-bottom:10px;gap:0 7px}.details div{padding:6px 0}
 dt,.overline,.services thead th{font-size:7.5pt}.amount{font-size:15pt}.amount-row{margin-top:11px}.payment-tag,.footer-note,.discount{font-size:8pt}
}
@media print and (max-width:70mm){
 @page{margin:3mm}
 body{font-size:9pt;line-height:1.28}.brandline{gap:6px;padding-bottom:6px}.brand{font-size:15pt}.bookref{font-size:8.5pt;white-space:normal}
 .title{margin:8px 0 4px}.details{display:block;margin:0 0 7px}.details div{display:grid;grid-template-columns:14mm minmax(0,1fr);align-items:baseline;gap:3px;padding:4px 0}
 dt,.overline{letter-spacing:0;font-size:7pt}dd{margin:0}.services th,.services td{padding:6px 0}.services thead th{font-size:7pt;letter-spacing:0}
 .amount-row{margin-top:8px;padding-top:6px}.amount{font-size:14pt}.payment-line{margin-top:5px}.footer-note{margin-top:7px}
}
`;
function print(b,shopName,options={}){
 const tab=window.open('','_blank','width=680,height=760');
 if(!tab)throw Error('Allow pop-ups to open the printable bill.');
 const raw=key(b),ticket=raw?'B'+raw.padStart(3,'0'):'Not recorded';
 const value=b.total_price_pence??(Number.isFinite(b.totalPrice)?Math.round(b.totalPrice*100):null);
 const hasTotal=value!==null&&value!==''&&Number.isFinite(Number(value));
 const total=hasTotal?money.format(Number(value)/100):'Not recorded';
 const dateLabel=v=>{if(v===undefined||v===null||v==='')return '';const d=new Date(v);return Number.isNaN(d.getTime())?'':london.format(d);};
 const booked=dateLabel(b.created_at??b.createdAt);
 const ended=dateLabel(b.history_at??b.completed_at??b.completedAt);
 const customer=b.customer_name||b.name;
 const barber=b.barber_name||b.barber;
 const serviceSummary=b.service_summary||b.serviceSummary||'Service details not recorded';
 const name=shopName||'Barberz';
 const pay=b.payment_status,payKey=pay==='paid'||pay==='unpaid'?pay:'unknown';
 const isCancelled=['cancelled','noshow','no_show'].includes(b.status);
 const status=Object.hasOwn(statusNames,b.status)?statusNames[b.status]:'Not recorded';
 const discount=Number(b.loyalty_discount_pence??b.loyaltyDiscountPence);
 const detail=(label,value)=>value?'<div><dt>'+esc(label)+'</dt><dd>'+esc(value)+'</dd></div>':'';
 const bookingTime=booked?detail('Booked · UK time',booked):(!ended?detail('Booking date','Not recorded'):'');
 const endTime=ended&&(ended!==booked||!booked)?detail(b.status==='completed'?'Completed · UK time':'Recorded · UK time',ended):'';
 const note=isCancelled?'This visit did not take place. The booking total is not proof of a charge.':pay==='paid'?'Payment is marked paid in the shop’s records.':'This bill is not confirmation of payment.';
 tab.opener=null;
 tab.document.open();
 tab.document.write('<!doctype html><html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Booking bill · '+esc(ticket)+' · '+esc(name)+'</title><style>'+billCss+'</style></head><body><main class="ticket-wrap"><div class="preview-tools"><span>Print preview</span><button id="printCopy" type="button">Print bill</button></div><article class="sheet" aria-labelledby="billHeading"><header class="brandline"><div><p class="overline">Barbershop</p><p class="brand">'+esc(name)+'</p></div><div class="bookref"><p class="overline">Ticket</p>'+esc(ticket)+'</div></header><h1 id="billHeading" class="title">Booking bill</h1><dl class="details">'+bookingTime+endTime+
  detail('Customer',customer)+detail('Barber',barber||'Not recorded')+detail('Booking status',status)+'</dl><table class="services" aria-label="Booked services"><thead><tr><th scope="col">Booked services</th></tr></thead><tbody><tr><td>'+esc(serviceSummary)+'</td></tr></tbody></table><div class="amount-row"><span>Booking total</span><strong class="amount'+(hasTotal?'':' missing')+'">'+esc(total)+'</strong></div>'+
  (Number.isFinite(discount)&&discount>0?'<p class="discount">Includes a loyalty discount of '+esc(money.format(discount/100))+'.</p>':'')+'<div class="payment-line"><span>Payment status</span><strong class="payment-tag '+payKey+'">'+payment(pay)+'</strong></div><p class="footer-note">'+esc(note)+'</p></article></main></body></html>');
 tab.document.close();
 tab.document.getElementById('printCopy').addEventListener('click',()=>tab.print());
 tab.focus();
 if(options.autoPrint!==false)setTimeout(()=>{if(!tab.closed)tab.print();},180);
 return tab;
}
function bind(container,options){
 if(!container)return;
 const report=e=>options.notice?.(e);
 container.addEventListener('click',e=>{
  const control=e.target.closest('[data-bb-print]');
  if(!control)return;
  const record=options.get(control.dataset.bbPrint);
  if(record){try{print(record,options.shop?.());}catch(err){report(err.message);}}
 });
 if(!options.save)return;
 container.addEventListener('change',async e=>{
  const control=e.target.closest('[data-bb-payment]');
  if(!control)return;
  const record=options.get(control.dataset.bbPayment);
  if(!record||!closed(record))return;
  const previous=record.payment_status||null,next=control.value;
  if(next===previous)return;
  control.disabled=true;
  try{const status=await options.save(record,next,previous);record.payment_status=status;report('Payment status saved: '+payment(status)+'.');options.changed?.();}
  catch(err){control.value=previous||'';report(err.message||'Could not save payment status.');}
  finally{control.disabled=false;}
 });
}
async function record(db,shop,b,next,previous){
 const {data,error}=await db.rpc('record_barberz_booking_payment',{target_shop:shop,target_ticket:Number(key(b)),expected_status:previous,new_status:next});
 if(error)throw error;
 if(data!==next)throw Error('The payment update could not be confirmed.');
 return data;
}
window.BarberzBills=Object.freeze({closed,key,payment,badge,select,button,print,bind,record});
})();
