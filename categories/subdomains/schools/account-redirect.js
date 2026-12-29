'use strict';
(() => {
 const legacySource='https://ahmiiraj123.github.io/Schools/app.html', legacyTarget='https://ahmiiraj123.github.io/Schools/account.html';
 const cloudSource='https://schools-workspace-live.pages.dev/app', cloudTarget='https://schools-workspace-live.pages.dev/account';
 const softSource='https://schools.softqira.com/app', softTarget='https://schools.softqira.com/account';
 const current=location.origin+location.pathname;
 const source=current===legacySource?legacySource:(current===cloudSource||current===cloudSource+'.html'?cloudSource:(current===softSource||current===softSource+'.html'?softSource:''));
 if(!source||(!location.hash&&!location.search))return;
 const target=source===legacySource?legacyTarget:source===softSource?softTarget:cloudTarget;
 const hash=location.hash, hasQuery=!!location.search;
 // A high-entropy result proof is legitimate application state, not an Auth redirect.
 if(!hasQuery&&/^#result-proof=[0-9a-f]{64}$/.test(hash))return;
 // Queries/fragments are not application routing state. Clean old Auth redirects before loading the app.
 try{history.replaceState(null,'',source)}catch{return}
 if(hasQuery||hash.length>12000)return;
 const fields=new URLSearchParams(hash.slice(1)), kind=fields.get('type');
 const passwordKind=kind==='invite'||kind==='recovery';
 if(passwordKind&&(fields.has('access_token')||fields.has('token_hash'))){
  const clean=new URLSearchParams();
  for(const name of ['type','access_token','token_hash','expires_at']){
   const values=fields.getAll(name);
   if(values.length>1)return;
   if(values.length===1)clean.set(name,values[0]);
  }
  location.replace(target+'#'+clean);
 }else if(fields.has('error')||fields.has('error_code'))location.replace(target+'#link_unavailable');
})();