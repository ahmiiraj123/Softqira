import decodeJPEG from './og-jpeg.mjs';
import {fontSize,glyphs} from './og-font.mjs';

export const OG_WIDTH=1200,OG_HEIGHT=630;
const HOST='https://links.softqira.com';
const PALETTES=[['#385b8e','#14223a'],['#d6e6fc','#e8eef8'],['#457d6d','#122a2c'],['#b96d6f','#37223d'],['#464b55','#121318'],['#544a90','#35335b']];
const attr=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const clean=s=>String(s??'').replace(/[\u0000-\u001f\u007f]/g,' ').trim();
export const canonicalURL=p=>HOST+'/'+encodeURIComponent(p.handle);
export function ogVersion(p){
 // Two independent 32-bit accumulators, with renderer versioning; determined solely by public snapshot.
 const snapshot=JSON.stringify([p.handle,p.name,p.bio,p.photo,p.theme,p.design,p.links?.filter(l=>l.active).map(l=>[l.id,l.title,l.url,l.icon,l.thumbnail])]);
 let a=2166136261,b=0x9e3779b9;
 for(let i=0;i<snapshot.length;i++){const c=snapshot.charCodeAt(i);a=Math.imul(a^c,16777619);b=Math.imul(b^c,2246822519)>>>0;b=(b<<13)|(b>>>19)}
 return 'v1-'+(a>>>0).toString(16).padStart(8,'0')+(b>>>0).toString(16).padStart(8,'0');
}
export const ogURL=p=>HOST+'/og/'+encodeURIComponent(p.handle)+'/'+ogVersion(p)+'.png';
export function ogMetadata(p){
 const title=clean(p.name)+' · Softqira Links',description=clean(p.bio)||'Discover '+clean(p.name)+'’s links on Softqira.';
 const url=canonicalURL(p),image=ogURL(p),alt='Softqira Links profile card for '+clean(p.name)+' (@'+p.handle+')';
 const tags=[['og:type','website'],['og:site_name','Softqira Links'],['og:title',title],['og:description',description],['og:url',url],['og:image',image],['og:image:secure_url',image],['og:image:type','image/png'],['og:image:width',String(OG_WIDTH)],['og:image:height',String(OG_HEIGHT)],['og:image:alt',alt]];
 const tw=[['twitter:card','summary_large_image'],['twitter:title',title],['twitter:description',description],['twitter:image',image],['twitter:image:alt',alt]];
 return '<link rel="canonical" href="'+attr(url)+'">'+tags.map(([k,v])=>'<meta property="'+k+'" content="'+attr(v)+'">').join('')+tw.map(([k,v])=>'<meta name="'+k+'" content="'+attr(v)+'">').join('');
}
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const rgb=s=>/^#[0-9a-f]{6}$/i.test(s)?[parseInt(s.slice(1,3),16),parseInt(s.slice(3,5),16),parseInt(s.slice(5,7),16)]:[20,34,58];
const mix=(a,b,t)=>a.map((v,i)=>Math.round(v+(b[i]-v)*t));
const packed=(r,g,b)=>(255<<24|b<<16|g<<8|r)>>>0;
const pxColor=c=>packed(c[0],c[1],c[2]);
function normText(s,fallback=''){
 let text=clean(s);
 // This compact raster alphabet supports Latin scripts; use canonical ASCII handle if a title is outside it.
 if([...text].some(c=>!glyphs.regular[c]))text=text.normalize('NFKD').replace(/\p{M}/gu,'');
 if([...text].some(c=>!glyphs.regular[c]))return fallback;
 return text;
}
const glyphCache=new Map();
function unpack(style,c){
 const id=style+':'+c;if(glyphCache.has(id))return glyphCache.get(id);
 const g=glyphs[style][c]||glyphs[style]['?'],out=new Uint8Array(g[2]*g[3]),r=atob(g[5]);let at=0;
 for(let i=0;i<r.length;i+=2){const n=r.charCodeAt(i);out.fill(r.charCodeAt(i+1),at,at+n);at+=n}
 const result={x:g[0],y:g[1],w:g[2],h:g[3],a:g[4],data:out};glyphCache.set(id,result);return result;
}
function measure(text,size,style='regular'){let n=0;for(const c of text)n+=(glyphs[style][c]||glyphs[style]['?'])[4];return n*size/fontSize}
function fit(text,size,width,style){if(measure(text,size,style)<=width)return text;let s=text;while(s&&measure(s+'…',size,style)>width)s=s.slice(0,-1);return s+'…'}
function lines(text,size,width,max=2){const result=[];let current='';for(const word of text.split(/\s+/)){const next=current?current+' '+word:word;if(measure(next,size)<=width){current=next;continue}if(current){result.push(current);current=word}else{result.push(fit(word,size,width,'regular'));current=''}if(result.length===max)break}if(current&&result.length<max)result.push(fit(current,size,width,'regular'));if(result.length===max&&result.join(' ')!==text){result[max-1]=fit(result[max-1]+'…',size,width,'regular')}return result}
function blend(bytes,x,y,color,alpha){if(x<0||y<0||x>=OG_WIDTH||y>=OG_HEIGHT||alpha<=0)return;const p=(y*OG_WIDTH+x)*4;if(alpha>=255){bytes[p]=color[0];bytes[p+1]=color[1];bytes[p+2]=color[2];return}const inv=255-alpha;bytes[p]=(bytes[p]*inv+color[0]*alpha+127)/255;bytes[p+1]=(bytes[p+1]*inv+color[1]*alpha+127)/255;bytes[p+2]=(bytes[p+2]*inv+color[2]*alpha+127)/255}
function drawText(bytes,text,x,baseline,size,color,style='regular'){
 const scale=size/fontSize;let start=x;for(const c of text){const g=unpack(style,c),gx=Math.round(start+g.x*scale),gy=Math.round(baseline+g.y*scale),gw=Math.round(g.w*scale),gh=Math.round(g.h*scale);
 for(let y=0;y<gh;y++){const sy=clamp(Math.floor(y/scale),0,g.h-1);for(let x=0;x<gw;x++){const sx=clamp(Math.floor(x/scale),0,g.w-1),a=g.data[sy*g.w+sx];if(a)blend(bytes,gx+x,gy+y,color,a)}}
 start+=g.a*scale}return start
}
function roundedRect(pix,x,y,w,h,r,color){const c=pxColor(color);for(let yy=y;yy<y+h;yy++){const py=Math.max(y+r-yy,yy-(y+h-r-1),0);const cut=py>0?Math.ceil(r-Math.sqrt(Math.max(0,r*r-py*py))):0;const start=yy*OG_WIDTH+x+cut,end=yy*OG_WIDTH+x+w-cut;if(start<end)pix.fill(c,start,end)}}
function circle(pix,cx,cy,r,color){const c=pxColor(color);for(let yy=Math.max(0,cy-r);yy<=Math.min(OG_HEIGHT-1,cy+r);yy++){const dx=Math.floor(Math.sqrt(Math.max(0,r*r-(yy-cy)**2)));pix.fill(c,yy*OG_WIDTH+Math.max(0,cx-dx),yy*OG_WIDTH+Math.min(OG_WIDTH,cx+dx+1))}}
function jpegDimensions(b){if(b[0]!==255||b[1]!==216)return null;for(let i=2;i+8<b.length;){if(b[i++]!==255)return null;while(b[i]===255)i++;const marker=b[i++];if(marker===0xda||marker===0xd9)return null;const len=b[i]*256+b[i+1];if(len<2||i+len>b.length)return null;if(marker>=0xc0&&marker<=0xcf&&![0xc4,0xc8,0xcc].includes(marker)){return {h:b[i+3]*256+b[i+4],w:b[i+5]*256+b[i+6]}}i+=len}return null}
function avatarImage(photo){
 if(typeof photo!=='string'||photo.length>90000||!/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]*={0,2}$/.test(photo))return null;
 try{const b=Uint8Array.from(atob(photo.split(',')[1]),c=>c.charCodeAt(0)),dim=jpegDimensions(b);if(!dim||dim.w<1||dim.h<1||dim.w>640||dim.h>640||dim.w*dim.h>409600)return null;
 return decodeJPEG(b,{useTArray:true,formatAsRGBA:true,tolerantDecoding:false,maxResolutionInMP:.42,maxMemoryUsageInMB:16})}catch{return null}
}
function drawAvatar(pix,bytes,p,cx,cy,r,fill,ink){circle(pix,cx,cy,r+5,ink);circle(pix,cx,cy,r,fill);const image=avatarImage(p.photo);if(image){const side=Math.min(image.width,image.height),ox=(image.width-side)/2,oy=(image.height-side)/2;for(let dy=-r;dy<=r;dy++){let half=Math.floor(Math.sqrt(Math.max(0,r*r-dy*dy)));const sy=clamp(Math.floor(oy+(dy+r)/(2*r)*side),0,image.height-1);for(let dx=-half;dx<=half;dx++){const sx=clamp(Math.floor(ox+(dx+r)/(2*r)*side),0,image.width-1),i=(sy*image.width+sx)*4;pix[(cy+dy)*OG_WIDTH+cx+dx]=packed(image.data[i],image.data[i+1],image.data[i+2])}}return}
 const title=normText(p.name,p.handle),letter=(title[0]||'S').toUpperCase();const s=normText(letter,'S');drawText(bytes,s,cx-measure(s,94,'bold')/2,cy+33,94,ink,'bold');
}
const CRC=new Uint32Array(256);for(let i=0;i<256;i++){let n=i;for(let j=0;j<8;j++)n=(n&1)?(n>>>1)^0xedb88320:n>>>1;CRC[i]=n>>>0}
function chunk(type,data){const out=new Uint8Array(12+data.length),dv=new DataView(out.buffer);dv.setUint32(0,data.length);for(let i=0;i<4;i++)out[4+i]=type.charCodeAt(i);out.set(data,8);let crc=0xffffffff;for(let i=4;i<8+data.length;i++)crc=(crc>>>8)^CRC[(crc^out[i])&255];dv.setUint32(8+data.length,(crc^0xffffffff)>>>0);return out}
async function png(bytes){const raw=new Uint8Array((OG_WIDTH*4+1)*OG_HEIGHT),stride=OG_WIDTH*4;for(let y=0;y<OG_HEIGHT;y++)raw.set(bytes.subarray(y*stride,(y+1)*stride),y*(stride+1)+1);
 const compressed=new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer());const ihdr=new Uint8Array(13),view=new DataView(ihdr.buffer);view.setUint32(0,OG_WIDTH);view.setUint32(4,OG_HEIGHT);ihdr[8]=8;ihdr[9]=6;
 const chunks=[new Uint8Array([137,80,78,71,13,10,26,10]),chunk('IHDR',ihdr),chunk('IDAT',compressed),chunk('IEND',new Uint8Array(0))],out=new Uint8Array(chunks.reduce((n,v)=>n+v.length,0));let offset=0;for(const v of chunks){out.set(v,offset);offset+=v.length}return out}
