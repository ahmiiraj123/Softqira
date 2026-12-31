/* The decorative wallpaper is sampled with a GPU shader; no DOM capture.
   Desktop can use one viewport scene. On touch/mobile the shader paints
   small element-bound canvases only after scrolling settles. The browser
   composites each lens with its own card, so asynchronous scrolling and
   changing Safari toolbars cannot leave ghost rectangles in the viewport. */
(function(){
 'use strict';
 const wallpaper=document.querySelector('.sq-l-wallpaper');
 if(!wallpaper||!document.body.classList.contains('sq-liquid'))return;
 const reduced=matchMedia('(prefers-reduced-transparency: reduce)'),contrast=matchMedia('(prefers-contrast: more)');
 if(reduced.matches||contrast.matches)return;
 const canvas=document.createElement('canvas');canvas.className='sq-l-optical-scene';canvas.setAttribute('aria-hidden','true');
 const gl=canvas.getContext('webgl',{alpha:true,antialias:false,premultipliedAlpha:false,preserveDrawingBuffer:false,powerPreference:'low-power'});
 if(!gl){window.SoftqiraRefraction={refresh:()=>{},getStats:()=>({gpu:false,reason:'WebGL unavailable'})};return}
 const small=matchMedia('(max-width:900px)'),touch=matchMedia('(pointer:coarse)');
 let boundMode=small.matches||touch.matches;
 const boundSkins=new Map();
 let settleTimer=0;
 if(boundMode)canvas.remove();else wallpaper.after(canvas);
 let alive=true,raf=0,ready=false,size=[0,0],count=0,renders=0,els=[],radiusCache=new WeakMap(),dirty=true,animateUntil=0;
 const vertex=`precision mediump float;
 attribute vec2 a_corner;
 uniform vec4 u_rect;uniform vec2 u_view;uniform float u_bound;
 varying vec2 v_local;varying vec2 v_screen;
 void main(){v_local=a_corner;v_screen=u_rect.xy+a_corner*u_rect.zw;vec2 clip=v_screen/u_view*2.0-1.0;vec2 skinClip=a_corner*2.0-1.0;vec2 result=mix(clip,skinClip,u_bound);gl_Position=vec4(result.x,-result.y,0.0,1.0);}`;
 const fragment=`precision mediump float;
 uniform sampler2D u_scene;uniform vec2 u_view;uniform vec4 u_rect;uniform vec2 u_texSize;uniform float u_radius;
 varying vec2 v_local;varying vec2 v_screen;
 void main(){
  vec2 halfSize=u_rect.zw*.5;float radius=min(u_radius,min(halfSize.x,halfSize.y));
  vec2 p=(v_local-.5)*u_rect.zw;vec2 q=abs(p)-(halfSize-radius);
  vec2 outside=max(q,0.0);float len=length(outside);
  float signedDistance=len+min(max(q.x,q.y),0.0)-radius;
  if(signedDistance>0.0)discard;
  float depth=-signedDistance;
  vec2 n=len>.001?sign(p)*outside/len:(q.x>q.y?vec2(sign(p.x),0.0):vec2(0.0,sign(p.y)));
  float band=clamp(radius*.95,9.0,32.0);
  float edge=1.0-smoothstep(0.0,band,depth);
  float curve=edge*edge*(.75+.25*cos(depth/band*6.283));
  vec2 warped=v_screen-n*curve*band*1.9-clamp(p*.035,vec2(-12.0),vec2(12.0));
  float scale=max(u_view.x/u_texSize.x,u_view.y/u_texSize.y);
  vec2 coverSize=u_texSize*scale;
  vec2 uv=clamp((warped+(coverSize-u_view)*.5)/coverSize,vec2(.001),vec2(.999));
  vec3 col=texture2D(u_scene,uv).rgb;
  float gleam=(n.x+n.y)*-.035*curve;
  col=clamp(col+gleam,0.0,1.0);
  float opacity=mix(.93,1.0,edge)*smoothstep(0.0,1.0,depth);
  gl_FragColor=vec4(col,opacity);
 }`;
 function shader(type,source){const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s)||'shader not supported');return s}
 let program;
 try{program=gl.createProgram();gl.attachShader(program,shader(gl.VERTEX_SHADER,vertex));gl.attachShader(program,shader(gl.FRAGMENT_SHADER,fragment));gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error('lens program not supported')}catch(error){canvas.remove();window.SoftqiraRefraction={refresh:()=>{},getStats:()=>({gpu:false,reason:String(error.message)})};return}
 gl.useProgram(program);
 const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([0,0,1,0,0,1,0,1,1,0,1,1]),gl.STATIC_DRAW);
 const attr=gl.getAttribLocation(program,'a_corner');gl.enableVertexAttribArray(attr);gl.vertexAttribPointer(attr,2,gl.FLOAT,false,0,0);
 const u=Object.fromEntries(['u_rect','u_view','u_texSize','u_radius','u_scene','u_bound'].map(n=>[n,gl.getUniformLocation(program,n)]));gl.uniform1i(u.u_scene,0);
 const texture=gl.createTexture();gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,texture);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
 const art=new Image();art.onload=()=>{if(!alive)return;const raster=document.createElement('canvas');raster.width=780;raster.height=1200;const ctx=raster.getContext('2d');if(!ctx)return;ctx.drawImage(art,0,0,raster.width,raster.height);
  gl.bindTexture(gl.TEXTURE_2D,texture);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,raster);gl.uniform2f(u.u_texSize,780,1200);ready=true;document.body.dataset.sqOptical='gpu';schedule()
 };art.onerror=()=>{alive=false;canvas.remove()};art.src='/assets/liquid-scene.svg';
 // Large material shapes first, smaller embedded optics after. The visible
 // artwork bends through chrome as well as cards without capturing private DOM.
 const cardSelector='header.sq-public-header,nav.mobile.sq-public-nav,.sq-l-search-control , .sq-l-account-card:has(#sq-header-signout:not([hidden])),.sq-l-sheet-scroll,.sq-l-detail[open],#sq-l-search-panel:not([inert]),.sq-cookie-banner:not([hidden]),main :is(.card,.glass,.about-card,.about-hero,.about-contact,.about-mission,.about-link-card,.about-foundation,.sq-studio-visual,.privacy-hero,.privacy-document,.privacy-contents,.qr-panel,.pdf-panel,.product-hero,.sq-product-page .hero,.contact-intro,.metric,.grid article,.sq-l-spotlight,.sq-l-featured-grid),main footer,main .sq-l-product:not(.sq-l-featured-grid .sq-l-product),.sq-l-category-shell .category-view-all>.btn';
 const controlSelector='main :is(.iconbox,.tile-icon,.about-icon,.sq-l-art-icon,.sq-l-product-glyph,.btn:not(.sq-l-category-shell .card .btn),.pill,.favorite-toggle,.icon-btn,.sq-glass-select-trigger,.sq-glass-color-trigger,input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="color"]),textarea),header :is(.sq-header-signout,.sq-l-search-toggle),nav .sq-l-indicator,.sq-l-close';
 function updateElements(){els=[...new Set([...document.querySelectorAll(cardSelector),...(matchMedia("(min-width:901px)").matches?document.querySelectorAll(".sq-l-featured-grid>.sq-l-product,.sq-l-account-card"):[]),...document.querySelectorAll(controlSelector)])];dirty=false}
 function clearBound(){
  for(const [el,o] of boundSkins){o.skin.remove();delete el.dataset.sqLensOwner;delete el.dataset.sqLensAnchor}
  boundSkins.clear();delete document.body.dataset.sqOpticalMoving;
 }
 function materialRadius(el){let radius=radiusCache.get(el);if(radius===undefined){radius=parseFloat(getComputedStyle(el).borderTopLeftRadius)||20;radiusCache.set(el,radius)}return Math.max(8,radius)}
 function makeSkin(el){
  let o=boundSkins.get(el);if(o)return o;
  const skin=document.createElement('canvas');skin.className='sq-l-bound-lens';skin.setAttribute('aria-hidden','true');skin.setAttribute('data-sq-bound-lens','');
  // A replaced HTML control cannot host a decorative child. Its CSS material
  // already uses native glass; leave the actual input semantics untouched.
  if(/^(INPUT|TEXTAREA|SELECT|IMG|SVG|CANVAS|VIDEO)$/.test(el.tagName))return null;
  if(getComputedStyle(el).position==='static')el.dataset.sqLensAnchor='';
  el.dataset.sqLensOwner='';el.prepend(skin);
  let ctx=skin.getContext('2d',{alpha:true});if(!ctx){skin.remove();return null}
  o={skin,ctx};boundSkins.set(el,o);return o;
 }
 function renderBound(viewport,W,H){
  // One detached shader context, bounded resolution and pixel budget.
  // Copy at idle only. Clipped card canvases never move independently of DOM.
  gl.uniform1f(u.u_bound,1);
  gl.uniform2f(u.u_view,W,H);count=0;
  let pixels=0;const painted=new Set();
  const surfaces=els.filter(e=>e.matches(cardSelector));
  const controls=els.filter(e=>!e.matches(cardSelector));
  for(const el of [...surfaces,...controls]){
   if(!el.isConnected||el.matches('.sq-l-search-panel[inert],input,textarea,select')||el.closest('[hidden],[inert]'))continue;
   const r=el.getBoundingClientRect();
   if(r.width<12||r.height<12||r.bottom<0||r.top>=H||r.right<0||r.left>=W||count>=25)continue;
   const scale=Math.min(.85,640/r.width,900/r.height);
   const w=Math.max(1,Math.round(r.width*scale)),h=Math.max(1,Math.round(r.height*scale));
   if(pixels+w*h>900000)continue;
   const o=makeSkin(el);if(!o)continue;
   // Resize does not replace the GL context; explicitly reset viewport.
   if(canvas.width!==w)canvas.width=w;if(canvas.height!==h)canvas.height=h;
   gl.viewport(0,0,w,h);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);
   gl.uniform4f(u.u_rect,r.left-viewport.left,r.top-viewport.top,r.width,r.height);gl.uniform1f(u.u_radius,materialRadius(el));gl.drawArrays(gl.TRIANGLES,0,6);
   if(o.skin.width!==w)o.skin.width=w;if(o.skin.height!==h)o.skin.height=h;
   o.ctx.clearRect(0,0,w,h);o.ctx.drawImage(canvas,0,0,w,h);
   painted.add(el);pixels+=w*h;count++;
  }
  for(const [el,o] of boundSkins)if(!painted.has(el)){o.skin.remove();delete el.dataset.sqLensOwner;delete el.dataset.sqLensAnchor;boundSkins.delete(el)}
  delete document.body.dataset.sqOpticalMoving;
 }
 function render(){
  raf=0;if(!alive||!ready||document.hidden||reduced.matches||contrast.matches)return;
  const viewport=wallpaper.getBoundingClientRect(),W=Math.round(viewport.width),H=Math.round(viewport.height);if(W<1||H<1)return;
  if(size[0]!==W||size[1]!==H){size=[W,H];radiusCache=new WeakMap();dirty=true}
  if(dirty)updateElements();
  if(boundMode){renderBound(viewport,W,H);renders++;return}
  const dpr=Math.min(1,window.devicePixelRatio||1),w=Math.round(W*dpr),h=Math.round(H*dpr);
  if(canvas.width!==w)canvas.width=w;if(canvas.height!==h)canvas.height=h;
  gl.viewport(0,0,w,h);gl.uniform1f(u.u_bound,0);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);gl.uniform2f(u.u_view,W,H);
  count=0;for(const el of els){
   if(!el.isConnected)continue;const r=el.getBoundingClientRect();
   if(r.width<10||r.height<10||r.bottom<0||r.top>H||r.right<0||r.left>W||count>=64)continue;
   gl.uniform4f(u.u_rect,r.left-viewport.left,r.top-viewport.top,r.width,r.height);gl.uniform1f(u.u_radius,materialRadius(el));gl.drawArrays(gl.TRIANGLES,0,6);count++
  }
  renders++;if(performance.now()<animateUntil)schedule();
 }
 function schedule(){if(!raf&&alive)raf=requestAnimationFrame(render)}
 function settleBound(moving=false){
  if(moving){document.body.dataset.sqOpticalMoving='true';if(raf){cancelAnimationFrame(raf);raf=0}}
  clearTimeout(settleTimer);settleTimer=setTimeout(()=>{dirty=true;schedule()},moving?150:110)
 }
 function refresh(){if(boundMode)settleBound();else schedule()}
 function movement(){if(boundMode)settleBound(true);else schedule()}
 function layout(){dirty=true;radiusCache=new WeakMap();movement()}
 function setMode(){const next=small.matches||touch.matches;if(next!==boundMode){clearBound();boundMode=next;size=[0,0];if(boundMode)canvas.remove();else wallpaper.after(canvas);layout()}}
 small.addEventListener?.('change',setMode);touch.addEventListener?.('change',setMode);
 window.addEventListener('scroll',movement,{passive:true});window.addEventListener('resize',layout,{passive:true});
 window.addEventListener('touchmove',()=>{if(boundMode)settleBound(true)},{passive:true});window.addEventListener('scrollend',()=>{if(boundMode)settleBound()},{passive:true});
 window.visualViewport?.addEventListener('resize',layout,{passive:true});window.visualViewport?.addEventListener('scroll',movement,{passive:true});
 new MutationObserver(records=>{
  // The renderer's own canvas insertion/removal must never start another frame.
  if(!records.some(r=>r.type==='attributes'||[...r.addedNodes,...r.removedNodes].some(n=>n.nodeType===1&&!n.hasAttribute('data-sq-bound-lens'))))return;
  dirty=true;refresh()
 }).observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['hidden','class','open','inert']});
 document.addEventListener('sq-glass-open',()=>{dirty=true;if(boundMode)settleBound();else{animateUntil=performance.now()+440;schedule()}});
 document.addEventListener('transitionend',e=>{if(e.target.matches?.('.sq-l-search-control,.sq-l-account-card,.sq-l-detail'))refresh()});
 document.addEventListener('visibilitychange',refresh);window.addEventListener('pageshow',refresh);
 const preferences=()=>{canvas.hidden=reduced.matches||contrast.matches;if(canvas.hidden){clearBound();delete document.body.dataset.sqOptical}else{document.body.dataset.sqOptical='gpu';refresh()}};
 reduced.addEventListener?.('change',preferences);contrast.addEventListener?.('change',preferences);
 canvas.addEventListener('webglcontextlost',()=>{alive=false;clearBound();canvas.hidden=true;delete document.body.dataset.sqOptical});
 window.SoftqiraRefraction={refresh,getStats:()=>({gpu:ready&&alive,mode:boundMode?'bound':'viewport',visible:count,renders,size:[...size]})};
})();
