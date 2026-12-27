export const FAVICON_ORIGIN='https://br-sweet-art-bhqxcw1e-platform.compute.c-10.eu-central-1.aws.neon.tech';
export const FAVICON_URL=FAVICON_ORIGIN+'/api/favicon';
export function usesSharedBrand(slug,registry){return ['main','admin','tools'].includes(slug)||registry?.accountModes?.[slug]==='shared'}
export function sharedFaviconHTML(html){
 const link='<link rel="icon" type="image/png" data-sq-brand-favicon="true" href="'+FAVICON_URL+'">';
 if(!/<head\b[^>]*>/i.test(html))return html;
 let out=html.replace(/<link\b[^>]*>/gi,tag=>{const rel=/\brel\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(tag);return (rel?.[1]||rel?.[2]||rel?.[3]||'').toLowerCase().split(/\s+/).includes('icon')?'':tag});
 out=out.replace(/<meta\b[^>]*http-equiv=["']Content-Security-Policy["'][^>]*>/gi,tag=>tag.replace(/(content\s*=\s*")([^"]*)(")/i,(_,pre,csp,post)=>{
  if(csp.includes(FAVICON_ORIGIN))return pre+csp+post;
  if(/(?:^|;)\s*img-src\s+/i.test(csp))csp=csp.replace(/((?:^|;)\s*img-src\s+)([^;]*)/i,(_,prefix,src)=>prefix+src.trim().replace(/(?:^|\s)'none'(?=\s|$)/g,'').trim()+' '+FAVICON_ORIGIN);
  else{const def=/(?:^|;)\s*default-src\s+([^;]+)/i.exec(csp);if(def)csp=csp.replace(/;\s*$/,'')+'; img-src '+def[1].trim().replace(/(?:^|\s)'none'(?=\s|$)/g,'').trim()+' '+FAVICON_ORIGIN;}
  return pre+csp+post
 }));
 return out.replace(/<head\b[^>]*>/i,tag=>tag+link);
}
