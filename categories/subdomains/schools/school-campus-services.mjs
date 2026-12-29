export async function mountSchoolCampusServices(root,{url,key,token,getToken=()=>token,schoolId,roles=[],mode='hostel'}){
 const el=(tag,label)=>{const n=document.createElement(tag); if(label!==undefined)n.textContent=label;return n;};
 const pane=el('section'), status=el('p','Loading…'), content=el('div');
 const hostel=mode==='hostel', admin=roles.some(x=>x==='owner'||x==='administrator');
 status.setAttribute('role','status');pane.append(el('h2',hostel?'Hostel allocations':'Canteen menu'),status,content);root.replaceChildren(pane);
 if(!schoolId||!token||(hostel&&!admin)){status.textContent='You do not have access to this service.';return;}
 const query='school_id=eq.'+encodeURIComponent(schoolId);
 async function api(path,method='GET',data){
  const r=await fetch(new URL('/rest/v1/'+path,url),{method,credentials:'omit',cache:'no-store',headers:{apikey:key,Authorization:'Bearer '+await getToken(),'Content-Type':'application/json',Prefer:'return=representation'},...(data?{body:JSON.stringify(data)}:{})});
  const payload=await r.json().catch(()=>null);
  if(!r.ok)throw Object.assign(Error('Request failed'),{code:payload?.code});return payload;
 }
 const read=(table,extra='')=>api(table+'?'+query+extra);
 const field=(f,label,type='text',value='',opts={})=>{const l=el('label',label+' '); const n=Object.assign(el('input'),{type,value,required:true},opts);l.append(n);f.append(l);return n;};
 const select=(f,label,values,current)=>{const l=el('label',label+' '),n=el('select');n.required=true;for(const [id,text] of values)n.add(new Option(text,id));if(current)n.value=current;l.append(n);f.append(l);return n;};
 const submit=(f,label,job)=>{const b=el('button',label);b.type='submit';f.append(b);f.onsubmit=async e=>{e.preventDefault();b.disabled=true;try{await job();}catch(err){status.textContent=err.code==='23505'?'That record already exists, or that bed/student has an active allocation. Reload to check.':'Could not save this change. Check your access and values.';}finally{b.disabled=false;}};};
 const patch=async(table,id,fields)=>{const result=await api(table+'?'+query+'&id=eq.'+encodeURIComponent(id),'PATCH',fields);if(result?.length!==1)throw Error('Row changed or unavailable');};
 async function refresh(message){
  content.replaceChildren();
  const branches=await read('school_branches','&select=id,name&order=name');
  if(!branches.length){status.textContent='No school branch available.';return;}
  const branchList=branches.map(b=>[b.id,b.name]);
  if(hostel){
   const [rooms,beds,occupancy,students]=await Promise.all([
    read('school_hostel_rooms','&order=room_label&limit=200'),
    read('school_hostel_beds','&order=bed_label&limit=400'),
    read('school_hostel_occupancy','&left_at=is.null&limit=1000'),
    read('school_students','&select=id,student_number,display_name&order=display_name&limit=500')]);
   const open=new Map(occupancy.map(a=>[a.bed_id,a]));
   const byRoom=new Map(rooms.map(r=>[r.id,r]));
   const byStudent=new Map(students.map(s=>[s.id,s.display_name]));
   const occupied=new Set(occupancy.map(a=>a.student_id));
   const labelBed=b=>(byRoom.get(b.room_id)?.room_label||'Room')+' / '+b.bed_label;
   const addRoom=el('form'); addRoom.append(el('h3','Add a room'));
   const branch=select(addRoom,'Branch',branchList), roomName=field(addRoom,'Room label','text','',{maxLength:60});
   submit(addRoom,'Add room',async()=>{await api('school_hostel_rooms','POST',{school_id:schoolId,branch_id:branch.value,room_label:roomName.value.trim()});await refresh('Room added.');});content.append(addRoom);
   if(rooms.length){
    const addBed=el('form');addBed.append(el('h3','Add a bed'));
    const room=select(addBed,'Room',rooms.map(r=>[r.id,r.room_label+' · '+(branches.find(b=>b.id===r.branch_id)?.name||'Branch')])), bed=field(addBed,'Bed label','text','',{maxLength:40});
    submit(addBed,'Add bed',async()=>{await api('school_hostel_beds','POST',{school_id:schoolId,room_id:room.value,bed_label:bed.value.trim()});await refresh('Bed added.');});content.append(addBed);
   }
   const free=beds.filter(b=>!open.has(b.id)), unassigned=students.filter(s=>!occupied.has(s.id));
   if(free.length&&unassigned.length){
    const allocate=el('form');allocate.append(el('h3','Allocate a bed now'));
    const b=select(allocate,'Free bed',free.map(x=>[x.id,labelBed(x)]));
    const s=select(allocate,'Student',unassigned.map(x=>[x.id,x.display_name+' · '+x.student_number]));
    submit(allocate,'Allocate bed',async()=>{await api('school_hostel_occupancy','POST',{school_id:schoolId,bed_id:b.value,student_id:s.value});await refresh('Bed allocated.');});content.append(allocate);
   }
   const board=el('div');board.append(el('h3','Current occupancy'),el('p',beds.length+' beds shown; '+occupancy.length+' active allocations.'));
   for(const b of beds){
    const item=el('article'), a=open.get(b.id);
    item.append(el('h4',labelBed(b)),el('p',a?(byStudent.get(a.student_id)||'Assigned student'):'Vacant'));
    if(a){const f=el('form');submit(f,'Release bed',async()=>{await patch('school_hostel_occupancy',a.id,{release_bed:true});await refresh('Bed released.');});item.append(f);}
    board.append(item);
   }content.append(board);status.textContent=message||'Hostel assignments start immediately.';
  }else{
   const meals=['breakfast','lunch','snack','dinner'].map(x=>[x,x]), currencies=['GBP','USD','EUR','PKR'].map(x=>[x,x]);
   const items=await read('school_canteen_items','&order=serving_date.desc,meal&limit=100');
   const formatter=x=>new Intl.NumberFormat(undefined,{style:'currency',currency:x.currency}).format(x.price_minor/100);
   function edit(item){
    const f=el('form');const b=item?null:select(f,'Branch',branchList);
    const name=field(f,'Item','text',item?.label||'',{maxLength:100}), date=field(f,'Serving date','date',item?.serving_date||'');
    const meal=select(f,'Meal',meals,item?.meal), cur=select(f,'Currency',currencies,item?.currency), price=field(f,'Price','number',item?String(item.price_minor/100):'',{step:'0.01',min:'0',max:'10000'});
    const active=item?select(f,'Visibility',[['true','Available'],['false','Hidden']],String(item.active)):null;
    submit(f,item?'Save menu item':'Add menu item',async()=>{
     const values={label:name.value.trim(),serving_date:date.value,meal:meal.value,price_minor:Math.round(Number(price.value)*100),currency:cur.value};
     if(item)await patch('school_canteen_items',item.id,{...values,active:active.value==='true'});
     else await api('school_canteen_items','POST',{school_id:schoolId,branch_id:b.value,...values});
     await refresh('Menu saved.');
    });return f;
   }
   if(admin){content.append(el('h3','Add a menu item'),edit());}
   content.append(el('h3','Published menu'));
   for(const row of items){
    const item=el('article');item.append(el('h4',row.label),el('p',row.serving_date+' · '+row.meal+' · '+formatter(row)+' · '+(branches.find(b=>b.id===row.branch_id)?.name||'Branch')+(row.active?'':' · Hidden')));
    if(admin){const details=el('details');details.append(el('summary','Edit item'),edit(row));item.append(details);}content.append(item);
   }
   status.textContent=message||(items.length?'Prices are informational. No orders or payments are taken.':'No menu items are available.');
  }
 }
 try{await refresh();}catch{status.textContent='Could not load campus services.';}
}
