import {Pool} from 'pg';
import {createRemoteJWKSet,jwtVerify} from 'jose';
import form from './signup.html';
import shell from '../../accounts-source/index.html';
import css from '../../accounts-source/style.css';
import liquidCss from '../../accounts-source/liquid-account.css';
import liquidTextures from '../../accounts-source/liquid-material-textures.css';
import brandStyles from '../../accounts-source/brand-wordmark.css';
import edgeCss from '../../assets/liquid-edge.css';
import optics from '../../accounts-source/liquid-optics.txt';
import wallpaper from '../../accounts-source/liquid-wallpaper.txt';
import edgeWorker from '../../accounts-source/liquid-edge-worker.txt';
import signupExtra from './signup-extra.css';
import logoData from '../../assets/seo-logo.png';
import faviconData from '../../assets/softqira-favicon.png';
import wordmarkData from '../../assets/softqira-wordmark.png';
import wordmarkWhiteData from '../../assets/softqira-wordmark-white.png';
import appleData from '../../assets/softqira-icon-apple-180.png';
import {getPublicBrandAppearance} from '../../accounts-source/brand-appearance.mjs';
import {renderSignupPage} from './signup-view.mjs';
const html=renderSignupPage(shell,form);
const visualAssets={
 '/style.css':[css+'\n'+liquidCss+'\n'+liquidTextures+'\n'+brandStyles+'\n'+edgeCss,'text/css'],
 '/signup-extra.css':[signupExtra,'text/css'],
 '/liquid-optics.js':[optics,'application/javascript'],
 '/liquid-edge-worker.js':[edgeWorker,'application/javascript'],
 '/liquid-scene.svg':[wallpaper,'image/svg+xml']
};
const brandImages={'/brand-logo.png':logoData,'/brand-favicon.png':faviconData,'/brand-wordmark.png':wordmarkData,'/brand-wordmark-white.png':wordmarkWhiteData,'/brand-apple.png':appleData};

import js from './app.txt';
import {createRegistration} from './registration.mjs';
import {createPhoneApi} from './phone.mjs';
const HOST='https://signup.softqira.com',origin='https://ep-spring-star-bhp21vck.neonauth.c-10.eu-central-1.aws.neon.tech',issuer=origin+'/neondb/auth';
const db=new Pool({connectionString:process.env.DATABASE_URL,max:3,connectionTimeoutMillis:10000,statement_timeout:12000});
const key=createRemoteJWKSet(new URL(issuer+'/jwks'));
const verifyJWT=async t=>(await jwtVerify(t,key,{issuer:origin,algorithms:['EdDSA'],requiredClaims:['sub','iat','exp']})).payload;
const api=createRegistration({db,verifyJWT});
const phoneApi=createPhoneApi({db,verifyJWT,gatewayKey:process.env.SIGNUP_WA_API_KEY});
const h={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'none'; script-src 'self'; worker-src 'self'; style-src 'self' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; connect-src 'self' "+origin+"; frame-src "+origin+"; img-src 'self' data: blob: https://br-sweet-art-bhqxcw1e-platform.compute.c-10.eu-central-1.aws.neon.tech; base-uri 'none'; frame-ancestors 'none'; form-action 'none'",'X-Robots-Tag':'noindex,nofollow'};
let statusCache={at:0,ready:false};async function gatewayHealth(){if(Date.now()-statusCache.at<60000)return statusCache.ready;let ready=false;try{const r=await fetch('https://openwa-otp-672l.onrender.com/api/customer-v1/app',{headers:{'x-api-key':process.env.SIGNUP_WA_API_KEY||''},redirect:'error',signal:AbortSignal.timeout(10000)});ready=r.ok}catch{}statusCache={at:Date.now(),ready};return ready}export default {async fetch(req){let u=new URL(req.url);if(req.method==='GET'&&u.pathname==='/health')return Response.json({configured:!!process.env.SIGNUP_WA_API_KEY,gatewayReady:await gatewayHealth()},{headers:{'cache-control':'no-store'}});if(u.origin!==HOST)return new Response('Use signup.softqira.com.',{status:403,headers:h});if(u.pathname.startsWith('/api/phone/'))return phoneApi(req);if(u.pathname.startsWith('/api/'))return api(req);if(req.method!=='GET')return new Response('Method not allowed',{status:405,headers:h});if(u.pathname==='/brand-appearance.json')return new Response(JSON.stringify(await getPublicBrandAppearance()),{headers:{...h,'content-type':'application/json; charset=utf-8'}});if(Object.hasOwn(brandImages,u.pathname))return new Response(Buffer.from(brandImages[u.pathname].split(',')[1],'base64'),{headers:{...h,'content-type':'image/png','cache-control':'public,max-age=3600'}});if(Object.hasOwn(visualAssets,u.pathname)){const [asset,type]=visualAssets[u.pathname];return new Response(asset,{headers:{...h,'content-type':type+'; charset=utf-8'}})}if(u.pathname==='/'||u.pathname==='/profile'||u.pathname==='/profile/'){const target=new URL(u.pathname==='/'?'https://accounts.softqira.com/sign-up':'https://accounts.softqira.com/verify-phone');const key=u.searchParams.get('return');if(['main','links','tools','hisab','kamyti','games','admin'].includes(key))target.searchParams.set('return',key);if(u.searchParams.get('resume')==='1')target.searchParams.set('resume','1');return new Response(null,{status:302,headers:{'cache-control':'no-store','referrer-policy':'no-referrer',location:target.href}})}if(u.pathname==='/app.js')return new Response(js,{headers:{...h,'content-type':'application/javascript; charset=utf-8'}});return new Response('Not found',{status:404,headers:h})}};
