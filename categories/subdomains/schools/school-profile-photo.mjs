const maxBytes=65536;
const maxChars=Math.ceil(maxBytes/3)*4;
const dataPrefix='data:image/jpeg;base64,';
const fileTypes=new Set(['image/jpeg','image/png','image/webp','image/avif','image/heic','image/heif']);
const validBase64=s=>{
 if(typeof s!=='string'||s.length<8||s.length>maxChars||!/^\/9j\/[A-Za-z0-9+/]*={0,2}$/.test(s)||s.length%4!==0)return false;
 const padding=s.endsWith('==')?2:s.endsWith('=')?1:0;
 return (s.length/4)*3-padding<=maxBytes;
};
export function profilePhotoSrc(value){return validBase64(value)?dataPrefix+value:null;}
export function profileJpegData(dataUrl){return typeof dataUrl==='string'&&dataUrl.startsWith(dataPrefix)&&validBase64(dataUrl.slice(dataPrefix.length))?dataUrl.slice(dataPrefix.length):null;}
export async function normalizeSchoolProfilePhoto(file,doc=document){
 if(!file||!Number.isFinite(file.size)||file.size<=0||file.size>8*1024*1024)
  throw new Error('Choose an image smaller than 8 MB.');
 if(!fileTypes.has(file.type))throw new Error('Choose a JPG, PNG, WebP or supported phone photo.');
 let source, objectUrl=null;
 try{
  if(typeof createImageBitmap==='function')try{source=await createImageBitmap(file);}catch{}
  if(!source){
   objectUrl=URL.createObjectURL(file);
   source=doc.createElement('img');
   await new Promise((resolve,reject)=>{
    source.onload=resolve;source.onerror=()=>reject(new Error('This image format could not be opened. Try a JPG or PNG.'));
    source.src=objectUrl;
   });
  }
  const width=source.naturalWidth||source.width,height=source.naturalHeight||source.height;
  const side=Math.min(width,height);
  if(!Number.isFinite(side)||side<1)throw new Error('This image could not be opened.');
  const canvas=doc.createElement('canvas'),ctx=canvas.getContext('2d');
  if(!ctx)throw new Error('This browser cannot prepare photos.');
  canvas.width=canvas.height=256;
  ctx.fillStyle='#fff';ctx.fillRect(0,0,256,256);
  ctx.drawImage(source,(width-side)/2,(height-side)/2,side,side,0,0,256,256);
  for(const quality of [.88,.72,.52,.35]){
   const data=profileJpegData(canvas.toDataURL('image/jpeg',quality));
   if(data)return data;
  }
  throw new Error('This photo could not be resized. Try another image.');
 }finally{
  source?.close?.();
  if(objectUrl)URL.revokeObjectURL(objectUrl);
 }
}
export function paintProfileButton(button,value){
 const fallback=button?.querySelector?.('svg'),image=button?.querySelector?.('[data-school-header-photo]');
 if(!image)return false;
 const src=profilePhotoSrc(value);
 image.hidden=!src;
 if(fallback)fallback.toggleAttribute('hidden',!!src);
 if(src)image.src=src;else image.removeAttribute('src');
 return !!src;
}
export function paintOwnNameAvatar(node,value){
 const src=profilePhotoSrc(value);if(!node)return;
 let initials=node.querySelector('[data-own-avatar-initials]'),image=node.querySelector('img');
 if(!src&&!image)return;
 if(!initials){
  initials=node.ownerDocument.createElement('span');initials.dataset.ownAvatarInitials='';
  initials.textContent=node.textContent;node.replaceChildren(initials);
 }
 if(!image){image=node.ownerDocument.createElement('img');image.alt='';image.width=image.height=52;node.append(image);}
 initials.hidden=!!src;image.hidden=!src;
 if(src)image.src=src;else image.removeAttribute('src');
}
export async function mountSchoolProfilePhoto(root,{current,call,schoolName='',roleLabel='',normalize=normalizeSchoolProfilePhoto,onPhotoChange=()=>{},visibility=null}){
 if(!current())return;
 const doc=root.ownerDocument;
 const el=(tag,copy='',cls='')=>{const node=doc.createElement(tag);if(copy)node.textContent=copy;if(cls)node.className=cls;return node;};
 const button=(copy,cls='quiet')=>{const node=el('button',copy,cls);node.type='button';return node;};
 const stylesheet=el('link');stylesheet.rel='stylesheet';stylesheet.href='./school-profile-photo.css?v=avatar-spacing-1';
 const card=el('section','','school-profile-photo-card');
 const meta=el('div','','school-profile-photo-meta'),headline=el('h2','Profile photo');
 const avatar=button('','school-profile-avatar'),fallback=el('span','◉','school-profile-avatar-placeholder'),image=el('img');
 fallback.setAttribute('aria-hidden','true');image.alt='';image.width=image.height=112;image.hidden=true;avatar.append(fallback,image);
 const scope=el('p',[schoolName,roleLabel].filter(Boolean).join(' · '),'school-profile-photo-scope');
 const privacy=el('p','Your photo is private to your school account. It isn’t shown in class lists.','school-profile-photo-privacy');
 const form=el('form','','school-profile-photo-form'),input=el('input'),inputHelp=el('small','A square crop is previewed before you save. Maximum 8 MB.');
 input.type='file';input.accept='image/jpeg,image/png,image/webp,image/avif,image/heic,image/heif';input.hidden=true;input.disabled=true;
 input.setAttribute('aria-label','Profile image file');
 const menu=el('div','','school-profile-photo-menu');menu.setAttribute('role','group');menu.setAttribute('aria-label','Photo options');menu.hidden=true;
 const view=button('View photo'),change=button('Change photo'),remove=button('Remove photo');
 menu.append(view,change,remove);
 const actions=el('div','','school-profile-photo-actions'),save=button('Save photo','action'),cancel=button('Cancel preview');
 save.type='submit';save.disabled=true;actions.hidden=true;
 actions.append(save,cancel);
 const sharing=el('section','','school-profile-photo-form school-profile-photo-sharing');sharing.hidden=true;
 const attestation=el('label'),adult=el('input');adult.type='checkbox';attestation.append(adult,el('span','I confirm I am 18 or older.'));
 const share=button('Share in staff directories'),privatePhoto=button('Keep photo private'),sharingMessage=el('p');sharingMessage.setAttribute('role','status');
 sharing.append(el('strong','Staff directory visibility'),el('p','Only authorised school staff managers can see your shared photo in staff directories. Your photo never appears on the public website.'),attestation,share,privatePhoto,sharingMessage);
 const note=el('p','Loading photo…','school-profile-photo-note');note.setAttribute('role','status');
 const viewer=el('dialog','','school-profile-photo-viewer'),viewerLabel=el('h3','Your profile photo'),large=el('img'),close=button('Close');
 viewer.setAttribute('aria-label','Your profile photo');large.alt='Your profile photo';large.width=large.height=256;viewer.append(viewerLabel,large,close);
 meta.append(scope,headline,privacy,menu);
 form.append(input,inputHelp,actions,note);card.append(avatar,meta,form,sharing,viewer);root.replaceChildren(stylesheet,card);
 let stored=null,pending=null,busy=true,ready=false,visibilityState=null,shareBusy=false;
 function drawSharing(){
  const enabled=visibilityState?.show_in_staff_directory===true;
  sharing.hidden=!stored||visibilityState?.eligible!==true;
  attestation.hidden=enabled;share.hidden=enabled;privatePhoto.hidden=!enabled;
  share.disabled=shareBusy||!adult.checked;privatePhoto.disabled=shareBusy;
 }
 async function refreshVisibility(){
  if(typeof visibility?.read!=='function')return;
  try{const result=await visibility.read();if(current()){visibilityState=result;drawSharing();}}catch{}
 }
 adult.addEventListener('change',drawSharing);
 async function saveSharing(show){
  if(!current()||!stored||shareBusy||!visibilityState?.eligible||!visibility?.save||(show&&!adult.checked))return;
  shareBusy=true;drawSharing();sharingMessage.textContent='Saving photo visibility…';
  try{
   const result=await visibility.save(show,show?true:null);
   if(!current())return;
   if(result?.show_in_staff_directory!==show)throw Error();
   visibilityState=result;adult.checked=false;sharingMessage.textContent=show?'Your photo is now shared in permitted staff directories.':'Your photo is private again.';
  }catch{if(current())sharingMessage.textContent='Could not change photo visibility. Try again.';}
  finally{shareBusy=false;if(current())drawSharing();}
 }
 share.addEventListener('click',()=>void saveSharing(true));privatePhoto.addEventListener('click',()=>void saveSharing(false));
 function closeMenu(){menu.hidden=true;avatar.setAttribute('aria-expanded','false');}
 function paint(){
  const src=profilePhotoSrc(pending||stored);image.hidden=!src;fallback.hidden=!!src;
  if(src)image.src=src;else image.removeAttribute('src');
  avatar.disabled=busy||!ready;avatar.setAttribute('aria-label',stored?'Profile photo options':'Add profile photo');
  if(stored)avatar.setAttribute('aria-expanded',String(!menu.hidden));else avatar.removeAttribute('aria-expanded');
  input.disabled=busy||!ready;save.disabled=busy||!pending;actions.hidden=!pending;inputHelp.hidden=!pending;cancel.disabled=busy;
  form.hidden=!pending&&!note.textContent;
  for(const b of [view,change,remove])b.disabled=busy||!stored;drawSharing();
 }
 const accept=data=>{
  if(!data||!Object.hasOwn(data,'jpeg_base64')||(data.jpeg_base64!==null&&!validBase64(data.jpeg_base64)))throw new Error('Unexpected photo response.');
  stored=data.jpeg_base64;onPhotoChange(stored);void refreshVisibility();
 };
 avatar.addEventListener('click',()=>{
  if(!current()||busy||!ready)return;
  if(!stored){input.click();return;}
  if(menu.hidden){menu.hidden=false;avatar.setAttribute('aria-expanded','true');view.focus();}
  else closeMenu();
 });
 menu.addEventListener('keydown',e=>{if(e.key==='Escape'){closeMenu();avatar.focus();}});
 view.addEventListener('click',()=>{
  const src=profilePhotoSrc(stored);if(!current()||!src||busy)return;
  closeMenu();large.src=src;viewer.showModal();close.focus();
 });
 close.addEventListener('click',()=>viewer.close());
 viewer.addEventListener('close',()=>{large.removeAttribute('src');if(current())avatar.focus();});
 change.addEventListener('click',()=>{if(current()&&!busy&&ready){closeMenu();input.click();}});
 cancel.addEventListener('click',()=>{if(current()&&!busy){pending=null;paint();avatar.focus();note.textContent='Preview discarded.';}});
 input.addEventListener('change',async()=>{
  if(!current()||busy||!input.files?.[0])return;
  pending=null;busy=true;note.textContent='Preparing your photo…';paint();
  try{
   const next=await normalize(input.files[0],doc);
   if(!current())return;
   if(!validBase64(next))throw new Error('This photo could not be prepared.');
   pending=next;note.textContent='Preview ready. Choose Save photo to keep it.';
  }catch(e){if(current())note.textContent=e?.message||'Could not prepare this photo.';}
  finally{if(current()){input.value='';busy=false;paint();if(pending)save.focus();else avatar.focus();}}
 });
 form.addEventListener('submit',async e=>{
  e.preventDefault();if(!current()||busy||!pending)return;
  busy=true;paint();note.textContent='Saving photo…';
  try{const data=await call('save',pending);if(current()){accept(data);pending=null;note.textContent='Profile photo saved.';}}
  catch{if(current())note.textContent='Photo could not be saved. Try again.';}
  finally{if(current()){busy=false;paint();if(!pending)avatar.focus();}}
 });
 remove.addEventListener('click',async()=>{
  if(!current()||busy||!stored)return;
  closeMenu();busy=true;paint();note.textContent='Removing photo…';
  try{const data=await call('remove');if(current()){accept(data);pending=null;note.textContent='Profile photo removed.';}}
  catch{if(current())note.textContent='Photo could not be removed. Try again.';}
  finally{if(current()){busy=false;paint();avatar.focus();}}
 });
 try{const data=await call('read');if(current()){accept(data);ready=true;note.textContent='';}}
 catch{if(current())note.textContent='Could not load the current photo. Refresh to try again.';}
 finally{if(current()){busy=false;paint();}}
}
