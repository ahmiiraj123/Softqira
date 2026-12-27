const enc=new TextEncoder(),dec=new TextDecoder('utf-8',{fatal:true});
const b64=bytes=>btoa(String.fromCharCode(...bytes)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const bytes=value=>Uint8Array.from(atob(value.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
export const validToken=s=>typeof s==='string'&&/^[A-Za-z0-9_-]{43}$/.test(s);
export const randomToken=()=>b64(crypto.getRandomValues(new Uint8Array(32)));
const cipher=async key=>{
 if(!validToken(key))throw Error('Invalid invitation');
 return crypto.subtle.importKey('raw',bytes(key),'AES-GCM',false,['encrypt','decrypt']);
};
const aad=(room,kind)=>enc.encode('ai-agent-voice-v1:'+room+':'+kind);
export async function seal(key,room,kind,value){
 const iv=crypto.getRandomValues(new Uint8Array(12));
 const data=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:aad(room,kind)},await cipher(key),enc.encode(JSON.stringify(value))));
 return b64(iv)+'.'+b64(data);
}
export async function open(key,room,kind,blob){
 const [iv,data]=blob.split('.');
 const clear=await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes(iv),additionalData:aad(room,kind)},await cipher(key),bytes(data));
 return JSON.parse(dec.decode(clear));
}
