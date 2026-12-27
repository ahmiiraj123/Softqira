(() => {
'use strict';
const W=window.TTWhatsApp,$=id=>document.getElementById(id);
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n};
const storage={getItem:k=>localStorage.getItem(k),setItem:(k,v)=>localStorage.setItem(k,v)};
function showError(){ $('ownerStatus').textContent='Could not read or update local demo storage. Check browser storage permissions.';$('ownerStatus').className='error';}
function render(){
 try{
  const list=W.readOrders(storage);
  $('totalOrders').textContent=list.length;$('activeOrders').textContent=list.filter(x=>x.status!=='Completed').length;$('completedOrders').textContent=list.filter(x=>x.status==='Completed').length;$('totalValue').textContent=W.money(list.reduce((s,x)=>s+(Number(x.totalPence)||0),0));
  const filter=$('statusFilter').value,visible=list.filter(x=>filter==='all'||(filter==='active'?x.status!=='Completed':x.status===filter));
  $('ownerStatus').textContent=visible.length+' demo order'+(visible.length===1?'':'s')+' shown.';$('ownerStatus').className='muted';$('orders').replaceChildren();
  if(!visible.length){const empty=el('div',undefined,'card empty');empty.append(el('h3',list.length?'No matching orders':'No demo orders yet'),el('p',list.length?'Change the filter to view other orders.':'Try the interactive customer chat and simulate payment to create an order in this browser.'));const a=el('a','Open customer demo','action');a.href='whatsapp-agent.html';a.style.marginTop='12px';empty.append(a);$('orders').append(empty)}
  for(const order of visible){
    const card=el('article',undefined,'card order-card');card.dataset.orderId=order.id;card.dataset.status=order.status;
    const header=el('header'),left=el('div');left.append(el('h3',order.id),el('p',new Date(order.createdAt).toLocaleString('en-GB'),'muted'));header.append(left,el('span',order.status,'badge'));
    const customer=el('div',undefined,'address');customer.append(el('strong',order.customer?.name||'Demo customer'),el('p',order.customer?.phone||''),el('p',order.fulfilment==='delivery'?'Delivery · '+order.customer?.address+', '+order.customer?.postcode:'Collection · Table & Thyme'),el('p','Estimated time (demo): '+order.eta,'muted'));
    const items=el('div',order.items.map(i=>i.quantity+' × '+i.name+' · '+W.money(i.pence*i.quantity)).join('\n'),'items');
    const total=el('div',undefined,'row');total.append(el('strong','Total'),el('strong',W.money(order.totalPence),'total'));
    const stages=W.statuses(order),current=stages.indexOf(order.status),track=el('div',undefined,'stages');stages.forEach((s,i)=>track.append(el('span',s,'stage-dot'+(i<=current?' on':''))));
    card.append(header,customer,items,total,el('p',order.paymentStatus,'payment'),track);
    if(current>=0&&current<stages.length-1){const btn=el('button','Mark '+stages[current+1],'green wide');btn.type='button';btn.dataset.advance=order.id;btn.onclick=()=>{try{W.advanceOrder(storage,order.id);render()}catch{showError()}};card.append(btn)}
    $('orders').append(card);
  }
 }catch{showError()}
}
$('statusFilter').onchange=render;$('refreshOrders').onclick=render;
$('clearOrders').onclick=()=>$('clearDialog').showModal();$('cancelClear').onclick=()=>$('clearDialog').close();
$('confirmClear').onclick=()=>{try{localStorage.removeItem(W.STORE);$('clearDialog').close();render()}catch{showError()}};
window.addEventListener('storage',e=>{if(e.key===W.STORE||e.key===null)render()});render();
})();
