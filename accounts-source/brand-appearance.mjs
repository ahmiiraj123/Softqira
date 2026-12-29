const PUBLIC_PLATFORM='https://br-sweet-art-bhqxcw1e-platform.compute.c-10.eu-central-1.aws.neon.tech';
const HEX=/^#[a-f0-9]{6}$/i;
export function sanitizeBrandAppearance(raw){
 if(!raw||typeof raw!=='object')return {};
 const brand={};
 if(typeof raw.name==='string'&&raw.name.trim())brand.name=raw.name.trim().slice(0,80);
 if(typeof raw.logo==='string'&&raw.logo.length<=112000){
  if(/^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(raw.logo))brand.logo=raw.logo;
  else try{const u=new URL(raw.logo);if(u.origin===PUBLIC_PLATFORM&&!u.username&&!u.password)brand.logo=u.href}catch{}
 }
 if(typeof raw.favicon==='string'&&raw.favicon.length<=40000&&/^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/.test(raw.favicon)){try{if(atob(raw.favicon.slice(22)).startsWith('\x89PNG\r\n\x1a\n'))brand.favicon=raw.favicon}catch{}}
 for(const key of ['accent','secondary'])if(typeof raw[key]==='string'&&HEX.test(raw[key]))brand[key]=raw[key];
 for(const [key,min,max] of [['logoWidth',24,200],['logoHeight',16,80]]){const n=Number(raw[key]);if(Number.isFinite(n)&&n>=min&&n<=max)brand[key]=n}
 return brand;
}
export async function getPublicBrandAppearance(read=fetch){
 try{const opts={redirect:'error',headers:{accept:'application/json'}};let r=await read(PUBLIC_PLATFORM+'/api/branding/appearance',{...opts,signal:AbortSignal.timeout(8000)});if(r.status===404)r=await read(PUBLIC_PLATFORM+'/api/branding',{...opts,signal:AbortSignal.timeout(8000)});if(!r.ok)return {};return sanitizeBrandAppearance(await r.json())}catch{return {}}
}
