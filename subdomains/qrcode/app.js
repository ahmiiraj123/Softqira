'use strict';
const form=document.getElementById('qr-form'), input=document.getElementById('qr-input'), canvas=document.getElementById('qr-canvas'), download=document.getElementById('download'), status=document.getElementById('status'), placeholder=document.getElementById('placeholder');
let generation=0;
function reset(){canvas.hidden=true;download.hidden=true;download.removeAttribute('href');placeholder.hidden=false;}
input.addEventListener('input',()=>{generation++;reset();status.className='';status.textContent='Generate a QR code for the current content.'});
form.addEventListener('submit',async e=>{
 e.preventDefault(); const value=input.value.trim();const request=++generation;reset();status.className='';if(!value){status.className='error';status.textContent='Please enter a link or text.';return}
 status.textContent='Generating…';
 try{const scratch=document.createElement('canvas');await QRCode.toCanvas(scratch,value,{width:400,margin:4,errorCorrectionLevel:'M',color:{dark:'#000000',light:'#ffffff'}});if(request!==generation)return;canvas.width=scratch.width;canvas.height=scratch.height;canvas.getContext('2d').drawImage(scratch,0,0);download.href=canvas.toDataURL('image/png');canvas.hidden=false;placeholder.hidden=true;download.hidden=false;status.textContent='QR code ready — scan it or download the PNG.'}
 catch{if(request!==generation)return;status.className='error';status.textContent='Could not generate a QR code. Try shorter text.'}
});
