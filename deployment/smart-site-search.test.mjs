import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const ctx=vm.createContext({});
vm.runInContext(fs.readFileSync(new URL('../assets/site-search.js',import.meta.url),'utf8'),ctx);
const search=ctx.SoftqiraSearch;
const chair={slug:'barberz',name:'Softqira Chair',former:'Barberz',category:'Appointments',description:'Book appointments and live waiting queues'};
const table={slug:'restaurants',name:'Softqira Table',former:'Table & Thyme',category:'Hospitality',description:'Restaurant QR table ordering'};
const qr={id:'qrcode',name:'QR Generator',category:'Utilities',description:'Create scannable QR codes from text'};
const reel={id:'reel',name:'Reel Maker',category:'Video & creative',description:'Create video intros'};
const money={slug:'hisab',name:'Softqira Hisaab',description:'Track household expenses and recurring payments'};
test('search recognizes old names, relevant synonyms, punctuation, multiword order and single typos',()=>{
 for(const q of ['BARBR','hair cut','book haircut','haircut appointment','Barberz','appointment waiting','barber appoitment'])assert.ok(search.matches(chair,q),q);
 assert.ok(search.matches(table,'menu resturant'));
 assert.ok(search.matches(qr,'qrcode'));
 assert.ok(search.matches(qr,'QR-code'));
 assert.ok(search.matches(money,'family spendng'));
 assert.ok(search.matches(chair,'I want to find a tool for booking a haircut'));
});
test('every significant term must match; unrelated queries and short fuzzy tokens do not fan out',()=>{
 assert.equal(search.matches(chair,'haircut invoice'),false);
 assert.equal(search.matches(qr,'menu haircut'),false);
 assert.equal(search.matches(reel,'qr'),false);
 assert.equal(search.matches(money,'quantum photography'),false);
 assert.equal(search.matches(chair,''),true);
});
test('exact name or focused tool outranks a related description',()=>{
 const ranked=search.rank([table,reel,chair,qr],'qr code');
 assert.equal(ranked[0].id,'qrcode');
 assert.ok(search.rank([table,chair],'haircut')[0]===chair);
 assert.ok(search.score(chair,'softqira chair')>search.score(chair,'haircut'));
});
test('public index has safe direct links only to open entries, no hidden rows or private catalog fields',()=>{
 const app=(slug,name)=>({slug,name,url:'https://'+slug+'.softqira.com/',category:'Web app',description:name});
 const catalog={
  tools:[{...qr,path:'tools/qrcode/index.html',status:'open'},{...reel,path:'reel/index.html',status:'locked'},
   {id:'secret-tool',name:'Hidden tool',path:'tools/secret-tool/index.html',status:'hidden'},
   {id:'bad',name:'Bad href',path:'javascript:alert(1)',status:'open'}],
  projectStates:[{url:'https://barberz.softqira.com/',status:'open',stage:'Live'},{url:'https://restaurants.softqira.com/',status:'locked',stage:'Live'},{url:'https://bloodlink.softqira.com/',status:'hidden',stage:'Live'}],
  services:[{id:'custom-software',name:'Custom software',description:'Build business systems',category:'technology',email:'private@example.com'}],
  users:[{name:'Private user',password:'not-public'}]
 };
 const items=search.buildIndex(catalog,[app('barberz','Chair'),app('restaurants','Table'),app('bloodlink','Health'),app('qrcode','QR'),app('hisab','Hisaab')],[{slug:'qrcode',name:'Softqira QR',url:'https://www.softqira.com/tools/qr/'}]);
 const get=id=>items.find(a=>a.id===id);
 assert.equal(items.filter(a=>a.id==='qrcode').length,1);
 assert.equal(get('qrcode').href,'https://www.softqira.com/tools/qr/');
 assert.equal(get('barberz').href,'https://barberz.softqira.com/');
 assert.equal(get('restaurants').status,'Locked');
 assert.match(get('restaurants').href,/^\/apps\?q=/);
 assert.equal(get('hisab').status,'Coming Soon');
 assert.match(get('reel').href,/^\/tools\/\?q=/);
 assert.ok(!get('bloodlink')&&!get('bad')&&!get('secret-tool'));
 assert.equal(get('custom-software').href,'/portfolio#services');
 assert.ok(!JSON.stringify(items).includes('private@example.com')&&!JSON.stringify(items).includes('Private user'));
 assert.ok(items.some(x=>x.href==='/privacy'));
});
test('unknown state never makes direct app or transitional QR access available',()=>{
 const items=search.buildIndex(null,[{slug:'barberz',name:'Barberz',url:'https://barberz.softqira.com/'}],[{slug:'qrcode',name:'QR Generator',url:'https://www.softqira.com/tools/qr/'}]);
 assert.ok(!items.some(x=>x.kind==='Web app'||x.kind==='Tool'));
 assert.ok(items.some(x=>x.kind==='Page'));
});
test('new QR directory metadata cannot resurrect a native tool omitted from public catalog',()=>{
 const catalog={tools:[],projectStates:[{url:'https://qrcode.softqira.com/',status:'open',stage:'Live'}]};
 const entry={slug:'qrcode',name:'Softqira QR',url:'https://www.softqira.com/tools/qr/'};
 assert.ok(!search.buildIndex(catalog,[],[entry]).some(x=>x.id==='qrcode'));
 const previous={...entry,url:'https://qrcode.softqira.com/'};
 assert.equal(search.buildIndex(catalog,[],[previous]).find(x=>x.id==='qrcode').href,previous.url);
});
test('PDF modes share one public entry, with lock/unlock queries selecting the right route',()=>{
 const lock={id:'pdf-lock',name:'Lock PDF',description:'Protect your PDF',category:'QR & documents',path:'tools/pdf-lock.html',status:'open'};
 const unlock={id:'pdf-unlock',name:'Unlock PDF',description:'Remove restrictions from PDF',category:'QR & documents',path:'tools/pdf-unlock.html',status:'open'};
 const index=search.buildIndex({tools:[lock,unlock]});
 const pdf=index.filter(x=>x.kind==='Tool'&&x.id.startsWith('pdf-'));
 assert.equal(pdf.length,1);
 assert.equal(pdf[0].name,'PDF Lock & Unlock');
 assert.equal(search.rank(index,'unlock pdf')[0].href,'/tools/pdf-unlock');
 assert.equal(search.rank(index,'lock pdf')[0].href,'/tools/pdf-lock');
 assert.equal(search.rank(index,'remove pdf password')[0].href,'/tools/pdf-unlock');
 assert.equal(search.rank(index,'encrypt pdf')[0].href,'/tools/pdf-lock');
 const hidden=search.buildIndex({tools:[lock,{...unlock,status:'hidden'}]});
 assert.equal(hidden.filter(x=>x.kind==='Tool').length,1);
 assert.ok(!hidden.some(x=>x.href==='/tools/pdf-unlock'));
 const locked=search.rank(search.buildIndex({tools:[lock,{...unlock,status:'locked'}]}),'unlock pdf')[0];
 assert.equal(locked.status,'Locked');
 assert.match(locked.href,/^\/tools\/\?q=/);
 const grouped=search.combinePdfTools([lock,unlock]);assert.equal(grouped.length,1);
 assert.equal(search.selectPdfMode(grouped[0],'decrypt pdf').id,'pdf-unlock');
 assert.equal(search.selectPdfMode(grouped[0],'protect pdf').id,'pdf-lock');
});
