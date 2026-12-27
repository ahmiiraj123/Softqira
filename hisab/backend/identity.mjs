import { createHash, randomBytes } from 'node:crypto';
import { jwtVerify, createRemoteJWKSet } from 'jose';

const hash = (value) => createHash('sha256').update(value).digest('hex');
const isSecret = (value) => typeof value === 'string' && /^[A-Za-z0-9_-]{43,128}$/.test(value);
const isUUID = (value) => typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
function validateIdentity(identity) {
 if (!identity || typeof identity.issuer !== 'string' || !identity.issuer.startsWith('https://') || typeof identity.subject !== 'string' || !identity.subject || identity.subject.length > 255 || typeof identity.email !== 'string' || identity.email.length>254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(identity.email)) throw new Error('Invalid verified identity');
 return identity;
}
function validateBinding(b) {
 if (typeof b !== 'string' || b.length < 43 || b.length > 160 || !/^[A-Za-z0-9_-]+$/.test(b)) throw new Error('Invalid browser binding');
}
export async function verifyIdentity(idToken,{issuer,clientId,nonce,key,jwksUrl}) {
 if (!isSecret(nonce) || !clientId || !issuer?.startsWith('https://') || typeof idToken !== 'string' || idToken.length > 16384) throw new Error('Invalid identity context');
 const trustedKey = key ?? createRemoteJWKSet(new URL(jwksUrl));
 const {payload} = await jwtVerify(idToken,trustedKey,{issuer,audience:clientId,algorithms:['EdDSA'],requiredClaims:['sub','iss','aud','iat','exp','nonce','email','email_verified'],maxTokenAge:'10m',clockTolerance:5});
 if (payload.nonce!==nonce || payload.email_verified!==true || (Array.isArray(payload.aud)&&payload.aud.length!==1) || (payload.azp!==undefined&&payload.azp!==clientId)) throw new Error('Invalid app identity');
 return validateIdentity({issuer,subject:payload.sub,email:payload.email.toLowerCase()});
}
// Keep each application's copy on its own database. Backend-only grants, no public Data API.
export const LINK_SCHEMA = `
CREATE SCHEMA IF NOT EXISTS softqira_sso;
REVOKE ALL ON SCHEMA softqira_sso FROM PUBLIC;
CREATE TABLE IF NOT EXISTS softqira_sso.identity_links (
 issuer text NOT NULL, subject text NOT NULL, local_id uuid UNIQUE NOT NULL,
 linked_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY (issuer, subject)
);
CREATE TABLE IF NOT EXISTS softqira_sso.link_grants (
 token_hash text PRIMARY KEY, binding_hash text NOT NULL,
 issuer text NOT NULL, subject text NOT NULL, email text NOT NULL,
 expires_at timestamptz NOT NULL DEFAULT now() + interval '5 minutes',
 consumed_at timestamptz
);
CREATE INDEX IF NOT EXISTS sso_grant_expiry ON softqira_sso.link_grants(expires_at);
ALTER TABLE softqira_sso.identity_links ENABLE ROW LEVEL SECURITY;
ALTER TABLE softqira_sso.link_grants ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON ALL TABLES IN SCHEMA softqira_sso FROM PUBLIC;
`;
export async function findLink(db,identity) {
 const {issuer,subject}=validateIdentity(identity);
 const result=await db.query('SELECT local_id FROM softqira_sso.identity_links WHERE issuer=$1 AND subject=$2',[issuer,subject]);
 return result.rows[0]?.local_id??null;
}
// The proof MUST be made server-side after checking the legacy account's password.
// Never deserialize proof or localId from an unverified browser request.
export async function linkVerified(db,identity,proof) {
 const {issuer,subject}=validateIdentity(identity);
 if (proof?.freshPasswordProof !== true || !isUUID(proof.localId)) throw new Error('Fresh local password verification is required');
 const result=await db.query('INSERT INTO softqira_sso.identity_links(issuer,subject,local_id) VALUES($1,$2,$3) ON CONFLICT DO NOTHING RETURNING local_id',[issuer,subject,proof.localId]);
 if(result.rows[0]?.local_id===proof.localId)return proof.localId;
 // Idempotent same-pair retry only. Never infer by email or move an existing link.
 const existing=await findLink(db,identity);
 if(existing===proof.localId)return existing;
 throw new Error('Account already linked');
}
export async function issueLinkGrant(db,identity,binding) {
 const {issuer,subject,email}=validateIdentity(identity);validateBinding(binding);
 const token=randomBytes(32).toString('base64url');
 await db.query('INSERT INTO softqira_sso.link_grants(token_hash,binding_hash,issuer,subject,email) VALUES($1,$2,$3,$4,$5)',[hash(token),hash(binding),issuer,subject,email]);
 return token;
}
export async function consumeLinkGrant(db,token,binding) {
 if(!isSecret(token))throw new Error('Invalid link grant');validateBinding(binding);
 const r=await db.query('UPDATE softqira_sso.link_grants SET consumed_at=now() WHERE token_hash=$1 AND binding_hash=$2 AND consumed_at IS NULL AND expires_at>now() RETURNING issuer,subject,email',[hash(token),hash(binding)]);
 if(r.rows.length!==1)throw new Error('Invalid or expired link grant');
 return validateIdentity(r.rows[0]);
}
// Real Neon OIDC tokens intentionally omit email verification from the ID token;
// fetch it from the pinned issuer's userinfo endpoint using the resource-bound
// access token. Never accept userinfo, claims, or identity JSON from the browser.
export async function verifyProviderTokens(idToken,accessToken,{issuer,clientId,nonce,key,jwksUrl,resource},fetchInfo=fetch) {
 if(!isSecret(nonce)||!issuer?.startsWith('https://')||!clientId||!resource?.startsWith('https://')||typeof idToken!=='string'||typeof accessToken!=='string'||idToken.length>16384||accessToken.length>16384)throw new Error('Invalid identity context');
 const trustedKey=key??createRemoteJWKSet(new URL(jwksUrl));
 const id=(await jwtVerify(idToken,trustedKey,{issuer,audience:clientId,algorithms:['EdDSA'],requiredClaims:['sub','aud','iss','iat','exp','nonce'],maxTokenAge:'10m',clockTolerance:5})).payload;
 if(id.nonce!==nonce||(Array.isArray(id.aud)&&id.aud.length!==1)||(id.azp!==undefined&&id.azp!==clientId))throw new Error('Invalid ID token');
 const at=(await jwtVerify(accessToken,trustedKey,{issuer,audience:resource,algorithms:['EdDSA'],requiredClaims:['sub','aud','iss','iat','exp','client_id'],maxTokenAge:'10m',clockTolerance:5})).payload;
 if(at.sub!==id.sub||at.client_id!==clientId||(at.azp!==undefined&&at.azp!==clientId)||!String(at.scope||'').split(' ').includes('openid')||!String(at.scope||'').split(' ').includes('email'))throw new Error('Invalid app access token');
 const response=await fetchInfo(issuer+'/oauth2/userinfo',{headers:{Authorization:'Bearer '+accessToken,Accept:'application/json'},redirect:'error',signal:AbortSignal.timeout(12000)});
 if(!response.ok)throw new Error('Could not verify account');
 const profile=await response.json();
 if(profile.sub!==id.sub||profile.email_verified!==true)throw new Error('A verified email is required');
 return validateIdentity({issuer,subject:id.sub,email:String(profile.email||'').toLowerCase()});
}
export const OAUTH_SCHEMA=`
CREATE TABLE IF NOT EXISTS softqira_sso.oauth_requests (
 state_hash text PRIMARY KEY, binding_hash text NOT NULL,
 nonce text NOT NULL, verifier text NOT NULL, challenge text NOT NULL,
 expires_at timestamptz NOT NULL DEFAULT now() + interval '10 minutes',
 consumed_at timestamptz
);
CREATE INDEX IF NOT EXISTS sso_request_expiry ON softqira_sso.oauth_requests(expires_at);
ALTER TABLE softqira_sso.oauth_requests ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON softqira_sso.oauth_requests FROM PUBLIC;
`;
const randomSecret=()=>randomBytes(32).toString('base64url');
function validateConfig(cfg){
 for(const k of ['issuer','resource','redirectUri']){
  const u=new URL(cfg[k]);if(u.protocol!=='https:'||u.username||u.password||u.hash||u.search)throw new Error('Invalid SSO configuration');
 }
 if(!cfg.clientId||cfg.clientId.length>200)throw new Error('Invalid client');
}
export async function startAuthorization(db,cfg,binding){
 validateConfig(cfg);validateBinding(binding);
 const state=randomSecret(),nonce=randomSecret(),verifier=randomBytes(48).toString('base64url'),challenge=createHash('sha256').update(verifier).digest('base64url');
 await db.query('INSERT INTO softqira_sso.oauth_requests(state_hash,binding_hash,nonce,verifier,challenge) VALUES($1,$2,$3,$4,$5)',[hash(state),hash(binding),nonce,verifier,challenge]);
 const url=new URL(cfg.issuer+'/oauth2/authorize');
 url.search=new URLSearchParams({response_type:'code',client_id:cfg.clientId,redirect_uri:cfg.redirectUri,scope:'openid email profile',resource:cfg.resource,code_challenge:challenge,code_challenge_method:'S256',state,nonce}).toString();
 return {url:url.href};
}
export async function takeAuthorization(db,state,binding){
 if(!isSecret(state))throw new Error('Invalid authorization state');validateBinding(binding);
 const r=await db.query('UPDATE softqira_sso.oauth_requests SET consumed_at=now() WHERE state_hash=$1 AND binding_hash=$2 AND consumed_at IS NULL AND expires_at>now() RETURNING nonce,verifier,challenge',[hash(state),hash(binding)]);
 if(r.rows.length!==1)throw new Error('Invalid or expired authorization request');return r.rows[0];
}
export async function finishAuthorization(db,cfg,{state,binding,code},transport=fetch){
 validateConfig(cfg);if(typeof code!=='string'||!code||code.length>4096)throw new Error('Invalid authorization code');
 const tx=await takeAuthorization(db,state,binding);
 const body=new URLSearchParams({grant_type:'authorization_code',client_id:cfg.clientId,redirect_uri:cfg.redirectUri,code,code_verifier:tx.verifier,resource:cfg.resource});
 const headers={'Content-Type':'application/x-www-form-urlencoded',Accept:'application/json'};
 const response=await transport(cfg.issuer+'/oauth2/token',{method:'POST',body,headers,redirect:'error',signal:AbortSignal.timeout(15000)});
 if(!response.ok)throw new Error('Unable to exchange sign-in code');
 const t=await response.json();return verifyProviderTokens(t.id_token,t.access_token,{...cfg,nonce:tx.nonce},transport);
}
