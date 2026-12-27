export async function mountPublicAdmissionsReview(root,{call,current=()=>true}){
 const add=(p,tag,text)=>{const n=root.ownerDocument.createElement(tag);if(text!==undefined)n.textContent=text;p.append(n);return n;};
 const status=add(root,'p');status.setAttribute('role','status');const list=add(root,'section');
 let offset=0;
 async function draw(id=null){
  if(!current())return;
  status.textContent='Loading online admission enquiries…';
  list.replaceChildren();
  try{
   const rows=await call({p_mark_reviewed:id,p_offset:offset});
   if(!current())return;
   if(!Array.isArray(rows))throw Error();
   status.textContent=rows.length?'These enquiries are not enrolment decisions.':'No online admission enquiries.';
   for(const row of rows.slice(0,50)){
    const card=add(list,'article');card.className='card';
    add(card,'h3',row.intended_grade);add(card,'p',row.branch_name);
    add(card,'p',row.contact_name);add(card,'p',row.contact_email);
    if(row.reviewed_at)add(card,'p','Reviewed');
    else{const b=add(card,'button','Mark reviewed');b.type='button';b.onclick=()=>{b.disabled=true;void draw(row.id);};}
   }
   for(const [label,delta,enabled] of [['Previous',-50,offset>0],['Next',50,rows.length>50]]){
    if(!enabled)continue;
    const b=add(list,'button',label);b.type='button';b.onclick=()=>{offset+=delta;void draw();};
   }
  }catch{if(current())status.textContent='Could not load online enquiries. Reopen this page to retry.';}
 }
 await draw();
}
