// A read-only edge projection of the existing public catalogue. No credentials,
// private rows, upstream route changes or database connections are introduced.
const PUBLIC_CATALOG_ORIGIN='https://br-sweet-art-bhqxcw1e-platform.compute.c-10.eu-central-1.aws.neon.tech';
const PUBLIC_CATALOG_PATH='/api/public-catalog';
const DISCOVERY_PATH='/api/discover-products';
const catalogValidId=v=>typeof v==='string'&&/^[a-z0-9](?:[a-z0-9-]{0,98}[a-z0-9])?$/.test(v);
const catalogRows=v=>Array.isArray(v)?v:[];
const catalogText=(v,n=500)=>typeof v==='string'?v.slice(0,n):'';
const catalogSafeMedia=v=>typeof v==='string'&&v.length<=112000&&(/^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(v)||(()=>{try{const u=new URL(v);return u.protocol==='https:'&&!u.username&&!u.password}catch{return false}})())?v:null;
const catalogCanonicalHost=a=>a&&catalogValidId(a.slug)&&a.url==='https://'+a.slug+'.softqira.com/';
function catalogState(catalog,url){
 const states=[...catalogRows(catalog.projectStates),...catalogRows(catalog.projects)].filter(s=>s?.url===url);
 return {
  hidden:states.some(s=>s.status==='hidden'),
  locked:states.some(s=>s.status==='locked'),
  live:states.some(s=>s.stage==='Live'&&s.status==='open'),
  thumbnail:catalogSafeMedia(states.find(s=>catalogSafeMedia(s.thumbnail))?.thumbnail)
 };
}
function catalogToolPath(t){
 if(t.id==='qrcode'&&/^tools\/(?:qrcode|qr)(?:\/index\.html|\.html)$/.test(t.path||''))return 'https://www.softqira.com/tools/qr/';
 if(t.id==='reel'&&['reel/index.html','reel/','tools/reel/index.html'].includes(t.path))return 'https://www.softqira.com/tools/reel/';
 const m=String(t.path||'').match(/^tools\/([a-zA-Z0-9_-]+)(?:\.html|\/index\.html)$/);
 if(!m||m[1].toLowerCase().replaceAll('_','-')!==t.id)return null;
 return 'https://www.softqira.com/tools/'+t.id+(String(t.path).endsWith('/index.html')?'/':'');
}
function catalogTools(catalog,hosted){
 const list=[],seen=new Set(),qrState=catalogState(catalog,'https://qrcode.softqira.com/');
 const qrEntry=catalogRows(hosted).find(x=>x?.slug==='qrcode'&&x.url==='https://www.softqira.com/tools/qr/');
 for(const t of catalogRows(catalog.tools)){
  if(!t||!catalogValidId(t.id)||seen.has(t.id)||!catalogText(t.name)||t.status==='hidden')continue;
  const target=catalogToolPath(t);if(!target)continue;
  const qr=t.id==='qrcode';if(qr&&(!qrEntry||qrState.hidden))continue;
  const status=qr&&(t.status==='locked'||qrState.locked)?'locked':t.status==='locked'?'locked':t.status==='open'&&(!qr||qrState.live)?'open':'unavailable';
  seen.add(t.id);
  list.push({id:t.id,name:catalogText(qr?qrEntry.name:t.name,120),description:catalogText(qr?qrEntry.description:t.description),category:qr?'QR & documents':catalogText(t.category,100)||'Tools',former:catalogText(t.former,120),path:t.path,status,featured:t.featured===true,passwordProtected:!qr&&t.passwordProtected===true,thumbnail:catalogSafeMedia(qr?qrState.thumbnail:t.thumbnail)});
 }
 return list;
}
function catalogApps(catalog,apps){
 const seen=new Set(),list=[];
 for(const a of catalogRows(apps)){
  if(!catalogCanonicalHost(a)||a.slug==='qrcode'||seen.has(a.slug)||!catalogText(a.name))continue;
  const state=catalogState(catalog,a.url);
  if(state.hidden)continue;
  seen.add(a.slug);
  const status=state.locked?'locked':state.live?'open':'unavailable';
  list.push({slug:a.slug,name:catalogText(a.name,120),former:catalogText(a.former,120),category:catalogText(a.category,100)||'Web app',description:catalogText(a.description),accountMode:a.accountMode==='shared'?'shared':'independent',status,href:status==='open'?a.url:null,info:typeof a.info==='string'&&/^\/products\/[a-z0-9-]+\/$/.test(a.info)?a.info:null,thumbnail:state.thumbnail});
 }
 return list;
}
function catalogAds(catalog){
 return catalogRows(catalog.ads).filter(x=>x&&['home','catalog','tool'].includes(x.placement)).slice(0,20).map(x=>({id:catalogText(x.id,100),title:catalogText(x.title,120),body:catalogText(x.body),url:catalogSafeMedia(x.url),placement:x.placement}));
}
function catalogServices(catalog){
 const seen=new Set();return catalogRows(catalog.services).filter(s=>s&&catalogValidId(s.id)&&s.status!=='hidden'&&catalogText(s.name)&&!seen.has(s.id)&&(seen.add(s.id),true)).map(s=>({id:s.id,name:catalogText(s.name,120),description:catalogText(s.description),category:s.category==='creative'?'creative':'technology'}));
}
function catalogReelHref(value){
 if(typeof value!=='string'||value.length>2048||/[\s\\]/.test(value))return null;
 if(/^(?:tools\/)?reel\/(?:[a-z0-9_-]+\/)*[a-z0-9_-]+\.html$/i.test(value))return 'https://www.softqira.com/'+(value.startsWith('reel/')?'tools/':'')+value;
 try{const u=new URL(value);return u.protocol==='https:'&&!u.username&&!u.password?u.href:null}catch{return null}
}
function catalogReels(catalog){
 const seen=new Set(),items=[];for(const r of catalogRows(catalog.reels)){
  if(!r||!catalogValidId(r.id)||seen.has(r.id)||!catalogText(r.name)||r.status==='hidden'||r.status==='locked')continue;
  const href=catalogReelHref(r.path);if(!href)continue;
  seen.add(r.id);items.push({id:r.id,name:catalogText(r.name,120),description:catalogText(r.description)||'Customisable video template',thumbnail:catalogSafeMedia(r.thumbnail),href});
 }return items;
}
const catalogAvailable=i=>i?.status==='Available'||i?.status==='Live';
const catalogFeaturedIds=['qrcode','hisab','reel','games-city-driver'];
export function cataloguePage({catalog,apps,hosted,categories},options={}){
 const ranking=globalThis.SoftqiraSearch;
 if(!ranking)throw Error('Search ranking unavailable');
 const view=options.view||'search',q=catalogText(options.q,160).trim(),queryCategory=catalogText(options.category,100);
 const baseTools=catalogTools(catalog,hosted),baseApps=catalogApps(catalog,apps),index=()=>{
  const all=ranking.buildIndex({...catalog,tools:baseTools},apps,[],categories);
  if(baseTools.some(t=>t.id==='reel'&&t.status==='open'))for(const r of catalogReels(catalog))all.push({id:'reel-'+r.id,name:r.name,description:r.description,category:'Video & creative',keywords:'reel video intro template',kind:'Reel template',status:'',href:'/tools/reel/?q='+encodeURIComponent(r.name)});
  return all;
 };
 if(view==='ads')return {ads:catalogAds(catalog).filter(x=>x.placement==='tool')};
 if(view==='featured'){
  const all=index().filter(i=>catalogAvailable(i)&&['Tool','Web app','Game','Item'].includes(i.kind));
  const wanted=new Set([...catalogFeaturedIds,...(catalogValidId(options.preferred)?[options.preferred]:[])]);
  const chosen=all.filter(a=>wanted.has(a.id)).slice(0,wanted.size);
  if(!chosen.length&&all.length)chosen.push(all[0]);
  return {items:chosen,page:1,total:chosen.length,pages:1,pageSize:chosen.length};
 }
 let items=view==='tools'?ranking.combinePdfTools(baseTools):view==='apps'?baseApps:['services','service-options'].includes(view)?catalogServices(catalog):view==='reels'?catalogReels(catalog):index();
 const filters=view==='tools'||view==='apps'?[...new Set(items.map(x=>x.category))].filter(Boolean).sort((a,b)=>a.localeCompare(b)):[];
 if(queryCategory&&view!=='search')items=items.filter(x=>x.category===queryCategory);
 if(Array.isArray(options.favorites)&&['tools','apps'].includes(view)){
  const favorites=new Set(options.favorites.filter(catalogValidId));items=items.filter(x=>favorites.has(x.id||x.slug)||x.pdfModes?.some(m=>favorites.has(m.id)));
 }
 if(view==='tools'){
  items=items.filter(x=>ranking.matches(x,q)).sort((a,b)=>(q?ranking.score(b,q)-ranking.score(a,q):0)||Number(b.featured)-Number(a.featured)||a.name.localeCompare(b.name));
  items=items.map(raw=>{
   const t=ranking.selectPdfMode(raw,q),favorites=options.favorites||[];
   const favoriteId=raw.pdfModes?.find(m=>favorites.includes(m.id))?.id||raw.id;
   return {...t,href:t.status==='open'?catalogToolPath(t):null,unlockHref:t.status==='locked'&&t.passwordProtected?catalogToolPath(t):null,favoriteId};
  });
 }else if(view==='apps'){
  items=(q?ranking.rank(items,q):items).sort((a,b)=>Number(b.accountMode==='shared')-Number(a.accountMode==='shared'));
 }else if(view==='services'){
  items=items.filter(x=>ranking.matches(x,q)).sort((a,b)=>Number(b.category==='technology')-Number(a.category==='technology'));
 }else if(view==='service-options'){
  items=items.map(s=>({name:s.name}));
 }else if(view==='reels'){
  items=q?ranking.rank(items,q):items;
 }else{
  items=q?ranking.rank(items,q):[];
 }
 const pageSize=view==='search'?8:view==='service-options'?100:6,pages=Math.max(1,Math.ceil(items.length/pageSize)),page=Math.min(pages,Math.max(1,Math.floor(Number(options.page)||1)));
 const result={items:items.slice((page-1)*pageSize,page*pageSize),total:items.length,page,pages,pageSize};
 if(view==='tools'||view==='apps'){result.categories=filters;if(view==='tools'&&page===1)result.ads=catalogAds(catalog);}
 return result;
}
// Explicit public-only recommendation projection. No private fields, previews,
 // locked or hidden listings, password-protected tools, or user data.
