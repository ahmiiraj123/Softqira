/* Presentation only. All writes and navigation that affect orders remain in the
   existing application handlers; this layer only exposes those same actions. */
(() => {
  const $ = id => document.getElementById(id);
  const icons = {
    home:'<path d="M3 10.5 12 3l9 7.5V21H3zM9 21v-7h6v7"/>',
    scan:'<path d="M3 8V3h5m8 0h5v5m0 8v5h-5m-8 0H3v-5M7 7h3v3H7zm7 0h3v3h-3zM7 14h3v3H7zm7 0h3v3h-3z"/>',
    menu:'<path d="M4 6h16M4 12h16M4 18h16"/>',
    basket:'<path d="M4 8h16l-2 13H6L4 8ZM8 8l4-5 4 5M9 12v5m6-5v5"/>',
    orders:'<rect x="5" y="5" width="14" height="16" rx="2"/><path d="M9 5V3h6v2M9 10h6m-6 4h6"/>',
    more:'<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
    help:'<path d="M9 18h6M10 21h4M5 15h14l-2-3V8a5 5 0 0 0-10 0v4l-2 3Z"/>'
  };
  const svg = k => '<svg viewBox="0 0 24 24" aria-hidden="true">'+icons[k]+'</svg>';
  const jump = node => node?.scrollIntoView({block:'start'});
  const nav = document.querySelector('.warm-bottom-nav');
  if (!nav) return;
  for (const b of nav.querySelectorAll('[data-warm-icon]')) b.insertAdjacentHTML('afterbegin',svg(b.dataset.warmIcon));
  if (document.body.classList.contains('tt-menu')) {
    const menu = $('menu'), detail = $('ttDishDetail'), cart = $('cartLines');
    let selectedId = '';
    let selectedCard = null;
    const photos = new Map();
    const currentCard = () => [...menu.querySelectorAll('[data-add]')].find(b=>b.dataset.add===selectedId)?.closest('.item') || (selectedCard?.isConnected?selectedCard:null);
    function prepareMenu() {
      const all = $('categoryTrack')?.querySelector('[data-cat="All"].active');
      const feature = all && !$('search').value.trim() ? [...menu.querySelectorAll('.item')].find(c=>c.querySelector('.dishart img') && c.querySelector('[data-add]')) : null;
      menu.querySelectorAll('.item').forEach(card => {
        card.classList.toggle('tt-featured',card===feature);
        const art=card.querySelector('.dishart'), name=card.querySelector('h3')?.textContent, add=card.querySelector('[data-add]'), img=art?.querySelector('img');
        if (!art||!name) return;
        art.tabIndex=0;art.setAttribute('role','button');art.setAttribute('aria-label','View details for '+name);
        if(add){add.setAttribute('aria-label','Add '+name+' to basket');if(img)photos.set(add.dataset.add,img.src)}
      });
    }
    function openDetail(card) {
      const name=card.querySelector('h3')?.textContent;
      if(!name)return; selectedCard=card;selectedId=card.querySelector('[data-add]')?.dataset.add||'';
      detail.querySelector('h2').textContent=name;
      detail.querySelector('.warm-detail-price').textContent=card.querySelector('.price')?.textContent||'';
      detail.querySelector('.warm-detail-description').textContent=card.querySelector('.dishbody>p')?.textContent||'';
      const info=detail.querySelector('.warm-detail-information');
      info.replaceChildren();
      const ingredients=card.querySelector('details');
      if(ingredients){const copy=ingredients.cloneNode(true);copy.open=true;info.append(copy)}
      info.hidden=!ingredients;
      const image=detail.querySelector('img'),source=card.querySelector('.dishart img');
      image.hidden=!source;
      if(source){image.src=source.src;image.alt=name}else image.removeAttribute('src');
      const btn=detail.querySelector('.warm-detail-add');
      btn.disabled=!selectedId;btn.textContent=selectedId?'Add to basket · '+detail.querySelector('.warm-detail-price').textContent:'Currently unavailable';
      if(!detail.open)detail.showModal();
    }
    menu.addEventListener('click',e=>{const art=e.target.closest('.dishart');if(art)openDetail(art.closest('.item'))});
    menu.addEventListener('keydown',e=>{if(e.target.matches('.dishart')&&(e.key==='Enter'||e.key===' ')){e.preventDefault();openDetail(e.target.closest('.item'))}});
    detail.querySelector('.warm-detail-close').addEventListener('click',()=>detail.close());
    detail.querySelector('.warm-detail-add').addEventListener('click',()=>{
      const button=currentCard()?.querySelector('[data-add]');
      if(button&&!button.disabled){detail.close();button.click()}
    });
    new MutationObserver(prepareMenu).observe(menu,{childList:true});prepareMenu();
    const addPhotos=()=>cart.querySelectorAll('.lineitem').forEach(line=>{
      const id=line.querySelector('[data-minus]')?.dataset.minus;
      if(!photos.has(id)||line.querySelector('.warm-line-photo'))return;
      const img=document.createElement('img');img.className='warm-line-photo';img.alt='';img.src=photos.get(id);line.prepend(img);
    });
    new MutationObserver(addPhotos).observe(cart,{childList:true,subtree:true});
    const orderType=$('orderType'), tableLabel=$('tableLabel'), advance=$('warmAdvance');
    const updateAdvance=()=>{
      const tableless=!new URLSearchParams(location.search).get('table') && /no table selected|connecting to your table/i.test(tableLabel.textContent);
      advance.hidden=!(tableless&&orderType.value==='dine_in');
    };
    orderType.addEventListener('change',updateAdvance);
    new MutationObserver(updateAdvance).observe(tableLabel,{childList:true,subtree:true});
    new MutationObserver(updateAdvance).observe($('modal'),{attributes:true,attributeFilter:['style']});
    updateAdvance();
    const basket=nav.querySelector('[data-warm-action=basket]');
    const syncBasket=()=>{basket.disabled=$('checkout').disabled;basket.querySelector('span').textContent='Basket ('+$('basketCount').textContent+')';document.querySelector('.cart').classList.toggle('warm-empty',Number($('basketCount').textContent)===0)};
    new MutationObserver(syncBasket).observe($('checkout'),{attributes:true,attributeFilter:['disabled']});
    new MutationObserver(syncBasket).observe($('basketCount'),{childList:true,subtree:true});syncBasket();
    nav.querySelector('[data-warm-action=menu]').onclick=()=>jump($('menuPanel'));
    basket.onclick=()=>$('checkout').click();
    nav.querySelector('[data-warm-action=orders]').onclick=()=>{
      const back=$('returnOrderBar');
      if(back&&!back.classList.contains('hidden')){$('goBackToOrder').click();return}
      const form=$('ttTrackExisting');form.closest('details').open=true;jump(form);
    };
    nav.querySelector('[data-warm-action=home]').onclick=()=>window.scrollTo({top:0,behavior:'smooth'});
    const scan=nav.querySelector('[data-warm-action=scan]'), scanner=$('ttTableScan');
    const syncScan=()=>{
      const available=scanner && !scanner.hidden && !scanner.closest('[hidden]') && !scanner.classList.contains('hidden');
      const share=$('openShareTableHero');
      const canShare=share && !share.classList.contains('hidden') && !share.closest('.hidden');
      scan.disabled=!available&&!canShare;
      scan.querySelector('span').textContent=available?'Scan QR':canShare?'Share table':'Table';
      scan.setAttribute('aria-label',available?'Scan table QR':canShare?'Share this table':'Table already connected or unavailable');
    };
    scan.onclick=()=>{if(!scanner.hidden&&!scanner.closest('[hidden]'))scanner.click();else $('openShareTableHero')?.click()};
    const scanObserver=new MutationObserver(syncScan);
    for(const target of [scanner,$('ttScanEntry'),$('openShareTableHero'),document.querySelector('.hero')])if(target)scanObserver.observe(target,{attributes:true,attributeFilter:['hidden','class','style']});
    syncScan();
    for(const btn of nav.querySelectorAll('button'))btn.addEventListener('click',()=>{
      if(['home','menu'].includes(btn.dataset.warmAction)){nav.querySelector('[aria-current]')?.removeAttribute('aria-current');btn.setAttribute('aria-current','page')}
    });
  } else {
    nav.querySelector('[data-warm-action=orders]').onclick=()=>jump($('orderSummaryCard'));
    nav.querySelector('[data-warm-action=help]').onclick=()=>jump($('helpCard'));
    nav.querySelector('[data-warm-action=add]').onclick=()=>{
      const a=$('addMore');if(a&&!a.classList.contains('hidden')&&a.getAttribute('href')!=='#')a.click();
    };
    const sync=()=>{const a=$('addMore');nav.querySelector('[data-warm-action=add]').disabled=!a||a.classList.contains('hidden')||a.getAttribute('href')==='#'};
    new MutationObserver(sync).observe($('addMore'),{attributes:true});sync();
  }
})();
