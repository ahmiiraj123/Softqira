const HOST='https://accounts.softqira.com';
const BACKEND='https://signup.softqira.com';
const PHONE=new Set(['/api/signup/phone/status','/api/signup/phone/send','/api/signup/phone/verify']);
const HEADERS={'cache-control':'no-store','content-type':'application/json; charset=utf-8','referrer-policy':'no-referrer','x-content-type-options':'nosniff'};
const reply=(status,data)=>new Response(JSON.stringify(data),{status,headers:HEADERS});
// Shared registration executes in Accounts, retaining the actual peer IP.
// The dedicated phone service retains its own gateway key; only its exact authenticated routes are forwarded.
export function createSignupRouter({registration,fetcher=fetch}){
 return async req=>{
 const url=new URL(req.url),path=url.pathname;
 if(url.origin!==HOST||req.headers.get('origin')!==HOST||req.method!=='POST')return reply(403,{error:'Use the official Softqira account page.'});
 if(path==='/api/signup/start'||path==='/api/signup/complete'){
   const pathname=path.replace('/api/signup/','/api/');
   return registration(new Request(HOST+pathname,req));
 }
 if(!PHONE.has(path))return reply(404,{error:'Not found.'});
 if(!(req.headers.get('content-type')||'').startsWith('application/json'))return reply(400,{error:'Invalid request.'});
 const auth=req.headers.get('authorization')||'';
 if(!/^Bearer [^\s]{1,16384}$/.test(auth))return reply(401,{error:'Sign in to your Softqira account.'});
 let body;try{body=await req.text();if(body.length>4000)return reply(413,{error:'Request too large.'});JSON.parse(body)}catch{return reply(400,{error:'Invalid request.'})}
 try{const response=await fetcher(BACKEND+path.replace('/api/signup/','/api/'),{method:'POST',headers:{Origin:BACKEND,'Content-Type':'application/json',Authorization:auth},body,redirect:'error',signal:AbortSignal.timeout(32000)});
 const data=await response.json();return reply(response.status,data);
 }catch{return reply(503,{error:'Phone verification is temporarily unavailable.'})}
 };
}
