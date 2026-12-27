import {shouldReconnect} from './voice-resume.mjs';
import {explainCallIssue,profilesForRoom,setMicMuted} from './voice-feedback.mjs';
import {renderInviteQr} from './voice-invite-qr.mjs';
import {randomToken,validToken} from './call-crypto.mjs';
import {audioCipher} from './relay-crypto.mjs';
import {createVideoFallback} from './private-video-fallback.mjs';
import {callMode,cameraConstraints,mediaConstraints,createSignalReceiver,encodeSignal,createVideoSession} from './private-video.mjs?v=3';
const legacyEndpoint='wss://br-dark-thunder-bghnig5l-voiceresume.compute.c-9.eu-central-1.aws.neon.tech/relay';
const resumeEndpoint='wss://br-dark-thunder-bghnig5l-voiceresume.compute.c-9.eu-central-1.aws.neon.tech/relay-v2';
const $=x=>document.getElementById(x);
function say(title,hint='',tone='idle'){
 if(typeof title==='object')({title,hint,tone}=title);
 $('state').textContent=title;
 $('hint').textContent=hint;
 $('hint').hidden=!hint;
 $('statusWrap').dataset.tone=tone;
}
function person(prefix,profile){
 $(prefix+'Name').textContent=profile?.name??'Guest';
 $(prefix+'Avatar').textContent=profile?.avatar??'…';
 $(prefix+'Avatar').dataset.color=profile?.tone??'neutral';
}
function syncSound(r){
 const paused=current===r&&(r.micLost||(r.ready&&r.ctx?.state!=='running'));
 show('play',!!paused);
 if(paused)say('Audio paused','Tap Resume audio to restore your microphone or speaker.','busy');
 else if(r.soundPaused&&current===r&&r.ready)say('Connected','Sound is enabled.','success');
 r.soundPaused=paused;
}

