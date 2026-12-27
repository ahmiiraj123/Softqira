const pages=['home','about','branches','admissions','jobs','contact'];
const sections={home:['welcome','highlights'],about:['mission','values'],branches:['overview','visits'],admissions:['steps','requirements'],jobs:['working_here','application_process'],contact:['enquiries','visiting']};
const funnel=['portal_visit','application_start','application_submit'];
const events=['page_visit','scroll','active_time','section_view',...funnel];
const buckets={scroll:['25','50','75','100'],active_time:['15-29s','30-59s','60s+']};
const pretty=k=>k.replaceAll('_',' ').replace(/^./,a=>a.toUpperCase());
export const scrollBucket=x=>x>=99?'100':x>=75?'75':x>=50?'50':x>=25?'25':null;
export const timeBucket=x=>x>=60000?'60s+':x>=30000?'30-59s':x>=15000?'15-29s':null;
export function makeWebsiteEvent({slug,page,event,consent,bucket=null,confirmed=false}={}){
 if(consent!==true||typeof slug!=='string'||slug.length>80||!(/^[a-z0-9]+(-[a-z0-9]+)*$/).test(slug)||!pages.includes(page)||!events.includes(event))return null;
 if(funnel.includes(event)&&!['admissions','jobs'].includes(page))return null;
 if(event==='application_submit'&&confirmed!==true)return null;
 const allowed=event==='section_view'?sections[page]:buckets[event];
 if(allowed?!allowed.includes(bucket):bucket!==null)return null;
 return {p_slug:slug,p_page:page,p_event:event,p_analytics_consent:true,p_bucket:bucket,p_submission_confirmed:event==='application_submit'?true:null};
}
export function summarizeWebsiteEvents(report){
 if(report?.metric_kind!=='opted_in_browser_events'||!Array.isArray(report.days))throw new Error('Website stats unavailable');
 const summary={totalViews:0,pages:Object.fromEntries(pages.map(p=>[p,{page_visit:0,portal_visit:0,application_start:0,application_submit:0,scroll:{},active_time:{},section_view:{}}]))};
 for(const day of report.days.slice(0,30)){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(day?.date??'')||!Array.isArray(day.events))continue;
  for(const row of day.events.slice(0,160)){
   const {page,event,bucket,count}=row??{};
   if(!pages.includes(page)||!events.includes(event)||!Number.isSafeInteger(count)||count<0)continue;
   if(funnel.includes(event)&&!['admissions','jobs'].includes(page))continue;
   const target=summary.pages[page],allowed=event==='section_view'?sections[page]:buckets[event];
   if(allowed){if(allowed.includes(bucket))target[event][bucket]=(target[event][bucket]??0)+count;}
   else{target[event]+=count;if(event==='page_visit')summary.totalViews+=count;}
  }
 }
 return summary;
}

