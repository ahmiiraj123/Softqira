const MAIN_HOSTS=new Set(['www.softqira.com','softqira.com']);
const STATE='sq-return-app-v1';
const SLUG=/^[a-z0-9](?:[a-z0-9-]{0,58}[a-z0-9])?$/;
const LINK_PROFILE=/^\/[a-z0-9][a-z0-9_-]{1,29}\/?$/;
const LINK_RESERVED=new Set(['api','admin','account','accounts','www','login','signin','signup','logout','editor','dashboard','settings','privacy','contact','support','softqira','robots','favicon','go','qr','og','health']);
function pathFor(slug,value,app){
  if(typeof value!=='string'||value.length>240||/[?#%\\\u0000-\u0020]/.test(value)||!value.startsWith('/')||value.startsWith('//'))return '/';
  if(app.routes?.includes(value))return value;
  if(slug==='links'&&LINK_PROFILE.test(value)&&!LINK_RESERVED.has(value.slice(1).replace(/\/$/,'')))return value;
  return '/';
}
function resolve(slug,path,registry){
  if(typeof slug!=='string'||!SLUG.test(slug)||!Object.hasOwn(registry,slug))return null;
  const app=registry[slug];
  if(typeof app?.name!=='string')return null;
  return {slug,name:app.name,href:'https://'+slug+'.softqira.com'+pathFor(slug,path,app)};
}
export function resolveReturn(current,referrer,registry){
  if(current.searchParams.has('sq_from'))return resolve(current.searchParams.get('sq_from'),current.searchParams.get('sq_path'),registry);
  try{
    const previous=new URL(referrer);
    if(previous.protocol!=='https:'||previous.username||previous.password||previous.port||!previous.hostname.endsWith('.softqira.com'))return null;
    return resolve(previous.hostname.slice(0,-'.softqira.com'.length),previous.pathname,registry);
  }catch{return null}
}
function previousState(registry){
  try{
    const stored=JSON.parse(sessionStorage.getItem(STATE));
    if(!stored)return null;
    const url=new URL(stored.href);
    const sane=resolve(stored.slug,url.pathname,registry);
    return sane?.href===stored.href?sane:null;
  }catch{return null}
}
function save(value){try{if(value)sessionStorage.setItem(STATE,JSON.stringify(value));else sessionStorage.removeItem(STATE)}catch{}}
function dismissed(){try{return JSON.parse(sessionStorage.getItem(STATE))?.dismissed===true}catch{return false}}
function mount(){
  const banner=document.getElementById('sq-app-return');
  if(!banner)return;
  let registry;
  try{registry=JSON.parse(banner.dataset.registry)}catch{return}
  const current=new URL(location.href);
  const explicit=current.searchParams.has('sq_from')||current.searchParams.has('sq_path');
  const currentReturn=resolveReturn(current,document.referrer,registry);
  if(explicit){
    current.searchParams.delete('sq_from');current.searchParams.delete('sq_path');
    try{history.replaceState(history.state,'',current.pathname+current.search+current.hash)}catch{}
  }
  const navigation=performance.getEntriesByType('navigation')[0]?.type;
  const suppress=!explicit&&dismissed()&&(navigation==='reload'||navigation==='back_forward');
  let source=suppress?null:currentReturn;
  if(!source&&!explicit){
    let external=false;
    try{external=!MAIN_HOSTS.has(new URL(document.referrer).hostname)}catch{}
    if(!external)source=previousState(registry);
  }
  if(!source){if(!dismissed())save(null);return}
  save(source);
  const link=banner.querySelector('a');
  link.href=source.href;
  link.querySelector('span').textContent='Go back to '+source.name;
  banner.querySelector('button').addEventListener('click',()=>{save({dismissed:true});banner.hidden=true});
  link.addEventListener('click',()=>save({dismissed:true}));
  banner.hidden=false;
}
if(typeof document!=='undefined')mount();
