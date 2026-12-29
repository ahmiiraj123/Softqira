const opaque=/^[0-9a-f]{64}$/;
const safeText=x=>typeof x==='string'?x.trim().slice(0,220):'';
export function resultToken(fragment){
 if(typeof fragment!=='string'||fragment.length>90)return null;
 return /^#result-proof=([0-9a-f]{64})$/.exec(fragment)?.[1]??null;
}
export function privateResultProofLink(token){return opaque.test(token??'')?'/app#result-proof='+token:null;}
export function resultReleaseLabel(value){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(value??''))return 'Not available';
 const date=new Date(value+'T00:00:00Z');
 if(!Number.isFinite(+date)||date.toISOString().slice(0,10)!==value)return 'Not available';
 return new Intl.DateTimeFormat('en-GB',{day:'2-digit',month:'short',year:'numeric',timeZone:'UTC'}).format(date);
}
export function publicResultProof(value,now=Date.now()){
 if(value?.verified!==true)return null;
 const school=safeText(value.school_name),exam=safeText(value.exam_name),reference=safeText(value.reference),issuedAt=safeText(value.issued_at);
 if(!school||!exam||!reference||!Number.isFinite(Date.parse(issuedAt)))return null;
 const proof={school,exam,reference,issuedAt};
 if(typeof value.result_released_on==='string'&&resultReleaseLabel(value.result_released_on)!=='Not available')proof.resultReleasedOn=value.result_released_on;
 const until=safeText(value.marks_shared_until),ends=Date.parse(until),checked=typeof now==='string'?Date.parse(now):Number(now);
 if((value.marks_access==='link'||Number.isFinite(ends)&&Number.isFinite(checked)&&ends>checked)&&Array.isArray(value.subjects)){
  const subjects=value.subjects.slice(0,200).flatMap(row=>{
   const raw=row?.score_percent,n=Number(raw),subject=safeText(row?.subject);
   return subject&&(typeof raw==='number'||typeof raw==='string'&&raw.trim()!=='')&&Number.isFinite(n)&&n>=0&&n<=100?[{subject,score_percent:n}]:[];
  });
  if(subjects.length){proof.subjects=subjects;if(value.marks_access!=='link')proof.marksSharedUntil=until;}
 }
 return proof;
}
function docTools(root){
 const doc=root.ownerDocument;
 return (tag,content='',cls='')=>{const n=doc.createElement(tag);n.textContent=content;if(cls)n.className=cls;return n;};
}
export function renderOwnVerifiedResult(root,data){
 const el=docTools(root),track=el('div','','result-proof-private');
 const title=el('h2',safeText(data?.exam_name)||'Published result');
 const meta=el('p',[safeText(data?.school_name),safeText(data?.student_name)].filter(Boolean).join(' · '),'muted');
 const ref=el('p','Verification reference: '+safeText(data?.reference),'note');
 const table=el('table','','table'),caption=el('caption','Published subject scores');
 const head=el('thead'),labels=el('tr'),body=el('tbody');
 for(const label of ['Subject','Official score']){const cell=el('th',label);cell.scope='col';labels.append(cell);}
 head.append(labels);
 const scores=Array.isArray(data?.subjects)?data.subjects:[];
 for(const item of scores){
  const number=item?.score_percent;
  if(number===null||number===undefined||number===''||!Number.isFinite(Number(number))||Number(number)<0||Number(number)>100)continue;
  const row=el('tr'),display=new Intl.NumberFormat('en-GB',{maximumFractionDigits:2}).format(Number(number))+'%';
  row.append(el('td',safeText(item.subject)||'Subject'),el('td',display));body.append(row);
 }
 table.append(caption,head,body);track.append(title,meta,ref);
 if(body.children.length)track.append(table);else track.append(el('p','No published scores are available.','muted'));
 root.replaceChildren(track);
}
export async function mountPublicResultVerifier(root,{token,verify}){
 const el=docTools(root);let busy=false;
 async function load(){
  if(busy)return;
  if(!opaque.test(token??'')){root.replaceChildren(el('h2','Invalid verification link'),el('p','Scan the QR on a current result card again.'));return;}
  busy=true;const status=el('p','Checking the official result card…');status.setAttribute('role','status');root.replaceChildren(status);
  try{
   const data=publicResultProof(await verify(token));
   if(!data){root.replaceChildren(el('h2','Result card could not be verified'),el('p','The link may be incorrect, or the result may have changed. Ask for a fresh copy from Schools.'));return;}
   const heading=el('h2','Official result card'),tag=el('p','VERIFIED','proof-badge'),details=el('dl','','proof-details');
   for(const [label,value] of [['School',data.school],['Exam',data.exam],['Reference',data.reference],['Result released',resultReleaseLabel(data.resultReleasedOn)]]){
    const line=el('div');line.append(el('dt',label),el('dd',value));details.append(line);
   }
   if(data.subjects){
    const sheet=el('table','','proof-scores'),caption=el('caption','Official subject marks'),head=el('thead'),headrow=el('tr'),body=el('tbody');
    for(const title of ['Subject','Published score']){const cell=el('th',title);cell.scope='col';headrow.append(cell);}head.append(headrow);
    for(const r of data.subjects){const line=el('tr');line.append(el('td',r.subject),el('td',new Intl.NumberFormat('en-GB',{maximumFractionDigits:2}).format(r.score_percent)+'%'));body.append(line);}
    sheet.append(caption,head,body);
    root.replaceChildren(tag,heading,details,sheet,el('p','Match the reference and these marks to the PDF. The student’s name and ID are not shared.','proof-help'));
   }else{
    const link=el('a','Sign in to compare marks','proof-link');link.href=privateResultProofLink(token);
    root.replaceChildren(tag,heading,details,el('p','Match this reference to the PDF. The original scores are visible only in the authorised school account.','proof-help'),link);
   }
  }catch{
   const retry=el('button','Try again','proof-link');retry.type='button';retry.addEventListener('click',load);
   root.replaceChildren(el('h2','Verification service unavailable'),el('p','This does not mean the result is invalid. Try again shortly.'),retry);
  }finally{busy=false;}
 }
 return load();
}

export function samePublishedMarks(pdfRows,websiteRows){
 if(!Array.isArray(pdfRows)||!Array.isArray(websiteRows)||websiteRows.length===0)return false;
 const list=(items,key,ignoreMissing)=>items.flatMap(row=>{
  const value=row?.[key],name=safeText(row?.subject);
  if(ignoreMissing&&(value==null||value===''))return [];
  if(!name||value==null||value===''||!Number.isFinite(Number(value))||Number(value)<0||Number(value)>100)return [null];
  return [JSON.stringify([name,Number(value)])];
 }).sort();
 const a=list(pdfRows,'score',true),b=list(websiteRows,'score_percent',false);
 return a.length===b.length&&a.length>0&&a.every((row,i)=>row!==null&&row===b[i]);
}