export function mountPublicSiteInsights(root,{slug,page,send}={}){
 const doc=root.ownerDocument,win=doc.defaultView;
 const key='school-website-analytics-choice:'+slug,controller=new AbortController(),opts={signal:controller.signal,passive:true};
 const el=(tag,text)=>{const n=doc.createElement(tag);n.textContent=text;return n;};
 let consent=false,fired=false,hidden=false,depth=0,active=0,lastActive=0,started=0,timer,observer;
 const observed=new Set();
 const pref=el('section','');pref.className='website-insights-choice';pref.setAttribute('aria-label','Website analytics preference');
 const help=el('p','Allow anonymous website analytics? This counts page visits, scrolling and time. It does not collect names or form answers.');
 const yes=el('button','Allow analytics'),no=el('button','No thanks'),edit=el('button','Analytics preferences');
 for(const n of [yes,no,edit])n.type='button';
 const sendEvent=(event,bucket=null,confirmed=false)=>{
  const data=makeWebsiteEvent({slug,page,event,consent,bucket,confirmed});if(!data)return;
  void Promise.resolve().then(()=>{if(consent)return send(data);}).catch(()=>{});
 };
 const state=()=>{if(!consent||doc.visibilityState!=='visible'||doc.hasFocus?.()===false)return;const now=performance.now();
  if(started)active+=Math.max(0,Math.min(1000,now-started,30_000-(started-lastActive)));
  started=now;};
 function measure(){
  if(!consent)return;
  const available=doc.documentElement.scrollHeight-win.innerHeight;
  if(available>0)depth=Math.max(depth,100*win.scrollY/available);
 }
 function accept(){
  consent=true;const now=performance.now();lastActive=started=now;
  if(!fired){fired=true;sendEvent('page_visit');}
  if(!timer)timer=win.setInterval(state,1000);
  if(win.IntersectionObserver&&!observer){
   observer=new win.IntersectionObserver(entries=>{if(!consent||doc.visibilityState!=='visible')return;
    for(const item of entries){const k=item.target.dataset.analyticsSection;
     if(item.isIntersecting&&!observed.has(k)&&sections[page]?.includes(k)){observed.add(k);sendEvent('section_view',k);}
    }
   },{threshold:.5});
   for(const s of root.querySelectorAll('[data-analytics-section]'))observer.observe(s);
  }
 }
 function choose(value){
  try{win.localStorage.setItem(key,value);}catch{}
  if(value==='yes')accept();
  else{consent=false;started=active=depth=0;if(timer){win.clearInterval(timer);timer=null;}if(observer){observer.disconnect();observer=null;}}
  pref.replaceChildren(edit);
 }
 yes.addEventListener('click',()=>choose('yes'));no.addEventListener('click',()=>choose('no'));
 edit.addEventListener('click',()=>{pref.replaceChildren(help,yes,no);yes.focus();});
 for(const name of ['pointerdown','touchstart','keydown','scroll'])win.addEventListener(name,()=>{lastActive=performance.now();if(name==='scroll')measure();},opts);
 doc.addEventListener('visibilitychange',()=>{started=0;},opts);
 win.addEventListener('pagehide',()=>{
  if(!hidden&&consent){
   hidden=true;
   const scroll=scrollBucket(depth),time=timeBucket(active);
   if(scroll)sendEvent('scroll',scroll);
   if(time)sendEvent('active_time',time);
  }
 },opts);
 let prior=null;try{prior=win.localStorage.getItem(key);}catch{}
 if(prior==='yes'){accept();pref.append(edit);}
 else if(prior==='no')pref.append(edit);
 else pref.append(help,yes,no);
 root.append(pref);
 return {portalVisit:()=>sendEvent('portal_visit'),applicationStart:()=>sendEvent('application_start'),applicationSubmit:confirmed=>sendEvent('application_submit',null,confirmed===true),
  close(){consent=false;controller.abort();if(timer)win.clearInterval(timer);observer?.disconnect();pref.remove();}};
}

