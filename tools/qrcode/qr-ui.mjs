import {buildPayload,validateStyle,svgForMatrix,matrixPath} from './qr-payload.mjs?v=2';
const $=id=>document.getElementById(id);
const icons={
 url:'<path d="M10 13a4 4 0 0 0 6 .5l3-3a4 4 0 0 0-5.7-5.7l-1.5 1.5M14 11a4 4 0 0 0-6-.5l-3 3a4 4 0 0 0 5.7 5.7l1.5-1.5"/>',
 text:'<path d="M4 6h16M4 12h16M4 18h11"/>',
 wifi:'<path d="M3 9a14 14 0 0 1 18 0M6 13a9 9 0 0 1 12 0m-9 4a4 4 0 0 1 6 0"/><circle cx="12" cy="20" r=".8"/>',
 vcard:'<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M6 16v-1a3 3 0 0 1 6 0v1m3-6h3m-3 4h3"/>',
 email:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m4 7 8 6 8-6"/>',
 phone:'<path d="m6 3 4 5-2 3a12 12 0 0 0 5 5l3-2 5 4-2 3C11 22 2 13 3 5z"/>',
 sms:'<path d="M21 4H3v13h5l4 4 4-4h5zM7 9h10m-10 4h7"/>',
 whatsapp:'<path d="M20.5 11.5A8.5 8.5 0 0 1 7 18l-4 1 1.2-4A8.5 8.5 0 1 1 20.5 11.5Z"/><path d="m8 7 2 2-1 2a6 6 0 0 0 3 3l2-1 2 2"/>',
 location:'<path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>'
};
const types=[
 ['url','Website','Link a website, landing page or social profile.'],['text','Text','Share plain text, a note or a reference number.'],['wifi','Wi-Fi','Let guests connect to your Wi-Fi network.'],
 ['vcard','Contact','Share a contact card with name, phone and email.'],['email','Email','Open a pre-filled email message.'],['phone','Phone','Open the phone dialer with your number.'],
 ['sms','SMS','Open a pre-filled text message.'],['whatsapp','WhatsApp','Open a WhatsApp chat with an optional message.'],['location','Location','Open a precise map location using coordinates.']
];
const form=$('form'),fields=$('qr-fields'),canvas=$('canvas'),png=$('download'),svg=$('svg-download'),copy=$('copy-qr'),status=$('status');
let active='url',svgUrl='',last=null,timer=null,pattern='square';
const field=(name,label,{kind='input',type='text',placeholder='',required=false,wide=false,max=256,inputmode='',options=[]}={})=>{
 const wrap=document.createElement('div');if(wide)wrap.className='qr-wide';const lab=document.createElement('label');lab.textContent=label;
 const el=document.createElement(kind);el.name=name;el.id=name==='value'?'input':'qr-'+name;lab.htmlFor=el.id;el.required=required;
 if(kind==='input'){el.type=type;if(inputmode)el.inputMode=inputmode}
 if(kind==='input'||kind==='textarea'){el.placeholder=placeholder;el.maxLength=max;el.autocomplete='off'}
 if(kind==='select')for(const [value,title] of options){const o=new Option(title,value);el.add(o)}
 if(type==='checkbox'){lab.prepend(el);wrap.append(lab)}else wrap.append(lab,el);
 fields.append(wrap);return el;
};
const smallText=(name,label,placeholder='',required=false,wide=false)=>field(name,label,{placeholder,required,wide});
const lineNumber=()=>field('number','Phone number (with country code)',{type:'tel',placeholder:'+44 7700 900123',required:true,wide:true,max:32,inputmode:'tel'});
const message=()=>field('message','Optional message',{kind:'textarea',wide:true,max:700,placeholder:'Write your message…'});
function clear(){canvas.hidden=true;$('qr-placeholder').hidden=false;png.removeAttribute('href');svg.removeAttribute('href');png.setAttribute('aria-disabled','true');svg.setAttribute('aria-disabled','true');copy.disabled=true;$('qr-ready').textContent='Ready when you are';$('qr-details').textContent='Choose a type and generate your code.';if(svgUrl){URL.revokeObjectURL(svgUrl);svgUrl=''}last=null}
function say(message,error=false){status.textContent=message;status.classList.toggle('is-error',error)}
function showType(type){
 active=type;clear();say('');fields.replaceChildren();$('qr-type-hint').textContent=types.find(t=>t[0]===type)[2];
 for(const b of $('qr-types').querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.type===type));
 if(type==='url')field('value','Website URL',{placeholder:'https://example.com',required:true,wide:true,max:1200,inputmode:'url'});
 if(type==='text')field('value','Text or message',{kind:'textarea',placeholder:'Enter your text…',required:true,wide:true,max:1200});
 if(type==='wifi'){
  smallText('ssid','Network name (SSID)','Guest Wi-Fi',true,true);const security=field('security','Security type',{kind:'select',options:[['WPA','WPA / WPA2 / WPA3'],['WEP','WEP'],['nopass','Open network']]});
  const password=field('password','Wi-Fi password',{type:'password',placeholder:'Network password',required:true,max:128});
  field('hidden','Hidden network',{type:'checkbox',wide:true});
  security.addEventListener('change',()=>{password.required=security.value!=='nopass';password.closest('div').hidden=security.value==='nopass'});
 }
 if(type==='vcard'){smallText('name','Full name','Alex Smith',true,true);smallText('company','Company (optional)','Your business');field('phone','Phone (optional)',{type:'tel',placeholder:'+44 7700 900123',max:32});field('email','Email (optional)',{type:'email',placeholder:'hello@example.com'});smallText('website','Website (optional)','example.com')}
 if(type==='email'){field('email','Email address',{type:'email',placeholder:'hello@example.com',required:true,wide:true});smallText('subject','Subject (optional)','Quick enquiry',false,true);message()}
 if(type==='phone')lineNumber();
 if(type==='sms'||type==='whatsapp'){lineNumber();message()}
 if(type==='location'){field('lat','Latitude',{required:true,placeholder:'51.5074',inputmode:'decimal'});field('lon','Longitude',{required:true,placeholder:'-0.1278',inputmode:'decimal'})}
}
for(const [id,label] of types){const b=document.createElement('button');b.type='button';b.className='qr-type';b.dataset.type=id;b.setAttribute('aria-pressed','false');b.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.7" aria-hidden="true">'+icons[id]+'</svg><span>'+label+'</span>';b.onclick=()=>showType(id);$('qr-types').append(b)}
function data(){const v={};for(const el of fields.querySelectorAll('input,select,textarea'))v[el.name]=el.type==='checkbox'?el.checked:el.value;return v}
function style(){return validateStyle({foreground:$('fg').value,background:$('bg').value,size:$('size').value,level:$('level').value,margin:$('margin').value,pattern})}
function generate({quiet=false}={}){
 try{
  const payload=buildPayload(active,data()),design=style(),made=window.QRCode.create(payload,{errorCorrectionLevel:design.level}),matrix=made.modules;
  const n=matrix.size+2*design.margin,scale=Math.floor(design.size/n);
  if(scale<1||(design.pattern!=='square'&&scale<4))throw Error('Choose a larger PNG size or use the Classic pattern for this amount of data.');
  const offset=Math.floor((design.size-n*scale)/2);
  canvas.width=canvas.height=design.size;
  const ctx=canvas.getContext('2d');ctx.fillStyle=design.background;ctx.fillRect(0,0,design.size,design.size);ctx.fillStyle=design.foreground;
  ctx.save();ctx.translate(offset,offset);ctx.scale(scale,scale);ctx.fill(new Path2D(matrixPath(matrix,design)));ctx.restore();canvas.dataset.pattern=design.pattern;
  png.href=canvas.toDataURL('image/png');png.setAttribute('aria-disabled','false');
  if(svgUrl)URL.revokeObjectURL(svgUrl);svgUrl=URL.createObjectURL(new Blob([svgForMatrix(matrix,design)],{type:'image/svg+xml;charset=utf-8'}));svg.href=svgUrl;svg.setAttribute('aria-disabled','false');
  copy.disabled=!(navigator.clipboard?.write&&window.ClipboardItem);
  canvas.hidden=false;$('qr-placeholder').hidden=true;$('qr-ready').textContent='QR ready';$('qr-details').textContent=design.size+' × '+design.size+' px · '+matrix.size+' modules · Level '+design.level+' · Contrast '+design.contrast.toFixed(1)+':1';last=true;say(quiet?'QR code updated.':'Your QR code is ready to download.');if(!quiet&&window.matchMedia('(max-width:850px)').matches)document.querySelector('.qr-preview').scrollIntoView({block:'start',behavior:'instant'});
 }catch(e){clear();say(e.message||'Could not generate a QR code. Try shorter data.',true)}
}
function setPattern(next){pattern=next;for(const button of $('qr-patterns').querySelectorAll('button'))button.setAttribute('aria-pressed',String(button.dataset.pattern===pattern));}
for(const button of $('qr-patterns').querySelectorAll('button'))button.addEventListener('click',()=>{setPattern(button.dataset.pattern);if(last)generate({quiet:true});});
form.addEventListener('submit',e=>{e.preventDefault();if(form.reportValidity())generate()});
fields.addEventListener('input',()=>{if(last)clear();say('')});
for(const id of ['fg','bg','size','level','margin'])$(id).addEventListener('input',()=>{ $('fg-label').textContent=$('fg').value.toUpperCase();$('bg-label').textContent=$('bg').value.toUpperCase();if(last){clearTimeout(timer);timer=setTimeout(()=>generate({quiet:true}),100)}});
$('reset-style').onclick=()=>{const regen=last;setPattern('square');$('fg').value='#111827';$('bg').value='#ffffff';$('fg-label').textContent='#111827';$('bg-label').textContent='#FFFFFF';$('size').value='512';$('level').value='M';$('margin').value='4';if(regen)generate({quiet:true});else say('Design reset.')};
copy.onclick=async()=>{try{const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));if(!blob)throw Error();await navigator.clipboard.write([new ClipboardItem({'image/png':blob})]);say('QR image copied.')}catch{say('Copy is unavailable here. Download the PNG instead.',true)}};
showType('url');
