(()=>{"use strict";
const $=id=>document.getElementById(id),db=window.supabase?.createClient("https://rbaavcndlqzlykjpvgut.supabase.co","sb_publishable_SeUI225CxxQmNl_rxq0U6g_zv2kg3df");
let shop=null,tab="coupons",audience={email_audience:0,whatsapp_audience:0},pending=false,campaignRequest=null;
const msg=t=>{$("status").textContent=t},money=p=>new Intl.NumberFormat("en-GB",{style:"currency",currency:"GBP"}).format(p/100),d=v=>v?new Date(v).toLocaleString("en-GB"):"No expiry",make=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
function btn(text,on){const b=make("button",text,"btn btn-light");b.type="button";b.onclick=on;return b}
const call=async(n,args={})=>{const r=await db.rpc(n,{p_shop:shop,...args});if(r.error)throw Error(r.error.message);return r.data};
const list=(id,items,render,empty)=>{$(id).replaceChildren(...(items.length?items.map(render):[make("p",empty,"muted")]))};
async function coupons(action="list",data={}){
 const rows=await call("bz_admin_coupons",{p_action:action,p_data:data});
 list("couponList",rows||[],c=>{const a=make("article",undefined,"list-row"),h=make("div",undefined,"list-row-head");h.append(make("strong",c.code),make("span",c.enabled?"Enabled":"Disabled","pill"+(c.enabled?"":" off")));a.append(h,make("strong",c.kind==="percent"?c.amount+"% off":money(c.amount)+" off"),make("p",c.redemptions+" / "+(c.max_uses??"unlimited")+" redemptions · "+(c.per_customer??"No")+" per-customer limit"),make("p","Minimum "+money(c.minimum_pence)+" · Starts "+d(c.starts_at)+" · Ends "+d(c.ends_at)),btn(c.enabled?"Disable coupon":"Enable coupon",()=>perform(()=>coupons("toggle",{id:c.id,enabled:!c.enabled}))));return a;},"No coupons created yet.");
}
async function campaigns(action="list",data={}){
 const x=await call("bz_admin_campaigns",{p_action:action,p_data:data});audience=x;$("emailCount").textContent=x.email_audience;$("waCount").textContent=x.whatsapp_audience;
 list("campaignList",x.campaigns||[],c=>{const a=make("article",undefined,"list-row");a.append(make("strong",c.subject),make("p",d(c.created_at)),make("p",c.recipients+" channel deliveries · "+c.sent+" accepted · "+c.pending+" pending · "+c.not_sent+" not sent"));return a;},"No offers sent yet.");
}
async function replies(id=null,resolution=null){
 const x=await call("bz_admin_reschedules",{p_request:id,p_resolution:resolution});
 list("replyList",x||[],r=>{const a=make("article",undefined,"list-row");a.append(make("strong","B"+String(r.ticket).padStart(3,"0")+" · "+r.customer),make("p","Requested: "+r.requested_time),make("p",d(r.created_at)));const actions=make("div",undefined,"growth-actions");actions.append(btn("Mark handled",()=>{if(confirm("Have you contacted the customer and handled the visit?"))perform(()=>replies(r.id,"done"))}),btn("Decline",()=>{if(confirm("Mark this request declined? Contact the customer separately."))perform(()=>replies(r.id,"declined"))}));a.append(actions);return a;},"No pending confirmed reschedule requests.");
}
async function expiry(w=null,c=null){const x=await call("bz_expiry_settings",{p_wait:w,p_called:c});$("waitMinutes").value=x.wait_minutes;$("calledMinutes").value=x.called_minutes;}
async function perform(fn,form=null){if(pending)return;pending=true;const bs=form?[...form.querySelectorAll("button")]:[];bs.forEach(b=>b.disabled=true);msg("Working…");try{await fn();msg("Saved successfully.")}catch(e){msg(e.message||"Unable to complete. Try again.")}finally{pending=false;bs.forEach(b=>b.disabled=false);}}
async function refresh(){try{if(tab==="coupons")await coupons();else if(tab==="campaigns")await campaigns();else if(tab==="replies")await replies();else await expiry()}catch(e){msg(e.message)}}
document.querySelectorAll("[data-tab]").forEach(b=>b.onclick=()=>{tab=b.dataset.tab;document.querySelectorAll("[data-tab]").forEach(x=>x.setAttribute("aria-selected",String(x===b)));document.querySelectorAll("[data-panel]").forEach(x=>x.hidden=x.dataset.panel!==tab);msg("");void refresh()});
$("generateCoupon").onclick=()=>{$("couponCode").value="BZ"+crypto.randomUUID().replace(/-/g,"").slice(0,8).toUpperCase()};
$("couponKind").onchange=()=>{const fixed=$("couponKind").value==="fixed";$("couponValue").step=fixed?".01":"1";$("couponValue").min=fixed?".01":"1";$("couponValue").max=fixed?"1000":"100"};
const num=id=>$(id).value===""?null:Number($(id).value);
const date=id=>$(id).value?new Date($(id).value).toISOString():null;
$("couponForm").onsubmit=e=>{e.preventDefault();const f=e.currentTarget;void perform(async()=>{const kind=$("couponKind").value;await coupons("create",{code:$("couponCode").value.trim().toUpperCase(),kind,amount:kind==="fixed"?Math.round(num("couponValue")*100):num("couponValue"),minimum_pence:Math.round((num("couponMin")||0)*100),starts_at:date("couponStart"),ends_at:date("couponEnd"),max_uses:num("couponTotal"),per_customer:num("couponCustomer")});f.reset();$("couponKind").onchange()},f)};
$("campaignForm").onsubmit=e=>{e.preventDefault();const f=e.currentTarget,email=$("offerEmail").checked,whatsapp=$("offerWA").checked,count=(email?audience.email_audience:0)+(whatsapp?audience.whatsapp_audience:0);if(!email&&!whatsapp){msg("Choose at least one channel.");return}if(count===0){msg("No customers opted in for the selected channels.");return}if(!confirm("Queue this offer for "+count+" opted-in channel deliveries?"))return;campaignRequest??=crypto.randomUUID();void perform(async()=>{await campaigns("send",{request_id:campaignRequest,subject:$("offerTitle").value,body:$("offerBody").value,email,whatsapp});campaignRequest=null;f.reset()},f)};
$("expiryForm").onsubmit=e=>{e.preventDefault();void perform(()=>expiry(num("waitMinutes"),num("calledMinutes")),e.currentTarget)};
(async()=>{try{if(!db)throw Error("Connection unavailable");const session=await db.auth.getSession();if(!session.data?.session)throw Error("Sign in to the admin dashboard first.");const r=await db.from("shops").select("id").eq("slug","barberz").single();if(r.error)throw r.error;shop=r.data.id;await coupons();$("gate").hidden=true;$("workspace").hidden=false;setInterval(()=>{if(!pending&&!document.hidden&&["campaigns","replies"].includes(tab))void refresh()},15000)}catch(e){$("gate").textContent=e.message||"Admin access could not be verified.";}})();
})();
