import {mountPublicSiteInsights} from './school-public-site-insights.mjs?v=1';

const originAllowed='https://schools-workspace-live.pages.dev';
const apiOrigin='https://rjtqpzdybheyvbobelml.supabase.co';
const pages=new Map(Object.entries({
 '/dawn-science-school':'home','/dawn-science-school-about':'about','/dawn-science-school-branches':'branches',
 '/dawn-science-school-admissions':'admissions','/dawn-science-school-jobs':'jobs','/dawn-science-school-contact':'contact'
}));
const buckets={page_visit:[null],scroll:['25','50','75','100'],active_time:['15-29s','30-59s','60s+']};
export const dawnAnalyticsPage=path=>typeof path==='string'?pages.get(path.replace(/\.html$/,''))??null:null;

export function mountDawnStaticAnalytics(root,{origin,path,config,mount=mountPublicSiteInsights,fetchFn=globalThis.fetch}={}){
 const page=dawnAnalyticsPage(path);
 if(!root||!page||![originAllowed,'https://schools.softqira.com'].includes(origin)||config?.websiteAnalyticsEnabled===false||config?.url!==apiOrigin||
    !/^sb_publishable_[a-z0-9_-]{1,120}$/i.test(config.key??'')||typeof fetchFn!=='function')return null;
 return mount(root,{slug:'dsc',page,send:payload=>{
  const {p_analytics_consent:consented,p_event:event,p_bucket:bucket=null}=payload??{};
  if(consented!==true||!Object.hasOwn(buckets,event)||!buckets[event].includes(bucket))return;
  return fetchFn(apiOrigin+'/rest/v1/rpc/schools_record_dawn_static_site_event',{
   method:'POST',credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',keepalive:true,
   headers:{apikey:config.key,'Content-Type':'application/json'},
   body:JSON.stringify({p_route:path,p_event:event,p_analytics_consent:true,p_bucket:bucket})
  });
 }});
}
const slot=globalThis.document?.getElementById('dawn-analytics');
if(slot)mountDawnStaticAnalytics(slot,{origin:location.origin,path:location.pathname,config:window.SCHOOLS_PILOT});
