import test from 'node:test';import assert from 'node:assert/strict';import vm from 'node:vm';import fs from 'node:fs/promises';
const source=await fs.readFile(new URL('../categories/subdomains/admin/assets/analytics-admin.js',import.meta.url),'utf8');
function fixture(result){
 const node=()=>({children:[],textContent:'',className:'',disabled:false,handlers:{},append(...items){this.children.push(...items)},replaceChildren(...items){this.children=items},addEventListener(n,f){this.handlers[n]=f}});
 const ids=['analytics-days','analytics-refresh','analytics-message','analytics-range-note','analytics-operational','analytics-web','analytics-report'],elements=Object.fromEntries(ids.map(id=>[id,node()])),calls=[],panel={hidden:false};
 elements['analytics-days'].value='7';
 const S={user:{role:'user'},api:async(url,opt)=>{calls.push({url,opt});return result}};
 const ctx={window:{Softqira:S},document:{getElementById:id=>elements[id],querySelector:()=>panel,createElement:node,addEventListener(){}},AbortController};
 vm.runInNewContext(source,ctx);
 return {load:ctx.window.SoftqiraAnalyticsAdmin.load,elements,S,calls,panel};
}
const allText=e=>[e.textContent,...e.children.flatMap(allText)].join(' ');
test('admin UI does not request data as signed-out, normal user or hidden view; role-valid opens exact range',async()=>{const a=fixture({operations:{registrations:1,enquiries:2,toolSaves:3,daily:[]},web:{status:'not-configured'},range:{from:'2026-12-21T00:00:00.000Z',to:'2026-12-27T23:00:00.000Z'}});
 await a.load();assert.equal(a.calls.length,0);a.S.user=null;await a.load();assert.equal(a.calls.length,0);a.S.user={role:'admin'};a.panel.hidden=true;await a.load();assert.equal(a.calls.length,0);a.panel.hidden=false;await a.load();assert.equal(a.calls[0].url,'/admin/analytics/7');assert.equal(a.calls[0].opt.cache,'no-store');assert.match(a.elements['analytics-message'].textContent,/not connected/i);assert.match(allText(a.elements['analytics-web']),/Recorded pageviews —/);assert.match(allText(a.elements['analytics-operational']),/New account records 1/);await a.load();assert.equal(a.calls.length,1);a.elements['analytics-days'].value='30';await a.load(true);assert.equal(a.calls.at(-1).url,'/admin/analytics/30')});
