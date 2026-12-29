
window.addEventListener("DOMContentLoaded",()=>{

(function(){
const KEY='barberz-cloud-v2';
const SUPABASE_URL='https://rbaavcndlqzlykjpvgut.supabase.co';
const SUPABASE_KEY='sb_publishable_SeUI225CxxQmNl_rxq0U6g_zv2kg3df';
function customerAuthDeadline(p,ms=12000){let timer;return Promise.race([p,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Connection timed out. Check your connection and try again.')),ms);})]).finally(()=>clearTimeout(timer));}
async function customerFetch(input,init={}){
 const c=new AbortController(),upstream=init.signal||input?.signal,stop=()=>c.abort();
 if(upstream?.aborted)stop();else upstream?.addEventListener('abort',stop,{once:true});
 const timer=setTimeout(stop,9000);
 try{return await fetch(input,{...init,signal:c.signal});}finally{clearTimeout(timer);upstream?.removeEventListener('abort',stop);}
}
const db=window.supabase.createClient(SUPABASE_URL,SUPABASE_KEY,{global:{fetch:customerFetch}});
window.BZBookingPush?.setPermissionClient(db);
window.BarberzBrand?.start(db);
const isProfilePage=document.body.dataset.bzPage==='profile';
let shopId=null,cloudLoading=false,cloudReloadRequested=false,cloudError='',authUser=null,customerProfile=null,accountBookings=[],accountError='',loyaltySettings={enabled:false,reward_type:'free_haircut',points_required:10,discount_percent:10};
const HISTORY_SIZE=10,ACTIVE_BOOKING_STATUSES=['waiting','called','serving'];
const guestBooking=window.BZActiveGuest;
let activeLookupVisible=false,profileReady=false,accountResumeAfterAuth=null,queueChecked=false,managedBooking=null;
const accountReminderKey='bz-owned-active-reminder-v1',safeBookingId=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
function localBookingReminder(){
 try{const id=localStorage.getItem(accountReminderKey);return safeBookingId.test(id||'')?id:null}catch{return null}
}
function rememberAccountBooking(id){
 if(!safeBookingId.test(id||''))return;
 try{localStorage.setItem(accountReminderKey,id)}catch{}
}
function reconcileAccountReminder(snapshotId){
 const id=localBookingReminder();
 if(id!==snapshotId)return;
 if(!id||!queueChecked||state.bookings.some(b=>b.id===id&&ACTIVE_BOOKING_STATUSES.includes(b.status)))return;
 try{if(localBookingReminder()===id)localStorage.removeItem(accountReminderKey)}catch{}
}
function adoptEarlierBrowserBooking(){
 if(!authUser||localBookingReminder())return;
 try{
  const seen=JSON.parse(localStorage.getItem('bz-push-bookings')||'[]');
  const own=accountBookings.find(b=>seen.some(x=>x.id===b.id&&x.user===authUser.id));
  if(own)rememberAccountBooking(own.id);
 }catch{}
}
function signedOutReminder(){
 if(authUser||!queueChecked)return null;
 const id=localBookingReminder();
 return id&&state.bookings.some(b=>b.id===id&&ACTIVE_BOOKING_STATUSES.includes(b.status))?id:null;
}
function requireBookingSignIn(){
 const id=signedOutReminder();
 if(id)customerAuth('login',id);
}
function setCustomerMenu(open,returnFocus=false){
 const toggle=$('#bzHomeMenuToggle');
 if(!toggle)return;
 toggle.setAttribute('aria-expanded',String(open));
 if(returnFocus)toggle.focus();
}
function bindCustomerMenu(){
 const toggle=$('#bzHomeMenuToggle'),nav=$('#bzHomeMenu');
 if(!toggle||!nav)return;
 toggle.addEventListener('click',()=>setCustomerMenu(toggle.getAttribute('aria-expanded')!=='true'));
 document.addEventListener('click',e=>{if(!nav.contains(e.target))setCustomerMenu(false)});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&toggle.getAttribute('aria-expanded')==='true'&&!$('#bzPushDialog')?.open){setCustomerMenu(false,true);e.preventDefault()}});
 const mobile=window.matchMedia?.('(max-width: 600px)');
 mobile?.addEventListener?.('change',()=>setCustomerMenu(false));
}

function activeCustomerBooking(){return accountBookings.find(b=>ACTIVE_BOOKING_STATUSES.includes(b.status))||guestBooking?.current()}
function scrollToActiveBookings(){
 if(isProfilePage){location.assign('index.html#yourActiveBookings');return;}
 if(customerRoute()!=='bookings')goCustomer('bookings');
 const section=$('#yourActiveBookings');
 if(!section)return;
 const heading=$('#yourActiveBookingsTitle');
 if(heading)heading.focus({preventScroll:true});
 section.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'start'});
}
async function verifiedCardAction(id,action){
 const owner=Boolean(authUser&&accountBookings.some(b=>b.id===id));
 const proof=owner?null:guestBooking?.proofFor(id);
 if(!owner&&!proof){toast('Sign in using the account you booked with, then try again.');return}
 const ownerId=authUser?.id||null;
 try{
  const r=await db.rpc('bz_get_active_booking',{p_booking_id:id,p_guest_proof:proof||null});
  if(r.error)throw r.error;
  if(owner&&(authUser?.id||null)!==ownerId)return;
  const row=r.data?.[0];
  if(!row||!['waiting','called'].includes(row.status)){await loadCloud();toast('This booking can no longer be changed.');return}
  const access={id,proof:proof||null,row,card:true};
  if(action==='edit')editMyBooking(access);
  else cancelMyBooking(access);
 }catch{toast('Could not check your booking. Please try again.')}
}
async function openActiveBooking(bookingId=null){
 let row;
 try{
  const named=accountBookings.find(b=>ACTIVE_BOOKING_STATUSES.includes(b.status)&&(!bookingId||b.id===bookingId));
  if(named){
   const r=await db.rpc('bz_get_active_booking',{p_booking_id:named.id,p_guest_proof:null});
   if(r.error)throw r.error;row=r.data?.[0];if(!row)await loadCloud();
  }else row=await guestBooking?.refresh(db,true);
 }catch{toast('Could not check your booking. Please try again.');return}
 if(!row){render();toast('No active booking found.');return}
 activeLookupVisible=true;view='customer';closeModal();if(!isProfilePage)goCustomer('bookings');render();
 const field=$('#lookupTicket');
 if(field)field.value=String(row.ticket_number);
 const phone=$('#lookupPhone');if(phone)phone.value='';
 const owner=authUser&&accountBookings.some(b=>b.id===row.appointment_id);
 const proof=owner?null:guestBooking?.proofFor(row.appointment_id);
 await lookup(row,owner||proof?{id:row.appointment_id,proof:proof||null}:null);
 $('#lookupResult')?.scrollIntoView({block:'center'});
}
let identity=null,identityUser=null,identityAt=0,identityTask=null;
let historyRows=[],historyPage=0,historyMore=false,historyLoading=false,historyError='',historyTarget=0,historyLoaded=false,historyRequest=0,authEpoch=0,signingOut=false;
function syncAccount(user){
 const changed=(authUser?.id||null)!==(user?.id||null);
 authUser=user;
 if(!changed)return;
 authEpoch++;historyRequest++;identity=null;identityUser=null;identityAt=0;identityTask=null;customerProfile=null;accountBookings=[];accountError='';profileReady=false;managedBooking=null;
 historyRows=[];historyPage=0;historyMore=false;historyLoading=false;historyError='';historyTarget=0;historyLoaded=false;
 if(!user){view=isProfilePage?'profile':'customer';lookupPhoneValue='';activeLookupVisible=false;}
}
async function loadBookingHistory(page=0){
 if(!authUser||view!=='profile'||historyLoading||signingOut)return;
 if(!shopId){historyTarget=page;return;}
 const request=++historyRequest,customerId=authUser.id,start=page*HISTORY_SIZE;
 historyLoading=true;historyError='';historyTarget=page;render();
 try{
  const result=await db.from('appointments').select('id,ticket_number,service_summary,service_ids,total_price_pence,status,created_at,completed_at,payment_status,expired_at').eq('customer_user_id',customerId).eq('shop_id',shopId)
   .order('created_at',{ascending:false}).order('id',{ascending:false}).range(start,start+HISTORY_SIZE);
  if(request!==historyRequest||authUser?.id!==customerId)return;
  if(result.error)throw result.error;
  const rows=result.data||[];
  historyRows=rows.slice(0,HISTORY_SIZE);historyMore=rows.length>HISTORY_SIZE;historyPage=page;historyLoaded=true;
 }catch(e){if(request===historyRequest)historyError='Could not load booking history.';}
 finally{if(request===historyRequest){historyLoading=false;if(view==='profile')render();}}
}
async function signOutCustomer(){
 if(!authUser||signingOut)return;
 signingOut=true;
 try{
  render();
  adoptEarlierBrowserBooking();
  await window.BZBookingPush?.detachAccount(db);
  const {error}=await db.auth.signOut({scope:'local'});
  if(error)throw error;
  syncAccount(null);
  closeModal();
  toast('Signed out');
 }catch(e){toast('Could not sign out. Please try again.');}
 finally{window.BZBookingPush?.resumeAccount();signingOut=false;render();}
}
const seed={shopName:'Barberz Studio',bookingsOpen:true,nextNumber:7,chairs:[
{id:'11111111-1111-4111-8111-111111111111',number:1,barber:'Barber 1',status:'idle'},
{id:'11111111-1111-4111-8111-111111111112',number:2,barber:'Barber 2',status:'idle'},
{id:'11111111-1111-4111-8111-111111111113',number:3,barber:'Barber 3',status:'idle'}],
services:[{id:'22222222-2222-4222-8222-222222222221',name:'Classic haircut',minutes:20,price:18},{id:'22222222-2222-4222-8222-222222222222',name:'Skin fade',minutes:30,price:24},{id:'22222222-2222-4222-8222-222222222223',name:'Beard trim',minutes:15,price:10},{id:'22222222-2222-4222-8222-222222222224',name:'Haircut + beard',minutes:40,price:30}],
bookings:[]};
let state=seed;
let view=isProfilePage?'profile':'customer',toastTimer;
const $=s=>document.querySelector(s), esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=n=>'£'+Number(n||0).toFixed(2).replace(/\.00$/,'');
const mins=n=>Math.max(0,Math.round(n))+' min';
function save(){localStorage.setItem(KEY,JSON.stringify(state));render()}
function fromDbChair(c){const shift=c.shift_state||null;const status=c.status==='busy'?'busy':shift==='on_break'||shift==='off_shift'?'unavailable':c.status||'idle';return {id:c.id,number:c.chair_number,barber:c.barber_name||'No barber assigned',status,shift,staffed:Boolean(c.barber_name)}}
function fromDbService(s){return {id:s.id,name:s.name,minutes:s.duration_minutes,price:s.price_pence/100}}
function fromDbBooking(b,privateData){return {id:b.id,number:b.ticket_number,name:privateData?(b.customer_name||('Customer '+b.ticket_number)):('Customer '+b.ticket_number),phone:privateData?(b.customer_phone||''):'',services:b.service_ids||[],chairId:b.chair_id||null,status:b.status==='no_show'?'noshow':b.status,createdAt:Date.parse(b.created_at)||Date.now(),calledAt:b.called_at?Date.parse(b.called_at):null,startedAt:b.started_at?Date.parse(b.started_at):null,completedAt:b.completed_at?Date.parse(b.completed_at):null,totalPrice:privateData&&Number.isFinite(b.total_price_pence)?b.total_price_pence/100:undefined,loyaltyRewardType:b.loyalty_reward_type||null,loyaltyRewardLabel:b.loyalty_reward_label||'',loyaltyDiscountPence:Number(b.loyalty_discount_pence||0),loyaltyPointsClaimed:Number(b.loyalty_points_claimed||0)}}
async function fetchGuestSnapshot(){
 try{const r=await db.rpc('barberz_storefront_bootstrap');if(!r.error&&r.data?.shop?.id&&Array.isArray(r.data.queue))return r.data;}
 catch(e){console.warn('Storefront bundle unavailable');}
 const shop=await db.from('shops').select('id,name,bookings_open').eq('slug','barberz').single();if(shop.error)throw shop.error;
 const sid=shop.data.id;
 const [chairs,services,loyalty,queue,barbers]=await Promise.all([
  db.from('chairs').select('id,chair_number,barber_name,status').eq('shop_id',sid).order('chair_number'),
  db.from('services').select('id,name,price_pence,duration_minutes').eq('shop_id',sid).eq('active',true).order('created_at'),
  db.from('loyalty_settings').select('enabled,reward_type,points_required,discount_percent').eq('shop_id',sid).maybeSingle(),
  db.from('public_queue').select('*').eq('shop_id',sid).order('ticket_number'),
  window.BZBreakChoice?.list(db)||Promise.resolve(null)
 ]);
 for(const r of [chairs,services,loyalty,queue])if(r.error)throw r.error;
 const phases=new Map((barbers||[]).map(b=>[b.chair_id,b.shift_state]));
 return {shop:shop.data,chairs:(chairs.data||[]).map(c=>({...c,shift_state:phases.get(c.id)})),services:services.data,loyalty:loyalty.data,queue:queue.data};
}
let profileBarbers=null;
function barberAvailability(choices,preferred,remember){
 const saved=remember&&preferred?choices?.find(b=>b.staff_id===preferred):null;
 return {saved, needsChoice:!!(remember&&choices&&(!saved||!saved.chair_id)), initialChair:saved?.chair_id||''};
}
async function fetchBarberChoices(){
 try{
  const result=await db.rpc('bz_customer_barber_choices');
  return result.error||!Array.isArray(result.data)?null:result.data;
 }catch{return null}
}
function profileBarberOptions(preferred){
 const choices=profileBarbers||[];
 return (preferred&&!choices.some(b=>b.staff_id===preferred)?'<option value="'+esc(preferred)+'" selected>Previously saved barber (unavailable)</option>':'')
  +choices.map(b=>'<option value="'+esc(b.staff_id)+'" '+(b.staff_id===preferred?'selected':'')+'>'+esc(b.display_name)+(b.chair_id?'':' (not taking bookings now)')+'</option>').join('');
}
async function refreshIdentity(force=false){
 const user=authUser?.id;if(!user)return null;
 if(!force&&identityUser===user&&identity&&Date.now()-identityAt<60000)return identity;
 if(identityTask)return identityTask;
 const task=(async()=>{const r=await db.rpc('bz_account_state');if(r.error)throw r.error;if(authUser?.id!==user)return null;identity=r.data||{};identityUser=user;identityAt=Date.now();
 if(identity.staff){location.replace('admin.html');return identity;}
 return identity;})().finally(()=>{if(identityTask===task)identityTask=null});
 identityTask=task;return task;
}
async function fetchCustomerProfile(accountUser, bookingOnly=false){
 const cols=bookingOnly?'user_id,full_name,phone,loyalty_points,remember_barber_preference,preferred_staff_id':'user_id,full_name,phone,loyalty_points,remember_barber_preference,preferred_staff_id,member_code';
 const read=()=>db.from('customer_profiles').select(cols).eq('user_id',accountUser).maybeSingle();
 let result=await read();
 if(!result.error&&!result.data&&authUser?.id===accountUser&&identity&&!identity.staff){
  const ensured=await db.rpc('ensure_customer_profile');if(ensured.error)throw ensured.error;
  result=await read();
 }
 if(result.error)throw result.error;
 return result.data;
}
async function loadProfilePage(sessionEpoch){
 const {data,error}=await db.auth.getSession();
 if(error)throw error;
 if(sessionEpoch===authEpoch)syncAccount(data.session?.user||null);
 const user=authUser?.id,epoch=authEpoch;
 if(guestBooking?.hasSaved()&&window.BZPresence?.consent())void guestBooking.refresh(db).then(()=>render()).catch(()=>{});
 if(!user)return;
 const account=await refreshIdentity();if(!account||account.staff||epoch!==authEpoch)return;
 if(!shopId){
  const shop=await db.from('shops').select('id,name,bookings_open').eq('slug','barberz').single();
  if(shop.error)throw shop.error;
  shopId=shop.data.id;state.shopName=shop.data.name;state.bookingsOpen=shop.data.bookings_open;
 }
 if(epoch!==authEpoch)return;
 const [profile,barbers,active]=await Promise.all([
  fetchCustomerProfile(user),fetchBarberChoices(),
  db.from('appointments').select('id,ticket_number,status').eq('customer_user_id',user).eq('shop_id',shopId).in('status',ACTIVE_BOOKING_STATUSES).limit(1)
 ]);
 if(epoch!==authEpoch)return;
 if(!active.error)accountBookings=active.data||[];
 profileBarbers=barbers;
 customerProfile=profile;accountError='';profileReady=true;
 if(!historyLoaded&&!historyError)void loadBookingHistory(historyTarget);
}
async function loadCloud(){
 if(cloudLoading){cloudReloadRequested=true;return}
 const previousStatuses=new Map((state.bookings||[]).map(b=>[b.id,b.status]));const sessionEpoch=authEpoch,snapshotReminder=localBookingReminder();cloudLoading=true;cloudError='';render();
 try{
  if(isProfilePage){await loadProfilePage(sessionEpoch);return}
  const [sessionRes,guest]=await Promise.all([customerAuthDeadline(db.auth.getSession()),customerAuthDeadline(fetchGuestSnapshot(),18000)]);
  if(sessionEpoch===authEpoch&&!sessionRes.error)syncAccount(sessionRes.data.session?.user||null);
  shopId=guest.shop.id;state.shopName=guest.shop.name;state.bookingsOpen=guest.shop.bookings_open;void refreshFrontPrefs();
  state.chairs=(guest.chairs||[]).map(fromDbChair);state.services=(guest.services||[]).map(fromDbService);
  state.bookings=(guest.queue||[]).map(b=>fromDbBooking(b,false));queueChecked=true;reconcileAccountReminder(snapshotReminder);
  state.nextNumber=Math.max(1,...state.bookings.map(b=>b.number+1));if(guest.loyalty)loyaltySettings=guest.loyalty;
  const called=state.bookings.find(b=>b.status==='called'&&previousStatuses.get(b.id)==='waiting');if(called)toast(ticket(called)+' is next — please get ready');
  cloudError='';
  render();
  await customerAuthDeadline(Promise.resolve(guestBooking?.refresh(db)),12000);
  const accountUser=authUser?.id,accountEpoch=authEpoch;
  if(accountUser){
   const account=await refreshIdentity();if(!account||account.staff||accountEpoch!==authEpoch)return;
   if(!customerProfile){try{customerProfile=await fetchCustomerProfile(accountUser,true)}catch{}}
   const ab=await db.from('appointments').select('id,ticket_number,service_summary,chair_id,total_price_pence,status,created_at').eq('customer_user_id',accountUser).eq('shop_id',shopId).in('status',ACTIVE_BOOKING_STATUSES).order('created_at',{ascending:false});
   if(accountEpoch===authEpoch){
    if(ab.error)throw ab.error;accountBookings=ab.data||[];adoptEarlierBrowserBooking();
    if(accountResumeAfterAuth){
     const requested=accountResumeAfterAuth;accountResumeAfterAuth=null;
     if(accountBookings.some(b=>b.id===requested))setTimeout(()=>{if(accountEpoch===authEpoch)scrollToActiveBookings()},0);
     else setTimeout(()=>{if(accountEpoch===authEpoch)toast('Sign in with the account used for this booking.')},0);
    }
   }
  }
 }catch(e){if(isProfilePage)accountError=e.message||'Unable to load your profile';else cloudError=e.message||'Unable to load cloud data';console.error(e)}
 finally{cloudLoading=false;render();if(cloudReloadRequested){cloudReloadRequested=false;loadCloud()}}
}
 function toast(s){$('#toastRoot').innerHTML='<div class="toast">'+esc(s)+'</div>';clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toastRoot').innerHTML='',2800)}
function service(id){return state.services.find(s=>s.id===id)}
function duration(b){return (b.services||[]).reduce((n,id)=>n+(service(id)?.minutes||0),0)||20}
function price(b){if(Number.isFinite(b?.totalPrice))return b.totalPrice;return (b.services||[]).reduce((n,id)=>n+(service(id)?.price||0),0)}
function ticket(b){return 'B'+String(b.number).padStart(3,'0')}
function active(){return state.bookings.filter(b=>['waiting','called','serving'].includes(b.status))}
function currentFor(c){return state.bookings.find(b=>b.chairId===c.id&&b.status==='serving')}
function assignedNext(c){return state.bookings.filter(b=>b.chairId===c.id&&['called','waiting'].includes(b.status)).sort((a,b)=>a.number-b.number)[0]}
function allWaiting(){return state.bookings.filter(b=>b.status==='waiting').sort((a,b)=>a.number-b.number)}
function waitingFor(c){return state.bookings.filter(b=>b.chairId===c.id&&b.status==='waiting').sort((a,b)=>a.number-b.number)}
function elapsed(b){return b?.startedAt?Math.max(0,Math.floor((Date.now()-b.startedAt)/60000)):0}
function queuePosition(b){if(!b)return 0;const q=state.bookings.filter(x=>x.status==='waiting'&&(b.chairId?x.chairId===b.chairId:!x.chairId||x.chairId===b.chairId)).sort((a,b)=>a.number-b.number);return q.findIndex(x=>x.id===b.id)+1}
// Calculate once per render. Route each shared ticket to one eligible chair, not every chair.
function customerWaitSnapshot(chairs, bookings, expectedMinutes, now=Date.now()){
 const capacity=new Map(), byId=new Map(chairs.map(c=>[c.id,c])), byBooking=new Map();
 const serving=new Map(bookings.filter(b=>b.status==='serving').map(b=>[b.chairId,b]));
 const paused=c=>c?.shift==='on_break'?'Barber on break':c?.shift==='off_shift'?'Barber off shift':!c||c.status==='unavailable'?'Chair paused':c.staffed===false&&!serving.has(c.id)?'No barber assigned':'';
 const minutes=b=>{
  const n=Number(expectedMinutes(b));
  return Number.isFinite(n)&&n>0?n:20;
 };
 for(const c of chairs){
  if(paused(c))continue;
  const current=serving.get(c.id);
  const spent=current?.startedAt?Math.max(0,(now-current.startedAt)/60000):0;
  const nominal=current?minutes(current):0;
  const over=Boolean(current&&spent>=nominal+5), missing=(!current&&c.status==='busy')||Boolean(current&&!current.startedAt);
  capacity.set(c.id,{low:over?5:missing?5:Math.max(0,nominal-spent-5),
                     high:over?20:missing?Math.max(20,nominal+10):Math.max(0,nominal-spent+(current?8:0)),
                     delayed:over, unknown:missing});
 }
 const ordered=bookings.filter(b=>b.status==='waiting'||b.status==='called').sort((a,b)=>Number(a.number)-Number(b.number));
 const called=ordered.filter(b=>b.status==='called');
 // A called ticket is already ahead of waiting tickets. It does not acquire a new ETA.
 for(const b of called){
  const slot=capacity.get(b.chairId);
  if(!slot)continue;
  slot.low+=Math.max(1,minutes(b)-5);
  slot.high+=minutes(b)+8;
 }
 const label=(slot)=>{
  if(!slot)return 'Queue paused · no barber available';
  if(slot.unknown)return 'Wait estimate unavailable';
  const lo=Math.floor(slot.low/5)*5, hi=Math.max(lo+5,Math.ceil(slot.high/5)*5);
  const range=lo===0?(hi===5?'Up to 5 min':'Up to '+hi+' min'):lo+'–'+hi+' min';
  return (slot.delayed?'Running late · ':'')+range;
 };
 // Chair-specific tickets have priority on that chair, as in Call Next.
 const waiting=ordered.filter(b=>b.status==='waiting');
 for(const b of [...waiting.filter(b=>b.chairId),...waiting.filter(b=>!b.chairId)]){
  const chair=byId.get(b.chairId);
  if(b.chairId&&paused(chair)){byBooking.set(b.id,'Queue paused · '+paused(chair));continue}
  const slot=b.chairId?capacity.get(b.chairId):[...capacity.values()].sort((a,b)=>Number(a.unknown)-Number(b.unknown)||a.high-b.high||a.low-b.low)[0];
  byBooking.set(b.id,label(slot));
  if(slot){
   slot.low+=Math.max(1,minutes(b)-5);
   slot.high+=minutes(b)+8;
  }
 }
 return b=>b.status==='called'?'Your turn next':b.status==='serving'?'Being served':b.status!=='waiting'?'—':byBooking.get(b.id)||'Wait estimate unavailable';
}
function currentCustomerWait(){
 if(!shopId||!queueChecked||cloudError)return b=>b.status==='waiting'?'Wait estimate unavailable':statusLabel(b.status);
 return customerWaitSnapshot(state.chairs,state.bookings,duration);
}
function statusLabel(s){return ({busy:'Busy',idle:'Idle',unavailable:'Unavailable',waiting:'Waiting',called:'Your turn next',serving:'Being served',completed:'Completed',cancelled:'Cancelled',noshow:'No-show'})[s]||s}
function badge(s){return '<span class="status status-'+(s==='busy'?'busy':s==='idle'?'idle':s==='unavailable'?'unavailable':s==='called'?'next':s==='serving'?'busy':s==='completed'?'idle':'unavailable')+'">'+esc(statusLabel(s))+'</span>'}
function currentChairStatus(c){if(c.status==='unavailable')return 'unavailable';if(currentFor(c))return 'busy';if(assignedNext(c))return 'next';return 'idle'}
function assignNext(c){if(c.status==='unavailable'||currentFor(c))return;const next=waitingFor(c)[0]||allWaiting().find(b=>!b.chairId);if(next){next.chairId=c.id;next.status='called';next.calledAt=Date.now()}}
function complete(id){const b=state.bookings.find(x=>x.id===id);if(!b)return;b.status='completed';b.completedAt=Date.now();const c=state.chairs.find(x=>x.id===b.chairId);if(c){c.status='idle';assignNext(c)}save();toast(ticket(b)+' completed')}
function cancel(id){const b=state.bookings.find(x=>x.id===id);if(!b)return;b.status='cancelled';b.cancelledAt=Date.now();const c=state.chairs.find(x=>x.id===b.chairId);if(c&&!currentFor(c)){c.status='idle';assignNext(c)}save();toast(ticket(b)+' cancelled')}
function start(id){const b=state.bookings.find(x=>x.id===id);if(!b)return;const c=state.chairs.find(x=>x.id===b.chairId);if(!c||c.status==='unavailable'||currentFor(c)){toast('This chair is not available to start');return}b.status='serving';b.startedAt=Date.now();c.status='busy';save();toast(ticket(b)+' started')}
function moneyTotal(){return state.bookings.filter(b=>b.status==='completed').reduce((n,b)=>n+price(b),0)}
function setApp(html){const root=$('#app'),focused=document.activeElement;if(focused?.matches('input[name="name"]')&&root.contains(focused))return;const template=document.createElement('template');template.innerHTML=html.trim();function sync(oldNode,newNode){if(oldNode.nodeType!==newNode.nodeType||(oldNode.nodeType===1&&oldNode.tagName!==newNode.tagName)){oldNode.replaceWith(newNode.cloneNode(true));return}if(oldNode.nodeType===3||oldNode.nodeType===8){if(oldNode.nodeValue!==newNode.nodeValue)oldNode.nodeValue=newNode.nodeValue;return}if(oldNode.nodeType!==1)return;for(const a of [...oldNode.attributes])if(!newNode.hasAttribute(a.name))oldNode.removeAttribute(a.name);for(const a of [...newNode.attributes])if(oldNode.getAttribute(a.name)!==a.value)oldNode.setAttribute(a.name,a.value);const oldChildren=[...oldNode.childNodes],newChildren=[...newNode.childNodes],n=Math.min(oldChildren.length,newChildren.length);for(let i=0;i<n;i++)sync(oldChildren[i],newChildren[i]);for(let i=n;i<newChildren.length;i++)oldNode.appendChild(newChildren[i].cloneNode(true));for(let i=oldChildren.length-1;i>=newChildren.length;i--)oldChildren[i].remove()}const old=[...root.childNodes],fresh=[...template.content.childNodes],n=Math.min(old.length,fresh.length);for(let i=0;i<n;i++)sync(old[i],fresh[i]);for(let i=n;i<fresh.length;i++)root.appendChild(fresh[i].cloneNode(true));for(let i=old.length-1;i>=fresh.length;i--)old[i].remove()}
function myMemberId(){const code=authUser&&customerProfile?.user_id===authUser.id?String(customerProfile.member_code||''):'';return code.length===6?code.slice(0,3)+'-'+code.slice(3):'';}
function render(){window.BZBookingPush?.restore(db,accountBookings,authUser?.id||null);const id=isProfilePage?myMemberId():'',memberId=$('#headerMemberId'),memberBar=$('#memberIdBar');if(memberBar)memberBar.hidden=!id;if(memberId&&memberId.value!==id)memberId.value=id;const signOut=$('#headerSignOut'),profileLink=$('#customerProfileButton');if(profileLink)profileLink.hidden=!authUser;const guestActions=$('#bzFrontGuestActions');if(guestActions)guestActions.hidden=Boolean(authUser);signOut.hidden=!authUser;signOut.disabled=signingOut;$('#shopStatus').textContent=state.bookingsOpen?'Bookings open':'Bookings closed';setApp(view==='profile'?profileView():customerView());applyRefFilters();const b=activeCustomerBooking(),bid=b?.id||b?.appointment_id;const host=$('#yourActiveBookings');const proof=bid?guestBooking?.proofFor(bid)||null:null;window.BZPresence?.customer(db,host,bid,proof)}
function customerAccountView(){
 const guest=guestBooking?.current(),reminder=signedOutReminder(),owned=authUser?accountBookings.filter(b=>ACTIVE_BOOKING_STATUSES.includes(b.status)):[];
 const bookings=guest&&!owned.some(b=>b.id===guest.appointment_id)?[...owned,guest]:owned;
 const promo=!authUser?'<section class="panel account-prompt"><div><div class="eyebrow">Barberz rewards</div><h3 style="margin:4px 0">Keep your bookings in one place</h3><p class="sub">Create a free account to save your details, see booking history and earn loyalty points.</p></div><div class="account-actions"><button class="btn btn-dark" id="customerJoin">Create account</button><button class="btn btn-light" id="customerSignIn">Sign in</button></div></section>':'';
 if(!authUser&&!guest&&!reminder)return promo;
 const bookingWait=currentCustomerWait();
 const rows=bookings.map(b=>{
  const id=b.appointment_id||b.id,ref='B'+String(b.ticket_number).padStart(3,'0'),chair=state.chairs.find(c=>c.id===b.chair_id);
  const canManage=safeBookingId.test(id||'')&&['waiting','called'].includes(b.status);
  const amount=Number.isFinite(b.total_price_pence)?'<strong>'+money(b.total_price_pence/100)+'</strong>':'';
  return '<div class="queue-row"><div class="queue-badge">'+esc(ref)+'</div><div class="grow"><strong>'+esc(b.service_summary||'Barber visit')+'</strong><small>'+esc(statusLabel(b.status))+' · '+esc(chair?.barber||'Any available barber')+(b.status==='waiting'?'<br>'+esc(bookingWait({id,status:b.status})):'' )+'</small></div><div class="account-booking-actions">'+amount+(safeBookingId.test(id||'')?'<button type="button" class="btn btn-light btn-small" data-wa-stop="'+esc(id)+'">Stop WhatsApp updates</button>':'')+(canManage?'<div class="account-actions"><button type="button" class="btn btn-light btn-small" data-booking-action="edit" data-active-booking-id="'+esc(id)+'">Edit</button><button type="button" class="btn btn-danger btn-small" data-booking-action="cancel" data-active-booking-id="'+esc(id)+'">Cancel</button></div>':'')+'</div></div>';
 }).join('');
 return '<section class="panel active-bookings-panel" id="yourActiveBookings" aria-labelledby="yourActiveBookingsTitle"><div class="section-title" style="margin-top:0"><div><h3 id="yourActiveBookingsTitle" tabindex="-1">Your active bookings</h3><p>Check your booking status or make changes before service begins.</p></div></div><div class="queue-list">'+(rows||(reminder?'<div class="queue-row"><div class="grow"><strong>Booking saved on this device</strong><small>Sign in with the account you booked with to manage it.</small></div><button type="button" class="btn btn-dark btn-small" id="loadSignedOutBooking">Sign in to view</button></div>':'<div class="empty">You have no active bookings.</div>'))+'</div></section>'+promo;
}
function phoneReminder(){return authUser&&identity&&!identity.staff&&!identity.verified_phone?'<section class="warm-phone-card"><div><strong>Verify your mobile number</strong><small>Link your WhatsApp number once, then book faster and sign in with a code.</small></div><button class="btn btn-dark" type="button" id="linkAccountPhone">Verify phone</button></section>':'';}
function accountPreferences(){
 if(!identity||identity.staff)return '';
 const verified=identity.verified_phone;
 const backToWalkIn=new URLSearchParams(location.search).get('return')==='walk-in'&&verified?'<p><a class="btn btn-dark" href="walk-in.html">Continue walk-in check-in</a></p>':'';
 return '<section class="pf-card warm-account-settings"><h3>Phone &amp; sign-in</h3>'+(verified?'<p><strong>+'+esc(verified)+'</strong> <span class="warm-verified">Verified</span></p><p class="muted">Your number is linked to your account. No repeat booking verification.</p><button type="button" class="btn btn-light" id="linkAccountPhone">Change verified number</button>':phoneReminder())+backToWalkIn+'<hr><form id="marketingPreferences"><h3>Offers</h3><p class="muted">Choose how you want to hear about Barberz offers. You can turn these off anytime.</p><label class="check-service"><input type="checkbox" name="email" '+(identity.email_offers?'checked':'')+'><span>Email offers</span></label><label class="check-service"><input type="checkbox" name="whatsapp" '+(identity.whatsapp_offers?'checked':'')+(!verified?' disabled':'')+'><span>WhatsApp offers'+(!verified?' — verify your number first':'')+'</span></label><p id="marketingMessage" role="status"></p><button type="submit" class="btn btn-dark">Save preferences</button></form></section>';
}
async function accountRequest(body){
 const session=(await db.auth.getSession()).data?.session;const r=await fetch(SUPABASE_URL+'/functions/v1/bz-account',{method:'POST',headers:{'Content-Type':'application/json',apikey:SUPABASE_KEY,...(session?.access_token?{Authorization:'Bearer '+session.access_token}:{})},body:JSON.stringify(body),signal:AbortSignal.timeout(25000),cache:'no-store'});return await r.json();
}
function phoneAuth(purpose='login',after=null){
 if(purpose==='link'&&!authUser){customerAuth('login');return;}
 modal(purpose==='link'?'Link your mobile':'Sign in with mobile','<form id="bzPhoneAuth" novalidate><p class="muted">'+(purpose==='link'?'Verify your mobile once using a WhatsApp code. This links it to your account.':'Sign in with the verified number already linked to your account.')+'</p><div class="field"><label for="bzAccountPhone">UK mobile number</label><input id="bzAccountPhone" type="tel" autocomplete="tel" placeholder="07..." value="'+esc(purpose==='link'?customerProfile?.phone||'':'')+'"></div><button type="button" class="btn btn-dark" id="bzSendAccountCode">Send WhatsApp code</button><div class="field" id="bzCodeWrap" hidden><label for="bzAccountCode">6-digit code</label><input id="bzAccountCode" inputmode="numeric" maxlength="6" autocomplete="one-time-code"></div><button type="submit" class="btn btn-dark" id="bzVerifyAccountCode" hidden>Verify &amp; '+(purpose==='link'?'link number':'sign in')+'</button><p id="bzAccountPhoneMessage" role="status" class="muted">Maximum two code requests and two verification attempts per day.</p>'+(purpose==='login'?'<button type="button" class="btn btn-light" id="bzBackToEmail">Sign in with email instead</button>':'')+'</form>');
 const form=$('#bzPhoneAuth'),phone=$('#bzAccountPhone'),send=$('#bzSendAccountCode'),verify=$('#bzVerifyAccountCode'),code=$('#bzAccountCode'),msg=$('#bzAccountPhoneMessage');let challenge=null,number='',busy=false;
 function error(x){return ({daily_limit:'Daily limit reached, or this number is not linked. Try again tomorrow or use email sign-in.',expired_or_daily_limit:'Code expired or daily limit reached.',wrong_code:'Incorrect or expired code.',not_linked_or_taken:'This number cannot be linked to this account or is not linked yet.',invalid_phone:'Enter a valid UK mobile number.',cooldown:'Wait at least 60 seconds before requesting another code.',unavailable:'WhatsApp verification is temporarily unavailable.',account_unavailable:'Use email sign-in to confirm your account first.'})[x]||'Could not complete verification. Try again.'}
 function lock(v){busy=v;send.disabled=v;verify.disabled=v;phone.readOnly=v}
 phone.oninput=()=>{challenge=null;verify.hidden=true;$('#bzCodeWrap').hidden=true};
 send.onclick=async()=>{if(busy)return;number=window.BZWhatsAppOTP?.normalize(phone.value)||'';if(!number){msg.textContent=error('invalid_phone');return;}lock(true);msg.textContent='Sending code…';try{const r=await accountRequest({action:'send',purpose,phone:number});if(!r.ok){msg.textContent=error(r.code);return;}challenge=r.challenge;$('#bzCodeWrap').hidden=false;verify.hidden=false;msg.textContent='Code sent. Enter the code from WhatsApp.';code.focus()}catch{msg.textContent=error('unavailable')}finally{lock(false)}};
 form.onsubmit=async e=>{e.preventDefault();if(busy||!challenge||!/^\d{6}$/.test(code.value)){msg.textContent='Enter the 6-digit verification code.';return;}lock(true);try{const r=await accountRequest({action:'verify',purpose,phone:number,challenge,otp:code.value});code.value='';if(!r.ok){msg.textContent=error(r.code);return;}if(purpose==='link'){await refreshIdentity(true);if(customerProfile)customerProfile.phone=r.phone;closeModal();render();toast('Mobile number verified and linked');if(after)await after();else void loadCloud();}else{const result=await db.auth.setSession({access_token:r.access_token,refresh_token:r.refresh_token});if(result.error)throw result.error;syncAccount(result.data.user);closeModal();await loadCloud();toast('Signed in');}}catch{msg.textContent=error('unavailable')}finally{lock(false)}};
 const back=$('#bzBackToEmail');if(back)back.onclick=()=>customerAuth('login');
}
function profileView(){
 const intro='<div class="pf-intro"><div class="pf-overline"><span></span> BARBERZ ACCOUNT</div><h2>My profile</h2><p>Manage your details, rewards and visits.</p></div>';
 if(authUser&&identity?.staff)return '<section class="panel"><h2>Staff account</h2><a href="admin.html" class="btn btn-dark">Open admin dashboard</a></section>';
 if(authUser&&!profileReady)return '<section class="pf-stage pf-signed-out">'+intro+(accountError?'<p role="alert">'+esc(accountError)+'</p><button type="button" class="btn btn-light" id="profileRetry">Try again</button>':'<p class="pf-loading" role="status">Loading your profile…</p>')+'</section>';
 if(!authUser)return '<section class="pf-stage pf-signed-out">'+intro+'<p>Sign in to manage bookings and keep track of your rewards.</p><div class="pf-guest-actions"><button class="btn btn-dark" id="customerSignIn">Sign in</button><button class="btn btn-light" id="customerJoin">Create account</button></div></section>';
 const name=String(customerProfile?.full_name||'').trim();
 const initials=name.split(/\s+/).filter(Boolean).slice(0,2).map(part=>Array.from(part)[0]).join('').toUpperCase()||'B';
 const member=myMemberId(),points=Number(customerProfile?.loyalty_points||0);
 const item=b=>{
  let date=new Date(b.created_at);
  const pretty=Number.isFinite(date.getTime())?new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',year:'numeric'}).format(date):'';
  const ref='B'+String(b.ticket_number).padStart(3,'0');
  return '<article class="pf-visit"><div class="pf-visit-main"><span class="pf-ticket">'+esc(ref)+'</span><div><h4>'+esc(b.service_summary||'Barber visit')+'</h4><p>'+esc([pretty,b.expired_at?'Expired':statusLabel(b.status)].filter(Boolean).join(' · '))+'</p></div></div><div class="pf-visit-tools bb-actions"><strong>'+money(Number(b.total_price_pence||0)/100)+'</strong>'+BarberzBills.badge(b.payment_status)+(BarberzBills.closed(b)?BarberzBills.button(b):'')+(canRebook(b)?'<button type="button" class="btn btn-light btn-small" data-rebook-visit="'+esc(b.id)+'">Book again</button>':'')+'</div></article>';
 };
 const history=historyRows.map(item).join('');
 const empty=!historyLoading&&!historyError&&historyLoaded?'<p class="pf-empty">No bookings on this page.</p>':'';
 return '<div class="pf-wrap"><section class="pf-stage" aria-labelledby="pf-heading"><div class="pf-identity"><span class="pf-avatar" aria-hidden="true">'+esc(initials)+'</span><div class="pf-intro"><div class="pf-overline"><span></span> BARBERZ ACCOUNT</div><h2 id="pf-heading">'+(name?'Hi, '+esc(name):'My profile')+'</h2><p>Your bookings, rewards and preferences in one place.</p></div></div><div class="pf-membership"><div class="pf-member"><label for="customerUserId">Member ID</label><div class="pf-code-line"><input id="customerUserId" value="'+esc(member)+'" placeholder="Not available" readonly spellcheck="false"><button type="button" class="btn btn-light btn-small" id="copyCustomerUserId" '+(member?'':'disabled')+'>Copy</button></div><small>Share this ID for a staff booking.</small></div><div class="pf-loyalty"><span>Loyalty points</span><strong>'+esc(points)+'</strong><small>1 point per completed visit</small></div></div><nav class="pf-quick" aria-label="Profile shortcuts"><a href="#pf-history-title">Booking history</a><a href="#pf-details-title">Edit profile</a></nav></section><div class="pf-content"><section class="pf-card pf-history" aria-labelledby="pf-history-title"><div class="pf-card-heading"><div><div class="pf-section-marker">01 / VISITS</div><h3 id="pf-history-title">Booking history</h3><p>Check your visit status, open past bills or book a previous service again.</p></div></div><div class="pf-visits">'+(history||empty)+'</div>'+bookingHistoryPager()+'</section>'+accountPreferences()+'<section class="pf-card pf-details" aria-labelledby="pf-details-title"><div class="pf-card-heading"><div class="pf-section-marker">02 / SETTINGS</div><h3 id="pf-details-title">Profile settings</h3><p>These details make your next booking quicker.</p></div><form id="customerProfileForm"><fieldset class="pf-fields"><legend>Contact details</legend><div class="field"><label for="pfName">Full name</label><input id="pfName" name="full_name" required autocomplete="name" value="'+esc(customerProfile?.full_name||'')+'"></div><div class="field"><label for="pfPhone">Phone number</label><input id="pfPhone" name="phone" type="tel" autocomplete="tel" readonly value="'+esc(identity?.verified_phone?'+'+identity.verified_phone:customerProfile?.phone||'')+'"></div><div class="field"><label for="pfEmail">Email address</label><input id="pfEmail" type="email" value="'+esc(authUser.email||'')+'" readonly></div></fieldset><fieldset class="pf-fields" '+(profileBarbers?'':'disabled')+'><legend>Barber preference</legend>'+(!profileBarbers?'<p class="notice">Barbers could not load. You can still save your contact details.</p>':barberAvailability(profileBarbers,customerProfile?.preferred_staff_id,customerProfile?.remember_barber_preference).needsChoice?'<p class="notice">Your saved barber is not available for bookings right now. You can select a new barber below.</p>':'')+'<div class="field"><label for="pfBarber">Preferred barber</label><select name="preferred_staff_id" id="pfBarber"><option value="">Choose a barber</option>'+profileBarberOptions(customerProfile?.preferred_staff_id)+'</select></div><label class="check-service pf-preference"><input type="checkbox" name="remember_barber_preference" '+(customerProfile?.remember_barber_preference?'checked':'')+'><span><strong>Remember my barber</strong><br><small>Use this barber for your next booking, even if they change chairs.</small></span></label></fieldset><button class="btn btn-dark pf-save" type="submit">Save profile</button></form>'+(accountError?'<p class="notice" role="alert">'+esc(accountError)+'</p>':'')+'</section></div></div>';
}
function bookingHistoryPager(){
 const busy=historyLoading?' disabled':'';
 const error=historyError?'<div class="notice history-error"><span role="alert">'+esc(historyError)+'</span><button class="btn btn-light btn-small" id="bookingHistoryRetry">Retry</button></div>':'';
 const pagination=historyLoaded&&(historyPage>0||historyMore)?'<nav class="history-pager" aria-label="Booking history pagination"><button type="button" class="btn btn-light btn-small" id="bookingHistoryPrev"'+(historyPage===0?' disabled':busy)+'>Previous</button><span aria-live="polite">Page '+(historyPage+1)+'</span><button type="button" class="btn btn-light btn-small" id="bookingHistoryNext"'+(!historyMore?' disabled':busy)+'>Next</button></nav>':'';
 return (historyLoading||(!historyLoaded&&!historyError)?'<p class="muted" role="status">Loading booking history…</p>':'')+error+pagination;
}
let frontQueueOpen=false,frontLookupOpen=false,frontChairFilter='all';
let frontPrefs={headline:'',notice:'',show_services:true,show_queue:true},frontPrefsAt=0,frontPrefsBusy=false;
async function refreshFrontPrefs(force=false){
 if(isProfilePage||!shopId||frontPrefsBusy||(!force&&Date.now()-frontPrefsAt<45000))return;
 frontPrefsBusy=true;frontPrefsAt=Date.now();const id=shopId;
 try{
  const {data,error}=await db.rpc('get_barberz_storefront_preferences',{target_shop:id});
  if(error||!data||shopId!==id)return;
  const p=Array.isArray(data)?data[0]:data;
  if(!p)return;
  const next={headline:String(p.headline||'').trim().slice(0,90),notice:String(p.notice||'').trim().slice(0,260),show_services:p.show_services!==false,show_queue:p.show_queue!==false};
  if(JSON.stringify(next)!==JSON.stringify(frontPrefs)){frontPrefs=next;render()}
 }catch{}finally{frontPrefsBusy=false}
}
const frontArrow='<svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12h15m-6-6 6 6-6 6"/></svg>';
const frontChair='<svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M7 3h10v7H7zM5 10h14v5H5zm7 5v5m-5 1h10M4 9v6m16-6v6"/></svg>';
const studioIcon={
 scissors:'<svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M8.3 8.3 20 20M8.3 15.7 20 4M14 12l-2 2"/></svg>',
 clock:'<svg aria-hidden="true" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><circle cx="12" cy="12" r="8"/><path d="M12 8v5l3 2"/></svg>',
 chevron:'<svg aria-hidden="true" viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="m7 5 5 5-5 5"/></svg>'
};
function studioSummary(id,markup){return '<details id="'+id+'" class="studio-disclosure"'+((id==='bzFrontQueue'?frontQueueOpen:frontLookupOpen)?' open':'')+'>'+markup+'</details>'}
function loadingQueue(){return cloudError?'<div class="bz-load-error" role="alert">Could not load live availability. Check your connection and retry. <button type="button" class="btn btn-light" data-bz-retry>Retry</button></div>':'<div class="bz-skeleton" role="status" aria-live="polite"><span class="bz-spinner"></span> Checking live availability…<i></i><i></i></div>'}
let refPreference='all',refQuery='';
const studioUserIcon='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" aria-hidden="true"><circle cx="12" cy="8" r="3.5"/><path d="M4.5 21v-1.5a7.5 7.5 0 0 1 15 0V21"/></svg>';
const studioQrIcon='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" aria-hidden="true"><path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h3v3h4v4h-7zm3 0h4"/></svg>';
function customerRoute(){
 const h=location.hash.toLowerCase();
 return ['#queue','#studioqueue'].includes(h)?'queue':['#bookings','#youractivebookings','#findbooking'].includes(h)?'bookings':['#services','#studioservices'].includes(h)?'services':'home';
}
function goCustomer(route){if(isProfilePage){location.assign('index.html#'+route);return}if(customerRoute()!==route){history.pushState(null,'','#'+route);refQuery='';render();window.scrollTo(0,0)}}
function applyRefFilters(){
 if(isProfilePage)return;
 const q=refQuery.trim().toLowerCase(),cards=[...document.querySelectorAll('[data-customer-searchable]')];
 cards.forEach(el=>el.hidden=Boolean(q)&&!el.textContent.toLowerCase().includes(q));
 const field=document.getElementById('refSearch');if(field&&field.value!==refQuery)field.value=refQuery;
 const result=document.getElementById('refFilterResult');if(result){result.hidden=!q||cards.some(el=>!el.hidden);result.textContent=result.hidden?'':'No matches. Try another service or barber.';}
 document.querySelectorAll('.sq-bottom [data-customer-route]').forEach(a=>{if(a.dataset.customerRoute===customerRoute()||(a.dataset.customerRoute==='home'&&customerRoute()==='services'))a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')});
}
function customerView(){
 const route=customerRoute(),mine=activeCustomerBooking(),reminder=signedOutReminder(),hasBooking=Boolean(mine||reminder);
 const synced=queueChecked,enabled=synced&&state.bookingsOpen,chairs=synced?state.chairs:[],wait=allWaiting(),services=synced?state.services:[];
 const myChair=mine?.chair_id?chairs.find(c=>c.id===mine.chair_id):null;
 if(frontChairFilter==='mine'&&!myChair)frontChairFilter='all';
 if(frontChairFilter==='available'&&myChair)frontChairFilter='all';
 const chairStatus=c=>c.shift==='on_break'?'On break':c.shift==='off_shift'?'Off shift':c.status==='unavailable'||c.staffed===false?'Unavailable':currentFor(c)||c.status==='busy'?'In service':assignedNext(c)?'Next up':'Available';
 const available=chairs.filter(c=>chairStatus(c)==='Available');
 const statusClass=label=>label==='Available'?'ready':['In service','Next up'].includes(label)?'busy':'off';
 const name=window.BarberzBrand?.name(state.shopName)||state.shopName||'Barberz';
 const action=hasBooking?'View my booking':enabled?'Book now':synced?'Bookings closed':'Checking availability…';
 const hour=new Date().getHours(),greeting=hour>=5&&hour<12?'Good morning':hour>=12&&hour<18?'Good afternoon':'Good evening';
 const person=String(customerProfile?.full_name||'').trim().split(/\s+/)[0];
 const preview={id:'ref-preview',number:Math.max(0,...state.bookings.map(b=>Number(b.number)||0))+1,status:'waiting',chairId:null,services:[]};
 const previewWait=cloudError?'Unavailable':customerWaitSnapshot(chairs,[...state.bookings,preview],duration)(preview);
 const search='<label class="warm-search"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/></svg><input id="refSearch" type="search" placeholder="Search services or barbers" aria-label="Search services or barbers"></label><p id="refFilterResult" class="warm-search-empty" role="status" hidden></p>';
 const stateError=cloudError?'<p role="alert" class="bz-load-error">Could not refresh availability. <button type="button" class="btn btn-light" data-bz-retry>Retry</button></p>':'';
 const notice=frontPrefs.notice?'<aside class="studio-notice" aria-label="Shop notice"><strong>Shop notice</strong><p>'+esc(frontPrefs.notice)+'</p></aside>':'';
 const serviceCard=s=>'<article class="warm-service" data-customer-searchable><div class="warm-service-icon">'+studioIcon.scissors+'</div><div class="warm-service-copy"><strong>'+esc(s.name)+'</strong><small>'+studioIcon.clock+esc(s.minutes)+' min · '+money(s.price)+'</small></div><button class="warm-add" type="button" data-front-service="'+esc(s.id)+'" aria-label="Book '+esc(s.name)+'" '+(!enabled||hasBooking?'disabled':'')+'>+</button></article>';
 const serviceList=(list)=>list.length?'<div class="warm-service-list">'+list.map(serviceCard).join('')+'</div>':synced?'<p class="warm-empty">No services currently listed.</p>':loadingQueue();
 const shortBarber=c=>{const status=chairStatus(c);return '<button class="warm-barber" data-customer-searchable type="button" data-front-chair="'+esc(c.id)+'" '+(!enabled||hasBooking||status==='Unavailable'||status==='Off shift'?'disabled':'')+'><span class="warm-avatar">'+studioUserIcon+'</span><strong>'+esc(c.barber)+'</strong><small class="warm-state '+statusClass(status)+'">'+esc(status)+'</small></button>'};
 const heading=(title,sub,extra='')=>'<header class="warm-page-head"><div><h1>'+title+'</h1><p>'+sub+'</p></div>'+extra+'</header>';
 const bookButton='<button type="button" class="btn btn-dark" id="customerBook" '+(!hasBooking&&!enabled?'disabled':'')+'>'+action+' '+frontArrow+'</button>';
 if(route==='home'){
  const hero='<section class="warm-hero"><div class="warm-hero-copy"><h2>'+esc(frontPrefs.headline||'Fresh look, less waiting.')+'</h2><p>Book your chair and follow your place in the queue.</p>'+bookButton+'</div></section>';
  return '<div id="studioStart" class="warm-home"><div class="warm-greeting"><div class="warm-greeting-avatar">'+studioIcon.scissors+'</div><div><small>'+greeting+'</small><h1>'+esc(person||name)+'</h1></div></div>'+phoneReminder()+search+stateError+notice+hero+
  '<div class="warm-quick"><a class="warm-quick-card" href="#queue"><span>'+studioIcon.clock+'</span><div><strong>Live queue</strong><small>'+(frontPrefs.show_queue?(synced?available.length+' of '+chairs.length+' chairs available':'Checking availability'):'View queue information')+'</small></div>'+studioIcon.chevron+'</a><a class="warm-quick-card" href="walk-in.html"><span>'+studioQrIcon+'</span><div><strong>Walk-in</strong><small>Check in at the shop</small></div>'+studioIcon.chevron+'</a></div>'+
  (hasBooking?'<a class="warm-active-link" href="#bookings"><div><strong>Your booking is active</strong><small>View your ticket and estimated wait</small></div>'+frontArrow+'</a>':'')+
  (frontPrefs.show_services?'<section class="warm-section" id="studioServices"><div class="warm-section-head"><h2>Services</h2><a href="#services">See all '+studioIcon.chevron+'</a></div>'+serviceList(refQuery?services:services.slice(0,3))+'</section>':'')+
  (frontPrefs.show_queue?'<section class="warm-section" id="warmBarbers"><div class="warm-section-head"><h2>Our barbers</h2><a href="#queue">See all '+studioIcon.chevron+'</a></div>'+(synced?(chairs.length?'<div class="warm-barbers">'+chairs.filter(c=>c.staffed!==false).slice(0,refQuery?chairs.length:4).map(shortBarber).join('')+'</div>':'<p class="warm-empty">No chairs currently listed.</p>'):loadingQueue())+'</section>':'')+
  '</div>';
 }
 if(route==='services'){return '<div class="warm-page">'+heading('Choose your service','Select a service to start your booking.')+search+stateError+(frontPrefs.show_services?serviceList(services):'<p class="warm-empty">The shop has hidden its service menu.</p>')+'<div class="warm-page-cta">'+bookButton+'</div></div>'}
 if(route==='queue'){
  const rows=(frontChairFilter==='mine'&&myChair?[myChair]:frontChairFilter==='available'?available:chairs).map(c=>{
   const status=chairStatus(c),next=assignedNext(c),current=currentFor(c),line=waitingFor(c);
   const minutes=current?Math.max(0,duration(current)-elapsed(current)):0;
   const waitText=status==='Available'?'No wait':current?'Approx. '+minutes+' min remaining':status==='Next up'?'Next customer waiting':status;
   const canBook=enabled&&!hasBooking&&c.status!=='unavailable'&&c.staffed!==false;
   return '<article class="warm-chair" data-customer-searchable><div class="warm-chair-top"><span class="warm-avatar">'+studioUserIcon+'</span><div class="warm-chair-name"><strong>Chair '+String(c.number).padStart(2,'0')+'</strong><small>'+esc(c.barber)+'</small></div><span class="warm-state '+statusClass(status)+'">'+esc(status)+'</span></div><div class="warm-chair-bottom"><span>'+studioIcon.clock+esc(waitText)+(line.length?'<small>'+line.length+' in this chair’s queue</small>':'')+'</span>'+(canBook?'<button class="btn '+(status==='Available'?'btn-charcoal':'btn-light')+'" type="button" data-front-chair="'+esc(c.id)+'">'+(status==='Available'?'Book this chair':'Join waitlist')+'</button>':'')+'</div>'+(current?'<div class="warm-chair-progress" role="progressbar" aria-label="Estimated service progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+Math.round(Math.max(0,Math.min(100,elapsed(current)/Math.max(duration(current),1)*100)))+'"><span style="width:'+Math.round(Math.max(0,Math.min(100,elapsed(current)/Math.max(duration(current),1)*100)))+'%"></span></div>':'')+'</article>';
  }).join('');
  const waitingRows=wait.map(b=>{const chair=state.chairs.find(c=>c.id===b.chairId);return '<div class="warm-ticket-row"><strong>'+esc(ticket(b))+'</strong><span>'+esc(chair?.barber||'Any available barber')+'</span><span>'+esc(currentCustomerWait()(b))+'</span></div>'}).join('');
  return '<div id="studioQueue" class="warm-page">'+heading('Live queue',synced&&!cloudError?'Live chair availability':'Checking the shop’s availability',synced&&!cloudError?'<span class="warm-live"><i></i>Live</span>':'')+stateError+
  (frontPrefs.show_queue?'<section class="warm-availability"><div><small>Chairs available</small><strong>'+(synced?available.length+' <em>/ '+chairs.length+'</em>':'—')+'</strong><p>'+(synced?wait.length+' '+(wait.length===1?'person':'people')+' waiting':'Loading queue…')+'</p></div><div class="warm-availability-action"><a class="btn" href="walk-in.html">Walk-in QR '+frontArrow+'</a></div></section><div class="warm-queue-filter" aria-label="Filter chairs"><button data-front-chair-filter="all" aria-pressed="'+(frontChairFilter==='all')+'">All chairs</button>'+(myChair?'<button data-front-chair-filter="mine" aria-pressed="'+(frontChairFilter==='mine')+'">My chair</button>':'<button data-front-chair-filter="available" aria-pressed="'+(frontChairFilter==='available')+'">Available now</button>')+'</div><div class="warm-chair-list">'+(rows||(!synced?loadingQueue():'<p class="warm-empty">'+(frontChairFilter==='available'?'No chairs free at the moment.':'No chairs are listed.')+'</p>'))+'</div>'+studioSummary('bzFrontQueue','<summary>Waiting queue <span>'+(synced?wait.length:'…')+'</span></summary><div class="warm-ticket-list">'+(waitingRows||(synced?'<p class="warm-empty">The queue is clear.</p>':loadingQueue()))+'</div>'):'<p class="warm-empty">The shop has hidden its public queue.</p>')+
  '<div class="warm-estimate"><span>'+studioIcon.clock+'</span><div><strong>Your turn estimate</strong><small>'+(frontPrefs.show_queue?(synced?esc(previewWait):'Checking'):'Ask the shop')+'</small></div>'+bookButton+'</div></div>';
 }
 const lookupFields='<div class="field"><label for="lookupTicket">Booking number</label><input id="lookupTicket" placeholder="e.g. B004" autocomplete="off"></div><input id="lookupPhone" type="hidden" value=""><button class="btn btn-dark" id="lookupBtn" style="width:100%">Load my booking</button><div id="lookupResult"></div>';
 const lookupPane=authUser?'<input id="lookupTicket" type="hidden" value=""><input id="lookupPhone" type="hidden" value=""><div id="lookupResult"'+(activeLookupVisible?' class="panel"':' class="hide"')+'></div>':'<section class="warm-lookup panel" id="findBooking"><h2>Find a booking</h2><p class="muted">Enter the number from your confirmation.</p>'+lookupFields+'</section>';
 return '<div class="warm-page">'+heading('My bookings','Manage your current visit.')+stateError+(hasBooking?customerAccountView().split('<section class="panel account-prompt">')[0]:'<section class="warm-empty-booking panel"><span>'+studioIcon.clock+'</span><h2>No active booking</h2><p>Book a chair to get started.</p>'+bookButton+'</section>')+lookupPane+'<a class="warm-quick-card" href="profile.html"><span>'+studioUserIcon+'</span><div><strong>Booking history &amp; rewards</strong><small>Sign in or view your profile</small></div>'+studioIcon.chevron+'</a></div>';
}

let modalReturnFocus=null;
function modal(title,body){modalReturnFocus=document.activeElement;setCustomerMenu(false);$('#modalRoot').innerHTML='<div class="modal-backdrop" id="backdrop"><section class="modal"><div class="modal-head"><h3>'+title+'</h3><button class="xbtn" id="closeModal">✕</button></div>'+body+'</section></div>';$('#closeModal').onclick=closeModal;$('#backdrop').onclick=e=>{if(e.target.id==='backdrop')closeModal()}}
function closeModal(){$('#modalRoot').innerHTML='';if(modalReturnFocus?.isConnected)modalReturnFocus.focus({preventScroll:true});modalReturnFocus=null;}
function canRebook(row){return row?.status==='completed'&&Array.isArray(row.service_ids)&&row.service_ids.length>0;}
function rebookSelection(previous,available){
 const ids=[...new Set(previous)];
 const active=new Set(available.map(s=>s.id));
 return {services:ids.filter(id=>active.has(id)),unavailable:ids.some(id=>!active.has(id))};
}
let rebookPending=false;
async function rebookVisit(id,button){
 if(rebookPending||!isProfilePage||view!=='profile'||!authUser||signingOut)return;
 const history=historyRows.find(row=>row.id===id);
 if(!canRebook(history))return;
 const user=authUser.id,epoch=authEpoch,shop=shopId;
 if(!shop)return;
 rebookPending=true;button.disabled=true;
 try{
  const [catalog,active]=await Promise.all([
   fetchGuestSnapshot(),
   db.from('appointments').select('id,ticket_number,status').eq('customer_user_id',user).eq('shop_id',shop).in('status',ACTIVE_BOOKING_STATUSES).limit(1)
  ]);
  if(epoch!==authEpoch||authUser?.id!==user||signingOut||view!=='profile')return;
  if(active.error||catalog?.shop?.id!==shop||!Array.isArray(catalog.services))throw Error('Could not check current availability');
  accountBookings=active.data||[];
  state.bookingsOpen=Boolean(catalog.shop.bookings_open);
  state.services=catalog.services.map(fromDbService);
  if(catalog.loyalty)loyaltySettings=catalog.loyalty;
  if(activeCustomerBooking()){scrollToActiveBookings();return;}
  if(!state.services.length){toast('No services are available to book right now');return;}
  const selection=rebookSelection(history.service_ids,state.services);
  await openBooking(true,{...selection,rebook:true});
 }catch{if(epoch===authEpoch)toast('Could not check current services. Please try again.');}
 finally{rebookPending=false;button.disabled=false;}
}
function setupCoupon(form){
 const field=document.createElement('div');field.className='warm-coupon-field';field.innerHTML='<label for="bookingCoupon">Coupon code (optional)</label><div class="warm-inline-field"><input id="bookingCoupon" name="coupon" maxlength="24" placeholder="Enter code" autocomplete="off"><button type="button" class="btn btn-light" id="applyCoupon">Apply</button></div><p role="status" id="couponStatus"></p>';
 form.querySelector('.check-services').parentElement.append(field);
 const input=field.querySelector('input'),button=field.querySelector('button'),msg=field.querySelector('p');
 let revision=0;function clear(){revision++;delete form.dataset.couponDiscount;msg.textContent='';button.disabled=false;form.dispatchEvent(new Event('bz-coupon-change'));}
 input.oninput=clear;form.addEventListener('change',e=>{if(e.target.name==='services')clear()});
 button.onclick=async()=>{const code=input.value.trim().toUpperCase(),ids=[...form.querySelectorAll('[name=services]:checked')].map(x=>x.value);input.value=code;const run=++revision;if(!code||!ids.length){msg.textContent='Enter a code and select services first.';return}button.disabled=true;msg.textContent='Checking coupon…';try{const r=await db.rpc('bz_coupon_quote',{p_shop:shopId,p_code:code,p_services:ids});if(run!==revision)return;if(r.error){delete form.dataset.couponDiscount;msg.textContent=r.error.message||'Coupon unavailable.';}else{form.dataset.couponDiscount=String(r.data.discount);msg.textContent='Coupon applied · save '+money(r.data.discount/100)+' · total '+money(r.data.total/100);}form.dispatchEvent(new Event('bz-coupon-change'))}catch{if(run===revision)msg.textContent='Could not check the coupon.'}finally{if(run===revision)button.disabled=false}};
}
function mountBookingSteps(form){
 const fields=[...form.children],details=form.querySelector('.form-grid'),services=form.querySelector('.check-services')?.parentElement,barber=form.querySelector('#bookingBarberPicker')?.parentElement,submit=form.querySelector('button[type=submit]');
 if(!details||!services||!barber||!submit)return;
 const stepNames=['Services','Barber','Your details'],panels=stepNames.map((name,i)=>{const el=document.createElement('section');el.className='warm-book-step';el.dataset.step=String(i);return el});
 const progress=document.createElement('div');progress.className='warm-step-progress';progress.setAttribute('aria-label','Booking progress');
 stepNames.forEach((n,i)=>{const el=document.createElement('span');el.textContent=(i+1)+' '+n;progress.append(el)});
 form.prepend(progress);
 form.append(...panels);
 panels[0].append(services);
 panels[1].append(barber);
 const remember=form.querySelector('[name=remember_barber_preference]')?.closest('label');if(remember)panels[1].append(remember);
 panels[2].append(details);
 const otp=form.querySelector('.bz-otp');if(otp&&!details.contains(otp))panels[2].append(otp);
 for(const el of fields){if(el===details||el===services||el===barber||el===remember||el===submit||el===progress||el.id==='bookingError'||el.matches('.notice[role=status],.bz-ios-guest-hint')||el.matches('.warm-book-step'))continue;if(el.parentElement===form)panels[2].append(el)}
 const footer=document.createElement('div');footer.className='warm-book-footer';
 const back=document.createElement('button');back.type='button';back.className='btn btn-light';back.textContent='Back';
 const next=document.createElement('button');next.type='button';next.className='btn btn-dark';next.textContent='Continue';
 const total=document.createElement('div');total.className='warm-book-total';total.setAttribute('aria-live','polite');footer.append(total,back,next,submit);form.append(footer);submit.style.marginTop='0';submit.style.width='auto';let step=0;
 function update(){const selected=[...form.querySelectorAll('input[name=services]:checked')].map(x=>service(x.value)).filter(Boolean);total.textContent=selected.length?selected.length+' '+(selected.length===1?'service':'services')+' · '+money(Math.max(0,selected.reduce((a,b)=>a+b.price,0)-(Number(form.dataset.couponDiscount)||0)/100)): 'Choose at least one service';}
 function paint(){panels.forEach((p,i)=>p.hidden=i!==step);[...progress.children].forEach((p,i)=>{if(i===step)p.setAttribute('aria-current','step');else p.removeAttribute('aria-current')});back.hidden=step===0;next.hidden=step===2;submit.hidden=step!==2;update();}
 form.addEventListener('change',update);form.addEventListener('bz-coupon-change',update);
 next.onclick=()=>{if(step===0&&!form.querySelector('input[name=services]:checked')){const error=form.querySelector('#bookingError');error.hidden=false;error.textContent='Please choose at least one service.';return;}if(step===1){const select=form.querySelector('#bookingBarberPicker');const breakCheck=form.querySelector('#bookingWaitThroughBreak:not(:disabled)');if(select?.value==='__pick__'||(breakCheck&&!breakCheck.checked)){const error=form.querySelector('#bookingError');error.hidden=false;error.textContent=select?.value==='__pick__'?'Choose a barber or Any available barber.':'Confirm that you can wait for this barber, or choose another.';return;}}form.querySelector('#bookingError').hidden=true;step++;paint();form.closest('.modal').scrollTop=0};
 back.onclick=()=>{step--;paint();form.closest('.modal').scrollTop=0};
 form.addEventListener('submit',e=>{if(step!==2){e.preventDefault();e.stopImmediatePropagation();next.click();}},true);
 paint();
}
async function openBooking(customer,preset={}){if(activeCustomerBooking()||signedOutReminder()){scrollToActiveBookings();return}if(guestBooking?.hasSaved()){try{if(await guestBooking.refresh(db,true)){render();scrollToActiveBookings();return}}catch{toast('Could not check your saved booking. Please try again.');return}}if(!state.bookingsOpen){toast('Bookings are closed right now');return}const bookUser=authUser?.id;if(bookUser){try{const account=await refreshIdentity();if(!account||account.staff||authUser?.id!==bookUser)return;if(!account.verified_phone){phoneAuth('link',()=>openBooking(customer,preset));return;}}catch{toast('Could not check your account. Try again.');return;}}if(bookUser&&!customerProfile){try{const p=await fetchCustomerProfile(bookUser,true);if(authUser?.id!==bookUser)return;customerProfile=p;}catch{if(authUser?.id!==bookUser)return;}}
 const breakUI=window.BZBreakChoice,bookingChoices=await breakUI.list(db);if(authUser?.id!==bookUser)return;
 const favorite=bookUser&&customerProfile?.remember_barber_preference?customerProfile?.preferred_staff_id:null;
 const missingFavorite=!!(bookUser&&customerProfile?.remember_barber_preference&&bookingChoices&&!bookingChoices.some(b=>b.staff_id===favorite&&breakUI.bookable(b)));
 const rebookNote=preset.rebook?'<p class="notice" role="status">'+(preset.unavailable?(preset.services.length?'Some previous services are no longer available. ':'Your previous services are no longer available. Choose a current service. '):'Your previous services are selected. ')+'Review your choices and current prices before confirming.</p>':'';
 modal(preset.rebook?'Book again':'Book a visit','<form id="bookingForm" novalidate><p id="bookingError" class="bz-load-error" role="alert" hidden></p>'+rebookNote+'<aside class="notice bz-ios-guest-hint" hidden aria-label="iPhone booking notifications"><div><strong>Get booking alerts on iPhone</strong><p>In Chrome or Safari, tap <strong>Share</strong>, then <strong>Add to Home Screen</strong>. Turn on <strong>Open as Web App</strong> if shown, tap <strong>Add</strong>, then open the new Barberz icon before booking. Or book here without alerts.</p></div><div class="bz-ios-guide-actions"><button class="btn btn-light btn-small" type="button" data-bz-guide aria-controls="bzIosSetupClip" aria-expanded="false">Watch 8-sec guide</button><button class="btn btn-light btn-small" type="button" data-bz-dismiss>Dismiss</button></div><video id="bzIosSetupClip" class="bz-ios-setup-clip" width="360" height="640" controls muted playsinline preload="none" aria-label="iPhone Chrome setup recording" hidden></video></aside><div class="form-grid"><div class="field"><label>Customer name</label><input name="name" type="text" inputmode="text" required autocomplete="name" value="'+esc(customerProfile?.full_name||'')+'" placeholder="Full name"></div><div class="field"><label>Phone number</label><input name="phone" type="tel" minlength="7" autocomplete="tel" '+(!authUser?'required ':'readonly ')+'value="'+esc(bookUser&&identity?.verified_phone?'+'+identity.verified_phone:customerProfile?.phone||'')+'" placeholder="Mobile number"></div></div><div class="field" style="margin-top:13px"><label>Choose services</label><div class="check-services">'+state.services.map(s=>'<label class="check-service"><input type="checkbox" name="services" value="'+esc(s.id)+'" '+((preset.services?.includes(s.id)||preset.service===s.id)?'checked':'')+'><span><strong>'+esc(s.name)+'</strong><br><small>'+s.minutes+' min</small></span><b>'+money(s.price)+'</b></label>').join('')+'</div></div><div class="field"><label for="bookingBarberPicker">Preferred barber</label><select id="bookingBarberPicker" name="chair" aria-describedby="bookingBreakNote"></select><p class="muted" id="bookingBreakNote" role="status" style="margin:5px 0"></p><label class="check-service" id="bookingBreakChoice" hidden><input id="bookingWaitThroughBreak" type="checkbox"><span>I can wait for this barber</span></label></div><label class="check-service" style="margin-top:10px"><input type="checkbox" name="remember_barber_preference" '+(authUser&&customerProfile?.remember_barber_preference?'checked':'')+' '+(!authUser||!bookingChoices?'disabled':'')+'><span><strong>Remember barber preference</strong><br><small>'+(authUser?(bookingChoices?'Select this barber again next time, even if they move chairs.':'Barber preferences could not load. You can still book.'):'Sign in to save your barber preference.')+'</small></span></label>'+(authUser&&loyaltySettings.enabled&&Number(customerProfile?.loyalty_points||0)>=Number(loyaltySettings.points_required)?'<label class="check-service" style="margin-top:14px"><input type="checkbox" name="loyalty_reward" value="'+esc(loyaltySettings.reward_type)+'"><span><strong>Claim reward: '+(loyaltySettings.reward_type==='discount'?Number(loyaltySettings.discount_percent)+'% off':'Free haircut')+'</strong><br><small>Use '+Number(loyaltySettings.points_required)+' points. Your balance is '+Number(customerProfile?.loyalty_points||0)+' points. Points are redeemed only when the booking is completed and returned if cancelled.</small></span></label>':(authUser&&loyaltySettings.enabled?'<div class="notice" style="margin-top:12px">Loyalty reward unlocks at '+Number(loyaltySettings.points_required)+' points. Your balance: '+Number(customerProfile?.loyalty_points||0)+'.</div>':(!authUser?'<div class="notice" style="margin-top:12px">Sign in to your customer account to claim loyalty rewards.</div>':'')))+'<label class="check-service" style="margin-top:12px" data-wa-updates hidden><input type="checkbox" name="whatsapp_updates" disabled><span><strong>WhatsApp booking updates</strong><br><small>Send confirmation and queue updates to my verified number if available. You can stop updates from your active booking.</small></span></label><div class="notice">Waiting times are estimates. If you miss your turn, staff may call the next customer.</div><button class="btn btn-dark" style="width:100%;margin-top:16px" type="submit">Confirm booking</button></form>');const otpConfig={url:SUPABASE_URL,key:SUPABASE_KEY,db};const linked=Boolean(bookUser&&identity?.verified_phone);const otp=linked?null:window.BZWhatsAppOTP?.mount($('#bookingForm').elements.phone,otpConfig);if(linked){const u=$('#bookingForm').querySelector('[data-wa-updates]');u.hidden=false;u.querySelector('input').disabled=false;const verified=document.createElement('p');verified.className='warm-verified';verified.textContent='Verified mobile · linked to your account';$('#bookingForm').elements.phone.closest('.field').append(verified);}setupCoupon($('#bookingForm'));window.BZBookingPush?.showGuestSetupHint?.($('#bookingForm'),Boolean(authUser));const picker=breakUI.controls($('#bookingBarberPicker'),$('#bookingBreakNote'),$('#bookingBreakChoice'),$('#bookingWaitThroughBreak'));picker.fill(bookingChoices,{staff:preset.chair?null:favorite,chair:preset.chair||null,unavailable:!preset.chair&&missingFavorite});mountBookingSteps($('#bookingForm'));$('#bookingForm').onsubmit=e=>{e.preventDefault();const form=e.target,f=new FormData(form), ids=f.getAll('services'), submit=form.querySelector('button[type=submit]');const fail=msg=>{const el=form.querySelector('#bookingError');el.hidden=false;el.textContent=msg;};form.querySelector('#bookingError').hidden=true;if(!String(f.get('name')||'').trim()){fail('Enter your full name.');form.elements.name.focus();return}if((!authUser||f.get('phone'))&&String(f.get('phone')||'').replace(/\D/g,'').length<7){fail('Enter a valid mobile number.');form.elements.phone.focus();return}if(otp&&!otp.gate())return;const otpReceipt=otp?.receipt(), whatsappUpdates=f.get('whatsapp_updates')==='on';if(!ids.length){fail('Choose at least one service.');return}if(!guestBooking){fail('Refresh this page before booking.');return}void guestBooking.submit(async()=>{if(submit)submit.disabled=true;try{if(activeCustomerBooking()||signedOutReminder()||(guestBooking.hasSaved()&&await guestBooking.refresh(db,true))){closeModal();render();scrollToActiveBookings();return}if(!ids.length){toast('Choose at least one service');return}let choice;try{choice=await picker.resolve(db)}catch(e){toast(e.message);return}if(authUser?.id!==bookUser||(preset.rebook&&signingOut)){toast('Your sign-in changed. Open booking again.');return}const chosenBarber=choice.staff?{staff_id:choice.staff}:null;const selected=ids.map(id=>service(id)).filter(Boolean);if(selected.length!==ids.length){toast('One or more services are no longer available');return}if(bookUser){if(authUser?.id!==bookUser){toast('Your sign-in changed. Open booking again.');return}const remember=f.get('remember_barber_preference')==='on',pref=remember?(chosenBarber?.staff_id||customerProfile?.preferred_staff_id||null):null;const preference=bookingChoices&&(customerProfile||remember)?{remember_barber_preference:remember&&!!pref,preferred_staff_id:pref}:{};const details={full_name:String(f.get('name')).trim(),phone:String(f.get('phone')||'').trim()};const profileSave=await db.from('customer_profiles').update({...details,...preference,updated_at:new Date().toISOString()}).eq('user_id',bookUser);if(profileSave.error){toast(profileSave.error.message||'Could not save your preference');return}if(customerProfile)Object.assign(customerProfile,details,preference);}const claimedReward=authUser&&f.get('loyalty_reward')?String(f.get('loyalty_reward')):null;const result=await db.rpc('bz_book_with_coupon',{p_shop:shopId,p_name:String(f.get('name')).trim(),p_phone:String(f.get('phone')||'').trim(),p_services:ids,p_chair:choice.chair,p_staff:choice.staff,p_reward:claimedReward,p_wait:choice.wait,p_coupon:String(f.get('coupon')||'').trim()||null});if(result.error){if(result.error.code==='PBA01'){await loadCloud();if(activeCustomerBooking()||signedOutReminder()){closeModal();render();scrollToActiveBookings();return}closeModal();if(!isProfilePage)goCustomer('bookings');const t=$('#lookupTicket'),f=$('#findBooking');if(f){frontLookupOpen=true;f.open=true}if(t&&t.type!=='hidden'){t.scrollIntoView({block:'center'});t.focus()}toast('You already have an active booking. Load it using your existing booking number.');return}fail(result.error.message||'Booking could not be created');return}const created=result.data?.[0];if(!created?.appointment_id){fail('No booking confirmation was returned. Check your active booking before retrying.');return}if(authUser)rememberAccountBooking(created?.appointment_id);else guestBooking.remember(created);closeModal();const otpRecorded=linked?true:otpReceipt?await window.BZWhatsAppOTP.record(otpConfig,otpReceipt,created.appointment_id,bookUser?null:created.push_proof,whatsappUpdates):false;if(linked&&whatsappUpdates){try{await db.rpc('bz_linked_booking_updates',{p_booking:created.appointment_id});}catch{}}if(preset.rebook&&created?.appointment_id){location.assign('index.html#yourActiveBookings');return}view='customer';await loadCloud();if(created?.appointment_id)scrollToActiveBookings();toast('Booking confirmed: B'+String(created?.assigned_ticket||'').padStart(3,'0')+(claimedReward?' · loyalty reward claimed':'')+(otpRecorded?' · phone verified':otpReceipt?' · verification could not be saved':''));window.BZBookingPush?.offer(db,created,authUser?.id||null);}finally{if(submit)submit.disabled=false}}).catch(()=>fail('Could not check or save your booking. Please check your active booking before retrying.'));};}

function addChair(){modal('Add a chair','<form id="chairForm"><div class="field"><label>Chair number</label><input name="number" type="number" min="1" required placeholder="4"></div><div class="field"><label>Barber name</label><input name="barber" required placeholder="e.g. Alex"></div><button class="btn btn-dark" style="width:100%">Add chair</button></form>');$('#chairForm').onsubmit=e=>{e.preventDefault();const f=new FormData(e.target),n=Number(f.get('number'));if(state.chairs.some(c=>c.number===n)){toast('That chair number already exists');return}state.chairs.push({id:crypto.randomUUID(),number:n,barber:String(f.get('barber')).trim(),status:'idle'});state.chairs.sort((a,b)=>a.number-b.number);save();closeModal();toast('Chair '+n+' added')}}
function addService(existing){const s=existing?service(existing):null;modal(s?'Edit service':'Add service','<form id="serviceForm"><div class="field"><label>Service name</label><input name="name" required value="'+esc(s?.name||'')+'" placeholder="e.g. Beard shaping"></div><div class="form-grid"><div class="field"><label>Duration (minutes)</label><input name="minutes" type="number" min="5" value="'+(s?.minutes||20)+'" required></div><div class="field"><label>Price (£)</label><input name="price" type="number" min="0" step=".50" value="'+(s?.price??15)+'" required></div></div><button class="btn btn-dark" style="width:100%;margin-top:15px">'+(s?'Save changes':'Add service')+'</button>'+(s?'<button type="button" class="btn btn-danger" id="deleteService" style="width:100%;margin-top:8px">Delete service</button>':'')+'</form>');$('#serviceForm').onsubmit=e=>{e.preventDefault();const f=new FormData(e.target),v={name:String(f.get('name')).trim(),minutes:Number(f.get('minutes')),price:Number(f.get('price'))};if(s)Object.assign(s,v);else state.services.push({id:crypto.randomUUID(),...v});save();closeModal();toast('Service saved')};if(s)$('#deleteService').onclick=()=>{state.services=state.services.filter(x=>x.id!==s.id);state.bookings.forEach(b=>b.services=b.services.filter(id=>id!==s.id));save();closeModal();toast('Service deleted')}}
function bill(id){const b=state.bookings.find(x=>x.id===id);if(!b)return;const open=!BarberzBills.closed(b);const serviceSummary=b.serviceSummary||(open?(b.services||[]).map(id=>service(id)?.name).filter(Boolean).join(', '):'');const barber=b.barber||(open?state.chairs.find(c=>c.id===b.chairId)?.barber:'');try{BarberzBills.print({...b,serviceSummary,barber},window.BarberzBrand?.name(state.shopName)||state.shopName,{autoPrint:false});}catch(e){toast(e.message||'Could not open bill preview.')}}
let lookupPhoneValue='';
function lookupTicketNumber(){const v=$('#lookupTicket')?.value.trim()||'',digits=v.replace(/[^0-9]/g,'');const n=Number(digits);return Number.isSafeInteger(n)&&n>0?n:null}
async function lookup(recovered,access=null){
 managedBooking=null;
 const ticketNumber=lookupTicketNumber(),phone=($('#lookupPhone')?.value||'').trim(),root=$('#lookupResult');
 if(!root)return;
 if(!ticketNumber){root.innerHTML='<p class="muted">Enter your booking number (for example B004).</p>';return}
 lookupPhoneValue=phone;root.innerHTML='<p class="muted">Loading your booking…</p>';
 try{
 const result=recovered?{data:[recovered]}:await db.rpc('customer_booking_details_by_ticket',{target_ticket:ticketNumber});
 if(ticketNumber!==lookupTicketNumber()||root!==$('#lookupResult'))return;
 if(result.error){console.error('Booking lookup failed:',result.error);root.innerHTML='<p class="muted">We could not load your booking right now. '+esc(result.error.message||'Please try again.')+'</p>';return}
 if(!Array.isArray(result.data)||!result.data.length){root.innerHTML='<p class="muted">No booking matched this number. Check the booking number and try again.</p>';return}
 const row=result.data[0];
 if(access&&access.id===row.appointment_id)managedBooking={id:access.id,proof:access.proof,row};
 const b={id:row.appointment_id,number:row.ticket_number,name:row.customer_name,phone:row.customer_phone,chairId:row.chair_id,services:row.service_ids||[],status:row.status==='no_show'?'noshow':row.status,totalPrice:Number(row.total_price_pence||0)/100,createdAt:Date.parse(row.created_at)||Date.now(),calledAt:row.called_at?Date.parse(row.called_at):null,startedAt:row.started_at?Date.parse(row.started_at):null};
 const bTicket=ticket(b),serviceHtml=b.services.map(id=>service(id)).filter(Boolean).map(s=>'<div class="service"><div><strong>'+esc(s.name)+'</strong><small>'+s.minutes+' min</small></div><b>'+money(s.price)+'</b></div>').join('');
 const chair=state.chairs.find(c=>c.id===b.chairId);
 root.innerHTML='<div class="ticket" style="margin-top:14px"><small>Your booking number</small><div class="ticket-num">'+bTicket+'</div><h3>'+esc(b.name||'Your booking')+'</h3>'+badge(b.status)+'<div class="line"></div><div class="service-list">'+serviceHtml+'</div><div style="display:flex;justify-content:space-between;margin-top:12px"><span class="muted">Total</span><strong>'+money(b.totalPrice)+'</strong></div><div style="display:flex;justify-content:space-between;margin-top:9px"><span class="muted">Barber</span><strong>'+esc(chair?.barber||'Any available barber')+'</strong></div><div style="display:flex;justify-content:space-between;margin-top:9px"><span class="muted">Estimated wait</span><strong>'+esc(currentCustomerWait()(b))+'</strong></div><p class="muted" style="font-size:12px">Wait times are estimates and update as the queue changes.</p>'+(['waiting','called'].includes(b.status)?'<div style="display:flex;gap:8px"><button class="btn btn-dark" id="editMyBooking" style="flex:1">Edit booking</button><button class="btn btn-danger" id="cancelMyBooking" style="flex:1">Cancel booking</button></div>':'')+'</div>';
 }catch(error){console.error('Booking lookup error:',error);root.innerHTML='<p class="muted">Unable to load your booking. Please check your connection and try again.</p>'}
}
function resolveCustomerAction(run){
 const raw=lookupTicketNumber();
 if(!raw){toast('Load your booking first.');return}
 if(managedBooking&&Number(managedBooking.row.ticket_number)===raw){run(managedBooking.row,managedBooking,null);return}
 modal('Verify your booking','<form id="verifyBookingPhoneForm"><p class="muted">Enter the phone number used for this booking.</p><div class="field"><label for="verifyBookingPhone">Booking phone number</label><input id="verifyBookingPhone" name="phone" type="tel" required minlength="7" autocomplete="tel" placeholder="Mobile number"></div><p id="verifyBookingMessage" role="alert"></p><button class="btn btn-dark" type="submit" style="width:100%">Continue</button></form>');
 const form=$('#verifyBookingPhoneForm'),button=form.querySelector('button');
 form.onsubmit=async e=>{
  e.preventDefault();if(button.disabled)return;
  const phone=String(new FormData(form).get('phone')||'').trim(),msg=$('#verifyBookingMessage');
  button.disabled=true;
  try{
   const r=await db.rpc('customer_booking_details',{target_ticket:raw,target_phone:phone});
   if(!form.isConnected)return;
   const b=r.data?.[0];
   if(r.error){msg.textContent='Could not check the booking. Try again.';return}
   if(!b){msg.textContent='The ticket and phone number did not match.';return}
   if(!['waiting','called'].includes(b.status)){msg.textContent='This booking can no longer be changed.';return}
   run(b,null,phone);
  }catch{if(form.isConnected)msg.textContent='Could not check the booking. Try again.';}
  finally{button.disabled=false;}
 };
}
function editMyBooking(verified=null){const run=(b,access,phone)=>{
 if(!['waiting','called'].includes(b.status)){toast('This booking can no longer be edited.');return}
 const raw=Number(b.ticket_number);
 modal('Edit booking · B'+String(raw).padStart(3,'0'),'<form id="editMyForm"><div class="field"><label>Services</label><div class="check-services">'+state.services.map(s=>'<label class="check-service"><input type="checkbox" name="services" value="'+esc(s.id)+'" '+((b.service_ids||[]).includes(s.id)?'checked':'')+'><span><strong>'+esc(s.name)+'</strong><br><small>'+s.minutes+' min</small></span><b>'+money(s.price)+'</b></label>').join('')+'</div></div><div class="field"><label for="editBookingChair">Preferred barber</label><select id="editBookingChair" name="chair"><option value="">Any available barber</option>'+state.chairs.map(c=>'<option value="'+esc(c.id)+'" '+(c.id===b.chair_id?'selected':'')+'>Chair '+esc(c.number)+' · '+esc(c.barber)+(c.status==='unavailable'?' (temporarily unavailable)':'')+'</option>').join('')+'</select></div><p id="editMyMessage" role="alert"></p><button class="btn btn-dark" type="submit" style="width:100%">Save booking changes</button></form>');
 const form=$('#editMyForm'),button=form.querySelector('button'),msg=$('#editMyMessage');
 form.onsubmit=async e=>{
  e.preventDefault();if(button.disabled)return;
  const fd=new FormData(form),ids=fd.getAll('services'),chair=fd.get('chair')||null;
  if(!ids.length){msg.textContent='Choose at least one service.';return}
  button.disabled=true;
  try{
   const saved=access?await db.rpc('bz_edit_active_booking',{p_booking_id:access.id,p_guest_proof:access.proof,p_services:ids,p_chair:chair}):await db.rpc('update_public_booking',{target_ticket:raw,target_phone:phone,selected_services:ids,preferred_chair:chair});
   if(saved.error){msg.textContent=saved.error.message||'Could not update this booking.';return}
   if(form.isConnected)closeModal();
   await loadCloud();
   if(access?.card){await guestBooking?.refresh(db,true).catch(()=>{});render();scrollToActiveBookings();}
   else if(access)await openActiveBooking(access.id);
   else{const ti=$('#lookupTicket');if(ti)ti.value=raw;await lookup()}
   toast('Booking updated');
  }catch{msg.textContent='Could not confirm the update. Reload your booking to check.';}
  finally{button.disabled=false;}
 };
};if(verified)run(verified.row,verified,null);else resolveCustomerAction(run);}
function cancelMyBooking(verified=null){const run=(b,access,phone)=>{
 if(!['waiting','called'].includes(b.status)){toast('This booking can no longer be cancelled.');return}
 const raw=Number(b.ticket_number);
 modal('Cancel booking · B'+String(raw).padStart(3,'0'),'<form id="confirmCancelMyBooking"><p>This will remove your place in the queue.</p><p id="cancelMyMessage" role="alert"></p><div class="account-actions"><button class="btn btn-light" type="button" id="keepMyBooking">Keep booking</button><button class="btn btn-danger" type="submit">Confirm cancellation</button></div></form>');
 $('#keepMyBooking').onclick=closeModal;
 const form=$('#confirmCancelMyBooking'),button=form.querySelector('[type="submit"]'),msg=$('#cancelMyMessage');
 form.onsubmit=async e=>{
  e.preventDefault();if(button.disabled)return;button.disabled=true;
  try{
   const r=access?await db.rpc('bz_cancel_active_booking',{p_booking_id:access.id,p_guest_proof:access.proof}):await db.rpc('cancel_public_booking',{target_ticket:raw,target_phone:phone});
   if(r.error||r.data!==true){msg.textContent=r.error?.message||'Could not confirm cancellation.';return}
   managedBooking=null;
   if(form.isConnected)closeModal();
   await guestBooking?.refresh(db,true).catch(()=>{});await loadCloud();
   const result=$('#lookupResult');if(result)result.textContent='';
   toast('Booking cancelled');
  }catch{msg.textContent='Could not confirm cancellation. Reload your booking to check.';}
  finally{button.disabled=false;}
 };
};if(verified)run(verified.row,verified,null);else resolveCustomerAction(run);}
async function customerAuth(mode,resumeId=null){const signup=mode==='signup';modal(signup?'Create your Barberz account':'Sign in to Barberz','<form id="customerAuthForm">'+(signup?'<div class="field"><label>Full name</label><input name="full_name" required autocomplete="name" value="'+esc(customerProfile?.full_name||'')+'"></div><div class="field"><label>Phone number</label><input name="phone" type="tel" required minlength="7" autocomplete="tel" value="'+esc(customerProfile?.phone||'')+'"></div>':'')+'<div class="field"><label>Email address</label><input name="email" type="email" required autocomplete="email" placeholder="you@example.com"></div><div class="field"><label>Password</label><input name="password" type="password" required '+(signup?'minlength="8" ':'')+'autocomplete="'+(signup?'new-password':'current-password')+'" placeholder="'+(signup?'At least 8 characters':'Your password')+'"></div><p class="muted" id="customerAuthMessage" role="status"></p><button class="btn btn-dark" style="width:100%">'+(signup?'Create account':'Sign in')+'</button><button type="button" class="btn btn-light" id="customerAuthSwitch" style="width:100%;margin-top:8px">'+(signup?'Already have an account? Sign in':'New to Barberz? Create account')+'</button></form><div class="warm-social-signin"><span>Or continue with</span><button class="btn btn-light" type="button" id="bzPhoneLogin">Mobile number</button><div class="warm-social-row"><button type="button" class="btn btn-light" data-oauth="google">Google</button><button type="button" class="btn btn-light" data-oauth="apple">Apple</button></div><p class="muted" id="bzSocialStatus" role="status"></p></div>');$('#bzPhoneLogin').onclick=()=>phoneAuth('login');for(const btn of document.querySelectorAll('[data-oauth]'))btn.onclick=async()=>{const status=$('#bzSocialStatus');btn.disabled=true;try{const r=await db.auth.signInWithOAuth({provider:btn.dataset.oauth,options:{redirectTo:'https://ahmiiraj123.github.io/Barberz/profile.html',skipBrowserRedirect:true}});if(r.error||!r.data?.url)throw Error('Provider not configured');location.assign(r.data.url);}catch{status.textContent='This sign-in provider is not configured yet. Please use email or mobile.';btn.disabled=false;}}; void fetch(SUPABASE_URL+'/auth/v1/settings',{headers:{apikey:SUPABASE_KEY}}).then(r=>r.json()).then(settings=>{for(const btn of document.querySelectorAll('[data-oauth]'))if(settings.external?.[btn.dataset.oauth]===false){btn.disabled=true;btn.title='Provider not configured yet';btn.textContent+=' (setup required)';}}).catch(()=>{});$('#customerAuthSwitch').onclick=()=>customerAuth(signup?'login':'signup',resumeId);
 const form=$('#customerAuthForm');
 form.onsubmit=async e=>{
  e.preventDefault();if(form.dataset.pending)return;
  const f=new FormData(form),email=String(f.get('email')||'').trim(),password=String(f.get('password')||''),msg=form.querySelector('#customerAuthMessage'),buttons=[...form.querySelectorAll('button')];
  form.dataset.pending='true';buttons.forEach(b=>b.disabled=true);msg.textContent='Please wait…';
  try{
   const request=signup?db.auth.signUp({email,password,options:{data:{full_name:String(f.get('full_name')||'').trim(),phone:String(f.get('phone')||'').trim(),barberz_customer_signup:'yes'}}}):db.auth.signInWithPassword({email,password});
   const result=await customerAuthDeadline(request);
   if(result.error)throw result.error;
   if(!result.data.session?.user){msg.textContent=signup?'Account created. Check your email to confirm the account, then sign in.':'No sign-in session was returned. Please try again.';return;}
   syncAccount(result.data.session.user);
   if(resumeId)accountResumeAfterAuth=resumeId;
   if(form.isConnected)closeModal();
   render();void loadCloud();
   if(!resumeId)toast(signup?'Account created':'Signed in successfully');
  }catch(error){msg.textContent=error?.name==='AbortError'||/abort|networkerror|failed to fetch/i.test(error?.message||'')?'Could not connect. Check your connection and try again.':error?.message||'Sign-in could not finish. Please try again.';}
  finally{delete form.dataset.pending;buttons.forEach(b=>b.disabled=false);}
 };
}

BarberzBills.bind($('#app'),{get:n=>authUser?historyRows.find(b=>String(b.ticket_number)===n&&BarberzBills.closed(b)):null,shop:()=>window.BarberzBrand?.name(state.shopName)||state.shopName,notice:toast});
document.addEventListener('input',e=>{if(e.target.id==='refSearch'){const first=!refQuery;refQuery=e.target.value;if(first&&customerRoute()==='home')render();applyRefFilters();}});document.addEventListener('click',e=>{const t=e.target.closest('button');if(!t)return;if(t.dataset.waStop){const id=t.dataset.waStop; const proof=authUser?null:guestBooking?.proofFor(id); t.disabled=true; void db.rpc('bz_wa_stop',{p_booking:id,p_proof:proof||null}).then(r=>{t.disabled=false;toast(r.error?'Could not stop updates. Try again.':'WhatsApp updates stopped.');}).catch(()=>{t.disabled=false;toast('Could not stop updates. Try again.');});return;}if(t.dataset.rebookVisit){void rebookVisit(t.dataset.rebookVisit,t);return;}if(t.id==='copyCustomerUserId'||t.id==='copyHeaderMemberId'){const copy=$(t.id==='copyHeaderMemberId'?'#headerMemberId':'#customerUserId');if(authUser&&copy?.value){const select=()=>{copy.focus();copy.select();toast('Select and copy your Member ID');};if(navigator.clipboard)navigator.clipboard.writeText(copy.value).then(()=>toast('Member ID copied'),select);else select();}return;}if(t.id==='linkAccountPhone'){phoneAuth('link');return;}if(t.id==='customerJoin'||t.id==='storefrontJoin')customerAuth('signup');if(t.id==='customerSignIn'||t.id==='storefrontSignIn')customerAuth('login');if(t.id==='customerSignOut'||t.id==='headerSignOut'){signOutCustomer();return;}if(t.id==='customerBook')openBooking(true,{chair:state.chairs.some(c=>c.id===refPreference)?refPreference:refPreference==='available'?state.chairs.find(c=>c.staffed!==false&&c.status==='idle'&&!currentFor(c)&&!assignedNext(c)&&!['on_break','off_shift'].includes(c.shift))?.id:null});if(t.dataset.frontService||t.dataset.frontChair){if(t.classList.contains('ref-chair')){refPreference=t.dataset.frontChair;document.querySelectorAll('.ref-chair').forEach(el=>el.setAttribute('aria-pressed',String(el===t)));}void openBooking(true,{service:t.dataset.frontService||null,chair:t.dataset.frontChair||null});return;}if(t.dataset.frontChairFilter){const filter=t.dataset.frontChairFilter;frontChairFilter=['all','mine','available'].includes(filter)?filter:'all';render();document.querySelector('[data-front-chair-filter="'+frontChairFilter+'"]')?.focus();return;}if(t.id==='loadSignedOutBooking')requireBookingSignIn();if(t.dataset.activeBookingId&&['edit','cancel'].includes(t.dataset.bookingAction)){void verifiedCardAction(t.dataset.activeBookingId,t.dataset.bookingAction);return;}if(t.id==='bookingHistoryPrev'&&historyPage>0)loadBookingHistory(historyPage-1);if(t.id==='bookingHistoryNext'&&historyMore)loadBookingHistory(historyPage+1);if(t.id==='bookingHistoryRetry')loadBookingHistory(historyTarget);if(t.id==='profileRetry')void loadCloud();if(t.id==='lookupBtn')lookup();if(t.id==='editMyBooking')editMyBooking();if(t.id==='cancelMyBooking')cancelMyBooking()});
document.addEventListener('submit',async e=>{if(e.target.id==='marketingPreferences'){e.preventDefault();const f=new FormData(e.target);const r=await db.rpc('bz_set_marketing',{p_email:f.get('email')==='on',p_whatsapp:f.get('whatsapp')==='on'});if(r.error){$('#marketingMessage').textContent=r.error.message;return;}identity=r.data;identityAt=Date.now();toast('Offer preferences saved');render();return;}if(e.target.id==='customerProfileForm'){e.preventDefault();if(!authUser)return;const f=new FormData(e.target),remember=f.get('remember_barber_preference')==='on',preferred=remember?(String(f.get('preferred_staff_id')||'')||null):null;if(profileBarbers&&remember&&!preferred){toast('Choose a barber to remember, or turn off Remember my barber');return}const prefs=profileBarbers?{remember_barber_preference:remember,preferred_staff_id:preferred}:{};const r=await db.from('customer_profiles').update({full_name:String(f.get('full_name')||'').trim(),phone:String(f.get('phone')||'').trim(),...prefs,updated_at:new Date().toISOString()}).eq('user_id',authUser.id);if(r.error){toast(r.error.message||'Profile could not be saved');return}await loadCloud();view='profile';render();toast('Profile saved');return}if(e.target.id!=='claimBookingForm')return;e.preventDefault();const f=new FormData(e.target),raw=String(f.get('ticket')||'').replace(/[^0-9]/g,''),phone=String(f.get('phone')||'').trim();if(!raw||Number(raw)<1){toast('Enter a valid ticket number');return}const r=await db.rpc('claim_customer_booking',{target_ticket:Number(raw),target_phone:phone});if(r.error){toast(r.error.message||'Could not add that booking');return}await loadCloud();render();toast('Booking added to your account')});
document.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.id==='lookupTicket')lookup()});


db.auth.onAuthStateChange((event,session)=>{syncAccount(session?.user||null);render();if(['SIGNED_IN','SIGNED_OUT','USER_UPDATED'].includes(event))setTimeout(()=>loadCloud(),0)});
let customerRefreshTimer=null;
function scheduleCustomerRefresh(){clearTimeout(customerRefreshTimer);customerRefreshTimer=setTimeout(()=>{if($('#modalRoot').innerHTML){scheduleCustomerRefresh();return}loadCloud()},300)}
if(!isProfilePage)db.channel('barberz-live-customer').on('postgres_changes',{event:'*',schema:'public',table:'chairs'},scheduleCustomerRefresh).on('postgres_changes',{event:'*',schema:'public',table:'services'},scheduleCustomerRefresh).on('postgres_changes',{event:'*',schema:'public',table:'appointments'},scheduleCustomerRefresh).on('postgres_changes',{event:'*',schema:'public',table:'shops'},scheduleCustomerRefresh).subscribe();
if(!isProfilePage){guestBooking?.listen(db,render);bindCustomerMenu();window.addEventListener('focus',()=>void refreshFrontPrefs(true));document.addEventListener('visibilitychange',()=>{if(!document.hidden)void refreshFrontPrefs(true)});document.addEventListener('toggle',e=>{if(e.target.id==='bzFrontQueue')frontQueueOpen=e.target.open;if(e.target.id==='findBooking')frontLookupOpen=e.target.open;},true);window.addEventListener('storage',e=>{if(e.key===accountReminderKey||e.key===null)void loadCloud();});}
if(!isProfilePage){
 let checkingChairBreaks=false;
 async function refreshChairBreaks(){
  if(checkingChairBreaks||cloudLoading||document.hidden||$('#modalRoot')?.innerHTML||!frontPrefs.show_queue)return;
  checkingChairBreaks=true;
  try{
   const current=await window.BZBreakChoice?.list(db);
   if(!current||document.hidden||$('#modalRoot')?.innerHTML)return;
   if(current.some(b=>{const chair=state.chairs.find(c=>c.id===b.chair_id);return chair&&chair.shift!==b.shift_state;}))scheduleCustomerRefresh();
  }finally{checkingChairBreaks=false}
 }
 setInterval(()=>void refreshChairBreaks(),30000);
 // A serving customer can run late without generating a database event.
 const catchUp=()=>{if(!document.hidden&&!cloudLoading&&!activeLookupVisible&&!$('#modalRoot')?.innerHTML)void loadCloud();};
 setInterval(()=>{if(state.bookings.some(b=>b.status==='waiting'))catchUp();},60000);
 window.addEventListener('online',catchUp);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden){void refreshChairBreaks();catchUp();}});
}
document.addEventListener('click',e=>{if(e.target.closest('[data-bz-retry]'))void loadCloud();});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&$('#modalRoot')?.firstElementChild&&!document.querySelector('dialog[open]')){e.preventDefault();closeModal();}});
function handleCustomerRoute(){if(isProfilePage)return;refQuery='';render();window.scrollTo({top:0,behavior:'instant'});}
window.addEventListener('hashchange',handleCustomerRoute);
window.addEventListener('popstate',handleCustomerRoute);
const initialCustomerLoad=async()=>{await loadCloud();if(!isProfilePage&&location.hash==="#yourActiveBookings")scrollToActiveBookings();};
(window.BarberzPageLoading?.initial(initialCustomerLoad)??initialCustomerLoad());
})();

},{once:true});
