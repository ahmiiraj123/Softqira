// Only intentionally public promotional media is discovered here. Production
// builds never execute or screenshot template HTML, and never inspect user data.
import fs from 'node:fs/promises';
import path from 'node:path';
export const MAX_REEL_CLIP_BYTES=650000,MAX_REEL_POSTER_BYTES=150000,MAX_REEL_MOTION_BYTES=300000;
const templateId=/^[A-Za-z0-9_-]{1,100}$/;
function atoms(bytes,start=0,end=bytes.length){
 const result=[];
 for(let i=start;i<end;){
  if(end-i<8)throw Error('Truncated MP4 atom');
  let size=bytes.readUInt32BE(i),head=8;
  const type=bytes.toString('ascii',i+4,i+8);
  if(size===1){if(end-i<16)throw Error('Truncated extended atom');const n=bytes.readBigUInt64BE(i+8);if(n>BigInt(end-i))throw Error('Oversized atom');size=Number(n);head=16}
  else if(size===0)size=end-i;
  if(size<head||i+size>end)throw Error('Invalid MP4 atom size');
  result.push({type,start:i+head,end:i+size});i+=size;
 }
 return result;
}
const child=(bytes,parent,type)=>atoms(bytes,parent.start,parent.end).find(x=>x.type===type);
export function readSilentPreview(bytes){
 try{
  if(!Buffer.isBuffer(bytes)||bytes.length<1000||bytes.length>MAX_REEL_CLIP_BYTES)return null;
  const top=atoms(bytes);
  if(!top.some(x=>x.type==='ftyp')||!top.some(x=>x.type==='mdat'&&x.end>x.start))return null;
  const moov=top.find(x=>x.type==='moov');if(!moov)return null;
  const tracks=atoms(bytes,moov.start,moov.end).filter(x=>x.type==='trak');
  // Exactly one visual track: no audio, captions, private metadata tracks, etc.
  if(tracks.length!==1)return null;
  const track=tracks[0],mdia=child(bytes,track,'mdia'),handler=mdia&&child(bytes,mdia,'hdlr');
  if(!handler||handler.end-handler.start<12||bytes.toString('ascii',handler.start+8,handler.start+12)!=='vide')return null;
  const minf=child(bytes,mdia,'minf'),stbl=minf&&child(bytes,minf,'stbl'),stsd=stbl&&child(bytes,stbl,'stsd');
  if(!stsd||stsd.end-stsd.start<16||bytes.readUInt32BE(stsd.start+4)!==1||!['avc1','avc3'].includes(bytes.toString('ascii',stsd.start+12,stsd.start+16)))return null;
  const tkhd=child(bytes,track,'tkhd');if(!tkhd||tkhd.end-tkhd.start<8)return null;
  const width=bytes.readUInt32BE(tkhd.end-8)/65536,height=bytes.readUInt32BE(tkhd.end-4)/65536;
  if(!Number.isInteger(width)||!Number.isInteger(height)||width<64||height<64||width>960||height>960||width*height>540*960)return null;
  const header=child(bytes,moov,'mvhd');if(!header)return null;
  const v=bytes[header.start];let scale,length;
  if(v===0&&header.end-header.start>=20){scale=bytes.readUInt32BE(header.start+12);length=bytes.readUInt32BE(header.start+16)}
  else if(v===1&&header.end-header.start>=32){scale=bytes.readUInt32BE(header.start+20);length=Number(bytes.readBigUInt64BE(header.start+24))}
  else return null;
  const duration=length/scale;
  if(!Number.isFinite(duration)||duration<3||duration>5.1)return null;
  return {duration:Math.round(duration*1000)/1000,width,height};
 }catch{return null}
}
async function boundedFile(file,max){
 try{const st=await fs.lstat(file);if(!st.isFile()||st.isSymbolicLink()||st.size<1||st.size>max)return null;return await fs.readFile(file)}catch(e){if(e.code==='ENOENT')return null;throw e}
}
export function isWebP(b){
 try{
  if(!b||b.length<20||b.length>MAX_REEL_POSTER_BYTES||b.toString('ascii',0,4)!=='RIFF'||b.toString('ascii',8,12)!=='WEBP'||b.readUInt32LE(4)+8!==b.length)return false;
  let width=0,height=0,frame=false;
  for(let i=12;i<b.length;){
   if(b.length-i<8)return false;
   const kind=b.toString('ascii',i,i+4),n=b.readUInt32LE(i+4),start=i+8,end=start+n;
   if(end>b.length||end+(n%2)>b.length||kind==='ANIM'||kind==='ANMF')return false;
   if(kind==='VP8X'){if(n<10||(b[start]&2))return false;width=b.readUIntLE(start+4,3)+1;height=b.readUIntLE(start+7,3)+1}
   if(kind==='VP8 '){
    if(n<10||b[start+3]!==0x9d||b[start+4]!==1||b[start+5]!==0x2a)return false;
    const w=b.readUInt16LE(start+6)&0x3fff,h=b.readUInt16LE(start+8)&0x3fff;
    if((width&&width!==w)||(height&&height!==h))return false;width=w;height=h;frame=true;
   }
   if(kind==='VP8L'){
    if(n<5||b[start]!==0x2f)return false;
    const data=b.readUInt32LE(start+1),w=(data&0x3fff)+1,h=((data>>14)&0x3fff)+1;
    if((width&&width!==w)||(height&&height!==h))return false;width=w;height=h;frame=true;
   }
   i=end+n%2;
  }
  return frame&&width>0&&height>0&&width<=1920&&height<=1920&&width*height<=1080*1920;
 }catch{return false}
}
// Animated images are a visual-only fallback for iOS Low Power Mode, where
// muted video autoplay can be disabled. Accept only bounded local reviewed media.
export function readAnimatedWebP(b){
 try{
  if(!Buffer.isBuffer(b)||b.length<1000||b.length>MAX_REEL_MOTION_BYTES||b.toString('ascii',0,4)!=='RIFF'||b.toString('ascii',8,12)!=='WEBP'||b.readUInt32LE(4)+8!==b.length)return null;
  let width=0,height=0,frames=0,total=0,animation=false;
  for(let i=12;i<b.length;){
   if(b.length-i<8)return null;const kind=b.toString('ascii',i,i+4),n=b.readUInt32LE(i+4),start=i+8,end=start+n;
   if(end+(n%2)>b.length)return null;
   if(kind==='VP8X'){if(n!==10||!(b[start]&2))return null;width=b.readUIntLE(start+4,3)+1;height=b.readUIntLE(start+7,3)+1}
   else if(kind==='ANIM'){if(n!==6||b.readUInt16LE(start+4)!==0)return null;animation=true}
   else if(kind==='ANMF'){
    if(n<24||!animation||!width||!height)return null;
    const x=b.readUIntLE(start,3)*2,y=b.readUIntLE(start+3,3)*2,w=b.readUIntLE(start+6,3)+1,h=b.readUIntLE(start+9,3)+1,duration=b.readUIntLE(start+12,3);
    if(x+w>width||y+h>height||duration<16||duration>1000)return null;frames++;total+=duration;
    let nested=start+16,visual=false;
    while(nested<end){if(end-nested<8)return null;const sub=b.toString('ascii',nested,nested+4),size=b.readUInt32LE(nested+4);if(!['ALPH','VP8 ','VP8L'].includes(sub)||nested+8+size+(size%2)>end)return null;if(sub==='VP8 '||sub==='VP8L')visual=true;nested+=8+size+(size%2)}
    if(!visual||nested!==end)return null;
   }else return null;
   i=end+(n%2);
  }
  if(!animation||frames<2||frames>100||total<3000||total>5100||width<64||height<64||width>480||height>854||width*height>480*854)return null;
  return {width,height,frames,duration:total/1000};
 }catch{return null}
}
export async function writeReelPreviewManifest(out){
 const rel='tools/reel',root=path.join(out,rel),media=path.join(root,'media'),items=[],ids=[];
 const founder=await fs.lstat(path.join(root,'intro.html')).catch(()=>null);
 if(founder?.isFile()&&!founder.isSymbolicLink())ids.push('intro');
 const templates=await fs.readdir(path.join(root,'templates'),{withFileTypes:true}).catch(e=>{if(e.code==='ENOENT')return [];throw e});
 for(const e of templates.sort((a,b)=>a.name.localeCompare(b.name))){
  const match=/^([A-Za-z0-9_-]{1,100})\.html$/i.exec(e.name);
  if(e.isFile()&&!e.isSymbolicLink()&&match&&templateId.test(match[1])&&!ids.includes(match[1])&&ids.length<100)ids.push(match[1]);
 }
 for(const id of ids){
  // Public sidecar naming is the opt-in, no metadata/user-editable URL needed.
  let posterName=id+'-cover.webp',poster=await boundedFile(path.join(media,posterName),MAX_REEL_POSTER_BYTES);
  if(id==='intro'&&!isWebP(poster)){posterName='founder-intro-cover.webp';poster=await boundedFile(path.join(media,posterName),MAX_REEL_POSTER_BYTES)}
  if(!isWebP(poster))continue; // even reduced-motion users need a real still.
  const item={id,poster:rel+'/media/'+posterName};
  const videoName=id+'-preview.mp4',video=await boundedFile(path.join(media,videoName),MAX_REEL_CLIP_BYTES),meta=readSilentPreview(video);
  if(meta)Object.assign(item,{video:rel+'/media/'+videoName,...meta});
  const motionName=id+'-motion.webp',motion=await boundedFile(path.join(media,motionName),MAX_REEL_MOTION_BYTES);if(readAnimatedWebP(motion))item.motion=rel+'/media/'+motionName;
  items.push(item);
 }
 await fs.mkdir(root,{recursive:true});
 await fs.writeFile(path.join(root,'preview-manifest.json'),JSON.stringify({version:1,items})+'\n');
 return items;
}
