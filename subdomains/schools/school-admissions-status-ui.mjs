export function validOpeningDate(value){
 if(typeof value!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(value))return null;
 const d=new Date(value+"T00:00:00Z");return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===value?value:null;
}
export async function mountAdmissionsSchedule(root,{current,call}){
 const add=(parent,tag,copy)=>{const el=root.ownerDocument.createElement(tag);if(copy!==undefined)el.textContent=copy;parent.append(el);return el;};
 const panel=add(root,"section");panel.className="card stack";
 add(panel,"h2","Public admissions");
 add(panel,"p","This controls the online form for all branches. Existing enquiries remain available.");
 const message=add(panel,"p","Loading admissions settings…");message.setAttribute("role","status");
 const form=add(panel,"form");form.className="stack";form.hidden=true;
 const label=add(form,"label","Accept online enquiries"), choice=add(label,"select");
 for(const [value,copy] of [["open","Open"],["closed","Closed"]])add(choice,"option",copy).value=value;
 const dateLabel=add(form,"label","Next opening date (optional, shown publicly)"),date=add(dateLabel,"input");date.type="date";
 add(form,"p","Leave the date blank if it isn’t confirmed. The form stays closed until you reopen it.").className="muted";
 const save=add(form,"button","Save admissions status");save.type="submit";save.className="action";
 let saving=false;
 const fields=()=>{dateLabel.hidden=choice.value!=="closed";date.disabled=saving||dateLabel.hidden;};
 function show(state){
  if(typeof state?.open!=="boolean")throw Error("Invalid admissions status");
  choice.value=state.open?"open":"closed";date.value=validOpeningDate(state.nextOpeningDate)??"";
  form.hidden=false;fields();
 }
 choice.addEventListener("change",fields);
 form.addEventListener("submit",async e=>{
  e.preventDefault();if(!current()||saving)return;
  const open=choice.value==="open",next=!open?validOpeningDate(date.value):null;
  if(!open&&date.value&&!next){message.textContent="Enter a valid date or leave it blank.";return;}
  saving=choice.disabled=save.disabled=true;fields();message.textContent="Saving admissions status…";
  try{const state=await call({p_open:open,p_next_opening_date:next});if(!current())return;show(state);
   message.textContent=state.open?"Online admissions are open.":"Online admissions are closed.";
  }catch{if(current())message.textContent="The admissions status could not be saved. Check the date and try again.";}
  finally{if(current()){saving=choice.disabled=save.disabled=false;fields();}}
 });
 try{const state=await call({});if(!current())return;show(state);
  message.textContent=state.open?"Online admissions are open.":"Online admissions are closed.";
 }catch{if(current())message.textContent="The admissions settings could not be loaded.";}
}
