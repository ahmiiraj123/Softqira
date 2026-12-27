(() => {
'use strict';
const SAMPLE_RATE=16000;
const assetRoot=new URL('.',document.currentScript.src);
const voices=new Map(),callBuffers=new WeakMap(),malePhrasePacks=new Map();
function voiceKey(voice){return voice==='male'?'male':'female'}
function clipSamples(value){
 const raw=atob(value),out=new Float32Array(raw.length/2);
 for(let i=0;i<out.length;i++){const j=i*2,v=raw.charCodeAt(j)|(raw.charCodeAt(j+1)<<8);out[i]=(v<<16>>16)/32768}
 return out;
}
function load(voice){
 const key=voiceKey(voice);
 if(!voices.has(key)){
  const path=new URL('ticket-voice-'+key+'.json?v='+(key==='male'?'20261213-joe-ticket-bee':'20261213-voices'),assetRoot);
  const work=fetch(path).then(r=>{if(!r.ok)throw Error('Announcement voice unavailable');return r.json()}).then(data=>{
   const clips={};
   const names=['prefix','middle','suffix','0','1','2','3','4','5','6','7','8','9'];
   if(key==='male')names.push('letterB');
   for(const name of names){
    if(typeof data[name]!=='string')throw Error('Invalid announcement clip');
    clips[name]=clipSamples(data[name]);
   }
   return clips;
  }).catch(e=>{voices.delete(key);throw e});
  voices.set(key,work);
 }
 return voices.get(key);
}
function joinClips(set,ticketNumber,chairNumber){
 const ticket=String(ticketNumber).padStart(3,'0'),chair=String(chairNumber);
 if(!/^\d+$/.test(ticket)||!/^\d+$/.test(chair))throw Error('Invalid announcement number');
 const opening=set.letterB?[['letterB',115]]:[['prefix',75]];
 const parts=[...opening,...ticket.split('').map((digit,i,all)=>[digit,i===all.length-1?200:80]),['middle',75],...chair.split('').map((digit,i,all)=>[digit,i===all.length-1?210:85]),['suffix',0]];
 const size=parts.reduce((n,[key,ms])=>n+set[key].length+ms*16,0);
 const merged=new Float32Array(size);let offset=0;
 for(const [key,ms] of parts){merged.set(set[key],offset);offset+=set[key].length+ms*16;}
 return merged;
}
// The male voice speaks the whole booking code in one take. Join only at the
// comma before the chair instruction; never splice the individual digits.
const maleFlowVersion='20261214-male-flow';
function malePack(name){
 if(!malePhrasePacks.has(name)){
  if(malePhrasePacks.size>=12)malePhrasePacks.delete(malePhrasePacks.keys().next().value);
  const url=new URL('announcement-male-flow/'+name+'.json?v='+maleFlowVersion,assetRoot);
  const pending=fetch(url,{signal:typeof AbortSignal?.timeout==='function'?AbortSignal.timeout(3000):undefined})
   .then(r=>{if(!r.ok)throw Error('Male announcement phrase unavailable');return r.json()})
   .catch(e=>{if(malePhrasePacks.get(name)===pending)malePhrasePacks.delete(name);throw e});
  malePhrasePacks.set(name,pending);
 }
 return malePhrasePacks.get(name);
}
async function malePhrases(ticketNumber,chairNumber,ctx){
 const ticket=String(ticketNumber).padStart(3,'0'),chair=Number(chairNumber);
 if(!/^\d{3}$/.test(ticket)||!Number.isInteger(chair)||chair<1||chair>100)throw Error('Male phrase out of range');
 const [numbers,chairs]=await Promise.all([malePack('numbers-'+Math.floor(Number(ticket)/25)),malePack('chairs-'+Math.floor((chair-1)/10))]);
 async function samples(encoded){
  if(typeof encoded!=='string')throw Error('Missing male phrase');
  const bytes=Uint8Array.from(atob(encoded),c=>c.charCodeAt(0));
  const decoded=await ctx.decodeAudioData(bytes.buffer),data=decoded.getChannelData(0);
  let start=0,end=data.length-1;
  while(start<end&&Math.abs(data[start])<.008)start++;
  while(end>start&&Math.abs(data[end])<.008)end--;
  if(start>=end)throw Error('Empty male phrase');
  start=Math.max(0,start-Math.round(decoded.sampleRate*.022));
  end=Math.min(data.length-1,end+Math.round(decoded.sampleRate*.027));
  const ratio=decoded.sampleRate/SAMPLE_RATE,n=Math.floor((end-start)/ratio),out=new Float32Array(n);
  for(let i=0;i<n;i++){
   const src=start+i*ratio,j=Math.floor(src),f=src-j;
   out[i]=(data[j]*(1-f)+data[j+1]*f)*Math.min(1,i/96,(n-1-i)/96);
  }
  return out;
 }
 const [code,instruction]=await Promise.all([samples(numbers[ticket]),samples(chairs['chair'+chair])]);
 const pause=Math.round(SAMPLE_RATE*.115),pcm=new Float32Array(code.length+pause+instruction.length);
 pcm.set(code);pcm.set(instruction,code.length+pause);
 return pcm;
}
// Waveform-aligned overlap/add changes duration while playing each frame at its original pitch.
function stretch(input,rate){
 if(rate===1)return input;
 const windowSize=640,hop=320,search=144,step=4,out=new Float32Array(Math.round(input.length/rate));
 out.set(input.subarray(0,Math.min(windowSize,out.length)));
 for(let dst=hop;dst<out.length;dst+=hop){
  const nominal=Math.min(Math.max(0,input.length-1),Math.round(dst*rate));
  const overlap=Math.min(hop,out.length-dst);
  const start=Math.max(0,nominal-search),end=Math.min(input.length-overlap,nominal+search);
  let ref=0,best=-Infinity,src=nominal;
  for(let i=0;i<overlap;i+=step)ref+=out[dst+i]*out[dst+i];
  if(ref>1e-6){
   for(let candidate=start;candidate<=end;candidate+=step){
    let power=0,correlation=0;
    for(let i=0;i<overlap;i+=step){const a=out[dst+i],b=input[candidate+i];power+=b*b;correlation+=a*b;}
    if(power<1e-6)continue;
    const score=correlation/Math.sqrt(ref*power)-0.045*Math.abs(candidate-nominal)/search;
    if(score>best){best=score;src=candidate}
   }
  }
  for(let i=0;i<Math.min(windowSize,out.length-dst);i++){
   const sample=input[src+i]||0;
   if(i<overlap){const w=i/hop;out[dst+i]=out[dst+i]*(1-w)+sample*w}
   else out[dst+i]=sample;
  }
 }
 return out;
}
function rateOf(percent){const n=Number(percent);return Number.isFinite(n)?Math.min(150,Math.max(75,n))/100:1;}
async function buffer(ctx,ticket,chair,voice,percent){
 const key=voiceKey(voice),rate=rateOf(percent),id=[key,ticket,chair,rate].join(':');
 let cache=callBuffers.get(ctx);if(!cache){cache=new Map();callBuffers.set(ctx,cache)}
 if(cache.has(id))return cache.get(id);
 const raw=key==='male'?await malePhrases(ticket,chair,ctx).catch(async()=>joinClips(await load(key),ticket,chair)):joinClips(await load(key),ticket,chair);
 const pcm=stretch(raw,rate);
 const output=ctx.createBuffer(1,pcm.length,SAMPLE_RATE);
 output.getChannelData(0).set(pcm);
 if(cache.size>=8)cache.delete(cache.keys().next().value);
 cache.set(id,output);
 return output;
}
function source(ctx,buffer){const node=ctx.createBufferSource();node.buffer=buffer;return node}
// One native utterance, so numbers and the rest of the sentence share natural timing.
const digits=['zero','one','two','three','four','five','six','seven','eight','nine'];
const small=[...digits,'ten','eleven','twelve','thirteen','fourteen','fifteen','sixteen','seventeen','eighteen','nineteen'];
const tens=['','','twenty','thirty','forty','fifty','sixty','seventy','eighty','ninety'];
function words(n){
 if(n<20)return small[n];
 if(n<100)return tens[Math.floor(n/10)]+(n%10?' '+small[n%10]:'');
 if(n<1000)return small[Math.floor(n/100)]+' hundred'+(n%100?' and '+words(n%100):'');
 return String(n).split('').map(x=>digits[Number(x)]).join(' ');
}
function callText(ticket,chair){
 const t=String(ticket).padStart(3,'0'),c=Number(chair);
 if(!/^\d+$/.test(t)||!Number.isSafeInteger(c)||c<1)throw Error('Invalid announcement number');
 return 'Bee '+t.split('').map(x=>digits[Number(x)]).join(' ')+', please come to chair '+words(c)+'. We are ready to serve you.';
}
const defaultTemplate='{booking}, please come to chair {chair}. We are ready to serve you.';
function normalizeTemplate(value){
 const text=String(value||'').trim();
 if(!text||text===defaultTemplate)return '';
 if(text.length>160||/[{}<>]/.test(text.replace(/\{(?:booking|customer|barber|chair)\}/g,'')))throw Error('Use the available fields and keep the message within 160 characters.');
 return text;
}
function customLine(ticket,chair,template,details={}){
 const t=String(ticket).padStart(3,'0'),c=Number(chair);
 if(!/^\d+$/.test(t)||!Number.isSafeInteger(c)||c<1)throw Error('Invalid announcement number');
 function name(value,fallback){return String(value||'').replace(/[{}<>\u0000-\u001f\u007f]/g,' ').replace(/\s+/g,' ').trim().slice(0,70)||fallback;}
 const spoken={
  booking:'Bee '+t.split('').map(x=>digits[Number(x)]).join(' '),chair:words(c),
  customer:name(details.customer,'our customer'),barber:name(details.barber,'your barber')
 };
 return normalizeTemplate(template).replace(/\{(booking|customer|barber|chair)\}/g,(_,key)=>spoken[key]);
}
let voiceWorker=null,workerSerial=0;
const voicePending=new Map();
function clearVoiceWorker(){
 voiceWorker?.terminate();voiceWorker=null;
 for(const p of voicePending.values()){clearTimeout(p.timer);p.reject(Error('Custom announcement voice unavailable'));}
 voicePending.clear();
}
function workerAudio(voice,line){
 if(!voiceWorker){
  voiceWorker=new Worker(new URL('announcement-custom-worker.js?v=20261214-custom-call',assetRoot),{type:'module'});
  voiceWorker.onmessage=({data})=>{
   const p=voicePending.get(data.id);if(!p)return;
   clearTimeout(p.timer);voicePending.delete(data.id);
   if(data.error)p.reject(Error(data.error));else p.resolve(data.bytes);
  };
  voiceWorker.onerror=clearVoiceWorker;
 }
 return new Promise((resolve,reject)=>{
  const id=++workerSerial;
  voicePending.set(id,{resolve,reject,timer:setTimeout(clearVoiceWorker,65000)});
  voiceWorker.postMessage({id,voice,line});
 });
}
async function customBuffer(ctx,ticket,chair,voice,percent,template,details){
 const bytes=await workerAudio(voice,customLine(ticket,chair,template,details)),decoded=await ctx.decodeAudioData(bytes);
 const data=decoded.getChannelData(0),ratio=decoded.sampleRate/SAMPLE_RATE,n=Math.floor((data.length-1)/ratio);
 const pcm=new Float32Array(n);
 for(let i=0;i<n;i++){const j=Math.floor(i*ratio),f=i*ratio-j;pcm[i]=data[j]*(1-f)+data[j+1]*f;}
 const output=stretch(pcm,rateOf(percent)),buf=ctx.createBuffer(1,output.length,SAMPLE_RATE);
 buf.getChannelData(0).set(output);
 return buf;
}
const known={
 female:new Set(['samantha','karen','moira','tessa','victoria','serena','kate','fiona','susan','zira','jenny','aria','michelle','sonia','libby','natasha','allison','ava','emma','catherine']),
 male:new Set(['daniel','oliver','alex','lee','aaron','rishi','tom','arthur','ryan','guy','davis','mark','david','george','william','gareth','brian','andrew'])
};
function localVoiceName(value){
 return String(value||'').toLowerCase().replace(/^microsoft\s+/,'').split(/\s*[-–—(,]/,1)[0].trim()
  .replace(/\s+(?:online|natural|neural|enhanced|premium|desktop|compact).*$/,'');
}
function naturalVoice(voice){
 // Never route Male through system speech: some platforms ignore the requested voice.
 if(voiceKey(voice)==='male')return null;
 try{
  const synth=window.speechSynthesis, allowed=known[voiceKey(voice)];
  if(!synth||typeof window.SpeechSynthesisUtterance!=='function')return null;
  const rank=v=>(/natural|premium|enhanced|neural/i.test(v.name)?4:0)+(/^en[-_]GB$/i.test(v.lang)?2:0)-(/compact|espeak|festival|mbrola|flite/i.test(v.name)?8:0);
  return synth.getVoices().filter(v=>v.localService===true&&/^en(?:[-_]|$)/i.test(v.lang)&&allowed.has(localVoiceName(v.name))&&!/espeak|festival|mbrola|flite/i.test(v.name)).sort((a,b)=>rank(b)-rank(a))[0]||null;
 }catch{return null;}
}
let speaking=null;
function stopNatural(){
 if(!speaking)return;
 const current=speaking;speaking=null;clearTimeout(current.timer);
 try{window.speechSynthesis.cancel()}catch{}
}
function playNatural(ticket,chair,voice,percent,onStart,onFallback,template,details){
 const selected=naturalVoice(voice);
 if(!selected)return false;
 let utterance;
 try{
  utterance=new window.SpeechSynthesisUtterance(template?customLine(ticket,chair,template,details):callText(ticket,chair));
  utterance.lang=selected.lang;utterance.voice=selected;utterance.rate=rateOf(percent);utterance.pitch=1;utterance.volume=1;
 }catch{return false;}
 stopNatural();
 const live={utterance,started:false,timer:null};
 const finish=()=>{if(speaking!==live)return false;speaking=null;clearTimeout(live.timer);return true;};
 const fail=()=>{if(!finish()||live.started)return;try{window.speechSynthesis.cancel()}catch{}onFallback?.();};
 utterance.onstart=()=>{if(speaking!==live)return;if(!utterance.voice||utterance.voice.voiceURI!==selected.voiceURI||utterance.voice.name!==selected.name){fail();return;}live.started=true;clearTimeout(live.timer);onStart?.(selected.name);};
 utterance.onend=()=>{if(live.started)finish();else fail();};
 utterance.onerror=fail;
 speaking=live;
 live.timer=setTimeout(fail,1500);
 try{window.speechSynthesis.speak(utterance);return true;}catch{finish();return false;}
}
// Some devices populate their voice list asynchronously on the first call.
try{window.speechSynthesis?.getVoices();}catch{}
window.BarberzAnnouncements=Object.freeze({load,buffer,source,naturalVoice,playNatural,stopNatural,defaultTemplate,normalizeTemplate,customLine,customBuffer,warmCustom:voice=>workerAudio(voice,null)});
})();