export async function renderOG(p){
 const d=p.design||{},pal=PALETTES[p.theme]||PALETTES[1],a=rgb(d.color1||pal[0]),b=rgb(d.backgroundMode==='solid'?d.color1||pal[0]:d.color2||pal[1]),mid=mix(a,b,.5);
 const lum=(mid[0]*.2126+mid[1]*.7152+mid[2]*.0722)/255,light=lum>.52;
 const ink=light?[24,45,71]:[255,255,255],sub=light?[62,81,105]:[222,231,244],panel=mix(mid,light?[255,255,255]:[7,15,31],light?.63:.55);
 const bytes=new Uint8Array(OG_WIDTH*OG_HEIGHT*4),pix=new Uint32Array(bytes.buffer);
 // 1,024 pre-packed gradient values; sample on the requested gradient axis using bounded integer increments.
 const grad=new Uint32Array(1024);for(let i=0;i<1024;i++)grad[i]=pxColor(mix(a,b,i/1023));
 const angle=(typeof d.angle==='number'?d.angle:145)*Math.PI/180,dx=Math.sin(angle),dy=-Math.cos(angle),extent=(Math.abs(dx)*OG_WIDTH+Math.abs(dy)*OG_HEIGHT)||1,step=dx*1023/extent,yyStep=dy*1023/extent,start=511.5-dx*OG_WIDTH/2*1023/extent-dy*OG_HEIGHT/2*1023/extent;
 for(let y=0;y<OG_HEIGHT;y++){let t=start+y*yyStep;const base=y*OG_WIDTH;for(let x=0;x<OG_WIDTH;x++,t+=step)pix[base+x]=grad[clamp(t|0,0,1023)]}
 roundedRect(pix,69,79,1062,474,44,mix(mid,light?[255,255,255]:[6,12,25],.23));
 roundedRect(pix,73,75,1054,474,42,mix(panel,ink,.13));roundedRect(pix,74,76,1052,472,41,panel);
 const accent=light?mix(a,[38,117,197],.62):mix(b,[143,197,250],.55);
 // Brand label plus profile avatar/title in the central safe area.
 drawText(bytes,'Softqira Links',112,133,27,ink,'bold');
 drawAvatar(pix,bytes,p,240,308,111,mix(panel,accent,.30),ink);
 const title=normText(p.name,p.handle)||p.handle;let titleSize=60;
 while(titleSize>40&&measure(title,titleSize,'bold')>690)titleSize-=2;
 drawText(bytes,fit(title,titleSize,690,'bold'),390,254,titleSize,ink,'bold');
 drawText(bytes,fit('@'+p.handle,32,680,'regular'),390,312,32,accent,'regular');
 const bio=normText(p.bio,'Discover my links and connect with me.');
 for(const [i,text] of lines(bio||'Discover my links and connect with me.',32,680,2).entries())drawText(bytes,text,390,371+i*43,32,sub,'regular');
 const count=(p.links||[]).filter(l=>l.active).length;
 drawText(bytes,count+' '+(count===1?'link':'links')+' · softqira.com',115,505,24,sub,'regular');
 const domain='links.softqira.com/'+p.handle;drawText(bytes,fit(domain,25,580,'regular'),Math.max(510,1084-measure(domain,25,'regular')),505,25,ink,'regular');
 return png(bytes);
}
