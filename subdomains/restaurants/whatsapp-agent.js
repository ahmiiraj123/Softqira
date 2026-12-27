(() => {
'use strict';
const $=id=>document.getElementById(id), W=window.TTWhatsApp;
const storage={getItem:k=>localStorage.getItem(k),setItem:(k,v)=>localStorage.setItem(k,v)};
const agent=new W.Agent([],storage);
const el=(tag,text,cls)=>{const node=document.createElement(tag);if(text!==undefined)node.textContent=text;if(cls)node.className=cls;return node};
let menuLoading=false;
function bubble(text,who='agent'){
 const node=el('article',text,'bubble '+who);const time=el('time',new Date().toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'}));node.append(time);$('messages').append(node);$('messages').scrollTop=$('messages').scrollHeight;return node;
}
function paymentLink(node){
 if(agent.stage!=='payment')return;
 const a=el('a','Open mock payment link · '+W.money(agent.total()),'pay-link');a.dataset.mockPaymentLink='true';a.href='#mock-payment';a.addEventListener('click',event=>{event.preventDefault();openMock()});node.insertBefore(a,node.lastElementChild);$('messages').scrollTop=$('messages').scrollHeight;
}
function openMock(){
 if(agent.stage!=='payment')return;
 $('payAmount').textContent='Mock amount: '+W.money(agent.total())+'.';$('paymentError').textContent='';$('paymentDialog').showModal();
}
function reply(text){const node=bubble(text);if(agent.stage==='payment')paymentLink(node);render()}
function handle(text){
 const raw=String(text||'').trim();if(!raw)return;
 bubble(raw,'user');
 const s=W.norm(raw);
 const response=agent.message(raw);
 reply(response);
 if(/^(?:show menu|menu|view menu)$/.test(s)){
   if(agent.menu.length){const categories=[...new Set(agent.menu.map(x=>x.category))];bubble(categories.map(category=>category+'\n'+agent.menu.filter(x=>x.category===category).map(x=>x.name+' — '+W.money(x.pence)).join('\n')).join('\n\n'));}else bubble('The menu is not available yet. Use Retry live menu if loading failed.');
 }
 if(agent.stage==='done')$('messageInput').placeholder='Start a new order…';else $('messageInput').placeholder=agent.stage==='ordering'?'Type a dish and quantity…':'Type your reply…';
}
function qbtn(text,cmd,primary=false){
 const b=el('button',text,primary?'cta':'');b.type='button';b.addEventListener('click',()=>handle(cmd||text));$('quickReplies').append(b);
}
function change(id,qty){
 if(agent.stage!=='ordering')return;
 const item=agent.menu.find(x=>x.id===id);if(!item)return;
 bubble((qty>0?'Add ':'Remove ')+Math.abs(qty)+' × '+item.name,'user');reply(agent.apply([{id,qty}]));
}
function render(){
 const stage=agent.stage,lines=agent.lines(),count=lines.reduce((a,x)=>a+x.quantity,0);$('basketTotal').textContent=W.money(agent.total());$('basketCount').textContent=count+' item'+(count===1?'':'s');$('basketLines').replaceChildren();
 if(!lines.length)$('basketLines').append(el('p','Add dishes from the live menu or type a message.','muted'));
 for(const line of lines){
  const row=el('div',undefined,'basket-line');const info=el('div');info.append(el('strong',line.name),el('small',line.quantity+' × '+W.money(line.pence)+' · '+W.money(line.quantity*line.pence)));
  const controls=el('div',undefined,'basket-controls');for(const [label,qty] of [['−',-1],['+',1]]){const b=el('button',label);b.type='button';b.disabled=stage!=='ordering';b.setAttribute('aria-label',(qty>0?'Add ':'Remove ')+line.name);b.onclick=()=>change(line.id,qty);controls.append(b)}
  row.append(info,controls);$('basketLines').append(row)
 }
 $('checkout').disabled=stage!=='ordering'||!lines.length;$('checkout').textContent=stage==='done'?'Order confirmed (demo)':stage==='ordering'?'Continue to checkout':'Checkout in progress';
 $('quickReplies').replaceChildren();
 switch(stage){
  case 'ordering':qbtn('Show menu');qbtn('Show basket');if(lines.length){qbtn('Checkout','checkout',true);qbtn('Clear basket')}break;
  case 'fulfilment':qbtn('Delivery','delivery',true);qbtn('Collection','collection',true);qbtn('Edit basket');break;
  case 'name':case 'phone':case 'address':case 'postcode':qbtn('Edit basket');break;
  case 'confirm':qbtn('Confirm details','confirm details',true);qbtn('Edit details');qbtn('Edit basket');break;
  case 'payment':{const b=el('button','Open mock payment','cta');b.type='button';b.onclick=openMock;$('quickReplies').append(b);qbtn('Edit details');qbtn('Edit basket');break}
  case 'done':qbtn('New order','new order',true);{const a=el('a','View demo dashboard','action');a.href='whatsapp-owner.html';$('quickReplies').append(a)}break;
 }
 renderMenu();
}
function renderMenu(){
 const q=W.norm($('menuSearch').value),list=$('menuList');list.replaceChildren();
 if(!agent.menu.length)return;
 for(const item of agent.menu.filter(x=>W.norm(x.name+' '+x.category+' '+x.description).includes(q))){
  const row=el('div',undefined,'dish');row.dataset.menuId=item.id;row.dataset.name=item.name;row.dataset.pence=String(item.pence);
  const placeholder=el('span',undefined,'dish-placeholder');placeholder.setAttribute('aria-hidden','true');placeholder.innerHTML='<svg viewBox="0 0 24 24"><path d="M4 3v9a3 3 0 0 0 6 0V3M7 3v18M17 3v18m0-18c-3 2-4 6-4 9h4"/></svg>';
  let photo=placeholder;
  try{const u=new URL(item.image,location.href);if(item.image&&(u.protocol==='https:'||/^data:image\/(?:jpeg|png|webp|gif);base64,[a-z0-9+/=]+$/i.test(item.image))){const img=el('img');img.src=u.href;img.alt='';img.loading='lazy';img.referrerPolicy='no-referrer';img.onerror=()=>img.replaceWith(placeholder);photo=img}}catch{}
  const info=el('div',undefined,'dish-info');info.append(el('small',item.category),el('strong',item.name),el('small',W.money(item.pence)));
  const add=el('button','+');add.type='button';add.disabled=agent.stage!=='ordering';add.setAttribute('aria-label','Add '+item.name);add.onclick=()=>change(item.id,1);row.append(photo,info,add);list.append(row)
 }
 if(!list.children.length)list.append(el('p','No dishes match your search.','menu-state'));
}
async function loadMenu(){
 if(menuLoading)return;menuLoading=true;$('menuState').textContent='Loading live menu…';$('menuBadge').textContent='Loading';$('retryMenu').hidden=true;
 try{const items=await loadWhatsAppMenu();agent.menu=items;if(!items.length){$('menuBadge').textContent='Unavailable';$('menuState').textContent='No dishes are currently available. Please try again later.';$('retryMenu').hidden=false}else{$('menuBadge').textContent='Live prices';$('menuState').textContent=items.length+' available items · prices in GBP';if(agent.stage==='ordering'&&!agent.lines().length&&$('messages').children.length===1){const example='2 '+items[0].name+(items[1]?' and a '+items[1].name:'');bubble('The live menu is ready. Try: “'+example+'” or tap Show menu.');}}render()}
 catch(e){$('menuBadge').textContent='Unavailable';$('menuState').textContent='Unable to read the live menu right now. No sample prices are substituted. Please retry.';$('retryMenu').hidden=false}
 finally{menuLoading=false}
}
$('chatForm').addEventListener('submit',e=>{e.preventDefault();const input=$('messageInput'),raw=input.value;input.value='';handle(raw);input.focus()});
$('resetChat').onclick=()=>{if(agent.lines().length&&agent.stage!=='done'&&!confirm('Start a new chat and discard this unsubmitted demo basket?'))return;agent.reset();$('messages').replaceChildren();greet();render()};
$('menuSearch').addEventListener('input',renderMenu);$('retryMenu').onclick=loadMenu;$('checkout').onclick=()=>handle('checkout');
$('cancelPayment').onclick=()=>$('paymentDialog').close();
$('simulatePayment').onclick=()=>{try{$('simulatePayment').disabled=true;const result=agent.pay();$('paymentDialog').close();reply(result)}catch(e){$('paymentError').textContent='Could not save your demo order in browser storage. Please allow local storage and retry.'}finally{$('simulatePayment').disabled=false}};
function greet(){bubble('Hello! Welcome to Table & Thyme. I’m your WhatsApp ordering demo assistant. Type dish names and quantities, or tap Show menu. I’ll check the real menu before adding anything.');}
greet();render();loadMenu();
})();
