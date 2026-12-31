export const communityClient=String.raw`
(()=>{
'use strict';
const ACCOUNT='https://accounts.softqira.com', RET='sq-links-community-return';
const publicRoot=document.querySelector('[data-community-handle]'), dash=document.querySelector('[data-community-dashboard]');
if(location.pathname.startsWith('/dashboard')){
 let pending;try{pending=sessionStorage.getItem(RET);sessionStorage.removeItem(RET)}catch{}
 if(pending&&/^\/[a-z0-9][a-z0-9_-]{1,29}$/.test(pending)&&pending!='/dashboard'){location.replace(pending);return}
}
if(!publicRoot&&!dash)return;
const root=publicRoot||dash, dialog=root.querySelector('dialog'),content=root.querySelector('[data-community-dialog-body]'),status=root.querySelector('.sq-community-status');
const make=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e};
const say=(msg,el=status)=>{el.textContent=msg||''};
function btn(label,handler,cls='sq-community-button'){
 const b=make('button',cls,label);b.type='button';b.onclick=handler;return b
}
function show(title){dialog.querySelector('h2').textContent=title;content.replaceChildren();if(!dialog.open)dialog.showModal();return content}
function close(){if(dialog.open)dialog.close()}
root.querySelector('[data-community-close]').onclick=close;
dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close()}});
let token='',expires=0,proofPending=null;
async function proof(){
 if(token&&Date.now()<expires)return token;
 if(!proofPending)proofPending=(async()=>{
  const res=await fetch(ACCOUNT+'/api/session/proof',{method:'POST',credentials:'include',headers:{'Content-Type':'application/json'},body:'{}',cache:'no-store'});
  if(res.status===401){const e=new Error('Sign in to your Softqira account.');e.signIn=true;throw e}
  if(!res.ok)throw new Error('Could not verify your account. Try again.');
  const data=await res.json();if(typeof data.token!=='string'||!data.token)throw new Error('Your session could not be verified.');
  token=data.token;expires=Date.now()+Math.max(0,Number(data.expiresIn||900)-30)*1000;return token
 })().finally(()=>proofPending=null);
 return proofPending
}
async function request(path,body){
 let t=await proof();
 const run=()=>fetch('/api/community/'+path,{method:body===undefined?'GET':'POST',headers:{Authorization:'Bearer '+t,...(body===undefined?{}:{'Content-Type':'application/json'})},...(body===undefined?{}:{body:JSON.stringify(body)}),cache:'no-store'});
 let res=await run();if(res.status===401){token='';expires=0;t=await proof();res=await run()}
 let data;try{data=await res.json()}catch{throw new Error('Community service unavailable. Try again.')}
 if(!res.ok)throw new Error(data.error||'Request failed. Try again.');
 return data
}
function requireSignIn(){
 const c=show('Sign in to continue');
 c.append(make('p','','Use your Softqira account to send private messages. Your email is not shared.'));
 const a=make('a','sq-community-button sq-community-primary','Sign in to Softqira');a.href=ACCOUNT+'/login?return=links';
 if(publicRoot)a.onclick=()=>{try{sessionStorage.setItem(RET,location.pathname)}catch{}};
 c.append(a)
}
const date=t=>new Date(Number(t)*1000).toLocaleDateString(undefined,{day:'numeric',month:'short',year:'numeric'});
const err=(e,place=status)=>{if(e.signIn)requireSignIn();else say(e.message||'Something went wrong.',place)};
const notice='Seen messages are automatically deleted 7 days after the recipient opens them. Save important details before then.';
function messageForm(target,after,title='Send a private message'){
 const c=show(title);c.append(make('p','',notice),make('p','','Your Softqira name and username are visible to the recipient. Your account email is not included.'));
 const input=make('textarea','sq-community-field');input.maxLength=2000;input.placeholder='Write your message…';input.setAttribute('aria-label','Message');c.append(input);
 const feedback=make('p','sq-community-status');feedback.setAttribute('aria-live','polite');c.append(feedback);
 const send=btn('Send message',async()=>{
  if(!input.value.trim()){say('Write a message first.',feedback);input.focus();return}
  send.disabled=true;try{await request('send',{...target,message:input.value});close();say('Message sent privately.');if(after)await after()}catch(e){err(e,feedback)}finally{send.disabled=false}
 },'sq-community-button sq-community-primary');c.append(send)
}
if(publicRoot){
 const handle=publicRoot.dataset.communityHandle,key='sq-links-guest-sub:'+handle;let state=null,guestToken='';
 const message=publicRoot.querySelector('[data-community-action="message"]'),subscribe=publicRoot.querySelector('[data-community-action="subscribe"]');
 try{guestToken=localStorage.getItem(key)||''}catch{}
 function remember(value){guestToken=value;try{if(value)localStorage.setItem(key,value);else localStorage.removeItem(key)}catch{}}
 const subscribeLabel=subscribe.querySelector('span')||subscribe;
 if(guestToken)subscribeLabel.textContent='Subscribed';
 async function guestRequest(path,body){
  const res=await fetch('/api/community/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),cache:'no-store'});
  let data;try{data=await res.json()}catch{throw new Error('Subscription service unavailable. Try again.')}
  if(!res.ok)throw new Error(data.error||'Subscription request failed. Try again.');
  return data
 }
 function render(){if(!state)return;if(message){message.hidden=!!state.ownProfile||!state.canMessage;message.disabled=!state.canMessage}subscribe.hidden=!!state.ownProfile;subscribeLabel.textContent=state.subscribed||guestToken?'Subscribed':'Subscribe';if(state.ownProfile)say('This is your public profile. Manage messages and subscribers in your dashboard.')}
 async function getState(){state=await request('status?handle='+encodeURIComponent(handle));render();return state}
 if(message)message.onclick=async()=>{message.disabled=true;try{const s=await getState();if(!s.ownProfile&&s.canMessage)messageForm({handle});else say('Messaging is not available for this profile.')}catch(e){err(e)}finally{message.disabled=state?!state.canMessage:false}};
 const signInLink=()=>{const a=make('a','sq-community-button','Sign in with verified account');a.href=ACCOUNT+'/login?return=links';a.onclick=()=>{try{sessionStorage.setItem(RET,location.pathname)}catch{}};return a};
 function showGuestUpdates(offset=0){
  const c=show('Subscriber updates');const body=make('div');c.append(make('p','','Updates from this creator, available through your guest subscription.'),body);
  const feedback=make('p','sq-community-status','Loading…');c.append(feedback);
  c.append(btn('Back',()=>guestDialog(true)));
  guestRequest('guest-updates?offset='+offset,{handle,token:guestToken}).then(d=>{
   say('',feedback);
   if(!d.items.length)body.append(make('p','','No updates yet.'));
   for(const m of d.items){const card=make('article','sq-community-card');const details=make('div','sq-community-card-content');details.append(make('strong','',date(m.createdAt)),make('p','sq-community-message-body',m.message));card.append(details);body.append(card)}
   const actions=make('div','sq-community-actions');if(offset>0)actions.append(btn('Previous',()=>showGuestUpdates(Math.max(0,offset-25))));if(d.nextOffset!==null)actions.append(btn('Next',()=>showGuestUpdates(d.nextOffset)));body.append(actions)
  }).catch(e=>say(e.message,feedback))
 }
 function guestDialog(active=false,reason=''){
  const c=show(active?'Manage guest subscription':'Subscribe with email');
  if(reason)c.append(make('p','sq-community-notice',reason));
  const notice='Guest subscriptions work on this device for 30 days. Your email remains unverified and is not shared with the creator. Email verification and notifications are not available yet. You can view creator updates here.';
  c.append(make('p','',notice));
  const feedback=make('p','sq-community-status');feedback.setAttribute('aria-live','polite');
  if(active){
   c.append(make('p','','Subscribed on this device. To keep your subscription on a verified account, sign in using the same email and confirm Subscribe.'));
   const actions=make('div','sq-community-actions');actions.append(btn('View updates',()=>showGuestUpdates(),'sq-community-button sq-community-primary'),btn('Unsubscribe',async()=>{try{await guestRequest('guest-unsubscribe',{handle,token:guestToken});remember('');subscribeLabel.textContent='Subscribe';close();say('Unsubscribed on this device.')}catch(e){say(e.message,feedback)}}),signInLink());c.append(actions,feedback);
   const details=make('details');details.append(make('summary','','Save subscription recovery code'),make('p','','Keep this private code to manage your guest subscription if browser storage is cleared.'));const code=make('code','sq-community-message-body',guestToken);details.append(code,btn('Copy code',async()=>{try{await navigator.clipboard.writeText(guestToken);say('Recovery code copied.',feedback)}catch{say('Select and copy the code above.',feedback)}}));c.append(details);
   return
  }
  const email=make('input','sq-community-email');email.type='email';email.autocomplete='email';email.maxLength=254;email.placeholder='name@example.com';email.setAttribute('aria-label','Email address');c.append(email);
  const agree=make('input');agree.type='checkbox';const label=make('label','sq-community-label');label.append(agree,document.createTextNode('I agree to subscribe to creator updates on this device and understand that my email is unverified.'));c.append(label,feedback);
  const save=btn('Subscribe',async()=>{
   if(!email.validity.valid||!email.value.trim()){say('Enter a valid email address.',feedback);email.focus();return}
   if(!agree.checked){say('Please agree to subscribe first.',feedback);return}
   save.disabled=true;try{const d=await guestRequest('guest-subscribe',{handle,email:email.value.trim(),consent:true,...(guestToken?{token:guestToken}:{})});remember(d.token);subscribeLabel.textContent='Subscribed';say('Subscribed on this device. Email verification and notifications are not yet available.');guestDialog(true)}catch(e){say(e.message,feedback)}finally{save.disabled=false}
  },'sq-community-button sq-community-primary');
  const actions=make('div','sq-community-actions');actions.append(save,signInLink());c.append(actions);
  const recover=make('details');recover.append(make('summary','','Already subscribed?'));const code=make('input','sq-community-email');code.placeholder='Private recovery code';code.autocomplete='off';code.maxLength=64;code.setAttribute('aria-label','Subscription recovery code');recover.append(code,btn('Restore subscription',async()=>{const t=code.value.trim();if(!/^[a-f0-9]{64}$/.test(t)){say('Enter your 64-character recovery code.',feedback);return}try{const d=await guestRequest('guest-lookup',{handle,token:t});if(!d.active){say('Subscription expired or code invalid.',feedback);return}remember(t);subscribeLabel.textContent='Subscribed';guestDialog(true)}catch(e){say(e.message,feedback)}}));c.append(recover)
 }
 async function guestStart(reason=''){
  if(guestToken){try{const d=await guestRequest('guest-lookup',{handle,token:guestToken});if(d.active){guestDialog(true,reason);return}remember('');subscribeLabel.textContent='Subscribe'}catch(e){say(e.message);return}}
  guestDialog(false,reason)
 }
 subscribe.onclick=async()=>{
  subscribe.disabled=true;try{
   let s;try{s=await getState()}catch(e){await guestStart(e.signIn?'':'Account session could not be verified. You can subscribe as a guest or sign in.');return}
   if(s.ownProfile)return;
   const c=show(s.subscribed?'Manage subscription':'Subscribe for updates');
   c.append(make('p','','Receive this profile’s announcements in your Softqira Links Updates feed using your verified account. You can unsubscribe at any time. No email field is needed.'));
   if(guestToken&&!s.subscribed)c.append(make('p','','You have a guest subscription on this device. Subscribe with your verified account to use your dashboard feed instead.'));
   const consent=make('input');consent.type='checkbox';consent.checked=s.subscribed;
   const consentLabel=make('label','sq-community-label');consentLabel.append(consent,document.createTextNode('I agree to subscribe and share my display name and username with this profile.'));c.append(consentLabel);
   const share=make('input');share.type='checkbox';share.checked=s.shareEmail;
   const shareLabel=make('label','sq-community-label');shareLabel.append(share,document.createTextNode('Optional: share my verified account email with this profile.'));c.append(shareLabel);
   const feedback=make('p','sq-community-status');feedback.setAttribute('aria-live','polite');c.append(feedback);
   const save=btn(s.subscribed?'Save preferences':'Subscribe',async()=>{
    if(!consent.checked){say('Please agree to subscribe first.',feedback);return}
    save.disabled=true;try{await request('subscribe',{handle,consent:true,shareEmail:share.checked});if(guestToken){await guestRequest('guest-unsubscribe',{handle,token:guestToken});remember('')}await getState();close();say('Subscribed. Updates will appear in your Links dashboard.')}catch(e){err(e,feedback)}finally{save.disabled=false}
   },'sq-community-button sq-community-primary');
   const actions=make('div','sq-community-actions');actions.append(save);
   if(s.subscribed){const unsub=btn('Unsubscribe',async()=>{unsub.disabled=true;try{await request('unsubscribe',{handle});await getState();close();say('Unsubscribed.')}catch(e){err(e,feedback)}finally{unsub.disabled=false}});actions.append(unsub)}
   c.append(actions)
  }catch(e){err(e)}finally{subscribe.disabled=false}
 };
}

if(dash){
 let tab='inbox',off=0,generation=0;
 const list=dash.querySelector('[data-community-list]'),pagination=dash.querySelector('.sq-community-pagination');
 const tabs=[...dash.querySelectorAll('[data-community-tab]')];
 const refresh=()=>load(tab,off);
 function makeCard(primary,secondary,actions=[]){
  const el=make('article','sq-community-card'),inner=make('div','sq-community-card-content');inner.append(make('p','',primary));if(secondary)inner.append(make('small','',secondary));el.append(inner,...actions);list.append(el);return el
 }
 async function openMessage(id){
  try{
   const {message:m}=await request('open',{id});
   const c=show(m.incoming?'Message from '+m.senderName:'Message to '+m.recipientName);
   c.append(make('p','','@'+(m.incoming?m.senderHandle:m.recipientHandle)+' · '+date(m.createdAt)),make('p','sq-community-message-body',m.message),make('p','',m.expiresAt?'Expires '+date(m.expiresAt)+'. '+notice:'Not yet seen by the recipient. '+notice));
   const actions=make('div','sq-community-actions');actions.append(btn('Reply',()=>messageForm({replyTo:id},refresh,'Reply')));
   if(m.incoming){actions.append(btn('Block sender',()=>{const n=show('Block sender?');n.append(make('p','','This person will no longer be able to message or subscribe to you. Your existing messages will still expire normally.'));const b=btn('Confirm block',async()=>{b.disabled=true;try{await request('block',{id});close();await refresh();say('Sender blocked.')}catch(e){err(e)}finally{b.disabled=false}},'sq-community-button sq-community-primary');n.append(b)}))}
   c.append(actions);await refresh()
  }catch(e){err(e)}
 }
 function newUpdate(){
  const c=show('Share a subscriber update');c.append(make('p','','Only people who actively subscribed can see this in their Updates feed. No email or third-party message is sent. Guest subscribers can view updates on their subscribed device.'));
  const input=make('textarea','sq-community-field');input.maxLength=1000;input.placeholder='What would you like to share?';input.setAttribute('aria-label','Subscriber update');c.append(input);
  const feedback=make('p','sq-community-status');feedback.setAttribute('aria-live','polite');c.append(feedback);
  const publish=btn('Post update',async()=>{if(!input.value.trim()){say('Write an update first.',feedback);return}publish.disabled=true;try{await request('publish-update',{message:input.value});close();say('Update shared with your subscribers.')}catch(e){err(e,feedback)}finally{publish.disabled=false}},'sq-community-button sq-community-primary');c.append(publish)
 }
 async function load(nextTab,offset=0){
  tab=nextTab;off=offset;const current=++generation;
  tabs.forEach(t=>t.setAttribute('aria-pressed',String(t.dataset.communityTab===tab)));
  list.replaceChildren();pagination.replaceChildren();say('Loading…');
  try{
   const data=await request(tab+'?offset='+off);if(current!==generation)return;say('');
   if(tab==='subscribers'){const n=Number(data.pendingGuestCount||0);list.append(btn('Share update',newUpdate,'sq-community-button sq-community-primary'),make('p','sq-community-notice',n+' unverified guest '+(n===1?'subscriber':'subscribers')+' · On-device updates only; no email addresses are shared.'))}
   if(!data.items.length){const texts={inbox:'No incoming messages.',sent:'No sent messages.',subscribers:'No subscribers yet.',subscriptions:'You are not following any profiles yet.',updates:'No subscriber updates yet.',blocked:'No blocked senders.'};list.append(make('p','sq-community-notice',texts[tab]||'Nothing here yet.'))}
   for(const m of data.items){
    if(tab==='inbox'||tab==='sent'){
     const incoming=tab==='inbox',name=incoming?m.senderName:m.recipientName,username=incoming?m.senderHandle:m.recipientHandle;
     makeCard(name+' · @'+username,date(m.createdAt)+' · '+(m.seenAt?'Seen · expires '+date(m.expiresAt):'Unread'),[btn('Open',()=>openMessage(m.id))])
    }else if(tab==='subscribers'){
     makeCard(m.name+' · @'+m.handle,m.email?'Email shared by consent: '+m.email:'Email not shared')
    }else if(tab==='subscriptions'){
     const actions=[];if(m.handle){const a=make('a','sq-community-button','View profile');a.href='/'+encodeURIComponent(m.handle);actions.push(a)}
     actions.push(btn('Unsubscribe',async()=>{try{await request('unsubscribe',{id:m.id});await refresh();say('Unsubscribed.')}catch(e){err(e)}}));makeCard(m.name+(m.handle?' · @'+m.handle:''),'Since '+date(m.createdAt),actions)
    }else if(tab==='updates'){
     const card=makeCard(m.name+' · @'+m.handle,date(m.createdAt));card.append(make('p','sq-community-message-body',m.message))
    }else if(tab==='blocked'){
     makeCard(m.name+' · @'+m.handle,'Blocked '+date(m.createdAt),[btn('Unblock',async()=>{try{await request('unblock',{id:m.id});await refresh();say('Sender unblocked.')}catch(e){err(e)}})])
    }
   }
   if(off>0)pagination.append(btn('Previous',()=>load(tab,Math.max(0,off-25))));if(data.nextOffset!==null)pagination.append(btn('Next',()=>load(tab,data.nextOffset)));
  }catch(e){if(current!==generation)return;err(e);if(!e.signIn)list.append(btn('Retry',refresh))}
 }
 const toggle=dash.querySelector('[data-community-messaging]');let allowed=false;
 const renderToggle=()=>{toggle.setAttribute('aria-checked',String(allowed));toggle.textContent=allowed?'On':'Off';toggle.disabled=false};
 async function getPreference(){try{const d=await request('preferences');allowed=d.allowMessaging;renderToggle()}catch(e){toggle.textContent='Retry';toggle.disabled=false;toggle.onclick=()=>getPreference();err(e);return}toggle.onclick=async()=>{toggle.disabled=true;try{const d=await request('preferences',{allowMessaging:!allowed});allowed=d.allowMessaging;say(allowed?'Public messaging enabled.':'Public messaging disabled.')}catch(e){err(e)}finally{renderToggle()}}}
 if(toggle)getPreference();
 tabs.forEach(t=>t.onclick=()=>load(t.dataset.communityTab,0));load('inbox')
}
})();
`;
