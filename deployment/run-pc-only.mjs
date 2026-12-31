// Keep device availability independent of the game's source and its imported audio.
import fs from 'node:fs/promises';
import path from 'node:path';

const lockPath='/city-driver/pc-only/';
const lockCopy='<main class="pc-lock-card"><img class="pc-lock-brand" src="/assets/softqira-wordmark.png?v=brand3" alt="Softqira" width="480" height="152"><span class="pc-lock-badge" aria-hidden="true"><svg width="37" height="37" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="26" height="18" rx="3"/><path d="M10 28h12M16 22v6"/><path d="m13 13 2 2 4-4"/></svg></span><p class="pc-lock-eyebrow">SOFTQIRA RUN</p><h1>This game is currently available on PC only.</h1><p>Open Softqira Run on your computer to play with keyboard controls.</p><a class="pc-lock-back" href="/">Back to Games</a></main>';
const lockCSS=`
.pc-lock-card{box-sizing:border-box;display:flex;flex-direction:column;align-items:center;gap:17px;width:min(calc(100vw - 34px),430px);max-width:100%;padding:30px 24px;color:#172d45;background:radial-gradient(ellipse at 12% 0%,#fff9,transparent 50%),linear-gradient(145deg,#fff9,#e8f1f9d4);border:1px solid #fff9;border-radius:32px;box-shadow:inset 0 1px 2px #fff,0 22px 60px #274b6d25;text-align:center;margin:auto}
.pc-lock-brand{width:112px;height:auto;margin:0 auto 3px;object-fit:contain}
.pc-lock-badge{box-sizing:border-box;width:74px;height:74px;display:grid;place-items:center;color:#456d9b;background:linear-gradient(145deg,#fff,#dce9f6);border:1px solid #fff;border-radius:24px;box-shadow:inset 0 1px 4px #fff,0 4px 18px #40608316}
.pc-lock-card .pc-lock-eyebrow{font:760 11px/1.45 system-ui,sans-serif;letter-spacing:2px;color:#466581;margin:0}
.pc-lock-card h1{font:760 clamp(23px,7vw,31px)/1.2 system-ui,sans-serif;letter-spacing:-.8px;color:#172d45;margin:0}
.pc-lock-card p{font:400 15px/1.5 system-ui,sans-serif;letter-spacing:normal;color:#4e647d;margin:0;max-width:290px}
.pc-lock-back{box-sizing:border-box;display:flex;align-items:center;justify-content:center;min-height:49px;width:100%;margin-top:5px;padding:12px 18px;text-decoration:none;color:#fff;background:linear-gradient(150deg,#417eb7,#2b578a);border:1px solid #fff8;border-radius:18px;font:650 15px/1.3 system-ui,sans-serif;box-shadow:inset 0 1px 3px #d4e8fb70,0 4px 12px #2b578a29}
.pc-lock-back:focus-visible{outline:2px solid #233e5f;outline-offset:4px}
@media(max-height:540px){.pc-lock-card{padding:14px 20px;gap:8px;border-radius:24px}.pc-lock-brand{width:84px;margin:0}.pc-lock-badge{width:42px;height:42px;border-radius:14px}.pc-lock-badge svg{width:25px;height:25px}.pc-lock-card .pc-lock-eyebrow{font-size:10px}.pc-lock-card h1{font-size:21px}.pc-lock-card p{font-size:13px;line-height:1.3}.pc-lock-back{min-height:40px;padding:9px 15px;margin-top:2px;border-radius:14px}}
`;
const lockBackground='radial-gradient(ellipse at 20% 0%,#d0e8fc,transparent 54%),radial-gradient(ellipse at 95% 50%,#e0e5f8,transparent 56%),#edf4fb';
const guard=`(()=>{const n=navigator,ua=n.userAgent||'',touch=n.maxTouchPoints||0;const portable=/Android|iPhone|iPad|iPod|Windows Phone|BlackBerry|Opera Mini|IEMobile|webOS/i.test(ua)||n.userAgentData?.mobile===true||((n.platform==='MacIntel'||/Macintosh/.test(ua))&&touch>1)||(touch>0&&matchMedia('(pointer:coarse)').matches&&Math.min(screen.width,screen.height)<=600);if(!portable)return;document.documentElement.classList.add('sq-run-pc-only');location.replace('${lockPath}');})();\n`;

export async function applyRunPcOnly(out){
 const target=path.join(out,'city-driver/index.html');
 if(!await fs.stat(target).then(s=>s.isFile()).catch(()=>false))return;
 const source=await fs.readFile(target,'utf8');
 const html=source.replace(/<meta charset="utf-8">/i,'<meta charset="utf-8"><style>#sq-run-lock{display:none}html.sq-run-pc-only body>*:not(#sq-run-lock){display:none!important}html.sq-run-pc-only #sq-run-lock{position:fixed;inset:0;z-index:2147483647;display:flex;align-items:center;justify-content:center;box-sizing:border-box;padding:env(safe-area-inset-top,0px) 0 env(safe-area-inset-bottom,0px);overflow:auto;background:'+lockBackground+'}'+lockCSS+'</style><script src="/assets/run-pc-only.js?v=1"></script>')
 .replace(/<body\b[^>]*>/i,body=>body+'<section id="sq-run-lock" aria-label="Device availability">'+lockCopy+'</section>');
 await fs.writeFile(target,html);
 await fs.writeFile(path.join(out,'assets/run-pc-only.js'),guard);
 const dir=path.join(out,'city-driver','pc-only');
 await fs.mkdir(dir,{recursive:true});
 await fs.writeFile(path.join(dir,'index.html'),'<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="robots" content="noindex,follow"><title>Softqira Run | PC only</title><link rel="icon" href="/assets/softqira-favicon.png?v=brand3"><style>html{background:'+lockBackground+';color-scheme:light}body{margin:0;display:flex;align-items:center;justify-content:center;min-height:100vh;min-height:100svh;box-sizing:border-box;padding:calc(16px + env(safe-area-inset-top,0px)) 0 calc(16px + env(safe-area-inset-bottom,0px))}'+lockCSS+'</style></head><body>'+lockCopy+'</body></html>');
}
