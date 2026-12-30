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
 // Native top-layer sheet for public featured items; close restores focus.
 let sheetState=null,grabDrag=null,closeTimer=0;
 function applySheet(dialog,x){dialog.style.transform=mobile()?'translate3d(0,'+x.pos+'px,0)':'translate3d('+x.pos+'px,0,0)';dialog._sqPos=x.pos}
 function finishSheet(dialog){clearTimeout(closeTimer);if(dialog.open)dialog.close();states.delete(dialog);dialog.style.transform='';if(sheetState){document.body.style.overflow=sheetState.overflow;sheetState.source?.focus({preventScroll:true})}sheetState=null;grabDrag=null}
 function closeSheet(dialog){if(!dialog.open)return;clearTimeout(closeTimer);closeTimer=setTimeout(()=>finishSheet(dialog),reduce.matches?0:500);let off=(mobile()?dialog.offsetHeight:dialog.offsetWidth)+24;spring(dialog,{pos:off},x=>applySheet(dialog,x),{from:{pos:dialog._sqPos||0},response:.33,onDone:()=>finishSheet(dialog)})}
 function openSheet(dialog,source){if(!dialog?.showModal)return false;clearTimeout(closeTimer);if(dialog.open){spring(dialog,{pos:0},x=>applySheet(dialog,x),{response:.32});return true}
  sheetState={source,overflow:document.body.style.overflow};document.body.style.overflow='hidden';dialog.showModal();const off=(mobile()?dialog.offsetHeight:dialog.offsetWidth)+24;applySheet(dialog,{pos:off});spring(dialog,{pos:0},x=>applySheet(dialog,x),{from:{pos:off},response:.34});window.SoftqiraLiquid?.refresh();return true
 }
 const dialog=document.getElementById('sq-liquid-detail');
 if(dialog){
  dialog.querySelector('.sq-l-close')?.addEventListener('click',()=>closeSheet(dialog));dialog.addEventListener('cancel',e=>{e.preventDefault();closeSheet(dialog)});
  dialog.addEventListener('click',e=>{if(e.target!==dialog)return;let r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)closeSheet(dialog)});
  const handle=dialog.querySelector('.sq-l-grab');
  handle?.addEventListener('pointerdown',e=>{if(!mobile()||!dialog.open||reduce.matches)return;clearTimeout(closeTimer);handle.setPointerCapture(e.pointerId);states.delete(dialog);grabDrag={id:e.pointerId,start:e.clientY,from:dialog._sqPos||0,pos:dialog._sqPos||0,history:[{y:e.clientY,t:performance.now()}]};});
  handle?.addEventListener('pointermove',e=>{const d=grabDrag;if(!d||e.pointerId!==d.id)return;let pos=d.from+e.clientY-d.start;if(pos<0)pos=pos*120*.55/(120+.55*Math.abs(pos));d.pos=pos;d.history.push({y:e.clientY,t:performance.now()});d.history=d.history.slice(-5);applySheet(dialog,{pos});window.SoftqiraLiquid?.refresh()});
  function end(e,cancel=false){const d=grabDrag;if(!d||d.id!==e.pointerId)return;grabDrag=null;let first=d.history[0],last=d.history.at(-1),v=cancel?0:(last.y-first.y)/Math.max(.02,(last.t-first.t)/1000),projection=d.pos+v*.09;const dismiss=!cancel&&projection>dialog.offsetHeight*.30;clearTimeout(closeTimer);if(dismiss)closeTimer=setTimeout(()=>finishSheet(dialog),500);spring(dialog,{pos:dismiss?dialog.offsetHeight+24:0},x=>applySheet(dialog,x),{from:{pos:d.pos},velocity:{pos:v},response:.34,onDone:dismiss?()=>finishSheet(dialog):null})}
  handle?.addEventListener('pointerup',e=>end(e));handle?.addEventListener('pointercancel',e=>end(e,true));dialog.addEventListener('close',()=>{if(sheetState)finishSheet(dialog)})
 }
 let search=document.getElementById('site-search');function searchState(){document.querySelector('.sq-l-home')?.classList.toggle('sq-l-searching',!!search?.value.trim());window.SoftqiraLiquid?.refresh()}
 search?.addEventListener('input',searchState);document.getElementById('site-search-clear')?.addEventListener('click',()=>requestAnimationFrame(searchState));document.getElementById('site-search-examples')?.addEventListener('click',()=>requestAnimationFrame(searchState));
 window.SoftqiraLiquid={openSheet,refresh:()=>{},sync};
})();

