import fs from 'node:fs';import assert from 'node:assert/strict';import vm from 'node:vm';
function anchor(label,href){
 const svg={nodeType:1},node={nodeType:3,textContent:label,remove(){a.childNodes=a.childNodes.filter(x=>x!==node)}};
 const attrs=new Map([['href',href]]);
 const a={childNodes:[svg,node],getAttribute:k=>attrs.get(k)??null,hasAttribute:k=>attrs.has(k),setAttribute:(k,v)=>attrs.set(k,v),append:x=>a.childNodes.push(x)};
 return [a,svg];
}
const routes=[['Home','/'],['Tools','/tools/'],['Web Apps','/apps'],['Portfolio','/portfolio'],['Profile','/profile?signin=1']];
const links=routes.map(([label,href])=>anchor(label,href));
const attrs=new Map();
const dock={hasAttribute:k=>attrs.has(k),setAttribute:(k,v)=>attrs.set(k,v),querySelectorAll:q=>{assert.equal(q,'a[data-site-nav]');return links.map(x=>x[0]);}};
const doc={querySelectorAll:q=>{assert.equal(q,'nav.mobile.sq-public-nav');return [dock]},createElement:()=>({nodeType:1,setAttribute(k,v){this[k]=v}})};
const context=vm.createContext({document:doc});
vm.runInContext((()=>{const src=fs.readFileSync('shared/auth/platform.js','utf8');return src.slice(src.indexOf('function prepareMobileDock()'),src.indexOf('function updatePublicNav()'))})()+'; prepareMobileDock(); prepareMobileDock();',context);
assert(dock.hasAttribute('data-sq-dock-ready'));
for(let i=0;i<links.length;i++){
 const [a,svg]=links[i];const [label,href]=routes[i];
 assert.equal(a.getAttribute('href'),href);
 assert.equal(a.getAttribute('aria-label'),label);
 assert.equal(a.childNodes[0],svg);
 assert.equal(a.childNodes.length,2);
 assert.equal(a.childNodes[1].className,'sq-dock-label');
 assert.equal(a.childNodes[1].textContent,label);
 assert.equal(a.childNodes[1]['aria-hidden'],'true');
}
console.log('PASS all five routes preserve exact hrefs/icons; labels added once with accessible names');
