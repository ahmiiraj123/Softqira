// Paper logos stay local during decoding. Only small, static PNG/JPEG data URLs
// may be embedded in a paper draft or its printable view.
const maxUrl=60_000,maxFilesize=5*1024*1024,maxSourceSide=4096,maxSourcePixels=12_000_000;
const pngSignature=[137,80,78,71,13,10,26,10];
const header=/^data:(image\/(?:png|jpeg));base64,([A-Za-z0-9+/]+={0,2})$/;
const frameMarkers=new Set([0xc0,0xc1,0xc2,0xc3,0xc5,0xc6,0xc7,0xc9,0xca,0xcb,0xcd,0xce,0xcf]);

function inspect(bytes){
 if(bytes.length<24)return null;
 const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 if(pngSignature.every((n,i)=>bytes[i]===n)){
  if(v.getUint32(8)!==13||v.getUint32(12)!==0x49484452)return null; // IHDR
  const width=v.getUint32(16),height=v.getUint32(20);
  let data=false;
  for(let i=8;i+12<=bytes.length;){
   const size=v.getUint32(i),kind=v.getUint32(i+4),end=i+12+size;
   if(end>bytes.length||kind===0x6163544c)return null; // Reject animated PNG (acTL).
   if(kind===0x49444154)data ||= size>0;
   if(kind===0x49454e44)return data&&size===0&&end===bytes.length?{mime:'image/png',width,height}:null;
   i=end;
  }
  return null;
 }
 if(bytes[0]!==0xff||bytes[1]!==0xd8||bytes.at(-2)!==0xff||bytes.at(-1)!==0xd9)return null;
 let dimensions=null;
 for(let i=2;i+3<bytes.length;){
  if(bytes[i++]!==0xff)return null;
  while(bytes[i]===0xff)i++;
  const mark=bytes[i++];
  if(mark===0xda)return dimensions; // Start of scan; native decoder validates the scan.
  if(i+2>bytes.length)return null;
  const length=v.getUint16(i);
  if(length<2||i+length>bytes.length)return null;
  if(frameMarkers.has(mark)){
   if(length<8||dimensions)return null;
   dimensions={mime:'image/jpeg',width:v.getUint16(i+5),height:v.getUint16(i+3)};
  }
  i+=length;
 }
 return null;
}
const inBounds=(meta,side,pixels)=>Boolean(meta&&Number.isSafeInteger(meta.width)&&Number.isSafeInteger(meta.height)&&meta.width>0&&meta.height>0&&
 meta.width<=side&&meta.height<=side&&meta.width*meta.height<=pixels);

export function normalizePaperLogo(value){
 if(typeof value!=='string'||value.length>maxUrl)return null;
 const match=header.exec(value);
 if(!match||match[2].length%4!==0)return null;
 try{
  const raw=atob(match[2]);
  if(btoa(raw)!==match[2])return null;
  const meta=inspect(Uint8Array.from(raw,c=>c.charCodeAt(0)));
  return meta?.mime===match[1]&&inBounds(meta,1024,1024*1024)?value:null;
 }catch{return null;}
}

function localImage(doc,bytes,mime){
 const image=doc.createElement('img');
 let chars='';
 for(let offset=0;offset<bytes.length;offset+=8192)chars+=String.fromCharCode(...bytes.subarray(offset,offset+8192));
 return new Promise((resolve,reject)=>{
  image.onload=()=>resolve(image);
  image.onerror=()=>reject(Error('The logo could not be decoded.'));
  image.src='data:'+mime+';base64,'+btoa(chars);
 });
}

export async function readPaperLogo(file,{document:doc=globalThis.document}={}){
 if(!file||typeof file.arrayBuffer!=='function'||!file.size)throw Error('Choose a PNG or JPEG logo.');
 if(file.size>maxFilesize)throw Error('Choose a logo file smaller than 5 MB.');
 const bytes=new Uint8Array(await file.arrayBuffer());
 if(bytes.length>maxFilesize)throw Error('Choose a logo file smaller than 5 MB.');
 const meta=inspect(bytes);
 if(!meta||file.type&&file.type!==meta.mime&&!(file.type==='image/jpg'&&meta.mime==='image/jpeg'))throw Error('Choose a valid PNG or JPEG logo.');
 if(!inBounds(meta,maxSourceSide,maxSourcePixels))throw Error('Logo dimensions are too large. Choose an image up to 4096 pixels per side and 12 megapixels.');
 if(!doc?.createElement)throw Error('This browser cannot prepare a logo.');
 let bitmap;
 try{
  const win=doc.defaultView;
  bitmap=typeof win?.createImageBitmap==='function'?await win.createImageBitmap(file):await localImage(doc,bytes,meta.mime);
 }catch{throw Error('The logo could not be decoded. Choose a different PNG or JPEG file.');}
 try{
  const width=bitmap.naturalWidth??bitmap.width,height=bitmap.naturalHeight??bitmap.height;
  if(!inBounds({width,height},maxSourceSide,maxSourcePixels))throw Error('Logo dimensions are too large.');
  const canvas=doc.createElement('canvas'),ctx=canvas.getContext('2d');
  if(!ctx)throw Error('This browser cannot prepare a logo.');
  function draw(side,jpeg=false){
   const factor=Math.min(1,side/Math.max(width,height));
   canvas.width=Math.max(1,Math.round(width*factor));canvas.height=Math.max(1,Math.round(height*factor));
   if(jpeg){ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);}
   ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
   return normalizePaperLogo(canvas.toDataURL(jpeg?'image/jpeg':'image/png',0.78));
  }
  for(const side of [512,384,288,216,160,112]){
   const data=draw(side);
   if(data)return data;
  }
  for(const side of [512,384,288,216,160,112]){
   const data=draw(side,true);if(data)return data;
  }
  throw Error('Could not fit the logo in 60 KB. Try a simpler image.');
 }finally{bitmap.close?.();}
}
