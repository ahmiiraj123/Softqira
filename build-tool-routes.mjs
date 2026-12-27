import fs from 'node:fs';
import path from 'node:path';
import {toolRoute} from './provision.mjs';
export function generateRoutes(files){
 const routes=[],seen=new Set();
 for(const {file,html} of files){
  if(!/^tools\/[a-zA-Z0-9_-]+(?:\.html|\/index\.html)$/.test(file)||file==='tools/index.html'||file==='tools/reel/index.html')continue;
  if(/<meta\s+[^>]*name=["']softqira-tool["'][^>]*content=["']false["']/i.test(html)||/<meta\s+[^>]*content=["']false["'][^>]*name=["']softqira-tool["']/i.test(html))continue;
  const canonical='/tools'+toolRoute(file);if(seen.has(canonical))throw Error('Duplicate public tool URL '+canonical);seen.add(canonical);
  if(file.endsWith('/index.html')){if(canonical!=='/'+file.slice(0,-'/index.html'.length))routes.push(canonical+' '+canonical+'/ 302',canonical+'/ /'+file+' 200',canonical+'/* /'+file.slice(0,-'index.html'.length)+':splat 200');}
  else if(canonical!=='/'+file.slice(0,-'.html'.length))routes.push(canonical+' /'+file+' 200');
 }
 return routes;
}
function collect(dir,root){if(!fs.existsSync(dir))return [];const result=[];for(const entry of fs.readdirSync(dir,{withFileTypes:true})){if(entry.name.startsWith('.')||entry.isSymbolicLink())continue;const p=path.join(dir,entry.name);if(entry.isDirectory())result.push(...collect(p,root));else if(entry.isFile()&&p.endsWith('.html'))result.push({file:path.relative(root,p).replaceAll(path.sep,'/'),html:fs.readFileSync(p,'utf8').slice(0,30000)});}return result}
if(process.argv[1]&&process.argv[1].endsWith('build-tool-routes.mjs')&&process.argv[2]){
 const root=path.resolve(process.argv[2]);const lines=generateRoutes(collect(path.join(root,'tools'),root));fs.appendFileSync(path.join(root,'_redirects'),lines.length?lines.join('\n')+'\n':'');console.log('Public tool aliases generated:',lines.length);
}
