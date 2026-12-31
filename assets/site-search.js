/* Lightweight public-catalog search. Queries remain in the browser. */
(function(){
  'use strict';
  const alias={
    barberz:'barber barbers barberz haircut haircuts hair cut haircutting salon styling shave booking book appointment appointments queue chair',
    restaurants:'restaurant restaurants table thyme time dining diner food menu waiter ordering hospitality kitchen order qr code',
    hisab:'hisaab hisab حساب family finance money budget budgeting expense expenses spend spending household accounting transactions balance payment',
    kamyti:'kamyti kameti committee committees کاميٹی circle savings contribution contributions rotation group',
    bloodlink:'blood link bloodlink donor donation donors hospital clinic health healthcare patient',
    bitepilot:'bite pilot bitepilot food delivery courier rider order takeaway takeout restaurant driver',
    'by-tahira-booking':'tahira beauty nail nails lashes eyelash lash manicure appointment salon booking book',
    callroom:'call room callroom audio voice video call meeting chat communication',
    gym:'gym forge fortgym fitness workout exercise membership members classes',
    schools:'school schools classroom education student teacher attendance homework examination exams grades fees payroll',
    qrcode:'qr qrcode qr-code qr code generator generate barcode scan scannable link text image png',
    qr:'qr qrcode qr-code qr code generator generate barcode scan scannable link text image png',
    reel:'reels reel maker video creator intro introductions animation social media clip clips export',
    crm:'customer relationship management leads clients contacts',
    pos:'point of sale checkout till cash register',
    'mobile-apps-pwas':'mobile phone installable progressive web app pwa',
    'hr-and-payroll':'human resources payroll salary staff attendance employee payslip',
    'e-commerce':'ecommerce shopping shop online store retail checkout',
    'ai-chatbots-and-automation':'artificial intelligence chatbot chat bot automations assistant automatic',
    'logo-and-brand-identity':'brand branding identity graphic design logo',
    'api-integrations':'integration api connect systems',
    'custom-software':'custom software development developer bespoke business systems build',
    'ordering-and-booking-systems':'booking order appointment reservation queue',
  };
  const filler=new Set('a an the to for of in on at and or with from i me my please find want need show looking can could would you how do make use tool app application website online'.split(' '));
  const normalize=value=>String(value??'').normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/&/g,' and ').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
  const words=value=>normalize(value).split(/\s+/).filter(Boolean);
  const terms=query=>{const raw=words(String(query??'').slice(0,160));const significant=raw.filter(q=>!filler.has(q));return [...new Set(significant.length?significant:raw)].slice(0,12)};
  const key=item=>String(item?.slug||item?.id||'').toLowerCase();
  const stem=word=>word.length>4&&word.endsWith('ies')?word.slice(0,-3)+'y':word.length>3&&word.endsWith('s')&&!word.endsWith('ss')?word.slice(0,-1):word;
  function near(a,b){
    if(a===b)return 1;
    if(a.length>=2&&b.startsWith(a))return .84;
    if(stem(a)===stem(b))return .87;
    if(a.length<4||b.length<4||Math.abs(a.length-b.length)>1)return 0;
    // Exactly one insertion, deletion, substitution or adjacent transposition.
    let i=0;while(i<Math.min(a.length,b.length)&&a[i]===b[i])i++;
    if(a.length===b.length){
      if(a.slice(i+1)===b.slice(i+1))return .56;
      if(a[i]===b[i+1]&&a[i+1]===b[i]&&a.slice(i+2)===b.slice(i+2))return .56;
    }else{
      const [short,long]=a.length<b.length?[a,b]:[b,a];
      if(short.slice(i)===long.slice(i+1))return .56;
    }
    return 0;
  }
  function score(item,query){
    if(!item)return 0;
    const qs=terms(query);if(!qs.length)return 1;
    const title=normalize(item.name),wanted=normalize(query),id=key(item);
    const aliases=Object.hasOwn(alias,id)?alias[id]:'';
    const buckets=[
      [words(item.name),12],[words(item.former),12],[words(id),12],
      [words(aliases),9],[words(item.category),6],[words(item.description),4],
      [words(item.kind),3],[words(item.keywords),8]
    ];
    let total=0;
    for(const q of qs){let best=0;for(const [ws,weight] of buckets)for(const w of ws)best=Math.max(best,near(q,w)*weight);if(!best)return 0;total+=best}
    if(wanted===title||wanted===normalize(item.former)||wanted===normalize(id))total+=30;
    else if(title.startsWith(wanted))total+=10;
    return total;
  }
  function matches(item,q){return score(item,q)>0}
  // Both PDF routes retain their own verified access states and IDs. Only
  // the public presentation is grouped, so old links and admin locks still work.
  function combinePdfTools(items){
    const isPdf=(t,id)=>t?.id===id&&t.status!=='hidden'&&(t.path==='tools/'+id+'.html'||t.kind==='Tool');
    const lock=items.find(t=>isPdf(t,'pdf-lock')),unlock=items.find(t=>isPdf(t,'pdf-unlock'));
    if(!lock||!unlock)return items;
    const modes=[lock,unlock].map(t=>({id:t.id,path:t.path,href:t.href,status:t.status,passwordProtected:t.passwordProtected===true}));
    const available=t=>t.status==='open'||t.status==='Available';
    const base=available(lock)?lock:available(unlock)?unlock:lock;
    const combined={...base,name:'PDF Lock & Unlock',description:'Protect a PDF with a password, or remove opening, printing and editing restrictions from a PDF you are authorised to access.',keywords:'pdf lock secure encrypt protect password unlock decrypt unprotect remove restriction editing printing copy forgotten password without free',pdfModes:modes};
    return items.filter(t=>t!==lock&&t!==unlock).concat(combined);
  }
  function selectPdfMode(item,q){
    if(!item?.pdfModes)return item;
    const words=normalize(q);
    const desired=/(?:^| )(?:unlock|unlocking|decrypt|decryption|unprotect|remove|removal|forgot|forgotten)(?: |$)/.test(words)?'pdf-unlock':/(?:^| )(?:lock|locking|encrypt|encryption|protect|protection|secure)(?: |$)/.test(words)?'pdf-lock':item.id;
    const mode=item.pdfModes.find(m=>m.id===desired);
    return mode?{...item,...mode}:item;
  }
  function rank(items,q){return items.map((item,n)=>({item,n,s:score(item,q)})).filter(x=>x.s>0).sort((a,b)=>b.s-a.s||a.n-b.n).map(x=>selectPdfMode(x.item,q))}
  const pages=[
    ['home','Home','Discover Softqira software, tools and web apps','/','homepage start'],
    ['tools','Tools','Browse free browser utilities and creative tools','/tools/','utilities generators'],
    ['apps','Web Apps','Browse standalone and shared-account web applications','/apps','applications apps software'],
    ['portfolio','Portfolio','Explore our services, industries, design and custom software','/portfolio','projects work company'],
    ['services','Services','Software development and business technology services','/portfolio#services','software development custom'],
    ['industries','Industries','Explore the businesses and industries we work with','/portfolio#industries','restaurants clinics schools barbers retail gyms salons property trades logistics hotels legal accounting garages pharmacies charities startups'],
    ['design','Design','Branding, graphics and creative design services','/portfolio#design','creative designer branding'],
    ['about','About Us','Learn about the Softqira company','/about','company story team'],
    ['contact','Contact us','Get in touch with Softqira about your project','/contact/','enquiry inquiry email contact support'],
    ['privacy','Privacy Policy','Privacy, data protection and cookies','/privacy','privacy policy data cookies analytics'],
  ];
  const text=(v,n=500)=>typeof v==='string'?v.slice(0,n):'';
  const rows=v=>Array.isArray(v)?v:[];
  const validId=v=>typeof v==='string'&&/^[a-z0-9](?:[a-z0-9-]{0,58}[a-z0-9])?$/.test(v);
  const mainQR='https://www.softqira.com/tools/qr/',legacyQR='https://qrcode.softqira.com/';
  function toolHref(t){
    if(t.id==='qrcode'&&/^tools\/(?:qrcode|qr)(?:\/index\.html|\.html)$/.test(t.path||''))return mainQR;
    if(t.id==='reel'&&['reel/index.html','reel/','tools/reel/index.html'].includes(t.path))return '/tools/reel/';
    const m=String(t.path||'').match(/^tools\/([a-zA-Z0-9_-]+)(?:\.html|\/index\.html)$/);
    if(!m||m[1].toLowerCase().replaceAll('_','-')!==t.id)return null;
    return '/tools/'+t.id+(String(t.path).endsWith('/index.html')?'/':'');
  }
  const catalogLink=(kind,name)=> (kind==='Tool'?'/tools/':'/apps')+'?q='+encodeURIComponent(name);
  function stateFor(catalog,url){const ms=[...rows(catalog.projectStates),...rows(catalog.projects)].filter(s=>s?.url===url);return {hidden:ms.some(s=>s.status==='hidden'),locked:ms.some(s=>s.status==='locked'),live:ms.some(s=>s.status==='open'&&s.stage==='Live')}}
  function buildIndex(catalog,apps=[],hosted=[],categories=[]){
    const index=pages.map(([id,name,description,href,keywords])=>({id:'page-'+id,name,description,href,keywords,kind:'Page',status:''}));
    for(const c of rows(categories)){
      if(!validId(c?.slug)||!text(c.name)||c.href!=='/'+c.slug+'/'&&!(c.slug==='games'&&c.href==='https://games.softqira.com/'))continue;
      index.push({id:'category-'+c.slug,name:text(c.name,120),description:text(c.description),keywords:text(c.keywords),kind:'Category',href:c.href,status:''});
      for(const i of rows(c.items)){
        if(!validId(i?.slug)||!text(i.name)||i.href!=='/'+c.slug+'/'+i.slug+'/'&&!(c.slug==='games'&&c.href==='https://games.softqira.com/'&&i.href==='https://games.softqira.com/'+i.slug+'/'))continue;
        index.push({id:c.slug+'-'+i.slug,name:text(i.name,120),description:text(i.description),keywords:text(i.keywords),category:text(c.name,100),kind:text(c.itemLabel,40)||'Item',href:i.href,status:'Available'});
      }
    }
    if(!catalog||typeof catalog!=='object')return index;
    const seen=new Set();
    const qrState=stateFor(catalog,legacyQR);
    function addTool(t,href,forcedStatus){
      if(!validId(t?.id)||!text(t.name)||!href||seen.has(t.id)||t.status==='hidden')return;
      const status=forcedStatus||(t.status==='open'?'Available':t.status==='locked'?'Locked':'Unavailable');
      if(t.id==='qrcode'&&qrState.hidden)return;
      const resolved=t.id==='qrcode'&&qrState.locked?'Locked':status;
      seen.add(t.id);
      index.push({id:t.id,name:text(t.name,120),description:text(t.description),category:text(t.category,80),former:text(t.former,120),kind:'Tool',status:resolved,href:resolved==='Available'?href:catalogLink('Tool',t.name)});
    }
    for(const t of rows(catalog.tools))addTool(t,toolHref(t||{}));
    const entry=rows(hosted).find(t=>t?.slug==='qrcode'&&t.url===legacyQR);
    if(entry&&!qrState.hidden&&(qrState.live||qrState.locked))addTool({...entry,id:'qrcode',status:qrState.locked?'locked':'open'},legacyQR);
    for(const a of rows(apps)){
      if(!validId(a?.slug)||a.slug==='qrcode'||!text(a.name)||a.url!=='https://'+a.slug+'.softqira.com/')continue;
      const st=stateFor(catalog,a.url);if(st.hidden)continue;
      const status=st.locked?'Locked':st.live?'Live':'Coming Soon';
      index.push({id:a.slug,slug:a.slug,name:text(a.name,120),former:text(a.former,120),description:text(a.description),category:text(a.category,80),kind:'Web app',status,href:status==='Live'?a.url:catalogLink('Web app',a.name)});
    }
    for(const s of rows(catalog.services)){
      if(!validId(s?.id)||!text(s.name)||s.status==='hidden')continue;
      index.push({id:s.id,name:text(s.name,120),description:text(s.description),category:text(s.category,80),kind:'Service',status:'',href:s.category==='creative'?'/portfolio#design':'/portfolio#services'});
    }
    return combinePdfTools(index);
  }
  globalThis.SoftqiraSearch={score,matches,rank,buildIndex,combinePdfTools,selectPdfMode};
})();
