// Privacy-preserving aggregate-only reports. No account IDs, raw referrer URLs,
// request parameters, precise location, or user-entered content are returned.
const hex32=/^[a-f0-9]{32}$/i;
const publicPaths=['/','/index.html','/about','/about.html','/portfolio','/portfolio.html','/apps','/apps.html','/tools','/tools/','/tools/index.html','/products/table/','/products/chair/','/products/class/','/products/bite/','/products/health/','/products/hisab/','/products/circle/','/products/call/','/products/fit/','/products/qr/'];
const count=n=>Number.isFinite(Number(n))&&Number(n)>=0?Math.round(Number(n)):null;
const metric=n=>n!=null&&Number.isFinite(Number(n))&&Number(n)>=0?Math.round(Number(n)*100)/100:null;
export function publicAnalyticsConfig(env=process.env,{gpc=false,dnt=false}={}){
 const enabled=env.SQ_WEB_ANALYTICS_ENABLED==='true'&&hex32.test(env.CF_ANALYTICS_PUBLIC_TOKEN||'')&&!gpc&&!dnt;
 return enabled?{enabled:true,token:env.CF_ANALYTICS_PUBLIC_TOKEN}:{enabled:false};
}
export function analyticsRange(days,now=new Date()){
 if(!['7','30'].includes(String(days)))return null;
 const start=new Date(now);start.setUTCHours(0,0,0,0);start.setUTCDate(start.getUTCDate()-Number(days)+1);
 return{from:start.toISOString(),to:now.toISOString()};
}
export async function operationalAnalytics(q,range){
 const args=[range.from,range.to];
 const daily=(await q(`WITH days AS (SELECT generate_series(($1::timestamptz AT TIME ZONE 'UTC')::date,($2::timestamptz AT TIME ZONE 'UTC')::date,'1 day'::interval)::date AS day),
 registrations AS (SELECT ("createdAt" AT TIME ZONE 'UTC')::date AS day,count(*)::int AS n FROM neon_auth."user" WHERE "createdAt">=$1 AND "createdAt"<$2 GROUP BY 1),
 enquiries AS (SELECT (created_at AT TIME ZONE 'UTC')::date AS day,count(*)::int AS n FROM softqira_enquiries.enquiries WHERE created_at>=$1 AND created_at<$2 GROUP BY 1),
 saves AS (SELECT (created_at AT TIME ZONE 'UTC')::date AS day,count(*)::int AS n FROM sq_saves WHERE created_at>=$1 AND created_at<$2 GROUP BY 1)
 SELECT d.day::text AS date,coalesce(r.n,0) AS registrations,coalesce(e.n,0) AS enquiries,coalesce(s.n,0) AS "toolSaves"
 FROM days d LEFT JOIN registrations r USING(day) LEFT JOIN enquiries e USING(day) LEFT JOIN saves s USING(day) ORDER BY d.day`,args)).rows;
 const [status,tools]=await Promise.all([q("SELECT status AS label,count(*)::int AS count FROM softqira_enquiries.enquiries WHERE created_at>=$1 AND created_at<$2 GROUP BY status ORDER BY status",args),q("SELECT tool_id AS label,count(*)::int AS count FROM sq_saves WHERE created_at>=$1 AND created_at<$2 AND tool_id ~ '^[a-z0-9]([a-z0-9-]{0,98}[a-z0-9])?$' GROUP BY tool_id ORDER BY count DESC,tool_id LIMIT 10",args)]);
 return {daily,registrations:daily.reduce((n,r)=>n+Number(r.registrations),0),enquiries:daily.reduce((n,r)=>n+Number(r.enquiries),0),toolSaves:daily.reduce((n,r)=>n+Number(r.toolSaves),0),enquiryStatus:status.rows,topTools:tools.rows};
}
const dimensionFields={pages:'requestPath',countries:'countryName',devices:'deviceType',browsers:'userAgentBrowser',systems:'userAgentOS',referrers:'refererHost'};
const label=(key,v)=>{
 if(key==='pages')return publicPaths.includes(v)?v:null;
 if(key==='referrers'){
  if(!v)return 'Direct / unknown';
  if(typeof v!=='string'||v.length>120||!/^[a-z0-9.-]+$/i.test(v)||!v.includes('.')||v.endsWith('.local')||v==='softqira.com'||v.endsWith('.softqira.com')||/^\d+\.\d+\.\d+\.\d+$/.test(v))return null;
  return v;
 }
 return typeof v==='string'&&v.length<=100&&/^[\p{L}\p{N} _().+-]*$/u.test(v)?v||'Unknown':null;
};
export async function webAnalytics(range,env=process.env,transport=fetch){
 if(env.SQ_WEB_ANALYTICS_ENABLED!=='true')return{status:'disabled'};
 if(!hex32.test(env.CF_ANALYTICS_ACCOUNT_ID||'')||!hex32.test(env.CF_ANALYTICS_SITE_TAG||'')||typeof env.CF_ANALYTICS_READ_TOKEN!=='string'||env.CF_ANALYTICS_READ_TOKEN.length<10)return{status:'not-configured'};
 // Values are validated IDs, generated UTC timestamps and fixed public paths.
 const f='{siteTag:'+JSON.stringify(env.CF_ANALYTICS_SITE_TAG)+',requestHost:"www.softqira.com",requestPath_in:'+JSON.stringify(publicPaths)+',datetime_geq:'+JSON.stringify(range.from.replace(/\.\d+Z$/,'Z'))+',datetime_lt:'+JSON.stringify(range.to.replace(/\.\d+Z$/,'Z'))+'}';
 const group=(limit,orderBy)=>'(limit:'+limit+',filter:'+f+(orderBy?',orderBy:['+orderBy+']':'')+')';
 const wrap=body=>'{ viewer { accounts(filter:{accountTag:'+JSON.stringify(env.CF_ANALYTICS_ACCOUNT_ID)+'}) { '+body+' } } }';
 const query=async body=>{const r=await transport('https://api.cloudflare.com/client/v4/graphql',{method:'POST',headers:{Authorization:'Bearer '+env.CF_ANALYTICS_READ_TOKEN,'Content-Type':'application/json'},body:JSON.stringify({query:wrap(body)}),redirect:'error',signal:AbortSignal.timeout(12000)});if(!r.ok)throw Error('Analytics unavailable');const x=await r.json();if(x.errors?.length||!x.data?.viewer?.accounts?.[0])throw Error('Analytics unavailable');return x.data.viewer.accounts[0]};
 try{
  const basic='totals:rumPageloadEventsAdaptiveGroups'+group(1)+'{count sum{visits}} daily:rumPageloadEventsAdaptiveGroups'+group(31,'date_ASC')+'{count sum{visits} dimensions{date}} '+Object.entries(dimensionFields).map(([k,v])=>k+':rumPageloadEventsAdaptiveGroups'+group(10,'count_DESC')+'{count dimensions{'+v+'}}').join(' ');
  const a=await query(basic);if(!Array.isArray(a.totals)||!Array.isArray(a.daily))throw Error('Analytics response incomplete');
  const total=a.totals[0],pageviews=total?count(total.count):0,visits=total?count(total.sum?.visits):0;
  if(pageviews===null||visits===null)throw Error('Analytics response invalid');
  const daily=a.daily.map(r=>({date:r.dimensions?.date,pageviews:count(r.count),visits:count(r.sum?.visits)})).filter(r=>/^\d{4}-\d{2}-\d{2}$/.test(r.date||'')&&r.pageviews!=null&&r.visits!=null);
  const dimensions=Object.fromEntries(Object.entries(dimensionFields).map(([key,field])=>[key,(Array.isArray(a[key])?a[key]:[]).map(row=>({label:label(key,row.dimensions?.[field]),count:count(row.count)})).filter(row=>row.label!=null&&row.count!=null)]));
  let performance={};
  if(pageviews>0)try{const p=await query('perf:rumPerformanceEventsAdaptiveGroups'+group(1)+'{quantiles{pageLoadTimeP50 pageLoadTimeP95 firstContentfulPaintP75}} vitals:rumWebVitalsEventsAdaptiveGroups'+group(1)+'{quantiles{largestContentfulPaintP75 interactionToNextPaintP75 cumulativeLayoutShiftP75}}');const f=p.perf?.[0]?.quantiles||{},v=p.vitals?.[0]?.quantiles||{};performance={pageLoadP50Ms:metric(f.pageLoadTimeP50),pageLoadP95Ms:metric(f.pageLoadTimeP95),fcpP75Ms:metric(f.firstContentfulPaintP75),lcpP75Ms:metric(v.largestContentfulPaintP75),inpP75Ms:metric(v.interactionToNextPaintP75),clsP75:metric(v.cumulativeLayoutShiftP75)}}catch{}
  return{status:pageviews?'ready':'no-data',pageviews,visits,daily,dimensions,performance};
 }catch{return{status:'unavailable'}}
}
