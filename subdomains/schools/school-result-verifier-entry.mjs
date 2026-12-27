import {resultToken,mountPublicResultVerifier} from './school-result-verifier.mjs?v=shareable-result-1';
const root=document.getElementById('result-verification');
const cfg=window.SCHOOLS_PILOT??{};
const origin=(()=>{try{const u=new URL(cfg.url);return u.protocol==='https:'&&u.origin===cfg.url&&/^[a-z0-9]+\.supabase\.co$/.test(u.hostname)?u.origin:null;}catch{return null;}})();
function render(){const target=document.createElement('div');root.replaceChildren(target);void mountPublicResultVerifier(target,{token:resultToken(location.hash),async verify(token){
 if(!origin||!/^sb_publishable_[A-Za-z0-9_-]+$/.test(cfg.key??''))throw new Error('Missing verifier configuration');
 const response=await fetch(origin+'/rest/v1/rpc/schools_verify_exam_result_card',{method:'POST',headers:{apikey:cfg.key,'Content-Type':'application/json'},body:JSON.stringify({p_token:token}),cache:'no-store',credentials:'omit',redirect:'error'});
 if(!response.ok)throw new Error('Verification unavailable');
 return response.json();
}});}
if(root){render();window.addEventListener('hashchange',render);}
