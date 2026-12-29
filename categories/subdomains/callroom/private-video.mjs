import {iceConfig} from './voice-ice.mjs';

export const callMode=args=>args.get('v')==='2'&&args.get('mode')==='video'?'video':'audio';
export const cameraConstraints={facingMode:'user',width:{ideal:640},height:{ideal:360},frameRate:{ideal:20,max:24}};
export const mediaConstraints=mode=>({audio:{echoCancellation:true,noiseSuppression:true,channelCount:1},video:mode==='video'?cameraConstraints:false});
const tag=new Uint8Array([91,199,43,11,226,88,149,14,79,52,251,193]);
const size=320, header=16, capacity=size-header, limit=64;
export function encodeSignal(message){
 const data=new TextEncoder().encode(JSON.stringify(message));
 const n=Math.ceil(data.length/capacity);
 if(n<1||n>limit)throw new RangeError('Video setup message is too large');
 return Array.from({length:n},(_,i)=>{
  const part=data.subarray(i*capacity,(i+1)*capacity),out=new Uint8Array(size);
  out.set(tag);out.set([i,n,part.length>>8,part.length&255],12);out.set(part,header);
  return out;
 });
}
export function createSignalReceiver(){
 let pending=null;
 return data=>{
  if(data.length!==size||!tag.every((byte,i)=>data[i]===byte))return undefined;
  const i=data[12],n=data[13],length=data[14]*256+data[15];
  if(i===0)pending=null;
  if(n<1||n>limit||i>=n||length<1||length>capacity||(i<n-1&&length!==capacity)){
   pending=null;return null;
  }
  if(i===0)pending={n,next:0,buffer:new Uint8Array(n*capacity)};
  if(!pending||i!==pending.next||n!==pending.n){pending=null;return null;}
  pending.buffer.set(data.subarray(header,header+length),i*capacity);
  pending.next++;
  if(i<n-1)return null;
  const buffer=pending.buffer;pending=null;
  try{return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(buffer.subarray(0,i*capacity+length)));}
  catch{return null;}
 };
}

