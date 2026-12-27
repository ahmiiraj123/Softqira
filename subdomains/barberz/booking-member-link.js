  function button(label) {
    const node=document.createElement("button");
    node.type="button";
    node.textContent=label;
    node.className="btn btn-light btn-small history-btn";
    return node;
  }
  export function openBookingMemberLink({db,shop,ticket,onLinked}) {
    if(!shop||!Number.isSafeInteger(ticket)||ticket<1||document.querySelector("#bookingMemberDialog"))return;
    const dialog=document.createElement("dialog"),title=document.createElement("h2");
    dialog.id="bookingMemberDialog";dialog.setAttribute("aria-labelledby","bookingMemberTitle");
    dialog.style.cssText="width:min(92vw,460px);padding:22px;border:1px solid #d5ddd1;border-radius:16px;background:#fff;color:#23281f;box-shadow:0 18px 70px #13271955";
    title.id="bookingMemberTitle";title.textContent="Link ticket B"+String(ticket).padStart(3,"0");
    title.style.marginTop="0";
    const note=document.createElement("p");
    note.textContent="Enter the six-character Member ID shown on the customer's own account. A linked booking cannot be moved to another account.";
    const form=document.createElement("form");form.hidden=true;
    const field=document.createElement("label"),input=document.createElement("input"),actions=document.createElement("div");
    field.textContent="Member ID";field.htmlFor="bookingMemberCode";
    input.id="bookingMemberCode";input.required=true;input.maxLength=24;input.autocomplete="off";
    input.setAttribute("autocapitalize","characters");input.spellcheck=false;input.placeholder="e.g. ABC123";
    input.style.cssText="display:block;width:100%;min-height:44px;margin:6px 0 12px;padding:9px;box-sizing:border-box;border:1px solid #cbd3c6;border-radius:8px;text-transform:uppercase";
    actions.style.cssText="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px";
    const save=button("Link booking"),cancel=button("Cancel"),status=document.createElement("p");
    save.type="submit";save.style.minHeight=cancel.style.minHeight="44px";actions.append(save,cancel);
    status.setAttribute("role","status");status.setAttribute("aria-live","polite");status.textContent="Checking this ticket…";
    const close=button("Close");close.style.minHeight="44px";
    form.append(field,input,actions);dialog.append(title,note,form,status,close);
    document.body.append(dialog);
    dialog.addEventListener("close",()=>dialog.remove(),{once:true});
    close.onclick=cancel.onclick=()=>dialog.close();
    let saving=false;
    dialog.addEventListener("cancel",e=>{if(saving)e.preventDefault();});
    dialog.showModal();
    const params={target_shop:shop,booking_ticket:ticket};
    async function state() {
      try {
        const {data,error}=await db.rpc("admin_booking_member_link_state",params);
        if(!dialog.isConnected)return;
        if(error||typeof data?.linked!=="boolean")throw error||Error("Booking link status unavailable");
        if(data.linked){status.textContent="This ticket is already linked to a registered customer.";return;}
        status.textContent="";form.hidden=false;close.hidden=true;input.focus();
      }catch(e){if(dialog.isConnected)status.textContent="Could not check this ticket. Close this window and try again."}
    }
    form.addEventListener("submit",async e=>{
      e.preventDefault();if(saving)return;
      const code=input.value.trim();
      if(!/^[A-Z0-9]{6}$/i.test(code.replace(/[\s-]/g,""))){status.textContent="Enter the six-character Member ID.";input.focus();return;}
      saving=true;save.disabled=cancel.disabled=input.disabled=true;status.textContent="Linking booking…";
      try{
        const {data,error}=await db.rpc("admin_link_booking_to_member",{...params,supplied_member_id:code});
        if(error||data?.linked!==true)throw error||Error("Link could not be confirmed.");
        form.hidden=true;close.hidden=false;
        status.textContent=data.point_awarded?"Booking linked. One loyalty point was awarded.":"Booking linked to the registered customer.";
        close.focus();
        try{await onLinked?.(data);}catch{}
      }catch(e){
        const message=typeof e?.message==="string"?e.message:"Link could not be confirmed.";
        status.textContent=/^((This booking|This customer account|No registered customer|Enter the six-character|Owner or administrator|Booking not found))/.test(message)?message:"Could not link the booking. Check the Member ID and try again.";
      }finally{saving=false;save.disabled=cancel.disabled=input.disabled=false;}
    });
    void state();
  }
