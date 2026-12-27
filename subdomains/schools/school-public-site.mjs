const host='https://rjtqpzdybheyvbobelml.supabase.co';
const pages=Object.freeze({
 home:{label:'Home',sections:{welcome:'Welcome',highlights:'School highlights'}},
 about:{label:'About',sections:{mission:'Our mission',values:'Our values'}},
 branches:{label:'Branches',sections:{overview:'Our branches',visits:'Planning a visit'}},
 admissions:{label:'Admissions',sections:{steps:'Admissions steps',requirements:'Requirements'}},
 jobs:{label:'Jobs',sections:{working_here:'Working here',application_process:'Application process'}},
 contact:{label:'Contact',sections:{enquiries:'Enquiries',visiting:'Visiting the school'}}
});
const presets=new Set(['sage','navy','indigo','stone']);
const slugValid=slug=>typeof slug==='string'&&slug.length<=80&&slug===slug.trim()&&/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug);
const pageValid=page=>typeof page==='string'&&Object.hasOwn(pages,page);

export function parsePublicSitePath(path){
 if(typeof path!=='string'||path.length>110)return null;
 const match=/^\/school\/([a-z0-9-]+)(?:\/([a-z]+))?\/?$/.exec(path);
 if(!match||match[0]!==path||!slugValid(match[1]))return null;
 const page=match[2]??'home';
 return pageValid(page)?{slug:match[1],page}:null;
}
export function publicSiteHref(slug,page='home'){
 return slugValid(slug)&&pageValid(page)?'/school/'+slug+(page==='home'?'':'/'+page):null;
}
const bounded=(x,n,required=false)=>typeof x==='string'&&x.length<=n*2&&[...x].length<=n&&(!required||x.trim().length>0);
export function validatePublicSitePage(value,route){
 if(!route||!publicSiteHref(route.slug,route.page)||!value||Array.isArray(value)||typeof value!=='object')return null;
 const {slug,school_name,page,title,content,preset,sections,published_at}=value;
 if(slug!==route.slug||page!==route.page||!bounded(school_name,500,true)||!bounded(title,100,true)||!bounded(content,2000)
  ||!presets.has(preset)||!bounded(published_at,70,true)||!Number.isFinite(Date.parse(published_at))||!Array.isArray(sections))return null;
 const allowed=Object.keys(pages[page].sections);
 if(sections.length>allowed.length)return null;
 const seen=new Set();
 for(const section of sections){
  if(!section||!allowed.includes(section.key)||seen.has(section.key)||!bounded(section.text,1000,true))return null;
  seen.add(section.key);
 }
 return {slug,school_name,page,title,content,preset,sections:allowed.filter(key=>seen.has(key)).map(key=>({key,text:sections.find(s=>s.key===key).text})),published_at};
}
export async function fetchPublicSitePage(route,{config,fetchFn=globalThis.fetch,signal}={}){
 if(!route||!publicSiteHref(route.slug,route.page)||config?.url!==host||!/^sb_publishable_[A-Za-z0-9_-]{1,120}$/.test(config.key||'')||typeof fetchFn!=='function')return null;
 try{
  const response=await fetchFn(host+'/rest/v1/rpc/schools_public_site_page',{
   method:'POST',credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',
   headers:{apikey:config.key,'Content-Type':'application/json',Accept:'application/json'},
   body:JSON.stringify({p_slug:route.slug,p_page:route.page}),signal
  });
  if(!response.ok)return null;
  return validatePublicSitePage(await response.json(),route);
 }catch{return null;}
}
const add=(parent,tag,{text,cls,attrs}={})=>{
 const node=parent.ownerDocument.createElement(tag);
 if(text!==undefined)node.textContent=text;
 if(cls)node.className=cls;
 for(const [key,value] of Object.entries(attrs??{}))node.setAttribute(key,value);
 parent.append(node);return node;
};
const link=(parent,href,text,attrs={})=>add(parent,'a',{text,attrs:{...attrs,href}});
const nav=(container,site)=>{
 for(const [key,{label}] of Object.entries(pages)){
  link(container,publicSiteHref(site.slug,key),label,key===site.page?{'aria-current':'page'}:{});
 }
};
export function renderPublicSchoolSite(root,site){
 root.replaceChildren();
 if(!site){
  const main=add(root,'main',{cls:'public-unavailable',attrs:{id:'public-main',tabindex:'-1'}});
  add(main,'h1',{text:'School website unavailable'});
  add(main,'p',{text:'This page is not available. Check the address or try again later.'});
  root.ownerDocument.title='School website unavailable';
  return;
 }
 root.ownerDocument.title=site.title+' | '+site.school_name;
 const body=add(root,'div',{cls:'public-school theme-'+site.preset});
 link(body,'#public-main','Skip to content',{class:'public-skip'});
 const mast=add(body,'header',{cls:'public-mast'});
 const row=add(mast,'div',{cls:'public-wrap public-header'});
 const brand=link(row,publicSiteHref(site.slug),'',{class:'public-brand'});
 add(brand,'span',{text:[...site.school_name][0]?.toUpperCase()??'S',cls:'public-brand-mark',attrs:{'aria-hidden':'true'}});
 add(brand,'span',{text:site.school_name});
 nav(add(row,'nav',{cls:'public-nav',attrs:{'aria-label':'Main navigation'}}),site);
 const mobile=add(row,'details',{cls:'public-menu'});
 add(mobile,'summary',{text:'Menu'});
 nav(add(mobile,'nav',{attrs:{'aria-label':'Mobile navigation'}}),site);
 const main=add(body,'main',{attrs:{id:'public-main',tabindex:'-1'}});
 const hero=add(main,'section',{cls:'public-hero'});
 const frame=add(hero,'div',{cls:'public-wrap public-hero-content'});
 add(frame,'p',{text:site.school_name+' / '+pages[site.page].label,cls:'public-kicker'});
 add(frame,'h1',{text:site.title});
 if(site.content) add(frame,'p',{text:site.content,cls:'public-intro'});
 if(site.sections.length){
  const container=add(main,'div',{cls:'public-wrap public-section-grid'});
  for(const section of site.sections){
   const card=add(container,'section',{cls:'public-section',attrs:{'data-analytics-section':section.key}});
   add(card,'h2',{text:pages[site.page].sections[section.key]});
   add(card,'p',{text:section.text});
  }
 }
 if(site.page==='admissions'||site.page==='jobs'){
  const notice=add(main,'div',{cls:'public-wrap public-intake'});
  add(notice,'p',{text:site.page==='admissions'?'This page provides admissions information only. It does not accept online applications.':'This page provides careers information only. It does not accept online applications.'});
  const contact=link(notice,publicSiteHref(site.slug,'contact'),'See school contact information');
  contact.className='public-text-link';
 }
 const footer=add(body,'footer',{cls:'public-footer'});
 const foot=add(footer,'div',{cls:'public-wrap public-footer-row'});
 add(foot,'p',{text:site.school_name});
 link(foot,publicSiteHref(site.slug,'contact'),'Contact');
}

export async function mountPublicSchoolSite(root,{path,config,fetchFn,signal=globalThis.AbortSignal?.timeout?.(8000)}={}){
 const route=parsePublicSitePath(path);
 const page=await fetchPublicSitePage(route,{config,fetchFn,signal});
 renderPublicSchoolSite(root,page);
 if(page&&config?.websiteAnalyticsEnabled!==false){
  const {mountPublicSiteInsights}=await import('./school-public-site-insights.mjs?v=1');
  mountPublicSiteInsights(root,{slug:page.slug,page:page.page,
   send:payload=>(fetchFn??globalThis.fetch)(host+'/rest/v1/rpc/schools_record_public_site_event',{
    method:'POST',credentials:'omit',cache:'no-store',redirect:'error',keepalive:true,
    headers:{apikey:config.key,'content-type':'application/json'},body:JSON.stringify(payload)
   })
  });
 }
}
const root=globalThis.document?.getElementById('public-school-site');
if(root) await mountPublicSchoolSite(root,{path:location.pathname,config:globalThis.SCHOOLS_PILOT});
