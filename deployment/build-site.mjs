import {applyDiscovery} from './product-discovery.mjs';
import {makeAppReturnRegistry,applyMainReturnBanner,applyAppReturnLinks} from './app-return.mjs';
import {writeReelPreviewManifest} from './reel-previews.mjs';
import {writePublicCatalogWorker} from "./public-catalog-worker.mjs";
import {applyContactPage} from './contact-page.mjs';
import {applyLiquidPublicDesign} from './liquid-public-design.mjs';
import {sharedFaviconHTML,usesSharedBrand} from '../shared/branding/favicon.mjs';
import {renderPublicHeader} from '../shared/components/public-header.mjs';
import {subdomainSources} from './subdomain-root.mjs';
import {discoverApps} from './app-directory.mjs';
import {discoverCategories,registeredBuiltins,renderCategoryCards,itemCards,defaultCategoryHTML,categoryPageSize,categoryDirectoryHTML} from './category-registry.mjs';
import {applyGameHeader} from './game-header.mjs';
import {products,productRoute,productHTML} from './product-catalog.mjs';
import fs from 'node:fs/promises';
import path from 'node:path';
export const safeName = /^[a-z0-9](?:[a-z0-9-]{0,58}[a-z0-9])?$/;
const blocked=new Set(['backend','server','private','secrets','credentials','node_modules','config','database','db','supabase','migrations','tests','test','qa','deployment','scripts','archive']);
const extensions=new Set(['.html','.css','.js','.mjs','.json','.svg','.png','.jpg','.jpeg','.webp','.gif','.ico','.wasm','.tflite','.binarypb','.woff','.woff2','.ttf','.webmanifest','.mp4','.webm','.mp3','.wav','.ogg','.avif','.txt']);
const forbiddenFile=/^(?:\.env|package(?:-lock)?\.json|.*(?:secret|credential|password|\.pem|\.key)(?:\.|$))/i;
export function safeAsset(relative){const parts=relative.split('/');if(parts.some(x=>!x||x==='.'||x==='..'||x.startsWith('.')||blocked.has(x.toLowerCase())))return false;const file=parts.at(-1);if(forbiddenFile.test(file)||['_worker.js','_routes.json'].includes(file))return false;if(file==='_headers'||file==='_redirects')return true;return extensions.has(path.extname(file).toLowerCase());}
export function secretLike(text){return /(?:-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----|\bsk_(?:live|test)_[A-Za-z0-9]{16,}\b|\bpostgres(?:ql)?:\/\/[^\s/@:]+:[^\s/@]+@|\b(?:ghp_|github_pat_|sk-proj-)[A-Za-z0-9_\-]{20,})/.test(text);}
async function copyTree(src,dst,relative=''){for(const e of await fs.readdir(src,{withFileTypes:true})){const rel=relative?relative+'/'+e.name:e.name;if(e.name.startsWith('.')||blocked.has(e.name.toLowerCase())||e.isSymbolicLink())continue;if(e.isDirectory()){await copyTree(path.join(src,e.name),dst,rel);continue}if(!e.isFile()||!safeAsset(rel))continue;const origin=path.join(src,e.name),dest=path.join(dst,rel);if(/\.(html|js|mjs|json|txt|css)$/i.test(e.name)&&secretLike(await fs.readFile(origin,'utf8')))throw Error('Potential credential in public asset: '+rel);await fs.mkdir(path.dirname(dest),{recursive:true});await fs.copyFile(origin,dest)}}
async function applySharedIcons(dir){for(const e of await fs.readdir(dir,{withFileTypes:true})){const p=path.join(dir,e.name);if(e.isDirectory())await applySharedIcons(p);else if(e.isFile()&&/\.html$/i.test(e.name)){const html=await fs.readFile(p,'utf8');let next=sharedFaviconHTML(html);if(/(?:^|[\\/])tools[\\/]reel[\\/]intro\.html$/i.test(p)&&!next.includes('/assets/brand-icon.js?v=2'))next=next.replace(/(<link\b[^>]*data-sq-brand-favicon[^>]*>)/i,'$1<script defer src="/assets/brand-icon.js?v=2"></script>');if(next!==html)await fs.writeFile(p,next)}}}
async function applyCentralClient(dir,slug){const re=slug==='hisab'?/<script[^>]*src=["'][^"']*app\.js(?:\?[^"']*)?["'][^>]*>/i:/<script[^>]*src=["'][^"']*platform\.js(?:\?[^"']*)?["'][^>]*>/i;for(const e of await fs.readdir(dir,{withFileTypes:true})){const f=path.join(dir,e.name);if(e.isDirectory())await applyCentralClient(f,slug);else if(e.isFile()&&e.name.endsWith('.html')){const html=await fs.readFile(f,'utf8');if(re.test(html)&&!html.includes('/central-session.js?v=1'))await fs.writeFile(f,html.replace(re,m=>'<script defer src="/central-session.js?v=1"></script>'+m.replace(/platform\.js\?v=[\w.-]+/,slug==='main'?'platform.js?v=header1-glass4':'platform.js?v=header1')))}}}
async function applyPublicHeaders(out){
 const template=await fs.readFile(new URL('../shared/components/header.html',import.meta.url),'utf8');
 const entries=[['index.html','home'],['tools/index.html','tools'],['tools/qr/index.html','tools'],['tools/pdf-lock.html','tools'],['tools/pdf-unlock.html','tools'],['tools/reel/index.html','tools'],['apps.html','apps'],['portfolio.html','about'],['about.html','about'],['privacy.html',null],['categories/index.html','categories'],['central-login.html',null]];
 const categoryPages=path.join(out,'categories','page');
 for(const e of await fs.readdir(categoryPages,{withFileTypes:true}).catch(()=>[]))if(e.isDirectory())entries.push(['categories/page/'+e.name+'/index.html','categories']);
 const productsDir=path.join(out,'products');
 for(const e of await fs.readdir(productsDir,{withFileTypes:true}).catch(()=>[]))if(e.isDirectory())entries.push(['products/'+e.name+'/index.html','apps']);
 for(const [name,active] of entries){
  const file=path.join(out,name);let html;try{html=await fs.readFile(file,'utf8')}catch(e){if(e.code==='ENOENT')continue;throw e}
  const next=renderPublicHeader(html,template,active).replace(/(assets\/platform\.(?:css|js))\?v=[\w.-]+/g,'$1?v=header1-dock4');
  if(next!==html)await fs.writeFile(file,next);
 }
}
// Generate the opt-in loader preview from the finished public homepage so it uses the same live layout.
export function renderLoaderPreview(home,template){
 const styles=template.match(/<style id="sq-loader-preview-css">[\s\S]*?<\/style>/i)?.[0];
 const overlay=template.match(/<svg id="sq-preview-filter"[\s\S]*?(?=<\/body>)/i)?.[0];
 if(!styles||!overlay||!/<\/head>/i.test(home)||!/<\/body>/i.test(home))throw Error('Invalid loader preview template');
 let html=home.replace(/<title>[\s\S]*?<\/title>/i,'<title>Softqira | Forward Erase Liquid Glass Preview</title>').replace(/<meta\s+name="robots"[^>]*>/gi,'').replace(/<link\s+rel="canonical"[^>]*>/gi,'').replace(/<script\s+type="application\/ld\+json"[^>]*>[\s\S]*?<\/script>/gi,'').replace(/<meta\s+(?:property="og:[^"]+"|name="twitter:[^"]+")[^>]*>/gi,'');
 return html.replace(/<\/head>/i,()=>'<meta name="robots" content="noindex, nofollow">'+styles+'</head>').replace(/<\/body>/i,()=>overlay+'</body>');
}
async function applyLoaderPreview(root,out){
 const source=path.join(root,'loader-preview.html');
 const template=await fs.readFile(source,'utf8').catch(e=>{if(e.code==='ENOENT')return null;throw e});
 if(template===null)return;
 if(secretLike(template))throw Error('Potential credential in loader preview template');
 const home=await fs.readFile(path.join(out,'index.html'),'utf8');
 await fs.writeFile(path.join(out,'loader-preview.html'),renderLoaderPreview(home,template));
}

async function copyFile(src,dst){await fs.mkdir(path.dirname(dst),{recursive:true});await fs.copyFile(src,dst)}
export async function buildSite(root,slug,out=path.join(root,'dist-sites',slug),{localGames=false}={}){if(!safeName.test(slug))throw Error('Invalid website folder');let returnRegistry;const source=slug==='main'||slug==='qrcode'?null:(await subdomainSources(root)).get(slug);if(slug==='main'){
 await fs.mkdir(out,{recursive:true});for(const name of ['index.html','portfolio.html','about.html','central-login.html','apps.html','privacy.html','sitemap.xml','robots.txt'])await copyFile(path.join(root,name),path.join(out,name));
 await copyTree(path.join(root,'assets'),path.join(out,'assets'));await copyTree(path.join(root,'tools'),path.join(out,'tools')); // canonical source for all tools
 await writeReelPreviewManifest(out); // bounded, deliberately public visual sidecars only
 for(const name of ['index.html','portfolio.html','about.html','central-login.html','apps.html','privacy.html','sitemap.xml','robots.txt'])await copyFile(path.join(root,name),path.join(out,name));
 const discovered=await discoverCategories(root);
 const categories=localGames?discovered:discovered.map(c=>c.slug==='games'?{...c,href:'https://games.softqira.com/',items:c.items.map(i=>({...i,href:'https://games.softqira.com/'+i.slug+'/'}))}:c);
 await fs.writeFile(path.join(out,'category-registry.json'),JSON.stringify(categories));
 for(const category of categories){
  if(category.slug==='games'&&!localGames)continue;
  const src=path.join(root,'categories',category.slug),dest=path.join(out,category.slug);
  await fs.mkdir(dest,{recursive:true});
  const custom=path.join(src,'index.html');
  const index=await fs.lstat(custom).then(x=>x.isFile()).catch(e=>{if(e.code==='ENOENT')return false;throw e})?await fs.readFile(custom,'utf8'):defaultCategoryHTML(category);
  if(secretLike(index))throw Error('Potential credential in category index: '+category.slug);
  await fs.writeFile(path.join(dest,'index.html'),index.replace('<!-- sq-category-items -->',itemCards(category)));
  const assets=path.join(src,'assets');
  if(await fs.lstat(assets).then(x=>x.isDirectory()).catch(e=>{if(e.code==='ENOENT')return false;throw e}))await copyTree(assets,path.join(dest,'assets'));
  for(const item of category.items)await copyTree(path.join(src,item.slug),path.join(dest,item.slug));
 }
 if(localGames)await applyGameHeader(out,categories);
 const home=path.join(out,'index.html');
 const allCategories=[...await registeredBuiltins(root),...categories];
 await fs.writeFile(home,renderCategoryCards(await fs.readFile(home,'utf8'),allCategories));
 const sharedHeader=await fs.readFile(new URL('../shared/components/header.html',import.meta.url),'utf8');
 for(let page=1;page<=Math.max(1,Math.ceil(allCategories.length/categoryPageSize));page++){
  const dest=page===1?path.join(out,'categories'):path.join(out,'categories','page',String(page));
  await fs.mkdir(dest,{recursive:true});
  await fs.writeFile(path.join(dest,'index.html'),categoryDirectoryHTML(allCategories,page,sharedHeader));
 }
 const apps=await discoverApps(root);returnRegistry=await makeAppReturnRegistry(root,apps,categories);const qr={slug:'qrcode',name:products.qrcode.name,category:'QR & documents',description:products.qrcode.description,url:'https://www.softqira.com/tools/qr/',former:products.qrcode.former,info:productRoute(products.qrcode)};const hasQr=await fs.stat(path.join(out,'tools/qrcode/index.html')).then(x=>x.isFile()).catch(()=>false);if(hasQr){await copyTree(path.join(out,'tools/qrcode'),path.join(out,'tools/qr'));await fs.rm(path.join(out,'tools/qrcode'),{recursive:true,force:true});}await fs.writeFile(path.join(out,'app-directory.json'),JSON.stringify(apps));await fs.writeFile(path.join(out,'hosted-tool-directory.json'),JSON.stringify(hasQr?[qr]:[]));
 const marketing=[...apps,...(hasQr?[qr]:[])].filter(a=>products[a.slug]);const template=await fs.readFile(path.join(out,'apps.html'),'utf8');for(const a of marketing){const product=products[a.slug],folder=path.join(out,'products',product.key);await fs.mkdir(folder,{recursive:true});await fs.writeFile(path.join(folder,'index.html'),productHTML(a.slug,product,template))}
 if(marketing.length){const sitemap=await fs.readFile(path.join(out,'sitemap.xml'),'utf8');await fs.writeFile(path.join(out,'sitemap.xml'),sitemap.replace('</urlset>',marketing.map(a=>'  <url><loc>https://www.softqira.com'+productRoute(products[a.slug])+'</loc></url>').join('\n')+(hasQr?'\n  <url><loc>https://www.softqira.com/tools/qr/</loc></url>':'')+'\n</urlset>'));const links=marketing.filter(a=>a.slug!=='qrcode').map(a=>'<li><a href="'+a.info+'">'+a.name+'</a></li>').join('');await fs.writeFile(path.join(out,'apps.html'),template.replace('<footer>','<section class="card"><h2>Explore our products</h2><ul>'+links+'</ul></section><footer>'))}
 await fs.writeFile(path.join(out,'_redirects'),(localGames?'':'/games https://games.softqira.com/ 301\n/games/ https://games.softqira.com/ 301\n/games/* https://games.softqira.com/:splat 301\n')+'/favicon.ico /assets/softqira-favicon.png 301\n/profile https://accounts.softqira.com/ 302\n/profile.html https://accounts.softqira.com/ 302\n/profile/ https://accounts.softqira.com/ 302\n/admin.html https://admin.softqira.com/ 302\n/admin https://admin.softqira.com/ 302\n/hisab https://hisab.softqira.com/ 302\n/hisab/* https://hisab.softqira.com/:splat 302\n/reel /tools/reel/ 302\n/reel/* /tools/reel/:splat 302\n/tools/qrcode /tools/qr/ 301\n/tools/qrcode/* /tools/qr/ 301\n');
 await writePublicCatalogWorker(out,hasQr);

 }else if(slug==='qrcode'){await fs.mkdir(out,{recursive:true});await fs.writeFile(path.join(out,'index.html'),'<!doctype html><html><head><meta name="robots" content="noindex"><title>Softqira QR has moved</title></head><body><a href="https://www.softqira.com/tools/qr/">Open Softqira QR</a></body></html>');await fs.writeFile(path.join(out,'_redirects'),'/sitemap.xml https://www.softqira.com/sitemap.xml 301\n/robots.txt https://www.softqira.com/robots.txt 301\n/ https://www.softqira.com/tools/qr/ 301\n/* https://www.softqira.com/tools/qr/ 301\n');return out;
 }else{if(!source||!(await fs.stat(path.join(source,'index.html'))).isFile())throw Error('Website must contain index.html');await fs.mkdir(out,{recursive:true});await copyTree(source,out);if(['qrcode','hisab'].includes(slug)){await copyFile(path.join(source,'sitemap.xml'),path.join(out,'sitemap.xml'));}}
 if(['admin','tools','main'].includes(slug)){await copyFile(path.join(root,'shared','auth','platform.js'),path.join(out,'assets','platform.js'));for(const f of ['platform.css','gate.css'])await copyFile(path.join(root,'shared','branding',f),path.join(out,'assets',f));}
 if(slug==='main'){await copyFile(path.join(root,'shared','auth','platform.js'),path.join(out,'tools','assets','platform.js'));for(const f of ['platform.css','gate.css'])await copyFile(path.join(root,'shared','branding',f),path.join(out,'tools','assets',f));}
 if(!['main','admin','tools'].includes(slug)){const gate=await fs.readFile(new URL('../shared/project-gate.mjs',import.meta.url),'utf8');await fs.writeFile(path.join(out,'_worker.js'),gate+'\nexport default makeGate('+JSON.stringify(slug)+');\n');await fs.writeFile(path.join(out,'_routes.json'),JSON.stringify({version:1,include:['/*'],exclude:[]}));}
 if(['main','admin'].includes(slug)){
  const common="/*\n  Referrer-Policy: no-referrer\n  X-Content-Type-Options: nosniff\n  X-Frame-Options: DENY\n  Strict-Transport-Security: max-age=31536000\n  Content-Security-Policy: object-src 'none'; frame-ancestors 'none'; base-uri 'self'";
  const admin="; default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' data: https://fonts.gstatic.com; img-src 'self' https: data: blob:; connect-src 'self' https://br-sweet-art-bhqxcw1e-platform.compute.c-10.eu-central-1.aws.neon.tech https://br-steep-rice-bgu8a7i3-gymapi.compute.c-9.eu-central-1.aws.neon.tech https://accounts.softqira.com https://br-sweet-art-bhqxcw1e-sqsession.compute.c-10.eu-central-1.aws.neon.tech; form-action 'self'; frame-src 'none'; worker-src 'self' blob:\n  X-Robots-Tag: noindex, nofollow\n  Permissions-Policy: camera=(), microphone=(), geolocation=()";
  const profilePolicy="default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' data: https://fonts.gstatic.com; img-src 'self' https: data: blob:; connect-src 'self' https://br-sweet-art-bhqxcw1e-platform.compute.c-10.eu-central-1.aws.neon.tech; object-src 'none'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'; frame-src 'none'; worker-src 'self' blob:";
  const profileHeaders=['/profile','/profile.html','/profile/'].map(route=>route+'\n  Content-Security-Policy: '+profilePolicy+'\n  Cache-Control: no-store\n  X-Robots-Tag: noindex, nofollow\n').join('\n');
  const privateSEOHeaders=['/central-login','/central-login.html','/central-login/','/tools/reel/intro','/tools/reel/intro.html','/tools/reel/intro/'].map(route=>route+'\n  X-Robots-Tag: noindex, nofollow\n').join('\n');
  await fs.writeFile(path.join(out,'_headers'),common+(slug==='admin'?admin:'')+'\n'+(slug==='main'?'\n'+profileHeaders+'\n'+privateSEOHeaders:''));
 }
 if(slug==='main'){await applyPublicHeaders(out);await applyContactPage(out);await applyLiquidPublicDesign(out);await applyMainReturnBanner(out,returnRegistry);await applyLoaderPreview(root,out);}
 if(['main','tools','admin','hisab'].includes(slug)){await copyFile(path.join(root,'shared','auth','central-session-client.js'),path.join(out,'central-session.js'));await applyCentralClient(out,slug)}
 const registry=await fs.readFile(path.join(root,'deployment/app-registry.json'),'utf8').then(JSON.parse).catch(e=>{if(e.code==='ENOENT')return {};throw e});if(usesSharedBrand(slug,registry)){await copyFile(new URL('../assets/softqira-favicon.png',import.meta.url),path.join(out,'assets','softqira-favicon.png'));await copyFile(new URL('../assets/softqira-icon-apple-180.png',import.meta.url),path.join(out,'assets','softqira-icon-apple-180.png'));await applySharedIcons(out);}
 if(slug==='main')await applyDiscovery(out,[['tools/index.html','tools'],['tools/qr/index.html','qrcode'],['tools/pdf-lock.html','pdf-lock'],['tools/pdf-unlock.html','pdf-unlock'],['tools/reel/index.html','reel']]);
 else if(!['admin','qrcode','tools'].includes(slug))await applyDiscovery(out,[[ 'index.html',slug],...(slug==='hisab'?[['profile.html',slug]]:[])]);
 if(slug!=='main'&&slug!=='qrcode')await applyAppReturnLinks(out,slug);
 return out;}
if(process.argv[1]&&path.resolve(process.argv[1])===new URL(import.meta.url).pathname){await buildSite(process.cwd(),process.argv[2]||'main');}