export async function mountOwnerWebsiteInsights(root,{read,current=()=>true}){
 if(!current())return;
 const doc=root.ownerDocument;
 if(doc.head&&!doc.querySelector('[data-site-stats-style]')){
  const link=doc.createElement('link');link.rel='stylesheet';
  link.href=new URL('./school-public-site-insights.css?v=1',import.meta.url).href;
  link.setAttribute('data-site-stats-style','');doc.head.append(link);
 }
 const el=(tag,text,cls)=>{const n=doc.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n;};
 const ranges={scroll:{25:'25% of the page',50:'50% of the page',75:'75% of the page',100:'Bottom of the page'},
  active_time:{'15-29s':'15–29 seconds','30-59s':'30–59 seconds','60s+':'60 seconds or more'}};
 const labels={portal_visit:'Portal opens',application_start:'Application start events',application_submit:'Confirmed submit events'};
 const fmt=new Intl.NumberFormat(),calendar=new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
 const small=n=>n>0&&n<5, showing=n=>small(n)?'Fewer than 5':fmt.format(n);
 const iso=value=>{
  if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))return null;
  const d=new Date(value+'T00:00:00Z');return Number.isFinite(+d)&&d.toISOString().slice(0,10)===value?d:null;
 };
 const windowText=report=>{
  const from=iso(report?.from),to=iso(report?.to);
  if(!from||!to||to<from)return 'Reporting dates unavailable';
  return (report.from===report.to?calendar.format(from):calendar.format(from)+' – '+calendar.format(to))+' · UTC';
 };
 const section=(label,help)=>{
  const card=el('section',null,'site-stats-card');
  card.append(el('h3',label),el('p',help,'site-stats-muted'));return card;
 };
 const metric=(label,value,note)=>{
  const m=el('article',null,'site-stats-metric');
  m.append(el('h3',label),el('strong',typeof value==='number'?showing(value):value),el('p',note));return m;
 };
 const statRow=(label,value,maximum)=>{
  const row=el('li',null,'site-stats-row');
  row.append(el('span',label),el('strong',showing(value)));
  if(value>=5&&maximum>0){
   const meter=el('meter',null,'site-stats-bar');
   meter.setAttribute('aria-label',label);meter.setAttribute('max',String(maximum));meter.setAttribute('value',String(value));row.append(meter);
  }
  return row;
 };
 let sequence=0,rendered=false;
 async function refresh(snapshot){
  if(!current())return false;
  const run=++sequence,status=el('p','Loading website stats…','site-stats-muted');
  status.setAttribute('role','status');
  if(!rendered)root.replaceChildren(status);
  try{
   const report=snapshot===undefined?await read():snapshot;
   if(!current()||run!==sequence)return false;
   const data=summarizeWebsiteEvents(report);
   const details=[...(root.querySelectorAll?.('details[data-stats-page]')??[])];
   const openPages=new Set(details.filter(item=>item.open).map(item=>item.getAttribute('data-stats-page')));
   const focused=details.find(item=>item.firstElementChild===doc.activeElement)?.getAttribute('data-stats-page');
   let focusAfter;
   const ranked=[...pages].sort((a,b)=>data.pages[b].page_visit-data.pages[a].page_visit||pages.indexOf(a)-pages.indexOf(b));
   const totalBy=group=>pages.reduce((n,page)=>n+Object.values(data.pages[page][group]).reduce((sum,v)=>sum+v,0),0);
   const panel=el('div',null,'site-stats');const hero=el('header',null,'site-stats-hero');
   hero.append(el('p','PUBLIC WEBSITE','site-stats-kicker'),el('h2','Website activity'),el('p',windowText(report),'site-stats-window'),
    el('p','Activity from browsers that opted in. Page views are not unique visitors.'));
   panel.append(hero);
   const top=data.pages[ranked[0]].page_visit>=5?pretty(ranked[0]):'Not enough data';
   const metrics=el('div',null,'site-stats-metrics');
   metrics.append(metric('Page views',data.totalViews,'Opted-in events'),metric('Most-viewed page',top,'Based on recorded page views'),
    metric('Scroll events',totalBy('scroll'),'Recorded at 25% depth or more'),metric('Active-time events',totalBy('active_time'),'Recorded at 15 seconds or more'));
   panel.append(metrics);
   const pageCard=section('Page views by page','Recorded page visits across the public website.');
   const topList=el('ul',null,'site-stats-list'),maximum=data.pages[ranked[0]].page_visit;
   for(const page of [...ranked.filter(p=>data.pages[p].page_visit>=5),...pages.filter(p=>data.pages[p].page_visit<5)])
    topList.append(statRow(pretty(page),data.pages[page].page_visit,maximum));
   pageCard.append(topList);
   const funnelCard=section('Admissions and Jobs','These are separate browser events, not conversion rates or official application totals.');
   const pathways=el('div',null,'site-stats-pathways');
   for(const page of ['admissions','jobs']){
    const lane=el('article',null,'site-stats-pathway'),list=el('ul',null,'site-stats-list');
    const counts=funnel.map(name=>data.pages[page][name]),max=Math.max(...counts);
    lane.append(el('h4',pretty(page)),list);
    for(const [i,name] of funnel.entries())list.append(statRow(labels[name],counts[i],max));
    pathways.append(lane);
   }
   funnelCard.append(pathways);
   const overview=el('div',null,'site-stats-overview');overview.append(pageCard,funnelCard);panel.append(overview);
   const engagement=section('Engagement by page','Open a page to see reported scroll depth, active time and section views.');
   const detailsList=el('div',null,'site-stats-details');
   for(const page of pages){
    const detail=el('details'),disclosure=el('summary',pretty(page));
    detail.setAttribute('data-stats-page',page);detail.open=openPages.has(page);detail.append(disclosure);
    if(focused===page)focusAfter=disclosure;
    const breakdown=el('div',null,'site-stats-breakdown');
    for(const [group,title] of [['scroll','Scroll depth'],['active_time','Active time'],['section_view','Sections viewed']]){
     const bucketPanel=el('section');bucketPanel.append(el('h4',title));
     const values=data.pages[page][group],sort=group==='section_view'?sections[page]:buckets[group],reported=sort.filter(key=>values[key]>0);
     if(reported.length){
      const list=el('ul',null,'site-stats-list'),max=Math.max(...reported.map(key=>values[key]));
      for(const key of reported)list.append(statRow(ranges[group]?.[key]??pretty(key),values[key],max));
      bucketPanel.append(list);
     }else bucketPanel.append(el('p','No events reported.','site-stats-muted'));
     breakdown.append(bucketPanel);
    }
    detail.append(breakdown);detailsList.append(detail);
   }
   engagement.append(detailsList);panel.append(engagement,el('p','Positive counts under five are grouped in this view. Zero means no event was recorded, not necessarily no activity.','site-stats-footnote'));
   root.replaceChildren(panel);rendered=true;focusAfter?.focus({preventScroll:true});return true;
  }catch{
   if(!current()||run!==sequence)return false;
   if(!rendered){
    status.textContent='Website stats could not be loaded.';
    const retry=el('button','Retry','quiet');retry.type='button';retry.addEventListener('click',()=>void refresh());root.append(retry);
   }
   return false;
  }
 }
 await refresh();
 return {refresh};
}
