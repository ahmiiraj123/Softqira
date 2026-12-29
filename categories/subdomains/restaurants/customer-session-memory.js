/* Same-origin continuity only. The server still decides whether a session is active. */
(()=>{
 "use strict";
 const tableKey="tt-customer-current-table",orderKey="tt-customer-tableless-order",draftKey="tt-customer-tableless-draft",legacyKey="tt-unassigned-dine-in-order";
 const uuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
 function get(k){try{return localStorage.getItem(k)}catch{return null}}
 function set(k,v){try{localStorage.setItem(k,v);return true}catch{return false}}
 function drop(k){try{localStorage.removeItem(k)}catch{}}
 function read(k){try{return JSON.parse(get(k)||"null")}catch{return null}}
 const joined=table=>"tt-table-session-joined:"+table;
 const owner=table=>"tt-table-session-owner:"+table;
 const sid=table=>"tt-table-session-id:"+table;
 function table(){const x=read(tableKey);return x&&uuid.test(x.table)&&uuid.test(x.id)&&[get(joined(x.table)),get(owner(x.table))].includes(x.id)?x:null}
 function rememberTable(table,id){if(uuid.test(table)&&uuid.test(id))set(tableKey,JSON.stringify({table,id}))}
 function forgetTable(table,id){
  if(!uuid.test(table)||!uuid.test(id))return;
  const current=read(tableKey);if(current?.table===table&&current.id===id)drop(tableKey);
  // A delayed message or old order tab must not delete membership for a newer visit.
  if(![get(joined(table)),get(owner(table)),get(sid(table))].includes(id))return;
  const owned=get(owner(table))===id,matched=get(joined(table))===id||get(sid(table))===id;
  for(const key of [joined(table),owner(table),sid(table)])if(get(key)===id)drop(key);
  if(owned){drop("tt-table-session-host-token:"+table);drop("tt-table-host-name:"+table)}
  if(matched&&!get(joined(table))&&!get(sid(table)))drop("tt-table-session-order:"+table);
 }
 function validOrder(x){return !!(x&&uuid.test(x.id)&&uuid.test(x.access))}
 function order(){const newer=read(orderKey),older=read(legacyKey);return validOrder(newer)?newer:validOrder(older)?older:null}
 function rememberOrder(id,access,type){if(!uuid.test(id)||!uuid.test(access))return;if(!set(orderKey,JSON.stringify({id,access,type})))return;drop(draftKey);if(type==="dine_in")set(legacyKey,JSON.stringify({id,access,type}));else drop(legacyKey)}
 function forgetOrder(id){for(const key of [orderKey,legacyKey])if(read(key)?.id===id)drop(key)}
 function closedOrder(row){return !row||["cancelled","completed"].includes(row.status)||(row.status==="served"&&!row.table_qr_token)}
 function cleanBasket(cart){return Object.fromEntries(Object.entries(cart||{}).filter(([id,n])=>uuid.test(id)&&Number.isInteger(n)&&n>0).slice(0,100).map(([id,n])=>[id,Math.min(n,99)]))}
 function draft(){const x=read(draftKey);if(!x)return null;if(!Number.isFinite(x.t)||Date.now()-x.t>86400000){drop(draftKey);return null}return {id:x.id,cart:cleanBasket(x.cart),type:x.type==="takeaway"?"takeaway":"dine_in"}}
 function rememberDraft(cart,type){const old=draft(),id=uuid.test(old?.id)?old.id:crypto.randomUUID();set(draftKey,JSON.stringify({id,cart:cleanBasket(cart),type,t:Date.now()}))}
 window.TTSessionMemory=Object.freeze({table,rememberTable,forgetTable,order,rememberOrder,forgetOrder,closedOrder,draft,rememberDraft});
})();
