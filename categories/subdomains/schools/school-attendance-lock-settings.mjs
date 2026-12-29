export async function mountAttendanceLockSettings(root,{current,call,errorText}){
 const doc=root.ownerDocument;
 const make=(tag,text)=>{const n=doc.createElement(tag);if(text)n.textContent=text;return n;};
 const title=make('h2','Attendance register lock'),intro=make('p','Allow the assigned teacher to finish unpublished marks after the lesson. Published registers lock immediately. Enter 0 to lock as soon as the lesson ends.');
 const form=make('form'),label=make('label','Days after lesson ends'),days=make('input'),save=make('button','Save attendance lock'),note=make('p','Loading attendance lock setting…');
 form.className='form-grid';intro.className='muted';days.type='number';days.min='0';days.max='30';days.step='1';days.required=true;days.disabled=true;
 save.type='submit';save.className='action';save.disabled=true;note.setAttribute('role','status');
 label.append(days);form.append(label,save);root.replaceChildren(title,intro,form,note);
 let busy=true;
 const apply=row=>{if(!Number.isInteger(row?.lock_days)||row.lock_days<0||row.lock_days>30)throw Error();days.value=String(row.lock_days);};
 form.addEventListener('submit',async e=>{
  e.preventDefault();if(busy||!current())return;
  const value=days.value;
  if(!/^\d{1,2}$/.test(value)||Number(value)>30){note.textContent='Enter a whole number from 0 to 30.';return;}
  busy=true;days.disabled=true;save.disabled=true;note.textContent='Saving…';
  try{const row=await call(Number(value));if(current()){apply(row);note.textContent='Attendance lock setting saved.';}}
  catch(err){if(current())note.textContent=errorText?.(err)||'Could not save the setting.';}
  finally{if(current()){busy=false;days.disabled=false;save.disabled=false;}}
 });
 try{const row=await call();if(current()){apply(row);busy=false;days.disabled=false;save.disabled=false;note.textContent='';}}
 catch(err){if(current())note.textContent=errorText?.(err)||'Could not load the setting. Refresh and try again.';}
}
