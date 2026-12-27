/* Local-only conversation and order model. No external calls or production writes. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.TTWhatsApp=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const STORE='tt-whatsapp-demo-orders-v1';
  const SETTINGS=Object.freeze({demo:true,paymentProvider:'mock',realPaymentLinkEndpoint:null,currency:'GBP',collectionEta:'20–30 minutes',deliveryEta:'35–50 minutes'});
  const money=p=>new Intl.NumberFormat('en-GB',{style:'currency',currency:'GBP'}).format(p/100);
  const norm=s=>String(s||'').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/&/g,' and ').replace(/[’']/g,'').replace(/[^a-z0-9]+/g,' ').trim();
  const singular=s=>s.replace(/\b(burgers|pizzas|drinks|chips|fries|cokes|salads|pastas|desserts|wings|wraps)\b/g,m=>m==='fries'?'fry':m==='chips'?'chip':m.slice(0,-1));
  const words={a:1,an:1,one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10};
  function sanitizeMenu(rows){
    return (Array.isArray(rows)?rows:[]).filter(x=>x&&x.is_available===true&&x.price!==null&&x.price!==''&&Number.isFinite(Number(x.price))&&Number(x.price)>=0&&x.id&&String(x.name||'').trim()).map(x=>({id:String(x.id),name:String(x.name).trim(),pence:Math.round(Number(x.price)*100),category:String(x.category||'Menu'),description:String(x.description||''),image:String(x.image_url||'')}));
  }
  function aliases(item){
    const full=singular(norm(item.name)), a=new Set([full]);
    // Familiar shortcuts only if the corresponding real menu item exists.
    if(/\bcoca cola\b/.test(full)&&!/(zero|diet|cherry|vanilla)/.test(full))a.add('coke');
    if(/\bdiet (coca cola|coke)\b/.test(full))a.add('diet coke');
    if(/\b(coca cola|coke) zero\b/.test(full))a.add('coke zero');
    // A unique meaningful word or phrase is useful, but never silently choose between dishes.
    const skip=new Set(['and','with','the','of','a','an','fresh','classic','house','style']);
    full.split(' ').forEach(w=>{if(w.length>=3&&!skip.has(w))a.add(w)});
    const tokens=full.split(' ');for(let i=0;i<tokens.length-1;i++)if(!skip.has(tokens[i])&&!skip.has(tokens[i+1]))a.add(tokens.slice(i,i+2).join(' '));
    return [...a].sort((a,b)=>b.length-a.length);
  }
  function parseOrder(input,menu){
    let raw=String(input).trim().toLowerCase();
    const remove=/^(?:please\s+)?(?:remove|delete|take off|minus|subtract)\b/.test(raw);
    raw=raw.replace(/^(?:hi[,! ]+|hello[,! ]+)?(?:please\s+)?(?:(?:can|could|may) i (?:have|get|order)\s+|i(?:'d| would) like\s+|i want\s+|give me\s+|add\s+|order\s+|remove\s+|delete\s+|take off\s+|minus\s+|subtract\s+)?/,'').replace(/[,!.?]+\s*$/,'').replace(/\b(?:please|thanks|thank you)\s*$/,'').trim();
    // Punctuation becomes explicit separators, while 'and' inside a real item remains intact.
    let tokens=singular(norm(raw.replace(/[,;+]/g,' and ').replace(/\bplus\b/g,' and '))).split(' ').filter(Boolean);
    if(!tokens.length)return {error:'Tell me which menu items you’d like and how many.'};
    const lookup=new Map();
    menu.forEach(item=>aliases(item).forEach(a=>{if(!lookup.has(a))lookup.set(a,[]);lookup.get(a).push(item)}));
    const changes=[];
    while(tokens.length){
      while(tokens[0]==='and')tokens.shift();
      if(!tokens.length)break;
      let qty=1,all=false;
      if(remove&&tokens[0]==='all'){all=true;tokens.shift()}
      else if(/^\d+$/.test(tokens[0])){qty=Number(tokens.shift());if(tokens[0]==='x')tokens.shift()}
      else if(words[tokens[0]])qty=words[tokens.shift()];
      if(!Number.isSafeInteger(qty)||qty<1||qty>99)return {error:'Please choose a quantity from 1 to 99. Nothing was changed.'};
      let match=null;
      for(let n=tokens.length;n>=1;n--){
        const term=tokens.slice(0,n).join(' ');
        // Accept a dish only at a segment boundary, not inside an unknown request.
        if(n<tokens.length&&tokens[n]!=='and')continue;
        if(lookup.has(term)){match={n,term,items:lookup.get(term)};break}
      }
      if(!match){
        const end=tokens.indexOf('and'),term=tokens.slice(0,end<0?undefined:end).join(' ');
        const possible=menu.filter(x=>norm(x.name).includes(term)||term.split(' ').some(w=>w.length>3&&norm(x.name).split(' ').includes(w))).slice(0,5);
        return {error:'I couldn’t match “'+(term||raw)+'” to an available dish. '+(possible.length?'Did you mean '+possible.map(x=>x.name).join(' or ')+'? ':'')+'Please choose from the menu or resend the complete order using exact names. Nothing was changed.'};
      }
      if(match.items.length!==1)return {error:'Which '+match.term+' did you mean: '+match.items.map(x=>x.name).join(', ')+'? Please resend your complete order with the exact dish name. Nothing was changed.'};
      changes.push({id:match.items[0].id,qty:remove?-qty:qty,all});tokens=tokens.slice(match.n);
    }
    return changes.length?{changes}:{error:'Please choose a menu item.'};
  }
  function readOrders(storage){
    const raw=storage.getItem(STORE);if(raw===null)return [];
    const list=JSON.parse(raw);if(!Array.isArray(list))throw Error('Invalid demo order storage');return list.filter(x=>x&&x.demo===true&&typeof x.id==='string'&&Array.isArray(x.items));
  }
  function saveOrder(storage,order){
    const list=readOrders(storage);if(list.some(x=>x.id===order.id))return order;
    storage.setItem(STORE,JSON.stringify([order,...list]));return order;
  }
  function statuses(order){return ['New','Accepted','Preparing',order.fulfilment==='delivery'?'Out for delivery':'Ready','Completed']}
  function advanceOrder(storage,id){
    const list=readOrders(storage),order=list.find(x=>x.id===id);if(!order)throw Error('Order not found');
    const steps=statuses(order),i=steps.indexOf(order.status);if(i<0||i===steps.length-1)return order;
    order.status=steps[i+1];order.updatedAt=new Date().toISOString();storage.setItem(STORE,JSON.stringify(list));return order;
  }
  const validPhone=s=>/^\+?[0-9() .-]+$/.test(s)&&s.replace(/\D/g,'').length>=10&&s.replace(/\D/g,'').length<=15;
  const validPostcode=s=>/^(?:GIR\s?0AA|[A-Z]{1,2}\d[A-Z\d]?\s?\d[A-Z]{2})$/i.test(s);
  function postcode(s){const t=s.toUpperCase().replace(/\s+/g,'');return t.slice(0,-3)+' '+t.slice(-3)}
  class Agent{
    constructor(menu,storage,makeId){this.menu=menu;this.storage=storage;this.makeId=makeId||(()=> 'WA-DEMO-'+crypto.randomUUID().slice(0,8).toUpperCase());this.reset()}
    reset(){this.stage='ordering';this.cart={};this.customer={};this.fulfilment=null;this.order=null;this.pendingRef=null}
    lines(){return Object.entries(this.cart).map(([id,quantity])=>({...this.menu.find(x=>x.id===id),quantity})).filter(x=>x.id&&x.quantity>0)}
    total(){return this.lines().reduce((a,x)=>a+x.pence*x.quantity,0)}
    basket(){const l=this.lines();return l.length?l.map(x=>x.quantity+' × '+x.name+' — '+money(x.pence*x.quantity)).join('\n')+'\nTotal: '+money(this.total()):'Your basket is empty.'}
    prompt(){return {ordering:'Tell me what you’d like, or choose an item from the menu.',fulfilment:'Would you like delivery or collection?',name:'What name should I put on the order? Use a fictional name in this demo.',phone:'What is your phone number? Use a fictional number in this demo.',address:'Please enter the full delivery address, including house/flat number and street or town. Use fictional details.',postcode:'What is the UK delivery postcode?',confirm:'Please check your details. Confirm to get a mock payment link, or edit your details.',payment:'Open the mock payment link to simulate payment. No money will be taken.',done:'Your demo order is confirmed. Start a new order whenever you like.'}[this.stage]}
    apply(changes){
      if(this.stage!=='ordering')return 'Please edit your basket first. '+this.prompt();
      const next={...this.cart};
      for(const c of changes){
        if(!this.menu.some(x=>x.id===c.id))return 'That item is no longer available.';
        const before=next[c.id]||0,after=c.all?0:before+c.qty;
        if(after<0)return 'You only have '+before+' of that item in your basket. Nothing was changed.';
        if(after>99)return 'Maximum 99 of each dish. Nothing was changed.';
        if(after===0)delete next[c.id];else next[c.id]=after;
      }
      this.cart=next;return this.basket()+'\nAdd or remove items, or choose checkout when ready.';
    }
    checkout(){if(!this.lines().length)return 'Your basket is empty. Add a menu item first.';this.stage='fulfilment';return this.basket()+'\n'+this.prompt()}
    review(){return ['Please confirm your demo order:',this.basket(),'Name: '+this.customer.name,'Phone: '+this.customer.phone,this.fulfilment==='delivery'?'Delivery: '+this.customer.address+', '+this.customer.postcode:'Collection at Table & Thyme','Estimated time (demo only): '+SETTINGS[this.fulfilment+'Eta'],'No delivery fee or service charge is added in this demo.',this.prompt()].join('\n')}
    message(text){
      const raw=String(text).trim(),s=norm(raw);
      if(!raw)return this.prompt();
      if(/^(?:new order|start over|reset demo)$/.test(s)){this.reset();return 'New demo order started. '+this.prompt()}
      if(/^(?:menu|show menu|view menu)$/.test(s))return 'Here is our available menu with live prices. Choose a dish or type an order. '+this.prompt();
      if(/^(?:basket|show basket|cart)$/.test(s))return this.basket()+'\n'+this.prompt();
      if(this.stage==='done')return this.prompt();
      if(/^(?:edit basket|back to basket)$/.test(s)){this.stage='ordering';this.pendingRef=null;return this.basket()+'\n'+this.prompt()}
      if(/^(?:edit details|change details)$/.test(s)&&['confirm','payment'].includes(this.stage)){this.stage='fulfilment';this.pendingRef=null;this.customer={};return this.prompt()}
      if(this.stage==='ordering'){
        if(/^(?:checkout|check out|place order|finish|done)$/.test(s))return this.checkout();
        if(/^(?:hello|hi|hey|good morning|good evening)$/.test(s))return 'Welcome to Table & Thyme! '+this.prompt();
        if(/^(?:clear basket|remove all|empty basket)$/.test(s)){this.cart={};return this.basket()}
        if(!this.menu.length)return 'The live menu is unavailable. Please retry loading it before ordering.';
        const result=parseOrder(raw,this.menu);return result.error||this.apply(result.changes);
      }
      if(this.stage==='fulfilment'){
        if(/^(?:delivery|deliver|home delivery)$/.test(s))this.fulfilment='delivery';
        else if(/^(?:collection|collect|pickup|pick up|takeaway)$/.test(s))this.fulfilment='collection';
        else return this.prompt();
        this.customer={};this.stage='name';return this.prompt();
      }
      if(this.stage==='name'){
        const name=raw.replace(/^my name is\s+/i,'').trim();
        if(name.length<2||name.length>80||!/[\p{L}]/u.test(name)||/[\d\n]/.test(name))return 'Please enter a name (2–80 letters/characters, no digits).';
        this.customer.name=name;this.stage='phone';return this.prompt();
      }
      if(this.stage==='phone'){
        const phone=raw.replace(/^my (?:phone|number) is\s+/i,'').trim();
        if(!validPhone(phone))return 'Please enter a valid-looking phone number (10–15 digits, optional +).';
        this.customer.phone=phone;this.stage=this.fulfilment==='delivery'?'address':'confirm';return this.stage==='confirm'?this.review():this.prompt();
      }
      if(this.stage==='address'){
        if(raw.length<8||raw.length>240||!/[\p{L}]/u.test(raw)||!(/\d/.test(raw)||/\b(flat|house|unit|cottage|building)\b/i.test(raw)))return 'Please enter a full address with a house/flat number or building name, street and town.';
        this.customer.address=raw;this.stage='postcode';return this.prompt();
      }
      if(this.stage==='postcode'){
        if(!validPostcode(raw))return 'Please enter a full UK postcode (for example SW1A 1AA).';
        this.customer.postcode=postcode(raw);this.stage='confirm';return this.review();
      }
      if(this.stage==='confirm'){
        if(!/^(?:confirm|confirm details|yes|yes confirm)$/.test(s))return 'Please confirm the displayed details or choose Edit details.';
        this.stage='payment';this.pendingRef=this.makeId();return 'Details confirmed. Your mock payment link is ready for '+money(this.total())+'. No real payment or checkout.';
      }
      if(this.stage==='payment')return this.prompt();
      return this.prompt();
    }
    pay(){
      if(this.stage!=='payment'||!this.pendingRef||!this.lines().length)throw Error('No confirmed mock payment is pending.');
      const order={id:this.pendingRef,demo:true,createdAt:new Date().toISOString(),updatedAt:new Date().toISOString(),customer:{...this.customer},fulfilment:this.fulfilment,items:this.lines().map(({id,name,pence,quantity})=>({id,name,pence,quantity})),totalPence:this.total(),paymentStatus:'Simulated paid — no money taken',status:'New',eta:SETTINGS[this.fulfilment+'Eta']};
      saveOrder(this.storage,order);this.order=order;this.stage='done';return ['Demo order confirmed — '+order.id,this.basket(),order.fulfilment==='delivery'?'Deliver to: '+order.customer.address+', '+order.customer.postcode:'Collect at Table & Thyme','Customer: '+order.customer.name,'Phone: '+order.customer.phone,'Estimated time (demo only): '+order.eta,'Mock payment successful. No money taken. No WhatsApp message or kitchen order sent.'].join('\n');
    }
  }
  return {STORE,SETTINGS,money,norm,sanitizeMenu,parseOrder,readOrders,saveOrder,statuses,advanceOrder,validPhone,validPostcode,Agent};
});