// Render one public decorative scene. No DOM screenshots, personal information, or
// third-party library. Each card samples an optically displaced portion of this exact scene.
// This gives Safari and Chromium the same card refraction even without CSS SVG backdrop filters.
(function(){
 if(!document.body?.classList.contains('sq-liquid')||!document.querySelector('main'))return;const scene=document.createElement('canvas');scene.id='crystal-scene';scene.setAttribute('aria-hidden','true');document.body.prepend(scene);
 const ctx=scene.getContext('2d',{willReadFrequently:true});if(!ctx)return;
 const reduceGlass=matchMedia('(prefers-reduced-transparency: reduce)'),highContrast=matchMedia('(prefers-contrast: more)');
 let source=null,W=0,H=0,scale=1,queued=0,lastRender=0;
 const selectors=()=>{const mobile=matchMedia('(max-width:900px)').matches;return 'main .search,nav.mobile.sq-public-nav,dialog.sq-l-detail[open],.sq-l-spotlight,.site-search-result,.sq-company-about .about-hero,.sq-company-about .about-card,.privacy-document,.privacy-contents,main .grid:not([aria-label="Explore Softqira"])>.card,'+(mobile?'.sq-l-category-shell .iconbox,.sq-l-featured-grid':'.sq-l-category-shell .card,.sq-l-product,.sq-l-account-card');};
 const map=new WeakMap(),clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
 function ribbon(x,y,width,height,colors,turn=1){
   let g=ctx.createLinearGradient(x,y,x+width,y+height);for(let [t,c] of colors)g.addColorStop(t,c);
   ctx.fillStyle=g;ctx.beginPath();ctx.moveTo(x,y);
   ctx.bezierCurveTo(x+width*.32,y-height*.16*turn,x+width*.63,y+height*.62*turn,x+width,y+height*.23*turn);
   ctx.lineTo(x+width,y+height*.75*turn);
   ctx.bezierCurveTo(x+width*.64,y+height*1.10*turn,x+width*.33,y+height*.1*turn,x,y+height*.57*turn);
   ctx.closePath();ctx.fill();
 }
 function buildScene(){
   // Mobile uses one scene pixel per CSS px, desktop at most 1.0. Bound the working buffer.
   scale=Math.min(innerWidth<800?.88:.80,1440/innerWidth,1100/innerHeight);W=Math.max(1,Math.round(innerWidth*scale));H=Math.max(1,Math.round(innerHeight*scale));
   scene.width=W;scene.height=H;
   ctx.setTransform(1,0,0,1,0,0);const base=ctx.createLinearGradient(0,0,W,H);base.addColorStop(0,'#eaf4fe');base.addColorStop(.46,'#e2eef8');base.addColorStop(1,'#eaf0fa');ctx.fillStyle=base;ctx.fillRect(0,0,W,H);
   // Folds are analogous to a restrained wallpaper, rather than unrelated motion or glows.
   ribbon(-.20*W,.045*H,1.47*W,.15*H,[[0,'#dceaf9'],[.5,'#aacde6'],[1,'#d7def3']]);
   ribbon(-.24*W,.23*H,1.50*W,.46*H,[[0,'#aad0eb'],[.44,'#c3e0f2'],[1,'#b2d4e9']]);
   ribbon(-.29*W,.57*H,1.65*W,.43*H,[[0,'#cde5dd'],[.42,'#b9d9e4'],[1,'#c3c8e9']]);
   ribbon(-.28*W,.16*H,1.56*W,.39*H,[[0,'#f7fbff'],[.52,'#d8e8f6'],[1,'#e5dcf4']]);
   // Fine lines crossing the material make the optical bend readable.
   ctx.lineWidth=Math.max(.85,scale*1.1);ctx.strokeStyle='#6c9bbe4a';
   for(let i=0;i<4;i++){
    const y=H*(.37+i*.037);ctx.beginPath();ctx.moveTo(-.2*W,y);
    ctx.bezierCurveTo(.18*W,y-.23*H,.74*W,y+.26*H,1.16*W,y-.04*H);ctx.stroke();
   }
   ctx.strokeStyle='#ffffffbb';ctx.lineWidth=Math.max(1.1,scale*1.3);
   for(let i=0;i<3;i++){
    const y=H*(.38+i*.047);ctx.beginPath();ctx.moveTo(-.17*W,y);
    ctx.bezierCurveTo(.18*W,y-.23*H,.74*W,y+.26*H,1.16*W,y-.04*H);ctx.stroke();
   }
   source=ctx.getImageData(0,0,W,H).data;
 }
 function mount(el){
   let o=map.get(el);if(o)return o;
   const canvas=document.createElement('canvas');canvas.className='refract-pixels';canvas.setAttribute('aria-hidden','true');el.classList.add('refract-card');el.prepend(canvas);
   const c=canvas.getContext('2d');o={canvas,c,w:0,h:0,offset:null,pixels:null,last:null};map.set(el,o);return o;
 }
 function buildMap(o,w,h,r){
   o.canvas.width=w;o.canvas.height=h;o.w=w;o.h=h;o.r=r;o.pixels=o.c.createImageData(w,h);
   let offset=new Float32Array(w*h*3),cx=w/2,cy=h/2,rad=Math.min(r*scale,cx,cy);
   const band=Math.max(10,Math.min(32*scale,rad*.98));
   for(let y=0;y<h;y++)for(let x=0;x<w;x++){
     const px=x+.5-cx,py=y+.5-cy,qx=Math.abs(px)-(cx-rad),qy=Math.abs(py)-(cy-rad);
     const ax=Math.max(qx,0),ay=Math.max(qy,0),len=Math.hypot(ax,ay);
     const depth=-(len+Math.min(Math.max(qx,qy),0)-rad);
     let nx=0,ny=0;if(len>.001){nx=Math.sign(px)*ax/len;ny=Math.sign(py)*ay/len}else if(qx>qy)nx=Math.sign(px);else ny=Math.sign(py);
     // Rounded lens lip: stronger signed displacement on the raised edge, easing into a clear center.
     let t=clamp(depth/band,0,1);let lip=(1-t)*(1-t)*(.72+.28*Math.cos(t*Math.PI*2));
     let bend=band*1.18*lip;
     // A very subtle center magnification preserves spatial consistency.
     let j=(y*w+x)*3;offset[j]=-nx*bend-px*.018;offset[j+1]=-ny*bend-py*.018;offset[j+2]=lip;
   }
   o.offset=offset;o.last=null;
 }
 function renderCard(el){
   const r=el.getBoundingClientRect();if(r.width*r.height>900000||r.width<5||r.height<5||r.bottom<-40||r.top>innerHeight+40||r.right<0||r.left>innerWidth)return;
   const o=mount(el);if(!o.c)return;
   const w=Math.max(1,Math.round(r.width*scale)),h=Math.max(1,Math.round(r.height*scale));
   const radius=parseFloat(getComputedStyle(el).borderTopLeftRadius)||20;
   if(w!==o.w||h!==o.h||radius!==o.r)buildMap(o,w,h,radius);
   const rx=Math.round(r.left*scale),ry=Math.round(r.top*scale);
   if(o.last&&o.last[0]===rx&&o.last[1]===ry)return;
   const data=o.pixels.data,offs=o.offset;
   const chrome=el.matches('.search,nav.mobile,dialog');const kind=chrome?'chrome':el.classList.contains('sq-l-spotlight')?'feature':el.classList.contains('iconbox')?'icon':'card';
   // The card's content is never refracted, only the underlying scene.
   const tint=kind==='chrome'?.12:kind==='feature'?.13:kind==='icon'?.10:.24;
   const shade=kind==='feature'?[236,248,255]:el.classList.contains('apps')?[239,227,255]:el.classList.contains('games')?[220,253,233]:[249,252,255];
   for(let y=0;y<h;y++)for(let x=0;x<w;x++){
     let j=(y*w+x),j3=j*3,j4=j*4;
     const sx=clamp(rx+x+offs[j3],0,W-1.001),sy=clamp(ry+y+offs[j3+1],0,H-1.001);
     const ix=Math.floor(sx),iy=Math.floor(sy),fx=sx-ix,fy=sy-iy,k=(iy*W+ix)*4,k1=k+4,k2=k+W*4,k3=k2+4;const a=(1-fx)*(1-fy),b=fx*(1-fy),c=(1-fx)*fy,d=fx*fy,lip=offs[j3+2];
     // Light grazes the convex lip; preserve strong readable contrast on the flat interior.
     const glint=lip*(x/w<.5||y/h<.35?13:-9);
     data[j4]=clamp((source[k]*a+source[k1]*b+source[k2]*c+source[k3]*d)*(1-tint)+shade[0]*tint+glint,0,255);
     data[j4+1]=clamp((source[k+1]*a+source[k1+1]*b+source[k2+1]*c+source[k3+1]*d)*(1-tint)+shade[1]*tint+glint,0,255);
     data[j4+2]=clamp((source[k+2]*a+source[k1+2]*b+source[k2+2]*c+source[k3+2]*d)*(1-tint)+shade[2]*tint+glint,0,255);data[j4+3]=255;
   }
   o.c.putImageData(o.pixels,0,0);o.last=[rx,ry];
 }
 function refresh(force=false){
   if(reduceGlass.matches||highContrast.matches)return;
   if(!source||force){buildScene();document.querySelectorAll('.refract-card').forEach(el=>{const o=map.get(el);if(o)o.last=null})}
   const selector=selectors();document.querySelectorAll(".refract-card").forEach(el=>{if(!el.matches(selector)){map.get(el)?.canvas.remove();map.delete(el);el.classList.remove("refract-card")}});document.querySelectorAll(selector).forEach(renderCard);lastRender=performance.now();
 }
 function schedule(){if(queued)return;queued=requestAnimationFrame(()=>{queued=0;if(performance.now()-lastRender<32){setTimeout(schedule,35);return}refresh()})}
 window.addEventListener('resize',()=>refresh(true),{passive:true});window.addEventListener('scroll',schedule,{passive:true});
 let animateUntil=0;
 function trackChrome(){animateUntil=performance.now()+650;if(!queued)schedule();}
 const sheet=document.getElementById('sq-liquid-detail');
 if(sheet)new MutationObserver(()=>{if(sheet.open)trackChrome()}).observe(sheet,{attributes:true,attributeFilter:['open']});
 document.addEventListener('click',()=>{trackChrome();setTimeout(schedule,200);setTimeout(schedule,520)},{passive:true});
 document.querySelector('.sq-l-grab')?.addEventListener('pointermove',trackChrome,{passive:true});
 const oldRefresh=refresh;function tickChrome(){if(performance.now()<animateUntil){schedule();setTimeout(tickChrome,38)}};
 document.addEventListener('click',tickChrome,{passive:true});document.querySelector('.sq-l-grab')?.addEventListener('pointerup',tickChrome,{passive:true});
 
 
 document.querySelectorAll('main input[type=search]').forEach(el=>el.addEventListener('input',schedule,{passive:true}));
 reduceGlass.addEventListener?.('change',()=>refresh(true));highContrast.addEventListener?.('change',()=>refresh(true));
 // Avoid an initial late layout update: the lens canvases are positioned absolutely.
 requestAnimationFrame(()=>refresh(true));
 window.SoftqiraLiquid.refresh=schedule;new MutationObserver(records=>{if(records.some(r=>Array.from(r.addedNodes).some(n=>n.nodeType===1&&!n.classList.contains('refract-pixels'))))schedule()}).observe(document.querySelector('main'),{childList:true,subtree:true});window.softqiraOptics={refresh:()=>refresh(true),getStats:()=>({size:[W,H],visible:document.querySelectorAll('.refract-card').length,maxEdgeShift:Math.max(0,...Array.from(document.querySelectorAll('.refract-card')).map(el=>{let o=map.get(el);if(!o?.offset)return 0;let m=0;for(let i=0;i<o.offset.length;i+=3)m=Math.max(m,Math.hypot(o.offset[i],o.offset[i+1]));return Math.round(m)}))})};
})();

