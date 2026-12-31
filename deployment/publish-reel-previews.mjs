// Run in the separate publication job only. Artifact files are untrusted until
// validated. Never run browser/template code or ffmpeg with write credentials.
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {readSilentPreview,isWebP,readAnimatedWebP,MAX_REEL_CLIP_BYTES,MAX_REEL_POSTER_BYTES,MAX_REEL_MOTION_BYTES} from './reel-previews.mjs';
const idPattern=/^[A-Za-z0-9_-]{1,100}$/;
function optIn(html){
 return (html.match(/<meta\s+[^>]{1,500}>/gi)||[]).some(tag=>/\bname\s*=\s*["']softqira-reel-preview["']/i.test(tag)&&/\bcontent\s*=\s*["']public-default-v1["']/i.test(tag));
}
async function regular(file,max){
 const st=await fs.lstat(file);if(!st.isFile()||st.isSymbolicLink()||st.size<1||st.size>max)throw Error('Invalid preview artifact file: '+path.basename(file));
 return fs.readFile(file);
}
export async function publishReelPreviews(root,artifactDir){
 root=path.resolve(root);artifactDir=path.resolve(artifactDir);
 const entries=await fs.readdir(artifactDir,{withFileTypes:true});if(entries.length>300)throw Error('Too many preview artifacts');
 const pairs=new Map();
 for(const e of entries){
  const m=/^([A-Za-z0-9_-]{1,100})-(preview\.mp4|cover\.webp|motion\.webp)$/.exec(e.name);
  if(!m||!e.isFile()||e.isSymbolicLink())throw Error('Unexpected preview artifact: '+e.name);
  const [,id,kind]=m;if(!idPattern.test(id))throw Error('Invalid template ID');
  const pair=pairs.get(id)||{};if(pair[kind])throw Error('Duplicate preview artifact');
  pair[kind]=path.join(artifactDir,e.name);pairs.set(id,pair);
 }
 if(pairs.size>100)throw Error('Too many template previews');
 const validated=[];
 for(const [id,pair] of pairs){
  if(!pair['preview.mp4']||!pair['cover.webp'])throw Error('Preview and cover must arrive together: '+id);
  const template=path.join(root,'tools/reel',id==='intro'?'intro.html':'templates/'+id+'.html');
  const st=await fs.lstat(template);
  if(!st.isFile()||st.isSymbolicLink()||!(await fs.realpath(template)).startsWith(root+path.sep))throw Error('Unknown template: '+id);
  if(id!=='intro'&&!optIn(await fs.readFile(template,'utf8')))throw Error('Template did not declare a public visual preview: '+id);
  const clip=await regular(pair['preview.mp4'],MAX_REEL_CLIP_BYTES),poster=await regular(pair['cover.webp'],MAX_REEL_POSTER_BYTES);
  if(!readSilentPreview(clip)||!isWebP(poster)||poster.length>MAX_REEL_POSTER_BYTES)throw Error('Unsafe preview sidecar: '+id);
  const motion=pair['motion.webp']?await regular(pair['motion.webp'],MAX_REEL_MOTION_BYTES):null;
  if(motion&&!readAnimatedWebP(motion))throw Error('Unsafe animated preview sidecar: '+id);
  validated.push([id,clip,poster,motion]);
 }
 const dest=path.join(root,'tools/reel/media');await fs.mkdir(dest,{recursive:true});
 if((await fs.lstat(dest)).isSymbolicLink()||!(await fs.realpath(dest)).startsWith(root+path.sep))throw Error('Unsafe preview media destination');
 for(const [id,clip,poster,motion] of validated){
  for(const [suffix,bytes] of [['preview.mp4',clip],['cover.webp',poster],...(motion?[['motion.webp',motion]]:[])]){
   const target=path.join(dest,id+'-'+suffix),existing=await fs.lstat(target).catch(e=>{if(e.code==='ENOENT')return null;throw e});
   if(existing&&(!existing.isFile()||existing.isSymbolicLink()))throw Error('Unsafe preview target: '+id);
   await fs.writeFile(target,bytes);
  }
 }
 return validated.map(([id])=>id);
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 if(!process.argv[2])throw Error('Pass the isolated preview artifact directory');
 const ids=await publishReelPreviews(process.cwd(),process.argv[2]);console.log(JSON.stringify(ids));
}
