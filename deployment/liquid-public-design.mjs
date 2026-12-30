// Deliberately limited to the public catalogue/marketing layer.
// No modification of shared authentication, security workers or tool editors.
import fs from 'node:fs/promises';
import path from 'node:path';
const ICONS={
 home:'<path d="m3 10 9-7 9 7v11h-6v-7H9v7H3z"/>',
 tools:'<path d="M14.7 6.2a4.4 4.4 0 0 0-6.4 5.7l-5.5 5.5a2.2 2.2 0 0 0 3.2 3.1l5.5-5.5a4.4 4.4 0 0 0 5.7-6.4l-3.1 3.1-2.5-2.5 3.1-3Z"/>',
 apps:'<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M3 9h18m-12 4h3m-3 3h6"/>',
 games:'<path d="M7 7h10a5 5 0 0 1 5 5l-1 5a2 2 0 0 1-3 1l-3-3H9l-3 3a2 2 0 0 1-3-1l-1-5a5 5 0 0 1 5-5ZM6 11h4m-2-2v4m7-1h.01m3 2h.01"/>',
 portfolio:'<rect x="3" y="7" width="18" height="14" rx="2"/><path d="M8 7V4h8v3m-13 6h18"/>',
 about:'<circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10h.01"/>'
};
const icon=key=>'<svg class="sq-l-nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+ICONS[key]+'</svg>';
export function liquidPublicHTML(html){
 if(!/<header class="top sq-public-header">/.test(html)||!/<nav[^>]*aria-label="Mobile navigation"/.test(html))return html;
 html=html.replace(/<body([^>]*)>/i,(_,attrs)=>/<body[^>]*sq-liquid/i.test('<body'+attrs+'>')?'<body'+attrs+'>':/class="/.test(attrs)?'<body'+attrs.replace(/class="([^"]*)"/,'class="$1 sq-liquid"')+'>':'<body'+attrs+' class="sq-liquid">');
 html=html.replace('</head>','<link rel="stylesheet" href="/assets/liquid-public.css?v=1"><script defer src="/assets/liquid-public.js?v=1"></script></head>');
 return html.replace(/<header class="top sq-public-header">[\s\S]*?<\/header>/,head=>head.replace(/<nav class="sq-public-nav" aria-label="Main navigation">[\s\S]*?<\/nav>/,nav=>{
   let next=nav.replace(/(<a\b[^>]*data-site-nav="(home|tools|apps|portfolio|about)"[^>]*>)([^<]+)(<\/a>)/g,(_,a,key,label,z)=>a+icon(key)+'<span>'+label+'</span>'+z);
   next=next.replace(/(<a\b[^>]*data-site-nav="portfolio")/,'<a class="sq-l-games-link" href="https://games.softqira.com/">'+icon('games')+'<span>Games</span></a>$1');
   return '<span class="sq-l-library-label">Library</span>'+next;
 }).replace('<div class="sq-header-actions">','<div class="sq-l-account-card"><span class="sq-l-account-title">Your account</span><p>Manage your profile and favourites.</p><div class="sq-header-actions">').replace('</div></div></header>','</div></div></div></header>'));
}
export async function applyLiquidPublicDesign(out){
 const files=['index.html','tools/index.html','tools/reel/index.html','apps.html','portfolio.html','about.html','privacy.html','categories/index.html'];
 for(const folder of ['products','categories/page'])for(const entry of await fs.readdir(path.join(out,folder),{withFileTypes:true}).catch(()=>[]))if(entry.isDirectory())files.push(folder+'/'+entry.name+'/index.html');
 for(const file of files){const p=path.join(out,file);let html;try{html=await fs.readFile(p,'utf8')}catch(e){if(e.code==='ENOENT')continue;throw e}await fs.writeFile(p,liquidPublicHTML(html));}
}
