// The public landing page does not probe identity or read sessions. Preserve known legacy entry URLs.
(()=>{'use strict';
const q=new URLSearchParams(location.search),h=new URLSearchParams(location.hash.slice(1));
const callback=(q.has('code')||q.has('error'))&&q.has('state');
const token=['invite','verify','setup'].some(key=>h.has(key))||location.hash==='#signup';
const open=q.get('open'),views=['home','activity','family','recurring','profile','admin','notifications'];
const direct=views.includes(open)?open:null;
const standalone=navigator.standalone===true||matchMedia('(display-mode: standalone)').matches;
if(callback||token||direct||(standalone&&q.get('public')!=='1')||q.has('circle')){
 location.replace('/'+(callback||token?'home':direct||'home')+location.search+location.hash);
}
})();
