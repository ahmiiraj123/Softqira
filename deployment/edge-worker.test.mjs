import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs/promises';import vm from 'node:vm';
test('approved edge renderer samples the real scene and leaves flat interiors transparent',async()=>{
 const source=await fs.readFile('assets/liquid-edge-worker.js','utf8');const env={self:{},Uint8ClampedArray,Uint32Array,Float32Array,Math};vm.createContext(env);vm.runInContext(source,env);
 const {buildMap,paint}=env.self.SoftqiraEdgeKernel;const scene={width:120,height:120,scale:1,data:new Uint8ClampedArray(120*120*4)};
 for(let y=0;y<120;y++)for(let x=0;x<120;x++){const i=(y*120+x)*4;scene.data.set([x*2,y*2,80,255],i)}
 const map=buildMap(100,100,1,[{x:10,y:10,w:80,h:80,radius:20,tint:.1}]);const a=new Uint8ClampedArray(100*100*4),b=new Uint8ClampedArray(a.length);
 paint(map,scene,0,0,a);paint(map,scene,0,-12,b);
 assert.equal(a[(50*100+50)*4+3],0,'interior is native translucent glass');assert.equal(a[(10*100+10)*4+3],0,'outside round corner must be transparent');
 const left=(50*100+12)*4;assert.ok(a[left+3]>0);assert.ok(a[left]>24,'edge bends the actual scene inwards');assert.notEqual(a[left+1],b[left+1],'samples change with real scroll');assert.ok(map.count<80*80,'only the optical edge is rendered');
});
test('every public shell uses the same renderer and preserves semantic controls',async()=>{
 const js=await fs.readFile('assets/liquid-refraction.js','utf8'),build=await fs.readFile('deployment/liquid-public-design.mjs','utf8');
 assert.match(js,/transferControlToOffscreen/);assert.match(js,/liquid-edge-worker\.js/);assert.match(js,/button/);assert.match(js,/input/);assert.match(js,/textarea/);assert.match(js,/sq-glass-select-list/);assert.match(build,/liquid-refraction\.js\?v=edge1/);
});
