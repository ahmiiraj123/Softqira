/* Lightweight live wallpaper optics: one shared raster and one compositor
 * transform per visible surface. Source coordinates track real scroll position.
 * No per-card masks, filters, canvases, copies, pixel readback or scroll fade.
 * Safari uses native blur for actual DOM behind floating glass. */
(function(){
 'use strict';
 const wall=document.querySelector('.sq-l-wallpaper');
 if(!wall||!document.body.classList.contains('sq-liquid'))return;
 const reduce=matchMedia('(prefers-reduced-transparency: reduce)'),contrast=matchMedia('(prefers-contrast: more)');
 const chrome='header.sq-public-header,nav.mobile.sq-public-nav,.sq-l-detail,#sq-l-search-panel,.sq-cookie-banner';
 const cards='main :is(.card,.glass,.about-card,.about-hero,.about-mission,.about-contact,.about-link-card,.about-foundation,.sq-studio-visual,.privacy-hero,.privacy-document,.privacy-contents,.qr-panel,.pdf-panel,.product-hero,.contact-intro,.metric,.grid article,.sq-l-spotlight,.sq-l-featured-grid,.site-search-result,.about-brand-art),main .sq-l-product:not(.sq-l-featured-grid .sq-l-product),main .privacy-footer';
 const lenses=new Map(),boxes=new Map();
 let elements=[],dirty=true,raf=0,until=0,renders=0,updates=0,visible=0,layoutReads=0,wallBox=null;
 function make(el){
  const lens=document.createElement('span');lens.className='sq-scene-lens';lens.setAttribute('aria-hidden','true');
  const image=new Image();image.alt='';image.draggable=false;image.src='/assets/liquid-scene.webp';lens.append(image);
  if(getComputedStyle(el).position==='static')el.dataset.sqSceneAnchor='';
  el.dataset.sqSceneOwner='';el.prepend(lens);
  const obj={lens,image,key:''};lenses.set(el,obj);return obj;
 }
 function remove(el,obj){obj.lens.remove();delete el.dataset.sqSceneOwner;delete el.dataset.sqSceneAnchor;lenses.delete(el);boxes.delete(el)}
 function readBox(el){layoutReads++;const r=el.getBoundingClientRect();return {x:r.left,y:r.top,w:r.width,h:r.height}}
 function layout(){
  const sx=window.scrollX,sy=window.scrollY;
  wallBox=readBox(wall);
  elements=[...new Set(document.querySelectorAll(chrome+','+cards))].filter(el=>el.isConnected&&!el.closest('[hidden],[inert]'));
  // Only paint an outer card, rather than layering effects over nested cards.
  const cardSet=new Set(elements.filter(el=>!el.matches(chrome)));
  elements=elements.filter(el=>el.matches(chrome)||!Array.from(cardSet).some(parent=>parent!==el&&parent.contains(el)));
  boxes.clear();
  for(const el of elements){
   if(el.matches(chrome))continue;
   const r=readBox(el);if(r.w>14&&r.h>14)boxes.set(el,{x:r.x+sx,y:r.y+sy,w:r.w,h:r.h});
  }
  for(const [el,obj] of lenses)if(!el.isConnected)remove(el,obj);
  dirty=false;
 }
 function render(){
  raf=0;if(document.hidden||reduce.matches||contrast.matches)return;
  if(dirty||!wallBox)layout();
  const v=wallBox,sx=window.scrollX,sy=window.scrollY;if(!v.w||!v.h)return;
  const base=Math.max(v.w/780,v.h/1200),bw=780*base,bh=1200*base,bx=v.x+(v.w-bw)/2,by=v.y+(v.h-bh)/2;
  const measures=[];
  for(const el of elements){
   const floating=el.matches(chrome);
   if(el.matches('dialog:not([open])')||!el.isConnected||el.closest('[hidden],[inert]'))continue;
   let r;
   if(floating)r=readBox(el);else{const b=boxes.get(el);if(!b)continue;r={x:b.x-sx,y:b.y-sy,w:b.w,h:b.h}}
   if(r.w<14||r.h<14||r.y+r.h < -260||r.y>v.y+v.h+260||r.x+r.w<v.x||r.x>v.x+v.w)continue;
   const priority=floating?-10000:r.y+r.h>v.y&&r.y<v.y+v.h?0:1+Math.min(Math.abs(r.y+r.h-v.y),Math.abs(r.y-v.y-v.h));
   measures.push({el,r,floating,priority});
  }
  measures.sort((a,b)=>a.priority-b.priority);
  const selected=measures.slice(0,16);visible=0;
  for(const {el,r,floating} of selected){
   const obj=lenses.get(el)||make(el),{image}=obj;
   const key=[r.x,r.y,r.w,r.h,bx,by,bw,bh].map(x=>Math.round(x*10)/10).join('/');
   if(key!==obj.key){
    obj.key=key;
    const cx=r.x+r.w/2,cy=r.y+r.h/2;
    // Genuine magnification about the real scene point beneath this surface.
    // Bound image remains with card during asynchronous native scrolling.
    const m=floating?1.13:Math.min(1.20,1+32/Math.max(120,r.w/2));
    if(image.dataset.size!==bw+'/'+bh){image.style.width=bw+'px';image.style.height=bh+'px';image.dataset.size=bw+'/'+bh}
    image.style.transform='translate3d('+(cx+(bx-cx)*m-r.x)+'px,'+(cy+(by-cy)*m-r.y)+'px,0) scale('+m+')';
    updates++;
   }
   visible++;
  }
  // Keep already-created local layers on connected cards. No detach/reinsert or
  // repaint-after-scroll behaviour while the browser is flinging the page.
  renders++;if(performance.now()<until)schedule();
 }
 function schedule(){if(!raf)raf=requestAnimationFrame(render)}
 function refresh(){dirty=true;schedule()}
 function animate(){dirty=true;until=performance.now()+480;schedule()}
 window.addEventListener('scroll',schedule,{capture:true,passive:true});
 window.addEventListener('resize',refresh,{passive:true});window.visualViewport?.addEventListener('resize',refresh,{passive:true});window.visualViewport?.addEventListener('scroll',schedule,{passive:true});
 document.addEventListener('sq-glass-open',animate);document.addEventListener('transitionend',refresh);
 const main=document.querySelector('main');if(main&&window.ResizeObserver)new ResizeObserver(refresh).observe(main);
 new MutationObserver(records=>{if(records.some(r=>r.type==='attributes'&&!r.target.closest?.('.sq-scene-lens')||r.type==='childList'&&[...r.addedNodes,...r.removedNodes].some(n=>n.nodeType===1&&!n.matches('.sq-scene-lens'))))refresh()}).observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['open','hidden','inert','class']});
 function prefs(){if(reduce.matches||contrast.matches){for(const [el,obj] of lenses)remove(el,obj)}else refresh()}
 reduce.addEventListener?.('change',prefs);contrast.addEventListener?.('change',prefs);window.addEventListener('pageshow',refresh);
 window.SoftqiraRefraction={refresh,frame:schedule,getStats:()=>({mode:'live-scene',visible,renders,updates,lenses:lenses.size,layoutReads})};refresh();
})();
