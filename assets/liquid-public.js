/* Public catalogue motion: real anchors and real auth remain authoritative.
   A small critically-damped spring is retargetable and never delays navigation. */
(function(){
 'use strict';if(!document.body?.classList.contains('sq-liquid'))return;
 const reduce=matchMedia('(prefers-reduced-motion: reduce)'),mobile=()=>matchMedia('(max-width:900px)').matches;
 const states=new Map();let raf=0,last=0;
 function spring(el,target,apply,{response=.34,damping=1,from=null,velocity=null,onDone=null}={}){
  let prev=states.get(el),x=prev?.x||{...(from||target)},v=prev?.v||Object.fromEntries(Object.keys(target).map(k=>[k,0]));
  if(from)Object.assign(x,from);if(velocity)Object.assign(v,velocity);
  let s={x,v,target:{...target},apply,response,damping,onDone};states.set(el,s);
  if(reduce.matches){Object.assign(x,target);apply(x);states.delete(el);onDone?.();return;}
  if(!raf){last=performance.now();raf=requestAnimationFrame(frame)}
 }
 function frame(now){
  let dt=Math.min(.06,Math.max(.001,(now-last)/1000));last=now;
  for(const [el,s] of states){
   if(!el.isConnected){states.delete(el);continue}let done=true,w=2*Math.PI/s.response,steps=Math.max(1,Math.ceil(dt/.008));
   for(const k of Object.keys(s.target)){for(let i=0;i<steps;i++){let t=dt/steps,a=w*w*(s.target[k]-s.x[k])-2*s.damping*w*s.v[k];s.v[k]+=a*t;s.x[k]+=s.v[k]*t}
    if(Math.abs(s.target[k]-s.x[k])>(k==='scale'||k==='stretch'?.0015:.16)||Math.abs(s.v[k])>(k==='scale'||k==='stretch'?.008:.6))done=false;}
   if(done){Object.assign(s.x,s.target);for(const k in s.v)s.v[k]=0;}
   s.apply(s.x);if(done){states.delete(el);s.onDone?.()}
  }
  if(states.size)raf=requestAnimationFrame(frame);else raf=0;
 }
 let press=new Map();
 document.addEventListener('pointerdown',e=>{
  if(e.button!==0||reduce.matches)return;let el=e.target.closest('.sq-liquid .btn,.sq-liquid .sq-l-product,.sq-liquid .sq-l-close,.sq-liquid .favorite-toggle');
  if(!el||el.disabled||el.closest('nav')||el.closest('.sq-l-category-shell'))return;
  el.classList.add('sq-l-press');let r=el.getBoundingClientRect();
  el.style.setProperty('--press-x',Math.max(0,Math.min(100,(e.clientX-r.left)/r.width*100))+'%');
  el.style.setProperty('--press-y',Math.max(0,Math.min(100,(e.clientY-r.top)/r.height*100))+'%');
  press.set(e.pointerId,el);spring(el,{scale:.965},v=>el.style.setProperty('--press-scale',v.scale),{from:states.get(el)?.x||{scale:1},response:.25});
 },{passive:true});
 for(const type of ['pointerup','pointercancel'])document.addEventListener(type,e=>{const el=press.get(e.pointerId);if(!el)return;press.delete(e.pointerId);spring(el,{scale:1},v=>el.style.setProperty('--press-scale',v.scale),{response:.3,from:states.get(el)?.x||{scale:.965},onDone:()=>{el.classList.remove('sq-l-press');el.style.removeProperty('--press-scale')}})},{passive:true});
 const navs=[...document.querySelectorAll('header.sq-public-header nav.sq-public-nav,nav.mobile.sq-public-nav')];
 let drag=null,suppress=false;
 function geom(a){return {left:a.offsetLeft,top:a.offsetTop,w:a.offsetWidth,h:a.offsetHeight,stretch:1}}
 function capsule(nav){let p=nav.querySelector('.sq-l-indicator');if(!p){p=document.createElement('span');p.className='sq-l-indicator';p.setAttribute('aria-hidden','true');nav.prepend(p)}return p}
 function selected(nav){return nav.querySelector('a[aria-current="page"],a.active')}
 function applyCapsule(el,x){const w=el.offsetWidth||x.w,h=el.offsetHeight||x.h;el.style.transform='translate3d('+(x.left+(x.w-w)/2)+'px,'+(x.top+(x.h-h)/2)+'px,0) scale('+Math.max(.85,Math.min(1.45,x.w/w*x.stretch))+','+(x.h/h)+')';el._sqPosition={...x}}
 function place(nav,a,animate=false){
  if(!nav.getClientRects().length)return;const p=capsule(nav);
  if(!a){p.style.opacity='0';nav.removeAttribute('data-lens-ready');return}
  const g=geom(a),prev=p._sqPosition||g;p.style.width=g.w+'px';p.style.height=g.h+'px';p.style.opacity='1';nav.dataset.lensReady='';
  if(animate&&!reduce.matches){spring(p,g,x=>applyCapsule(p,x),{from:{...prev,stretch:1+Math.min(.19,Math.abs(g.left-prev.left)/Math.max(g.w,1)*.08)},response:.36})}
  else{states.delete(p);applyCapsule(p,g)}
 }
 function sync(){for(const nav of navs)if(!drag||drag.nav!==nav)place(nav,selected(nav))}
 for(const nav of navs){
  if(!nav.classList.contains('mobile'))continue;
  nav.addEventListener('pointerdown',e=>{let a=e.target.closest('a[data-site-nav]');if(!a||e.button!==0||reduce.matches)return;let p=capsule(nav);drag={nav,id:e.pointerId,start:e.clientX,y:e.clientY,origin:p._sqPosition?.left??geom(a).left,lastX:e.clientX,lastT:performance.now(),velocity:0,moved:false};},{passive:true});
  nav.addEventListener('pointermove',e=>{let d=drag;if(!d||e.pointerId!==d.id)return;let dx=e.clientX-d.start,dy=e.clientY-d.y;if(!d.moved){if(Math.abs(dx)<8||Math.abs(dx)<Math.abs(dy))return;d.moved=true;nav.setPointerCapture(e.pointerId)}e.preventDefault();
   let now=performance.now(),dt=Math.max(.008,(now-d.lastT)/1000);d.velocity=.6*d.velocity+.4*(e.clientX-d.lastX)/dt;d.lastX=e.clientX;d.lastT=now;
   let as=[...nav.querySelectorAll('a[data-site-nav]')],min=geom(as[0]).left,max=geom(as.at(-1)).left,raw=d.origin+dx,left=raw<min?min+(raw-min)*.24:raw>max?max+(raw-max)*.24:raw;
   const nearest=as.reduce((best,a)=>Math.abs(geom(a).left-left)<Math.abs(geom(best).left-left)?a:best,as[0]),g=geom(nearest),p=capsule(nav);states.delete(p);p.style.width=g.w+'px';p.style.height=g.h+'px';p.style.opacity='1';g.left=left;g.stretch=1+Math.min(.24,Math.abs(d.velocity)/2500);applyCapsule(p,g);d.nearest=nearest;
  },{passive:false});
  function release(e,cancel=false){let d=drag;if(!d||d.id!==e.pointerId)return;drag=null;if(!d.moved)return;suppress=true;setTimeout(()=>suppress=false,150);
   let p=capsule(nav),as=[...nav.querySelectorAll('a[data-site-nav]')],project=(p._sqPosition?.left??d.origin)+Math.max(-100,Math.min(100,(performance.now()-d.lastT>100?0:d.velocity)*.075)),nearest=as.reduce((best,a)=>Math.abs(geom(a).left-project)<Math.abs(geom(best).left-project)?a:best,as[0]);
   if(cancel){place(nav,selected(nav),true);return}place(nav,nearest,true);if(nearest!==selected(nav))location.assign(nearest.href)
  }
  nav.addEventListener('pointerup',e=>release(e));nav.addEventListener('pointercancel',e=>release(e,true));
  nav.addEventListener('click',e=>{if(suppress){e.preventDefault();e.stopImmediatePropagation()}},{capture:true});
 }
 window.addEventListener('resize',sync,{passive:true});window.addEventListener('hashchange',()=>requestAnimationFrame(sync));window.addEventListener('pageshow',sync);
 requestAnimationFrame(sync);
 // A close threshold based on actual travel, not a brief fast accidental gesture.
 let sheetState=null,grabDrag=null,closeTimer=0,suppressSheetClick=false;
 const dim=document.createElement('div');dim.className='sq-l-sheet-dim';dim.hidden=true;dim.setAttribute('aria-hidden','true');document.body.append(dim);
 document.addEventListener('pointerdown',()=>{document.documentElement.dataset.sqInput='pointer'},{capture:true,passive:true});
 document.addEventListener('keydown',e=>{if(e.key==='Tab'||e.key.startsWith('Arrow'))document.documentElement.dataset.sqInput='keyboard'},{capture:true});
 function applySheet(dialog,x){dialog.style.transform=mobile()?'translate3d(0,'+x.pos+'px,0)':'translate3d('+x.pos+'px,0,0)';dialog._sqPos=x.pos;const extent=(mobile()?dialog.offsetHeight:dialog.offsetWidth)+24;dim.style.opacity=String(Math.max(0,Math.min(1,1-x.pos/extent)));window.SoftqiraRefraction?.frame?.()}
 function finishSheet(dialog){clearTimeout(closeTimer);if(dialog.open)dialog.close();states.delete(dialog);dialog.style.transform='';dim.style.opacity='0';dim.hidden=true;if(sheetState){document.body.style.overflow=sheetState.overflow;sheetState.source?.focus({preventScroll:true})}sheetState=null;grabDrag=null}
 function closeSheet(dialog){if(!dialog.open)return;clearTimeout(closeTimer);closeTimer=setTimeout(()=>finishSheet(dialog),reduce.matches?0:500);let off=(mobile()?dialog.offsetHeight:dialog.offsetWidth)+24;spring(dialog,{pos:off},x=>applySheet(dialog,x),{from:{pos:dialog._sqPos||0},response:.33,onDone:()=>finishSheet(dialog)})}
 function openSheet(dialog,source){if(!dialog?.showModal)return false;clearTimeout(closeTimer);if(dialog.open){spring(dialog,{pos:0},x=>applySheet(dialog,x),{response:.32});return true}
  sheetState={source,overflow:document.body.style.overflow};document.body.style.overflow='hidden';dim.style.opacity='0';dim.hidden=false;dialog.showModal();const off=(mobile()?dialog.offsetHeight:dialog.offsetWidth)+24;applySheet(dialog,{pos:off});spring(dialog,{pos:0},x=>applySheet(dialog,x),{from:{pos:off},response:.34});return true
 }
 const dialog=document.getElementById('sq-liquid-detail');
 if(dialog){
  const scroll=dialog.querySelector('.sq-l-sheet-scroll');
  dialog.querySelector('.sq-l-close')?.addEventListener('click',()=>closeSheet(dialog));dialog.addEventListener('cancel',e=>{e.preventDefault();closeSheet(dialog)});
  dialog.addEventListener('click',e=>{if(suppressSheetClick){e.preventDefault();e.stopImmediatePropagation();return}if(e.target!==dialog)return;let r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)closeSheet(dialog)},{capture:true});
  function begin(id,x,y,target){if(!mobile()||!dialog.open||target===dialog||target.closest('input,textarea,select'))return;grabDrag={id,x,y,from:dialog._sqPos||0,pos:0,moved:false,history:[{y,t:performance.now()}]};}
  function move(id,x,y,event){const d=grabDrag;if(!d||d.id!==id)return;
   const dx=x-d.x,dy=y-d.y;
   if(!d.moved){
    if(Math.abs(dx)>Math.abs(dy)||dy<-8||scroll?.scrollTop>1){grabDrag=null;return}
    if(dy<10)return;
    if(event.cancelable===false){grabDrag=null;return}
    d.moved=true;clearTimeout(closeTimer);states.delete(dialog);
   }
   if(event.cancelable)event.preventDefault();
   d.pos=Math.max(0,d.from+dy);d.history.push({y,t:performance.now()});d.history=d.history.slice(-5);applySheet(dialog,{pos:d.pos})
  }
  function end(id,cancel=false){const d=grabDrag;if(!d||d.id!==id)return;grabDrag=null;if(!d.moved)return;
   suppressSheetClick=true;setTimeout(()=>suppressSheetClick=false,400);
   const first=d.history[0],last=d.history.at(-1),v=cancel||performance.now()-last.t>120?0:Math.max(0,(last.y-first.y)/Math.max(.03,(last.t-first.t)/1000));
   const distance=Math.max(82,dialog.offsetHeight*.31);
   const dismiss=!cancel&&(d.pos>=distance||(d.pos>=65&&v>=650&&d.pos+v*.06>=distance));
   clearTimeout(closeTimer);if(dismiss)closeTimer=setTimeout(()=>finishSheet(dialog),500);
   spring(dialog,{pos:dismiss?dialog.offsetHeight+24:0},x=>applySheet(dialog,x),{from:{pos:d.pos},velocity:{pos:dismiss?Math.min(v,1400):0},response:.34,onDone:dismiss?()=>finishSheet(dialog):null})
  }
  // Touch handlers allow a real inner scroller; claim downward motion only at the top.
  dialog.addEventListener('touchstart',e=>{if(e.touches.length===1){const t=e.changedTouches[0];begin(t.identifier,t.clientX,t.clientY,e.target)}},{passive:true});
  dialog.addEventListener('touchmove',e=>{if(e.touches.length!==1){if(grabDrag)end(grabDrag.id,true);return}const t=e.changedTouches[0];move(t.identifier,t.clientX,t.clientY,e)},{passive:false});
  for(const type of ['touchend','touchcancel'])dialog.addEventListener(type,e=>{for(const t of e.changedTouches)end(t.identifier,type==='touchcancel')},{passive:true});
  dialog.addEventListener('pointerdown',e=>{if(e.pointerType!=='touch'&&e.button===0)begin(e.pointerId,e.clientX,e.clientY,e.target)});
  window.addEventListener('pointermove',e=>{if(e.pointerType!=='touch')move(e.pointerId,e.clientX,e.clientY,e)},{passive:false});
  for(const type of ['pointerup','pointercancel'])window.addEventListener(type,e=>{if(e.pointerType!=='touch')end(e.pointerId,type==='pointercancel')});
  dialog.addEventListener('close',()=>{if(sheetState)finishSheet(dialog)})
 }
 // Header search progressively opens an accessible, reusable global search panel.
 const search=document.getElementById('site-search'),toggle=document.getElementById('sq-l-search-toggle'),panel=document.getElementById('sq-l-search-panel'),control=document.getElementById('sq-l-search-control'),form=document.getElementById('site-search-form');
 function syncSearch(){const visible=toggle?.getAttribute('aria-expanded')==='true'&&!!search?.value.trim();document.body.classList.toggle('sq-l-search-query',visible);if(panel){panel.inert=!visible;panel.setAttribute('aria-hidden',String(!visible))}}
 function setSearch(open,{restore=false}={}){
  if(!panel||!toggle||!search)return;
  toggle.setAttribute('aria-expanded',String(open));toggle.setAttribute('aria-label',open?'Close search':'Search Softqira');
  if(form){form.inert=!open;form.setAttribute('aria-hidden',String(!open))}syncSearch();
  document.body.classList.toggle('sq-l-search-open',open);
  if(open){search.focus({preventScroll:true});document.dispatchEvent(new Event('sq-glass-open'))}
  else{if(search.value){search.value='';search.dispatchEvent(new Event('input',{bubbles:true}))}if(restore)toggle.focus({preventScroll:true})}window.SoftqiraRefraction?.refresh()
 }
 toggle?.addEventListener('click',()=>setSearch(toggle.getAttribute('aria-expanded')!=='true',{restore:true}));
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&toggle?.getAttribute('aria-expanded')==='true'){e.preventDefault();e.stopPropagation();setSearch(false,{restore:true})}},{capture:true});
 document.addEventListener('pointerdown',e=>{if(toggle?.getAttribute('aria-expanded')==='true'&&!panel.contains(e.target)&&!control?.contains(e.target))setSearch(false)},{passive:true});
 search?.addEventListener('input',syncSearch);document.getElementById('site-search-clear')?.addEventListener('click',()=>requestAnimationFrame(syncSearch));
 window.SoftqiraLiquid={openSheet,refresh:()=>window.SoftqiraRefraction?.refresh(),sync};
})();

