import fs from 'node:fs/promises';import path from 'node:path';
export async function applyGameHeader(out,categories){
 const game=categories.find(c=>c.slug==='games');if(!game)return;
 const template=await fs.readFile(new URL('../shared/components/game-header.html',import.meta.url),'utf8');
 await fs.mkdir(path.join(out,"assets"),{recursive:true});
 for(const f of ['game-header.css','game-header.js','game-dropdowns.js','liquid-material-textures.css'])await fs.copyFile(new URL('../assets/'+f,import.meta.url),path.join(out,'assets',f));
 for(const item of game.items){
  const target=path.join(out,'games',item.slug,'index.html');let html=await fs.readFile(target,'utf8');
  if(html.includes('id="sq-game-header"'))continue; // An explicitly branded entry is not duplicated.
  const head='<link rel="stylesheet" href="/assets/liquid-material-textures.css?v=1"><link rel="stylesheet" href="/assets/game-header.css?v=5"><script defer src="/central-session.js?v=1"></script><script defer src="/assets/game-header.js?v=1"></script><script src="/assets/game-dropdowns.js?v=2"></script>';
  if(/<\/head>/i.test(html))html=html.replace(/<\/head>/i,head+'</head>');else html=head+html;
  if(/<body\b[^>]*>/i.test(html))html=html.replace(/<body\b([^>]*)>/i,(_m,attrs)=>'<body'+attrs+' data-sq-game="'+item.slug+'">'+template);
  else html='<body data-sq-game="'+item.slug+'">'+template+html+'</body>';
  await fs.writeFile(target,html);
 }
}
