class VoiceCapture extends AudioWorkletProcessor {
 constructor(){
  super();this.clock=0;this.total=0;this.count=0;this.offset=0;this.frame=new Uint8Array(320);
 }
 process(inputs){
  const samples=inputs[0]?.[0];if(!samples)return true;
  for(const sample of samples){
   this.total+=sample;this.count++;this.clock+=8000;
   if(this.clock>=sampleRate){
    const x=Math.max(-1,Math.min(1,this.total/this.count));
    this.frame[this.offset++]=Math.round(127.5+127.5*Math.sign(x)*Math.log1p(255*Math.abs(x))/Math.log(256));
    this.clock-=sampleRate;this.total=0;this.count=0;
    if(this.offset===320){
     this.port.postMessage(this.frame,[this.frame.buffer]);this.frame=new Uint8Array(320);this.offset=0;
    }
   }
  }
  return true;
 }
}
registerProcessor('voice-capture',VoiceCapture);
