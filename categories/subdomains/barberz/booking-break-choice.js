(function(){
 const $time=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/London',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
 const bookable=b=>!!b?.chair_id&&(b.shift_state==='available'||(b.shift_state==='on_break'&&Number.isFinite(Date.parse(b.break_ends_at))));
 const fmt=x=>$time.format(new Date(x));
 function message(b){
  return b?.shift_state==='on_break'&&bookable(b)?b.display_name+' is on a break until '+fmt(b.break_ends_at)+' (UK time). Choose another barber, or confirm that you can wait.':'';
 }
 async function list(db){
  try{const r=await db.rpc('bz_booking_barbers');return r.error||!Array.isArray(r.data)?null:r.data;}catch{return null}
 }
 function controls(select,note,field,check){
  let choices=[],preferredUnavailable=false,failed=false;
  function show(force=false){
   const b=choices.find(x=>x.chair_id===select.value);
   const expected=b?.shift_state==='on_break'&&bookable(b)?b.break_ends_at:'';
   if(force||check.dataset.breakEnd!==expected)check.checked=false;
   check.dataset.breakEnd=expected;check.disabled=!expected;field.hidden=!expected;field.style.display=expected?'':'none';
   note.textContent=expected?message(b):failed?'Specific barbers could not load. You can still choose Any available barber.':preferredUnavailable&&select.value==='__pick__'?'Your saved barber is unavailable. Choose another barber or Any available barber.':'';
  }
  select.addEventListener('change',()=>show(true));
  function fill(next,{staff=null,chair=null,unavailable=false}={}){
   failed=!next;choices=next||[];preferredUnavailable=unavailable;select.replaceChildren(new Option('Any available barber',''));
   for(const row of choices){if(!bookable(row))continue;select.add(new Option(row.display_name+(row.shift_state==='on_break'?' · Break until '+fmt(row.break_ends_at):''),row.chair_id));}
   const picked=choices.find(row=>bookable(row)&&(staff?row.staff_id===staff:row.chair_id===chair));
   if(!picked&&unavailable){const prompt=new Option('Choose a barber for this visit','__pick__');prompt.disabled=true;select.add(prompt);}
   select.value=picked?.chair_id||(unavailable?'__pick__':'');show(true);
  }
  async function resolve(db){
   if(select.value==='__pick__')throw Error('Choose a barber or Any available barber.');
   if(!select.value)return {chair:null,staff:null,wait:false};
   const before=choices.find(x=>x.chair_id===select.value);
   const next=await list(db);
   if(!next)throw Error('Could not check barber availability. Try again or choose Any available barber.');
   const live=before&&next.find(row=>row.staff_id===before.staff_id);
   if(!bookable(live)){fill(next);throw Error('That barber is no longer available. Choose another barber or Any available barber.');}
   const wait=live.shift_state==='on_break';
   if(wait&&(!check.checked||check.dataset.breakEnd!==live.break_ends_at)){
    if(check.dataset.breakEnd!==live.break_ends_at||select.value!==live.chair_id)fill(next,{staff:live.staff_id});
    check.focus();throw Error('Confirm that you can wait, or choose another barber.');
   }
   return {chair:live.chair_id,staff:live.staff_id,wait};
  }
  return {fill,resolve};
 }
 window.BZBreakChoice={list,controls,bookable,message};
})();