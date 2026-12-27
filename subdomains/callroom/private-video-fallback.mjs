const maxBytes=1450;
const jpeg=data=>data?.length>=4&&data.length<=maxBytes&&data[0]===255&&data[1]===216&&data.at(-2)===255&&data.at(-1)===217;
export function encodeCameraFrame(data){
 return jpeg(data)?{type:'backup-frame',jpeg:btoa(String.fromCharCode(...data))}:null;
}
export function decodeCameraFrame(message){
 if(message?.type!=='backup-frame'||typeof message.jpeg!=='string'||message.jpeg.length>Math.ceil(maxBytes/3)*4)return null;
 try{
  const data=Uint8Array.from(atob(message.jpeg),c=>c.charCodeAt(0));
  return jpeg(data)?data:null;
 }catch{return null;}
}
export function createVideoFallback({preview,send,canSend,hasCamera,onFrame,onStatus}){
 const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
 let closed=false,direct=false,requested=false,agreed=false,peerWants=false,busy=false,startTimer,retryTimer,staleTimer,loopTimer;
 const schedule=()=>{if(!closed&&peerWants)loopTimer=setTimeout(tick,820);};
 async function tick(){
  if(closed||!peerWants)return;
  if(!busy&&ctx&&canSend()&&hasCamera()&&preview.readyState>=2&&preview.videoWidth){
   busy=true;
   try{
    for(const width of [128,96,72,54]){
     if(closed||!peerWants||!hasCamera()||!canSend())break;
     canvas.width=width;canvas.height=Math.max(1,Math.round(width*preview.videoHeight/preview.videoWidth));
     ctx.drawImage(preview,0,0,canvas.width,canvas.height);
     const jpeg=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',0.34));
     if(!jpeg||jpeg.size>maxBytes)continue;
     const message=encodeCameraFrame(new Uint8Array(await jpeg.arrayBuffer()));
     if(message&&!closed&&peerWants&&hasCamera()&&canSend())await send(message,()=>!closed&&peerWants&&hasCamera());
     break;
    }
   }catch{}finally{busy=false;}
  }
  schedule();
 }
 function request(){
  if(closed||direct)return;
  requested=true;
  if(canSend())void send({type:'backup-ready'}).catch(()=>{});
  if(!agreed){clearTimeout(retryTimer);retryTimer=setTimeout(request,2400);}
 }
 return {
  begin(){
   if(closed||direct||requested||startTimer)return;
   startTimer=setTimeout(()=>{startTimer=null;if(direct||closed)return;onStatus('Trying low-bandwidth video. Audio stays on.');request();},10500);
  },
  direct(active){
   if(direct===active||closed)return;
   direct=active;
   if(active){clearTimeout(startTimer);startTimer=null;clearTimeout(retryTimer);clearTimeout(staleTimer);requested=false;agreed=false;onFrame(null);if(canSend())void send({type:'backup-direct'}).catch(()=>{});}
   else{
    if(requested)request();else this.begin();
   }
  },
  receive(message){
   if(closed)return false;
   if(message?.type==='backup-ready'){
    if(!peerWants){peerWants=true;clearTimeout(loopTimer);schedule();}
    if(canSend())void send({type:'backup-ack'}).catch(()=>{});
    return true;
   }
   if(message?.type==='backup-ack'){agreed=true;clearTimeout(retryTimer);return true;}
   if(message?.type==='backup-direct'){peerWants=false;clearTimeout(loopTimer);return true;}
   if(message?.type==='backup-camera-off'){clearTimeout(staleTimer);onFrame(null);return true;}
   if(message?.type!=='backup-frame')return false;
   if(direct||!requested)return true;
   const frame=decodeCameraFrame(message);
   if(!frame)return true;
   onFrame(frame);onStatus('Low-bandwidth video · slower picture, normal audio');
   clearTimeout(staleTimer);staleTimer=setTimeout(()=>{onFrame(null);onStatus('Low-bandwidth video paused. Audio stays on.');},4500);
   return true;
  },
  cameraOff(){if(peerWants&&canSend())void send({type:'backup-camera-off'}).catch(()=>{});},
  close(){closed=true;for(const t of [startTimer,retryTimer,staleTimer,loopTimer])clearTimeout(t);onFrame(null);}
 };
}