// CSS fixed wallpaper and compositor-native blur keep the surface alive as content
// scrolls. No canvas sampling or pixel copying is performed in a scroll handler.
// Safari receives a lightweight translucent fallback, with optical edge highlights.
// Native backdrop displacement where the engine actually implements reference filters.
// Safari/Gecko retain the optical scene canvas and true CSS blur. No copying arbitrary
// page or user information into images. Controls and all text stay above the lens.
(function(){
 if(!document.body?.classList.contains('sq-liquid'))return;const NS='http://www.w3.org/2000/svg',svg=document.createElementNS(NS,'svg');svg.setAttribute('width','0');svg.setAttribute('height','0');svg.setAttribute('aria-hidden','true');svg.style.cssText='position:absolute;width:0;height:0;pointer-events:none;overflow:hidden';const defs=document.createElementNS(NS,'defs');svg.append(defs);document.body.prepend(svg);
 const browserNative=matchMedia('(min-width:901px)').matches&&/Chrom(e|ium)|Edg\//.test(navigator.userAgent)&&!/CriOS|EdgiOS/.test(navigator.userAgent)&&CSS.supports('backdrop-filter','url(#test)');
 const reduceTransparency=matchMedia('(prefers-reduced-transparency: reduce)'),highContrast=matchMedia('(prefers-contrast: more)');
 const list=[['header','header.sq-public-header'],['search','#sq-l-search-control'],['dock','nav.mobile.sq-public-nav'],['indicator','nav.mobile .sq-l-indicator'],['sheet','#sq-liquid-detail']];
 let count=0;
 function configure(id,el){
   const w=Math.round(el.offsetWidth),h=Math.round(el.offsetHeight);if(w<20||h<20)return;
   const r=Math.min(w/2,h/2,parseFloat(getComputedStyle(el).borderTopLeftRadius)||28);const strength=id==='sheet'?65:id==='header'?42:54;
   const mapW=Math.min(w,180),mapH=Math.min(h,180),c=document.createElement('canvas');c.width=mapW;c.height=mapH;let cx=c.getContext('2d'),im=cx.createImageData(mapW,mapH),d=im.data,band=Math.min(r,27);
   for(let y=0;y<mapH;y++)for(let x=0;x<mapW;x++){
     let a=(x+.5)*w/mapW-w/2,b=(y+.5)*h/mapH-h/2,qx=Math.abs(a)-(w/2-r),qy=Math.abs(b)-(h/2-r),ax=Math.max(0,qx),ay=Math.max(0,qy),l=Math.hypot(ax,ay),dep=-(l+Math.min(Math.max(qx,qy),0)-r);
     let nx=0,ny=0;if(l>.001){nx=Math.sign(a)*ax/l;ny=Math.sign(b)*ay/l}else if(qx>qy)nx=Math.sign(a);else ny=Math.sign(b);
     const t=Math.max(0,Math.min(1,dep/band)),base=(1-t)*(1-t);const shift=Math.min(31,band*1.16)*base;
     let i=(y*mapW+x)*4;d[i]=128-Math.round(nx*shift/strength*255);d[i+1]=128-Math.round(ny*shift/strength*255);d[i+2]=128;d[i+3]=255;
   }
   cx.putImageData(im,0,0);
   let f=document.getElementById('lens-'+id);if(!f){f=document.createElementNS(NS,'filter');f.id='lens-'+id;defs.append(f);count++}else f.replaceChildren();
   f.setAttribute('x','0');f.setAttribute('y','0');f.setAttribute('width','100%');f.setAttribute('height','100%');f.setAttribute('color-interpolation-filters','sRGB');
   const img=document.createElementNS(NS,'feImage');img.setAttribute('href',c.toDataURL('image/png'));img.setAttribute('x','0');img.setAttribute('y','0');img.setAttribute('width','100%');img.setAttribute('height','100%');img.setAttribute('preserveAspectRatio','none');img.setAttribute('result','lensMap');
   const displacement=document.createElementNS(NS,'feDisplacementMap');displacement.setAttribute('in','SourceGraphic');displacement.setAttribute('in2','lensMap');displacement.setAttribute('scale',String(strength));displacement.setAttribute('xChannelSelector','R');displacement.setAttribute('yChannelSelector','G');
   f.append(img,displacement);el.dataset.nativeLens=id;el.style.setProperty('--native-lens','url(#lens-'+id+')');
 }
 function update(){
   if(browserNative&&!reduceTransparency.matches&&!highContrast.matches){for(const [id,query] of list){const el=document.querySelector(query);if(el&&el.getClientRects().length)configure(id,el)}}
 }
 let resizeWait=0;window.addEventListener('resize',()=>{clearTimeout(resizeWait);resizeWait=setTimeout(update,100)});
 const dlg=document.getElementById('sq-liquid-detail');if(dlg)new MutationObserver(()=>{if(dlg.open){update();setTimeout(update,150)}}).observe(dlg,{attributes:true,attributeFilter:['open']});
 document.addEventListener('sq-glass-open',()=>{update();setTimeout(update,230)});
 requestAnimationFrame(()=>{update();setTimeout(update,180)});
 window.softqiraNativeOptics={supported:browserNative,filters:()=>count};
})();
