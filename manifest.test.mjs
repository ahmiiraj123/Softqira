import test from 'node:test';import assert from 'node:assert/strict';import {deploymentManifest,githubProject} from './manifest.mjs';
test('safe public directory only, no custom commands',()=>{
 assert.deepEqual(deploymentManifest({version:1,profile:'static',publicDir:'public'}),{profile:'static',publicDir:'public'});
 for(const m of [{version:1,profile:'static',publicDir:'.'},{version:1,profile:'static',publicDir:'../private'},{version:1,profile:'static',publicDir:'backend'},{version:1,profile:'static',publicDir:'dist;curl attacker'},{version:1,profile:'static',publicDir:'public',command:'anything'}])assert.throws(()=>deploymentManifest(m));
});
test('vite profile has fixed build and output',()=>assert.deepEqual(deploymentManifest({version:1,profile:'vite',rootDir:'web',publicDir:'dist'}),{profile:'vite',rootDir:'web',publicDir:'dist'}));
test('repo must be owner-owned active public, never admin/gateway repo',()=>{
 const r={id:123,name:'new-app',owner:{id:156393599,login:'ahmiiraj123'},default_branch:'main',private:false,archived:false};
 assert.equal(githubProject(r,'new-app','ahmiiraj123').id,123);
 for(const x of [{...r,private:true},{...r,archived:true},{...r,owner:{login:'other'}},{...r,name:'Softqira'},{...r,name:'OpenWA-OTP-private'}])assert.throws(()=>githubProject(x,x.name,'ahmiiraj123'));
});
import {prepareHosting,hostingConfig} from './manifest.mjs';
const cfg={account:'account',owner:'ahmiiraj123'},job={repo:'new-app',project:'sq-launch'},meta={id:123,name:'new-app',owner:{id:156393599,login:'ahmiiraj123'}},manifest={profile:'static',publicDir:'public'};
test('create approved Pages project and trigger its build',async()=>{
 let actions=[];const c=hostingConfig(cfg,job,meta,manifest);
 const api=async(method,path,body)=>{actions.push({method,path,body});if(method==='GET')return [];if(path.endsWith('/projects'))return c;return {id:'deploy'}};
 assert.deepEqual(await prepareHosting(cfg,job,api,async()=>({meta,manifest})),{status:'pending'});
 assert.equal(actions.filter(x=>x.method==='POST').length,2);assert(actions.at(-1).body instanceof FormData)
});
test('existing different manifest fails without changing deployment',async()=>{
 let actions=[];const c=hostingConfig(cfg,job,meta,manifest);c.build_config.destination_dir='backend';
 const api=async(method)=>{actions.push(method);return [c]};
 await assert.rejects(prepareHosting(cfg,job,api,async()=>({meta,manifest})),/differs/);assert.deepEqual(actions,['GET']);
});
test('successful approved build returns ready without mutation',async()=>{
 const c=hostingConfig(cfg,job,meta,manifest);c.latest_deployment={latest_stage:{status:'success'}};let actions=[];
 assert.deepEqual(await prepareHosting(cfg,job,async(m)=>{actions.push(m);return [c]},async()=>({meta,manifest})),{status:'ready'});assert.deepEqual(actions,['GET'])
});
