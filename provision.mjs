// Only verified, account-owned Cloudflare Pages projects. Never accept arbitrary
// API endpoints, DNS record types/targets, shell build commands, or credentials.
const reserved=new Set(['admin','www','tools','tool','mail','smtp','imap','pop','webmail','accounts','account','auth','api','cdn','assets','portfolio','about','index','reel','kamyti','committee','hisaab','hisab','support','status','docs','dev','test','staging','ftp','autodiscover','autoconfig','mta-sts']);
const label=/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;
export function appSlug(input){const s=typeof input==='string'?input.trim().toLowerCase():'';if(!label.test(s)||reserved.has(s))throw Error('Choose an unused, non-reserved subdomain name.');return s}
export function toolRoute(path){
 if(path==='reel/index.html'||path==='reel/'||path==='tools/reel/index.html')return '/reel/';
 if(typeof path!=='string'||path.includes('..'))throw Error('Invalid public tool path.');
 const m=path.match(/^tools\/([a-zA-Z0-9_-]+)(?:\.html|\/index\.html)$/);
 if(!m)throw Error('Use tools/name.html or tools/name/index.html.');
 const slug=appSlug(m[1].toLowerCase().replaceAll('_','-'));return '/'+slug;
}
export function effectiveDeployment(p){return p.latest_deployment?.is_skipped===true?p.canonical_deployment:p.latest_deployment}
export async function provision(cfg,input,api){
 const slug=input.repo==='Softqira'&&input.slug==='hisab'?'hisab':appSlug(input.slug),domain=slug+'.softqira.com',project=String(input.project||'');
 if(!label.test(project)||['softqira','softqira-admin','kamyti-softqira'].includes(project))throw Error('Choose an approved standalone Pages project.');
 const zonePath='/zones/'+cfg.zone,projectPath='/accounts/'+cfg.account+'/pages/projects/'+project;
 const zone=await api('GET',zonePath);
 if(zone.name!=='softqira.com'||zone.status!=='active')throw Error('Cloudflare DNS is not active yet.');
 const p=await api('GET',projectPath);
 if(p.name!==project||p.subdomain!==project+'.pages.dev'||p.source?.config?.owner!==cfg.owner||effectiveDeployment(p)?.latest_stage?.status!=='success')throw Error('Choose an approved project with a successful deployment.');
 const dnsPath=zonePath+'/dns_records',records=await api('GET',dnsPath+'?name='+encodeURIComponent(domain));
 if(!Array.isArray(records)||records.some(r=>r.name!==domain))throw Error('DNS response could not be verified.');
 if(records.some(r=>r.type!=='CNAME'||r.content.replace(/\.$/,'')!==p.subdomain||r.proxied)||records.length>1)throw Error('Existing DNS record conflict. No records were overwritten.');
 const domainsPath=projectPath+'/domains';let domains=await api('GET',domainsPath);
 if(!Array.isArray(domains))throw Error('Could not verify hosting domains.');
 let entry=domains.find(x=>x.name===domain);
 if(!entry){entry=await api('POST',domainsPath,{name:domain});if(entry.name!==domain)throw Error('Hosting did not confirm the requested domain.');}
 if(!records.length){await api('POST',dnsPath,{type:'CNAME',name:domain,content:p.subdomain,ttl:600,proxied:false});}
 // Never claim verification until the provider explicitly confirms it.
 return {domain,project,status:records.length&&entry.status==='active'&&entry.verification_data?.status==='active'&&entry.validation_data?.status==='active'?'active':'pending'};
}
export function cloudflareClient(token){return async(method,path,body)=>{
 if(typeof token!=='string'||!token)throw Error('Cloudflare credentials are not configured.');
 const res=await fetch('https://api.cloudflare.com/client/v4'+path,{method,headers:{Authorization:'Bearer '+token,...(body instanceof FormData?{}:{'Content-Type':'application/json'})},body:body===undefined?undefined:body instanceof FormData?body:JSON.stringify(body),signal:AbortSignal.timeout(15000),redirect:'error'});
 let value;try{value=await res.json()}catch{throw Error('Cloudflare returned an invalid response.');}
 if(!res.ok||value.success!==true)throw Error('Cloudflare could not complete the operation (HTTP '+res.status+').');
 return value.result;
}}
