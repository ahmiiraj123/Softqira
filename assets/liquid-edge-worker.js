/* Softqira V3 optical material. Only the curved edge is computed; the flat
 * interior is composited natively. The source is exclusively public wallpaper. */
(function(){
'use strict';
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
function buildMap(cw,ch,density,rects){
 const points=[],xs=[],ys=[],lights=[],alphas=[];
 for(const r of rects){
  const rad=Math.min(r.radius,r.w/2,r.h/2),band=Math.max(10,Math.min(32,rad*.98));
  const x0=Math.max(0,Math.ceil(r.x*density-.5)),x1=Math.min(cw,Math.ceil((r.x+r.w)*density-.5));
  const y0=Math.max(0,Math.ceil(r.y*density-.5)),y1=Math.min(ch,Math.ceil((r.y+r.h)*density-.5));
  for(let j=y0;j<y1;j++){
   const ly=(j+.5)/density-r.y,py=ly-r.h/2,qy=Math.abs(py)-(r.h/2-rad);
   for(let i=x0;i<x1;i++){
    const lx=(i+.5)/density-r.x,px=lx-r.w/2,qx=Math.abs(px)-(r.w/2-rad);
    if(qx<0&&qy<0&&rad>=band)continue;
    const ox=Math.max(qx,0),oy=Math.max(qy,0),len=Math.hypot(ox,oy),depth=-(len+Math.min(Math.max(qx,qy),0)-rad);
    if(depth<.001||depth>=band)continue;
    let nx=0,ny=0;if(len>.001){nx=Math.sign(px)*ox/len;ny=Math.sign(py)*oy/len}else if(qx>qy)nx=Math.sign(px);else ny=Math.sign(py);
    const t=clamp(depth/band,0,1),lip=(1-t)**2*(.72+.28*Math.cos(t*2*Math.PI));
    const a=clamp(depth*density,0,1),e=clamp((depth-band*.70)/(band*.30),0,1);
    points.push((j*cw+i)*4);xs.push(r.x+lx-nx*band*1.18*lip-px*.018);ys.push(r.y+ly-ny*band*1.18*lip-py*.018);
    const smooth=(a,b,v)=>{const q=clamp((v-a)/(b-a),0,1);return q*q*(3-2*q)};
    const glint=r.softGlint?13-22*smooth(.30,.70,lx/r.w)*smooth(.15,.60,ly/r.h):(lx<r.w*.5||ly<r.h*.35?13:-9);
    lights.push(lip*glint/Math.max(.1,1-r.tint));
    alphas.push(Math.round(255*a*a*(3-2*a)*(1-e*e*(3-2*e))));
   }
  }
 }
 return {count:points.length,points:Uint32Array.from(points),xs:Float32Array.from(xs),ys:Float32Array.from(ys),lights:Float32Array.from(lights),alphas:Uint8ClampedArray.from(alphas)};
}
function paint(map,scene,left,top,dst,startIndex=0,endIndex=dst.length){
 const {points,xs,ys,lights,alphas}=map,{width:w,height:h,data:src,scale}=scene;
 // The transparent flat interior already samples the live native backdrop.
 for(let i=0;i<points.length;i++){
  const j=points[i];if(j<startIndex||j>=endIndex)continue;const x=clamp((xs[i]+left)*scale,0,w-1),y=clamp((ys[i]+top)*scale,0,h-1),x0=x|0,y0=y|0,x1=Math.min(x0+1,w-1),y1=Math.min(y0+1,h-1),fx=x-x0,fy=y-y0,ia=1-fx,ib=1-fy;
  const a=(y0*w+x0)*4,b=(y0*w+x1)*4,c=(y1*w+x0)*4,e=(y1*w+x1)*4,l=lights[i];
  dst[j]=(src[a]*ia+src[b]*fx)*ib+(src[c]*ia+src[e]*fx)*fy+l;
  dst[j+1]=(src[a+1]*ia+src[b+1]*fx)*ib+(src[c+1]*ia+src[e+1]*fx)*fy+l;
  dst[j+2]=(src[a+2]*ia+src[b+2]*fx)*ib+(src[c+2]*ia+src[e+2]*fx)*fy+l;
  dst[j+3]=alphas[i];
 }
}
self.SoftqiraEdgeKernel={buildMap,paint};
const layers=new Map();let scene=null;
self.onmessage=({data:m})=>{try{
 if(m.type==='init'){const ctx=m.canvas.getContext('2d',{alpha:true,desynchronized:true});if(!ctx)throw Error('Offscreen 2D unavailable');layers.set(m.id,{canvas:m.canvas,ctx});return}
 if(m.type==='remove'){layers.delete(m.id);return}
 if(m.type==='scene'){scene={width:m.width,height:m.height,scale:m.scale,data:new Uint8ClampedArray(m.data)};return}
 if(m.type!=='frame')return;
 const start=performance.now();let painted=0,pixels=0;
 for(const job of m.jobs){const layer=layers.get(job.id);if(!layer)continue;
  if(job.rects){
   const {width,height,density,rects}=job;
   layer.canvas.width=width;layer.canvas.height=height;
   layer.map=buildMap(width,height,density,rects);layer.image=new ImageData(width,height);layer.density=density;layer.fresh=true;
  }
  if(layer.map&&scene){
   const {width,height,data}=layer.image,d=layer.density,viewH=scene.height/scene.scale;
   // Prepaint every edge once, then update the visible region and a 360px
   // leading/trailing buffer. Native scrolling never detaches the material.
   const lo=layer.fresh?0:clamp(Math.floor((-job.top-360)*d),0,height);
   const hi=layer.fresh?height:clamp(Math.ceil((viewH-job.top+360)*d),0,height);
   if(hi>lo){paint(layer.map,scene,job.left,job.top,data,lo*width*4,hi*width*4);layer.ctx.putImageData(layer.image,0,0,0,lo,width,hi-lo)}
   layer.fresh=false;painted++;pixels+=layer.map.count;
  }
 }
 self.postMessage({type:'done',seq:m.seq,painted,pixels,elapsed:performance.now()-start});
}catch(e){self.postMessage({type:'error',message:String(e)})}};
})();
