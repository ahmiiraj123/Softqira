import {randomToken} from './call-crypto.mjs';
import {audioCipher} from './relay-crypto.mjs';
const endpoint='wss://br-young-feather-bhngdyca-randomrelay.compute.c-10.eu-central-1.aws.neon.tech/relay-v2';
export async function openMatchRelay(room,{onCreated,onReady,onError}){
 const {ctx,stream,role}=room;
 await ctx.audioWorklet.addModule('./voice-capture.mjs');
 const cipher=await audioCipher(room.secret,room.room,role);
 const mic=ctx.createMediaStreamSource(stream),tap=new AudioWorkletNode(ctx,'voice-capture',{numberOfOutputs:1}),silent=ctx.createGain();
 silent.gain.value=0;mic.connect(tap);tap.connect(silent);silent.connect(ctx.destination);
 const ws=new WebSocket(endpoint);ws.binaryType='arraybuffer';
 let active=true,ready=false,tx=Promise.resolve(),rx=Promise.resolve(),queued=0,playAt=0;
 const stop=()=>{
  if(!active)return;active=false;clearTimeout(timer);
  if(ws.readyState===1)try{ws.send('end');}catch{}
  ws.close();mic.disconnect();tap.disconnect();silent.disconnect();
 };
 const fail=()=>{if(active){onError();stop();}};
 const timer=setTimeout(fail,18000);
 ws.onopen=()=>ws.send(JSON.stringify({type:role,room:room.room,invite:room.relayInvite,ticket:randomToken(),resume:false,code:room.code}));
 ws.onclose=fail;ws.onerror=fail;
 tap.port.onmessage=({data})=>{
  if(!ready||!active||room.muted||ws.readyState!==1||ws.bufferedAmount>4096||queued>=5)return;
  queued++;tx=tx.then(()=>cipher.encrypt(data)).then(packet=>{if(active&&ws.readyState===1&&!room.muted)ws.send(packet);}).catch(()=>{}).finally(()=>{queued--;});
 };
 ws.onmessage=({data})=>{
  if(!active)return;
  if(data==='created'&&role==='host')void Promise.resolve(onCreated()).catch(fail);
  else if(data==='ready'){clearTimeout(timer);ready=true;onReady();}
  else if(data==='ended'||data==='unavailable')fail();
  else if(data instanceof ArrayBuffer&&ready){
   rx=rx.then(()=>cipher.decrypt(data)).then(clear=>{
    if(!active||ctx.state!=='running')return;
    const frame=new Uint8Array(clear),b=ctx.createBuffer(1,frame.length,8000),out=b.getChannelData(0);
    for(let i=0;i<frame.length;i++){const x=(frame[i]-127.5)/127.5;out[i]=Math.sign(x)*Math.expm1(Math.abs(x)*Math.log(256))/255;}
    if(!playAt||playAt<ctx.currentTime||playAt-ctx.currentTime>.3)playAt=ctx.currentTime+.065;
    const player=ctx.createBufferSource();player.buffer=b;player.connect(ctx.destination);player.start(playAt);playAt+=b.duration;
   }).catch(()=>{});
  }
 };
 return {stop};
}
