// Only deliberately placed, same-origin content under categories/.
import fs from 'node:fs/promises';
import path from 'node:path';
const slugPattern=/^[a-z0-9](?:[a-z0-9-]{0,58}[a-z0-9])?$/;
const reserved=new Set('accounts accounts-source admin apps assets backend build categories config database db deployment dist dist-sites docs functions hisab node_modules portfolio private profile products qa reel scripts secrets server shared subdomains supabase test tests tools web-apps'.split(' '));
const builtin={
 tools:{name:'Tools',description:'Useful browser-based tools for creators and businesses.',href:'/tools/',button:'Browse tools',icon:'tools'},
 subdomains:{name:'Web Apps',description:'Explore our standalone applications and their live availability.',href:'/apps',button:'Browse web apps',icon:'apps'},
 portfolio:{name:'Portfolio',description:'Discover our services, industries, design and custom software expertise.',href:'/portfolio',button:'View portfolio',icon:'portfolio'}
};
const icons={
 tools:'<path d="M14 6a4 4 0 0 0-5 5l-6 6 4 4 6-6a4 4 0 0 0 5-5l-3 3-3-3z"/>',
 apps:'<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M3 9h18m-12 3v5"/>',
 portfolio:'<rect x="3" y="7" width="18" height="14" rx="2"/><path d="M8 7V4h8v3m-13 6h18"/>',
 games:'<path d="M7 7h10c3 0 5 4 5 8s-3 5-6 1H8c-3 4-6 3-6-1s2-8 5-8zM6 12h6m-3-3v6m7-3h.01m3 2h.01"/>',
 rentals:'<path d="m3 10 9-7 9 7v11h-6v-7H9v7H3z"/>',
 generic:'<rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/>'
};
const iconFor=slug=>slug.startsWith('game')?'games':/rent|property|housing/.test(slug)?'rentals':'generic';
const title=slug=>slug.split('-').map(word=>word[0].toUpperCase()+word.slice(1)).join(' ');
const realFile=async p=>{try{return (await fs.lstat(p)).isFile()}catch(e){if(e.code==='ENOENT')return false;throw e}};
const realDir=async p=>{try{return (await fs.lstat(p)).isDirectory()}catch(e){if(e.code==='ENOENT')return false;throw e}};
const directories=async dir=>!await realDir(dir)?[]:(await fs.readdir(dir,{withFileTypes:true})).filter(e=>e.isDirectory()&&!e.isSymbolicLink()&&slugPattern.test(e.name)&&!reserved.has(e.name)).map(e=>e.name).sort();
const descriptor=async(dir,names)=>{for(const name of names){const p=path.join(dir,name);if(await realFile(p)){const v=JSON.parse(await fs.readFile(p,'utf8'));if(!v||typeof v!=='object'||Array.isArray(v))throw Error('Invalid category descriptor: '+p);return v}}return {}};
const clean=(v,n)=>typeof v==='string'?v.trim().slice(0,n):'';
// Folder placement is opt-in. An optional descriptor can withhold publication.
const published=v=>v.published!==false&&!['hidden','locked','draft','unpublished','disabled'].includes(String(v.status||'').toLowerCase());
const meta=(v,slug,href)=>({slug,name:clean(v.name,100)||title(slug),description:clean(v.description,500)||'Explore '+title(slug)+' on Softqira.',keywords:clean(Array.isArray(v.keywords)?v.keywords.join(' '):v.keywords,300),href});
const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const icon=(name)=>'<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(Object.hasOwn(icons,name)?icons[name]:icons.generic)+'</svg>';
export async function discoverCategories(root){
 const source=path.join(root,'categories'),found=[];
 for(const slug of await directories(source)){
  const dir=path.join(source,slug),v=await descriptor(dir,['category.json']);
  if(!published(v))continue;
  const items=[];
  for(const id of await directories(dir)){
   const item=path.join(dir,id),data=await descriptor(item,['item.json','game.json']);
   if(!published(data)||!await realFile(path.join(item,'index.html')))continue;
   items.push(meta(data,id,'/'+slug+'/'+id+'/'));
  }
  found.push({...meta(v,slug,'/'+slug+'/'),icon:Object.hasOwn(icons,v.icon)?v.icon:iconFor(slug),button:clean(v.button,80)||'Browse '+(clean(v.name,100)||title(slug)),itemLabel:clean(v.itemLabel,40)||(slug==='games'?'Game':'Item'),items});
 }
 return found;
}
export async function registeredBuiltins(root){
 const source=path.join(root,'categories');
 return Promise.all(Object.entries(builtin).map(async ([slug,base])=>{
  const dir=path.join(source,slug),v=await descriptor(dir,['category.json']);
  // Existing routes remain available, even if their optional registration folder is absent.
  return {...base,slug,name:clean(v.name,100)||base.name,description:clean(v.description,500)||base.description,button:clean(v.button,80)||base.button,icon:Object.hasOwn(icons,v.icon)?v.icon:base.icon};
 }));
}
export function categoryCard(c){return '<article class="card"><div class="iconbox" aria-hidden="true">'+icon(c.icon)+'</div><h3>'+esc(c.name)+'</h3><p>'+esc(c.description)+'</p><a class="btn '+(c.slug==='portfolio'?'quiet':'primary')+'" href="'+esc(c.href)+'">'+esc(c.button)+' →</a></article>'}
export function itemCards(c){if(!c.items.length)return '<section class="card" aria-label="'+esc(c.name)+'"><p>There is nothing in this category yet.</p></section>';return '<section class="grid" aria-label="'+esc(c.name)+'">'+c.items.map(i=>'<article class="card"><h2>'+esc(i.name)+'</h2><p>'+esc(i.description)+'</p><a class="btn primary" href="'+esc(i.href)+'">Open '+esc(i.name)+' →</a></article>').join('')+'</section>'}
export function defaultCategoryHTML(c){return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>'+esc(c.name)+' | Softqira</title><link rel="stylesheet" href="/assets/platform.css?v=brand3"><script defer src="/assets/analytics-preferences.js?v=2"></script></head><body><header class="top"><div class="shell"><a class="brand" href="/">SOFTQIRA</a><a class="btn quiet" href="/">Home</a></div></header><main class="shell"><section class="section-head"><div><h1>'+esc(c.name)+'</h1><p class="subtitle">'+esc(c.description)+'</p></div></section><!-- sq-category-items --><footer><a href="/privacy">Privacy Policy</a><a href="/privacy#analytics-preferences" data-cookie-settings>Cookie settings</a></footer></main></body></html>'}
export function renderCategoryCards(html,categories){
 const marker='aria-label="Explore Softqira">';
 const start=html.indexOf(marker),end=html.indexOf('</section>',start);
 if(start<0||end<0)return html; // Legacy minimal build fixtures.
 return html.slice(0,start+marker.length)+categories.slice(0,4).map(categoryCard).join('')+html.slice(end,end+10)+'<p class="category-view-all"><a class="btn quiet" href="/categories/">View All Categories →</a></p>'+html.slice(end+10);
}

export const categoryPageSize=12;
const directoryHref=page=>page===1?'/categories/':'/categories/page/'+page+'/';
export function categoryDirectoryHTML(categories,page,sharedHeader){
 const pages=Math.max(1,Math.ceil(categories.length/categoryPageSize)),start=(page-1)*categoryPageSize;
 if(!Number.isInteger(page)||page<1||page>pages)throw Error('Invalid category page');
 const header=sharedHeader.match(/<header\b[\s\S]*?<\/header>/i)?.[0],dock=sharedHeader.match(/<nav\b[^>]*aria-label="Mobile navigation"[\s\S]*?<\/nav>/i)?.[0];
 if(!header||!dock)throw Error('Invalid shared header');
 const button=(n,label)=>'<a class="btn quiet" href="'+directoryHref(n)+'">'+label+'</a>';
 const pagination='<nav aria-label="Category pagination" class="category-pagination">'+(page>1?button(page-1,'← Previous'):'')+'<span aria-current="page">Page '+page+' of '+pages+'</span>'+(page<pages?button(page+1,'Next →'):'')+'</nav>';
 return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>All Categories'+(page>1?' – Page '+page:'')+' | Softqira</title><link rel="canonical" href="https://www.softqira.com'+directoryHref(page)+'"><link rel="stylesheet" href="/assets/platform.css?v=header1-dock2"><style>.category-pagination{display:flex;align-items:center;justify-content:center;gap:16px;flex-wrap:wrap;margin:32px 0}.category-pagination span{font-weight:600}</style><script defer src="/assets/analytics-preferences.js?v=2"></script><script defer src="/assets/platform.js?v=header1-dock2"></script></head><body>'+header+'<main class="shell"><section class="section-head"><div><h1>All Categories</h1><p class="subtitle">Explore '+categories.length+' categories on Softqira.</p></div><a class="btn quiet" href="/">← Home</a></section><section class="grid" aria-label="All categories">'+categories.slice(start,start+categoryPageSize).map(categoryCard).join('')+'</section>'+pagination+'<footer><a href="/privacy">Privacy Policy</a><a href="/privacy#analytics-preferences" data-cookie-settings>Cookie settings</a></footer></main>'+dock+'</body></html>';
}
