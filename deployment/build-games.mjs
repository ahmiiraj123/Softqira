import {applyDiscovery} from './product-discovery.mjs';
import fs from 'node:fs/promises';import path from 'node:path';import os from 'node:os';
import {applyAppReturnLinks} from './app-return.mjs';
import {buildSite} from './build-site.mjs';import {applyRunPcOnly} from './run-pc-only.mjs';import {discoverCategories,itemCards} from './category-registry.mjs';
const origin='https://games.softqira.com',main='https://www.softqira.com';
const headerLinks=html=>html.replace(/<header id="sq-game-header"[\s\S]*?<\/header>/,h=>h.replaceAll('href="/"','href="'+main+'/"').replace('href="/games/"','href="/"'));
const canonical=(html,url)=>html.replace(/<link\s+[^>]*rel=["']canonical["'][^>]*>/gi,'').replace(/<\/head>/i,'<link rel="canonical" href="'+url+'"></head>');
export async function buildGames(root,out=path.join(root,'dist-sites','games')){
 const games=(await discoverCategories(root)).find(c=>c.slug==='games');if(!games)throw Error('Games category missing');
 const temp=await fs.mkdtemp(path.join(os.tmpdir(),'sq-games-source-'));
 try{
  await buildSite(root,'main',temp,{localGames:true});await fs.mkdir(out,{recursive:true});await fs.mkdir(path.join(out,'assets'),{recursive:true});
  for(const f of ['game-header.css','game-header.js','game-dropdowns.js','liquid-material-textures.css','liquid-scene.svg','liquid-scene.webp','liquid-edge.css','liquid-refraction.js','liquid-edge-worker.js','platform.css','seo-logo.png','softqira-favicon.png','softqira-wordmark.png','softqira-icon-apple-180.png'])await fs.copyFile(path.join(temp,'assets',f),path.join(out,'assets',f));
  const sharedHeader=headerLinks(await fs.readFile(new URL('../shared/components/game-header.html',import.meta.url),'utf8'));
  const cards=itemCards({...games,items:games.items.map(i=>({...i,href:'/'+i.slug+'/'}))});
  const landing='<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Games | Softqira</title><meta name="description" content="Explore and play Softqira browser games."><link rel="icon" href="/assets/softqira-favicon.png?v=brand3"><link rel="apple-touch-icon" href="/assets/softqira-icon-apple-180.png?v=brand3"><link rel="stylesheet" href="/assets/platform.css"><link rel="stylesheet" href="/assets/liquid-material-textures.css?v=1"><link rel="stylesheet" href="/assets/game-header.css?v=5"><script defer src="/assets/game-header.js?v=2"></script><link rel="stylesheet" href="/assets/liquid-edge.css?v=edge1"><script defer src="/assets/liquid-refraction.js?v=edge1"></script></head><body data-sq-game="directory">'+sharedHeader+'<main class="shell"><section class="section-head"><div><h1>Games</h1><p class="subtitle">Explore and play our browser games.</p></div><a class="btn quiet" href="'+main+'/categories/">All categories</a></section>'+cards+'<footer><a href="'+main+'/privacy">Privacy Policy</a></footer></main></body></html>';
  await fs.writeFile(path.join(out,'index.html'),canonical(landing,origin+'/'));
  for(const item of games.items){const dir=path.join(out,item.slug);await fs.cp(path.join(temp,'games',item.slug),dir,{recursive:true});const file=path.join(dir,'index.html');let html=await fs.readFile(file,'utf8');html=headerLinks(html).replace('<script defer src="/central-session.js?v=1"></script>','').replace('/assets/game-header.js?v=1','/assets/game-header.js?v=2');await fs.writeFile(file,canonical(html,origin+'/'+item.slug+'/'))}
  await applyRunPcOnly(out); // Generate the PC-only Run screen for phones, including narrow landscape viewports.
  const sharedAssets=path.join(temp,'games','assets');if(await fs.stat(sharedAssets).then(s=>s.isDirectory()).catch(()=>false))await fs.cp(sharedAssets,path.join(out,'assets'),{recursive:true,force:false,errorOnExist:true});
  await fs.writeFile(path.join(out,'_headers'),'/*\n  Referrer-Policy: no-referrer\n  X-Content-Type-Options: nosniff\n  X-Frame-Options: DENY\n  Strict-Transport-Security: max-age=31536000\n  Content-Security-Policy: object-src \'none\'; frame-ancestors \'none\'; base-uri \'self\'\n');
  await fs.writeFile(path.join(out,'404.html'),'<!doctype html><meta charset="utf-8"><title>Game not found</title><h1>Game not found</h1><a href="/">Browse Games</a>');
  await fs.writeFile(path.join(out,'robots.txt'),'User-agent: *\nAllow: /\nSitemap: '+origin+'/sitemap.xml\n');
  await fs.writeFile(path.join(out,'sitemap.xml'),'<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+['/',...games.items.map(i=>'/'+i.slug+'/')].map(i=>'<url><loc>'+origin+i+'</loc></url>').join('')+'</urlset>');
  await applyDiscovery(out,[['index.html','games']]);
  await applyAppReturnLinks(out,'games');
  return out;
 }finally{await fs.rm(temp,{recursive:true,force:true})}
}
if(process.argv[1]&&path.resolve(process.argv[1])===new URL(import.meta.url).pathname)await buildGames(process.cwd());
