// Central account UI helpers: only fixed first-party destinations, no external return URLs.
const destinations={links:'https://links.softqira.com/',main:'https://www.softqira.com/',tools:'https://www.softqira.com/tools/',admin:'https://admin.softqira.com/',kamyti:'https://kamyti.softqira.com/',hisab:'https://hisab.softqira.com/','hisab-domain':'https://hisab.softqira.com/'};
export function accountReturn(key){return Object.hasOwn(destinations,key)?destinations[key]:null}
export function isBrandedAccount(origin){return origin==='https://accounts.softqira.com'}
export function profilePhoto(value){return typeof value==='string'&&value.length<=90000&&/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(value)?value:null}
export async function accountRequest(path,options={}){const r=await fetch(path,{credentials:'same-origin',cache:'no-store',...options,headers:{...(options.body?{'Content-Type':'application/json'}:{}),...options.headers}});const data=await r.json().catch(()=>({}));if(!r.ok){let e=Error(data.error||'Account service unavailable. Please retry.');e.status=r.status;throw e}return data}
export async function establishCentralSession(data){const sessionId=data?.session?.id,token=data?.session?.token;if(typeof sessionId!=='string'||typeof token!=='string')throw Error('Your sign-in session is unavailable. Please sign in again.');return accountRequest('/api/session',{method:'POST',headers:{Authorization:'Bearer '+token},body:JSON.stringify({sessionId})})}
export function imageFile(file){if(!file||!file.type.startsWith('image/')||file.size>15*1024*1024)return Promise.reject(Error('Choose an image up to 15 MB.'));const url=URL.createObjectURL(file);return new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>{try{const canvas=document.createElement('canvas');canvas.width=canvas.height=256;const ctx=canvas.getContext('2d'),side=Math.min(img.naturalWidth,img.naturalHeight);if(!ctx||!side)throw Error('Invalid image.');ctx.fillStyle='#20273d';ctx.fillRect(0,0,256,256);ctx.drawImage(img,(img.naturalWidth-side)/2,(img.naturalHeight-side)/2,side,side,0,0,256,256);let jpeg;for(const quality of [.85,.65,.45]){jpeg=canvas.toDataURL('image/jpeg',quality);if(jpeg.length<=90000)break}if(!profilePhoto(jpeg))throw Error('Choose a smaller photo.');resolve(jpeg)}catch(e){reject(e)}finally{URL.revokeObjectURL(url)}};img.onerror=()=>{URL.revokeObjectURL(url);reject(Error('This image cannot be opened.'))};img.src=url})}

// A dock photo replaces the SVG only when the verified saved image loads.
export function paintDockAvatar(root,value){
 const link=root.querySelector('nav.mobile.sq-public-nav a[data-site-nav="profile"]'),icon=link?.querySelector('svg');
 if(!link||!icon)return;
 link.querySelector('.sq-dock-avatar')?.remove();icon.removeAttribute('hidden');
 const photo=profilePhoto(value);if(!photo)return;
 const pic=link.ownerDocument.createElement('img');pic.className='sq-dock-avatar';pic.width=28;pic.height=28;pic.alt='';pic.hidden=true;
 pic.onload=()=>{if(link.querySelector('.sq-dock-avatar')===pic){pic.hidden=false;icon.setAttribute('hidden','')}};
 pic.onerror=()=>{if(link.querySelector('.sq-dock-avatar')===pic){pic.remove();icon.removeAttribute('hidden')}};
 link.prepend(pic);pic.src=photo;
}
