/* Team sign-in and Management share the staff sound choice for this tab. */
(()=>{
 const button=document.getElementById("soundToggle"), Audio=window.AudioContext||window.webkitAudioContext;
 if(!button)return;
 if(!Audio){button.hidden=true;return}
 const key="tt-staff-sound-enabled";
 let enabled=false,context=null;
 try{enabled=sessionStorage.getItem(key)==="1"}catch{}
 const patterns={order:[660,880,1046],status:[740,554],request:[988,784,988],late:[440,440,330]};
 function render(){
  button.textContent=enabled?"Sounds on":"Enable sounds";
  button.setAttribute("aria-pressed",String(enabled));
  button.dataset.soundState=!enabled?"off":context?.state==="running"?"enabled":"armed";
  button.title=enabled&&button.dataset.soundPreview==="true"&&context?.state!=="running"?"Sounds are on. If your browser blocks playback after refresh, tap anywhere on this page.":"";
 }
 function resume(){
  if(!enabled||button.dataset.soundPreview!=="true")return Promise.resolve();
  try{
   if(!context||context.state==="closed"){context=new Audio();context.addEventListener("statechange",render)}
   if(context.state!=="running")return context.resume().then(render,render);
  }catch{}
  return Promise.resolve();
 }
 function play(kind="status"){
  if(!enabled||context?.state!=="running")return;
  try{
   const now=context.currentTime;
   (patterns[kind]||patterns.status).forEach((hz,i)=>{
    const osc=context.createOscillator(),gain=context.createGain(),start=now+i*(kind==="late"?.24:.15);
    osc.type=kind==="late"?"triangle":"sine";osc.frequency.value=hz;
    gain.gain.setValueAtTime(.0001,start);
    gain.gain.exponentialRampToValueAtTime(kind==="late"?.22:.16,start+.025);
    gain.gain.exponentialRampToValueAtTime(.0001,start+.19);
    osc.connect(gain);gain.connect(context.destination);osc.onended=()=>{osc.disconnect();gain.disconnect()};
    osc.start(start);osc.stop(start+.21);
   });
  }catch{}
 }
 window.playStaffOrderSound=play;
 button.addEventListener("click",()=>{
  enabled=!enabled;
  try{if(enabled)sessionStorage.setItem(key,"1");else sessionStorage.removeItem(key)}catch{}
  if(enabled){resume().then(()=>play("order"))}
  else if(context?.state==="running")context.suspend().catch(()=>{});
  render();
 });
 for(const type of ["click","pointerup","touchend","keydown"])document.addEventListener(type,e=>{
  if(e.isTrusted&&!button.contains(e.target)&&e.key!=="Escape")resume();
 },{capture:true,passive:true});
 render();
 if(enabled)resume();
})();
