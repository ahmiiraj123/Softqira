const RETURNS=new Set(['main','links','tools','hisab','hisab-domain','kamyti','games','admin']);
const RESUME='sq-signup-resume';
export function signupURL(query,{resume=false}={}){
 const url=new URL('https://accounts.softqira.com/signup');
 const key=query.get('return');
 if(RETURNS.has(key))url.searchParams.set('return',key==='hisab-domain'?'hisab':key);
 if(resume)url.searchParams.set('resume','1');
 return url.href;
}
export function isOAuthRequest(query){return query.has('client_id')&&query.has('redirect_uri')}
export function startSignup(location,storage){
 const query=new URLSearchParams(location.search);
 if(isOAuthRequest(query)){
  try{storage.setItem(RESUME,JSON.stringify({search:location.search,at:Date.now()}));return signupURL(query,{resume:true})}catch{}
 }
 return signupURL(query);
}
export function restoreSignupRequest(location,storage,history){
 if(new URLSearchParams(location.search).get('signup_resume')!=='1'||!['/login','/sign-in','/signin'].includes(location.pathname))return false;
 try{const entry=JSON.parse(storage.getItem(RESUME)||'null');storage.removeItem(RESUME);if(!entry||typeof entry.search!=='string'||entry.search.length>4096||!entry.search.startsWith('?')||!Number.isFinite(entry.at)||Date.now()-entry.at>1800000||Date.now()<entry.at||!isOAuthRequest(new URLSearchParams(entry.search)))return false;history.replaceState(history.state,'',location.pathname+entry.search);return true}catch{return false}
}
