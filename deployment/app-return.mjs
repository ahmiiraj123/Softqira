import fs from 'node:fs/promises';
import path from 'node:path';
import {subdomainSources} from './subdomain-root.mjs';
const mainHosts=new Set(['www.softqira.com','softqira.com']);
const excluded=new Set(['backend','server','private','secrets','credentials','node_modules','config','database','db','supabase','migrations','tests','test','qa','deployment','scripts','archive']);
const unsafeRoute=/(?:^|[\/-])(?:reset|recovery|verify|verification|invite|confirm|token|callback|oauth|auth|unsubscribe)(?:[\/.\-]|$)/i;
const validPath=/^\/(?:[a-z0-9_-]+\/)*(?:[a-z0-9_-]+(?:\.html)?\/?)?$/i;
const escape=x=>String(x).replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll("'",'&#39;').replaceAll('<','&lt;').replaceAll('>','&gt;');
function returnPath(value){try{const pathname=new URL(value,'https://app.softqira.com').pathname;return validPath.test(pathname)&&pathname.length<240&&!unsafeRoute.test(pathname)&&!value.startsWith('//')?pathname:'/'}catch{return '/'}}
export function addAppReturnLinks(html,slug,sourcePath='/'){
 const route=returnPath(sourcePath);
 return html.replace(/(<a\b[^>]*?\bhref\s*=\s*)(["'])(https:\/\/[^"'<>\s]+)\2/gi,(whole,before,q,href)=>{
  try{
   const url=new URL(href.replaceAll('&amp;','&'));
   if(!mainHosts.has(url.hostname)||url.port||url.username||url.password||url.searchParams.has('sq_from'))return whole;
   url.searchParams.set('sq_from',slug);url.searchParams.set('sq_path',route);
   return before+q+escape(url.href)+q;
  }catch{return whole}
 });
}
async function htmlFiles(dir,prefix=''){
 const results=[];
 for(const item of await fs.readdir(dir,{withFileTypes:true}).catch(()=>[])){
  if(item.name.startsWith('.')||excluded.has(item.name.toLowerCase())||item.isSymbolicLink())continue;
  const rel=prefix+item.name,absolute=path.join(dir,item.name);
  if(item.isDirectory())results.push(...await htmlFiles(absolute,rel+'/'));
  else if(item.isFile()&&/\.html$/i.test(item.name))results.push(rel);
 }
 return results;
}
function routeForFile(file){return returnPath('/'+file.replace(/(?:^|\/)index\.html$/,'/').replace(/^\//,''))}
export async function makeAppReturnRegistry(root,apps,categories){
 const sourceMap=await subdomainSources(root);const registry={};
 for(const app of apps){
  if(!/^[a-z0-9-]+$/.test(app.slug))continue;
  const src=sourceMap.get(app.slug);
  const files=src?await htmlFiles(src):[];
  const routes=new Set(['/']);
  for(const file of files){const route=routeForFile(file);routes.add(route);if(route.endsWith('.html'))routes.add(route.slice(0,-5));}
  registry[app.slug]={name:app.name,routes:[...routes]};
 }
 registry.links={name:'Softqira Links',routes:['/','/dashboard/links','/dashboard/appearance','/dashboard/analytics','/dashboard/inbox','/dashboard/settings','/privacy']};
 registry.games={name:'Softqira Games',routes:['/',...((categories.find(c=>c.slug==='games')?.items||[]).flatMap(x=>['/'+x.slug+'/','/'+x.slug]))]};
 for(const [slug,name] of Object.entries({accounts:'Softqira Account',signup:'Softqira Signup',admin:'Softqira Admin',tools:'Softqira Tools'})){
  registry[slug]??={name,routes:['/']};
 }
 return registry;
}
export function renderAppReturnBanner(html,registry){
 if(html.includes('id="sq-app-return"')||!/<header[^>]*sq-public-header/.test(html)||!/<main\b[^>]*>/.test(html))return html;
 const panel='<aside id="sq-app-return" class="sq-app-return" aria-label="Return to your app" hidden data-registry="'+escape(JSON.stringify(registry))+'"><a href="#"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 12H5m7-7-7 7 7 7"/></svg><span>Go back to your app</span></a><button type="button" aria-label="Cancel return to app">Cancel</button></aside>';
 return html.replace(/<\/head>/i,'<link rel="stylesheet" href="/assets/app-return.css?v=1"><script type="module" src="/assets/app-return.js?v=1"></script></head>').replace(/<main\b[^>]*>/i,m=>m+panel);
}
export async function applyMainReturnBanner(out,registry){
 for(const file of await htmlFiles(out)){
  const location=path.join(out,file);const html=await fs.readFile(location,'utf8');
  const next=renderAppReturnBanner(html,registry);
  if(next!==html)await fs.writeFile(location,next);
 }
}
export async function applyAppReturnLinks(out,slug){
 for(const file of await htmlFiles(out)){
  const location=path.join(out,file);const html=await fs.readFile(location,'utf8');
  const next=addAppReturnLinks(html,slug,routeForFile(file));
  if(next!==html)await fs.writeFile(location,next);
 }
}
