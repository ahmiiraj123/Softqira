const segment=/^[a-zA-Z0-9_-]+$/;
const denied=new Set(['backend','server','private','secrets','node_modules','config','github','git','admin','api']);
function safeDir(value){if(typeof value!=='string'||value.length>100||!value.split('/').every(p=>segment.test(p)&&!denied.has(p.toLowerCase())))throw Error('Manifest needs a dedicated public frontend output directory.');return value}
const ignoredRepo=new Set(['softqira','openwa-otp','openwa-otp-private','movies-station','hls-movie-stream']);
export function repoName(name){if(typeof name!=='string'||! /^[A-Za-z0-9_-]{1,80}$/.test(name)||ignoredRepo.has(name.toLowerCase()))throw Error('Use a standalone application repository.');return name}
export function deploymentManifest(m){
 if(!m||m.version!==1||!['static','vite'].includes(m.profile)||Object.keys(m).some(k=>!['version','profile','rootDir','publicDir'].includes(k)))throw Error('Invalid softqira-deploy.json. Only static or vite profiles are supported.');
 const publicDir=safeDir(m.publicDir);if(m.profile==='static'){if(m.rootDir)throw Error('Static manifest uses publicDir relative to repository root.');return {profile:'static',publicDir}}
 if(publicDir!=='dist')throw Error('Vite profile must output to dist.');return {profile:'vite',rootDir:safeDir(m.rootDir),publicDir};
}
export function githubProject(r,requested,owner){repoName(requested);if(!r||r.name.toLowerCase()!==requested.toLowerCase()||r.owner?.login?.toLowerCase()!==owner.toLowerCase()||r.private!==false||r.archived!==false||r.default_branch!=='main'||!Number.isSafeInteger(r.id)||!Number.isSafeInteger(r.owner.id))throw Error('Choose an active public repository you own, using the main branch.');return r}
async function getJson(url){
 let r;try{r=await fetch(url,{headers:{Accept:'application/vnd.github+json','User-Agent':'Softqira deploy'},signal:AbortSignal.timeout(9000),redirect:'error'})}catch{throw Error('GitHub could not be reached.');}
 if(!r.ok)throw Error('GitHub repository or softqira-deploy.json is not available publicly.');
 const raw=await r.text();if(raw.length>1000000)throw Error('GitHub response too large.');
 try{return JSON.parse(raw)}catch{throw Error('Invalid GitHub deployment metadata.')}
}
export async function getRepoManifest(repo,owner){
 repoName(repo);const meta=githubProject(await getJson('https://api.github.com/repos/'+encodeURIComponent(owner)+'/'+encodeURIComponent(repo)),repo,owner);
 const ref=await getJson('https://api.github.com/repos/'+encodeURIComponent(owner)+'/'+encodeURIComponent(repo)+'/git/ref/heads/main');
 const sha=ref.object?.sha;if(!/^[a-f0-9]{40}$/.test(sha||''))throw Error('Could not verify the repository commit.');
 const manifest=deploymentManifest(await getJson('https://raw.githubusercontent.com/'+encodeURIComponent(owner)+'/'+encodeURIComponent(repo)+'/'+sha+'/softqira-deploy.json'));
 return {meta,manifest};
}
export async function publicRepos(owner){
 const raw=await getJson('https://api.github.com/users/'+encodeURIComponent(owner)+'/repos?per_page=100&sort=updated');if(!Array.isArray(raw))return [];
 return raw.filter(r=>{try{githubProject(r,r.name,owner);return true}catch{return false}}).map(r=>({name:r.name,description:String(r.description||'').slice(0,150)}))
}
export function hostingConfig(cfg,job,meta,manifest){
 const name=job.project;
 return {name,production_branch:'main',build_config:manifest.profile==='static'?{root_dir:'',destination_dir:manifest.publicDir,build_command:'test -f '+manifest.publicDir+'/index.html'}:{root_dir:manifest.rootDir,destination_dir:'dist',build_command:'npm ci --no-audit --no-fund && npm run build && test -f dist/index.html'},source:{type:'github',config:{owner:cfg.owner,owner_id:String(meta.owner.id),repo_name:meta.name,repo_id:String(meta.id),production_branch:'main',production_deployments_enabled:true,preview_deployment_setting:'none',pr_comments_enabled:false}}}
}
export async function prepareHosting(cfg,job,api,github=getRepoManifest){
 const {meta,manifest}=await github(job.repo,cfg.owner);
 const config=hostingConfig(cfg,job,meta,manifest),base='/accounts/'+cfg.account+'/pages/projects',path=base+'/'+job.project;
 const projects=await api('GET',base+'?per_page=100');
 if(!Array.isArray(projects))throw Error('Cloudflare project list unavailable.');
 let p=projects.find(x=>x.name===job.project);
 if(!p){p=await api('POST',base,config);}
 if(p.name!==job.project||p.source?.config?.repo_name?.toLowerCase()!==meta.name.toLowerCase()||p.source?.config?.owner?.toLowerCase()!==cfg.owner.toLowerCase())throw Error('Hosting project name conflict. No project was replaced.');
 if(p.build_config?.destination_dir!==config.build_config.destination_dir||String(p.build_config?.root_dir||'')!==String(config.build_config.root_dir||'')||p.build_config?.build_command!==config.build_config.build_command)throw Error('Existing hosting configuration differs from approved manifest. No settings changed.');
 if(!p.latest_deployment){const form=new FormData();form.append('branch','main');await api('POST',path+'/deployments',form);return {status:'pending'}}
 const status=p.latest_deployment.latest_stage?.status;
 if(status==='failure'||status==='canceled')throw Error('Hosting build failed. Fix the repository and retry.');
 return {status:status==='success'?'ready':'pending'};
}
