const required=(v,label)=>{v=String(v??'').trim();if(!v)throw Error('Enter '+label+'.');return v};
const exact=(v,label)=>{v=String(v??'');if(!v)throw Error('Enter '+label+'.');return v};
const email=v=>{v=required(v,'an email address');if(!/^[^\s@<>?:&=]+@[^\s@<>?:&=]+\.[^\s@<>?:&=]+$/.test(v)||v.length>254)throw Error('Enter a valid email address.');return v};
const phone=v=>{let n=required(v,'a phone number').replace(/[\s().-]/g,'');if(!/^\+?\d{3,20}$/.test(n))throw Error('Use a valid phone number, including country code if needed.');return n};
const enc=encodeURIComponent;
const wifiEscape=v=>String(v??'').replace(/[\\;,:"]/g,'\\$&');
const cardEscape=v=>String(v??'').replace(/\\/g,'\\\\').replace(/\r\n|\r|\n/g,'\\n').replace(/[;,]/g,'\\$&');
const coordinate=(v,min,max)=>{if(String(v??'').trim()==='')throw Error('Enter both coordinates.');const n=Number(v);if(!Number.isFinite(n)||n<min||n>max)throw Error('Enter valid latitude and longitude.');return n};
export function buildPayload(type,v){
 let out='';
 switch(type){
  case 'url':{let raw=required(v.value,'a website URL');if(/^[a-z][a-z0-9+.-]*:/i.test(raw)&&!/^https?:\/\//i.test(raw))throw Error('Use an HTTP or HTTPS link.');if(!/^https?:\/\//i.test(raw))raw='https://'+raw;let u;try{u=new URL(raw)}catch{throw Error('Enter a valid website URL.')};if(!u.hostname||!['https:','http:'].includes(u.protocol)||u.username||u.password||/\s/.test(raw))throw Error('Use a valid HTTP or HTTPS link.');out=raw;break}
  case 'text':out=exact(v.value,'text');break;
  case 'wifi':{const ssid=exact(v.ssid,'the network name'),security=v.security;if(!['WPA','WEP','nopass'].includes(security))throw Error('Select the Wi-Fi security type.');const pass=security==='nopass'?'':exact(v.password,'the Wi-Fi password');out='WIFI:T:'+security+';S:'+wifiEscape(ssid)+';'+(security==='nopass'?'':'P:'+wifiEscape(pass)+';')+(v.hidden?'H:true;':'')+';';break}
  case 'email':out='mailto:'+email(v.email)+(v.subject||v.message?'?subject='+enc(v.subject||'')+'&body='+enc(v.message||''):'');break;
  case 'phone':out='tel:'+phone(v.number);break;
  case 'sms':out='sms:'+phone(v.number)+(v.message?'?body='+enc(v.message):'');break;
  case 'whatsapp':{const n=phone(v.number).replace(/^\+/,'');if(!/^[1-9]\d{7,14}$/.test(n))throw Error('Enter an international WhatsApp number including country code.');out='https://wa.me/'+n+(v.message?'?text='+enc(v.message):'');break}
  case 'vcard':{const name=required(v.name,'a contact name'),lines=['BEGIN:VCARD','VERSION:3.0','N:;'+cardEscape(name)+';;;','FN:'+cardEscape(name)];if(v.company?.trim())lines.push('ORG:'+cardEscape(v.company));if(v.phone?.trim())lines.push('TEL:'+phone(v.phone));if(v.email?.trim())lines.push('EMAIL:'+email(v.email));if(v.website?.trim())lines.push('URL:'+cardEscape(buildPayload('url',{value:v.website})));lines.push('END:VCARD');out=lines.join('\r\n');break}
  case 'location':out='geo:'+coordinate(v.lat,-90,90)+','+coordinate(v.lon,-180,180);break;
  default:throw Error('Choose a QR type.');
 }
 if(new TextEncoder().encode(out).length>1200)throw Error('QR data is too large. Use up to 1,200 UTF-8 bytes.');
 return out;
}
const hex=/^#[0-9a-f]{6}$/i;
function luminance(c){const a=c.slice(1).match(/../g).map(x=>parseInt(x,16)/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4);return a[0]*.2126+a[1]*.7152+a[2]*.0722}
export function validateStyle(input){
 const foreground=input.foreground,background=input.background,size=Number(input.size),margin=Number(input.margin),level=input.level,pattern=input.pattern??'square';
 if(!hex.test(foreground)||!hex.test(background)||![256,512,1024,2048].includes(size)||![4,6,8].includes(margin)||!['L','M','Q','H'].includes(level)||!['square','rounded','dots'].includes(pattern))throw Error('Choose valid QR design options.');
 const dark=luminance(foreground),light=luminance(background),contrast=(light+.05)/(dark+.05);
 if(dark>=light||contrast<4.5)throw Error('Use a dark QR color on a light background with strong contrast.');
 return {foreground:foreground.toLowerCase(),background:background.toLowerCase(),size,margin,level,contrast,pattern};
}
// Draw only non-reserved dark data modules with decorative shapes. The QR
// encoder marks every functional module (finder, timing, alignment, format,
// version); preserve these exactly, including their separators and quiet zone.
export function matrixPath(qr,style){
 const pattern=style.pattern??'square';let d='';
 const hasReserved=typeof qr.isReserved==='function'||qr.reservedBit?.length===qr.size*qr.size;
 for(let y=0;y<qr.size;y++)for(let x=0;x<qr.size;x++){
  if(!qr.data[y*qr.size+x])continue;
  const a=x+style.margin,b=y+style.margin;
  const reserved=!hasReserved||(typeof qr.isReserved==='function'?qr.isReserved(y,x):qr.reservedBit[y*qr.size+x]);
  if(pattern==='square'||reserved)d+='M'+a+' '+b+'h1v1h-1z';
  else if(pattern==='rounded'){
   // Full-size modules with gently rounded corners; avoid shrinking squares.
   d+='M'+a+' '+(b+.22)+'q0 -.22 .22 -.22h.56q.22 0 .22 .22v.56q0 .22 -.22 .22h-.56q-.22 0 -.22 -.22z';
  }else{
   // Each dot remains nearly full diameter; scanner samples its centre.
   d+='M'+(a+.5)+' '+(b+.02)+'a.48 .48 0 1 1 0 .96a.48 .48 0 1 1 0 -.96z';
  }
 }
 return d;
}
export function svgForMatrix(qr,style){
 const n=qr.size+style.margin*2,d=matrixPath(qr,style),rendering=(style.pattern??'square')==='square'?'crispEdges':'geometricPrecision';
 return '<svg xmlns="http://www.w3.org/2000/svg" width="'+style.size+'" height="'+style.size+'" viewBox="0 0 '+n+' '+n+'" shape-rendering="'+rendering+'"><rect width="'+n+'" height="'+n+'" fill="'+style.background+'"/><path fill="'+style.foreground+'" d="'+d+'"/></svg>';
}