const args=new URLSearchParams(location.hash.slice(1));
const uuid=s=>/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(s??'');
const incoming=uuid(args.get('room'))&&validToken(args.get('key'))&&validToken(args.get('invite'));
const inviteMode=callMode(args);
let current=null,consumed=false,lastQrUrl=null,cameraRejected=false;
const show=(id,on)=>{$(id).hidden=!on;};
function controls(){
 show('start',!current&&!incoming);show('startVideo',!current&&!incoming);show('join',!current&&incoming&&!consumed);
 show('audioOnly',!current&&incoming&&!consumed&&cameraRejected);
 show('videoPanel',current?.mode==='video');show('camera',current?.mode==='video'&&!!current.stream);
 $('camera').textContent=current?.camera?'Turn camera off':'Turn camera on';
 $('camera').disabled=!!current?.cameraPending;
 show('end',!!current);show('mute',!!current?.stream);
 show('participants',!!current);
 if(current){
  const pair=current.profiles;
  person('you',pair[current.role]);
  person('peer',current.ready?pair[current.role==='host'?'guest':'host']:null);
  $('micState').textContent=current.stream?(current.muted?'You · Mic muted':'You · Mic on'):'You · Setting up mic';
  $('peerState').textContent=current.ready?'Connected':'Not connected';
 }
 $('muteLabel').textContent=current?.muted?'Unmute mic':'Mute mic';
 $('mute').setAttribute('aria-pressed',String(!!current?.muted));
 const url=current?.url??null;
 show('copy',!!url);show('share',!!url&&typeof navigator.share==='function');show('inviteWrap',!!url);
 if(url!==lastQrUrl){
  lastQrUrl=url;
  try{show('inviteQr',renderInviteQr($('inviteQrCanvas'),url));}
  catch{show('inviteQr',false);}
 }
}
function stop(r,message){
 if(current!==r)return;
 current=null;clearTimeout(r.timeout);clearTimeout(r.retry);
 if(r.ws?.readyState===1)try{r.ws.send('end');}catch{}
 try{r.ws?.close();}catch{}
 r.fallback?.close();renderBackup(r,null);r.video?.close();r.camera?.stop();$('localVideo').srcObject=null;$('remoteVideo').srcObject=null;$('videoStatus').textContent='';
 r.stream?.getTracks().forEach(t=>t.stop());
 if(r.ctx)void r.ctx.close().catch(()=>{});
 show('play',false);$('invite').value='';
 say(message);controls();
}
function play(r,buf){
 if(current!==r||!r.ready||r.ctx.state!=='running')return;
 const frame=new Uint8Array(buf),b=r.ctx.createBuffer(1,frame.length,8000),data=b.getChannelData(0);
 for(let i=0;i<frame.length;i++){const x=(frame[i]-127.5)/127.5;data[i]=Math.sign(x)*Math.expm1(Math.abs(x)*Math.log(256))/255;}
 const t=r.ctx.currentTime;
 if(!r.playAt||r.playAt<t||r.playAt-t>0.30)r.playAt=t+0.065;
 const n=r.ctx.createBufferSource();n.buffer=b;n.connect(r.ctx.destination);n.start(r.playAt);r.playAt+=b.duration;
}
async function prepareMic(r,permission){
 const stream=await (permission??navigator.mediaDevices.getUserMedia(mediaConstraints('audio')));
 if(current!==r){stream.getTracks().forEach(t=>t.stop());return false;}
 const cam=stream.getVideoTracks()[0];
 if(cam){stream.removeTrack(cam);setPreview(r,cam);}
 r.stream?.getTracks().forEach(t=>t.stop());
 r.mic?.disconnect();
 r.stream=stream;r.micLost=false;setMicMuted(stream,!!r.muted);controls();
 for(const track of stream.getAudioTracks())track.addEventListener('ended',()=>{
  if(current!==r||r.stream!==stream)return;
  r.micLost=true;
  show('play',true);
  say('Microphone paused','Tap Resume audio to reconnect your microphone.','busy');
 },{once:true});
 if(!r.tap){
  await r.ctx.audioWorklet.addModule('./voice-capture.mjs');
  if(current!==r)return false;
  r.tap=new AudioWorkletNode(r.ctx,'voice-capture',{numberOfOutputs:1});
  const silent=r.ctx.createGain();silent.gain.value=0;r.tap.connect(silent);silent.connect(r.ctx.destination);
  let queued=0;
  r.tap.port.onmessage=({data})=>{
   const socket=r.ws;
   if(current!==r||!r.ready||r.muted||r.micLost||socket?.readyState!==1||socket.bufferedAmount>4096||queued>=5)return;
   queued++;
   void sendFrame(r,socket,data,()=>!r.muted&&!r.micLost).catch(()=>{}).finally(()=>{queued--;});
  };
 }
 r.mic=r.ctx.createMediaStreamSource(stream);r.mic.connect(r.tap);return true;
}
function setPreview(r,track){
 r.camera=track;
 $('localVideo').srcObject=track?new MediaStream([track]):null;
 if(track)track.addEventListener('ended',()=>{
  if(current===r&&r.camera===track){
   setPreview(r,null);r.fallback?.cameraOff();
   $('videoStatus').textContent='Camera stopped. Tap Turn camera on to resume.';
  }
 },{once:true});
 controls();
}
function sendFrame(r,socket,data,allowed=()=>true){
 const active=()=>current===r&&socket===r.ws&&socket.readyState===1&&r.ready&&allowed();
 const result=(r.tx??Promise.resolve()).then(async()=>{
  if(!active())return;
  const packet=await r.cipher.encrypt(data);
  if(active())socket.send(packet);
 });
 r.tx=result.catch(()=>{});
 return result;
}
function renderBackup(r,data){
 if(data&&current!==r)return;
 const image=$('remoteBackup'),remote=$('remoteVideo');
 if(r.backupUrl)URL.revokeObjectURL(r.backupUrl);
 r.backupUrl=data?URL.createObjectURL(new Blob([data],{type:'image/jpeg'})):null;
 if(r.backupUrl)image.src=r.backupUrl;else image.removeAttribute('src');
 image.hidden=!r.backupUrl;remote.hidden=!!r.backupUrl;
}
function setupVideo(r){
 r.readSignal=createSignalReceiver();
 const canSend=()=>current===r&&r.ready&&r.ws?.readyState===1&&r.ws.bufferedAmount<4096;
 function send(message,allowed=()=>true){
  const ws=r.ws;
  const active=()=>canSend()&&ws===r.ws&&allowed();
  const work=(r.signalTx??Promise.resolve()).then(async()=>{
   for(const frame of encodeSignal(message)){
    if(!active())return;
    await sendFrame(r,ws,frame,active);
    await new Promise(resolve=>setTimeout(resolve,45));
   }
  });
  r.signalTx=work.catch(()=>{});
  return work;
 }
 const onStatus=status=>{if(current===r)$('videoStatus').textContent=status;};
 r.fallback=createVideoFallback({
  preview:$('localVideo'),send,canSend,
  hasCamera:()=>r.camera?.readyState==='live'&&!document.hidden,
  onFrame:frame=>renderBackup(r,frame),onStatus
 });
 if(typeof RTCPeerConnection!=='function'){
  onStatus('Direct video unavailable. Trying low-bandwidth video.');
  return;
 }
 r.video=createVideoSession({
  role:r.role,track:r.camera,send,
  onRemote:stream=>{
   if(current!==r)return;
   $('remoteVideo').srcObject=stream;
   if(!stream)r.fallback.direct(false);
  },
  onStatus
 });
 onStatus('Waiting to connect video…');
}
$('remoteVideo').addEventListener('playing',()=>{
 const r=current;
 if(r?.fallback&&$('remoteVideo').srcObject)r.fallback.direct(true);
});
function rejoin(r){
 if(current!==r||document.hidden||navigator.onLine===false)return;
 if(r.ws?.readyState===0||r.ws?.readyState===1)return;
 if(!shouldReconnect(r)){stop(r,explainCallIssue('invite'));return;}
 connect(r);
}
function connect(r){
 clearTimeout(r.retry);r.retry=null;
 const host=r.role==='host';
 const socket=new WebSocket(r.resumable?resumeEndpoint:legacyEndpoint);
 r.ws=socket;socket.binaryType='arraybuffer';let online=false,running=Promise.resolve();
 const isCurrent=()=>current===r&&r.ws===socket;
 say(r.admitted?'Reconnecting to this room':'Connecting securely',r.admitted?'Your room and invite are unchanged.':'Keep this tab open while we set up your call.','busy');
 r.timeout=setTimeout(()=>{
  if(!isCurrent())return;
  if(r.admitted&&r.resumable)socket.close();
  else stop(r,explainCallIssue(navigator.onLine===false?'offline':'timeout'));
 },15000);
 socket.onopen=()=>{
  online=true;
  socket.send(JSON.stringify({type:r.role,room:r.room,invite:r.invite,...(r.resumable?{ticket:r.ticket,resume:!!r.admitted}:{})}));
 };
 socket.onmessage=({data})=>{
  if(!isCurrent())return;
  if(data==='created'&&host){
   clearTimeout(r.timeout);r.admitted=true;
   const url=new URL('/',location.origin);
   url.hash=new URLSearchParams({room:r.room,key:r.key,invite:r.invite,...(r.resumable?{v:'2'}:{}),...(r.mode==='video'?{mode:'video'}:{})}).toString();
   r.url=url.href;$('invite').value=r.url;
   say('Waiting for your guest','Share the invite link or have them scan the QR code.','busy');controls();
  }else if(data==='ready'){
   clearTimeout(r.timeout);r.reconnects=0;r.admitted=r.ready=true;r.url=null;$('invite').value='';
   if(!host&&!consumed){consumed=true;history.replaceState(null,'',location.pathname);}
   say('Connected','Both participants are in the room.','success');controls();syncSound(r);
   r.fallback?.begin();void r.video?.start();
  }else if(data==='ended'){
   stop(r,{title:'Call ended',hint:'The private invite is no longer active.',tone:'idle'});
  }else if(data==='unavailable'){
   stop(r,explainCallIssue('invite'));
  }else if(data instanceof ArrayBuffer&&r.ready){
   running=running.then(()=>r.cipher.decrypt(data)).then(clear=>{
    if(!isCurrent())return;
    const message=r.readSignal?.(new Uint8Array(clear));
    if(message===undefined)play(r,clear);
    else if(message&&!r.fallback?.receive(message)&&r.video)r.videoRx=(r.videoRx??Promise.resolve()).then(()=>r.video.receive(message)).catch(()=>{});
   }).catch(()=>{});
  }
 };
 socket.onclose=({code})=>{
  if(!isCurrent())return;
  clearTimeout(r.timeout);r.ws=null;r.ready=false;
  if(shouldReconnect(r)){
   controls();
   say('Connection interrupted','This room is still open. Reconnecting on this screen when your connection is back.','busy');
   if(!document.hidden&&navigator.onLine!==false){
    const delay=r.mode==='video'?Math.min(4200,900*++r.reconnects):1200;
    r.retry=setTimeout(()=>rejoin(r),delay);
   }
   return;
  }
  const offline=navigator.onLine===false;
  stop(r,!host&&online&&!offline&&code===1006?{title:'Couldn’t join the call',hint:'Check your connection or ask for a fresh invite.',tone:'error'}:explainCallIssue(offline?'offline':!host&&online&&code===1008?'invite':'relay'));
 };
 socket.onerror=()=>{if(isCurrent()&&!r.admitted&&!online)stop(r,explainCallIssue(navigator.onLine===false?'offline':'relay'));};
}
async function start(role,mode='audio',withoutCamera=false){
 if(current)return;
 if(navigator.onLine===false){say(explainCallIssue('offline'));return;}
 const host=role==='host';
 const r={role,mode,reconnects:0,room:host?crypto.randomUUID():args.get('room'),key:host?randomToken():args.get('key'),invite:host?randomToken():args.get('invite'),
  resumable:host||args.get('v')==='2',ticket:randomToken(),expiresAt:Date.now()+30*60*1000};
 r.profiles=profilesForRoom(r.room);
 cameraRejected=false;current=r;controls();
 const video=mode==='video'&&!withoutCamera;
 say(video?'Allow camera and microphone':'Allow microphone access','Choose Allow in your browser’s prompt.','busy');
 try{
  if(!navigator.mediaDevices?.getUserMedia||!window.AudioContext||!window.AudioWorkletNode){stop(r,explainCallIssue('unsupported'));return;}
  r.ctx=new AudioContext();
  const permission=navigator.mediaDevices.getUserMedia(mediaConstraints(video?'video':'audio'));
  // Attach a rejection handler immediately; speaker initialization can also be asynchronous.
  void permission.catch(()=>{});
  const resume=r.ctx.resume();
  r.ctx.addEventListener('statechange',()=>{if(current===r&&r.ready&&!document.hidden)syncSound(r);});
  const mic=await prepareMic(r,permission);
  await resume;
  if(!mic||current!==r)return;
  r.cipher=await audioCipher(r.key,r.room,r.role);
  if(current!==r)return;
  if(mode==='video')setupVideo(r);
  connect(r);
 }catch(e){
  if(video&&['NotAllowedError','NotFoundError','NotReadableError','OverconstrainedError'].includes(e.name)){
   cameraRejected=!host;
   stop(r,{title:'Camera or microphone unavailable',hint:host?'Check your browser permissions and try Video Call again, or choose Audio Call.':'Check your browser permissions, or join with audio only.',tone:'error'});
  }else stop(r,explainCallIssue(e.name));
 }
}
$('start').onclick=()=>void start('host');
$('startVideo').onclick=()=>void start('host','video');
$('join').onclick=()=>void start('guest',inviteMode);
$('audioOnly').onclick=()=>void start('guest',inviteMode,true);
$('camera').onclick=async()=>{
 const r=current;if(r?.mode!=='video'||!r.stream||r.cameraPending)return;
 r.cameraPending=true;controls();
 try{
  if(r.camera){
   const track=r.camera;track.stop();setPreview(r,null);r.fallback?.cameraOff();await r.video?.setTrack(null);
   if(current===r)$('videoStatus').textContent='Your camera is off.';
  }else{
   const stream=await navigator.mediaDevices.getUserMedia({audio:false,video:cameraConstraints});
   const track=stream.getVideoTracks()[0];
   if(current!==r){track.stop();return;}
   try{await r.video?.setTrack(track);}
   catch(e){track.stop();throw e;}
   if(current!==r){track.stop();return;}
   setPreview(r,track);$('videoStatus').textContent='Your camera is on.';
  }
 }catch{if(current===r)$('videoStatus').textContent='Camera unavailable. Check permission and try again.';}
 finally{if(current===r){r.cameraPending=false;controls();}}
};
$('end').onclick=()=>{if(current)stop(current,'Call ended.');};
$('mute').onclick=()=>{
 const r=current;if(!r?.stream)return;r.muted=setMicMuted(r.stream,!r.muted);controls();
};
$('play').onclick=async()=>{
 const r=current;if(!r?.ctx)return;
 try{
  await r.ctx.resume();
  if(r.micLost)await prepareMic(r);
  if(current===r){syncSound(r);if(r.ready&&r.ctx.state==='running'&&!r.micLost)say('Connected','Audio is active.','success');}
 }catch(e){if(current===r)say(explainCallIssue(e.name));}
};
$('copy').onclick=async()=>{const url=current?.url;if(!url)return;try{await navigator.clipboard.writeText(url);if(current?.url===url)say('Invite link copied','Send it only to the person you want to call.','success');}catch{if(current?.url===url){$('invite').select();say('Copy the selected link','Your browser didn’t allow automatic copying.','busy');}}};
$('share').onclick=async()=>{
 const r=current,url=r?.url;if(!url)return;
 try{await navigator.share({title:'Join my Callroom call',url});}catch(e){if(e.name!=='AbortError'&&current===r)say('Couldn’t open sharing','Use Copy invite link instead.','error');}
};
function foreground(){
 const r=current;if(!r||document.hidden)return;
 if(!r.ws||r.ws.readyState>1)rejoin(r);
 else if(r.ready||r.micLost)syncSound(r);
}
window.addEventListener('pageshow',foreground);
document.addEventListener('visibilitychange',foreground);
window.addEventListener('online',foreground);
window.addEventListener('offline',()=>{const r=current;if(r?.admitted&&r.resumable)r.ws?.close();});
window.addEventListener('pagehide',e=>{
 if(e.persisted&&current?.resumable)current.ws?.close();
});
if(incoming){
 document.body.dataset.mode='guest';const video=inviteMode==='video';
 $('heading').textContent=video?'Join a video call':'Join an audio call';
 $('join').textContent=video?'Join video call':'Join audio call';
 $('intro').textContent='You’ve received a private one-to-one invitation.';
 say('You’re invited',video?'Join and allow camera and microphone access.':'Join and allow microphone access.');
}
else if(location.hash)say(explainCallIssue('invalid'));
controls();