export function discoverProducts({catalog,apps,hosted},exclude){
 const a=catalogApps(catalog,apps).filter(x=>x.status==='open'&&!['bloodlink','by-tahira-booking'].includes(x.slug))
  .map(x=>({id:x.slug,name:x.name,category:x.category,href:x.href}));
 const t=catalogTools(catalog,hosted).filter(x=>x.status==='open'&&!x.passwordProtected&&['qrcode','reel'].includes(x.id))
  .map(x=>({id:x.id,name:x.name,category:x.category,href:catalogToolPath(x)}));
 const rank=['links','qrcode','reel','hisab','kamyti','barberz','restaurants','gym','isp','bitepilot','callroom','schools'];
 return [...a,...t].filter(x=>x.id!==exclude&&x.href).sort((x,y)=>(rank.indexOf(x.id)<0?999:rank.indexOf(x.id))-(rank.indexOf(y.id)<0?999:rank.indexOf(y.id))).slice(0,3);
}
const discoveryReply=(body,status=200)=>Response.json(body,{status,headers:{'access-control-allow-origin':'*','cache-control':'no-store','x-content-type-options':'nosniff','x-robots-tag':'noindex, nofollow'}});
const catalogReply=(body,status=200)=>Response.json(body,{status,headers:{'cache-control':'no-store','x-content-type-options':'nosniff','x-robots-tag':'noindex, nofollow'}});
async function catalogRequestBody(request){
 const limit=56000;
 if(Number(request.headers.get('content-length')||0)>limit||!request.body)throw Error('Invalid request body');
 const reader=request.body.getReader(),decoder=new TextDecoder();let total=0,body='';
 try{for(;;){const {value,done}=await reader.read();if(done)break;total+=value.byteLength;if(total>limit)throw Error('Request too large');body+=decoder.decode(value,{stream:true})}body+=decoder.decode();return JSON.parse(body)}finally{try{await reader.cancel()}catch{}}
}
function validateCatalogOptions(value){
 if(!value||typeof value!=='object'||Array.isArray(value)||!['tools','apps','search','featured','services','service-options','reels','ads'].includes(value.view))throw Error('Unknown view');
 if(value.q!==undefined&&(typeof value.q!=='string'||value.q.length>160))throw Error('Invalid query');
 if(value.category!==undefined&&(typeof value.category!=='string'||value.category.length>100))throw Error('Invalid category');
 if(value.page!==undefined&&(!Number.isInteger(value.page)||value.page<1||value.page>1000000))throw Error('Invalid page');
 if(value.favorites!==undefined&&(!['tools','apps'].includes(value.view)||!Array.isArray(value.favorites)||value.favorites.length>500||!value.favorites.every(catalogValidId)))throw Error('Invalid favorites');
 if(value.preferred!==undefined&&!catalogValidId(value.preferred))throw Error('Invalid preferred item');
 return value;
}
export function makePublicCatalog(fetchPublic=fetch){
 // Keep a very short isolate-local snapshot of only the already-public source,
 // to reduce repeated upstream work while someone scrolls/searches rapidly.
 // It is never used for authorisation and is never retained on failure.
 let snapshot=null,expires=0,pending=null;
 async function liveCatalog(){
  if(snapshot&&Date.now()<expires)return snapshot;
  if(pending)return pending;
  pending=(async()=>{
   try{
    const response=await fetchPublic(PUBLIC_CATALOG_ORIGIN+'/api/catalog',{headers:{accept:'application/json'},redirect:'error',signal:AbortSignal.timeout(8000)});
    if(!response.ok)throw Error('Catalogue unavailable');
    const c=await response.json();if(!Array.isArray(c.tools)||!Array.isArray(c.projectStates))throw Error('Malformed public catalogue');
    snapshot=c;expires=Date.now()+3000;return c;
   }catch(e){snapshot=null;expires=0;throw e}finally{pending=null}
  })();
  return pending;
 }
 return async(request,env)=>{
  const url=new URL(request.url);
  if(url.pathname===DISCOVERY_PATH){
   if(request.method!=='GET')return discoveryReply({error:'Method not allowed'},405);
   const exclude=url.searchParams.get('exclude')||'';
   if(exclude&&!catalogValidId(exclude))return discoveryReply({error:'Invalid product'},400);
   try{
    const [catalog,apps,hosted]=await Promise.all([liveCatalog(),directory('/app-directory.json'),directory('/hosted-tool-directory.json')]);
    return discoveryReply({items:discoverProducts({catalog,apps,hosted},exclude)});
   }catch{return discoveryReply({items:[]},503)}
  }
  if(url.pathname!==PUBLIC_CATALOG_PATH)return catalogReply({error:'Not found'},404);
  if(request.method!=='POST')return catalogReply({error:'Method not allowed'},405);
  const origin=request.headers.get('origin');
  if(origin&&origin!==url.origin)return catalogReply({error:'Origin not allowed'},403);
  if(!/^application\/json(?:;|$)/i.test(request.headers.get('content-type')||''))return catalogReply({error:'Expected JSON'},415);
  let options;try{options=validateCatalogOptions(await catalogRequestBody(request))}catch{return catalogReply({error:'Invalid catalogue query'},400)}
  async function directory(p){const r=await env.ASSETS.fetch(new Request(new URL(p,url.origin)));if(!r.ok)throw Error('Directory unavailable');const rows=await r.json();if(!Array.isArray(rows))throw Error('Malformed directory');return rows}
  try{
   if(options.view==='reels'){
    // Template links are disclosed only after the existing tool/page access
    // endpoint verifies the current grant. Never forward account credentials.
    const headers={accept:'application/json'},grant=request.headers.get('x-tool-grant');
    if(/^[a-f0-9]{64}$/.test(grant||''))headers['x-tool-grant']=grant;
    const access=await fetchPublic(PUBLIC_CATALOG_ORIGIN+'/api/tools/reel/access',{headers,redirect:'error',signal:AbortSignal.timeout(8000)});
    if(!access.ok)throw Error('Reel access unavailable');
    if((await access.json()).allowed!==true)return catalogReply({error:'This tool is unavailable or requires its access password.'},403);
   }
   const listApps=['apps','search','featured'].includes(options.view),listTools=['tools','search','featured'].includes(options.view),listCats=['search','featured'].includes(options.view);
   const [catalog,apps,hosted,categories]=await Promise.all([liveCatalog(),listApps?directory('/app-directory.json'):[],listTools?directory('/hosted-tool-directory.json'):[],listCats?directory('/category-registry.json'):[]]);
   return catalogReply(cataloguePage({catalog,apps,hosted,categories},options));
  }catch{return catalogReply({error:'The live catalogue is temporarily unavailable. Please try again.'},503)}
 };
}
