/* Live optical magnification of the actual fixed wallpaper, not decorative
 * card artwork. Each clipped lens uses a shared image and compositor transforms.
 * No canvas, pixel readback, repaint-after-scroll timer or viewport overlay.
 * Chrome uses native backdrop blur for arbitrary DOM under floating controls. */
(function(){
 'use strict';
 const wall=document.querySelector('.sq-l-wallpaper');
 if(!wall||!document.body.classList.contains('sq-liquid'))return;
 const reduce=matchMedia('(prefers-reduced-transparency: reduce)'),contrast=matchMedia('(prefers-contrast: more)');
 const chrome='header.sq-public-header,nav.mobile.sq-public-nav,.sq-l-detail,#sq-l-search-panel,.sq-cookie-banner';
 const cards='main :is(.card,.glass,.about-card,.about-hero,.about-mission,.about-contact,.about-link-card,.about-foundation,.sq-studio-visual,.privacy-hero,.privacy-document,.privacy-contents,.qr-panel,.pdf-panel,.product-hero,.contact-intro,.metric,.grid article,.sq-l-spotlight,.sq-l-featured-grid,.site-search-result,.about-brand-art),main .sq-l-product:not(.sq-l-featured-grid .sq-l-product),main .privacy-footer';
 const lenses=new Map();
 let elements=[],dirty=true,raf=0,until=0,renders=0,updates=0,visible=0;
 function make(el){
  const lens=document.createElement('span');lens.className='sq-scene-lens';lens.setAttribute('aria-hidden','true');
  // Each region is a genuinely transformed view of the same scene: its scale
  // differs along the edges, reproducing the change in optical power of glass.
  const images=[];
  for(const cls of ['sq-scene-core','sq-scene-edge-x','sq-scene-edge-y']){
   const part=document.createElement('span');part.className=cls;const image=new Image();image.alt='';image.draggable=false;image.src='/assets/liquid-scene.svg';part.append(image);lens.append(part);images.push(image);
  }
  if(getComputedStyle(el).position==='static')el.dataset.sqSceneAnchor='';
  el.dataset.sqSceneOwner='';el.prepend(lens);
  const obj={lens,images,key:''};lenses.set(el,obj);return obj;
 }
 function remove(el,obj){obj.lens.remove();delete el.dataset.sqSceneOwner;delete el.dataset.sqSceneAnchor;lenses.delete(el)}
 function render(){
  raf=0;if(document.hidden||reduce.matches||contrast.matches)return;
  if(dirty){elements=[...new Set(document.querySelectorAll(chrome+','+cards))];dirty=false}
  const v=wall.getBoundingClientRect();if(!v.width||!v.height)return;
  const base=Math.max(v.width/780,v.height/1200),bw=780*base,bh=1200*base;
  const bx=v.left+(v.width-bw)/2,by=v.top+(v.height-bh)/2;
  const candidates=[];
  for(const el of elements){
   if(!el.isConnected||el.closest('[hidden],[inert]')||el.matches('dialog:not([open])'))continue;
   const r=el.getBoundingClientRect();
   if(r.width<14||r.height<14||r.bottom<-320||r.top>v.bottom+320||r.left>v.right||r.right<v.left)continue;
   const floating=el.matches(chrome),priority=floating?-10000:r.bottom>v.top&&r.top<v.bottom?0:1+Math.min(Math.abs(r.bottom-v.top),Math.abs(r.top-v.bottom));
   candidates.push({el,r,floating,priority});
  }
  candidates.sort((a,b)=>a.priority-b.priority);
  const selected=candidates.slice(0,24),keep=new Set(selected.map(x=>x.el));visible=0;
  for(const {el,r,floating} of selected){
   const obj=lenses.get(el)||make(el);
   const key=[r.left,r.top,r.width,r.height,bx,by,bw,bh].map(x=>Math.round(x*10)/10).join('/');
   if(key!==obj.key){
    obj.key=key;
    // All transforms are centred on the world point beneath the card centre.
    // When the card changes position, its source scene changes in the same
    // browser frame. There is no fixed painting pasted to the card.
    const cx=r.left+r.width/2,cy=r.top+r.height/2;
    const x=bw>0?Math.min(.30,50/Math.max(80,r.width/2)):.2;
    const y=bh>0?Math.min(.32,50/Math.max(80,r.height/2)):.2;
    const powers=[[1.06,1.06],[1+x,1.08],[1.08,1+y]];
    for(let i=0;i<3;i++){
     const [mx,my]=powers[i],img=obj.images[i];
     if(img.dataset.size!==bw+'/'+bh){img.style.width=bw+'px';img.style.height=bh+'px';img.dataset.size=bw+'/'+bh}
     img.style.transform='translate3d('+(cx+(bx-cx)*mx-r.left)+'px,'+(cy+(by-cy)*my-r.top)+'px,0) scale('+mx+','+my+')';
    }
    updates++;
   }
   visible++;
  }
  for(const [el,obj] of lenses)if(!keep.has(el))remove(el,obj);
  renders++;if(performance.now()<until)schedule();
 }
 function schedule(){if(!raf)raf=requestAnimationFrame(render)}
 function refresh(){dirty=true;schedule()}
 function animate(){dirty=true;until=performance.now()+600;schedule()}
 window.addEventListener('scroll',schedule,{capture:true,passive:true});window.addEventListener('resize',refresh,{passive:true});window.visualViewport?.addEventListener('resize',refresh,{passive:true});window.visualViewport?.addEventListener('scroll',schedule,{passive:true});
 document.addEventListener('sq-glass-open',animate);document.addEventListener('transitionrun',animate);document.addEventListener('transitionend',refresh);
 new MutationObserver(records=>{if(records.some(r=>r.type==='attributes'||[...r.addedNodes,...r.removedNodes].some(n=>n.nodeType===1&&!n.matches('.sq-scene-lens'))))refresh()}).observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['open','hidden','inert','class']});
 function prefs(){if(reduce.matches||contrast.matches){for(const [el,obj] of lenses)remove(el,obj)}else refresh()}
 reduce.addEventListener?.('change',prefs);contrast.addEventListener?.('change',prefs);window.addEventListener('pageshow',refresh);
 window.SoftqiraRefraction={refresh,frame:schedule,getStats:()=>({mode:'live-scene',visible,renders,updates,lenses:lenses.size})};refresh();
})();
