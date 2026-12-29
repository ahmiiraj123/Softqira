import {parseStatement as parseCsv} from './school-bank-match.mjs?v=2';
const parseStatement=(source,delimiter)=>{try{return parseCsv(source,delimiter);}catch(e){throw Error(e.message.replace('credits','time records'));}};

const fields={staff:'Staff account email or UUID',start:'Clock-in timestamp',end:'Clock-out timestamp'};
const key=s=>s.trim().toLowerCase();
function timestamp(value){
 const m=String(value??'').trim().match(/^(20\d\d)-(\d\d)-(\d\d)[T ](\d\d):(\d\d)(?::(\d\d)(\.\d{1,3})?)?(Z|[+-]\d\d:\d\d)$/);
 if(!m)return null;
 const [,y,mo,d,h,mi,s='00',ms='',zone]=m;
 const check=new Date(Date.UTC(+y,+mo-1,+d));
 if(check.getUTCFullYear()!==+y||check.getUTCMonth()!==+mo-1||check.getUTCDate()!==+d||+h>23||+mi>59||+s>59)return null;
 const parsed=new Date(`${y}-${mo}-${d}T${h}:${mi}:${s}${ms}${zone}`);
 return Number.isFinite(+parsed)?parsed.toISOString():null;
}
export function prepareStaffTimeRows(csv,mapping){
 const {header,lines}=parseStatement(csv,mapping.delimiter);
 const named=Object.keys(fields).map(k=>key(String(mapping[k]??'')));
 if(new Set(named).size!==named.length||named.includes(''))throw Error('Choose distinct columns for the staff account, clock-in and clock-out.');
 const indexes=named.map((value,i)=>{
  const list=header.map((h,at)=>key(h)===value?at:-1).filter(at=>at>=0);
  if(list.length!==1)throw Error('Missing or repeated header: '+mapping[Object.keys(fields)[i]]);
  return list[0];
 });
 return lines.map((line,i)=>{
  const row=i+1;
  if(line.length!==header.length)return {row,error:'Incorrect number of columns'};
  const [staff,a,b]=indexes.map(at=>line[at].trim()),start=timestamp(a),end=timestamp(b);
  if(!staff||staff.length>254||!start||!end||start>=end)return {row,error:'Needs a staff identifier and valid start/end with a UTC offset'};
  return {row,input:{row,staff,start,end}};
 });
}
const resultNames={ready:'Ready to import',duplicate:'Already recorded or repeated',overlap:'Overlaps a time record',unmatched:'No matching active staff account',invalid:'Invalid timing',self:'Another manager must import your own time',imported:'Imported',changed:'Staff account changed since preview'};
export function mountStaffTimeImport(root,{call,active,onImported}){
 const doc=root.ownerDocument;
 const el=(tag,label)=>{const e=doc.createElement(tag);if(label)e.textContent=label;return e;};
 const button=(label,fn)=>{const b=el('button',label);b.type='button';b.addEventListener('click',fn);return b;};
 const add=(parent,label,e)=>{const l=el('label',label);l.append(e);parent.append(l);return e;};
 const option=(s,value,label)=>{const o=el('option',label);o.value=value;s.append(o);};
 const settings=el('div');settings.className='form-grid';
 const feedback=el('p','Loading saved column mapping…');feedback.setAttribute('role','status');
 const results=el('div');const file=add(settings,'Staff time CSV',el('input'));file.type='file';file.accept='.csv,.tsv,text/csv,text/tab-separated-values';
 const separator=add(settings,'Separator',el('select'));for(const [v,l] of [['comma','Comma'],['semicolon','Semicolon'],['tab','Tab']])option(separator,v,l);
 const selectors=Object.fromEntries(Object.entries(fields).map(([k,n])=>[k,add(settings,n,el('select'))]));
 const confirm=el('input');confirm.type='checkbox';const confirmation=el('label',' I checked these completed sessions. Record them without changing payroll.');confirmation.prepend(confirm);confirm.value='confirmed';
 const actions=el('div');actions.className='row';
 let stored={},content='',preview=null,serial=0,busy=true;
 const read=()=>({delimiter:separator.value,...Object.fromEntries(Object.entries(selectors).map(([k,e])=>[k,e.value]))});
 const sync=()=>{save.disabled=review.disabled=busy||!content;post.disabled=busy||!confirm.checked||!preview?.length;};
 const clear=()=>{serial++;preview=null;confirm.checked=false;results.replaceChildren();sync();};
 function populate(next=stored){
  const {header}=parseStatement(content,separator.value);
  for(const [k,s] of Object.entries(selectors)){
   s.replaceChildren();option(s,'','Choose a column');
   for(const h of [...new Set(header.filter(Boolean))])option(s,h,h);
   s.value=header.includes(next[k])?next[k]:'';
  }
 }
 function table(rows){
  const scroller=el('div');scroller.style.overflowX='auto';
  const t=el('table'),head=el('thead'),tr=el('tr');for(const title of ['Data row','Staff','Result']){const th=el('th',title);th.scope='col';tr.append(th);}
  head.append(tr);t.append(head);
  const body=el('tbody');for(const r of rows){const tr=el('tr');for(const v of [r.row,r.employee_name??'—',r.error??resultNames[r.status]??'Needs review'])tr.append(el('td',String(v)));body.append(tr);}
  t.append(body);scroller.append(t);results.replaceChildren(scroller);
 }
 function begin(){busy=true;file.disabled=separator.disabled=true;for(const s of Object.values(selectors))s.disabled=true;sync();}
 function end(){busy=false;file.disabled=separator.disabled=false;for(const s of Object.values(selectors))s.disabled=false;sync();}
 const save=button('Save column mapping',async()=>{
  if(busy||!active())return;
  let next;try{next=read();prepareStaffTimeRows(content,next);}catch(e){feedback.textContent=e.message;return;}
  begin();try{stored=await call('schools_staff_time_import_format',{p_fields:next});if(active())feedback.textContent='Column mapping saved.';}
  catch{if(active())feedback.textContent='Could not save mapping.';}finally{if(active())end();}
 });
 const review=button('Preview staff time',async()=>{
  if(busy||!active())return;clear();const ticket=serial;
  let rows;try{rows=prepareStaffTimeRows(content,read());}catch(e){feedback.textContent=e.message;return;}
  begin();
  try{
   const valid=rows.filter(r=>r.input), output=valid.length?await call('schools_import_staff_time',{p_rows:valid.map(r=>r.input),p_confirm:false}):[];
   if(!active()||ticket!==serial)return;
   const decisions=new Map(output.map(r=>[valid[r.index-1]?.row,r]));
   preview=valid.flatMap(r=>{const decision=decisions.get(r.row);return decision?.status==='ready'?[{...r.input,employee:decision.employee}]:[];});
   table(rows.map(r=>({...r,...decisions.get(r.row)})));feedback.textContent=preview.length+' row(s) ready. Nothing has been saved.';
  }catch{if(active())feedback.textContent='Could not preview these records.';}
  finally{if(active())end();}
 });
 const post=button('Import reviewed timings',async()=>{
  if(busy||!active()||!confirm.checked||!preview?.length)return;
  const selected=preview;begin();
  try{
   const output=await call('schools_import_staff_time',{p_rows:selected,p_confirm:true});if(!active())return;
   preview=null;confirm.checked=false;
   table(output.map(r=>({...r,row:selected[r.index-1]?.row??r.index})));
   const count=output.filter(r=>r.status==='imported').length;
   feedback.textContent=count+' work session(s) imported. Payroll was not changed.';
   if(count)onImported?.();
  }catch{if(active()){preview=null;confirm.checked=false;feedback.textContent='Import not confirmed. Preview again before retrying; existing records will not be duplicated.';}}
  finally{if(active())end();}
 });
 file.addEventListener('change',async()=>{
  if(busy)return;
  content='';clear();const ticket=serial,s=file.files?.[0];if(!s)return;
  if(s.size>250000){feedback.textContent='Choose a CSV under 250 KB.';return;}
  begin();try{const text=await s.text();if(!active()||ticket!==serial)return;content=text;populate();feedback.textContent='Choose the three columns, then preview.';}
  catch(e){if(active())feedback.textContent=e.message;}finally{if(active())end();}
 });
 separator.addEventListener('change',()=>{clear();if(!content)return;try{populate(read());feedback.textContent='Choose or review the columns.';}catch(e){feedback.textContent=e.message;}});
 for(const s of Object.values(selectors))s.addEventListener('change',clear);
 confirm.addEventListener('change',sync);
 actions.append(save,review,post);
 root.append(el('h2','Import staff timings'),el('p','Upload a CSV with a staff account email or UUID plus clock-in and clock-out timestamps. Use ISO timestamps with an offset, for example 2026-06-10T09:30:00+05:00. Preview matches before recording; the CSV file itself is not retained.'),settings,feedback,confirmation,actions,results);
 begin();
 void call('schools_staff_time_import_format',{p_fields:null}).then(m=>{if(active()){stored=m??{};separator.value=stored.delimiter??'comma';feedback.textContent='Choose a CSV to begin.';}}).catch(()=>{if(active())feedback.textContent='Saved mapping unavailable.';}).finally(()=>{if(active())end();});
}
