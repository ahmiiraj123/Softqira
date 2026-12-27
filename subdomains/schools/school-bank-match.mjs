import {chargeUnits, formatBillingMoney} from './school-billing-money.mjs?v=1';

export function parseStatement(source,delimiter='comma'){
 const separator={comma:',',semicolon:';',tab:'\t'}[delimiter];
 if(!separator)throw Error('Choose a supported CSV delimiter.');
 if(typeof source!=='string'||source.length>250000)throw Error('Choose a CSV under 250 KB.');
 const data=source.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n');
 const lines=[];let row=[], field='', state=0;
 const cell=()=>{row.push(field);field='';state=0;};
 const line=()=>{cell();if(row.some(x=>x.trim()))lines.push(row);row=[];if(lines.length>101)throw Error('Use up to 100 credits per file.');};
 for(let i=0;i<data.length;i++){
  const c=data[i];
  if(state===1){
   if(c==='"'&&data[i+1]==='"'){field+='"';i++;}
   else if(c==='"')state=2;
   else field+=c;
  }else if(c===separator)cell();
  else if(c==='\n')line();
  else if(c==='"'&&!field&&!state)state=1;
  else if(c==='"'||state===2)throw Error('Malformed CSV.');
  else field+=c;
 }
 if(state===1)throw Error('Malformed CSV.');
 line();
 const header=lines.shift()?.map(c=>c.trim())??[];
 if(header.length>80||header.some(h=>h.length>120))throw Error('Use up to 80 columns with short headings.');
 if(!lines.length)throw Error('The CSV contains no credits.');
 return {header,lines};
}
const normal=s=>s.trim().toLowerCase();
const normalizeCredit=s=>/^[-+]?\d{1,3}(,\d{3})+(\.\d+)?$/.test(s)?s.replaceAll(',',''):s;
export function statementRows(source,mapping=null){
 const {header,lines}=parseStatement(source,mapping?.delimiter);
 const fields=mapping?['reference','amount','currency','transaction','name','date','direction']:['reference','amount','currency'];
 const required=mapping?['reference','amount','transaction',...(mapping.fixedCurrency?[]:['currency'])]:fields;
 const labels=mapping??{reference:'reference',amount:'amount',currency:'currency'};
 const nonempty=fields.map(k=>labels[k]).filter(Boolean).map(normal);
 if(new Set(nonempty).size!==nonempty.length)throw Error('Choose distinct columns for each field.');
 if(required.some(k=>!labels[k]))throw Error('Select the reference, credit amount, transaction ID and currency.');
 if(mapping?.direction&&!mapping.creditValue?.trim())throw Error('Enter the bank’s credit marker, such as CR.');
 const cols={};
 for(const k of fields){
  if(!labels[k])continue;
  const title=normal(labels[k]);
  const matches=header.map((h,i)=>normal(h)===title?i:-1).filter(i=>i>=0);
  if(matches.length!==1)throw Error(mapping?'Column missing or ambiguous: '+labels[k]:'Required CSV columns: reference, amount, currency.');
  cols[k]=matches[0];
 }
 return lines.map((row,i)=>{
  if(row.length!==header.length)throw Error('CSV row '+(i+2)+' has the wrong number of columns.');
  const read=k=>(row[cols[k]]??'').trim();
  const refs=[...new Set(read('reference').toUpperCase().match(/\bSCH\d{15}\b/g)??[])];
  const amount=normalizeCredit(read('amount'));
  const mapped={row:i+2,reference:refs.length===1?refs[0]:null,ambiguous:refs.length>1,amount:amount.length<=24?amount:'',currency:(labels.fixedCurrency||read('currency')).toUpperCase().slice(0,8)};
  if(mapping)Object.assign(mapped,{transaction:read('transaction').length<=120?read('transaction'):'',name:read('name').slice(0,140),date:read('date').slice(0,40),
   debit:amount.startsWith('-')||Boolean(mapping.direction&&normal(read('direction'))!==normal(mapping.creditValue))});
  return mapped;
 });
}

export function matchStatement(rows,invoices){
 const byRef=new Map(invoices.map(i=>[i.reference,i])), counts=new Map();
 const key=r=>JSON.stringify([r.reference,r.currency,r.amount.replace(/^(?:0+)(?=\d)/,'').replace(/(\.\d*?)0+$/,'$1').replace(/\.$/,'')]);
 for(const r of rows)counts.set(key(r),(counts.get(key(r))??0)+1);
 return rows.map(r=>{
  const i=byRef.get(r.reference);
  const minor=i&&chargeUnits(r.amount,i.currency,false,Number(i.minor_digits));
  const balance=Number(i?.outstanding_minor);
  const status=r.ambiguous?'Multiple references':!r.reference?'No challan reference':!i?'Invoice not found':
   i.currency!==r.currency?'Currency mismatch':minor==null?'Invalid credit amount':
   counts.get(key(r))>1?'Possible duplicate':balance<=0?'No balance due':
   minor>balance?'Exceeds balance':minor===balance?'Full balance':'Part payment';
  return {...r,status,balance:i?formatBillingMoney(balance,i.currency,Number(i.minor_digits)):'—'};
 });
}

