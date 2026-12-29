import {randomToken,validToken,seal,open} from './call-crypto.mjs';
import {iceConfig,waitForCandidates} from './voice-ice.mjs';
const endpoint='https://br-weathered-sky-bhs8b727-voicecall.compute.c-10.eu-central-1.aws.neon.tech/';
const $=s=>document.getElementById(s), ui=Object.fromEntries(['start','join','end','mute','copy','play','invite','inviteWrap','audio','state','heading','intro'].map(s=>[s,$(s)]));
const args=new URLSearchParams(location.hash.slice(1)),fragmentRoom=args.get('room'),fragmentKey=args.get('key'),fragmentInvite=args.get('invite');
const uuid=s=>typeof s==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(s);
const incoming=uuid(fragmentRoom)&&validToken(fragmentKey)&&validToken(fragmentInvite);
let current=null, timer, busy=false, hasEnded=false;
const say=s=>ui.state.textContent=s;
const visible=(id,show=true)=>ui[id].hidden=!show;
const controls=()=>{visible('start',!incoming&&!current);visible('join',incoming&&!current&&!hasEnded);visible('end',!!current);visible('mute',!!current?.stream);visible('copy',current?.side==='host'&&!!current.inviteUrl);visible('inviteWrap',current?.side==='host'&&!!current.inviteUrl);};
if(incoming){ui.heading.textContent='Join a voice call';say('Tap Join call to use your microphone.');}
else if(location.hash){say('This invitation is invalid. Ask the host for a new link.');}
async function api(action,r,extra={}){
 const resp=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},credentials:'omit',cache:'no-store',redirect:'error',
  signal:AbortSignal.timeout(9000),body:JSON.stringify({action,room:r.room,token:r.token,...extra})});
 if(resp.status===404)throw Error('This invitation expired, ended, or has already been used.');
 if(!resp.ok)throw Error('Calling is temporarily unavailable. Please try again.');
 return resp.json();
}
const own=r=>current===r;
function close(r,message){
 if(!own(r))return;
 clearTimeout(timer);current=null;hasEnded=true;
 r.pc?.close();for(const tr of r.stream?.getTracks()??[])tr.stop();
 ui.audio.srcObject=null;visible('play',false);ui.mute.setAttribute('aria-pressed','false');ui.mute.textContent='Mute';ui.invite.value='';controls();say(message);
}
async function mic(r){
 if(!navigator.mediaDevices?.getUserMedia||!window.RTCPeerConnection)throw Error('Voice calling is not supported in this browser.');
 const stream=await navigator.mediaDevices.getUserMedia({audio:true,video:false});
 if(!own(r)){for(const t of stream.getTracks())t.stop();throw Error('Call ended.');}
 r.stream=stream;
 const pc=new RTCPeerConnection(iceConfig);r.pc=pc;
 for(const t of stream.getAudioTracks())pc.addTrack(t,stream);
 pc.ontrack=e=>{if(!own(r))return;ui.audio.srcObject=e.streams[0]??new MediaStream([e.track]);void ui.audio.play().catch(()=>{if(own(r))visible('play');});};
 pc.onconnectionstatechange=()=>{if(!own(r))return;
  if(pc.connectionState==='connected'){say('Connected.');r.connected=true;controls();}
  if(pc.connectionState==='disconnected')say('Connection interrupted. Keep this tab open to reconnect.');
  if(pc.connectionState==='failed'){void finish(r,'Couldn’t connect. Try a different network or send a fresh invite.');}
 };
 controls();return pc;
}
function peerDescription(value,kind){
 if(value?.type!==kind||typeof value.sdp!=='string'||!value.sdp.startsWith('v=0'))throw Error('The connection details could not be verified.');
 return {type:kind,sdp:value.sdp};
}
function poll(r){
 if(!own(r))return;
 timer=setTimeout(async()=>{
  if(!own(r))return;
  try{
   const result=await api('read',r);if(!own(r))return;r.errors=0;
   if(r.side==='host'&&!r.answered&&result.answer){
    await r.pc.setRemoteDescription(peerDescription(await open(r.key,r.room,'answer',result.answer),'answer'));
    r.answered=true;r.inviteUrl=null;controls();if(!r.connected)say('Guest joined. Connecting audio…');
   }
  }catch(e){
   if(!own(r))return;
   if(/expired|ended/.test(e.message)||++r.errors>=3){close(r,/expired|ended/.test(e.message)?'The call ended.':'Lost the connection to this room.');return;}
  }
  poll(r);
 },r.connected?5000:1600);
}
async function finish(r,message='Call ended.'){
 const joined=r.saved;close(r,message);
 if(joined)try{await api('end',r);}catch{}
}
async function start(side){
 if(busy||current)return;
 busy=true;const r={side,room:side==='host'?crypto.randomUUID():fragmentRoom,key:side==='host'?randomToken():fragmentKey,token:randomToken(),errors:0};
 current=r;controls();
 try{
  say('Allow microphone access to continue.');const pc=await mic(r);
  if(side==='host'){
   await pc.setLocalDescription(await pc.createOffer());await waitForCandidates(pc);if(!own(r))return;
   const invite=randomToken();
   await api('start',r,{invite,signal:await seal(r.key,r.room,'offer',pc.localDescription.toJSON())});
   r.saved=true;if(!own(r)){void api('end',r).catch(()=>{});return;}
   const url=new URL(location.pathname,location.origin);
   url.hash=new URLSearchParams({room:r.room,key:r.key,invite}).toString();r.inviteUrl=url.href;ui.invite.value=url.href;
   say('Waiting for the other person. Copy and share the invite.');controls();
  }else{
   const temp={...r,token:fragmentInvite}, result=await api('read',temp);if(!own(r))return;
   await pc.setRemoteDescription(peerDescription(await open(r.key,r.room,'offer',result.offer),'offer'));
   await pc.setLocalDescription(await pc.createAnswer());await waitForCandidates(pc);if(!own(r))return;
   await api('join',temp,{guest:r.token,signal:await seal(r.key,r.room,'answer',pc.localDescription.toJSON())});
   r.saved=true;if(!own(r)){void api('end',r).catch(()=>{});return;}
   history.replaceState(null,'',location.pathname);if(!r.connected)say('Connecting audio…');
  }
  poll(r);
 }catch(e){
  if(own(r)){
   close(r,e.name==='NotAllowedError'?'Microphone permission was denied. Allow it in browser settings and try again.':e.name==='NotFoundError'?'No microphone was found.':e.message||'Couldn’t start the call.');
   if(incoming&&!/expired|ended/.test(e.message)){hasEnded=false;controls();}
  }
 }finally{busy=false;}
}
ui.start.onclick=()=>void start('host');ui.join.onclick=()=>void start('guest');ui.end.onclick=()=>{if(current)void finish(current);};
ui.mute.onclick=()=>{if(!current?.stream)return;const muted=ui.mute.getAttribute('aria-pressed')!=='true';for(const t of current.stream.getAudioTracks())t.enabled=!muted;ui.mute.textContent=muted?'Unmute':'Mute';ui.mute.setAttribute('aria-pressed',String(muted));};
ui.copy.onclick=async()=>{if(!current?.inviteUrl)return;try{await navigator.clipboard.writeText(current.inviteUrl);say('Invite link copied.');}catch{ui.invite.select();say('Select and copy the invite link.');}};
ui.play.onclick=()=>void ui.audio.play().then(()=>visible('play',false)).catch(()=>say('Your browser is blocking sound.'));
window.addEventListener('pagehide',()=>{const r=current;if(!r)return;close(r,'Call ended.');if(r.saved)void fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},credentials:'omit',keepalive:true,body:JSON.stringify({action:'end',room:r.room,token:r.token})}).catch(()=>{});});
controls();
