import {SUBDOMAIN_ROOT,subdomainIndexSlug} from './deployment/subdomain-root.mjs';
import {appSlug,effectiveDeployment} from './provision.mjs';
const OWNER='ahmiiraj123',REPO='Softqira',REPO_ID='1506364835',OWNER_ID='156393599';
const root='https://api.github.com/repos/'+OWNER+'/'+REPO;
const safe=/^[a-z0-9](?:[a-z0-9-]{0,58}[a-z0-9])?$/;
export function eligibleFolders(tree,registry){
 if(!tree||tree.truncated||!Array.isArray(tree.tree)||registry?.version!==1||!Array.isArray(registry.existing)||!Array.isArray(registry.migrationPending))throw Error('Unverified source tree or registry.');
 const hold=new Set([...registry.existing,...registry.migrationPending]);
 return [...new Set(tree.tree.filter(x=>x.type==='blob'&&x.mode!=='120000'&&subdomainIndexSlug(x.path)).map(x=>subdomainIndexSlug(x.path)))].filter(s=>{if(hold.has(s)||!safe.test(s))return false;if(s==='hisab')return true;try{return appSlug(s)===s}catch{return false}}).sort();
}
async function githubJson(url){const r=await fetch(url,{headers:{Accept:'application/vnd.github+json','User-Agent':'Softqira folder publisher'},signal:AbortSignal.timeout(12000),redirect:'error'});if(!r.ok)throw Error('Monorepo source unavailable.');return r.json()}
export async function discoverMonorepo(get=githubJson){const ref=await get(root+'/git/ref/heads/main'),sha=ref.object?.sha;if(!/^[a-f0-9]{40}$/.test(sha||''))throw Error('Unverified main revision.');const [tree,registry]=await Promise.all([get(root+'/git/trees/'+sha+'?recursive=1'),get('https://raw.githubusercontent.com/'+OWNER+'/'+REPO+'/'+sha+'/deployment/app-registry.json')]);return eligibleFolders(tree,registry)}
export function folderHostingConfig(slug){if(!safe.test(slug))throw Error('Invalid folder name.');const name='sq-'+slug;return {name,production_branch:'main',deployment_configs:{production:{fail_open:false},preview:{fail_open:false}},build_config:{root_dir:'',destination_dir:'dist-sites/'+slug,build_command:'node deployment/build-site.mjs '+slug},source:{type:'github',config:{owner:OWNER,owner_id:OWNER_ID,repo_name:REPO,repo_id:REPO_ID,production_branch:'main',production_deployments_enabled:true,preview_deployment_setting:'none',pr_comments_enabled:false,path_includes:[SUBDOMAIN_ROOT+'/'+slug+'/*','shared/project-gate.mjs','deployment/build-site.mjs','deployment/app-directory.mjs','deployment/subdomain-root.mjs'],path_excludes:[]}}};}
export async function prepareFolderHosting(cfg,job,api){
 const slug=job.slug;if(job.repo!==REPO||job.project!=='sq-'+slug||!(slug==='hisab'||appSlug(slug)===slug))throw Error('Unapproved folder job.');
 const config=folderHostingConfig(slug),base='/accounts/'+cfg.account+'/pages/projects',path=base+'/'+job.project;
 const records=await api('GET','/zones/'+cfg.zone+'/dns_records?name='+encodeURIComponent(slug+'.softqira.com'));
 if(!Array.isArray(records)||records.length>1||records.some(r=>r.name!==slug+'.softqira.com'||r.type!=='CNAME'||r.content.replace(/\.$/,'')!==job.project+'.pages.dev'||r.proxied))throw Error('Existing DNS conflict; no changes made.');
 let p;try{p=await api('GET',path)}catch(e){if(!/HTTP 404/.test(e.message))throw e;p=await api('POST',base,config)}
 if(p.name!==job.project||p.source?.config?.repo_name!==REPO||p.source?.config?.owner!==OWNER||String(p.source?.config?.repo_id)!==REPO_ID||p.build_config?.build_command!==config.build_config.build_command||p.build_config?.destination_dir!==config.build_config.destination_dir)throw Error('Hosting configuration conflict; no changes made.');
 if(!p.latest_deployment){const body=new FormData();body.append('branch','main');await api('POST',path+'/deployments',body);return {status:'pending'};}
 const status=effectiveDeployment(p)?.latest_stage?.status;if(status==='failure'||status==='canceled')throw Error('Folder build failed. Fix the source and retry.');return {status:status==='success'?'ready':'pending'};
}