export function mountBankConnection(section,{call,current,currency}){
 const el=(p,t,s='')=>{const e=p.ownerDocument.createElement(t);e.textContent=s;p.append(e);return e;};
 const button=(p,label)=>{const b=el(p,'button',label);b.type='button';return b;};
 const dialog=el(section,'dialog');dialog.className='school-statement-dialog';dialog.setAttribute('aria-label','Import bank statement');
 const open=button(section,'Import bank statement');open.className='action';
 el(dialog,'h3','Import bank statement');
 el(dialog,'p','Use a CSV from the school’s bank. This is an upload, not a live bank connection.');
 const status=el(dialog,'p');status.setAttribute('role','status');
 const setup=el(dialog,'section');el(setup,'h4','1. Upload and map columns');
 const grid=el(setup,'div');grid.className='form-grid';
 const field=(label,type='text')=>{const n=el(el(grid,'label',label),'input');n.type=type;return n;};
 const select=(label,opts)=>{const s=el(el(grid,'label',label),'select');for(const [value,name] of opts){const o=el(s,'option',name);o.value=value;}return s;};
 const file=field('Bank statement CSV','file');file.accept='.csv,text/csv';
 const delimiter=select('File separator',[['comma','Comma'],['semicolon','Semicolon'],['tab','Tab']]);
 const fields={reference:'Challan reference',amount:'Credit amount',transaction:'Unique bank transaction ID',currency:'Currency in file (optional)',name:'Payer name (optional)',date:'Transaction date (optional)',direction:'Credit/debit indicator (optional)'};
 const controls={};for(const [k,label] of Object.entries(fields))controls[k]=select(label,[['','Choose a column']]);
 const creditValue=field('Credit indicator value, e.g. CR');creditValue.maxLength=30;
 const fixedCurrency=field('Account currency if CSV has none');fixedCurrency.maxLength=3;fixedCurrency.value=currency??'';
 el(setup,'p','Use a credit-only column or map a credit/debit indicator. A stable bank transaction ID is required so repeat uploads cannot double-count.');
 const save=button(setup,'Save column mapping');
 const preview=button(setup,'Preview matches');preview.className='action';
 const report=el(dialog,'section');el(report,'h4','2. Review and record credits');
 const output=el(report,'div');output.style.overflowX='auto';
 const label=el(report,'label',' I verified these are posted credits from the school’s bank and have not already recorded them manually.');
 const confirmed=el(label,'input');confirmed.type='checkbox';label.prepend(confirmed);label.hidden=true;
 const post=button(report,'Record matched credits');post.className='action';post.hidden=true;post.disabled=true;
 const close=button(dialog,'Close');
 const clear=()=>{seq++;pending=[];output.replaceChildren();confirmed.checked=false;label.hidden=post.hidden=true;post.disabled=true;};
 let seq=0,busy=false,csv='',pending=[];
 section.addEventListener('billing-currency',e=>{currency=e.detail;});
 const active=n=>n===seq&&current()&&dialog.open;
 const setting=()=>({delimiter:delimiter.value,fixedCurrency:controls.currency.value?'':fixedCurrency.value.trim().toUpperCase(),
  creditValue:creditValue.value.trim(),...Object.fromEntries(Object.entries(controls).map(([k,c])=>[k,c.value]))});
 const populate=(header,m={})=>{
  const headers=[...new Set(header.filter(Boolean))];
  for(const [k,c] of Object.entries(controls)){
   const selected=m[k]??c.value;
   c.replaceChildren();const first=el(c,'option','Choose a column');first.value='';
   for(const h of headers){const o=el(c,'option',h);o.value=h;}
   c.value=headers.includes(selected)?selected:headers.find(h=>normal(h)===k)??'';
  }
 };
 let stored={};
 open.addEventListener('click',async()=>{
  if(!current()||dialog.open)return;dialog.showModal();const n=++seq;lockUI(true);status.textContent='Loading saved mapping…';
  try{
   stored=await call('schools_bank_csv_mapping',{p_mapping:null})??{};
   if(!active(n))return;
   delimiter.value=stored.delimiter||'comma';fixedCurrency.value=stored.fixedCurrency||currency||'';creditValue.value=stored.creditValue||'';
   status.textContent='Choose the bank CSV.';
  }catch{if(active(n))status.textContent='Saved mapping unavailable. Reopen this panel and try again.';}
  finally{if(active(n))lockUI(false);}
 });
 close.addEventListener('click',()=>dialog.close());
 dialog.addEventListener('close',()=>{clear();file.value='';csv='';lockUI(false);populate([]);status.textContent='';});
 const read=async()=>{
  clear();const n=seq;const f=file.files[0];csv='';
  if(!f||f.size>250000){status.textContent='Choose a CSV under 250 KB.';return;}
  try{const data=await f.text();if(!active(n))return;const {header}=parseStatement(data,delimiter.value);csv=data;populate(header,stored);status.textContent='Columns loaded. Check the mapping before previewing.';}
  catch(e){if(active(n))status.textContent=e.message;}
 };
 file.addEventListener('change',()=>void read());
 delimiter.addEventListener('change',()=>void read());
 for(const c of [...Object.values(controls),creditValue,fixedCurrency])c.addEventListener('change',()=>{clear();status.textContent='Mapping changed. Run preview again.';});
 confirmed.addEventListener('change',()=>{post.disabled=busy||!confirmed.checked||!pending.length;});
 const bodyRows=rows=>rows.filter(r=>!r.debit&&!r.ambiguous&&r.reference&&r.amount&&r.transaction)
  .map(r=>({row:r.row,reference:r.reference,amount:r.amount,currency:r.currency,transaction:r.transaction}));
 const render=(rows,out)=>{
  output.replaceChildren();
  const t=el(output,'table'),h=el(el(t,'thead'),'tr'),b=el(t,'tbody'),results=new Map(out.map(r=>[r.row,r]));
  for(const v of ['Row','Payer / date','Challan','Credit','Result'])el(h,'th',v).scope='col';
  for(const r of rows){const o=results.get(r.row),tr=el(b,'tr');
   for(const v of [r.row,[r.name,r.date].filter(Boolean).join(' / ')||'—',r.reference??'—',r.currency+' '+r.amount,
    o?.status??(r.debit?'Not a credit':r.ambiguous?'Multiple challan references':!r.reference?'No challan reference':!r.transaction?'Missing bank transaction ID':'Needs review')])el(tr,'td',String(v));
  }
 };
 const validate=()=>{if(!csv)throw Error('Choose a CSV first.');return statementRows(csv,setting());};
 const lockUI=locked=>{busy=locked;save.disabled=preview.disabled=file.disabled=delimiter.disabled=locked;
  for(const c of [...Object.values(controls),creditValue,fixedCurrency])c.disabled=locked;
 };
 save.addEventListener('click',async()=>{
  if(busy)return;try{validate();}catch(e){status.textContent=e.message;return;}
  const n=seq,m=setting();lockUI(true);
  try{stored=await call('schools_bank_csv_mapping',{p_mapping:m});if(active(n))status.textContent='Column mapping saved for this school.';}
  catch{if(active(n))status.textContent='Could not save the mapping. Check your currency and owner verification.';}
  finally{if(active(n))lockUI(false);}
 });
 preview.addEventListener('click',async()=>{
  if(busy)return;clear();const n=seq;let rows;
  try{rows=validate();}catch(e){status.textContent=e.message;return;}
  lockUI(true);status.textContent='Matching credits…';
  try{
   const items=bodyRows(rows);
   const out=items.length?await call('schools_reconcile_bank_csv',{p_rows:items,p_post:false}):[];
   if(!active(n))return;
   const byRow=new Map(items.map(r=>[r.row,r]));
   pending=out.filter(r=>r.status==='Will be Paid'||r.status==='Will be Part-paid').map(r=>({...byRow.get(r.row),expected:r.before}));
   render(rows,out);
   label.hidden=post.hidden=pending.length===0;
   status.textContent=pending.length+' matched credits ready to record. No payments recorded yet.';
  }catch{if(active(n))status.textContent='Could not match credits. Verify your owner login and try again.';}
  finally{if(active(n))lockUI(false);}
 });
 post.addEventListener('click',async()=>{
  if(!confirmed.checked||!pending.length||busy)return;
  const n=seq,items=pending;lockUI(true);close.disabled=post.disabled=true;status.textContent='Recording verified bank credits…';
  try{
   const out=await call('schools_reconcile_bank_csv',{p_rows:items,p_post:true});if(!active(n))return;
   const results=new Map(out.map(r=>[r.row,r]));
   for(const tr of output.querySelectorAll('tbody tr')){
    const r=results.get(Number(tr.firstChild.textContent));if(r)tr.lastChild.textContent=r.status;
   }
   const count=out.filter(r=>r.status==='Paid'||r.status==='Part-paid').length;
   pending=[];confirmed.checked=false;post.hidden=label.hidden=true;status.textContent=count+' bank credits recorded. Rows needing review were not recorded.';
  }catch{if(active(n)){status.textContent='The result was not confirmed. Preview again before retrying; duplicate transaction IDs cannot be posted twice.';pending=[];post.hidden=label.hidden=true;}}
  finally{if(active(n)){lockUI(false);close.disabled=false;}}
 });
 dialog.addEventListener('cancel',e=>{if(busy)e.preventDefault();});
}
