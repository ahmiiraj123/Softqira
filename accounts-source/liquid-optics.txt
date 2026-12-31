/* Shared approved V3 edge refraction. One worker, one public wallpaper and
 * one native-composited layer per document/chrome region; no per-card GPU contexts.
 * No page content, credentials, uploaded files or user data is sampled. */
(function(){
 'use strict';
 const script=document.currentScript,body=document.body;
 if(!body||!(body.matches('.sq-liquid,.sq-reel-editor,[data-sq-game="directory"],[data-sq-account-optics]')))return;
 const reduce=matchMedia('(prefers-reduced-transparency: reduce)'),contrast=matchMedia('(prefers-contrast: more)');
 const chrome='header.sq-public-header,nav.mobile.sq-public-nav,.sq-l-detail,#sq-l-search-panel,.sq-cookie-banner,.sq-glass-select-list,dialog[open],.modal-panel,.tool-lock>div,.editor-header,.sq-reel-editor .stage,#sq-game-header,.account-bootstrap-bar,.account-header,.account-profile-view .profile-top';
 const cards='main :is(.card,.glass,.about-card,.about-hero,.about-mission,.about-contact,.about-link-card,.about-foundation,.sq-studio-visual,.privacy-hero,.privacy-document,.privacy-contents,.qr-panel,.pdf-panel,.product-hero,.contact-intro,.metric,.grid article,.sq-l-spotlight,.sq-l-featured-grid,.site-search-result,.about-brand-art,.qr-editor,.qr-preview,.reel-card,.privacy-footer,.account-bootstrap-panel,.profile-panel,.profile-hero,.login-card,.account-card),.sq-l-product,.sq-l-account-card,.stage:not(.full-preview),.sq-reel-editor :is(details,.box,.editor-intro),.account-bootstrap-panel,.account-intro,.profile-panel,.profile-hero,#account-login .card,#account-login .auth-card,#account-login .account-panel';
 const controls='button,a.btn,a.pill,a[role="button"],input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="color"]),select,textarea,.sq-l-search-control,.sq-l-indicator,.sq-glass-color-trigger,.sq-glass-select-trigger,.sq-glass-select-option,.iconbox,.tile-icon,.about-icon,.sq-l-art-icon,.sq-l-product-glyph,.sq-l-art-qr,.qr-type,.qr-pattern,.sq-game-links a,.sq-game-account';
 const selector=chrome+','+cards+','+controls;
 const wall=body.querySelector('.sq-l-wallpaper')||Object.assign(document.createElement('div'),{className:'sq-edge-wallpaper'});
 if(!wall.isConnected){wall.setAttribute('aria-hidden','true');body.prepend(wall);body.classList.add('sq-edge-standalone')}
 const sourceURL=script?.dataset.wallpaper||'/assets/liquid-scene.webp';
 const image=new Image();image.decoding='async';image.src=sourceURL;
 if(wall.classList.contains('sq-edge-wallpaper'))wall.style.backgroundImage='url("'+sourceURL+'")';
 const layers=new Map(),pending=new Map();let worker=null,layerID=0,seq=0,busy=false,dirty=true,sceneDirty=true,scene=null,raf=0,until=0,failed=false,shown=0,renders=0,updates=0,layoutReads=0,workerFrames=0,workerCompute=0,workerPixels=0,workerDropped=0,docLayer=null,sceneSize='';
 const excluded='.sq-edge-canvas,.sq-scene-lens,.sq-glass-select-native,[data-sq-no-optics],.sq-l-category-shell .card a.btn,.sq-l-search-toggle,.sq-l-detail:not([open]),dialog:not([open])';
 function getRect(el){layoutReads++;return el.getBoundingClientRect()}
 function eligible(el){return el.isConnected&&!el.matches(excluded)&&!el.closest('[hidden],[inert],dialog:not([open]),.sq-edge-canvas,[data-sq-no-optics]')}
 function supported(){return !failed&&typeof Worker==='function'&&typeof HTMLCanvasElement.prototype.transferControlToOffscreen==='function'}
 function boot(){
  if(worker||!supported()||reduce.matches||contrast.matches)return;
  try{
   worker=new Worker(new URL('liquid-edge-worker.js?v=edge2',script.src));
   worker.onmessage=({data:m})=>{
    if(m.type==='error'){fallback(m.message);return}
    if(m.type==='done'){busy=false;workerFrames++;workerCompute=m.elapsed;workerPixels=m.pixels;body.dataset.sqEdgeReady='';drain()}
   };
   worker.onerror=e=>fallback(e.message||'Worker unavailable');
  }catch(e){fallback(String(e))}
 }
 function fallback(reason){failed=true;body.dataset.sqEdgeFallback='';delete body.dataset.sqEdgeReady;worker?.terminate();worker=null;busy=false;pending.clear();for(const l of layers.values())l.canvas.remove();layers.clear();docLayer=null;for(const el of body.querySelectorAll('[data-sq-edge-surface],[data-sq-edge-anchor],[data-sq-edge-chrome]')){delete el.dataset.sqEdgeSurface;delete el.dataset.sqEdgeAnchor;delete el.dataset.sqEdgeChrome}console.warn('Softqira glass uses native material:',reason)}
 function createLayer(owner){
  const canvas=document.createElement('canvas');canvas.className='sq-edge-canvas';canvas.setAttribute('aria-hidden','true');
  if(owner){owner.dataset.sqEdgeChrome='';if(getComputedStyle(owner).position==='static')owner.dataset.sqEdgeAnchor='';owner.append(canvas)}
  else{canvas.classList.add('sq-edge-document');body.prepend(canvas)}
  const id=++layerID,off=canvas.transferControlToOffscreen(),layer={id,owner,canvas,key:'',offset:'',rects:[],width:0,height:0,baseX:0,baseY:0};
  worker.postMessage({type:'init',id,canvas:off},[off]);layers.set(owner||body,layer);return layer;
 }
 function removeLayer(key,l){pending.delete(l.id);l.canvas.remove();if(l.owner){delete l.owner.dataset.sqEdgeChrome;delete l.owner.dataset.sqEdgeAnchor}layers.delete(key);worker?.postMessage({type:'remove',id:l.id})}
 function rebuildScene(){
  if(!image.complete||!image.naturalWidth)return false;
  const r=getRect(wall),w=r.width,h=r.height;if(w<1||h<1)return false;
  const density=Math.min(.88,1440/w,1500/h),width=Math.max(1,Math.round(w*density)),height=Math.max(1,Math.round(h*density)),key=[w,h,width,height].join('/');
  if(!sceneDirty&&sceneSize===key)return true;sceneDirty=false;if(sceneSize===key&&scene)return true;sceneSize=key;
  const raster=document.createElement('canvas');raster.width=width;raster.height=height;const ctx=raster.getContext('2d',{willReadFrequently:true});if(!ctx)return false;
  const cover=Math.max(width/image.naturalWidth,height/image.naturalHeight),iw=image.naturalWidth*cover,ih=image.naturalHeight*cover;
  ctx.drawImage(image,(width-iw)/2,(height-ih)/2,iw,ih);const data=ctx.getImageData(0,0,width,height).data.buffer;
  scene={x:r.left,y:r.top,width,height,density};worker.postMessage({type:'scene',width,height,scale:density,data},[data]);for(const l of layers.values())l.offset='';return true;
 }
 function sizeLayer(l,rects,bounds){
  const w=bounds.width,h=bounds.height;if(w<8||h<8)return;
  const density=Math.min(innerWidth<900?.64:.66,1220/w,3000/h,Math.sqrt(1150000/(w*h))),width=Math.max(1,Math.round(w*density)),height=Math.max(1,Math.round(h*density));
  l.canvas.style.width=w+'px';l.canvas.style.height=h+'px';
  const normalized=rects.map(r=>({x:r.x,y:r.y,w:r.w,h:r.h,radius:r.radius,tint:r.tint,softGlint:r.softGlint}));
  const key=[width,height,...normalized.flatMap(r=>[r.x,r.y,r.w,r.h,r.radius,r.tint,r.softGlint?1:0]).map(v=>Math.round(v*8)/8)].join('/');
  if(key!==l.key){l.key=key;l.width=width;l.height=height;l.density=density;l.rects=normalized;l.geometry=true;l.offset='';updates++}
 }
 function layout(){
  dirty=false;
  if(!docLayer)docLayer=createLayer(null);
  const b=getRect(body),docW=Math.max(b.width,body.scrollWidth),docH=Math.max(b.height,body.scrollHeight);
  docLayer.baseX=b.left+scrollX;docLayer.baseY=b.top+scrollY;
  const all=[...new Set(body.querySelectorAll(selector))].filter(eligible);
  const floating=all.filter(el=>el.matches(chrome)&&getRect(el).width>8&&getRect(el).height>8);
  // Use the innermost top-level region for nested controls, not duplicate
  // layers for modal content. Native inputs are never reparented.
  const owners=floating.filter(el=>!floating.some(p=>p!==el&&p.contains(el)));
  const alive=new Set([body,...owners]);
  for(const [key,l] of layers)if(!alive.has(key))removeLayer(key,l);
  for(const owner of owners)if(!layers.has(owner))createLayer(owner);
  const rects=new Map([...layers.values()].map(l=>[l,[]]));const marked=new Set();
  for(const el of all){
   const r=getRect(el);if(r.width<9||r.height<9)continue;
   const style=getComputedStyle(el);if(style.visibility==='hidden'||style.display==='none'||style.opacity==='0')continue;
   // Positionless transparent navigation links are not individual glass plates.
   const radius=parseFloat(style.borderTopLeftRadius)||0;if(radius<4&&!el.matches(chrome))continue;
   const owner=owners.find(o=>o===el||o.contains(el)),l=layers.get(owner||body);if(!l)continue;
   const base=owner?getRect(owner):b;
   const x=r.left-base.left,y=r.top-base.top;
   if(x+r.width<0||y+r.height<0||x>base.width+20)continue;
   rects.get(l).push({x,y,w:r.width,h:r.height,radius:Math.max(4,radius||18),tint:.15,softGlint:body.classList.contains('sq-reel-editor')});marked.add(el);el.dataset.sqEdgeSurface='';
  }
  for(const el of body.querySelectorAll('[data-sq-edge-surface]'))if(!marked.has(el))delete el.dataset.sqEdgeSurface;
  shown=marked.size;
  for(const [l,items] of rects){
   if(l.owner){const r=getRect(l.owner);sizeLayer(l,items,r)}
   else sizeLayer(l,items,{width:docW,height:docH});
  }
 }
 function queue(l,left,top){
  if(!l.key)return;
  const key=[Math.round(left*4),Math.round(top*4)].join('/');if(key===l.offset&&!l.geometry)return;l.offset=key;
  const prev=pending.get(l.id),job={id:l.id,left,top};
  if(l.geometry){Object.assign(job,{width:l.width,height:l.height,density:l.density,rects:l.rects});l.geometry=false}
  else if(prev?.rects)Object.assign(job,{width:prev.width,height:prev.height,density:prev.density,rects:prev.rects});
  if(prev)workerDropped++;pending.set(l.id,job);
 }
 function drain(){if(!worker||busy||!pending.size)return;busy=true;const jobs=[...pending.values()];pending.clear();worker.postMessage({type:'frame',seq:++seq,jobs})}
 function render(){
  raf=0;if(document.hidden||reduce.matches||contrast.matches||!supported())return;
  boot();if(!worker)return;
  try{
   if(sceneDirty||!scene){if(!rebuildScene())return}
   if(dirty||!docLayer)layout();
   // Native scroll moves the document canvas with its controls; only the
   // sampling coordinates change. Floating plates update only when moving.
   if(docLayer)queue(docLayer,docLayer.baseX-scrollX-scene.x,docLayer.baseY-scrollY-scene.y);
   for(const l of layers.values())if(l.owner){const r=getRect(l.owner);if(r.width>8&&r.height>8)queue(l,r.left-scene.x,r.top-scene.y)}
   drain();renders++;
  }catch(e){fallback(String(e));return}
  if(performance.now()<until)schedule();
 }
 function schedule(){if(!raf)raf=requestAnimationFrame(render)}
 function refresh(){dirty=true;schedule()}
 function animate(){dirty=true;until=performance.now()+480;schedule()}
 function viewport(){const r=getRect(wall);if(!scene||Math.abs(r.width-scene.width/scene.density)>2||Math.abs(r.height-scene.height/scene.density)>2)sceneDirty=true;refresh()}
 window.addEventListener('scroll',schedule,{passive:true});document.addEventListener('scroll',e=>{if(e.target!==document&&e.target!==body)refresh()},{capture:true,passive:true});
 window.addEventListener('resize',viewport,{passive:true});window.visualViewport?.addEventListener('resize',viewport,{passive:true});
 window.visualViewport?.addEventListener('scroll',schedule,{passive:true});
 document.addEventListener('sq-glass-open',animate);document.addEventListener('transitionend',refresh);
 document.addEventListener('click',()=>{until=performance.now()+350;schedule()},{passive:true});
 if(window.ResizeObserver){const ro=new ResizeObserver(refresh);ro.observe(body);for(const m of body.querySelectorAll('main,header,nav.mobile'))ro.observe(m)}
 new MutationObserver(records=>{if(records.some(r=>r.type==='attributes'&&!r.target.matches?.('.sq-edge-canvas')||r.type==='childList'&&[...r.addedNodes,...r.removedNodes].some(n=>n.nodeType===1&&!n.matches('.sq-edge-canvas'))))refresh()}).observe(body,{subtree:true,childList:true,attributes:true,attributeFilter:['open','hidden','inert','class','aria-expanded']});
 function prefs(){if(reduce.matches||contrast.matches){for(const [key,l] of [...layers])removeLayer(key,l);docLayer=null;delete body.dataset.sqEdgeReady}else refresh()}
 reduce.addEventListener?.('change',prefs);contrast.addEventListener?.('change',prefs);window.addEventListener('pageshow',refresh);
 image.addEventListener('load',()=>{sceneDirty=true;refresh()},{once:true});image.addEventListener('error',()=>fallback('Wallpaper unavailable'),{once:true});
 window.SoftqiraRefraction={refresh,frame:schedule,getStats:()=>({mode:failed?'native-fallback':'edge-worker',visible:shown,renders,updates,lenses:layers.size,layoutReads,workerFrames,workerCompute,workerPixels,workerDropped,failed})};
 refresh();
})();