export function createVideoSession({role,track,send,onRemote,onStatus,config=iceConfig}){
 let pc=null,sender=null,closed=false,id=null,timeout=null,recovery=null,announce=false;
 let localCandidates=[],remoteCandidates=[],candidateCount=0,hadVideo=false,retries=0,lastRetry=0;
 const active=peer=>!closed&&pc===peer;
 const dispose=()=>{
  clearTimeout(timeout);clearTimeout(recovery);recovery=null;
  if(pc){pc.onconnectionstatechange=null;pc.ontrack=null;pc.close();}
  pc=sender=null;
 };
 function retrySoon(peer){
  if(recovery||!hadVideo||retries>=2)return;
  recovery=setTimeout(()=>{
   recovery=null;
   if(!active(peer)||!['failed','disconnected'].includes(peer.connectionState))return;
   if(role==='host')void restart();
   else if(Date.now()-lastRetry>=9000){
    lastRetry=Date.now();retries++;
    void send({id,type:'retry'}).catch(()=>{});
   }
  },4500);
 }
 function flush(peer){
  if(!active(peer)||!announce||!localCandidates.length)return;
  const value=localCandidates.splice(0);
  for(const candidate of value)void send({id,type:'ice',candidate}).catch(()=>{});
 }
 const startPeer=nextId=>{
  dispose();id=nextId;announce=false;localCandidates=[];remoteCandidates=[];candidateCount=0;
  const peer=pc=new RTCPeerConnection(config);
  onRemote(null);onStatus('Connecting video…');
  const timedOut=()=>{if(active(peer))onStatus('Still looking for a video connection. Audio stays on.');};
  timeout=setTimeout(timedOut,17000);
  peer.addEventListener('icecandidate',event=>{
   if(!active(peer)||!event.candidate||candidateCount>=20)return;
   candidateCount++;localCandidates.push(event.candidate.toJSON());flush(peer);
  });
  peer.onconnectionstatechange=()=>{
   if(!active(peer))return;
   if(peer.connectionState==='connected'){
    hadVideo=true;clearTimeout(timeout);clearTimeout(recovery);recovery=null;onStatus('Video connected');
   }else if(['failed','disconnected'].includes(peer.connectionState)){
    timedOut();retrySoon(peer);
   }
  };
  peer.ontrack=({track:remote})=>{
   if(!active(peer)||remote.kind!=='video')return;
   const update=()=>{if(active(peer))onRemote(remote.muted?null:new MediaStream([remote]));};
   remote.addEventListener('mute',update);remote.addEventListener('unmute',update);update();
  };
  return peer;
 };
 async function signal(peer,type,description){
  // Send the description immediately, then send each candidate when it arrives.
  // In particular, don't drop a route that becomes available after a fixed delay.
  if(!active(peer))return;
  await send({id,type,sdp:description.sdp});
  if(!active(peer))return;
  announce=true;flush(peer);
 }
 async function add(peer,candidate){
  if(active(peer))await peer.addIceCandidate(candidate).catch(()=>{});
 }
 async function drain(peer){
  for(const candidate of remoteCandidates.splice(0))await add(peer,candidate);
 }
 async function attachTrack(peer){
  const tx=sender;
  if(track)await tx.replaceTrack(track);
  if(!active(peer))return;
  try{
   const params=tx.getParameters();
   if(!params.encodings?.length)return;
   params.degradationPreference='maintain-framerate';
   params.encodings[0].maxBitrate=350000;
   await tx.setParameters(params);
  }catch{} // Browser-specific tuning is optional, never a prerequisite for video.
 }
 async function offer(){
  const peer=startPeer(crypto.randomUUID());
  try{
   sender=peer.addTransceiver('video',{direction:'sendrecv'}).sender;
   await attachTrack(peer);
   if(!active(peer))return;
   const desc=await peer.createOffer();
   await peer.setLocalDescription(desc);
   await signal(peer,'offer',desc);
  }catch{if(active(peer))onStatus('Video setup failed. Audio still works.');}
 }
 async function restart(){
  if(closed||retries>=2||Date.now()-lastRetry<9000)return;
  lastRetry=Date.now();retries++;await offer();
 }
 return {
  async start(){
   if(closed||role!=='host')return;
   if(!pc)await offer();
   else if(['failed','disconnected'].includes(pc.connectionState))retrySoon(pc);
  },
  async receive(m){
   if(closed||typeof m?.id!=='string'||m.id.length!==36)return;
   if(m.type==='retry'&&role==='host'&&m.id===id){await restart();return;}
   if(m.type==='ice'&&m.id===id&&pc&&typeof m.candidate?.candidate==='string'&&m.candidate.candidate.length<1500){
    if(!pc.remoteDescription){if(remoteCandidates.length<20)remoteCandidates.push(m.candidate);}
    else await add(pc,m.candidate);
    return;
   }
   if(typeof m.sdp!=='string')return;
   try{
    if(m.type==='offer'&&role==='guest'&&m.id!==id){
     const peer=startPeer(m.id);
     await peer.setRemoteDescription({type:'offer',sdp:m.sdp});
     if(!active(peer))return;
     const video=peer.getTransceivers().find(t=>t.receiver.track.kind==='video');
     if(!video)throw new Error('No video track offered');
     sender=video.sender;video.direction='sendrecv';
     await attachTrack(peer);
     if(!active(peer))return;
     const desc=await peer.createAnswer();
     await peer.setLocalDescription(desc);
     await signal(peer,'answer',desc);await drain(peer);
    }else if(m.type==='answer'&&role==='host'&&m.id===id&&pc?.signalingState==='have-local-offer'){
     const peer=pc;await peer.setRemoteDescription({type:'answer',sdp:m.sdp});await drain(peer);
    }
   }catch{onStatus('Video setup failed. Audio still works.');}
  },
  async setTrack(next){track=next;if(sender)await sender.replaceTrack(next);},
  close(){closed=true;dispose();onRemote(null);}
 };
}
