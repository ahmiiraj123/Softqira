/* Presentation-only count-up. Never writes booking or payment data. */
(()=>{"use strict";
const motion=matchMedia("(prefers-reduced-motion: reduce)");
const selector=".dashboard-stats .stat > strong,#summary .stat dd,#received,#cash,#card,#unpaid";
const seen=new WeakMap(),last=new Map(),active=new Map();
const format=new Intl.NumberFormat("en-GB");
function scan(){
document.querySelectorAll(selector).forEach((el,i)=>{
const raw=el.textContent.trim(), old=seen.get(el);
if(old&&(raw===old.raw||raw===old.frame))return;
const m=raw.match(/^(£)?(-?\d[\d,]*)(\.\d+)?$/);if(!m||el.children.length)return;
const target=Number((m[2]+(m[3]||"")).replace(/,/g,""));if(!Number.isFinite(target))return;
const key=el.id||el.closest(".stat")?.querySelector("dt,.stat-top")?.textContent.trim()||String(i);
const start=last.get(key)??0;last.set(key,target);
const state={raw,frame:raw};seen.set(el,state);
if(motion.matches||start===target)return;
const decimals=m[3]?m[3].length-1:0;
const fmt=new Intl.NumberFormat("en-GB",{minimumFractionDigits:decimals,maximumFractionDigits:decimals});
const begin=performance.now();active.set(el,state);
function tick(now){
if(!el.isConnected||seen.get(el)!==state||el.textContent.trim()!==state.frame){if(active.get(el)===state)active.delete(el);return;}
const t=motion.matches?1:Math.min(1,(now-begin)/550);
state.frame=t===1?raw:(m[1]||"")+fmt.format(start+(target-start)*(1-Math.pow(1-t,3)));
el.textContent=state.frame;
if(t<1)requestAnimationFrame(tick);else active.delete(el);
}
requestAnimationFrame(tick);
});
}
let queued=false;const observer=new MutationObserver(()=>{if(!queued){queued=true;requestAnimationFrame(()=>{queued=false;scan()})}});
function init(){observer.observe(document.body,{subtree:true,childList:true,characterData:true});scan()}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init,{once:true});else init();
})();