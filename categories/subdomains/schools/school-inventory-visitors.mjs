export async function mountSchoolInventoryVisitors(root,{url,key,token,getToken=()=>token,schoolId,roles=[],mode='inventory'}){
 const elem=(tag,text)=>{const t=document.createElement(tag);if(text!==undefined)t.textContent=text;return t;};
 const visit=mode==='visitors', box=elem('section'), list=elem('div'), state=elem('p','Loading…');
 state.setAttribute('role','status');box.append(elem('h2',visit?'Visitor register':'Inventory'),state,list);root.replaceChildren(box);
 const allow=visit?['owner','administrator','receptionist']:['owner','administrator','support_staff'];
 if(!roles.some(x=>allow.includes(x))||!token||!schoolId){state.textContent='You do not have access to this register.';return;}
 const school='school_id=eq.'+encodeURIComponent(schoolId);
 const api=async(path,method='GET',body)=>{
  const res=await fetch(new URL('/rest/v1/'+path,url),{method,credentials:'omit',cache:'no-store',headers:{apikey:key,Authorization:'Bearer '+await getToken(),'Content-Type':'application/json',Prefer:'return=representation'},...(body?{body:JSON.stringify(body)}:{})});
  const result=await res.json().catch(()=>null);if(!res.ok)throw Object.assign(Error('Request rejected'),{code:result?.code});return result;
 };
 const field=(form,label,tag,props={})=>{const l=elem('label',label+' '), n=Object.assign(elem(tag),props);l.append(n);form.append(l);return n;};
 const select=(form,label,entries)=>{const n=field(form,label,'select');for(const [id,label] of entries)n.add(new Option(label,id));return n;};
 const button=(form,label,run)=>{const b=elem('button',label);b.type='submit';form.append(b);form.onsubmit=async e=>{e.preventDefault();b.disabled=true;try{await run();}catch(err){state.textContent=err.code==='23514'?'Could not save. Check dates, stock balance or the value entered.':'Could not save. Check your access and try again.';}finally{b.disabled=false;}};};
 try{
  const bs=await api('school_branches?'+school+'&select=id,name&order=name');
  if(!bs.length){state.textContent='Add a school branch before using this register.';return;}
  const setup=elem('div'), filter=elem('form'), create=elem('form'), branch=select(filter,'Branch',bs.map(x=>[x.id,x.name]));
  setup.append(filter,create);box.insertBefore(setup,list);
  if(visit){
   const label=field(create,'Visitor label (no contact or sensitive details)','input',{required:true,maxLength:80});
   const purpose=select(create,'Purpose',['meeting','pickup','delivery','contractor','other'].map(r=>[r,r]));
   button(create,'Check in',async()=>{await api('school_visits','POST',{school_id:schoolId,branch_id:branch.value,visitor_label:label.value.trim(),purpose:purpose.value});label.value='';await refresh('Checked in.');});
  }else{
   const sku=field(create,'SKU','input',{required:true,maxLength:40}), title=field(create,'Item label','input',{required:true,maxLength:120});
   button(create,'Add stock item',async()=>{await api('school_inventory_items','POST',{school_id:schoolId,branch_id:branch.value,sku:sku.value.trim().toUpperCase(),label:title.value.trim()});create.reset();await refresh('Item added.');});
  }
  let generation=0;
  async function refresh(message){
   const version=++generation, selected=branch.value;
   const endpoint=visit?'school_visits':'school_inventory_items';
   const orders=visit?'checked_out_at.asc.nullsfirst,checked_in_at.desc':'label.asc';
   const rows=await api(endpoint+'?'+school+'&branch_id=eq.'+encodeURIComponent(selected)+'&order='+orders+'&limit=100');
   if(version!==generation)return;list.replaceChildren();
   state.textContent=message||(rows.length?'Showing up to 100 records.':'No records in this branch.');
   for(const row of rows){
    const card=elem('article'); list.append(card);
    card.append(elem('h3',visit?row.visitor_label:row.label));
    const form=elem('form'); card.append(form);
    const when=v=>new Date(v).toLocaleString();
    if(visit){
     card.insertBefore(elem('p',row.purpose+' · In: '+when(row.checked_in_at)+(row.checked_out_at?' · Out: '+when(row.checked_out_at):' · On site')),form);
     if(!row.checked_out_at)button(form,'Check out',async()=>{const saved=await api(endpoint+'?'+school+'&id=eq.'+encodeURIComponent(row.id),'PATCH',{mark_checkout:true});if(saved?.length!==1)throw Error('Already checked out');await refresh('Checked out.');});
    }else{
     card.insertBefore(elem('p',row.sku+' · '+row.quantity+' in stock'),form);
     const amount=field(form,'Quantity change','input',{required:true,type:'number',min:-100000,max:100000,step:1});
     const reason=select(form,'Reason',['delivery','issued','returned','adjustment'].map(r=>[r,r]));
     let attempt;
     button(form,'Record movement',async()=>{
      const delta=Number(amount.value), signature=delta+':'+reason.value;
      if(!delta||!Number.isInteger(delta))throw Error('Invalid delta');
      if(attempt?.signature!==signature)attempt={signature,id:crypto.randomUUID()};
      const payload={school_id:schoolId,id:attempt.id,item_id:row.id,delta,reason:reason.value};
      try{await api('school_inventory_movements','POST',payload);}catch(e){
       if(e.code!=='23505')throw e;
       const items=await api('school_inventory_movements?'+school+'&id=eq.'+encodeURIComponent(attempt.id)+'&select=id,item_id,delta,reason');
       if(items.length!==1||items[0].item_id!==row.id||items[0].delta!==delta||items[0].reason!==reason.value)throw e;
      }
      await refresh('Movement recorded.');
     });
     const activity=elem('button','Show movements');activity.type='button';card.append(activity);
     activity.onclick=async()=>{activity.disabled=true;try{const events=await api('school_inventory_movements?'+school+'&item_id=eq.'+encodeURIComponent(row.id)+'&select=delta,reason,recorded_at&order=recorded_at.desc&limit=25'), u=elem('ul');for(const x of events)u.append(elem('li',(x.delta>0?'+':'')+x.delta+' · '+x.reason+' · '+when(x.recorded_at)));card.append(events.length?u:elem('p','No movements yet.'));}catch{activity.disabled=false;state.textContent='Could not read the stock movement history.';}};
    }
   }
  }
  branch.onchange=()=>refresh().catch(()=>{state.textContent='Could not load this branch.';});
  await refresh();
 }catch{state.textContent='Could not load this register.';}
}
