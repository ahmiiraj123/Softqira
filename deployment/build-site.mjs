import {discoverApps} from './app-directory.mjs';
import fs from 'node:fs/promises';
import path from 'node:path';
export const safeName = /^[a-z0-9](?:[a-z0-9-]{0,58}[a-z0-9])?$/;
const blocked=new Set(['backend','server','private','secrets','credentials','node_modules','config','database','db','supabase','migrations','tests','test','qa','deployment','scripts','archive']);
const extensions=new Set(['.html','.css','.js','.mjs','.json','.svg','.png','.jpg','.jpeg','.webp','.gif','.ico','.wasm','.tflite','.binarypb','.woff','.woff2','.ttf','.webmanifest','.mp4','.webm','.mp3','.wav','.ogg','.avif','.txt']);
const forbiddenFile=/^(?:\.env|package(?:-lock)?\.json|.*(?:secret|credential|password|\.pem|\.key)(?:\.|$))/i;
export function safeAsset(relative){const parts=relative.split('/');if(parts.some(x=>!x||x==='.'||x==='..'||x.startsWith('.')||blocked.has(x.toLowerCase())))return false;const file=parts.at(-1);if(forbiddenFile.test(file))return false;if(file==='_headers'||file==='_redirects')return true;return extensions.has(path.extname(file).toLowerCase());}
export function secretLike(text){return /(?:-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----|\bsk_(?:live|test)_[A-Za-z0-9]{16,}\b|\bpostgres(?:ql)?:\/\/[^\s/@:]+:[^\s/@]+@|\b(?:ghp_|github_pat_|sk-proj-)[A-Za-z0-9_\-]{20,})/.test(text);}
async function copyTree(src,dst,relative=''){for(const e of await fs.readdir(src,{withFileTypes:true})){const rel=relative?relative+'/'+e.name:e.name;if(e.name.startsWith('.')||blocked.has(e.name.toLowerCase())||e.isSymbolicLink())continue;if(e.isDirectory()){await copyTree(path.join(src,e.name),dst,rel);continue}if(!e.isFile()||!safeAsset(rel))continue;const origin=path.join(src,e.name),dest=path.join(dst,rel);if(/\.(html|js|mjs|json|txt|css)$/i.test(e.name)&&secretLike(await fs.readFile(origin,'utf8')))throw Error('Potential credential in public asset: '+rel);await fs.mkdir(path.dirname(dest),{recursive:true});await fs.copyFile(origin,dest)}}
async function copyFile(src,dst){await fs.mkdir(path.dirname(dst),{recursive:true});await fs.copyFile(src,dst)}
export async function buildSite(root,slug,out=path.join(root,'dist-sites',slug)){if(!safeName.test(slug))throw Error('Invalid website folder');const source=path.join(root,'subdomains',slug);if(slug==='main'){
 await fs.mkdir(out,{recursive:true});for(const name of ['index.html','portfolio.html','about.html','central-login.html','apps.html','profile.html'])await copyFile(path.join(root,name),path.join(out,name));
 await copyTree(path.join(root,'assets'),path.join(out,'assets'));await copyTree(path.join(root,'subdomains','tools','assets'),path.join(out,'tools','assets'));await copyTree(path.join(root,'subdomains','tools','reel'),path.join(out,'tools','reel'));await copyTree(path.join(root,'subdomains','tools','tools'),path.join(out,'tools'));await copyTree(path.join(root,'tools'),path.join(out,'tools')); // canonical Tools path, including checked public legacy assets
 for(const name of ['index.html','portfolio.html','about.html','central-login.html','apps.html','profile.html'])await copyFile(path.join(root,name),path.join(out,name));
 await fs.writeFile(path.join(out,'app-directory.json'),JSON.stringify(await discoverApps(root)));
 await fs.writeFile(path.join(out,'_redirects'),'/admin.html https://admin.softqira.com/ 302\n/admin https://admin.softqira.com/ 302\n/hisab https://hisab.softqira.com/ 302\n/hisab/* https://hisab.softqira.com/:splat 302\n/reel /tools/reel/ 302\n/reel/* /tools/reel/:splat 302\n');
 }else{if(!(await fs.stat(path.join(source,'index.html'))).isFile())throw Error('Website must contain index.html');await fs.mkdir(out,{recursive:true});await copyTree(source,out);}
 if(['admin','tools','main'].includes(slug)){await copyFile(path.join(root,'shared','auth','platform.js'),path.join(out,'assets','platform.js'));for(const f of ['platform.css','gate.css'])await copyFile(path.join(root,'shared','branding',f),path.join(out,'assets',f));}
 if(slug==='main'){await copyFile(path.join(root,'shared','auth','platform.js'),path.join(out,'tools','assets','platform.js'));for(const f of ['platform.css','gate.css'])await copyFile(path.join(root,'shared','branding',f),path.join(out,'tools','assets',f));}
 if(slug==='admin')await fs.writeFile(path.join(out,'_headers'),'/*\n  X-Robots-Tag: noindex, nofollow\n  Referrer-Policy: no-referrer\n  X-Content-Type-Options: nosniff\n  X-Frame-Options: DENY\n');
 return out;}
if(process.argv[1]&&path.resolve(process.argv[1])===new URL(import.meta.url).pathname){await buildSite(process.cwd(),process.argv[2]||'main');}
