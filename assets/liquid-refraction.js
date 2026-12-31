/* A single GPU-only optical scene, not DOM capture. The fixed public artwork is
   sampled through rounded convex lenses while scroll updates only coordinates.
   iOS receives real wallpaper refraction even without SVG backdrop filters.
   Live page text remains composited by the browser's native backdrop blur. */
(function(){
 'use strict';
 const wallpaper=document.querySelector('.sq-l-wallpaper');
 if(!wallpaper||!document.body.classList.contains('sq-liquid'))return;
 const reduced=matchMedia('(prefers-reduced-transparency: reduce)'),contrast=matchMedia('(prefers-contrast: more)');
 if(reduced.matches||contrast.matches)return;
 const canvas=document.createElement('canvas');canvas.className='sq-l-optical-scene';canvas.setAttribute('aria-hidden','true');
 const gl=canvas.getContext('webgl',{alpha:true,antialias:false,premultipliedAlpha:false,preserveDrawingBuffer:false,powerPreference:'low-power'});
 if(!gl){window.SoftqiraRefraction={refresh:()=>{},getStats:()=>({gpu:false,reason:'WebGL unavailable'})};return}
 wallpaper.after(canvas);
 let alive=true,raf=0,ready=false,size=[0,0],count=0,renders=0,els=[],radiusCache=new WeakMap(),dirty=true,animateUntil=0;
 const vertex=`precision mediump float;
 attribute vec2 a_corner;
 uniform vec4 u_rect;uniform vec2 u_view;
 varying vec2 v_local;varying vec2 v_screen;
 void main(){v_local=a_corner;v_screen=u_rect.xy+a_corner*u_rect.zw;vec2 clip=v_screen/u_view*2.0-1.0;gl_Position=vec4(clip.x,-clip.y,0.0,1.0);}`;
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
 const u=Object.fromEntries(['u_rect','u_view','u_texSize','u_radius','u_scene'].map(n=>[n,gl.getUniformLocation(program,n)]));gl.uniform1i(u.u_scene,0);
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
 function render(){
  raf=0;if(!alive||!ready||document.hidden||reduced.matches||contrast.matches)return;
  const viewport=canvas.getBoundingClientRect(),W=Math.round(viewport.width),H=Math.round(viewport.height);if(W<1||H<1)return;
  if(size[0]!==W||size[1]!==H){size=[W,H];const dpr=Math.min(1,window.devicePixelRatio||1);canvas.width=Math.round(W*dpr);canvas.height=Math.round(H*dpr);gl.viewport(0,0,canvas.width,canvas.height);radiusCache=new WeakMap()}
  if(dirty)updateElements();gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);gl.uniform2f(u.u_view,W,H);
  count=0;for(const el of els){
   if(!el.isConnected)continue;const r=el.getBoundingClientRect();
   if(r.width<10||r.height<10||r.bottom<0||r.top>H||r.right<0||r.left>W||count>=64)continue;
   let radius=radiusCache.get(el);if(radius===undefined){radius=parseFloat(getComputedStyle(el).borderTopLeftRadius)||20;radiusCache.set(el,radius)}
   gl.uniform4f(u.u_rect,r.left-viewport.left,r.top-viewport.top,r.width,r.height);gl.uniform1f(u.u_radius,Math.max(8,radius));gl.drawArrays(gl.TRIANGLES,0,6);count++
  }
  renders++;if(performance.now()<animateUntil)schedule();
 }
 function schedule(){if(!raf&&alive)raf=requestAnimationFrame(render)}
 window.addEventListener('scroll',schedule,{passive:true});window.addEventListener('resize',()=>{dirty=true;schedule()},{passive:true});
 new MutationObserver(()=>{dirty=true;schedule()}).observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['hidden','class','open','inert']});
 document.addEventListener('sq-glass-open',()=>{animateUntil=performance.now()+440;dirty=true;schedule()});
 document.addEventListener('transitionrun',e=>{if(e.target.matches?.('.sq-l-search-control,.sq-l-detail')){animateUntil=performance.now()+450;schedule()}});
 window.visualViewport?.addEventListener('resize',schedule,{passive:true});
 document.addEventListener('visibilitychange',schedule);window.addEventListener('pageshow',schedule);
 const preferences=()=>{canvas.hidden=reduced.matches||contrast.matches;if(canvas.hidden)delete document.body.dataset.sqOptical;else{document.body.dataset.sqOptical='gpu';schedule()}};
 reduced.addEventListener?.('change',preferences);contrast.addEventListener?.('change',preferences);
 canvas.addEventListener('webglcontextlost',()=>{alive=false;canvas.hidden=true;delete document.body.dataset.sqOptical});
 window.SoftqiraRefraction={refresh:schedule,getStats:()=>({gpu:ready&&alive,visible:count,renders,size:[...size]})};
})();
