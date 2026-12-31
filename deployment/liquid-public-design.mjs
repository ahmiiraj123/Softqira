// Public browsing and tool shells; not independent apps or private backend pages.
import fs from 'node:fs/promises';
import path from 'node:path';
const ICONS={
 home:'<path d="m3 10 9-7 9 7v11h-6v-7H9v7H3z"/>',
 tools:'<path d="M14.7 6.2a4.4 4.4 0 0 0-6.4 5.7l-5.5 5.5a2.2 2.2 0 0 0 3.2 3.1l5.5-5.5a4.4 4.4 0 0 0 5.7-6.4l-3.1-2.5 3.1-3Z"/>',
 apps:'<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M3 9h18m-12 4h3m-3 3h6"/>',
 games:'<path d="M7 7h10a5 5 0 0 1 5 5l-1 5a2 2 0 0 1-3 1l-3-3H9l-3 3a2 2 0 0 1-3-1l-1-5a5 5 0 0 1 5-5ZM6 11h4m-2-2v4m7-1h.01m3 2h.01"/>',
 categories:'<rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/>',
 about:'<circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10h.01"/>',
 search:'<circle cx="11" cy="11" r="7"/><path d="m16 16 5 5"/>'
};
const icon=key=>'<svg class="sq-l-nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+ICONS[key]+'</svg>';
const toggle='<button id="sq-l-search-toggle" type="button" class="sq-l-search-toggle btn quiet" aria-label="Search Softqira" aria-expanded="false" aria-controls="sq-l-search-panel">'+icon('search')+'<span>Search</span></button>';
const formRE=/<form id="site-search-form"[\s\S]*?<\/form>/;
const sectionRE=/<section class="site-search-section"[^>]*>[\s\S]*?<\/section>/;
export function liquidPublicHTML(html,searchSection=''){
 if(!/<header class="top sq-public-header">/.test(html)||!/<nav[^>]*aria-label="Mobile navigation"/.test(html))return html;
 html=html.replace(/<body([^>]*)>/i,(_,attrs)=>/<body[^>]*sq-liquid/i.test('<body'+attrs+'>')?'<body'+attrs+'>':/class="/.test(attrs)?'<body'+attrs.replace(/class="([^"]*)"/,'class="$1 sq-liquid"')+'>':'<body'+attrs+' class="sq-liquid">');
 const localSearch=sectionRE.test(html);
 if(!localSearch&&searchSection){html=html.replace(/(<main\b[^>]*>)/i,'$1'+searchSection);if(!html.includes('/assets/site-search.js'))html=html.replace('</head>','<script defer src="/assets/site-search.js?v=pages1"></script> </head>');if(!html.includes('/assets/home-search.js'))html=html.replace('</head>','<link rel="stylesheet" href="/assets/home-search.css?v=pages1"><script defer src="/assets/home-search.js?v=pages1"></script></head>')}
 const form=html.match(sectionRE)?.[0].match(formRE)?.[0]||'';
 if(form)html=html.replace(sectionRE,s=>s.replace(formRE,'').replace('class="site-search-section"','class="site-search-section" id="sq-l-search-panel" inert aria-hidden="true"'));
 const searchControl=form?'<div class="sq-l-search-control" id="sq-l-search-control">'+form.replace('<form ','<form inert aria-hidden="true" ').replace('placeholder="Search Softqira…"','placeholder="Search…"')+toggle+'</div>':'';
 html=html.replace(/(<body[^>]*>)/i,'$1<div class="sq-l-wallpaper" aria-hidden="true"></div>');
 html=html.replace('</head>','<link rel="preload" href="/assets/liquid-scene.webp" as="image"><link rel="stylesheet" href="/assets/liquid-public.css?v=edge1"><script defer src="/assets/liquid-public.js?v=6"></script><script defer src="/assets/liquid-refraction.js?v=edge1"></script><link rel="stylesheet" href="/assets/glass-controls.css?v=2"><link rel="stylesheet" href="/assets/liquid-edge.css?v=edge1"><script defer src="/assets/glass-controls.js?v=2"></script></head>');
 return html.replace(/<header class="top sq-public-header">[\s\S]*?<\/header>/,head=>head.replace(/<nav class="sq-public-nav" aria-label="Main navigation">[\s\S]*?<\/nav>/,nav=>{
   let next=nav.replace(/(<a\b[^>]*data-site-nav="(home|tools|apps|categories|about)"[^>]*>)([^<]+)(<\/a>)/g,(_,a,key,label,z)=>a+icon(key)+'<span>'+label+'</span>'+z);
   next=next.replace(/(<a\b[^>]*data-site-nav="categories")/,'<a class="sq-l-games-link" href="https://games.softqira.com/">'+icon('games')+'<span>Games</span></a>$1');
   return '<span class="sq-l-library-label">Library</span>'+next;
 }).replace('<div class="sq-header-actions">',searchControl+'<div class="sq-l-account-card"><span class="sq-l-account-title">Your account</span><p>Manage your profile and favourites.</p><div class="sq-header-actions">').replace('</div></div></header>','</div></div></div></header>'));
}
export async function applyLiquidPublicDesign(out){
 const home=await fs.readFile(path.join(out,'index.html'),'utf8'),section=home.match(sectionRE)?.[0]||'';
 const files=['index.html','tools/index.html','tools/qr/index.html','tools/pdf-lock.html','tools/pdf-unlock.html','tools/reel/index.html','apps.html','portfolio.html','about.html','privacy.html','categories/index.html','contact/index.html'];
 for(const folder of ['products','categories/page'])for(const entry of await fs.readdir(path.join(out,folder),{withFileTypes:true}).catch(()=>[]))if(entry.isDirectory())files.push(folder+'/'+entry.name+'/index.html');
 for(const file of files){const p=path.join(out,file);let html;try{html=await fs.readFile(p,'utf8')}catch(e){if(e.code==='ENOENT')continue;throw e}await fs.writeFile(p,liquidPublicHTML(html,section));}
}
