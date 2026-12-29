// Canonical monorepo location. Legacy root is accepted during the atomic source
// migration/rollback; it is never copied alongside a canonical app.
import fs from 'node:fs/promises';
import path from 'node:path';
export const SUBDOMAIN_ROOT='categories/subdomains',LEGACY_SUBDOMAIN_ROOT='subdomains';
const slug=/^[a-z0-9](?:[a-z0-9-]{0,58}[a-z0-9])?$/;
export function subdomainIndexSlug(relative){
 if(typeof relative!=='string')return null;
 const m=/^(?:categories\/)?subdomains\/([^/]+)\/index\.html$/.exec(relative);
 return m&&slug.test(m[1])?m[1]:null;
}
const lstat=async p=>fs.lstat(p).catch(e=>{if(e.code==='ENOENT'||e.code==='ENOTDIR')return null;throw e});
export async function subdomainSources(root){
 const found=new Map();
 for(const rel of [SUBDOMAIN_ROOT,LEGACY_SUBDOMAIN_ROOT]){
  // Refuse symlinked parent folders as well as symlinked individual apps.
  if(rel===SUBDOMAIN_ROOT&&!(await lstat(path.join(root,'categories')))?.isDirectory())continue;
  const base=path.join(root,rel);
  if(!(await lstat(base))?.isDirectory())continue;
  for(const entry of await fs.readdir(base,{withFileTypes:true})){
   if(found.has(entry.name)||!slug.test(entry.name)||!entry.isDirectory()||entry.isSymbolicLink())continue;
   const dir=path.join(base,entry.name);
   if(!(await lstat(path.join(dir,'index.html')))?.isFile())continue;
   found.set(entry.name,dir);
  }
 }
 return found;
}
