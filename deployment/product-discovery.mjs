import fs from 'node:fs/promises';
import path from 'node:path';
import {injectDiscovery,allowDiscoveryPolicy,discoveryCSS,discoveryClient} from './links/product-discovery.mjs';

export async function applyDiscovery(out,entries){
 let count=0;
 for(const [name,slug] of entries){
  const location=path.join(out,name),html=await fs.readFile(location,'utf8').catch(e=>{if(e.code==='ENOENT')return '';throw e});
  const next=injectDiscovery(html,slug);
  if(next!==html){await fs.writeFile(location,next);count++}
 }
 if(!count)return;
 await Promise.all([fs.writeFile(path.join(out,'sq-discovery.css'),discoveryCSS),fs.writeFile(path.join(out,'sq-discovery.js'),discoveryClient)]);
 // Widen only the existing connect-src to this exact read-only public path.
 // Other origins, scripts, frame access and authorisation are untouched.
 const headers=path.join(out,'_headers');
 const original=await fs.readFile(headers,'utf8').catch(e=>{if(e.code==='ENOENT')return '';throw e});
 const next=original.replace(/(Content-Security-Policy:\s*)([^\r\n]*)/gi,(_,a,b)=>a+allowDiscoveryPolicy(b));
 if(next!==original)await fs.writeFile(headers,next);
}
