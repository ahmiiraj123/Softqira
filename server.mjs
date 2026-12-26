import express from 'express';
import rateLimit from 'express-rate-limit';
import pg from 'pg';
import { randomBytes, createHash, scrypt as scryptCb, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root=path.dirname(fileURLToPath(import.meta.url));
const {Pool}=pg, db=new Pool({connectionString:process.env.DATABASE_URL,max:3,connectionTimeoutMillis:15000,idleTimeoutMillis:30000});
const app=express(),scrypt=promisify(scryptCb);
app.disable('x-powered-by'); app.set('trust proxy',1);
const origins=new Set(['https://ahmiiraj123.github.io',process.env.RENDER_EXTERNAL_URL].filter(Boolean));
app.use((req,res,next)=>{res.set('X-Content-Type-Options','nosniff');res.set('Referrer-Policy','strict-origin-when-cross-origin');res.set('X-Frame-Options','DENY');let o=req.get('origin');if(o&&origins.has(o)){res.set('Access-Control-Allow-Origin',o);res.set('Vary','Origin');res.set('Access-Control-Allow-Headers','Content-Type, Authorization');res.set('Access-Control-Allow-Methods','GET, POST, PATCH, DELETE, OPTIONS')} if(req.method==='OPTIONS')return res.sendStatus(o&&origins.has(o)?204:403);if(o&&!origins.has(o)&&req.path.startsWith('/api/'))return res.status(403).json({error:'Origin not allowed'});next()});
app.use(express.json({limit:'24kb'}));
app.use('/api',(_,res,next)=>{res.set('Cache-Control','no-store');next()});
const wrap=fn=>(req,res,next)=>Promise.resolve(fn(req,res,next)).catch(next);
const q=(sql,params=[])=>db.query(sql,params);
const hash=s=>createHash('sha256').update(s).digest('hex');
const slug=s=>String(s).toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
const clean=(s,max=180)=>String(s??'').trim().slice(0,max);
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
function discover(){
 const entries=[{id:'reel',name:'Reel Maker',description:'Create a personalised short intro video in your browser.',category:'Video & creative',path:'reel/index.html'}];
 const walk=d=>{if(!fs.existsSync(d))return;for(const e of fs.readdirSync(d,{withFileTypes:true})){const f=path.join(d,e.name);if(e.isDirectory())walk(f);else if(e.isFile()&&e.name.endsWith('.html')&&!e.name.startsWith('_')){const rel=path.relative(root,f).split(path.sep).join('/');if(/\/(?:admin|login|settings)\.html$/.test(rel))continue;
 const src=fs.readFileSync(f,'utf8').slice(0,30000);const title=src.match(/<title[^>]*>([^<]+)<\/title>/i)?.[1];const meta=n=>{const tag=src.match(new RegExp('<meta\\s+[^>]*name=["\\\']'+n+'["\\\'][^>]*>','i'))?.[0];return tag?.match(/content=["']([^"']*)["']/i)?.[1]};if(meta('softqira-tool')==='false')continue;
 entries.push({id:slug(rel.replace(/^tools\//,'').replace(/\/index\.html$|\.html$/,'')),name:decode(title||e.name.replace('.html','')),description:decode(meta('description')||'Explore this Softqira tool.'),category:decode(meta('tool-category')||'Utilities'),path:rel})}}};
 walk(path.join(root,'tools'));return [...new Map(entries.map(e=>[e.id,e])).values()];
}
async function catalog(){const rows=(await q('select * from sq_items')).rows;const map=new Map(rows.map(r=>[r.id,r]));let merge=(o,type)=>{let r=map.get(type+':'+o.id);return {...o,status:r?.status||'open',featured:!!r?.featured,name:r?.name||o.name,description:r?.description||o.description,category:r?.category||o.category}};return {tools:discover().map(t=>merge(t,'tool')),projects:projects.map(t=>merge(t,'project'))}}
async function item(id){return (await catalog()).tools.find(t=>t.id===id)}
async function init(){
 await q("create table if not exists sq_users(id uuid primary key default gen_random_uuid(),email text unique not null,name text not null,password_hash text not null,role text not null default 'user' check(role in ('user','admin')),banned boolean not null default false,created_at timestamptz default now());create table if not exists sq_sessions(token_hash text primary key,user_id uuid not null references sq_users(id) on delete cascade,expires_at timestamptz not null);create table if not exists sq_items(id text primary key,status text not null check(status in ('open','locked','hidden')),featured boolean not null default false,name text,description text,category text);create table if not exists sq_ads(id uuid primary key default gen_random_uuid(),title text not null,body text not null,url text,placement text not null check(placement in ('home','catalog','tool')),active boolean not null default true,created_at timestamptz default now());create table if not exists sq_saves(id uuid primary key default gen_random_uuid(),user_id uuid not null references sq_users(id) on delete cascade,tool_id text not null,created_at timestamptz default now());create table if not exists sq_audit(id bigint generated always as identity primary key,actor uuid,action text not null,target text not null,created_at timestamptz default now());create index if not exists sq_sessions_user_idx on sq_sessions(user_id);create index if not exists sq_saves_user_idx on sq_saves(user_id,created_at desc)");
}
const publicUser=u=>({id:u.id,email:u.email,name:u.name,role:u.role});
const credentials=req=>({email:clean(req.body.email,254).toLowerCase(),password:String(req.body.password??''),name:clean(req.body.name,80)});
const rate=rateLimit({windowMs:15*60*1000,limit:20,standardHeaders:true,legacyHeaders:false,message:{error:'Too many attempts. Try again later.'}});
function token(req){return /^Bearer ([a-f0-9]{64})$/.exec(req.get('authorization')||'')?.[1]}
async function user(req){let t=token(req);if(!t)return null;return (await q("select u.* from sq_sessions s join sq_users u on u.id=s.user_id where s.token_hash=$1 and s.expires_at>now() and not u.banned",[hash(t)])).rows[0]||null}
const requireUser=wrap(async(req,res,next)=>{req.user=await user(req);if(!req.user)return res.status(401).json({error:'Please sign in.'});next()});
const requireAdmin=(req,res,next)=>req.user.role==='admin'?next():res.status(403).json({error:'Administrator access required.'});
async function session(u,res){let t=randomBytes(32).toString('hex');await q("insert into sq_sessions(token_hash,user_id,expires_at) values($1,$2,now()+interval '24 hours')",[hash(t),u.id]);res.json({token:t,user:publicUser(u)})}
async function pass(p,salt){return (await scrypt(p,salt,64,{N:32768,r:8,p:1,maxmem:64*1024*1024})).toString('hex')}
app.get('/healthz',wrap(async(_,res)=>{await q('select 1');res.json({ok:true})}));
app.post('/api/auth/signup',rate,wrap(async(req,res)=>{let {email,password,name}=credentials(req);if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)||password.length<10||password.length>128||!name)return res.status(400).json({error:'Enter a name, valid email and a password of 10–128 characters.'});if(email===process.env.OWNER_EMAIL)return res.status(403).json({error:'Use the private owner setup link.'});let salt=randomBytes(16).toString('hex');let ph=salt+':'+await pass(password,salt);let u=(await q('insert into sq_users(email,name,password_hash) values($1,$2,$3) on conflict(email) do nothing returning *',[email,name,ph])).rows[0];if(!u)return res.status(409).json({error:'Unable to register. Try signing in.'});await session(u,res)}));
app.post('/api/auth/claim',rate,wrap(async(req,res)=>{let {email,password,name}=credentials(req),claim=String(req.body.claim||'');if(email!==process.env.OWNER_EMAIL||!process.env.OWNER_CLAIM_HASH||Date.now()>Number(process.env.OWNER_CLAIM_EXP)||claim.length!==64||!timingSafeEqual(Buffer.from(hash(claim),'hex'),Buffer.from(process.env.OWNER_CLAIM_HASH,'hex')))return res.status(403).json({error:'Invalid or expired owner setup link.'});if(!name||password.length<10||password.length>128)return res.status(400).json({error:'Enter a name and password of 10–128 characters.'});let salt=randomBytes(16).toString('hex'),ph=salt+':'+await pass(password,salt);let u=(await q("insert into sq_users(email,name,password_hash,role) values($1,$2,$3,'admin') on conflict(email) do nothing returning *",[email,name,ph])).rows[0];if(!u)return res.status(409).json({error:'Owner already registered. Please sign in.'});await session(u,res)}));
app.post('/api/auth/login',rate,wrap(async(req,res)=>{let {email,password}=credentials(req);if(password.length>128)return res.status(400).json({error:'Invalid credentials.'});let u=(await q('select * from sq_users where email=$1',[email])).rows[0];let [salt,stored]=(u?.password_hash||'00000000000000000000000000000000:'+('0'.repeat(128))).split(':');let computed=await pass(password,salt);if(!u||u.banned||!timingSafeEqual(Buffer.from(stored,'hex'),Buffer.from(computed,'hex')))return res.status(401).json({error:'Invalid credentials or unavailable account.'});await session(u,res)}));
app.post('/api/auth/logout',wrap(async(req,res)=>{let t=token(req);if(t)await q('delete from sq_sessions where token_hash=$1',[hash(t)]);res.json({ok:true})}));
app.get('/api/me',requireUser,(req,res)=>res.json({user:publicUser(req.user)}));
app.get('/api/catalog',wrap(async(_,res)=>{let c=await catalog(),ads=(await q('select id,title,body,url,placement from sq_ads where active order by created_at desc limit 20')).rows;res.json({tools:c.tools.filter(t=>t.status!=='hidden'),projects:c.projects.filter(t=>t.status!=='hidden').map(t=>({...t,url:t.status==='open'?t.url:undefined})),ads})}));
app.get('/api/tools/:id',wrap(async(req,res)=>{let t=await item(req.params.id);if(!t||t.status==='hidden')return res.status(404).json({error:'This tool is unavailable.'});res.json(t)}));
app.post('/api/tools/:id/save',requireUser,wrap(async(req,res)=>{let t=await item(req.params.id);if(!t||t.status!=='open')return res.status(403).json({error:'This tool is unavailable.'});let s=(await q('insert into sq_saves(user_id,tool_id) values($1,$2) returning id,created_at',[req.user.id,t.id])).rows[0];res.json({allowed:true,id:s.id})}));
app.get('/api/history',requireUser,wrap(async(req,res)=>res.json({saves:(await q('select tool_id,created_at from sq_saves where user_id=$1 order by created_at desc limit 100',[req.user.id])).rows})));
app.use('/api/admin',requireUser,requireAdmin);
const audit=(actor,action,target)=>q('insert into sq_audit(actor,action,target) values($1,$2,$3)',[actor,action,target]);
app.get('/api/admin',wrap(async(_,res)=>{let c=await catalog();let [users,ads,counts,audits]=await Promise.all([q('select id,email,name,role,banned,created_at from sq_users order by created_at desc limit 200'),q('select * from sq_ads order by created_at desc'),q('select tool_id,count(*)::int as saves from sq_saves group by tool_id'),q('select action,target,created_at from sq_audit order by id desc limit 50')]);res.json({...c,users:users.rows,ads:ads.rows,counts:counts.rows,audit:audits.rows})}));
app.patch('/api/admin/items/:type/:id',wrap(async(req,res)=>{let c=await catalog(),type=req.params.type;if(!['tool','project'].includes(type)||!(type==='tool'?c.tools:c.projects).some(t=>t.id===req.params.id))return res.status(404).json({error:'Unknown item.'});let {status,featured}=req.body;if(!['open','locked','hidden'].includes(status))return res.status(400).json({error:'Invalid status.'});let id=type+':'+req.params.id;await q('insert into sq_items(id,status,featured,name,description,category) values($1,$2,$3,$4,$5,$6) on conflict(id) do update set status=excluded.status,featured=excluded.featured,name=excluded.name,description=excluded.description,category=excluded.category',[id,status,featured===true,clean(req.body.name,100)||null,clean(req.body.description,400)||null,clean(req.body.category,80)||null]);await audit(req.user.id,'Update '+type,id);res.json({ok:true})}));
const safeUrl=s=>{if(!s)return null;try{let u=new URL(s);return ['https:','http:'].includes(u.protocol)&&!u.username&&!u.password?u.href:null}catch{return null}};
app.post('/api/admin/ads',wrap(async(req,res)=>{let title=clean(req.body.title,100),body=clean(req.body.body,400),url=safeUrl(req.body.url),placement=req.body.placement;if(!title||!body||!['home','catalog','tool'].includes(placement)||(req.body.url&&!url))return res.status(400).json({error:'Invalid ad.'});let ad=(await q('insert into sq_ads(title,body,url,placement,active) values($1,$2,$3,$4,$5) returning id',[title,body,url,placement,req.body.active!==false])).rows[0];await audit(req.user.id,'Create ad',ad.id);res.json({ok:true,id:ad.id})}));
app.patch('/api/admin/ads/:id',wrap(async(req,res)=>{let r=await q('update sq_ads set active=$1 where id=$2',[req.body.active===true,req.params.id]);if(!r.rowCount)return res.status(404).json({error:'Not found.'});await audit(req.user.id,'Toggle ad',req.params.id);res.json({ok:true})}));
app.delete('/api/admin/ads/:id',wrap(async(req,res)=>{await q('delete from sq_ads where id=$1',[req.params.id]);await audit(req.user.id,'Remove ad',req.params.id);res.json({ok:true})}));
app.patch('/api/admin/users/:id',wrap(async(req,res)=>{let id=req.params.id;let r=await q("update sq_users set banned=$1 where id=$2 and role='user'",[req.body.banned===true,id]);if(!r.rowCount)return res.status(404).json({error:'User unavailable.'});if(req.body.banned===true)await q('delete from sq_sessions where user_id=$1',[id]);await audit(req.user.id,'Update user',id);res.json({ok:true})}));
app.use('/api',(req,res)=>res.status(404).json({error:'Not found'}));
// Only intended public assets are served, not server code, package files or the database.
for(const folder of ['assets','reel','tools'])app.use('/'+folder,wrap(async(req,res,next)=>{if(folder!=='assets'&&(/\.html$/.test(req.path)||req.path.endsWith('/'))){let rel=folder+req.path;rel=rel.endsWith('/')?rel+'index.html':rel;let t=(await catalog()).tools.find(t=>t.path===rel);if(t&&t.status!=='open')return res.status(403).send('This Softqira tool is not currently available.')}next()}),express.static(path.join(root,folder),{dotfiles:'deny'}));
for(const page of ['index.html','portfolio.html','admin.html','about.html'])app.get('/'+page,(_,res)=>res.sendFile(path.join(root,page)));
app.get('/',(_,res)=>res.sendFile(path.join(root,'index.html')));
app.use((err,req,res,next)=>{console.error('Request failed:',err.code||err.name);res.status(err.type==='entity.parse.failed'?400:500).json({error:'Request could not be completed. Please try again.'})});
if(!process.env.DATABASE_URL)throw Error('DATABASE_URL required');
await init();app.listen(process.env.PORT||3000,'0.0.0.0',()=>console.log('Softqira platform ready'));
