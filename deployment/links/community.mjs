/* Community is isolated from profile publishing. All routes require a verified
 * Links-audience identity supplied by the Worker, not a user-supplied owner ID. */
const DAY=86400, MESSAGE_TTL=7*DAY;
const now=()=>Math.floor(Date.now()/1000);
const uuid=v=>typeof v==='string'&&/^[0-9a-f-]{36}$/i.test(v);
const handle=v=>typeof v==='string'&&/^[a-z0-9][a-z0-9_-]{1,29}$/.test(v);
const clean=v=>String(v??'').replace(/[\u0000-\u001f\u007f]/g,' ').trim();
const person=p=>({name:clean(p?.name).slice(0,60)||'Softqira user',handle:clean(p?.username).toLowerCase().slice(0,30)});
const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'};
const json=(value,status=200)=>Response.json(value,{status,headers});
const error=(text,status=400)=>json({error:text},status);
const changes=r=>Number(r?.meta?.changes??r?.changes??0);
const expiry=t=>t==null?null:Number(t)+MESSAGE_TTL;
const msgMeta=r=>({id:r.id, senderName:r.sender_name,senderHandle:r.sender_handle,recipientName:r.recipient_name,recipientHandle:r.recipient_handle,createdAt:r.created_at,seenAt:r.seen_at,expiresAt:expiry(r.seen_at)});
const targetPerson=row=>{let payload;try{payload=JSON.parse(row.payload)}catch{}return{name:clean(payload?.name).slice(0,60)||'Softqira user',handle:row.handle}};
async function getTarget(db,h,published=true){
 if(!handle(h))return null;
 return db.prepare('SELECT owner,handle,payload FROM profiles WHERE handle=?'+(published?' AND published=1':'')).bind(h).first();
}
async function getBlock(db,owner,target){
 return db.prepare('SELECT id FROM community_blocks WHERE (owner=? AND blocked=?) OR (owner=? AND blocked=?)').bind(owner,target,target,owner).first();
}
async function parse(req){
 if(!(req.headers.get('Content-Type')||'').toLowerCase().startsWith('application/json'))return null;
 const length=Number(req.headers.get('Content-Length')||0);if(length>18000)return null;
 const text=await req.text();if(text.length>12000)return null;
 try{const body=JSON.parse(text);return body&&typeof body==='object'&&!Array.isArray(body)?body:null}catch{return null}
}
function listWindow(u){const off=Number(u.searchParams.get('offset')||0);return Number.isSafeInteger(off)&&off>=0&&off<=10000?off:0}
function paged(rows,off,map){return {items:rows.slice(0,25).map(map),nextOffset:rows.length>25?off+25:null};}
async function getMessage(db,id,owner,t){
 if(!uuid(id))return null;
 return db.prepare('SELECT * FROM community_messages WHERE id=? AND (sender=? OR recipient=?) AND (seen_at IS NULL OR seen_at>?)').bind(id,owner,owner,t-MESSAGE_TTL).first();
}
const GUEST_TTL=30*DAY,GUEST_ORIGIN='https://links.softqira.com',HEX=/^[a-f0-9]{64}$/;
const emailOK=v=>typeof v==='string'&&v.length<=254&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
const digest=async v=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(v))),b=>b.toString(16).padStart(2,'0')).join('');
const emailDigest=v=>digest('softqira-guest-email:'+v.trim().toLowerCase());
const freshToken=()=>Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,'0')).join('');
const keyDigest=v=>digest('softqira-guest-key:'+v);
export async function communityMessagingEnabled(env,owner){
 const result=await env.DB.prepare('SELECT messaging_enabled FROM community_preferences WHERE owner=?').bind(owner).first();
 return Number(result?.messaging_enabled)===1;
}
async function purgeGuestOrphans(db,owner){
 await db.prepare('DELETE FROM community_guest_subscriptions WHERE '+(owner?'owner=? AND ':'')+'NOT EXISTS(SELECT 1 FROM community_guest_keys k WHERE k.subscription_id=community_guest_subscriptions.id)').bind(...(owner?[owner]:[])).run();
}
async function guestRecord(db,owner,token,t){
 if(typeof token!=='string'||!HEX.test(token))return null;
 return db.prepare('SELECT s.id,k.created_at FROM community_guest_keys k JOIN community_guest_subscriptions s ON s.id=k.subscription_id WHERE k.token_hash=? AND s.owner=? AND k.created_at>?').bind(await keyDigest(token),owner,t-GUEST_TTL).first();
}
async function claimGuest(db,owner,account){
 // The Accounts service issues proof only for verified email sessions.
 if(!emailOK(account.email))return;
 const row=await db.prepare('SELECT id FROM community_guest_subscriptions WHERE owner=? AND email_hash=?').bind(owner,await emailDigest(account.email)).first();
 if(row){
  await db.prepare('DELETE FROM community_guest_keys WHERE subscription_id=?').bind(row.id).run();
  await db.prepare('DELETE FROM community_guest_subscriptions WHERE id=? AND owner=?').bind(row.id,owner).run();
 }
}
export async function communityGuestRoute(req,env){
 const u=new URL(req.url),path=u.pathname.replace('/api/community/',''),db=env.DB,t=now();
 const methods={'guest-status':'GET','guest-subscribe':'POST','guest-unsubscribe':'POST','guest-lookup':'POST','guest-updates':'POST'};
 if(!methods[path])return error('Not found.',404);
 if(req.method!==methods[path])return error('Method not allowed.',405);
 if(req.method==='POST'&&req.headers.get('Origin')!==GUEST_ORIGIN)return error('Origin not allowed.',403);
 try{
  if(path==='guest-status'){
   const target=await getTarget(db,u.searchParams.get('handle'));if(!target)return error('Profile not found.',404);
   return json({allowMessaging:await communityMessagingEnabled(env,target.owner)});
  }
  const b=await parse(req);if(!b)return error('Invalid request.');
  const target=await getTarget(db,b.handle,path!=='guest-unsubscribe');if(!target)return error('Profile not found.',404);
  if(path==='guest-unsubscribe'){
   if(typeof b.token==='string'&&HEX.test(b.token))await db.prepare('DELETE FROM community_guest_keys WHERE token_hash=? AND subscription_id IN(SELECT id FROM community_guest_subscriptions WHERE owner=?)').bind(await keyDigest(b.token),target.owner).run();
   await purgeGuestOrphans(db,target.owner);
   return json({unsubscribed:true});
  }
  if(path==='guest-lookup'||path==='guest-updates'){
   const row=await guestRecord(db,target.owner,b.token,t);
   if(path==='guest-lookup')return json({active:!!row,pending:!!row,expiresAt:row?row.created_at+GUEST_TTL:null});
   if(!row)return error('Your guest subscription expired or was removed. Subscribe again to view updates.',404);
   const offset=listWindow(u);
   const rows=(await db.prepare('SELECT id,body,created_at FROM community_updates WHERE owner=? ORDER BY created_at DESC,id DESC LIMIT 26 OFFSET ?').bind(target.owner,offset).all()).results;
   return json(paged(rows,offset,r=>({id:r.id,message:r.body,createdAt:r.created_at,...targetPerson(target)})));
  }
  if(b.consent!==true||!emailOK(typeof b.email==='string'?b.email.trim():b.email))return error('Enter a valid email and agree to subscribe.');
  const day=Math.floor(t/DAY),ip=(req.headers.get('CF-Connecting-IP')||'unknown').slice(0,80);
  const bucket=await digest('softqira-guest-rate:'+day+':'+ip);
  const attempts=await db.prepare('INSERT INTO community_guest_rate(bucket_key,day,attempts) VALUES(?,?,1) ON CONFLICT(bucket_key) DO UPDATE SET attempts=attempts+1 WHERE attempts<12').bind(bucket,day).run();
  if(!changes(attempts))return error('Too many subscription attempts. Try again tomorrow.',429);
  const hash=await emailDigest(b.email),id=crypto.randomUUID();
  // One guest count per normalized email; device tokens manage only their own opt-in.
  await db.prepare('INSERT INTO community_guest_subscriptions(id,owner,email_hash,created_at) SELECT ?,?,?,? WHERE (SELECT COUNT(*) FROM community_guest_subscriptions WHERE owner=?)<5000 ON CONFLICT(owner,email_hash) DO NOTHING').bind(id,target.owner,hash,t,target.owner).run();
  const row=await db.prepare('SELECT id FROM community_guest_subscriptions WHERE owner=? AND email_hash=?').bind(target.owner,hash).first();
  if(!row)return error('Subscription limit reached. Try again later.',429);
  if(typeof b.token==='string'&&HEX.test(b.token)){
   const prior=await guestRecord(db,target.owner,b.token,t);
   if(prior?.id===row.id)return json({pending:true,subscribed:true,token:b.token,expiresAt:prior.created_at+GUEST_TTL});
  }
  const token=freshToken();
  const r=await db.prepare('INSERT INTO community_guest_keys(token_hash,subscription_id,created_at) SELECT ?,?,? WHERE (SELECT COUNT(*) FROM community_guest_keys k JOIN community_guest_subscriptions s ON s.id=k.subscription_id WHERE s.owner=?)<10000').bind(await keyDigest(token),row.id,t,target.owner).run();
  if(!changes(r)){await purgeGuestOrphans(db,target.owner);return error('Subscription limit reached. Try again later.',429)}
  return json({pending:true,subscribed:true,token,expiresAt:t+GUEST_TTL});
 }catch{return error('Subscription service unavailable. Please try again.',503)}
}

