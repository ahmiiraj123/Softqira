/* Low-volume original instrumental. Do not create a media element until a customer gesture. */
(() => {
 const button=document.getElementById("customerMusicToggle"),chimes=document.getElementById("customerSoundToggle");
 if(!button)return;
 if(new URLSearchParams(location.search).get("receipt")==="1"){button.hidden=true;return;}
 const script=document.currentScript;
 const track=new URL("thyme-evening-loop.mp3?v=20261213-evening",script.src);
 const key="tt-customer-bg-music",storage=window;
 function preferred(){
  for(const area of ["localStorage","sessionStorage"]){try{const value=storage[area].getItem(key);if(value!==null)return value==="on";}catch{}}
  return false;
 }
 function remember(){for(const area of ["localStorage","sessionStorage"]){try{storage[area].setItem(key,enabled?"on":"off");}catch{}}}
 let enabled=preferred(),activated=false,music,playingRequest,printing=false,leaving=false,isPlaying=false;
 function render(){
  const state=!enabled?"muted":music?.error?"unavailable":isPlaying?"playing":"armed";
  button.textContent=enabled?"♫ Music on":"♫ Music off";
  button.setAttribute("aria-pressed",String(enabled));
  button.dataset.musicState=state;
  button.title=state==="armed"?"Background music will play after you interact with this page.":state==="unavailable"?"Music could not load. Tap to turn it off, then enable it to retry.":"";
 }
 function canPlay(){return enabled&&activated&&!document.hidden&&!leaving&&!printing&&!document.body.classList.contains("receipt-only");}
 function pause(){playingRequest=null;isPlaying=false;if(music)music.pause();render();}
 function start(){
  if(!canPlay()||playingRequest||music&&!music.paused)return;
  try{
   if(!music||music.error){
    music=new Audio();
    music.preload="none";
    music.loop=true;
    music.addEventListener("playing",()=>{isPlaying=true;render();});
    for(const type of ["pause","waiting","error"])music.addEventListener(type,()=>{isPlaying=false;render();});
    music.src=track.href;
   }
   const result=music.play();
   if(result?.then){
    const pending=result.catch(()=>{}).finally(()=>{if(playingRequest!==pending)return;playingRequest=null;if(!canPlay())pause();else render();});
    playingRequest=pending;
   }
  }catch{}
  render();
 }
 button.addEventListener("click",()=>{
  enabled=!enabled;remember();
  if(enabled){activated=true;start();}
  else pause();
  render();
 });
 function gesture(event){
  if(!event.isTrusted||event.key==="Escape"||button.contains(event.target)||chimes?.contains(event.target))return;
  if(event.type==="pointerup"&&event.pointerType==="mouse")return;
  activated=true;
  start();
 }
 for(const type of ["pointerup","touchend","click","keydown"])document.addEventListener(type,gesture,{passive:true,capture:true});
 window.addEventListener("storage",event=>{if(event.key!==key&&event.key!==null)return;enabled=preferred();if(!enabled)pause();else start();render();});
 document.addEventListener("visibilitychange",()=>{if(document.hidden)pause();else start();});
 window.addEventListener("pagehide",()=>{leaving=true;pause();});
 window.addEventListener("pageshow",()=>{leaving=false;enabled=preferred();if(!enabled)pause();else start();render();});
 window.addEventListener("beforeprint",()=>{printing=true;pause();});
 window.addEventListener("afterprint",()=>{printing=false;start();});
 render();
})();
