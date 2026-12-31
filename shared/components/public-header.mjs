/* Render the single public header at build time, and reuse it in the account profile. */
const TOP=/<header\b[^>]*\bclass="top(?: [^"]*)?"[^>]*>[\s\S]*?<\/header>/i;
const DOCK=/<nav\b[^>]*\baria-label="Mobile navigation"[^>]*>[\s\S]*?<\/nav>/i;
const activeRoutes=new Set(['home','tools','apps','portfolio','categories','about','profile']);
export function renderPublicHeader(html,template,active=null,{account=false}={}){
 if(active!==null&&!activeRoutes.has(active))throw Error('Invalid public navigation route');
 let header=template.match(TOP)?.[0],dock=template.match(DOCK)?.[0];
 if(!header||!dock)throw Error('Invalid shared header template');
 if(active){
  const select=s=>s.replace(new RegExp('(<a\\b[^>]*data-site-nav="'+active+'"[^>]*)(>)','g'),'$1 class="active" aria-current="page"$2');
  header=select(header);dock=select(dock);
 }
 if(account){
  header=header.replace('src="/assets/seo-logo.png"','src="/brand-logo.png"').replaceAll('/assets/softqira-wordmark','/brand-wordmark').replace(/<button\b[^>]*\bid="account"[^>]*>[\s\S]*?<\/button>/,'').replace(/(<button\b[^>]*\bid="sq-header-signout"[^>]*?) hidden>/,'$1>').replace('id="sq-header-signout"','id="profile-header-signout"');
 }
 if(!TOP.test(html)||!DOCK.test(html))return html;
 return html.replace(TOP,header).replace(DOCK,dock);
}
