import {createHash,randomBytes} from 'node:crypto';
const HOST='https://accounts.softqira.com',GAMES='https://games.softqira.com';
const APPS=new Map([['https://links.softqira.com','links'],['https://www.softqira.com','main'],['https://softqira.com','main'],['https://admin.softqira.com','admin'],['https://tools.softqira.com','tools'],['https://hisab.softqira.com','hisab'],['https://kamyti.softqira.com','kamyti']]);
const FAVORITE_ORIGINS=new Set(['https://www.softqira.com','https://softqira.com','https://tools.softqira.com']);
const validFavorite=p=>p&&typeof p==='object'&&!Array.isArray(p)&&Object.keys(p).length===3&&Object.keys(p).every(k=>['kind','itemId','saved'].includes(k))&&['app','tool'].includes(p.kind)&&typeof p.itemId==='string'&&/^[a-z0-9](?:[a-z0-9-]{0,98}[a-z0-9])?$/.test(p.itemId)&&typeof p.saved==='boolean';
const COOKIE='__Host-sq-account',hex=/^[a-f0-9]{64}$/,uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const hash=x=>createHash('sha256').update(x).digest('hex');const fresh=()=>randomBytes(32).toString('hex');
function cookie(request){const match=(request.headers.get('cookie')||'').split(/;\s*/).find(x=>x.startsWith(COOKIE+'='));let val=match?.slice(COOKIE.length+1);return hex.test(val||'')?val:null}
function bearer(request){const match=/^Bearer ([^\s]{1,16384})$/.exec(request.headers.get('authorization')||'');return match?.[1]||''}
function parsePhoto(v){if(v===null)return true;if(typeof v!=='string'||v.length>90000||!/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(v))return false;let data=Buffer.from(v.slice(23),'base64');return data.length>=4&&data[0]===255&&data[1]===216&&data[2]===255}
function validPatch(p){return p&&typeof p==='object'&&!Array.isArray(p)&&Object.keys(p).length>0&&Object.keys(p).every(k=>['name','photo'].includes(k))&&(!Object.hasOwn(p,'name')||(typeof p.name==='string'&&p.name.trim().length>=1&&p.name.trim().length<=50))&&(!Object.hasOwn(p,'photo')||parsePhoto(p.photo))}
async function body(req){if(!(req.headers.get('content-type')||'').startsWith('application/json'))throw Error('invalid body');let s=await req.text();if(s.length>100000)throw Error('body too large');return JSON.parse(s)}
const cookieHeader=(value,age)=>`${COOKIE}=${value}; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=${age}`;
export function createAccountApi({store,verify,issuer,usernameLogin}){return async request=>{
 const u=new URL(request.url),path=u.pathname,method=request.method,origin=request.headers.get('origin'),aud=APPS.get(origin),cross=!!aud;
 const headers={'cache-control':'no-store','x-content-type-options':'nosniff','referrer-policy':'no-referrer','vary':'Origin','content-type':'application/json; charset=utf-8'};
 if(cross&&['/api/session','/api/session/proof'].includes(path)){headers['access-control-allow-origin']=origin;headers['access-control-allow-credentials']='true';headers['access-control-allow-methods']='GET, POST, OPTIONS';headers['access-control-allow-headers']='Content-Type';headers.vary='Origin'}
 if(path==='/api/favorites'&&FAVORITE_ORIGINS.has(origin)){headers['access-control-allow-origin']=origin;headers['access-control-allow-credentials']='true';headers['access-control-allow-methods']='GET, PUT, OPTIONS';headers['access-control-allow-headers']='Content-Type'}
 const reply=(status,data,extra={})=>new Response(JSON.stringify(data),{status,headers:{...headers,...extra}});
 const unauthorized=()=>reply(401,{error:'Sign in to your Softqira account.'});const denied=()=>reply(403,{error:'Origin is not allowed.'});
 if(u.origin!==HOST)return denied();
 if(path==='/api/game-profile'){
  if(origin!==GAMES||!['GET','OPTIONS'].includes(method))return denied();
  Object.assign(headers,{'access-control-allow-origin':GAMES,'access-control-allow-credentials':'true','access-control-allow-methods':'GET, OPTIONS'});
  if(method==='OPTIONS')return new Response(null,{status:204,headers});
  const key=cookie(request);try{const session=key?await store.getCookie(hash(key)):null;if(!session)return unauthorized();const p=await store.getGameProfile(session.subject);return p?reply(200,{profile:{name:p.name,photo:p.photo||null}}):unauthorized()}catch{return reply(503,{error:'Account service unavailable. Please try again.'})}
 }
 if(path==='/api/favorites'&&!FAVORITE_ORIGINS.has(origin))return denied();
 if(method==='OPTIONS')return (cross&&['/api/session','/api/session/proof'].includes(path)||path==='/api/favorites'&&FAVORITE_ORIGINS.has(origin))?new Response(null,{status:204,headers}):denied();
 if(origin&&origin!==HOST&&!cross)return denied();
 const key=cookie(request);
 try{
 if(path==='/api/login/username'&&method==='POST'){if(origin!==HOST)return denied();let p;try{p=await body(request)}catch{return reply(401,{error:'Invalid username or password.'})}const result=await usernameLogin?.(p?.username,p?.password);return result?.limited?reply(429,{error:'Too many sign-in requests. Try again shortly.'}):result?.email?reply(200,{email:result.email}):reply(401,{error:'Invalid username or password.'});}
 if(path==='/api/session'&&method==='POST'){
  if(origin!==HOST)return denied();let p;try{p=await body(request)}catch{return reply(400,{error:'Invalid request.'})}
  let verified;try{if(!bearer(request)||!uuid.test(p?.sessionId||''))return unauthorized();verified=await verify(bearer(request));}catch{return unauthorized()}
  if(!uuid.test(verified?.sub||''))return unauthorized();const session=await store.providerSession(p.sessionId,verified.sub);if(!session)return unauthorized();
  const existing=key?await store.getCookie(hash(key)):null;if(existing?.id===session.id&&existing.subject===session.subject)return reply(200,{signedIn:true});
  const value=fresh();if(!await store.setCookie(session,hash(value)))return unauthorized();const age=Math.max(1,Math.min(604800,Math.floor((new Date(session.expiresAt).getTime()-Date.now())/1000)));return reply(200,{signedIn:true},{'set-cookie':cookieHeader(value,age)});
 }
 if(path==='/api/session/introspect'&&method==='POST'){
  if(origin)return denied();const t=bearer(request);if(!hex.test(t))return unauthorized();const grant=await store.getProof(hash(t));return grant?reply(200,{active:true,issuer,subject:grant.subject,audience:grant.audience,sessionId:grant.id,...(grant.audience==='links'?{profile:grant.profile}:{})}):unauthorized();
 }
 if(path==='/api/session/logout'&&method==='POST'){
  if(origin!==HOST)return denied();if(key)await store.revoke(hash(key));return reply(200,{ok:true},{'set-cookie':cookieHeader('',0)});
 }
 const session=key?await store.getCookie(hash(key)):null;
 if(path==='/api/session'&&method==='GET')return reply(200,{signedIn:!!session});
 if(!session)return unauthorized();
 if(path==='/api/favorites'&&method==='GET')return reply(200,{favorites:await store.listFavorites(session.subject)});
 if(path==='/api/favorites'&&method==='PUT'){
  let p;try{p=await body(request)}catch{return reply(400,{error:'Invalid favorite.'})}if(!validFavorite(p))return reply(400,{error:'Invalid favorite.'});
  if(!await store.setFavorite(session.subject,p))return reply(409,{error:'Favorite limit reached. Remove a favorite before adding another.'});return reply(200,{kind:p.kind,itemId:p.itemId,saved:p.saved});
 }
 if(path==='/api/session/proof'&&method==='POST'){
  if(!aud)return denied();const value=fresh();if(!await store.issueProof(session,aud,hash(value)))return reply(429,{error:'Too many session requests. Try again shortly.'});return reply(200,{token:value,expiresIn:900});
 }
 if(path==='/api/profile'&&['GET','PATCH'].includes(method)){
  if(origin&&origin!==HOST)return denied();if(method==='PATCH'){
   if(origin!==HOST)return denied();let p;try{p=await body(request)}catch{return reply(400,{error:'Invalid profile.'})}if(!validPatch(p))return reply(400,{error:'Enter a valid name or JPEG photo.'});if(Object.hasOwn(p,'name'))p.name=p.name.trim();const result=await store.patchProfile(session.subject,p);return result?reply(200,{profile:result}):reply(409,{error:'Link your existing Softqira account before editing.'});
  }
  const profile=await store.getProfile(session.subject);return profile?reply(200,{profile}):unauthorized();
 }
 return reply(404,{error:'Not found.'});
 }catch{return reply(503,{error:'Account service unavailable. Please try again.'})}
}}
