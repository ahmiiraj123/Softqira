import {createRemoteJWKSet,jwtVerify} from 'jose';
const issuer='https://token.actions.githubusercontent.com',audience='softqira-folder-publisher';
const jwks=createRemoteJWKSet(new URL(issuer+'/.well-known/jwks'));
export async function githubPublisherClaims(header,key=jwks){
 if(typeof header!=='string'||!/^Bearer [A-Za-z0-9._-]{100,12000}$/.test(header))return false;
 try{const {payload:p}=await jwtVerify(header.slice(7),key,{issuer,audience,algorithms:['RS256'],maxTokenAge:'10m',requiredClaims:['iat','exp']});
 return (p.repository==='ahmiiraj123/Softqira'&&String(p.repository_id)==='1506364835'&&String(p.repository_owner_id)==='156393599'&&p.ref==='refs/heads/main'&&p.workflow_ref==='ahmiiraj123/Softqira/.github/workflows/publish-subdomains.yml@refs/heads/main'&&['push','workflow_dispatch'].includes(p.event_name)&&/^[a-f0-9]{40}$/.test(p.sha||''))?p:null;
 }catch{return false}
}

export async function authorizeGithubPublisher(header,key=jwks){return !!await githubPublisherClaims(header,key)}
