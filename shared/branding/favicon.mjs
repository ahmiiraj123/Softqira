export const FAVICON_ORIGIN='https://br-sweet-art-bhqxcw1e-platform.compute.c-10.eu-central-1.aws.neon.tech';
// The old function favicon route is unavailable; publish the verified official PNG locally.
export const FAVICON_URL='/assets/softqira-favicon.png?v=brand3';
export function usesSharedBrand(slug,registry){return ['main','admin','tools'].includes(slug)||registry?.accountModes?.[slug]==='shared'}
export function sharedFaviconHTML(html){
 const link='<link rel="icon" type="image/png" data-sq-brand-favicon="true" href="'+FAVICON_URL+'">'+(/<link\b[^>]*\brel=["']apple-touch-icon["']/i.test(html)?'':'<link rel="apple-touch-icon" href="/assets/softqira-icon-apple-180.png?v=brand3">');
 // Some legacy browser tools have an implicit head (doctype followed by metadata).
 if(!/<head\b[^>]*>/i.test(html)&&!/^\s*<!doctype html\b/i.test(html))return html;
 let out=html.replace(/<link\b[^>]*>/gi,tag=>{const rel=/\brel\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(tag);return (rel?.[1]||rel?.[2]||rel?.[3]||'').toLowerCase().split(/\s+/).includes('icon')?'':tag});
 out=out.replace(/<meta\b[^>]*http-equiv=["']Content-Security-Policy["'][^>]*>/gi,tag=>tag.replace(/(content\s*=\s*")([^"]*)(")/i,(_,pre,csp,post)=>{
  if(csp.includes(FAVICON_ORIGIN))return pre+csp+post;
  if(/(?:^|;)\s*img-src\s+/i.test(csp))csp=csp.replace(/((?:^|;)\s*img-src\s+)([^;]*)/i,(_,prefix,src)=>prefix+src.trim().replace(/(?:^|\s)'none'(?=\s|$)/g,'').trim()+' '+FAVICON_ORIGIN);
  else{const def=/(?:^|;)\s*default-src\s+([^;]+)/i.exec(csp);if(def)csp=csp.replace(/;\s*$/,'')+'; img-src '+def[1].trim().replace(/(?:^|\s)'none'(?=\s|$)/g,'').trim()+' '+FAVICON_ORIGIN;}
  return pre+csp+post
 }));
 return /<head\b[^>]*>/i.test(out)?out.replace(/<head\b[^>]*>/i,tag=>tag+link):out.replace(/^\s*<!doctype html[^>]*>/i,tag=>tag+link);
}
