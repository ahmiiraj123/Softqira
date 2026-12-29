(function(){
 let db,request=null,last=0,breaks=new Map();
 const t=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/London',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
 const nodes=()=>[...document.querySelectorAll('[data-bz-chair-break]')];
 function paint(){
  for(const node of nodes()){
   const row=breaks.get(node.dataset.bzChairBreak),end=Date.parse(row?.break_ends_at);
   const message=row?'Barber on break'+(Number.isFinite(end)?' · until '+t.format(end):''):'';
   if(node.textContent!==message)node.textContent=message;
   node.hidden=!message;
  }
 }
 function fetchStates(force=false){
  if(!db||document.hidden||!nodes().length||request||(!force&&Date.now()-last<20000))return;
  request=(async()=>{try{
   const r=await db.rpc('bz_booking_barbers');
   if(r.error||!Array.isArray(r.data))return;
   const next=new Map(r.data.filter(c=>c.shift_state==='on_break').map(c=>[c.chair_id,c]));
   const missing=nodes().filter(n=>n.dataset.bzChairStaff==='yes'&&!r.data.some(c=>c.chair_id===n.dataset.bzChairBreak));
   await Promise.all(missing.map(async n=>{try{
    const id=n.dataset.bzChairBreak,result=await db.rpc('bz_public_chair_shift',{p_chair:id});
    if(!result.error&&result.data==='on_break')next.set(id,{});
   }catch{}}));
   breaks=next;last=Date.now();paint();
  }catch{}finally{request=null;}})();
 }
 setInterval(()=>fetchStates(true),20000);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)fetchStates(true)});
 window.BZChairBreakLabels={render(client){db=client;paint();fetchStates();}};
})();