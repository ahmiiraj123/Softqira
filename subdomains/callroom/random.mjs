import {openMatchRelay} from './random-relay.mjs';
import {randomToken,seal,open} from './call-crypto.mjs';
import {iceConfig,waitForCandidates} from './voice-ice.mjs';
const endpoint='https://br-young-feather-bhngdyca-randommatch.compute.c-10.eu-central-1.aws.neon.tech/';
const $=id=>document.getElementById(id);
let token=randomToken();
try{token=localStorage.getItem('callroom-random-id')||token;localStorage.setItem('callroom-random-id',token);}catch{}
const b64=v=>btoa(String.fromCharCode(...new Uint8Array(v))).replaceAll('+','-').replaceAll('/','_').replaceAll('=','');
const raw=v=>Uint8Array.from(atob(v.replaceAll('-','+').replaceAll('_','/')),x=>x.charCodeAt(0));
let current=null;
function status(title,hint='',tone='idle'){$('state').textContent=title;$('hint').textContent=hint;$('statusWrap').dataset.tone=tone;}
const show=(id,on)=>{$(id).hidden=!on;};
function controls(){
 const match=!!current?.room, waiting=!!current&&!match;
 show('find',!current);$('find').disabled=!$('opt').checked||!$('code').value.trim();show('optWrap',!current);
 show('cancel',waiting);
 for(const id of ['mute','skip','end','block','report'])show(id,match);
 $('mute').textContent=current?.muted?'Unmute mic':'Mute mic';$('mute').setAttribute('aria-pressed',String(!!current?.muted));
}
async function request(op,r,value){
 const resp=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},cache:'no-store',credentials:'omit',
  signal:AbortSignal.timeout(9000),body:JSON.stringify({op,client:token,code:r.code,room:r.room??r.proposal,pub:op==='enter'?r.pub:undefined,value})});
 if(resp.status===401)throw Error('AccessCode');
 if(!resp.ok)throw Error('matching unavailable');
 return resp.json();
}
function reset(r,title,hint='',tone='idle'){
 if(current!==r)return;
 current=null;clearTimeout(r.timer);
 r.pc?.close();r.transport?.stop();r.ctx?.close().catch(()=>{});r.stream?.getTracks().forEach(t=>t.stop());
 $('remote').srcObject=null;show('sound',false);show('reportPanel',false);
 status(title,hint,tone);controls();
}
async function finish(op,next=false,value){
 const r=current;if(!r||r.finishing)return;
 r.finishing=true;clearTimeout(r.timer);
 r.stream?.getTracks().forEach(t=>t.stop());r.pc?.close();r.transport?.stop();
 status('Leaving…');
 let ok=true;try{if(r.enrolled||r.room)await request(op,r,value);}catch{ok=false;}
 reset(r,!ok?'Disconnected':op==='report'?'Report submitted':op==='block'?'Blocked':'Call ended',ok?'':'The service did not confirm the action.','idle');
 if(next&&ok)void start();
}
async function setup(r,state){
 r.room=state.room;r.role=state.role;r.directDeadline=Date.now()+22000;controls();
 status('Match found','Connecting directly to the other caller.','busy');
 const peer=await crypto.subtle.importKey('raw',raw(state.peerKey),{name:'ECDH',namedCurve:'P-256'},false,[]);
 const shared=await crypto.subtle.deriveBits({name:'ECDH',public:peer},r.keys.privateKey,256);
 const agreement=await crypto.subtle.importKey('raw',shared,'HKDF',false,['deriveBits']);
 const keys=await crypto.subtle.deriveBits({name:'HKDF',hash:'SHA-256',salt:new TextEncoder().encode(r.room),info:new TextEncoder().encode('Callroom random audio v1')},agreement,512);
 r.secret=b64(keys.slice(0,32));r.relayInvite=b64(keys.slice(32));
 if(current!==r||r.finishing||state.fallback)return;
 const pc=new RTCPeerConnection(iceConfig);r.pc=pc;
 for(const track of r.stream.getAudioTracks())pc.addTrack(track,r.stream);
 pc.ontrack=({streams,track})=>{
  if(current!==r)return;
  $('remote').srcObject=streams[0]??new MediaStream([track]);
  void $('remote').play().catch(()=>{if(current===r)show('sound',true);});
 };
 pc.onconnectionstatechange=()=>{
  if(current!==r||r.finishing)return;
  if(pc.connectionState==='connected'){r.connected=true;status('Connected','Direct browser-to-browser audio.','success');}
  if(pc.connectionState==='failed')void askFallback(r);
 };
 if(r.role==='host'){
  try{await pc.setLocalDescription(await pc.createOffer());await waitForCandidates(pc);await publish(r,'offer');}catch{await askFallback(r);}
 }
}
async function publish(r,kind){
 if(current!==r||r.finishing)return;
 await request('publish',r,await seal(r.secret,r.room,kind,r.pc.localDescription.toJSON()));
}
async function useSignal(r,state){
 if(!state.signal||r.pc.remoteDescription)return;
 const kind=r.role==='host'?'answer':'offer', signal=await open(r.secret,r.room,kind,state.signal);
 if(signal?.type!==kind||typeof signal.sdp!=='string')throw Error('invalid signal');
 if(current!==r||r.finishing)return;
 await r.pc.setRemoteDescription(signal);
 if(kind==='offer'){
  try{await r.pc.setLocalDescription(await r.pc.createAnswer());await waitForCandidates(r.pc);await publish(r,'answer');}catch{await askFallback(r);}
 }
}
async function askFallback(r){
 if(current!==r||r.finishing||r.fallback||r.requestingFallback)return;
 r.requestingFallback=true;
 try{await request('fallback',r);status('Trying the backup connection','Stay here while Callroom connects you.','busy');}
 catch{}finally{r.requestingFallback=false;}
}
async function useRelay(r,m){
 if(r.transport||current!==r||r.finishing)return;
 r.fallback=true;r.pc?.close();r.connected=false;
 status('Connecting via the free relay','Direct audio didn’t connect.','busy');
 if(r.role==='guest'&&!m.relayReady)return;
 try{
  r.transport=await openMatchRelay(r,{
   onCreated:()=>request('relay_ready',r),
   onReady:()=>{if(current===r){r.connected=true;status('Connected','Encrypted audio is using the relay.','success');if(r.ctx.state!=='running')show('sound',true);}},
   onError:()=>{if(current===r&&!r.finishing)status('Backup connection unavailable','Try Skip, or return to private calling.','error');}
  });
  if(current!==r||r.finishing)r.transport.stop();
 }catch{if(current===r)status('Backup connection unavailable','Try Skip, or return to private calling.','error');}
}
async function poll(r){
 if(current!==r||r.finishing)return;
 try{
  r.enrolled=true;
  const m=await request(r.room?'state':'enter',r);
  if(current!==r||r.finishing)return;
  if(m.state==='busy'){status('Queue is full','We’ll keep checking for a spot.','busy');}
  else if(m.state==='waiting'){status('Looking for a match','Leave the queue whenever you want.','busy');}
  else if(m.state==='matched'){
   if(!r.room)await setup(r,m);
   if(current===r&&!r.finishing){
    if(m.fallback)await useRelay(r,m);
    else if(r.pc){await useSignal(r,m);if(!r.connected&&Date.now()>r.directDeadline)await askFallback(r);}
   }
  }else if(m.state==='ended'){reset(r,'The match ended','Tap Find a match when you’re ready.');return;}
  else if(r.room){reset(r,'This room expired','Find another match to continue.');return;}
  r.failures=0;
 }catch(e){
  if(current!==r||r.finishing)return;
  if(e.message==='AccessCode'){reset(r,'Access code not accepted','Check the beta code and try again.','error');return;}
  if(++r.failures>=3||r.room){status('Connection did not complete','Try Skip for another match, or use a private invite call.','error');if(!r.room)reset(r,'Matching is unavailable','Try again in a moment.','error');return;}
 }
 if(current===r&&!r.finishing)r.timer=setTimeout(()=>void poll(r),r.connected?3000:1800);
}
async function start(){
 if(current||!$('opt').checked)return;
 if(!navigator.mediaDevices?.getUserMedia||!window.RTCPeerConnection){status('This browser can’t place direct calls','Try a current browser.','error');return;}
 const r={proposal:crypto.randomUUID(),failures:0,code:$('code').value.trim()};current=r;controls();status('Allow your microphone','Your audio isn’t sent until a call connects.','busy');
 try{
  r.ctx=new AudioContext();void r.ctx.resume().catch(()=>{});
  const stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true},video:false});
  if(current!==r||r.finishing){stream.getTracks().forEach(t=>t.stop());return;}
  r.stream=stream;r.keys=await crypto.subtle.generateKey({name:'ECDH',namedCurve:'P-256'},true,['deriveBits']);
  r.pub=b64(await crypto.subtle.exportKey('raw',r.keys.publicKey));
  void poll(r);
 }catch(e){reset(r,e.name==='NotAllowedError'?'Microphone access blocked':'Microphone unavailable','Check your browser permission and try again.','error');}
}
$('opt').onchange=controls;$('code').oninput=controls;$('find').onclick=()=>void start();$('cancel').onclick=()=>void finish('leave');
$('skip').onclick=()=>void finish('skip',true);$('end').onclick=()=>void finish('leave');$('block').onclick=()=>void finish('block');
$('mute').onclick=()=>{if(current?.stream){current.muted=!current.muted;current.stream.getAudioTracks().forEach(t=>t.enabled=!current.muted);controls();}};
$('report').onclick=()=>{if(current?.room)show('reportPanel',true);};
$('cancelReport').onclick=()=>show('reportPanel',false);$('submitReport').onclick=()=>void finish('report',false,$('reason').value);
$('sound').onclick=()=>{const r=current;if(!r)return;void (r.fallback?r.ctx.resume():$('remote').play()).then(()=>show('sound',false)).catch(()=>status('Sound is disabled','Check your audio output.','error'));};
window.addEventListener('pagehide',()=>{
 const r=current;if(!r||!r.enrolled)return;
 void fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},credentials:'omit',keepalive:true,body:JSON.stringify({op:'leave',client:token,code:r.code,room:r.room??r.proposal})}).catch(()=>{});
});
controls();
