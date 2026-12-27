/* Table scanner: frames stay in this browser. Only the restaurant's own table links are accepted. */
const decoderURL=new URL("./vendor/jsqr-1.4.0.js",import.meta.url);
const decoderIntegrity="sha384-b5Ya4Bq3qCyz39m2ISh+4DxjAIljdeFwK/BsXLuj9gugaNwAcj/ia15fxNZL9Nlx";
const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const inviteKeys=new Set(["session_join_code","join_code"]);

export function validatedTableURL(raw,here){
 if(typeof raw!=="string"||raw.length>2048||!/^https:\/\//i.test(raw.trim()))return null;
 try{
  const base=new URL("./",here),read=new URL(raw.trim());
  if(base.protocol!=="https:"||read.origin!==base.origin||read.username||read.password||read.hash)return null;
  if(read.pathname!==base.pathname&&read.pathname!==base.pathname+"index.html")return null;
  const params=read.searchParams,table=params.getAll("table");
  if(table.length!==1||!uuid.test(table[0]))return null;
  let invite=null;
  for(const [key,value] of params){
   if(key==="table")continue;
   if(!inviteKeys.has(key)||invite||!/^\d{6}$/.test(value))return null;
   invite=[key,value];
  }
  base.searchParams.set("table",table[0].toLowerCase());
  if(invite)base.searchParams.set(...invite);
  return base.href;
 }catch{return null}
}

let decoder;
function loadDecoder(){
 if(typeof window.jsQR==="function")return Promise.resolve(window.jsQR);
 if(!decoder){
  decoder=new Promise((resolve,reject)=>{
   const script=document.createElement("script");
   function finish(ok){
    clearTimeout(timeout);
    script.onload=script.onerror=null;
    if(ok&&typeof window.jsQR==="function")resolve(window.jsQR);
    else{script.remove();reject(new Error("QR decoder could not load"));}
   }
   const timeout=setTimeout(()=>finish(false),10000);
   script.src=decoderURL.href;script.integrity=decoderIntegrity;script.async=true;
   script.onload=()=>finish(true);script.onerror=()=>finish(false);
   document.head.append(script);
  }).catch(error=>{decoder=null;throw error;});
 }
 return decoder;
}

const FRAME_PROFILES=[
 [0,0,1,1,640,false],[.17,.17,.66,.66,720,false],
 [0,0,1,1,800,true],[.27,.27,.46,.46,720,true]
];
const PHOTO_PROFILES=[
 [0,0,1,1,1120,true],[.15,.15,.7,.7,1120,true],
 [0,0,.62,.62,1100,true],[.38,0,.62,.62,1100,true],
 [0,.38,.62,.62,1100,true],[.38,.38,.62,.62,1100,true],
 [0,0,1,1,1600,true]
];
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
function renderRegion(canvas,source,width,height,profile){
 const [x,y,w,h,max]=profile,sw=Math.max(1,Math.round(width*w)),sh=Math.max(1,Math.round(height*h));
 const scale=Math.min(1,max/Math.max(sw,sh)),dw=Math.max(1,Math.round(sw*scale)),dh=Math.max(1,Math.round(sh*scale));
 if(canvas.width!==dw||canvas.height!==dh){canvas.width=dw;canvas.height=dh}
 const ctx=canvas.getContext("2d",{willReadFrequently:true});
 if(!ctx)return null;
 ctx.drawImage(source,Math.min(width-sw,Math.round(width*x)),Math.min(height-sh,Math.round(height*y)),sw,sh,0,0,dw,dh);
 return ctx;
}
function decodePixels(canvas,ctx,useQR,inverted){
 if(!ctx||!useQR)return "";
 const {width,height}=canvas;
 const code=useQR(ctx.getImageData(0,0,width,height).data,width,height,{inversionAttempts:inverted?"attemptBoth":"dontInvert"});
 return code?.data||"";
}
function withDeadline(promise,ms){
 let timer;
 return Promise.race([promise,new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error("Timed out")),ms)})]).finally(()=>clearTimeout(timer));
}
function makeNative(){
 try{return typeof window.BarcodeDetector==="function"?new window.BarcodeDetector({formats:["qr_code"]}):null}catch{return null}
}
function initialise(){
 const el=id=>document.getElementById(id);
 const launch=el("ttTableScan"),dialog=el("ttScannerDialog");
 if(!launch||!dialog)return;
 const close=el("ttScanClose"),camera=el("ttScanStart"),stop=el("ttScanStop"),manual=el("ttScanForm"),input=el("ttScanLink"),video=el("ttScanVideo"),status=el("ttScanStatus");
 if(!close||!camera||!stop||!manual||!input||!video||!status)return;
 const actions=camera.closest(".tt-scan-actions");
 const photo=document.createElement("button");photo.type="button";photo.id="ttScanPhoto";photo.textContent="Choose QR photo";actions.append(photo);
 const file=document.createElement("input");file.type="file";file.accept="image/*";file.hidden=true;file.id="ttScanPhotoInput";actions.append(file);
 const viewport=document.createElement("div");viewport.className="tt-scan-viewport";viewport.hidden=true;video.before(viewport);viewport.append(video);
 const guide=document.createElement("div");guide.className="tt-scan-guide";guide.setAttribute("aria-hidden","true");viewport.append(guide);
 manual.before(status);
 const cameraCanvas=document.createElement("canvas"),imageCanvas=document.createElement("canvas");
 let active=null,timer=0,generation=0,navigating=false,invalidAt=0,mode="",fallbackDialog=false,native=makeNative();
 const cameraSupported=()=>window.isSecureContext&&typeof navigator.mediaDevices?.getUserMedia==="function";
 function message(text,error=false){status.textContent=text;status.dataset.error=String(error)}
 function clearStream(stream){for(const track of stream?.getTracks()||[])track.stop()}
 let scanProgressEnd=null;
 function scanProgress(label){
  const finish=window.TTLoading?.begin?.(label);
  scanProgressEnd=finish||null;
  return ()=>{finish?.();if(scanProgressEnd===finish)scanProgressEnd=null};
 }
 function clearWork(){
  scanProgressEnd?.();scanProgressEnd=null;
  generation++;mode="";
  clearTimeout(timer);timer=0;const stream=active;active=null;clearStream(stream);
  video.pause();video.srcObject=null;video.hidden=true;viewport.hidden=true;
  cameraCanvas.width=cameraCanvas.height=0;imageCanvas.width=imageCanvas.height=0;
  camera.disabled=false;camera.hidden=!cameraSupported();stop.hidden=true;stop.disabled=true;photo.disabled=false;
 }
 function closeDialog(){
  clearWork();input.value="";file.value="";
  if(dialog.open&&typeof dialog.close==="function"&&!fallbackDialog)dialog.close();
  else{dialog.removeAttribute("open");dialog.removeAttribute("aria-modal");fallbackDialog=false;if(!navigating&&!launch.hidden)launch.focus()}
 }
 function openTable(raw){
  if(navigating)return true;
  const url=validatedTableURL(raw,location.href);
  if(!url)return false;
  navigating=true;closeDialog();location.assign(url);return true;
 }
 function cameraError(error){
  switch(error?.name){
   case "NotAllowedError":case "SecurityError":return "Camera access is blocked. Allow it in your browser settings, or choose a QR photo.";
   case "NotFoundError":return "No camera was found. Choose a QR photo or paste your table link.";
   case "NotReadableError":case "AbortError":return "The camera may be busy. Close other camera apps, retry, or choose a QR photo.";
   default:return "Could not start the camera. Try again, choose a QR photo, or paste your table link.";
  }
 }
 async function initDecoderIfNeeded(){
  try{return await loadDecoder()}catch{return null}
 }
 function nativeCodes(canvas){
  if(!native)return Promise.resolve([]);
  const detector=native;
  return withDeadline(Promise.resolve().then(()=>detector.detect(canvas)),900).then(rows=>rows.map(row=>row.rawValue).filter(Boolean)).catch(()=>{if(native===detector)native=null;return []});
 }
 async function loop(g,getDecoder,index){
  if(g!==generation||!dialog.open||document.hidden)return;
  const {useQR,decoderFailed}=getDecoder();
  if(!native&&!useQR&&decoderFailed){clearWork();message("Could not load the scanner. Retry, choose a QR photo, or paste the link.",true);return}
  if(video.readyState>=2&&video.videoWidth>0&&video.videoHeight>0){
   try{
    const profile=FRAME_PROFILES[index%FRAME_PROFILES.length];
    const ctx=renderRegion(cameraCanvas,video,video.videoWidth,video.videoHeight,profile);
    const useNative=native&&index%3!==2;
    let codes=useNative?await nativeCodes(cameraCanvas):[];
    if(g!==generation||!dialog.open||document.hidden)return;
    if(!codes.length&&(!useNative||!native)){
     const candidate=decodePixels(cameraCanvas,ctx,useQR,profile[5]);if(candidate)codes=[candidate];
    }
    for(const code of codes)if(openTable(code))return;
    if(codes.length&&Date.now()-invalidAt>3500){invalidAt=Date.now();message("That isn’t a Table & Thyme table QR. Look for the printed code on your table.",true);}
   }catch{} // Camera can briefly produce no readable pixels during startup or a rotation.
  }
  if(g===generation&&dialog.open&&!document.hidden)timer=setTimeout(()=>void loop(g,getDecoder,index+1),native?145:210);
 }
 async function startCamera(){
  if(camera.disabled||!dialog.open||navigating||launch.hidden)return;
  if(!cameraSupported()){message("Camera access is unavailable here. Choose a QR photo or paste the link.",true);return}
  clearWork();const g=generation;mode="camera";
  camera.disabled=true;stop.hidden=false;stop.disabled=false;
  message("Allow camera access to scan the QR on your table.");
  let requested;const finishProgress=scanProgress("Opening your camera…");
  try{
   // Call immediately within the user's tap; don't wait for the decoder or navigation.
   requested=navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:"environment"},width:{ideal:1280},height:{ideal:720}}});
   let useQR=null,decoderFailed=false;
   void initDecoderIfNeeded().then(value=>{if(g!==generation)return;useQR=value;decoderFailed=!value;if(decoderFailed&&!native){clearWork();message("Could not load the scanner. Retry, choose a QR photo, or paste the link.",true)}});
   const stream=await requested;
   if(g!==generation||!dialog.open||document.hidden||launch.hidden){clearStream(stream);return;}
   active=stream;
   for(const track of stream.getVideoTracks?.()||[])track.addEventListener("ended",()=>{if(g===generation){clearWork();message("Camera stopped. Restart it or choose a QR photo.",true)}},{once:true});
   video.muted=true;video.playsInline=true;video.srcObject=stream;video.hidden=false;viewport.hidden=false;
   message("Preparing your camera…");
   await withDeadline(video.play(),8000);
   if(g!==generation||!dialog.open)return;
   if(decoderFailed&&!native){clearWork();message("Could not load the scanner. Try again or paste your table link.",true);return;}
   message("Centre the whole QR inside the guide. Move closer if it’s too small.");
   void loop(g,()=>({useQR,decoderFailed}),0);
  }catch(error){
   if(g!==generation)return;
   clearWork();message(cameraError(error),true);
  }finally{finishProgress()}
 }
 async function scanPhoto(imageFile){
  if(!imageFile||!dialog.open||launch.hidden||navigating)return;
  clearWork();const g=generation;mode="photo";photo.disabled=true;
  let sourceURL="";const finishProgress=scanProgress("Reading your QR photo…");
  try{
   if(imageFile.size>15*1024*1024){message("That photo is too large. Choose a cropped photo or screenshot under 15 MB.",true);return;}
   if(imageFile.type&&!/^image\/(png|jpe?g|webp|avif|bmp|gif|heic|heif|x-ms-bmp)$/i.test(imageFile.type)){message("Choose a JPG, PNG, WebP photo or screenshot.",true);return;}
   sourceURL=URL.createObjectURL(imageFile);
   const loaded=new Image();loaded.decoding="async";
   await withDeadline(new Promise((resolve,reject)=>{loaded.onload=resolve;loaded.onerror=reject;loaded.src=sourceURL}),8000);
   if(g!==generation||!dialog.open)return;
   const {naturalWidth:width,naturalHeight:height}=loaded;
   if(!width||!height||width*height>48000000){message("Choose a smaller version or crop around the QR first.",true);return}
   message("Looking for a table QR in the photo…");
   let useQR=null;
   const fallback=initDecoderIfNeeded().then(value=>{useQR=value});
   if(!native)await fallback;
   if(g!==generation||!dialog.open)return;
   if(!useQR&&!native){message("Could not load the QR reader. Try again or paste your table link.",true);return}
   let rejected=false;const remaining=[];
   for(const profile of PHOTO_PROFILES){
    await delay(0);if(g!==generation||!dialog.open||navigating)return;
    const ctx=renderRegion(imageCanvas,loaded,width,height,profile);
    const codes=native?await nativeCodes(imageCanvas):[];
    if(g!==generation||!dialog.open||navigating)return;
    for(const code of codes){if(openTable(code))return;rejected=true}
    if(!useQR&&native){remaining.push(profile);continue;}
    if(!useQR)await fallback;
    if(g!==generation||!dialog.open||navigating)return;
    const decoded=decodePixels(imageCanvas,ctx,useQR,profile[5]);
    if(decoded){if(openTable(decoded))return;rejected=true}
   }
   if(remaining.length){
    await fallback;
    if(g!==generation||!dialog.open||navigating)return;
    if(useQR)for(const profile of remaining){
     await delay(0);if(g!==generation||!dialog.open||navigating)return;
     const ctx=renderRegion(imageCanvas,loaded,width,height,profile),decoded=decodePixels(imageCanvas,ctx,useQR,profile[5]);
     if(decoded){if(openTable(decoded))return;rejected=true}
    }
   }
   message(rejected?"This photo contains a QR, but it isn’t a Table & Thyme table QR.":"No table QR found. Use a sharp photo or crop it around the whole QR and try again.",true);
  }catch{
   if(g===generation)message("Could not read that photo. Try a JPG, PNG or screenshot, or paste your table link.",true);
  }finally{
   finishProgress();
   if(sourceURL)URL.revokeObjectURL(sourceURL);
   if(g===generation){mode="";photo.disabled=false;imageCanvas.width=imageCanvas.height=0}
  }
 }
 launch.onclick=()=>{
  if(dialog.open||launch.hidden)return;
  navigating=false;invalidAt=0;camera.hidden=!cameraSupported();
  if(typeof dialog.showModal==="function")dialog.showModal();else{fallbackDialog=true;dialog.setAttribute("open","");dialog.setAttribute("aria-modal","true")}
  message(cameraSupported()?"Tap Start camera to scan your table QR, or paste a table link below.":"Choose a photo of your table QR or paste its link below.");
  camera.disabled=!cameraSupported();stop.disabled=true;stop.hidden=true;cameraSupported()?camera.focus():photo.focus();
 };
 close.onclick=closeDialog;
 camera.onclick=()=>void startCamera();
 stop.onclick=()=>{clearWork();message("Camera off. Restart it, choose a QR photo, or paste the table link.");camera.focus()};
 photo.onclick=()=>{clearWork();file.value="";message("Choose a photo or screenshot of the table QR. The image stays on this device.");file.click()};
 file.addEventListener("change",()=>{const chosen=file.files?.[0];file.value="";void scanPhoto(chosen)});
 dialog.addEventListener("close",()=>{clearWork();input.value="";file.value="";if(!navigating&&!launch.hidden)launch.focus()});
 dialog.addEventListener("cancel",event=>{event.preventDefault();closeDialog()});
 manual.addEventListener("submit",event=>{
  event.preventDefault();
  if(!openTable(input.value)){message("That table link is not valid. Check the address and try again.",true);input.focus()}
 });
 document.addEventListener("tt:table-lock",()=>{if(dialog.open)closeDialog();else clearWork()});
 window.addEventListener("pagehide",clearWork);
 document.addEventListener("visibilitychange",()=>{
  if(document.hidden&&dialog.open&&mode==="camera"){clearWork();message("Camera paused. Tap Start camera when you return.")}
 });
}
if(typeof document!=="undefined")initialise();