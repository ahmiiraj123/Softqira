/* Native backdrop refraction preview.
 * The generated image is a two-channel displacement vector field, not a copy
 * of anything on screen. The browser itself refracts the actual backdrop.
 * The vector field has a strictly neutral centre and a curved optical rim: its
 * strongest bend is just inside the edge, not across the whole surface.
 * Safari/WebKit uses native blur alone. No scroll handlers or faux optics. */
(function(){
 'use strict';
 if(!document.body?.classList.contains('sq-liquid'))return;
 const NS='http://www.w3.org/2000/svg';
 const browserNative=/Chrom(e|ium)|Edg\//.test(navigator.userAgent)&&!/CriOS|EdgiOS|FxiOS|iPhone|iPad|iPod/.test(navigator.userAgent)&&CSS.supports('backdrop-filter','url(#test)');
 const reduced=matchMedia('(prefers-reduced-transparency: reduce)'),contrast=matchMedia('(prefers-contrast: more)');
 const svg=document.createElementNS(NS,'svg');svg.setAttribute('width','0');svg.setAttribute('height','0');svg.setAttribute('aria-hidden','true');svg.style.cssText='position:absolute;width:0;height:0;pointer-events:none;overflow:hidden';const defs=document.createElementNS(NS,'defs');svg.append(defs);
 if(browserNative)document.body.prepend(svg);
 const chrome='header.sq-public-header,nav.mobile.sq-public-nav,.sq-l-detail,#sq-l-search-panel,.sq-cookie-banner,.sq-glass-alert,.sq-glass-color-dialog,.sq-glass-select-list,.modal-panel';
 const cards='main :is(.card,.glass,.about-card,.about-hero,.about-mission,.about-contact,.about-link-card,.about-foundation,.sq-studio-visual,.privacy-hero,.privacy-document,.privacy-contents,.qr-panel,.qr-editor,.qr-preview,.pdf-panel,.product-hero,.contact-intro,.metric,.grid article,.sq-l-spotlight,.sq-l-featured-grid,.site-search-result,.about-brand-art),main .sq-l-product:not(.sq-l-featured-grid .sq-l-product),main .privacy-footer';
 const controls=':is(header,main,nav,.sq-l-detail,.sq-glass-alert,.sq-glass-color-dialog,.sq-glass-select-list) :is(button,.btn,.pill,.favorite-toggle,.icon-btn,.sq-l-search-control,.sq-l-indicator,.iconbox,.tile-icon,.about-icon,.sq-l-art-icon,.sq-l-product-glyph,input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="color"]),textarea,select)';
 const cache=new Map(),observed=new WeakSet();
 let id=0,raf=0,visible=0;
 function node(name,attrs){const e=document.createElementNS(NS,name);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,String(v));return e}
 function filterFor(w,h,r){
  const key=[w,h,r].join(':');if(cache.has(key))return cache.get(key);
  const strength=92,band=Math.min(27,Math.max(7,Math.min(w,h)*.27),Math.max(7,r*1.15)),peak=Math.min(28,band*1.05,Math.min(w,h)*.30),mw=Math.min(w,220),mh=Math.min(h,220),c=document.createElement('canvas');c.width=mw;c.height=mh;
  const ctx=c.getContext('2d'),im=ctx.createImageData(mw,mh),d=im.data;
  for(let y=0;y<mh;y++)for(let x=0;x<mw;x++){
   const px=(x+.5)*w/mw-w/2,py=(y+.5)*h/mh-h/2,qx=Math.abs(px)-(w/2-r),qy=Math.abs(py)-(h/2-r),ax=Math.max(0,qx),ay=Math.max(0,qy),len=Math.hypot(ax,ay);
   const depth=-(len+Math.min(Math.max(qx,qy),0)-r);
   const nx=len>.001?Math.sign(px)*ax/len:qx>qy?Math.sign(px):0,ny=len>.001?Math.sign(py)*ay/len:qx>qy?0:Math.sign(py);
   // The refraction rises smoothly on entry to the rim, peaks just inside
   // it, then falls to zero towards the clear centre. Corners follow the
   // rounded rectangle normal, rather than a square or global warp.
   const t=Math.max(0,Math.min(1,depth/band)),shift=depth>0&&depth<band?peak*Math.pow(Math.sin(Math.PI*t),1.35):0,i=(y*mw+x)*4;
   d[i]=128-Math.round(nx*shift/strength*255);d[i+1]=128-Math.round(ny*shift/strength*255);d[i+2]=128;d[i+3]=255;
  }
  ctx.putImageData(im,0,0);const name='sq-native-rim-'+(++id);
  const f=node('filter',{id:name,filterUnits:'userSpaceOnUse',primitiveUnits:'userSpaceOnUse',x:0,y:0,width:w,height:h,'color-interpolation-filters':'sRGB'});
  f.append(node('feImage',{href:c.toDataURL('image/png'),x:0,y:0,width:w,height:h,preserveAspectRatio:'none',result:'lensMap'}),node('feDisplacementMap',{in:'SourceGraphic',in2:'lensMap',scale:strength,xChannelSelector:'R',yChannelSelector:'G'}));
  defs.append(f);cache.set(key,name);return name;
 }
 const resize=browserNative&&window.ResizeObserver?new ResizeObserver(schedule):null;
 function refresh(){
  raf=0;const allow=browserNative&&!reduced.matches&&!contrast.matches;document.body.dataset.glassEngine=allow?'native-refraction':reduced.matches||contrast.matches?'reduced':'blur';visible=0;
  const elements=[...new Set(document.querySelectorAll([chrome,cards,controls].join(',')))];
  for(const el of elements){
   if(el.closest('.sq-l-category-shell .card .btn')||el.matches('.sq-l-search-control .sq-l-search-toggle'))continue;
   const type=el.matches(chrome)?'chrome':el.matches(cards)?'card':'control';if(el.dataset.sqGlass!==type)el.dataset.sqGlass=type;
   if(!allow){delete el.dataset.nativeLens;el.style.removeProperty('--native-lens');continue}
   if(!observed.has(el)){observed.add(el);resize?.observe(el)}
   const w=Math.round(el.offsetWidth),h=Math.round(el.offsetHeight);if(w<14||h<14||el.closest('[hidden],[inert]')||el.matches('dialog:not([open])'))continue;
   const radius=Math.max(3,Math.min(w/2,h/2,parseFloat(getComputedStyle(el).borderTopLeftRadius)||10));
   const name=filterFor(w,h,Math.round(radius));if(el.dataset.nativeLens!==name){el.dataset.nativeLens=name;el.style.setProperty('--native-lens','url(#'+name+')')};visible++;
  }
 }
 function schedule(){if(!raf)raf=requestAnimationFrame(refresh)}
 new MutationObserver(records=>{if(records.some(r=>!svg.contains(r.target)))schedule()}).observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['open','hidden','inert','class']});
 window.addEventListener('resize',schedule,{passive:true});reduced.addEventListener?.('change',schedule);contrast.addEventListener?.('change',schedule);
 document.addEventListener('sq-glass-open',schedule);
 window.SoftqiraRefraction={refresh:schedule,frame:()=>{},getStats:()=>({mode:document.body.dataset.glassEngine,visible,filters:cache.size,simulatedLayers:0})};
 window.softqiraNativeOptics={supported:browserNative,filters:()=>cache.size};
 schedule();
})();
/* Keep all normal catalog links in this review branch rather than production. */
(function(){
 if(!location.hostname.endsWith('.softqira.pages.dev'))return;
 document.addEventListener('click',e=>{const a=e.target.closest('a[href]');if(!a)return;const u=new URL(a.href,location.href);if(['www.softqira.com','softqira.com'].includes(u.hostname))a.href=location.origin+u.pathname+u.search+u.hash;},true);
})();
