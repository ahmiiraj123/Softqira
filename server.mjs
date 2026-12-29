import {projectAccess,publicAppearance,publicFavicon} from './platform-recovery.mjs';
import {authenticatedUser,profileFor,validateProfile,updateProfile,allowAuthRate,consumeRate,validateBrandPatch} from './platform-security.mjs';
import {enquiryChallenge,allowedEnquiryOrigin,submitEnquiry,listEnquiries,setEnquiryStatus} from './platform-enquiries.mjs';
import {publicAnalyticsConfig,analyticsRange,operationalAnalytics,webAnalytics} from './platform-analytics.mjs';
import {githubPublisherClaims} from './github-publisher.mjs';
import {validateManifest,reelMaker,reelListings} from './deployment/publisher-manifest.mjs';
import {discoverMonorepo,prepareFolderHosting} from './monorepo.mjs';
import {appSlug,provision,cloudflareClient,effectiveDeployment} from './provision.mjs';
import {startAuthorization,finishAuthorization,findLink,issueLinkGrant,consumeLinkGrant,linkVerified} from './identity.mjs';
import { Hono } from 'hono';
import pg from 'pg';
import { randomBytes, createHash, scrypt as scryptCb, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
const db=new pg.Pool({connectionString:process.env.DATABASE_URL,max:3,connectionTimeoutMillis:15000,idleTimeoutMillis:30000});
db.on('error',e=>console.error('Idle database error',e.code||e.name));
const scrypt=promisify(scryptCb), router=new Hono();
const wrap=fn=>fn;
const app={};
for(const method of ['get','post','patch','delete'])app[method]=(path,...handlers)=>router[method](path,async c=>{
 let body={};if(['post','patch','delete'].includes(method)){
 const raw=c.req.raw;const maxBody=(['/api/admin/branding','/api/profile'].includes(new URL(raw.url).pathname)&&raw.method==='PATCH')?180000:24576;const len=Number(raw.headers.get('content-length')||0);if(len>maxBody)return c.json({error:'Request too large'},413);
 try{const reader=raw.body?.getReader();if(reader){let chunks=[],total=0;for(;;){let {done,value}=await reader.read();if(done)break;total+=value.length;if(total>maxBody){await reader.cancel();return c.json({error:'Request too large'},413)}chunks.push(value)}const str=Buffer.concat(chunks).toString('utf8');body=str?JSON.parse(str):{};if(!body||Array.isArray(body)||typeof body!=='object')return c.json({error:'Invalid JSON'},400)}}catch{return c.json({error:'Invalid JSON'},400)}
 }
 const req={body,params:c.req.param(),query:c.req.query(),route:path,get:n=>c.req.header(n)};
 let response,status=200;const res={status(n){status=n;return this},json(x){response=c.json(x,status);return response}};
 let i=0;const chain=path.startsWith('/api/admin')?[requireUser,requireAdmin,...handlers]:handlers;
 async function next(){const h=chain[i++];if(h)await h(req,res,next)}
 await next();return response||c.json({error:'No response'},500);
});
router.use('*',async(c,next)=>{const o=c.req.header('Origin');const allowed=new Set(['https://ahmiiraj123.github.io','https://softqira.pages.dev','https://softqira.com','https://www.softqira.com',process.env.SSO_ORIGIN,process.env.SSO_TOOLS_ORIGIN,process.env.SSO_ADMIN_ORIGIN].filter(Boolean));if(o&&!allowed.has(o))return c.json({error:'Origin not allowed'},403);if(o)c.header('Access-Control-Allow-Origin',o);c.header('Access-Control-Allow-Headers','Content-Type, Authorization, X-Tool-Grant');c.header('Access-Control-Allow-Methods','GET, POST, PATCH, DELETE, OPTIONS');c.header('Cache-Control','no-store');c.header('Vary','Origin');c.header('X-Content-Type-Options','nosniff');if(c.req.method==='OPTIONS')return c.body(null,204);await next()});
router.onError((e,c)=>{if(e.code==='SQ_HASH_BUSY')return c.json({error:'Authentication is busy. Please retry.'},429);console.error('Softqira API',e.code||e.name);return c.json({error:'Request could not be completed. Please try again.'},500)});
const q=(sql,params=[])=>db.query(sql,params);
const hash=s=>createHash('sha256').update(s).digest('hex');
const slug=s=>String(s).toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
const clean=(s,max=180)=>String(s??'').trim().slice(0,max);
const defaultServices=[{"id":"custom-software","name":"Custom software","description":"Software tailored to your operations and workflows.","category":"technology"},{"id":"websites-and-web-apps","name":"Websites and web apps","description":"Responsive websites and powerful browser-based apps.","category":"technology"},{"id":"mobile-apps-pwas","name":"Mobile apps / PWAs","description":"Mobile-first, installable app experiences.","category":"technology"},{"id":"ordering-and-booking-systems","name":"Ordering and booking systems","description":"Customer orders, appointments and live queues.","category":"technology"},{"id":"dashboards-and-admin-panels","name":"Dashboards and admin panels","description":"Role-based controls and actionable business insights.","category":"technology"},{"id":"ai-chatbots-and-automation","name":"AI chatbots and automation","description":"Smarter customer interactions and repetitive-task automation.","category":"technology"},{"id":"e-commerce","name":"E-commerce","description":"Online stores, catalogue and checkout experiences.","category":"technology"},{"id":"crm","name":"CRM","description":"Organise leads, customer profiles and follow-ups.","category":"technology"},{"id":"pos","name":"POS","description":"Streamline checkout and point-of-sale operations.","category":"technology"},{"id":"inventory","name":"Inventory","description":"Manage stock, products and movements.","category":"technology"},{"id":"hr-and-payroll","name":"HR and payroll","description":"Staff records, schedules, attendance and payroll.","category":"technology"},{"id":"api-integrations","name":"API integrations","description":"Connect the platforms your team already uses.","category":"technology"},{"id":"whatsapp-automation","name":"WhatsApp automation","description":"Automate approved customer messaging workflows.","category":"technology"},{"id":"payments","name":"Payments","description":"Integrate secure payment providers.","category":"technology"},{"id":"databases-and-cloud","name":"Databases and cloud","description":"Reliable data models, hosting and cloud services.","category":"technology"},{"id":"support","name":"Support","description":"Maintain, improve and troubleshoot your systems.","category":"technology"},{"id":"graphic-design-branding","name":"Graphic Design & Branding","description":"A coherent visual identity across every customer touchpoint.","category":"creative"},{"id":"logo-and-brand-identity","name":"Logo and brand identity","description":"Distinctive logos and practical brand guidelines.","category":"creative"},{"id":"social-media-design","name":"Social media design","description":"Branded creative for campaigns and social channels.","category":"creative"},{"id":"print-design","name":"Print design","description":"Professional flyers, posters and printed materials.","category":"creative"},{"id":"packaging","name":"Packaging","description":"Packaging that communicates your product's identity.","category":"creative"},{"id":"business-cards","name":"Business cards","description":"Professional, memorable business stationery.","category":"creative"},{"id":"product-photo-editing","name":"Product photo editing","description":"Polished product images and visual presentation.","category":"creative"}];
const defaultBrand={name:'Softqira',tagline:'Make more. Do it simply.',description:'Explore useful web tools from Softqira. Start creating straight away — create an account when you are ready to save.',logo:'',accent:'#72e8ff',secondary:'#9a80ff'};
const projectDescriptions={"bitepilot":"A food delivery app that connects customers, restaurants and riders from menu selection through delivery.","table-thyme":"QR ordering with shared baskets, kitchen updates and digital receipts.","clinic-token-booking":"A digital queue that lets patients book a token and follow their turn.","barberz":"Bookings and walk-ins organised by barber, chair and wait time.","schools-erp":"Admissions, timetables, attendance and fees for school teams.","smartstaff":"Workforce software for scheduling shifts and managing swap requests.","blood-link":"A portal for coordinating donor applications and hospital verification."};
const projects=[
{id:'bitepilot',name:'Bitepilot',stage:'Live pilot demo',url:'https://ahmiiraj123.github.io/Food-delivery/'},
{id:'table-thyme',name:'Table & Thyme',stage:'Live demo',url:'https://ahmiiraj123.github.io/Restaurants/'},
{id:'clinic-token-booking',name:'Clinic token booking',stage:'In development'},
{id:'barberz',name:'Barberz',stage:'In development'},
{id:'schools-erp',name:'Schools ERP',stage:'In development'},
{id:'smartstaff',name:'SmartStaff',stage:'In development'},
{id:'blood-link',name:'Blood Link',stage:'In development'}
];
function decode(s){return s.replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&lt;/g,'<').replace(/&gt;/g,'>')}
let cachedReels=reelListings([]);
let cachedTools=[reelMaker],cacheTime=0,refreshing=null;
async function discover(){
 if(Date.now()-cacheTime<300000)return cachedTools;
 if(refreshing)return refreshing;
 refreshing=(async()=>{try{
 const stored=await q('SELECT manifest,commit_sha FROM sq_verified_publish_manifest WHERE id=1');if(stored.rows[0]){const m=validateManifest(stored.rows[0].manifest,stored.rows[0].commit_sha);cachedTools=m.tools;cachedReels=m.reels;cacheTime=Date.now();return cachedTools;}
 const resp=await fetch('https://api.github.com/repos/ahmiiraj123/Softqira/git/trees/main?recursive=1',{headers:{'User-Agent':'Softqira catalog','Accept':'application/vnd.github+json'},signal:AbortSignal.timeout(7000)});if(!resp.ok)throw Error('GitHub catalog unavailable');
 const tree=await resp.json();cachedReels=reelListings(tree.tree.filter(t=>t.type==='blob').map(t=>t.path));let candidates=tree.tree.filter(t=>t.type==='blob'&&( /^tools\/[a-zA-Z0-9_-]+(?:\.html|\/index\.html)$/.test(t.path))&&!/(?:\/_|\/(?:index|admin|login|settings|portfolio|about|reel)\.html$)/.test(t.path));const byRoute=new Map();for(const t of candidates){const normalized=t.path;if(!byRoute.has(normalized))byRoute.set(normalized,{...t,normalized})}let list=[...byRoute.values()].filter(t=>t.normalized!=='tools/reel/index.html').slice(0,99);
 const extra=await Promise.all(list.map(async t=>{try{const resp=await fetch('https://raw.githubusercontent.com/ahmiiraj123/Softqira/main/'+t.path.split('/').map(encodeURIComponent).join('/'),{signal:AbortSignal.timeout(5000)});if(!resp.ok)return null;const src=(await resp.text()).slice(0,30000);const meta=n=>{const tag=src.match(new RegExp('<meta\\s+[^>]*name=["\\\']'+n+'["\\\'][^>]*>','i'))?.[0];return tag?.match(/content=["']([^"']*)["']/i)?.[1]};if(meta('softqira-tool')==='false')return null;return {id:slug(t.normalized.replace(/^tools\//,'').replace(/\/index\.html$|\.html$/,'')),name:decode(src.match(/<title[^>]*>([^<]+)<\/title>/i)?.[1]||t.path.split('/').pop().replace('.html','')),description:decode(meta('description')||'Explore this Softqira tool.'),category:decode(meta('tool-category')||'Utilities'),path:t.normalized,git:'https://github.com/ahmiiraj123/Softqira/edit/main/'+t.path.split('/').map(encodeURIComponent).join('/')} }catch{return null}}));
 cachedTools=[reelMaker,...extra.filter(Boolean)];await q('insert into sq_catalog_cache(id,tools) values(1,$1::jsonb) on conflict(id) do update set tools=excluded.tools',[JSON.stringify(cachedTools)]);
 }catch{let r=await q('select tools from sq_catalog_cache where id=1');if(r.rows[0]?.tools?.length)cachedTools=r.rows[0].tools}
 cacheTime=Date.now();return cachedTools})().finally(()=>refreshing=null);
 return refreshing;
}
async function brand(){return {...defaultBrand,...((await q("select data from sq_cms where kind='branding' and id='main'")).rows[0]?.data||{})}}
async function catalog(){let [rows,custom,discovered]=await Promise.all([q('select * from sq_items'),q("select kind,id,data,deleted from sq_cms where kind<>'branding'"),discover()]);const map=new Map(rows.rows.map(r=>[r.id,r]));let apply=(base,kind)=>{let m=new Map(base.map(x=>[x.id,x]));for(let r of custom.rows.filter(x=>x.kind===kind)){if(r.deleted)m.delete(r.id);else m.set(r.id,{...m.get(r.id),...r.data,id:r.id})}return [...m.values()]};let merge=(o,type)=>{let r=map.get(type+':'+o.id);return {...o,status:r?.status||'open',passwordProtected:!!r?.password_hash,featured:!!r?.featured,thumbnail:r?.thumbnail??o.thumbnail??'',name:r?.name||o.name,description:r?.description||o.description,category:r?.category||o.category}};return {tools:apply(discovered,'tool').map(t=>merge(t,'tool')),projects:apply(projects.map(p=>({...p,description:projectDescriptions[p.id]||''})),'project').map(t=>merge(t,'project')),services:apply(defaultServices,'service'),reels:apply(cachedReels,'reel').map(t=>({...t,thumbnail:map.get('reel:'+t.id)?.thumbnail??t.thumbnail??''})),branding:await brand()}}
async function item(id){return (await catalog()).tools.find(t=>t.id===id)}
const publicUser=u=>({id:u.id,email:u.email,name:u.name,role:u.role});
const credentials=req=>({email:clean(req.body.email,254).toLowerCase(),password:String(req.body.password??''),name:clean(req.body.name,80)});
const rate=async(req,res,next)=>{if(!await allowAuthRate(q,req.route,req.body))return res.status(429).json({error:'Too many attempts. Try again later.'});return next()};
const centralOnly=(req,res,next)=>process.env.SSO_ENABLED==='true'?res.status(409).json({error:'Use your Softqira Account to sign in.',code:'USE_ACCOUNTS'}):next();
function token(req){return /^Bearer ([a-f0-9]{64})$/.exec(req.get('authorization')||'')?.[1]}
async function user(req){return authenticatedUser(q,token(req),process.env.SSO_ENABLED==='true')}
const requireUser=wrap(async(req,res,next)=>{req.user=await user(req);if(!req.user)return res.status(401).json({error:'Please sign in.'});return next()});
const requireAdmin=(req,res,next)=>req.user.role==='admin'?next():res.status(403).json({error:'Administrator access required.'});
async function session(u,res){let t=randomBytes(32).toString('hex');await q("insert into sq_sessions(token_hash,user_id,expires_at) values($1,$2,now()+interval '24 hours')",[hash(t),u.id]);res.json({token:t,user:publicUser(u)})}
let activeHashes=0;
async function pass(p,salt){if(activeHashes>=2)throw Object.assign(Error('Authentication is busy.'),{code:'SQ_HASH_BUSY'});activeHashes++;try{return (await scrypt(p,salt,64,{N:32768,r:8,p:1,maxmem:64*1024*1024})).toString('hex')}finally{activeHashes--}}


const cfgSso=(origin)=>({issuer:process.env.SSO_ISSUER,clientId:process.env.SSO_CLIENT_ID,resource:process.env.SSO_RESOURCE,redirectUri:origin===process.env.SSO_ADMIN_ORIGIN?process.env.SSO_ADMIN_REDIRECT_URI:origin===process.env.SSO_TOOLS_ORIGIN?process.env.SSO_TOOLS_REDIRECT_URI:process.env.SSO_REDIRECT_URI,jwksUrl:process.env.SSO_ISSUER+'/.well-known/jwks.json'});
async function ssoSession(u,res){if(process.env.SSO_ENABLED==='true')return res.json({central:true,user:publicUser(u)});const t=randomBytes(32).toString('hex');await q("INSERT INTO sq_sessions(token_hash,user_id,expires_at,auth_kind,auth_at) VALUES($1,$2,now()+interval '1 hour','central',now())",[hash(t),u.id]);return res.json({token:t,user:publicUser(u)})}
for(const path of ['start','finish','link','create'])app.post('/api/auth/softqira/'+path,rate,wrap(async(req,res)=>{
 if(process.env.SSO_ENABLED!=='true'||![process.env.SSO_ORIGIN,process.env.SSO_TOOLS_ORIGIN,process.env.SSO_ADMIN_ORIGIN].filter(Boolean).includes(req.get('origin')))return res.status(403).json({error:'Softqira central sign-in not available for this address.'});
 const b=req.body,cfg=cfgSso(req.get('origin'));
 try{
  if(path==='start')return res.json(await startAuthorization(db,cfg,b.binding));
  if(path==='finish'){
   const identity=await finishAuthorization(db,cfg,{state:b.state,binding:b.binding,code:b.code});
   const id=await findLink(db,identity);
   if(!id)return res.json({linkRequired:true,grant:await issueLinkGrant(db,identity,b.binding)});
   const u=(await q("SELECT * FROM sq_users WHERE id=$1 AND NOT banned",[id])).rows[0];
   if(!u)return res.status(403).json({error:'Account unavailable.'});
   return ssoSession(u,res);
  }
  if(path==='link'){
   const {email,password}=credentials(req);if(!email||!password||password.length>128)return res.status(400).json({error:'Enter your existing Softqira credentials.'});
   const u=(await q("SELECT * FROM sq_users WHERE email=$1",[email])).rows[0];
   const [salt,stored]=(u?.password_hash||'00000000000000000000000000000000:'+('0'.repeat(128))).split(':');
   const computed=await pass(password,salt);
   if(!u||u.banned||!timingSafeEqual(Buffer.from(stored,'hex'),Buffer.from(computed,'hex')))return res.status(401).json({error:'Invalid existing account.'});
   const identity=await consumeLinkGrant(db,b.grant,b.binding);
   await linkVerified(db,identity,{localId:u.id,freshPasswordProof:true});
   return ssoSession(u,res);
  }
  const name=clean(b.name,80);if(!name)return res.status(400).json({error:'Enter your name.'});
  return await (async()=>{
   const c=await db.connect();
   try{await c.query('BEGIN');
    const identity=await consumeLinkGrant(c,b.grant,b.binding);
    if(identity.email===process.env.OWNER_EMAIL|| (await c.query("SELECT 1 FROM sq_invites WHERE email=$1 AND NOT used AND expires_at>now()",[identity.email])).rowCount){await c.query('ROLLBACK');return res.status(403).json({error:'Use your private setup link or link your existing account.'})}
    const ph=randomBytes(16).toString('hex')+':'+randomBytes(64).toString('hex');
    const u=(await c.query("INSERT INTO sq_users(email,name,password_hash,role) VALUES($1,$2,$3,'user') ON CONFLICT(email) DO NOTHING RETURNING *",[identity.email,name,ph])).rows[0];
    if(!u){await c.query('ROLLBACK');return res.status(409).json({error:'Account already exists. Link it with your existing password.'})}
    await linkVerified(c,identity,{localId:u.id,freshPasswordProof:true});
    await c.query('COMMIT');return ssoSession(u,res);
   }catch(e){await c.query('ROLLBACK').catch(()=>{});throw e}finally{c.release()}
  })();
 }catch(e){if(e.code==='23505'||/already linked|duplicate|unique/i.test(e.message||''))return res.status(409).json({error:'This account is already linked. Sign in with the linked account.'});console.error('Central sign-in rejected',e.code||e.name);return res.status(400).json({error:'Softqira sign-in failed or expired. Please start again.'})}
}));

app.get('/healthz',wrap(async(_,res)=>{await q('select 1');res.json({ok:true})}));
app.post('/api/auth/signup',centralOnly,rate,wrap(async(req,res)=>{let {email,password,name}=credentials(req);if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)||password.length<10||password.length>128||!name)return res.status(400).json({error:'Enter a name, valid email and a password of 10–128 characters.'});if(email===process.env.OWNER_EMAIL||(await q('select 1 from sq_invites where email=$1 and not used and expires_at>now()',[email])).rowCount)return res.status(403).json({error:'Use your private account setup link.'});let salt=randomBytes(16).toString('hex');let ph=salt+':'+await pass(password,salt);let u=(await q('insert into sq_users(email,name,password_hash) values($1,$2,$3) on conflict(email) do nothing returning *',[email,name,ph])).rows[0];if(!u)return res.status(409).json({error:'Unable to register. Try signing in.'});await session(u,res)}));
app.post('/api/auth/claim',centralOnly,rate,wrap(async(req,res)=>{let {email,password,name}=credentials(req),claim=String(req.body.claim||'');if(email!==process.env.OWNER_EMAIL||!process.env.OWNER_CLAIM_HASH||Date.now()>Number(process.env.OWNER_CLAIM_EXP)||claim.length!==64||!timingSafeEqual(Buffer.from(hash(claim),'hex'),Buffer.from(process.env.OWNER_CLAIM_HASH,'hex')))return res.status(403).json({error:'Invalid or expired owner setup link.'});if(!name||password.length<10||password.length>128)return res.status(400).json({error:'Enter a name and password of 10–128 characters.'});let salt=randomBytes(16).toString('hex'),ph=salt+':'+await pass(password,salt);let u=(await q("insert into sq_users(email,name,password_hash,role) values($1,$2,$3,'admin') on conflict(email) do nothing returning *",[email,name,ph])).rows[0];if(!u)return res.status(409).json({error:'Owner already registered. Please sign in.'});await session(u,res)}));
app.post('/api/auth/login',centralOnly,rate,wrap(async(req,res)=>{let {email,password}=credentials(req);if(password.length>128)return res.status(400).json({error:'Invalid credentials.'});let u=(await q('select * from sq_users where email=$1',[email])).rows[0];let [salt,stored]=(u?.password_hash||'00000000000000000000000000000000:'+('0'.repeat(128))).split(':');let computed=await pass(password,salt);if(!u||u.banned||!timingSafeEqual(Buffer.from(stored,'hex'),Buffer.from(computed,'hex')))return res.status(401).json({error:'Invalid credentials or unavailable account.'});await session(u,res)}));
app.post('/api/auth/logout',wrap(async(req,res)=>{let t=token(req);if(t)await q('delete from sq_sessions where token_hash=$1',[hash(t)]);res.json({ok:true})}));
app.get('/api/me',requireUser,(req,res)=>res.json({user:publicUser(req.user)}));
app.get('/api/profile',requireUser,wrap(async(req,res)=>{const profile=await profileFor(q,req.user.id);return profile?res.json({profile}):res.status(401).json({error:'Profile unavailable.'})}));
app.patch('/api/profile',requireUser,wrap(async(req,res)=>{let patch;try{patch=validateProfile(req.body)}catch(e){return res.status(400).json({error:e.message})}const profile=await updateProfile(db,req.user,patch);return profile?res.json({profile}):res.status(409).json({error:'Use your linked Softqira Account to update your profile.'})}));

app.get('/api/catalog',wrap(async(_,res)=>{let c=await catalog(),ads=(await q('select id,title,body,url,placement from sq_ads where active order by created_at desc limit 20')).rows;res.json({tools:c.tools.filter(t=>t.status!=='hidden'),projects:c.projects.filter(t=>t.status!=='hidden').map(t=>({...t,url:t.status==='open'?t.url:undefined})),projectStates:c.projects.filter(t=>typeof t.url==='string'&&/^https:\/\/[a-z0-9-]+\.softqira\.com\/?$/.test(t.url)).map(t=>({url:t.url,status:t.status,stage:t.stage,thumbnail:t.thumbnail})),ads,reels:c.reels,services:c.services,branding:c.branding})}));
app.get('/api/tools/:id',wrap(async(req,res)=>{let t=await item(req.params.id);if(!t||t.status==='hidden')return res.status(404).json({error:'This tool is unavailable.'});res.json(t)}));
app.post('/api/tools/:id/save',requireUser,wrap(async(req,res)=>{let t=await item(req.params.id);if(!t||!(await toolAllowed(req,t)))return res.status(403).json({error:'This tool is unavailable or requires a valid access password.'});let s=(await q('insert into sq_saves(user_id,tool_id) values($1,$2) returning id,created_at',[req.user.id,t.id])).rows[0];res.json({allowed:true,id:s.id})}));
app.get('/api/enquiries/challenge',wrap(async(req,res)=>{const origin=req.get('origin');if(origin&&!allowedEnquiryOrigin(origin))return res.status(403).json({error:'Use the official Softqira website.'});const config=enquiryChallenge();return config?res.json(config):res.status(503).json({error:'Security check unavailable.'})}));
app.post('/api/enquiries',wrap(async(req,res)=>{const r=await submitEnquiry(q,req.body,req.get('origin'));return res.status(r.status).json(r.body)}));
app.get('/api/admin/enquiries',wrap(async(req,res)=>{const r=await listEnquiries(q,req.query);return res.status(r.status).json(r.body)}));
app.patch('/api/admin/enquiries/:id',wrap(async(req,res)=>{const r=await setEnquiryStatus(q,req.params.id,req.body);if(r.status===200)await audit(req.user.id,'Update enquiry status',req.params.id);return res.status(r.status).json(r.body)}));
app.get('/api/analytics/config',wrap(async(req,res)=>{const origin=req.get('origin');if(origin&&origin!=='https://www.softqira.com')return res.status(403).json({error:'Origin not allowed'});return res.json(publicAnalyticsConfig(process.env,{gpc:req.get('sec-gpc')==='1',dnt:req.get('dnt')==='1'}))}));
app.get('/api/admin/analytics/:days',wrap(async(req,res)=>{const range=analyticsRange(req.params.days);if(!range)return res.status(400).json({error:'Select 7 or 30 days.'});if(!await consumeRate(q,'analytics:admin',req.user.id,'minute',10))return res.status(429).json({error:'Please wait before refreshing.'});const [operations,web]=await Promise.all([operationalAnalytics(q,range),webAnalytics(range)]);return res.json({range,operations,web})}));
app.get('/api/history',requireUser,wrap(async(req,res)=>res.json({saves:(await q('select tool_id,created_at from sq_saves where user_id=$1 order by created_at desc limit 100',[req.user.id])).rows})));

const audit=(actor,action,target)=>q('insert into sq_audit(actor,action,target) values($1,$2,$3)',[actor,action,target]);
app.get('/api/admin',wrap(async(_,res)=>{let c=await catalog();let [users,ads,counts,audits]=await Promise.all([q('select id,email,name,role,banned,created_at from sq_users order by created_at desc limit 200'),q('select * from sq_ads order by created_at desc'),q('select tool_id,count(*)::int as saves from sq_saves group by tool_id'),q('select action,target,created_at from sq_audit order by id desc limit 50')]);res.json({...c,users:users.rows,ads:ads.rows,counts:counts.rows,audit:audits.rows,pages:(await q('select * from sq_pages')).rows,adCodes:(await q('select * from sq_ad_codes order by created_at desc')).rows,reels:c.reels,branding:c.branding,services:c.services,invites:(await q("select id,email,name,role,expires_at,used from sq_invites order by created_at desc limit 100")).rows,ownerEmail:process.env.OWNER_EMAIL})}));
app.patch('/api/admin/items/:type/:id',wrap(async(req,res)=>{let c=await catalog(),type=req.params.type;if(!['tool','project'].includes(type)||!(type==='tool'?c.tools:c.projects).some(t=>t.id===req.params.id))return res.status(404).json({error:'Unknown item.'});let {status,featured}=req.body;if(!['open','locked','hidden'].includes(status))return res.status(400).json({error:'Invalid status.'});let id=type+':'+req.params.id;let pwd=String(req.body.password||'');if(pwd&& (pwd.length<8||pwd.length>128))return res.status(400).json({error:'Tool password must be 8–128 characters.'});let prior=(await q('select password_hash,thumbnail,name,description,category from sq_items where id=$1',[id])).rows[0];let thumbnail=prior?.thumbnail??null;try{if(Object.hasOwn(req.body,'thumbnail'))thumbnail=cleanThumbnail(req.body.thumbnail)}catch(e){return res.status(400).json({error:e.message})}if(type==='tool'&&status==='locked'&&!pwd&&!prior?.password_hash)return res.status(400).json({error:'Set an access password before locking the tool.'});let ph=prior?.password_hash||null;if(pwd){let salt=randomBytes(16).toString('hex');ph=salt+':'+await pass(pwd,salt)}await q('insert into sq_items(id,status,featured,name,description,category,thumbnail) values($1,$2,$3,$4,$5,$6,$7) on conflict(id) do update set status=excluded.status,featured=excluded.featured,name=excluded.name,description=excluded.description,category=excluded.category,thumbnail=excluded.thumbnail',[id,status,featured===true,prior?.name??null,prior?.description??null,prior?.category??null,thumbnail]);await q('update sq_items set password_hash=$1 where id=$2',[ph,id]);await audit(req.user.id,'Update '+type,id);res.json({ok:true})}));
const safeUrl=s=>{if(!s)return null;try{let u=new URL(s);return ['https:','http:'].includes(u.protocol)&&!u.username&&!u.password?u.href:null}catch{return null}};
app.post('/api/admin/ads',wrap(async(req,res)=>{let title=clean(req.body.title,100),body=clean(req.body.body,400),url=safeUrl(req.body.url),placement=req.body.placement;if(!title||!body||!['home','catalog','tool'].includes(placement)||(req.body.url&&!url))return res.status(400).json({error:'Invalid ad.'});let ad=(await q('insert into sq_ads(title,body,url,placement,active) values($1,$2,$3,$4,$5) returning id',[title,body,url,placement,req.body.active!==false])).rows[0];await audit(req.user.id,'Create ad',ad.id);res.json({ok:true,id:ad.id})}));
app.patch('/api/admin/ads/:id',wrap(async(req,res)=>{let r=await q('update sq_ads set active=$1 where id=$2',[req.body.active===true,req.params.id]);if(!r.rowCount)return res.status(404).json({error:'Not found.'});await audit(req.user.id,'Toggle ad',req.params.id);res.json({ok:true})}));
app.delete('/api/admin/ads/:id',wrap(async(req,res)=>{await q('delete from sq_ads where id=$1',[req.params.id]);await audit(req.user.id,'Remove ad',req.params.id);res.json({ok:true})}));
app.patch('/api/admin/users/:id',wrap(async(req,res)=>{let id=req.params.id;let r=await q("update sq_users set banned=$1 where id=$2 and role='user'",[req.body.banned===true,id]);if(!r.rowCount)return res.status(404).json({error:'User unavailable.'});if(req.body.banned===true)await q('delete from sq_sessions where user_id=$1',[id]);await audit(req.user.id,'Update user',id);res.json({ok:true})}));


const validPage=id=>/^(?:site|home|portfolio|about|services|industries|design|enquire|reel|tool:[a-z0-9-]+|reel:[a-z0-9_-]+)$/.test(id);
async function pageState(id){let rows=(await q("select id,status,message from sq_pages where id in ('site',$1)",[id])).rows;return rows.find(r=>r.id==='site'&&r.status!=='open')||rows.find(r=>r.id===id)||{id,status:'open',message:''}}
async function toolAllowed(req,t){if((await pageState('tool:'+t.id)).status!=='open'||(t.id==='reel'&&(await pageState('reel')).status!=='open'))return false;if(t.status==='open')return true;if(t.status!=='locked')return false;let grant=req.get('x-tool-grant');if(!/^[a-f0-9]{64}$/.test(grant||''))return false;return !!(await q("select 1 from sq_unlocks g join sq_items i on i.id=g.item_id and i.password_hash=g.password_version where g.token_hash=$1 and g.item_id=$2 and g.expires_at>now()",[hash(grant),'tool:'+t.id])).rowCount}
app.get('/api/pages/:id',wrap(async(req,res)=>{let id=req.params.id;if(!validPage(id))return res.status(400).json({error:'Invalid page'});let state=await pageState(id),ads=state.status==='open'?(await q("select id,title,code,height from sq_ad_codes where active and (page=$1 or page='site') order by created_at desc limit 10",[id])).rows:[];res.json({state,ads})}));
app.patch('/api/admin/pages/:id',wrap(async(req,res)=>{let id=req.params.id,{status}=req.body;if(!validPage(id)||!['open','off','maintenance'].includes(status))return res.status(400).json({error:'Invalid page status'});await q("insert into sq_pages(id,status,message) values($1,$2,$3) on conflict(id) do update set status=excluded.status,message=excluded.message",[id,status,clean(req.body.message,250)]);await audit(req.user.id,'Page '+status,id);res.json({ok:true})}));
app.post('/api/tools/:id/unlock',wrap(async(req,res)=>{let id=req.params.id,t=await item(id),password=String(req.body.password||'');if(!t||t.status!=='locked'||!t.passwordProtected||password.length>128)return res.status(403).json({error:'Password access unavailable'});if((await pageState('tool:'+id)).status!=='open')return res.status(403).json({error:'Tool is under maintenance'});if(!await consumeRate(q,'unlock:tool',id,'minute',25))return res.status(429).json({error:'Too many attempts. Retry in a minute.'});let ph=(await q('select password_hash from sq_items where id=$1',['tool:'+id])).rows[0]?.password_hash;if(!ph)return res.status(403).json({error:'Access unavailable'});let [salt,stored]=ph.split(':');if(!timingSafeEqual(Buffer.from(stored,'hex'),Buffer.from(await pass(password,salt),'hex')))return res.status(403).json({error:'Incorrect password'});let grant=randomBytes(32).toString('hex');await q("insert into sq_unlocks(token_hash,item_id,password_version,expires_at) values($1,$2,$3,now()+interval '12 hours')",[hash(grant),'tool:'+id,ph]);res.json({grant})}));
app.get('/api/tools/:id/access',wrap(async(req,res)=>{let t=await item(req.params.id);res.json({allowed:!!t&&await toolAllowed(req,t)})}));
app.post('/api/admin/adcode',wrap(async(req,res)=>{let page=String(req.body.page),code=String(req.body.code||''),title=clean(req.body.title,100),height=Math.min(600,Math.max(80,Number(req.body.height)||180));if(!validPage(page)||!title||!code||code.length>16000)return res.status(400).json({error:'Select page, title and code (max 16000 chars)'});let r=await q('insert into sq_ad_codes(page,title,code,height,active) values($1,$2,$3,$4,$5) returning id',[page,title,code,height,req.body.active!==false]);await audit(req.user.id,'Create ad code',r.rows[0].id);res.json({ok:true})}));
app.patch('/api/admin/adcode/:id',wrap(async(req,res)=>{await q('update sq_ad_codes set active=$1 where id=$2',[req.body.active===true,req.params.id]);await audit(req.user.id,'Ad code status',req.params.id);res.json({ok:true})}));
app.delete('/api/admin/adcode/:id',wrap(async(req,res)=>{await q('delete from sq_ad_codes where id=$1',[req.params.id]);await audit(req.user.id,'Remove ad code',req.params.id);res.json({ok:true})}));
app.delete('/api/admin/users/:id',wrap(async(req,res)=>{let r=await q("delete from sq_users where id=$1 and role='user' returning id",[req.params.id]);if(!r.rowCount)return res.status(404).json({error:'User unavailable or protected administrator'});await audit(req.user.id,'Delete user',req.params.id);res.json({ok:true})}));
app.patch('/api/admin/userprofile/:id',wrap(async(req,res)=>{let name=clean(req.body.name,80);if(!name)return res.status(400).json({error:'Name required'});let r=await q("update sq_users set name=$1 where id=$2 and role='user'",[name,req.params.id]);if(!r.rowCount)return res.status(404).json({error:'User unavailable'});await audit(req.user.id,'Edit user profile',req.params.id);res.json({ok:true})}));


function safeLink(value,kind){let v=String(value||'').trim();if(!v)return '';if(/^https:\/\/[^\s]+$/i.test(v)){let u=new URL(v);if(!u.username&&!u.password)return u.href}if((kind==='tool'||kind==='reel')&&/^(?:tools|reel)\/[a-zA-Z0-9_/-]+\.html$/.test(v)&&!v.includes('..'))return v;throw Error('Use a valid HTTPS link or an existing local HTML path')}
function cmsData(kind,b){let name=clean(b.name,100),description=clean(b.description,1000),category=clean(b.category,80);if(!name)throw Error('Name is required');if(kind==='tool')return {name,description,category:category||'Utilities',path:safeLink(b.path,kind),git:safeLink(b.git,'project')};if(kind==='reel')return {name,description,path:safeLink(b.path,kind),thumbnail:safeLink(b.thumbnail,'project'),git:safeLink(b.git,'project')};if(kind==='project')return {name,description,stage:clean(b.stage,80)||'In development',url:safeLink(b.url,kind),git:safeLink(b.git,'project')};if(kind==='service')return {name,description,category:category==='creative'?'creative':'technology'};throw Error('Invalid content type')}
const kindList={tool:'tools',project:'projects',service:'services',reel:'reels'};
app.post('/api/admin/content/:kind',wrap(async(req,res)=>{let kind=req.params.kind;if(kind!=='service')return res.status(410).json({error:'Publish tools, apps and reels through GitHub.'});try{let data=cmsData(kind,req.body),id=slug((kind==='tool'||kind==='reel')&&data.path&&!data.path.startsWith('https://')?(kind==='tool'?data.path.replace(/^tools\//,'').replace(/\/index\.html$|\.html$/,''):data.path.split('/').pop().replace(/\.html$/,'')):req.body.id||data.name);if(!id||id.length>80||((kind==='tool'||kind==='reel')&&!data.path))return res.status(400).json({error:'A valid ID and HTML path/link are required'});let c=await catalog();if(c[kindList[kind]].some(x=>x.id===id))return res.status(409).json({error:'ID already exists. Edit the existing item instead.'});await q("insert into sq_cms(kind,id,data,deleted) values($1,$2,$3,false) on conflict(kind,id) do update set data=excluded.data,deleted=false",[kind,id,JSON.stringify(data)]);await audit(req.user.id,'Create '+kind,id);res.json({ok:true,id})}catch(e){res.status(400).json({error:e.message})}}));
app.patch('/api/admin/content/:kind/:id',wrap(async(req,res)=>{let {kind,id}=req.params;if(kind!=='service')return res.status(410).json({error:'Publish tools, apps and reels through GitHub.'});try{let c=await catalog();if(!c[kindList[kind]].some(x=>x.id===id))return res.status(404).json({error:'Item not found'});let data=cmsData(kind,req.body);if((kind==='tool'||kind==='reel')&&!data.path)return res.status(400).json({error:'HTML path required'});await q("insert into sq_cms(kind,id,data,deleted) values($1,$2,$3,false) on conflict(kind,id) do update set data=excluded.data,deleted=false",[kind,id,JSON.stringify(data)]);if(kind==='tool'||kind==='project')await q('update sq_items set name=null,description=null,category=null where id=$1',[kind+':'+id]);await audit(req.user.id,'Edit '+kind,id);res.json({ok:true})}catch(e){res.status(400).json({error:e.message})}}));
app.delete('/api/admin/content/:kind/:id',wrap(async(req,res)=>{let {kind,id}=req.params;if(kind!=='service')return res.status(410).json({error:'Publish tools, apps and reels through GitHub.'});await q("insert into sq_cms(kind,id,data,deleted) values($1,$2,'{}',true) on conflict(kind,id) do update set deleted=true",[kind,id]);await audit(req.user.id,'Remove '+kind,id);res.json({ok:true})}));
function cleanThumbnail(v){if(typeof v!=='string'||v.length>2048)throw Error('Use an HTTPS image URL.');return safeLink(v,'project')}
app.patch('/api/admin/reel-settings/:id',wrap(async(req,res)=>{const c=await catalog(),id=req.params.id;if(!c.reels.some(t=>t.id===id))return res.status(404).json({error:'Unknown reel'});try{const thumbnail=cleanThumbnail(req.body.thumbnail);await q("INSERT INTO sq_items(id,status,featured,thumbnail) VALUES($1,'open',false,$2) ON CONFLICT(id) DO UPDATE SET thumbnail=excluded.thumbnail",['reel:'+id,thumbnail]);await audit(req.user.id,'Reel thumbnail',id);return res.json({ok:true})}catch(e){return res.status(400).json({error:e.message})}}));
function brandLogo(value){let v=String(value||'').trim();if(!v.startsWith('data:'))return safeLink(v,'project');const m=/^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(v);if(!m||v.length>112000)throw Error('Upload a PNG, JPEG or WebP image under 80 KB.');const b=Buffer.from(m[2],'base64');if(b.length>80000||b.length<12||b.toString('base64')!==m[2])throw Error('Invalid image data');if(m[1]==='png'&&!b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))||m[1]==='jpeg'&&!(b[0]===255&&b[1]===216&&b[2]===255)||m[1]==='webp'&&!(b.toString('ascii',0,4)==='RIFF'&&b.toString('ascii',8,12)==='WEBP'))throw Error('Invalid image format');return v;}
router.get('/api/project-access/:slug',async c=>{const state=await projectAccess(q,c.req.param('slug'));return c.json({locked:state.locked},state.status)});
router.get('/api/branding/appearance',async c=>c.json(publicAppearance(await brand(),brandLogo)));
router.get('/api/favicon',async c=>c.body(publicFavicon((await brand()).favicon),200,{'content-type':'image/png','cache-control':'no-store','x-content-type-options':'nosniff'}));
app.get('/api/branding',wrap(async(_,res)=>res.json(await brand())));
app.patch('/api/admin/branding',wrap(async(req,res)=>{let data;try{data=validateBrandPatch(req.body,brandLogo)}catch(e){return res.status(400).json({error:e.message})}await q("INSERT INTO sq_cms(kind,id,data,deleted) VALUES('branding','main',$1::jsonb,false) ON CONFLICT(kind,id) DO UPDATE SET data=sq_cms.data||excluded.data,deleted=false",[JSON.stringify(data)]);await audit(req.user.id,'Update branding','main');return res.json({ok:true,branding:await brand()})}));
const isOwner=u=>u?.email===process.env.OWNER_EMAIL;
app.post('/api/admin/invites',wrap(async(req,res)=>{let email=clean(req.body.email,254).toLowerCase(),name=clean(req.body.name,80),role=req.body.role==='admin'?'admin':'user';if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)||!name||email===process.env.OWNER_EMAIL)return res.status(400).json({error:'Valid email and name required'});if(role==='admin'&&!isOwner(req.user))return res.status(403).json({error:'Only the owner can assign administrator roles'});if((await q('select 1 from sq_users where email=$1',[email])).rowCount)return res.status(409).json({error:'User already exists'});let secret=randomBytes(32).toString('hex');await q('insert into sq_invites(email,name,role,token_hash,expires_at) values($1,$2,$3,$4,now()+interval \'48 hours\')',[email,name,role,hash(secret)]);await audit(req.user.id,'Invite '+role,email);res.json({link:'https://ahmiiraj123.github.io/Softqira/index.html#invite='+secret})}));
app.post('/api/auth/invite',centralOnly,rate,wrap(async(req,res)=>{let {email,password}=credentials(req),secret=String(req.body.claim||'');if(secret.length!==64||password.length<10||password.length>128)return res.status(400).json({error:'Invalid invite or password'});let salt=randomBytes(16).toString('hex'),ph=salt+':'+await pass(password,salt);let r=await q("with valid as (update sq_invites set used=true where token_hash=$1 and email=$2 and not used and expires_at>now() returning email,name,role) insert into sq_users(email,name,password_hash,role) select email,name,$3,role from valid on conflict(email) do nothing returning *",[hash(secret),email,ph]);if(!r.rowCount)return res.status(403).json({error:'Invite invalid, expired or already used'});await session(r.rows[0],res)}));
app.patch('/api/admin/roles/:id',wrap(async(req,res)=>{if(!isOwner(req.user))return res.status(403).json({error:'Only the owner can change roles'});let role=req.body.role;if(!['user','admin'].includes(role))return res.status(400).json({error:'Invalid role'});let r=await q('update sq_users set role=$1 where id=$2 and email<>$3 returning id',[role,req.params.id,process.env.OWNER_EMAIL]);if(!r.rowCount)return res.status(403).json({error:'Owner role is protected'});await audit(req.user.id,'Change role',req.params.id);res.json({ok:true})}));
app.patch('/api/admin/invites/:id',wrap(async(req,res)=>{if(!isOwner(req.user)){let i=await q('select role from sq_invites where id=$1',[req.params.id]);if(i.rows[0]?.role==='admin')return res.status(403).json({error:'Owner only'})}await q('update sq_invites set used=true where id=$1',[req.params.id]);await audit(req.user.id,'Revoke invite',req.params.id);res.json({ok:true})}));

router.get('/',c=>c.json({service:'Softqira',ok:true}));
router.notFound(c=>c.json({error:'Not found'},404));
const cfConfig=()=>({account:process.env.SQ_CF_ACCOUNT,zone:process.env.SQ_CF_ZONE,owner:'ahmiiraj123'});
const cfReady=()=>Boolean(process.env.SQ_CF_TOKEN&&/^[a-f0-9]{32}$/.test(process.env.SQ_CF_ACCOUNT||'')&&/^[a-f0-9]{32}$/.test(process.env.SQ_CF_ZONE||''));
async function ownerFresh(req,res){
 if(!isOwner(req.user)||req.get('origin')!==process.env.SSO_ADMIN_ORIGIN){res.status(403).json({error:'Owner access from the central admin portal is required.'});return false}
 const t=token(req);if(!t||(await q("SELECT 1 FROM sq_sessions WHERE token_hash=$1 AND auth_kind='central' AND auth_at>now()-interval '15 minutes' AND expires_at>now()",[hash(t)])).rowCount!==1){res.status(403).json({error:'For domain changes, sign out and sign in again with your verified Softqira Account.'});return false}
 return true;
}
app.get('/api/admin/hosting',wrap(async(req,res)=>{
 const jobs=(await q("SELECT slug,project,name,description,domain,status,error,updated_at,repo FROM sq_app_deployments WHERE repo='Softqira' ORDER BY created_at DESC LIMIT 100")).rows;
 let hosting=[],zoneStatus='not configured',message='Cloudflare service access not configured.';
 if(cfReady()){
  try{
   const api=cloudflareClient(process.env.SQ_CF_TOKEN),cfg=cfConfig(),[zone,pages]=await Promise.all([api('GET','/zones/'+cfg.zone),api('GET','/accounts/'+cfg.account+'/pages/projects')]);
   zoneStatus=zone.status;hosting=(Array.isArray(pages)?pages:[]).filter(p=>p.source?.config?.owner===cfg.owner).map(p=>({name:p.name,repository:p.source.config.repo_name,subdomain:p.subdomain,domains:Array.isArray(p.domains)?p.domains.filter(v=>typeof v==='string'):[],status:p.latest_deployment?.is_skipped?'skipped':p.latest_deployment?.latest_stage?.status||'not deployed',liveStatus:effectiveDeployment(p)?.latest_stage?.status||'not deployed'}));message=zoneStatus==='active'?'DNS ready. Automatic GitHub folder publishing is enabled.':'DNS activation pending.';
  }catch(e){zoneStatus='unavailable';message='Cloudflare could not be reached. Existing sites were not changed.';}
 }
 res.json({jobs,hosting,zoneStatus,configured:cfReady(),owner:isOwner(req.user),message});
}));
async function runDomainJob(slug,actor){
 const claim=(await q("UPDATE sq_app_deployments SET lock_until=now()+interval '3 minutes' WHERE slug=$1 AND repo='Softqira' AND status<>'active' AND (lock_until IS NULL OR lock_until<now()) RETURNING *",[slug])).rows[0];
 if(!claim)return (await q('SELECT slug,project,name,description,domain,status,error,updated_at,repo FROM sq_app_deployments WHERE slug=$1',[slug])).rows[0];
 try{
  if(!cfReady())throw Error('Cloudflare service access not configured.');
  const api=cloudflareClient(process.env.SQ_CF_TOKEN);if(claim.repo==='Softqira'){const zone=await api('GET','/zones/'+cfConfig().zone);if(zone.name!=='softqira.com'||zone.status!=='active')throw Error('Cloudflare DNS is not active yet.');const h=await prepareFolderHosting(cfConfig(),claim,api);if(h.status!=='ready'){await q("UPDATE sq_app_deployments SET status='pending',error='Hosting build in progress.',lock_until=NULL,updated_at=now() WHERE slug=$1",[slug]);return (await q('SELECT slug,project,name,description,domain,status,error,updated_at,repo FROM sq_app_deployments WHERE slug=$1',[slug])).rows[0]}}
  const result=await provision(cfConfig(),{slug:claim.slug,project:claim.project,repo:claim.repo},api);
  if(result.status==='active'){
   const check=await fetch('https://'+result.domain+'/',{method:'GET',redirect:'manual',signal:AbortSignal.timeout(12000)});if(check.status>=400)throw Error('HTTPS endpoint not ready; retry after certificate and app are ready.');
   const c=await db.connect();try{await c.query('BEGIN');
    const inserted=await c.query("INSERT INTO sq_cms(kind,id,data,deleted) VALUES('project',$1,$2::jsonb,false) ON CONFLICT(kind,id) DO NOTHING",[claim.slug,JSON.stringify({name:claim.name,description:claim.description,stage:'Live',url:'https://'+claim.domain+'/'})]);
    if(!inserted.rowCount)throw Error('Portfolio listing already exists; no listing was overwritten.');
    await c.query("UPDATE sq_app_deployments SET status='active',error=NULL,lock_until=NULL,updated_at=now() WHERE slug=$1",[slug]);
    await c.query("INSERT INTO sq_audit(actor,action,target) VALUES($1,'Publish app domain',$2)",[actor,claim.domain]);await c.query('COMMIT');
   }catch(e){await c.query('ROLLBACK').catch(()=>{});throw e}finally{c.release()}
  }else await q("UPDATE sq_app_deployments SET status='pending',error=NULL,lock_until=NULL,updated_at=now() WHERE slug=$1",[slug]);
 }catch(e){console.error('Domain job pending',e.code||e.name);await q("UPDATE sq_app_deployments SET status='blocked',error=$2,lock_until=NULL,updated_at=now() WHERE slug=$1",[slug,String(e.message||'Provisioning could not be verified.').slice(0,180)]);}
 return (await q('SELECT slug,project,name,description,domain,status,error,updated_at,repo FROM sq_app_deployments WHERE slug=$1',[slug])).rows[0];
}
const githubOnly=wrap(async(_req,res)=>res.status(410).json({error:'Manual publishing is disabled. Commit a website folder to GitHub main.'}));
app.get('/api/admin/hosting/repositories',githubOnly);
app.post('/api/admin/hosting',githubOnly);
app.post('/api/admin/hosting/:slug/retry',githubOnly);

async function queueFolderJobs(){
 if(process.env.SQ_AUTO_FOLDERS!=='true'||!cfReady())return {queued:0,disabled:true};
 const owners=(await q("SELECT u.id FROM sq_users u JOIN softqira_sso.profiles p ON p.user_id=u.id JOIN neon_auth.\"user\" n ON n.id::text=u.id::text WHERE u.role='admin' AND NOT u.banned AND u.email=$1 AND n.\"emailVerified\"=true",[process.env.OWNER_EMAIL||''])).rows;
 if(owners.length!==1)throw Error('Verified platform owner not found.');
 const source=(await q('SELECT manifest,commit_sha FROM sq_verified_publish_manifest WHERE id=1')).rows[0];
 const owner=owners[0].id,folders=source?validateManifest(source.manifest,source.commit_sha).folders:await discoverMonorepo(),api=cloudflareClient(process.env.SQ_CF_TOKEN),zone=await api('GET','/zones/'+cfConfig().zone);
 if(zone.name!=='softqira.com'||zone.status!=='active')return {queued:0,blocked:'DNS zone inactive'};
 let count=0;
 for(const slug of folders){if(count>=3)break;if((await q("SELECT 1 FROM sq_app_deployments WHERE slug=$1 UNION ALL SELECT 1 FROM sq_cms WHERE kind='project' AND id=$1",[slug])).rowCount)continue;
 const domain=slug+'.softqira.com',records=await api('GET','/zones/'+cfConfig().zone+'/dns_records?name='+encodeURIComponent(domain));
 if(!Array.isArray(records)||records.length!==0)continue;
 const row=await q("INSERT INTO sq_app_deployments(slug,project,name,description,domain,created_by,repo) VALUES($1,$2,$3,$4,$5,$6,'Softqira') ON CONFLICT DO NOTHING RETURNING slug",[slug,'sq-'+slug,slug.split('-').map(x=>x[0].toUpperCase()+x.slice(1)).join(' '),'Published from the Softqira monorepo.',domain,owner]);
 if(row.rowCount){count++;await audit(owner,'Automatic folder launch requested',domain);}
 }return {queued:count,scanned:folders.length,source:source?'github-signed-manifest':'public-github-fallback'};
}
app.post('/api/admin/hosting/scan-folders',githubOnly);

async function reconcileHosting(c){
 console.log('Softqira hosting reconciliation authorized');
 if(!cfReady())return c.json({ok:true,processed:0,remaining:0});
 let scan={queued:0};try{scan=await queueFolderJobs();console.log('Softqira folder scan completed',JSON.stringify(scan))}catch(e){console.warn('Softqira folder scan unavailable',String(e.message||'').slice(0,120))}
 const batch=(await q("SELECT j.slug,j.created_by FROM sq_app_deployments j JOIN sq_users u ON u.id=j.created_by WHERE j.repo='Softqira' AND j.status='pending' AND j.created_at>now()-interval '48 hours' AND (j.lock_until IS NULL OR j.lock_until<now()) AND u.role='admin' AND NOT u.banned AND u.email=$1 ORDER BY j.updated_at LIMIT 3",[process.env.OWNER_EMAIL||''])).rows;
 let processed=0;for(const j of batch){await runDomainJob(j.slug,j.created_by);processed++;}
 const remaining=Number((await q("SELECT count(*) AS n FROM sq_app_deployments WHERE repo='Softqira' AND status='pending' AND created_at>now()-interval '48 hours'")).rows[0].n);
 return c.json({ok:true,processed,foldersQueued:scan.queued,remaining});
}
router.post('/internal/hosting-tick/:proof',async c=>{
 const supplied=c.req.param('proof')||'',expected=process.env.SQ_JOB_TICK_HASH||'';
 if(!/^[a-f0-9]{64}$/.test(supplied)||! /^[a-f0-9]{64}$/.test(expected)||!timingSafeEqual(Buffer.from(hash(supplied),'hex'),Buffer.from(expected,'hex'))||!c.req.header('x-neon-trigger-invocation-id'))return c.json({error:'Not found'},404);
 return reconcileHosting(c);
});
router.post('/internal/github-folder-push',async c=>{
 const claim=await githubPublisherClaims(c.req.header('authorization'));if(!claim)return c.json({error:'Not found'},404);
 if(!/^[1-9][0-9]{0,12}$/.test(String(claim.run_number||'')))return c.json({error:'Invalid workflow run'},400);
 // Accept only the small sanitized catalog produced by this authorized checkout; never source code or secrets.
 const reader=c.req.raw.body?.getReader();let chunks=[],size=0;try{if(!reader)throw Error('Missing manifest');for(;;){const {value,done}=await reader.read();if(done)break;size+=value.length;if(size>150000){await reader.cancel();return c.json({error:'Manifest too large'},413)}chunks.push(value)}const m=validateManifest(JSON.parse(Buffer.concat(chunks).toString('utf8')),claim.sha);await q("INSERT INTO sq_verified_publish_manifest(id,commit_sha,run_number,manifest) VALUES(1,$1,$2,$3::jsonb) ON CONFLICT(id) DO UPDATE SET commit_sha=excluded.commit_sha,run_number=excluded.run_number,manifest=excluded.manifest,updated_at=now() WHERE excluded.run_number>sq_verified_publish_manifest.run_number",[claim.sha,String(claim.run_number),JSON.stringify(m)]);cacheTime=0;console.log('Verified GitHub checkout manifest accepted',claim.sha,m.folders.length);}
 catch(e){return c.json({error:'Invalid publisher manifest'},400)}finally{reader?.releaseLock()}
 return reconcileHosting(c);
});

export default router;
