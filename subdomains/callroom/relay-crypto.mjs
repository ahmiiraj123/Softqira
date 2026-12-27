const b64u=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
const enc=new TextEncoder();
export async function audioCipher(secret,room,role){
 const key=await crypto.subtle.importKey('raw',b64u(secret),{name:'AES-GCM'},false,['encrypt','decrypt']);
 const aad=side=>enc.encode('ai-agent-voice-relay-v1:'+room+':'+side);
 const tx=aad(role),rx=aad(role==='host'?'guest':'host');let sent=0n,received=0n;
 const joined=(a,b)=>{const c=new Uint8Array(a.length+b.length);c.set(a);c.set(b,a.length);return c;};
 return {
  async encrypt(data){
   const h=crypto.getRandomValues(new Uint8Array(20));new DataView(h.buffer).setBigUint64(12,++sent);
   const sealed=await crypto.subtle.encrypt({name:'AES-GCM',iv:h.subarray(0,12),additionalData:joined(tx,h)},key,data);
   return joined(h,new Uint8Array(sealed)).buffer;
  },
  async decrypt(buf){
   if(!(buf instanceof ArrayBuffer)||buf.byteLength!==356)throw new Error('invalid frame');
   const h=new Uint8Array(buf,0,20), sequence=new DataView(buf).getBigUint64(12);
   if(sequence<=received)throw new Error('audio sequence repeated');
   const clear=await crypto.subtle.decrypt({name:'AES-GCM',iv:h.subarray(0,12),additionalData:joined(rx,h)},key,buf.slice(20));
   if(sequence<=received)throw new Error('audio sequence repeated');
   received=sequence;return clear;
  }
 };
}
