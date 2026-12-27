export const iceConfig={iceServers:[{urls:['stun:stun.cloudflare.com:3478','stun:stun.cloudflare.com:443']}]};
const hasCandidates=pc=>/^a=candidate:/m.test(pc.localDescription?.sdp??'');
export function waitForCandidates(pc, timeoutMs=12000){
 return new Promise((resolve,reject)=>{
  let timer;
  const done=()=>{
   clearTimeout(timer);
   pc.removeEventListener('icegatheringstatechange',check);
   if(hasCandidates(pc))resolve();
   else reject(Error('No audio connection path was found on this network. Try Wi‑Fi or another network.'));
  };
  const check=()=>{if(pc.iceGatheringState==='complete')done();};
  timer=setTimeout(done,timeoutMs);
  pc.addEventListener('icegatheringstatechange',check);
  check();
 });
}