export async function cleanup(env){
 const t=now();
 // Expiry starts when the recipient opens the message. Unread messages are never deleted by this process.
 const m=await env.DB.prepare('DELETE FROM community_messages WHERE seen_at IS NOT NULL AND seen_at<=?').bind(t-MESSAGE_TTL).run();
 const k=await env.DB.prepare('DELETE FROM community_guest_keys WHERE created_at<=?').bind(t-GUEST_TTL).run();
 await purgeGuestOrphans(env.DB);
 await env.DB.prepare('DELETE FROM community_guest_rate WHERE day<?').bind(Math.floor(t/DAY)-2).run();
 return {expiredMessages:changes(m),expiredGuestKeys:changes(k)};
}

export async function communityRoute(req,env,identity){
 const u=new URL(req.url),path=u.pathname.replace('/api/community/',''),db=env.DB,t=now();
 if(!identity||!uuid(identity.owner)||!identity.profile)return error('Sign in to your Softqira account.',401);
 const owner=identity.owner,me=person(identity.profile);
 if(!handle(me.handle))return error('Your Softqira account needs a valid username.',409);
 if(!['GET','POST'].includes(req.method))return error('Method not allowed.',405);
 const off=listWindow(u);
 try{
  if(req.method==='GET'){
   if(path==='preferences')return json({allowMessaging:await communityMessagingEnabled(env,owner)});
   if(path==='status'){
    const target=await getTarget(db,u.searchParams.get('handle'));if(!target)return error('Profile not found.',404);
    if(target.owner===owner)return json({ownProfile:true,canMessage:false,subscribed:false,shareEmail:false});
    const row=await db.prepare('SELECT subscriber_email FROM community_subscriptions WHERE owner=? AND subscriber=?').bind(target.owner,owner).first();
    const block=await getBlock(db,owner,target.owner);
    return json({ownProfile:false,canMessage:!block&&await communityMessagingEnabled(env,target.owner),subscribed:!!row,shareEmail:!!row?.subscriber_email});
   }
   if(path==='inbox'||path==='sent'){
    // Reclaim active users' expired seen messages even if a scheduled run was delayed.
    await db.prepare('DELETE FROM community_messages WHERE seen_at IS NOT NULL AND seen_at<=? AND (sender=? OR recipient=?)').bind(t-MESSAGE_TTL,owner,owner).run();
    const col=path==='inbox'?'recipient':'sender';
    // Never disclose unread body in the list: opening explicitly records the recipient's seen timestamp.
    const rows=(await db.prepare('SELECT id,sender_name,sender_handle,recipient_name,recipient_handle,created_at,seen_at FROM community_messages WHERE '+col+'=? AND (seen_at IS NULL OR seen_at>?) ORDER BY created_at DESC,id DESC LIMIT 26 OFFSET ?').bind(owner,t-MESSAGE_TTL,off).all()).results;
    return json(paged(rows,off,msgMeta));
   }
   if(path==='subscribers'){
    const rows=(await db.prepare('SELECT id,subscriber_name,subscriber_handle,subscriber_email,created_at FROM community_subscriptions WHERE owner=? ORDER BY created_at DESC,id DESC LIMIT 26 OFFSET ?').bind(owner,off).all()).results;
    const pending=await db.prepare('SELECT COUNT(*) AS n FROM community_guest_subscriptions s WHERE s.owner=? AND EXISTS(SELECT 1 FROM community_guest_keys k WHERE k.subscription_id=s.id AND k.created_at>?)').bind(owner,t-GUEST_TTL).first();
    return json({...paged(rows,off,r=>({id:r.id,name:r.subscriber_name,handle:r.subscriber_handle,email:r.subscriber_email,createdAt:r.created_at})),pendingGuestCount:Number(pending?.n||0)});
   }
   if(path==='subscriptions'){
    const rows=(await db.prepare('SELECT s.id,s.created_at,p.handle,p.payload,p.published FROM community_subscriptions s LEFT JOIN profiles p ON p.owner=s.owner WHERE s.subscriber=? ORDER BY s.created_at DESC,s.id DESC LIMIT 26 OFFSET ?').bind(owner,off).all()).results;
    return json(paged(rows,off,r=>({id:r.id,name:r.published?targetPerson(r).name:'Unavailable profile',handle:r.published?r.handle:null,createdAt:r.created_at})));
   }
   if(path==='blocked'){
    const rows=(await db.prepare('SELECT id,blocked_name,blocked_handle,created_at FROM community_blocks WHERE owner=? ORDER BY created_at DESC,id DESC LIMIT 26 OFFSET ?').bind(owner,off).all()).results;
    return json(paged(rows,off,r=>({id:r.id,name:r.blocked_name,handle:r.blocked_handle,createdAt:r.created_at})));
   }
   if(path==='updates'){
    const rows=(await db.prepare('SELECT a.id,a.body,a.created_at,p.handle,p.payload FROM community_updates a JOIN community_subscriptions s ON s.owner=a.owner JOIN profiles p ON p.owner=a.owner WHERE s.subscriber=? AND p.published=1 ORDER BY a.created_at DESC,a.id DESC LIMIT 26 OFFSET ?').bind(owner,off).all()).results;
    return json(paged(rows,off,r=>({id:r.id,message:r.body,createdAt:r.created_at,...targetPerson(r)})));
   }
   return error('Not found.',404);
  }
  const b=await parse(req);if(!b)return error('Invalid request.');
  if(path==='preferences'){
   if(typeof b.allowMessaging!=='boolean')return error('Invalid messaging preference.');
   await db.prepare('INSERT INTO community_preferences(owner,messaging_enabled,updated_at) VALUES(?,?,?) ON CONFLICT(owner) DO UPDATE SET messaging_enabled=excluded.messaging_enabled,updated_at=excluded.updated_at').bind(owner,b.allowMessaging?1:0,t).run();
   return json({allowMessaging:b.allowMessaging});
  }
  if(path==='send'){
   if(typeof b.message!=='string'||!b.message.trim()||b.message.length>2000)return error('Write a message of 1–2,000 characters.');
   const body=b.message.trim();
   let target,who;
   if(b.replyTo){
    const m=await getMessage(db,b.replyTo,owner,t);if(!m)return error('Message not found or expired.',404);
    const incoming=m.recipient===owner;target=incoming?m.sender:m.recipient;
    who=incoming?{name:m.sender_name,handle:m.sender_handle}:{name:m.recipient_name,handle:m.recipient_handle};
   }else{
    const row=await getTarget(db,b.handle);if(!row)return error('Profile not found.',404);
    target=row.owner;who=targetPerson(row);
   }
   if(target===owner)return error('You cannot message yourself.');
   if(!b.replyTo&&!await communityMessagingEnabled(env,target))return error('This profile has not enabled public messages.',403);
   if(await getBlock(db,owner,target))return error('Messaging is not available for this account.',403);
   const id=crypto.randomUUID();
   // Atomic insert predicates prevent concurrent spam, duplicates and block bypass.
   const insert=await db.prepare(
    'INSERT INTO community_messages(id,sender,recipient,sender_name,sender_handle,recipient_name,recipient_handle,body,created_at) SELECT ?,?,?,?,?,?,?,?,? WHERE '+
    '(SELECT COUNT(*) FROM community_messages WHERE sender=? AND created_at>?)<30 AND '+
    '(SELECT COUNT(*) FROM community_messages WHERE sender=? AND recipient=? AND created_at>?)<5 AND '+
    '(SELECT COUNT(*) FROM community_messages WHERE recipient=? AND seen_at IS NULL)<500 AND '+
    'NOT EXISTS(SELECT 1 FROM community_messages WHERE sender=? AND recipient=? AND body=? AND created_at>?) AND '+
    'NOT EXISTS(SELECT 1 FROM community_blocks WHERE (owner=? AND blocked=?) OR (owner=? AND blocked=?)) AND (?=1 OR EXISTS(SELECT 1 FROM community_preferences WHERE owner=? AND messaging_enabled=1))'
   ).bind(id,owner,target,me.name,me.handle,who.name,who.handle,body,t,owner,t-DAY,owner,target,t-3600,target,owner,target,body,t-60,owner,target,target,owner,b.replyTo?1:0,target).run();
   if(!changes(insert))return error('Message not sent. Please wait before trying again, or use another contact method.',429);
   return json({sent:true,id});
  }
  if(path==='open'){
   await db.prepare('DELETE FROM community_messages WHERE id=? AND seen_at IS NOT NULL AND seen_at<=? AND (sender=? OR recipient=?)').bind(uuid(b.id)?b.id:'',t-MESSAGE_TTL,owner,owner).run();
   let m=await getMessage(db,b.id,owner,t);if(!m)return error('Message not found or expired.',404);
   if(m.recipient===owner&&m.seen_at==null){
    // Only the actual verified recipient can mark a message seen. Reopening cannot extend its life.
    await db.prepare('UPDATE community_messages SET seen_at=? WHERE id=? AND recipient=? AND seen_at IS NULL').bind(t,m.id,owner).run();
    m=await getMessage(db,b.id,owner,t);if(!m)return error('Message not found or expired.',404);
   }
   return json({message:{...msgMeta(m),message:m.body,incoming:m.recipient===owner}});
  }
  if(path==='subscribe'){
   if(b.consent!==true||typeof b.shareEmail!=='boolean')return error('Please explicitly agree to subscribe.');
   const target=await getTarget(db,b.handle);if(!target)return error('Profile not found.',404);
   if(target.owner===owner)return error('You cannot subscribe to yourself.');
   if(await getBlock(db,owner,target.owner))return error('Subscriptions are not available for this account.',403);
   let email=null;
   if(b.shareEmail){
    const e=identity.profile.email;
    if(typeof e!=='string'||e.length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e))return error('No valid account email is available to share.');
    email=e;
   }
   const existing=await db.prepare('SELECT id FROM community_subscriptions WHERE owner=? AND subscriber=?').bind(target.owner,owner).first();
   if(existing){
    await db.prepare('UPDATE community_subscriptions SET subscriber_name=?,subscriber_handle=?,subscriber_email=? WHERE id=? AND subscriber=?').bind(me.name,me.handle,email,existing.id,owner).run();
    await claimGuest(db,target.owner,identity.profile);
    return json({subscribed:true,shareEmail:!!email});
   }
   const r=await db.prepare('INSERT INTO community_subscriptions(id,owner,subscriber,subscriber_name,subscriber_handle,subscriber_email,created_at) SELECT ?,?,?,?,?,?,? WHERE (SELECT COUNT(*) FROM community_subscriptions WHERE subscriber=?)<1000 AND (SELECT COUNT(*) FROM community_subscriptions WHERE owner=?)<5000 AND (SELECT COUNT(*) FROM community_subscriptions WHERE subscriber=? AND created_at>?)<60 AND NOT EXISTS (SELECT 1 FROM community_blocks WHERE (owner=? AND blocked=?) OR (owner=? AND blocked=?)) ON CONFLICT(owner,subscriber) DO NOTHING').bind(crypto.randomUUID(),target.owner,owner,me.name,me.handle,email,t,owner,target.owner,owner,t-DAY,owner,target.owner,target.owner,owner).run();
   if(!changes(r))return error('Subscription limit reached. Try again later.',429);
   await claimGuest(db,target.owner,identity.profile);
    return json({subscribed:true,shareEmail:!!email});
  }
  if(path==='unsubscribe'){
   // A dashboard subscription ID lets users unsubscribe even after an owner changes/unpublishes their handle.
   if(uuid(b.id)){
    await db.prepare('DELETE FROM community_subscriptions WHERE id=? AND subscriber=?').bind(b.id,owner).run();
   }else{
    const target=await getTarget(db,b.handle,false);if(!target)return error('Profile not found.',404);
    await db.prepare('DELETE FROM community_subscriptions WHERE owner=? AND subscriber=?').bind(target.owner,owner).run();
   }
   return json({subscribed:false});
  }
  if(path==='block'){
   const m=await getMessage(db,b.id,owner,t);if(!m||m.recipient!==owner)return error('Message not found.',404);
   await db.prepare('INSERT INTO community_blocks(id,owner,blocked,blocked_name,blocked_handle,created_at) VALUES(?,?,?,?,?,?) ON CONFLICT(owner,blocked) DO NOTHING').bind(crypto.randomUUID(),owner,m.sender,m.sender_name,m.sender_handle,t).run();
   // Neither account remains subscribed to the other after blocking.
   await db.prepare('DELETE FROM community_subscriptions WHERE (owner=? AND subscriber=?) OR (owner=? AND subscriber=?)').bind(owner,m.sender,m.sender,owner).run();
   return json({blocked:true});
  }
  if(path==='unblock'){
   if(!uuid(b.id))return error('Block not found.',404);
   const r=await db.prepare('DELETE FROM community_blocks WHERE id=? AND owner=?').bind(b.id,owner).run();
   return changes(r)?json({blocked:false}):error('Block not found.',404);
  }
  if(path==='publish-update'){
   if(typeof b.message!=='string'||!b.message.trim()||b.message.length>1000)return error('Write an update of 1–1,000 characters.');
   const row=await db.prepare('SELECT owner FROM profiles WHERE owner=? AND published=1').bind(owner).first();
   if(!row)return error('Publish your profile before sharing updates.',409);
   const r=await db.prepare('INSERT INTO community_updates(id,owner,body,created_at) SELECT ?,?,?,? WHERE (SELECT COUNT(*) FROM community_updates WHERE owner=? AND created_at>?)<5').bind(crypto.randomUUID(),owner,b.message.trim(),t,owner,t-DAY).run();
   return changes(r)?json({published:true}):error('Daily update limit reached.',429);
  }
  return error('Not found.',404);
 }catch{return error('Community service unavailable. Please try again.',503)}
}
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const messageIcon='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 11.5a8 8 0 0 1-8 8 8.7 8.7 0 0 1-3.5-.8L4 20l1.3-4.1A8 8 0 1 1 20 11.5Z"/><path d="M8.5 11.5h7"/></svg>';
const subscribeIcon='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/></svg>';
export function communityPublicHTML(h,allowMessaging=false,share=''){
 return '<section class="sq-community-public" data-community-handle="'+esc(h)+'" aria-label="Connect with this profile"><div class="sq-public-action-row">'+share+(allowMessaging?'<button type="button" class="sq-community-button" data-community-action="message">'+messageIcon+'<span>Message</span></button>':'')+'<button type="button" class="sq-community-button" data-community-action="subscribe">'+subscribeIcon+'<span>Subscribe</span></button></div><p class="sq-community-status" aria-live="polite"></p><dialog class="sq-community-dialog"><div class="sq-community-head"><h2></h2><button type="button" class="sq-community-close" data-community-close aria-label="Close">×</button></div><div data-community-dialog-body></div></dialog></section>';
}
export function communityDashboardHTML(){
 return '<section class="sq-community-dash glass" data-community-dashboard><div class="sq-community-head"><div><p class="sq-community-kicker">COMMUNITY</p><h2>Connect with your audience</h2></div></div><p class="sq-community-notice">Messages are private. Seen messages are automatically deleted 7 days after the recipient opens them. Save important details before then. Unread messages are not automatically deleted.</p><div class="sq-community-card"><div class="sq-community-card-content"><strong>Allow public messages</strong><small>Show the Message button on your profile. Existing conversations can still receive replies.</small></div><button class="sq-community-button sq-community-switch" data-community-messaging type="button" role="switch" aria-checked="false" disabled>Loading</button></div><div class="sq-community-tabs" role="group" aria-label="Community views"><button class="sq-community-button" data-community-tab="inbox" aria-pressed="true">Inbox</button><button class="sq-community-button" data-community-tab="sent">Sent</button><button class="sq-community-button" data-community-tab="subscribers">Subscribers</button><button class="sq-community-button" data-community-tab="subscriptions">Following</button><button class="sq-community-button" data-community-tab="updates">Updates</button><button class="sq-community-button" data-community-tab="blocked">Blocked</button></div><p class="sq-community-status" aria-live="polite">Loading community…</p><div data-community-list></div><div class="sq-community-pagination"></div><dialog class="sq-community-dialog"><div class="sq-community-head"><h2></h2><button type="button" class="sq-community-close" data-community-close aria-label="Close">×</button></div><div data-community-dialog-body></div></dialog></section>';
}
export const communityCSS=String.raw`
.sq-community-public,.sq-community-dash{width:100%;box-sizing:border-box;color:inherit;font:inherit}
.sq-community-public{display:flex;justify-content:center;flex-wrap:wrap;gap:8px;margin:18px auto}
.sq-community-dash{max-width:760px;margin:18px auto;padding:20px;border-radius:24px;background:rgba(244,248,255,.76);color:#183450;border:1px solid rgba(255,255,255,.85);box-shadow:0 10px 24px #17345414}
.sq-community-head{display:flex;align-items:flex-start;justify-content:space-between;gap:12px}.sq-community-head h2{margin:0;font-size:1.15rem;line-height:1.35;font:inherit;font-weight:700}.sq-community-kicker{margin:0 0 4px;font-size:.7rem;letter-spacing:.13em;color:#61768d;font-weight:700}
.sq-community-button,.sq-community-close{font:inherit;cursor:pointer;min-height:44px;padding:10px 16px;border:1px solid rgba(127,158,192,.32);border-radius:100px;background:rgba(255,255,255,.18);color:inherit;box-shadow:inset 0 1px 1px rgba(255,255,255,.8),0 4px 12px rgba(26,57,85,.1);transition:transform .2s,background .2s;font-weight:650}
.sq-community-button:hover{background:rgba(255,255,255,.28)}.sq-community-button:active{transform:scale(.97)}.sq-community-button[aria-pressed="true"]{background:#173b61;color:#fff}.sq-community-button:disabled{opacity:.5;cursor:default}.sq-community-public [hidden]{display:none!important}.sq-community-switch[aria-checked=true]{background:#173b61;color:#fff}.sq-community-email{width:100%;box-sizing:border-box;font:inherit;padding:12px;border:1px solid #a9b9cc;border-radius:12px;background:#fff;color:#183450}
.sq-community-button:focus-visible,.sq-community-close:focus-visible,.sq-community-field:focus-visible{outline:2px solid currentColor;outline-offset:3px}.sq-community-close{flex:none;padding:0;width:42px;height:42px;font-size:1.5rem;display:grid;place-items:center}
.sq-community-dialog{max-width:460px;width:calc(100% - 36px);padding:20px;border:1px solid #fff;border-radius:24px;background:rgba(244,249,255,.94);color:#183450;box-shadow:0 25px 90px #091d3a33;box-sizing:border-box;text-align:left;max-height:84dvh;overflow:auto}
.sq-community-dialog::backdrop{background:rgba(18,36,62,.5)}.sq-community-dialog p{margin:10px 0;font-size:.88rem;line-height:1.5}.sq-community-label{display:flex;gap:9px;align-items:flex-start;line-height:1.4;margin:12px 0;font-size:.88rem}.sq-community-label input{min-width:18px;margin:3px 0;accent-color:#173b61}.sq-community-field{width:100%;box-sizing:border-box;font:inherit;min-height:118px;padding:12px;border:1px solid #a9b9cc;border-radius:16px;color:inherit;background:#ffffffb8;resize:vertical}.sq-community-status{flex-basis:100%;margin:3px 0;color:inherit;font-size:.84rem;overflow-wrap:anywhere}.sq-community-notice{font-size:.84rem;line-height:1.5;color:#465e78}.sq-community-tabs{display:flex;flex-wrap:wrap;gap:6px;margin:14px 0}.sq-community-tabs button{font-size:.83rem;min-height:38px;padding:7px 12px}.sq-community-card{border:1px solid #fff;border-radius:17px;background:rgba(255,255,255,.55);padding:12px;margin:8px 0;display:flex;flex-wrap:wrap;align-items:center;gap:8px;overflow-wrap:anywhere}.sq-community-card-content{flex:1;min-width:160px}.sq-community-card p{margin:0;line-height:1.5}.sq-community-card small{display:block;color:#5c7088;font-size:.8rem}.sq-community-message-body{white-space:pre-wrap;overflow-wrap:anywhere;background:#fff9;padding:12px;border-radius:15px}.sq-community-pagination{display:flex;justify-content:space-between;gap:8px;margin-top:12px}.sq-community-primary{background:#183c65;color:#fff!important;padding:11px 20px}.sq-community-primary:hover{background:#224f7e}.sq-community-actions{display:flex;flex-wrap:wrap;gap:9px;margin-top:14px}.sq-community-dialog a{color:#134f86;text-decoration:underline}.sq-community-dialog form{margin-top:12px}
@media(max-width:520px){.sq-community-dash{padding:14px}.sq-community-dialog{padding:16px}.sq-community-tabs{gap:5px}.sq-community-tabs button{padding:7px 10px}.sq-community-button{min-height:42px}}@media(prefers-reduced-motion:reduce){.sq-community-button{transition:none}}
`;
