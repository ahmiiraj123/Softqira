const MAX=5242880;
const KIND=new Set(['policy','form','staff_resource','public_notice']);
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function allowed(origin, configured){
 if(!configured||origin!==configured)return false;
 try{
   const u=new URL(configured), h=u.hostname;
   if(configured==="https://schools-workspace-live.pages.dev")return true;
   return u.protocol==='https:'&&u.origin===configured&&!u.port&&/^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/.test(h)&&
    !['github.io','netlify.app','vercel.app','pages.dev','web.app','firebaseapp.com','cloudfront.net','azurewebsites.net','onrender.com'].some(s=>h===s||h.endsWith('.'+s));
 }catch{return false}
}
export const eligible=rows=>rows.slice(0,50).filter(r=>r.state==='draft_metadata'&&r.extension==='pdf'&&KIND.has(r.kind)&&UUID.test(r.id));
export async function transfer({origin,configured,host,key,token,schoolId,documentId,file,signal,fetcher=fetch}){
 if(!allowed(origin,configured)||!/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(host)||!/^sb_publishable_[A-Za-z0-9_-]+$/.test(key)||!token||!UUID.test(schoolId)||!UUID.test(documentId)) throw Error('Transfer unavailable.');
 const headers={apikey:key,Authorization:'Bearer '+token};
 let body;
 if(file!==undefined){
  if(file.type!=='application/pdf'||file.size<8||file.size>MAX)throw Error('Select a PDF no larger than 5 MB.');
  body=new FormData();
  for(const [k,v] of Object.entries({action:'upload',schoolId,documentId}))body.append(k,v);
  body.append('file',file,'policy.pdf');
 }else{
  headers['Content-Type']='application/json';
  body=JSON.stringify({action:'download',schoolId,documentId});
 }
 const r=await fetcher(host+'/functions/v1/schools-policy-files',{method:'POST',headers,body,cache:'no-store',credentials:'omit',redirect:'error',signal});
 if(!r.ok)throw Error('Transfer unavailable.');
 if(file!==undefined){
  if(r.status!==201||(await r.json())?.stored!==true)throw Error('Upload not confirmed.');
  return null;
 }
 if(r.status!==200||r.headers.get('content-type')!=='application/pdf'||!r.body)throw Error('Could not verify the download.');
 const stream=r.body.getReader(), chunks=[];
 let count=0;
 try{
  for(;;){
   const {done,value}=await stream.read();if(done)break;
   count+=value.byteLength;if(count>MAX)throw Error('The PDF exceeded the allowed size.');
   chunks.push(value);
  }
 }finally{void stream.cancel().catch(()=>{});stream.releaseLock()}
 if(count<8)throw Error('Could not verify the download.');
 return new Blob(chunks,{type:'application/pdf'});
}
export function mount(panel,{rpc,rows,schoolId,isCurrent,...options}){
 const lifetime=new AbortController(), objectUrls=new Set();
 const current=()=>!lifetime.signal.aborted&&isCurrent()&&panel.isConnected;
 const add=(tag,parent,label)=>{const node=document.createElement(tag);if(label)node.textContent=label;parent.append(node);return node};
 const statuses=new Map();
 const load=async()=>{
  if(!allowed(options.origin,options.configured)||!current())return;
  const docs=eligible(rows);
  if(!docs.length)return;
  if(await rpc('schools_policy_file_availability',{p_school_id:schoolId})!==true||!current())return;
  const results=await rpc('schools_policy_file_statuses',{p_school_id:schoolId,p_document_ids:docs.map(d=>d.id)});
  if(!current()||!Array.isArray(results))return;
  for(const r of results)if(typeof r.stored==='boolean')statuses.set(r.document_id,r.stored);
  if(!statuses.size)return;
  panel.hidden=false;
  add('h2',panel,'Private policy PDFs');
  add('p',panel,'For generic school policies, forms, staff resources and notices only. Do not upload personal or sensitive records. Each document accepts one PDF, up to 5 MB.');
  const list=add('ul',panel);
  for(const doc of docs){
   if(!statuses.has(doc.id))continue;
   const row=add('li',list), group=add('fieldset',row);
   add('legend',group,String(doc.title??'Policy PDF'));
   const feedback=add('p',group);feedback.setAttribute('role','status');
   const controls=add('div',group);
   const draw=()=>{
    controls.replaceChildren();
    const stored=statuses.get(doc.id);
    let input;
    if(!stored){const label=add('label',controls,'PDF file');input=add('input',label);input.type='file';input.accept='application/pdf,.pdf'}
    const button=add('button',controls,stored?'Download PDF':'Upload PDF');button.type='button';button.className='quiet';
    button.addEventListener('click',async()=>{
     if(!current()||button.disabled)return;
     const file=input?.files?.[0];
     if(!stored&&(!file||file.type!=='application/pdf'||file.size<8||file.size>MAX)){feedback.textContent='Select a PDF no larger than 5 MB.';return}
     button.disabled=true;
     feedback.textContent=stored?'Preparing download…':'Uploading PDF…';
     try{
      const token=options.getToken?await options.getToken():options.token;
      if(!current())return;
      const result=await transfer({...options,token,schoolId,documentId:doc.id,file,signal:AbortSignal.any([lifetime.signal,AbortSignal.timeout(25000)])});
      if(!current())return;
      if(stored){
       const url=URL.createObjectURL(result);objectUrls.add(url);
       const link=add('a',row);link.href=url;link.download='school-policy.pdf';link.click();link.remove();
       setTimeout(()=>{if(objectUrls.delete(url))URL.revokeObjectURL(url)},30000);
       feedback.textContent='Download requested.';
      }else{
       statuses.set(doc.id,true);feedback.textContent='PDF uploaded.';draw();
      }
     }catch{if(current())feedback.textContent='The transfer could not be confirmed. Refresh and try again.'}
     finally{if(current())button.disabled=false}
    },{signal:lifetime.signal});
   };
   draw();
  }
 };
 void load().catch(()=>{});  // Keep the normal document register available when transfers are off.
 return ()=>{lifetime.abort();for(const url of objectUrls)URL.revokeObjectURL(url);objectUrls.clear()};
}