// Native backdrop displacement where the engine actually implements reference filters.
// Safari/Gecko retain the optical scene canvas and true CSS blur. No copying arbitrary
// page or user information into images. Controls and all text stay above the lens.
(function(){
 if(!document.body?.classList.contains('sq-liquid'))return;const NS='http://www.w3.org/2000/svg',svg=document.createElementNS(NS,'svg');svg.setAttribute('width','0');svg.setAttribute('height','0');svg.setAttribute('aria-hidden','true');svg.style.cssText='position:absolute;width:0;height:0;pointer-events:none;overflow:hidden';const defs=document.createElementNS(NS,'defs');svg.append(defs);document.body.prepend(svg);
 const browserNative=/Chrom(e|ium)|Edg\//.test(navigator.userAgent)&&!/CriOS|EdgiOS/.test(navigator.userAgent)&&CSS.supports('backdrop-filter','url(#test)');
 const reduceTransparency=matchMedia('(prefers-reduced-transparency: reduce)'),highContrast=matchMedia('(prefers-contrast: more)');
 const list=[['search','main .search'],['dock','nav.mobile.sq-public-nav'],['indicator','nav.mobile .sq-l-indicator'],['sheet','#sq-liquid-detail']];
 let count=0;
 function configure(id,el){
   const w=Math.round(el.offsetWidth),h=Math.round(el.offsetHeight);if(w<20||h<20)return;
   const r=Math.min(w/2,h/2,parseFloat(getComputedStyle(el).borderTopLeftRadius)||28);const strength=id==='sheet'?78:62;
   const mapW=Math.min(w,450),mapH=Math.min(h,450),c=document.createElement('canvas');c.width=mapW;c.height=mapH;let cx=c.getContext('2d'),im=cx.createImageData(mapW,mapH),d=im.data,band=Math.min(r,27);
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
 requestAnimationFrame(()=>{update();setTimeout(update,180)});
 window.softqiraNativeOptics={supported:browserNative,filters:()=>count};
})();
