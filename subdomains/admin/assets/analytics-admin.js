(()=>{'use strict';
const $=id=>document.getElementById(id);
const statuses={'not-configured':'Cloudflare Web Analytics is not connected. Website visit data has not been collected.',disabled:'Web Analytics is disabled. Historical traffic is not shown.',unavailable:'Cloudflare Analytics is temporarily unavailable. Try refreshing later.','no-data':'Connected, but no measured traffic for this period.',ready:'Cloudflare Web Analytics · optional public-site measurements (sampled and approximate).'};
let controller=null,serial=0,loaded=false;
const element=(tag,text,cls)=>{const e=document.createElement(tag);if(text!=null)e.textContent=String(text);if(cls)e.className=cls;return e};
const fmt=x=>typeof x==='number'&&Number.isFinite(x)?x.toLocaleString():'—';
function cards(id,items){const box=$(id);if(!box)return;box.replaceChildren();for(const [label,val,note] of items){const c=element('article',null,'sq-analytics-card');c.append(element('span',label,'subtitle'),element('strong',fmt(val)),element('small',note));box.append(c)}}
function table(title,headers,rows){const section=element('section',null,'sq-analytics-block'),heading=element('h3',title);section.append(heading);if(!rows.length){section.append(element('p','No data available for this breakdown.','hub-note'));return section}
 const scroll=element('div',null,'sq-analytics-scroll'),t=element('table'),head=element('thead'),hr=element('tr');for(const label of headers){const th=element('th',label);th.scope='col';hr.append(th)}head.append(hr);t.append(head);const body=element('tbody');
 for(const row of rows){let tr=element('tr');for(let i=0;i<row.length;i++){const cell=element(i===0?'th':'td',row[i]);if(i===0)cell.scope='row';tr.append(cell)}body.append(tr)}t.append(body);scroll.append(t);section.append(scroll);return section}
function render(data){const ops=data.operations||{},web=data.web||{},r=data.range||{};
 $('analytics-message').textContent=statuses[web.status]||'Web Analytics status unavailable.';
 $('analytics-range-note').textContent=r.from&&r.to?'Period (UTC): '+r.from.slice(0,10)+' – '+r.to.slice(0,10):'';
 cards('analytics-operational',[['New account records',ops.registrations,'Central accounts created; not unique visitors'],['Enquiries received',ops.enquiries,'Submitted website enquiries'],['Tool save actions',ops.toolSaves,'Saved-tool events, not all app usage']]);
 const usable=web.status==='ready'||web.status==='no-data';cards('analytics-web',[['Recorded pageviews',usable?web.pageviews:null,'Optional public marketing pages only'],['Entry visits',usable?web.visits:null,'Visits from another site, not unique people']]);
 const report=$('analytics-report');report.replaceChildren();
 const dailyWeb=new Map((web.daily||[]).map(x=>[x.date,x]));
 report.append(table('Daily activity',['UTC date','Account creations','Enquiries','Measured pageviews','Entry visits'],(ops.daily||[]).map(d=>{const w=dailyWeb.get(d.date);return [d.date,fmt(d.registrations),fmt(d.enquiries),usable?fmt(w?.pageviews??0):'—',usable?fmt(w?.visits??0):'—']})));
 report.append(table('Enquiry statuses for this period',['Current status','Submissions'],(ops.enquiryStatus||[]).map(x=>[{new:'New',in_progress:'In progress',resolved:'Resolved',archived:'Archived'}[x.label]||'Unknown',fmt(x.count)])));
 report.append(table('Saved-tool activity',['Tool ID','Save actions'],(ops.topTools||[]).map(x=>[x.label,fmt(x.count)])));
 if(web.status==='ready'){
  for(const [key,title] of [['pages','Popular public pages'],['countries','Country or territory'],['devices','Devices'],['browsers','Browsers'],['systems','Operating systems'],['referrers','Traffic sources (referrer host)']])report.append(table(title,['Category','Pageviews'],(web.dimensions?.[key]||[]).map(x=>[x.label,fmt(x.count)])));
  const p=web.performance||{},ms=n=>n==null?'—':fmt(n)+' ms';
  report.append(table('Page performance (percentiles)',['Metric','Measured result'],[['Page load P50',ms(p.pageLoadP50Ms)],['Page load P95',ms(p.pageLoadP95Ms)],['First contentful paint P75',ms(p.fcpP75Ms)],['Largest contentful paint P75',ms(p.lcpP75Ms)],['Interaction to next paint P75',ms(p.inpP75Ms)],['Cumulative layout shift P75',fmt(p.clsP75)]]));
 }
}
async function load(force=false){
 const S=window.Softqira,section=document.querySelector('[data-admin-view="analytics"]'),select=$('analytics-days'),btn=$('analytics-refresh');
 if(!section||section.hidden||!select||!btn||S?.user?.role!=='admin'||(!force&&loaded))return;
 if(!['7','30'].includes(select.value))return;controller?.abort();controller=new AbortController();const generation=++serial;btn.disabled=true;$('analytics-message').textContent='Loading analytics…';
 try{const data=await S.api('/admin/analytics/'+select.value,{cache:'no-store',signal:controller.signal});if(generation!==serial||S.user?.role!=='admin')return;render(data);loaded=true}
 catch(e){if(generation===serial){loaded=false;$('analytics-message').textContent='Unable to load analytics. No results have been invented.';$('analytics-operational').replaceChildren();$('analytics-web').replaceChildren();$('analytics-report').replaceChildren();$('analytics-range-note').textContent=''}}
 finally{if(generation===serial)btn.disabled=false}
}
window.SoftqiraAnalyticsAdmin={load};
document.addEventListener('DOMContentLoaded',()=>{const btn=$('analytics-refresh'),sel=$('analytics-days');if(btn)btn.addEventListener('click',()=>load(true));if(sel)sel.addEventListener('change',()=>load(true))});
})();
