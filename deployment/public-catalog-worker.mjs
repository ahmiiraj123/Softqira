import fs from 'node:fs/promises';
import path from 'node:path';

// Pages advanced-mode bundle. The existing QR gate keeps its exact check
// order and its route includes; only this one read-only API is added.
export async function writePublicCatalogWorker(out,hasQr){
 const [ranking,catalog,gate]=await Promise.all([
  fs.readFile(new URL('../assets/site-search.js',import.meta.url),'utf8'),
  fs.readFile(new URL('../shared/public-catalog.mjs',import.meta.url),'utf8'),
  hasQr?fs.readFile(new URL('../shared/project-gate.mjs',import.meta.url),'utf8'):''
 ]);
 const qr=hasQr?`
const qrGate=makeGate("qrcode",async(endpoint,options)=>{
 const status=await fetch(endpoint,options);if(!status.ok)return status;
 const data=await status.json();if(data.locked!==false)return Response.json(data);
 const tool=await fetch(STATUS_ORIGIN+"/api/tools/qrcode",options);
 if(tool.status===404)return Response.json({locked:true});
 if(!tool.ok)return tool;const item=await tool.json();
 return Response.json({locked:item.status!=="open"});
});
`:'';
 const worker=gate+'\n'+ranking+'\n'+catalog+'\n'+qr+`
const publicCatalog=makePublicCatalog();
export default {async fetch(request,env,ctx){
 const pathname=new URL(request.url).pathname;
 if(pathname==="/api/public-catalog"||pathname==="/api/discover-products")return publicCatalog(request,env);
`+(hasQr?' if(pathname==="/tools/qr"||pathname.startsWith("/tools/qr/"))return qrGate.fetch(request,env,ctx);\n':'')+`
 return env.ASSETS.fetch(request);
}};
`;
 await fs.writeFile(path.join(out,'_worker.js'),worker);
 await fs.writeFile(path.join(out,'_routes.json'),JSON.stringify({version:1,include:['/api/public-catalog','/api/discover-products',...(hasQr?['/tools/qr','/tools/qr/*']:[])],exclude:[]}));
}
