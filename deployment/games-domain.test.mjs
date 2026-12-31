import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs/promises';import path from 'node:path';import os from 'node:os';import {buildGames} from './build-games.mjs';
const root=path.resolve(new URL('..',import.meta.url).pathname);
test('dedicated Games origin only publishes discovered games and shared header',async()=>{const dest=await fs.mkdtemp(path.join(os.tmpdir(),'sq-games-domain-'));try{await buildGames(root,dest);const home=await fs.readFile(path.join(dest,'index.html'),'utf8'),game=await fs.readFile(path.join(dest,'city-driver/index.html'),'utf8');assert.match(home,/href="\/city-driver\//);assert.match(home,/Softqira Run/);assert.match(game,/href="https:\/\/www\.softqira\.com\/\?sq_from=games&amp;sq_path=%2Fcity-driver%2F"[^>]*>Back to Softqira/);assert.match(game,/href="\/">Games/);assert.match(game,/id="sq-game-header"/);assert.match(game,/Softqira Run/i);assert.match(game,/https:\/\/games\.softqira\.com\/city-driver\//);assert.match(home,/https:\/\/games\.softqira\.com\//);await assert.rejects(fs.stat(path.join(dest,'admin.html')),{code:'ENOENT'});await assert.rejects(fs.stat(path.join(dest,'tools')),{code:'ENOENT'});}finally{await fs.rm(dest,{recursive:true,force:true})}});
test('main site lists dedicated Games URLs and redirects old paths without duplicating game files',async()=>{const {buildSite}=await import('./build-site.mjs');const dest=await fs.mkdtemp(path.join(os.tmpdir(),'sq-games-main-'));try{await buildSite(root,'main',dest);const home=await fs.readFile(path.join(dest,'index.html'),'utf8');const categories=JSON.parse(await fs.readFile(path.join(dest,'category-registry.json'),'utf8'));assert.match(home,/href="https:\/\/games\.softqira\.com\/">Browse Games/);assert.equal(categories.find(c=>c.slug==='games').items[0].href,'https://games.softqira.com/city-driver/');assert.match(await fs.readFile(path.join(dest,'_redirects'),'utf8'),/\/games\/\* https:\/\/games\.softqira\.com\/:splat 301/);await assert.rejects(fs.stat(path.join(dest,'games/city-driver/index.html')),{code:'ENOENT'});const vm=await import('node:vm');const ctx=vm.createContext({});vm.runInContext(await fs.readFile(path.join(root,'assets/site-search.js'),'utf8'),ctx);assert.ok(ctx.SoftqiraSearch.rank(ctx.SoftqiraSearch.buildIndex(null,[],[],categories),'Softqira Run').some(i=>i.href==='https://games.softqira.com/city-driver/'));}finally{await fs.rm(dest,{recursive:true,force:true})}});
test('Games landing and shared header use the same lightweight crystal material without altering gameplay source',async()=>{
 const dest=await fs.mkdtemp(path.join(os.tmpdir(),'sq-games-crystal-'));try{
  await buildGames(root,dest);
  const home=await fs.readFile(path.join(dest,'index.html'),'utf8'),game=await fs.readFile(path.join(dest,'city-driver/index.html'),'utf8'),source=await fs.readFile(path.join(root,'categories/games/city-driver/index.html'),'utf8'),css=await fs.readFile(path.join(dest,'assets/game-header.css'),'utf8');
  assert.match(home,/\/assets\/game-header.css\?v=5/);assert.match(game,/\/assets\/game-header.css\?v=5/);
  assert.match(css,/body\[data-sq-game="directory"\][^{}]*\{[^}]*\/assets\/liquid-scene.svg/);
  assert.match(css,/#sq-game-header a:focus-visible\{[^}]*outline:2px solid #254862/);
  assert.match(css,/body\[data-sq-game\]:not\(\[data-sq-game="directory"\]\) #sq-game-header\{[^}]*backdrop-filter:none/);
  assert.ok(await fs.stat(path.join(dest,'assets/liquid-scene.svg')));
  const scripts=html=>[...html.matchAll(/<script(?:\s[^>]*?)?>([\s\S]*?)<\/script>/g)].filter(x=>x[1].trim()).map(x=>x[1]);
  assert.deepEqual(scripts(game),scripts(source),'game scripts remain byte-for-byte untouched');
  assert.equal(await fs.readFile(path.join(dest,'assets/game-header.js'),'utf8'),await fs.readFile(path.join(root,'assets/game-header.js'),'utf8'));
 }finally{await fs.rm(dest,{recursive:true,force:true})}
});

test('game directory anchors artwork to viewport and uses glass controls without filtering gameplay',async()=>{
 const css=await fs.readFile(path.join(root,'assets/game-header.css'),'utf8');
 assert.match(css,/body\[data-sq-game="directory"\]::before\{\s*content:"";position:fixed;inset:0;z-index:-1;pointer-events:none;\s*background:[^}]*\/assets\/liquid-scene.svg/);
 assert.match(css,/--sq-game-glass:radial-gradient\(/);
 assert.match(css,/body\[data-sq-game="directory"\] \.btn\{\s*background:radial-gradient/);
 assert.match(css,/body\[data-sq-game\]:not\(\[data-sq-game="directory"\]\) #sq-game-header\{[^}]*backdrop-filter:none/);
});

test('game chrome is floating and all current game dropdowns receive a non-native accessible control',async()=>{
 const dest=await fs.mkdtemp(path.join(os.tmpdir(),'sq-games-refine-'));try{
  await buildGames(root,dest);
  const css=await fs.readFile(path.join(dest,'assets/game-header.css'),'utf8');
  assert.match(css,/#sq-game-header[^{}]*\{[^}]*top:calc\(6px/);
  assert.match(css,/#sq-game-header[^{}]*\{[^}]*left:max\(9px/);
  assert.match(css,/#sq-game-header[^{}]*\{[^}]*border-radius:28px/);
  const game=await fs.readFile(path.join(dest,'city-driver/index.html'),'utf8');
  assert.match(game,/\/assets\/game-dropdowns.js\?v=2/);
  const control=await fs.readFile(path.join(dest,'assets/game-dropdowns.js'),'utf8');
  assert.match(control,/district.*skyMode.*distance/);
  assert.match(control,/role.*listbox/);
  assert.match(control,/new Event\('change'/);
  assert.doesNotMatch(game,/\b(?:window\.)?(?:alert|confirm|prompt)\s*\(/);
  assert.doesNotMatch(await fs.readFile(path.join(dest,'index.html'),'utf8'),/game-dropdowns.js/);
 }finally{await fs.rm(dest,{recursive:true,force:true})}
});

test('game and directory crystal rims are present in render-blocking CSS, including without JS',async()=>{
 const dest=await fs.mkdtemp(path.join(os.tmpdir(),'sq-games-crystal-permanent-'));try{
  await buildGames(root,dest);
  const htmls=await Promise.all(['index.html','city-driver/index.html'].map(file=>fs.readFile(path.join(dest,file),'utf8')));
  for(const html of htmls){
   assert.match(html,/<link rel="stylesheet" href="\/assets\/liquid-material-textures.css\?v=1"><link rel="stylesheet" href="\/assets\/game-header.css\?v=5">/);
   if(html===htmls[0])assert.match(html,/liquid-refraction.js\?v=edge1/);else assert.doesNotMatch(html,/liquid-refraction.js/);
  }
  const texture=await fs.readFile(path.join(dest,'assets/liquid-material-textures.css'),'utf8');
  assert.match(texture,/body\[data-sq-game\]/);assert.match(texture,/--sq-lens-chrome:url\("data:image\/webp/);
  const css=await fs.readFile(path.join(dest,'assets/game-header.css'),'utf8');
  assert.match(css,/#sq-game-header\{[^}]*background:var\(--sq-lens-chrome/);
  assert.match(css,/body\[data-sq-game="directory"\] \.card\{[^}]*background:var\(--sq-lens-card/);
  assert.match(css,/\.sq-game-dropdown-menu\{[^}]*background:var\(--sq-lens-panel/);
 }finally{await fs.rm(dest,{recursive:true,force:true})}
});

test('Softqira Run blocks phone browsers before gameplay and offers an accessible Games link',async()=>{
 const dest=await fs.mkdtemp(path.join(os.tmpdir(),'sq-run-device-'));
 try {
  await buildGames(root,dest);
  const game=await fs.readFile(path.join(dest,'city-driver/index.html'),'utf8');
  const guard=await fs.readFile(path.join(dest,'assets/run-pc-only.js'),'utf8');
  const lock=await fs.readFile(path.join(dest,'city-driver/pc-only/index.html'),'utf8');
  assert.ok(game.indexOf('/assets/run-pc-only.js?v=1')>0);
  assert.ok(game.indexOf('/assets/run-pc-only.js?v=1')<game.indexOf('<body'));
  assert.match(lock,/This game is currently available on PC only\./);
  assert.match(lock,/<a[^>]+href="\/".*?>Back to Games<\/a>/);
  assert.doesNotMatch(lock,/<audio|id="drive"|<canvas|requestAnimationFrame/);
  const vm=await import('node:vm');
  const run=(nav,width,height,coarse)=>{const urls=[],markers=[];vm.runInNewContext(guard,{navigator:nav,screen:{width,height},matchMedia:()=>({matches:coarse}),location:{replace:x=>urls.push(x)},document:{documentElement:{classList:{add:x=>markers.push(x)}}}});return {urls,markers}};
  for(const [nav,w,h,coarse] of [
   [{userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148',maxTouchPoints:5},390,844,true],
   [{userAgent:'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Mobile Safari/537.36',maxTouchPoints:5},844,390,true],
   [{userAgent:'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15) AppleWebKit/605.1.15',platform:'MacIntel',maxTouchPoints:5},1024,1366,true],
   [{userAgent:'Mozilla/5.0 (Linux; Android 14)',userAgentData:{mobile:false},maxTouchPoints:5},800,1280,true],
   [{userAgent:'Mozilla/5.0 (X11; Linux x86_64)',userAgentData:{mobile:true},maxTouchPoints:5},390,844,true],
   [{userAgent:'Mozilla/5.0 (X11; Linux x86_64)',maxTouchPoints:5},844,390,true]
  ])assert.deepEqual(run(nav,w,h,coarse).urls,['/city-driver/pc-only/']);
  for(const [nav,w,h,coarse] of [
   [{userAgent:'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)',maxTouchPoints:0},1440,900,false],
   [{userAgent:'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',maxTouchPoints:10},1920,1080,false],
   [{userAgent:'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',maxTouchPoints:0},400,800,false]
  ])assert.deepEqual(run(nav,w,h,coarse).urls,[]);
  assert.doesNotMatch(await fs.readFile(path.join(dest,'index.html'),'utf8'),/run-pc-only.js/);
 } finally {await fs.rm(dest,{recursive:true,force:true})}
});
