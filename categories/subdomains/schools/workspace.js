
'use strict';
const $=id=>document.getElementById(id);
const escapeText=value=>String(value??'').replace(/[&<>"']/g,k=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[k]);
const cfg=window.SCHOOLS_PILOT??{};
let host='', key='';
try{const u=new URL(cfg.url);if(u.protocol==='https:'&&u.origin===cfg.url&&/^[a-z0-9]+\.supabase\.co$/.test(u.hostname)&&/^sb_publishable_[A-Za-z0-9_-]+$/.test(cfg.key)){host=u.origin;key=cfg.key}}catch{}
const tabSession=typeof schoolsTabSession==='function'?schoolsTabSession(window,cfg.sessionOrigin,host):{save(){},restore(){return null},clear(){}};
const core={school_branches:'id,name',school_classes:'id,branch_id,name,academic_year,room_number',school_students:'id,class_id,user_id,student_number,display_name',school_admissions:'id,branch_id,applicant_name,stage,created_at',school_attendance:'student_id,day,status'};
const state={token:'',account:null,school:null,schools:[],members:[],screen:'Overview',cache:{},page:{},epoch:0,timer:null,pending:false,mfaToken:'',platform:false,date:new Date().toISOString().slice(0,10),requests:new Map(),directoryQueries:{},platformScope:null,features:null,featureLoad:null,teacherAccess:null,teacherAccessLoad:null,teacherAccessReady:null,documentArchived:false,timetableView:'published',learningView:'assignments'};
let requestEpoch=0;let reportCleanup=null;
let branchTools=null, branchRows=[], branchSequence=0; state.branch=null;
const pickerState={sequence:0,timer:null,offset:0,more:false,rows:[]};
let platformRequestCount=null, platformCountSequence=0, platformCountTimer=null, platformCountRunning=false;
function releaseReports(){if(typeof reportCleanup==='function')reportCleanup();reportCleanup=null;}
const screen=$('screen');
const triedResultProof=new Set();
const scannedResultToken=()=>/^#result-proof=([0-9a-f]{64})$/.exec(window.location?.hash??'')?.[1]??null;

// A browser tab remembers only navigation, never private records, drafts or tokens.
const panelPreference='schools:tab-panel:v1';
function readPanelPreference(account){
 try{
  const p=JSON.parse(window.sessionStorage?.getItem(panelPreference)??'null');
  if(!p||typeof account!=='string'||p.account!==account||typeof p.school!=='string'||p.school.length>80||
    typeof p.panel!=='string'||p.panel.length>60)return null;
  return {school:p.school,panel:p.panel,branch:uuid(p.branch)?p.branch:null,
   learning:p.learning==='quizzes'?'quizzes':'assignments'};
 }catch{return null;}
}
function rememberPanel(){
 const account=state.account?.id,school=state.school?.id;
 if(!account||!school||!state.token)return;
 const panel=state.screen==='Student details'?'Students':state.screen;
 try{window.sessionStorage?.setItem(panelPreference,JSON.stringify({account,school,panel,
  branch:branchManager()&&uuid(state.branch?.id)?state.branch.id:null,learning:state.learningView}));}catch{}
}
function forgetPanel(){try{window.sessionStorage?.removeItem(panelPreference);}catch{}}

function clear(el){el.replaceChildren();el.hidden=true;}
function authMessage(text){$('auth-message').textContent=text}
function finishOpening(signedIn){const opening=$('session-opening');if(opening)opening.hidden=true;$('gate').hidden=signedIn;}
function renderError(text){screen.innerHTML=title(state.screen,'')+'<div class="note warn" role="alert">'+escapeText(text)+'</div><button class="quiet" type="button" data-refresh>Try again</button>'}
function statusText(node,msg){node.textContent=msg;}
const ONLINE_IDLE_MS=24*60*60*1000, REFRESH_MARGIN_MS=30*1000;
let authSession=null, refreshRun=null;
const tokenHistory=new Set();
function claims(token){
 try{
  const fragment=token.split('.')[1].replace(/-/g,'+').replace(/_/g,'/');
  return JSON.parse(atob(fragment));
 }catch{return null;}
}
function expiryAt(session){
 const now=Date.now(),lifetime=Number(session.expires_in),end=Number(session.expires_at)*1000, jwt=Number(claims(session.access_token)?.exp)*1000;
 return Math.min(Number.isFinite(end)&&end>0?end:Infinity,Number.isFinite(jwt)&&jwt>0?jwt:Infinity,
  lifetime>0&&Number.isFinite(lifetime)?now+lifetime*1000:now+60*60*1000);
}
function ownsSessionToken(token){return !!token&&(token===state.token||tokenHistory.has(token));}
function noteOnline(session=authSession){
 if(!session||session!==authSession)return;
 session.lastOnline=Date.now();
 if(session.verified&&!session.family)tabSession.save(session);
}
function scheduleSessionRefresh(retry=false){
 clearTimeout(state.timer);const session=authSession;if(!session)return;
 const now=Date.now(),idle=session.familyEligible?Infinity:session.lastOnline+ONLINE_IDLE_MS-now;
 const wait=session.refresh_token?Math.max(1000,retry?30000:session.expiresAt-now-REFRESH_MARGIN_MS):Math.max(1000,session.expiresAt-now);
 state.timer=setTimeout(()=>{if(authSession!==session)return;if($('screen').hidden&&session.verified){void resumeWorkspaceConnection();return;}void refreshWorkspaceSession().catch(()=>{});},Math.max(0,Math.min(wait,idle)));
}
function expiry(session,restored=false){
 const lastOnline=restored?session.lastOnline:Date.now();
 authSession={access_token:session.access_token,refresh_token:typeof session.refresh_token==='string'?session.refresh_token:'',
  expiresAt:restored?session.expiresAt:expiryAt(session),lastOnline,verified:restored,family:restored&&session.family===true,familyEligible:restored&&(session.family===true||session.familyEligible===true),familyId:restored?session.familyId:null};
 tokenHistory.clear();
 scheduleSessionRefresh();
}
async function refreshWorkspaceSession(force=false){
 const session=authSession;if(!session)return state.token;
 const now=Date.now();
 if(session.family&&tabSession.readFamily?.()?.familyId!==session.familyId){
  resetSession('This Schools session was signed out in another tab.',false);throw new ApiError(401,'family_session_removed');
 }
 if(!session.familyEligible&&now-session.lastOnline>=ONLINE_IDLE_MS){resetSession('Schools was offline for 24 hours. Sign in again.');throw new ApiError(401,'session_expired');}
 if(!force&&session.expiresAt-now>REFRESH_MARGIN_MS)return session.access_token;
 if(!session.refresh_token){
  if(session.expiresAt>now)return session.access_token;
  resetSession('Session expired. Sign in again.');throw new ApiError(401,'session_expired');
 }
 if(refreshRun?.session===session)return refreshRun.promise;
 const attempt=requestEpoch;
 const run={session,promise:null};refreshRun=run;
 const rotate=async()=>{
  try{
   if(authSession!==session||attempt!==requestEpoch)throw new ApiError(401,'session_changed');
   if(session.family){
    const shared=tabSession.readFamily?.(),before=claims(session.access_token),candidate=claims(shared?.access_token);
    if(!shared||shared.familyId!==session.familyId||candidate?.sub!==before?.sub||candidate?.session_id!==before?.session_id||candidate?.aal!==before?.aal)
     throw new ApiError(401,'family_session_removed');
    if(shared.refresh_token!==session.refresh_token){
     tokenHistory.add(session.access_token);
     state.token=session.access_token=shared.access_token;session.refresh_token=shared.refresh_token;session.expiresAt=shared.expiresAt;
     session.lastOnline=shared.lastOnline;
     if(session.expiresAt-Date.now()>REFRESH_MARGIN_MS){await verifyFamilyEligibility(session,attempt);scheduleSessionRefresh();return state.token;}
    }
   }
   const previousRefresh=session.refresh_token;
   const result=await apiRaw('/auth/v1/token?grant_type=refresh_token',{method:'POST',token:'',body:{refresh_token:session.refresh_token}});
   if(authSession!==session||attempt!==requestEpoch)throw new ApiError(401,'session_changed');
   const previous=claims(session.access_token),next=claims(result?.access_token);
   if(!previous||!next||!previous.sub||!previous.session_id||previous.sub!==next.sub||previous.session_id!==next.session_id
    ||previous.aal!==next.aal||!['aal1','aal2'].includes(next.aal)||typeof result.refresh_token!=='string'||!result.refresh_token
    ||expiryAt(result)<=Date.now())throw new ApiError(401,'refresh_identity_changed');
   tokenHistory.add(session.access_token);if(tokenHistory.size>72)tokenHistory.delete(tokenHistory.values().next().value);
   state.token=session.access_token=result.access_token;session.refresh_token=result.refresh_token;session.expiresAt=expiryAt(result);
   noteOnline(session);
   if(session.family){
    if(!tabSession.saveFamily?.(session,previousRefresh))throw new ApiError(401,'family_session_removed');
   }
   if(session.familyEligible)await verifyFamilyEligibility(session,attempt);
   scheduleSessionRefresh();return state.token;
  }catch(error){
   if(authSession===session&&attempt===requestEpoch){
    if(error.code==='family_session_removed')resetSession('This Schools session was signed out in another tab.',false);
    else if(error.code==='family_role_changed')resetSession('Your Schools access changed. Sign in again.');
    else if(error.code==='refresh_identity_changed'||[400,401,403].includes(error.status)&&error.code!=='over_request_rate_limit')
     resetSession('Session expired or was revoked. Sign in again.');
    else scheduleSessionRefresh(true);
   }
   throw error;
  }finally{if(refreshRun===run)refreshRun=null;}
 };
 run.promise=session.family&&tabSession.familyLock?tabSession.familyLock(rotate):rotate();
 return run.promise;
}
function resetSession(reason='',clearRemembered=true){
 forgetPanel();wipeHeaderPhoto();stopSchoolPendingBadges();
 if(clearRemembered&&authSession?.family)tabSession.clearFamily?.(authSession.familyId);
 $('school-onboarding-invites')?.remove?.();
 $('student-login-notice')?.remove?.();
 tabSession.clear();authSession=null;refreshRun=null;tokenHistory.clear();stopPlatformRequests();closeSchoolPicker();clearBranchScope();
 releaseReports();$('platform-plan-picker')?.close();state.features=null;state.featureLoad=null;state.teacherAccess=null;state.teacherAccessLoad=null;state.teacherAccessReady=null;state.teacherActions=null;state.teacherActionsLoad=null;requestEpoch++;state.epoch++;clearTimeout(state.timer);state.token='';state.mfaToken='';state.account=null;state.school=null;state.schools=[];state.members=[];state.screen='Overview';state.cache={};state.page={};state.platform=false;state.pending=false;state.requests.clear();state.directoryQueries={};state.platformScope=null;state.studentDetail=null;state.documentArchived=false;state.learningView='assignments';
 if($('mfa').open)$('mfa').close();$('code').value='';$('mfa-message').textContent='';if($('mfa-setup').open)$('mfa-setup').close();$('set-authenticator').hidden=true;
 $('login').reset();if(host)$('login').querySelector('button[type=submit]').disabled=false;$('password').value='';finishOpening(false);clear(screen);$('sidebar').hidden=true;$('open-nav').hidden=true;$('signout').hidden=true;$('my-profile').hidden=true;if($('mobile-account'))$('mobile-account').hidden=true;renderSchoolPickerTrigger();drawer(false);authMessage(reason);
}
class ApiError extends Error{constructor(status,code,serverMessage){super('Request failed');this.status=status;this.code=code;this.serverMessage=serverMessage}}
async function apiRaw(route,{method='GET',body,token=state.token,timeoutMs=10000,signal}={}){
 if(!host)throw new ApiError(0,'not_configured');
 const headers={apikey:key};
 if(token)headers.Authorization='Bearer '+token;
 if(body!==undefined)headers['Content-Type']='application/json';
 const limit=AbortSignal.timeout(timeoutMs);
 const abort=signal&&typeof AbortSignal.any==='function'?AbortSignal.any([signal,limit]):limit;
 const res=await fetch(host+route,{method,headers,body:body===undefined?undefined:JSON.stringify(body),cache:'no-store',credentials:'omit',redirect:'error',signal:abort});
 if(!res.ok){let error;try{error=await res.json()}catch{}throw new ApiError(res.status,error?.code,error?.message)}
 if(res.status===204)return null;
 const text=await res.text();
 return text?JSON.parse(text):null;
}
async function api(route,options={}){
 const token=Object.hasOwn(options,'token')?options.token:state.token;
 if(!ownsSessionToken(token)||route.startsWith('/auth/v1/logout'))return apiRaw(route,{...options,token});
 const session=authSession,attempt=requestEpoch,method=options.method??'GET';
 const obtain=async()=>{
  try{return await refreshWorkspaceSession();}
  catch(error){if(session===authSession&&session?.expiresAt>Date.now()&&!error.status)return session.access_token;throw error;}
 };
 let current=await obtain();
 if(session!==authSession||attempt!==requestEpoch||!current)throw new ApiError(401,'session_changed');
 try{
  const value=await apiRaw(route,{...options,token:current});if(session===authSession&&attempt===requestEpoch)noteOnline(session);return value;
 }catch(error){
  if(error.status!==401||session!==authSession||attempt!==requestEpoch)throw error;
  if(!session?.refresh_token)throw error;
  // A 401 can mean the server expired the JWT early. Never replay writes.
  current=await refreshWorkspaceSession(true);
  if(session!==authSession||attempt!==requestEpoch||method!=='GET')throw new ApiError(409,'session_retry');
  const value=await apiRaw(route,{...options,token:current});if(session===authSession&&attempt===requestEpoch)noteOnline(session);return value;
 }
}
function workspaceFetch(input,options={}){
 return workspaceFetchFor(authSession,input,options);
}
async function workspaceFetchFor(session,input,options={}){
 const attempt=requestEpoch;
 const target=new URL(input,host);
 if(!session||session!==authSession||target.origin!==host)throw new ApiError(401,'session_changed');
 const access=await refreshWorkspaceSession();
 if(session!==authSession||attempt!==requestEpoch||!access||options.signal?.aborted)throw new ApiError(401,'session_changed');
 const headers=new Headers(options.headers);headers.set('Authorization','Bearer '+access);
 const response=await fetch(input,{...options,headers});
 if(response.ok&&session===authSession&&attempt===requestEpoch)noteOnline(session);
 return response;
}
function sessionTokenProvider(){
 const session=authSession,attempt=requestEpoch;
 return async()=>{
  if(!session||session!==authSession||attempt!==requestEpoch)throw new ApiError(401,'session_changed');
  const token=await refreshWorkspaceSession();
  if(session!==authSession||attempt!==requestEpoch||!token)throw new ApiError(401,'session_changed');
  return token;
 };
}
const staffRoleChoices=['receptionist','accountant','hr_manager','teacher','librarian','transport_manager','driver','exam_officer','support_staff','nurse'];
function nameError(error){
 if(['P0021','P0022','P0023'].includes(error.code))return error.serverMessage||'This membership cannot be changed safely. Refresh and try again.';
 if(error.code==='session_retry')return 'Your session was renewed. Try the action again.';
 if(error.status===0)return 'The workspace service is not configured.';
 if(error.status===401)return 'Your credentials or session could not be verified. Please sign in again.';
 if(error.status===403||error.code==='42501')return 'Your account does not have permission for this action.';
 if(error.status===404||error.code==='PGRST202')return 'This feature is not available on the connected backend.';
 if(error.code==='P0004')return 'Assign only one teacher to each class and subject in Timetable settings.';
 if(error.code==='P0005')return 'Choose an available room in this branch.';
 if(error.code==='P0007')return error.serverMessage||'Check the period time, teacher and room for conflicts.';
 if(error.code==='40001')return error.serverMessage||'The saved timetable changed. Reload and review it again.';
 if(error.code==='P0006')return error.serverMessage||'Check the month and any active rolling timetable.';
 if(error.code==='P0003')return 'That break overlaps a scheduled period, or the chosen period overlaps a branch break. Choose a different time.';
 if(error.code==='P0014')return error.serverMessage||'The class could not be promoted.';
 if(error.code==='P0016')return error.serverMessage||'Link this teacher to the class subject in Teachers before scheduling.';
 if(error.code==='P0015')return error.serverMessage||'This subject already has a teacher in this class. Remove the old subject link first.';
 if(error.code==='23505'&&error.serverMessage?.includes('schools_one_teacher_per_subject'))return 'This subject already has a teacher in this class. Remove the old subject link first.';
 if(error.code==='P0013')return 'This subject has published timetable periods, assignments or exams. No records were deleted.';
 if(error.code==='23P01')return 'A timetable conflict appeared after this draft. Refresh the timetable and generate a new draft.';
 if(error.status===409||error.code==='23505')return 'That record already exists or changed while you were working.';
 if(error.status===429)return 'Too many attempts. Please wait before trying again.';
 if(error.code==='22023'||error.code==='23514'||error.status===400)return 'The details could not be accepted. Review the fields or refresh and try again.';
 return 'The request could not be completed. Check your connection and try again.';
}
const actionsWithBadgeChanges=new Set(['schools_review_student_leave','schools_request_student_leave','schools_request_student_leave_range','schools_request_guardian_leave_range','schools_review_public_admission','schools_review_public_admissions','schools_public_admissions_action','schools_admission_update','schools_student_login_review','schools_decide_student_login_request','schools_recruitment','schools_acknowledge_payroll_credit']);
const rpc=async(name,body)=>{
 const response=await api('/rest/v1/rpc/'+name,{method:'POST',body});
 if(actionsWithBadgeChanges.has(name))schoolBadgeClock?.requestRefresh('change');
 return response;
};
function records(table,columns,{school=state.school?.id,filters={},limit=50,offset=0,order,allBranches=false,assignmentView=null}={}){
 const q=new URLSearchParams({select:columns,limit:String(limit),offset:String(offset)});
 if(school)q.set('school_id','eq.'+school);
 for(const [k,v] of Object.entries(filters))q.set(k,'eq.'+v);
 if(table==='school_assignments'&&assignmentView)q.set('submission_type',assignmentView==='quizzes'?'eq.quiz':'neq.quiz');
 if(order)q.set('order',order);
 if(!allBranches&&state.branch&&school===state.branch.schoolId)branchTools?.branchQuery(table,q,state.branch.id);
 return api('/rest/v1/'+table+'?'+q);
}
function subjectClassFilter(){
 const f=state.subjectClassFilter;
 return f?.school===state.school?.id&&f.branch===(state.branch?.id??null)&&uuid(f.classId)?f.classId:null;
}
const controller=()=>state.epoch;
function still(old){return old===state.epoch&&!!state.token;}
async function submitLogin(e){
 e.preventDefault();if(state.pending)return;
 const login=$('login'),submit=login.querySelector('button[type=submit]'), attempt=++requestEpoch;
 state.pending=true;submit.disabled=true;authMessage('Checking your account…');
 try{
 const session=await api('/auth/v1/token?grant_type=password',{method:'POST',token:'',body:{email:$('email').value.trim(),password:$('password').value}});
 if(attempt!==requestEpoch)return;
 if(typeof session?.access_token!=='string')throw Error();
 const verified=(session.user?.factors??[]).filter(f=>f.status==='verified'&&f.factor_type==='totp');
 if(verified.length){state.mfaToken=session.access_token;$('factor').innerHTML=verified.map(f=>option(f.id,f.friendly_name||'Authenticator')).join('');authMessage('Complete the authenticator check.');$('mfa').showModal();return}
 await startSession(session,attempt);
 }catch(error){if(attempt===requestEpoch)authMessage(error.status===400||error.status===401?'Sign-in failed. Check your account details and try again.':nameError(error))}
 finally{$('password').value='';submit.disabled=false;if(attempt===requestEpoch)state.pending=false;}
}
async function revoke(token){if(token)try{await api('/auth/v1/logout?scope=local',{method:'POST',token})}catch{}}
function closeMfa(){const token=state.mfaToken;if(!token)return;state.mfaToken='';requestEpoch++;state.pending=false;$('code').value='';$('mfa-message').textContent='';authMessage('Authenticator check cancelled.');void revoke(token)}
async function submitMfa(e){
 e.preventDefault();if(!state.mfaToken||state.pending)return;const submit=$('mfa-form').querySelector('button[type=submit]');state.pending=true;submit.disabled=true;
 const token=state.mfaToken, factor=encodeURIComponent($('factor').value),attempt=requestEpoch;
 $('mfa-message').textContent='Checking your code…';
 try{
 const challenge=await api('/auth/v1/factors/'+factor+'/challenge',{method:'POST',token,body:{}});
 if(attempt!==requestEpoch)return;
 if(!challenge?.id)throw Error();
 const result=await api('/auth/v1/factors/'+factor+'/verify',{method:'POST',token,body:{challenge_id:challenge.id,code:$('code').value.trim()}});
 if(attempt!==requestEpoch)return;
 if(typeof result?.access_token!=='string')throw Error();
 state.mfaToken='';$('mfa').close();await startSession(result,attempt);
 }catch(error){if(attempt===requestEpoch)$('mfa-message').textContent=error.status===400||error.status===401?'Code not accepted. Try a current code.':nameError(error)}
 finally{$('code').value='';submit.disabled=false;if(attempt===requestEpoch)state.pending=false;}
}
function paintPlatformCount(){
 const badge=$('nav').querySelector('[data-platform-request-count]');
 if(!badge)return;
 const count=state.platform?platformRequestCount:null;
 badge.hidden=count===null||count===0;
 badge.textContent=count===null?'':count>99?'99+':String(count);
 badge.setAttribute('aria-label',count===null?'':count+' pending '+(count===1?'request':'requests'));
 paintSchoolGroupDots();
}
function stopPlatformRequests(){
 if(platformCountTimer!==null)window.clearInterval?.(platformCountTimer);
 platformCountTimer=null;platformCountRunning=false;platformRequestCount=null;platformCountSequence++;
 paintPlatformCount();
}
async function refreshPlatformRequests(force=false){
 if(!state.token||!state.platform||(document.hidden&&!force)||(platformCountRunning&&!force))return;
 const token=state.token,seq=++platformCountSequence;
 platformCountRunning=true;
 try{
  const value=await rpc('schools_admin_request_counts',{});
  if(seq!==platformCountSequence||!ownsSessionToken(token)||!state.platform)return;
  platformRequestCount=Number.isSafeInteger(value?.total)&&value.total>=0?value.total:null;
 }catch(error){
  if(seq!==platformCountSequence||!ownsSessionToken(token))return;
  platformRequestCount=null;
  if(error.status===403||error.code==='42501'){
   state.platform=false;state.platformScope=null;stopPlatformRequests();closeSchoolPicker();renderSchoolPickerTrigger();
   $('tenant').innerHTML=state.schools.map(s=>option(s.id,s.name)).join('');
   $('tenant').disabled=state.schools.length<2;
   if(state.school?.id==='_platform'){
    $('platform-plan-picker')?.close();
    if(state.schools.length)switchTenant((state.schools.find(x=>x.gate?.access_allowed===true)??state.schools[0]).id);
    else{state.school=null;state.cache={};state.epoch++;renderNav();screen.innerHTML=title('Platform access unavailable','Your account no longer has access to the platform workspace.');}
   }
   return;
  }
 }finally{
  if(seq===platformCountSequence){platformCountRunning=false;paintPlatformCount();}
 }
}
function startPlatformRequests(){
 stopPlatformRequests();
 if(!state.platform)return;
 void refreshPlatformRequests(true);
 if(typeof window.setInterval==='function')platformCountTimer=window.setInterval(()=>void refreshPlatformRequests(),30000);
}
async function verifyFamilyEligibility(session,attempt){
 const eligible=await apiRaw('/rest/v1/rpc/schools_can_remember_family_session',{method:'POST',body:{},token:session.access_token});
 if(session!==authSession||attempt!==requestEpoch)throw new ApiError(401,'session_changed');
 if(eligible!==true)throw new ApiError(409,'family_role_changed');
 return true;
}
async function startSession(session,attempt,restored=false){
 if(!restored)tabSession.clearFamily?.();
 state.token=session.access_token;expiry(session,restored);const openingSession=authSession;
 try{
 const user=await api('/auth/v1/user');
 if(attempt!==requestEpoch)return;
 state.account=user;
 $('set-authenticator').hidden=(user.factors??[]).some(f=>f.factor_type==='totp'&&f.status==='verified');
 const [gate,members,platform]=await Promise.all([
 rpc('schools_membership_gate',{}),
 records('school_memberships','school_id,role,active',{school:null,filters:{active:'true',user_id:user.id},limit:300}),
 api('/rest/v1/rpc/schools_platform_schools?p_limit=1&p_offset=0').catch(()=>null)
 ]);
 if(attempt!==requestEpoch)return;
 if(!Array.isArray(gate))throw new ApiError(502);
 const hasOnlyFamily=Array.isArray(members)&&members.length>0&&members.every(m=>m.role==='student'||m.role==='parent')&&!Array.isArray(platform);
 if(openingSession.familyEligible){
  if(!hasOnlyFamily)throw new ApiError(409,'family_role_changed');
  await verifyFamilyEligibility(openingSession,attempt);
 }else if(hasOnlyFamily&&openingSession.refresh_token){
  let eligible=false;
  try{eligible=await verifyFamilyEligibility(openingSession,attempt);}catch{}
  if(attempt!==requestEpoch||authSession!==openingSession)return;
  const sessionId=claims(openingSession.access_token)?.session_id;
  if(eligible){
   openingSession.familyEligible=true;
   if(sessionId&&tabSession.familyAvailable?.()){openingSession.familyId=sessionId;openingSession.family=tabSession.saveFamily?.(openingSession)===true;}
   scheduleSessionRefresh();
  }
 }
 if(attempt!==requestEpoch||authSession!==openingSession)return;
 state.members=Array.isArray(members)?members:[];
 state.schools=gate.map(row=>({id:row.school_id,name:row.school_name,gate:row}));
 state.platform=Array.isArray(platform);startPlatformRequests();
 openingSession.verified=true;noteOnline(openingSession);
 finishOpening(true);screen.hidden=false;$('signout').hidden=false;
 $('sidebar').hidden=false;$('open-nav').hidden=false;
 $('tenant').innerHTML=state.schools.map(s=>option(s.id,s.name)).join('')+(state.platform?option('_platform','Platform administration'):'');
 $('tenant').disabled=state.schools.length+(state.platform?1:0)<2;
 renderSchoolPickerTrigger();
 const stored=restored?readPanelPreference(user.id):null;
 const previous=stored&&((stored.school==='_platform'&&state.platform)||state.schools.some(x=>x.id===stored.school&&x.gate.access_allowed===true))?stored:null;
 if(previous)await switchTenant(previous.school,previous);
 else if(state.schools.length) switchTenant((state.schools.find(x=>x.gate.access_allowed===true)??state.schools[0]).id);
 else if(state.platform)switchTenant('_platform');
 else{renderNav();screen.innerHTML=title('No school access yet','Your sign-in worked. If your school invited you, accept the invitation when it appears.');}
 void showOnboardingInvites(attempt);
 void showBlockedStudentNotice(attempt);
 }catch(error){if(attempt===requestEpoch){
  if(restored&&authSession===openingSession&&(error.status===undefined||error.status===429||error.status>=500)){
   scheduleSessionRefresh(true);const opening=$('session-opening')?.querySelector('[role=status]');if(opening)opening.textContent='Schools is reconnecting to restore your session…';
  }else{const token=state.token;resetSession(error.code==='family_role_changed'?'Your Schools access changed. Sign in again.':nameError(error));void revoke(token);}
 }}
}
async function showOnboardingInvites(attempt){
 const account=state.account?.id, token=state.token;
 const active=()=>attempt===requestEpoch&&state.account?.id===account&&ownsSessionToken(token)&&!!token;
 try{
  const items=await api('/rest/v1/rpc/schools_my_onboarding_invites',{method:'POST',body:{},token});
  if(!active()||!Array.isArray(items)||!items.length)return;
  const ui=await import('./school-staff-invites.mjs?v=2');if(!active())return;
  $('school-onboarding-invites')?.remove?.();
  const card=document.createElement('section');card.id='school-onboarding-invites';screen.before(card);
  ui.mountPendingStaffInvites(card,{items,active,accept:p_invite_id=>api('/rest/v1/rpc/schools_accept_onboarding_invite',{method:'POST',body:{p_invite_id},token}),refresh:async preferred=>{
   const [gate,members]=await Promise.all([api('/rest/v1/rpc/schools_membership_gate',{method:'POST',body:{},token}),records('school_memberships','school_id,role,active',{school:null,filters:{active:'true',user_id:account},limit:300})]);
   if(!active())return;
   if(!Array.isArray(gate)||!Array.isArray(members)||!gate.some(row=>row.school_id===preferred))throw Error('Schedule refresh not ready');
   state.members=members;state.schools=gate.map(row=>({id:row.school_id,name:row.school_name,gate:row}));
   $('tenant').innerHTML=state.schools.map(s=>option(s.id,s.name)).join('')+(state.platform?option('_platform','Platform administration'):'');
   $('tenant').disabled=state.schools.length+(state.platform?1:0)<2;renderSchoolPickerTrigger();switchTenant(preferred);
  }});
 }catch{ /* Invitation lookup must not block ordinary sign-in. */ }
}
async function showBlockedStudentNotice(attempt){
 const account=state.account?.id,token=state.token;
 const current=()=>attempt===requestEpoch&&state.account?.id===account&&ownsSessionToken(token)&&!!token;
 const fetchRequests=(values={})=>api('/rest/v1/rpc/schools_my_student_access_requests',{method:'POST',body:values,token});
 try{
  const rows=await fetchRequests();if(!current()||!Array.isArray(rows)||!rows.length)return;
  const {mountBlockedStudentRequests}=await import('./school-student-login-requests.mjs?v=1');if(!current())return;
  $('student-login-notice')?.remove?.();
  const card=document.createElement('section');card.id='student-login-notice';card.className='card student-login-notice';screen.before(card);
  if(!state.schools.length&&!state.platform)screen.hidden=true;
  mountBlockedStudentRequests(card,{rows,current:()=>current()&&card.isConnected,errorText:nameError,
   submit:school=>{if(!current()||!uuid(school))throw new ApiError(403);return fetchRequests({p_school_id:school,p_submit:true});},
   checkAccess:async school=>{
    if(!current()||!uuid(school))throw new ApiError(403);
    const [blocked,gate,members]=await Promise.all([
     fetchRequests(),
     api('/rest/v1/rpc/schools_membership_gate',{method:'POST',body:{},token}),
     records('school_memberships','school_id,role,active',{school:null,filters:{active:'true',user_id:account},limit:300})
    ]);
    if(!current())return;
    if(!Array.isArray(blocked)||!Array.isArray(gate)||!Array.isArray(members))throw new ApiError(502);
    if(!members.some(m=>m.school_id===school&&m.role==='student'&&m.active))return blocked;
    state.members=members;
    state.schools=gate.map(row=>({id:row.school_id,name:row.school_name,gate:row}));
    $('tenant').innerHTML=state.schools.map(s=>option(s.id,s.name)).join('')+(state.platform?option('_platform','Platform administration'):'');
    $('tenant').disabled=state.schools.length+(state.platform?1:0)<2;renderSchoolPickerTrigger();
    card.remove();screen.hidden=false;if(state.schools.some(x=>x.id===school))switchTenant(school);
    if(blocked.length)void showBlockedStudentNotice(attempt);
    return true;
   }});
 }catch{/* A lookup failure must not open a blocked dashboard or prevent ordinary sign-in. */}
}
const schoolPickerSize=25;
function inPlatform(){return state.platform&&state.school?.id==='_platform'}
function renderSchoolPickerTrigger(){
 const trigger=$('choose-school');if(!trigger)return;
 trigger.hidden=!state.token||!(state.platform||state.schools.length>0);
 const selected=inPlatform()?state.platformScope:state.school;
 trigger.textContent=selected?.name??'Choose school';
 trigger.title=selected?.name??'Choose school';
 trigger.setAttribute('aria-label',selected?.name?'Choose school. Selected: '+selected.name:'Choose school');
}
function setPlatformSchool(choice,reopen=true){
 if(!inPlatform())return;
 if(choice&&!uuid(choice.id))return;
 $('platform-plan-picker')?.close();state.platformScope=choice;
 renderSchoolPickerTrigger();
 if(reopen&&['School access','School controls','Membership plans','Requests','Audit history'].includes(state.screen))void openPage(state.screen);
}
function closeSchoolPicker(){
 clearTimeout(pickerState.timer);pickerState.sequence++;pickerState.rows=[];pickerState.more=false;
 if($('school-picker')?.open)$('school-picker').close();
}
function openSchoolPicker(){
 const dialog=$('school-picker');
 if(!state.token||!(state.platform||state.schools.length)||dialog.open)return;
 $('school-picker-label').textContent=state.platform?'Search by school name or slug':'Search by school name';
 $('school-picker-query').value='';dialog.showModal();$('school-picker-query').focus();
 pickerState.offset=0;void loadSchoolPicker();
}
async function loadSchoolPicker(){
 const dialog=$('school-picker'), seq=++pickerState.sequence, token=state.token, platform=state.platform;
 if(!dialog.open||!token)return;
 const current=()=>seq===pickerState.sequence&&token===state.token&&platform===state.platform&&dialog.open;
 const search=$('school-picker-query').value.trim().slice(0,80), offset=pickerState.offset;
 const status=$('school-picker-status'), rows=$('school-picker-rows'), next=$('school-picker-next'), prev=$('school-picker-prev');
 pickerState.rows=[];pickerState.more=false;status.textContent='Searching schools…';rows.innerHTML='';next.hidden=prev.hidden=true;
 try{
  const allowed=platform?await rpc('schools_platform_school_picker',{p_query:search,p_limit:schoolPickerSize+1,p_offset:offset}):
   state.schools.filter(s=>!search||[s.name,s.slug].some(value=>String(value??'').toLowerCase().includes(search.toLowerCase()))).slice(offset,offset+schoolPickerSize+1);
  if(!current())return;
  if(!Array.isArray(allowed))throw new ApiError(502);
  pickerState.more=allowed.length>schoolPickerSize;pickerState.rows=allowed.slice(0,schoolPickerSize);
  const selected=platform?state.platformScope?.id:state.school?.id;
  const clear=platform&&inPlatform()?'<button type="button" class="quiet school-picker-option" data-school-picker-clear>All schools · clear selection</button>':'';
  rows.innerHTML=clear+pickerState.rows.map((row,i)=>'<button type="button" class="quiet school-picker-option" data-school-picker-index="'+i+'"><strong>'+escapeText(row.name)+'</strong><span>'+escapeText([row.slug,row.status,row.id===selected?'Selected':null].filter(Boolean).join(' · '))+'</span></button>').join('');
  status.textContent=pickerState.rows.length?'Showing '+(offset+1)+'–'+(offset+pickerState.rows.length)+' schools.':'No schools match your search.';
  prev.hidden=offset===0;next.hidden=!pickerState.more;
 }catch(error){if(current())status.textContent=nameError(error);}
}
function selectSchoolFromPicker(index){
 if(!$('school-picker').open)return;
 const row=pickerState.rows[index];if(!row)return;
 closeSchoolPicker();
 if(state.platform){
  if(inPlatform())setPlatformSchool(row);
  else{state.platformScope=row;switchTenant('_platform');}
 }else if(state.schools.some(s=>s.id===row.id))switchTenant(row.id);
}
function drawer(open){$('sidebar').classList.toggle('open',open);$('open-nav').setAttribute('aria-expanded',String(open));if(open)$('close-nav').focus()}
const short=(s)=>String(s??'').replace(/_/g,' ').replace(/\b\w/g,c=>c.toUpperCase());
function title(heading,description){return '<header class="head"><div class="eyebrow">'+escapeText(state.school?.name??'Schools workspace')+'</div><h1>'+escapeText(heading)+'</h1>'+(description?'<p>'+escapeText(description)+'</p>':'')+'</header>'}
function option(value,label){return '<option value="'+escapeText(value)+'">'+escapeText(label)+'</option>'}
const empty=msg=>'<p class="empty">'+escapeText(msg)+'</p>';
const status=val=>'<span class="badge">'+escapeText(short(val))+'</span>';
const table=(cols,rows)=>'<div class="scroll"><table class="table"><thead><tr>'+cols.map(c=>'<th scope="col">'+escapeText(c)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map(cell=>'<td>'+cell+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
const field=(label,type,name,atts='required')=>'<label>'+escapeText(label)+'<input type="'+type+'" name="'+name+'" '+atts+'></label>';
const select=(label,name,opts)=>'<label>'+escapeText(label)+'<select required name="'+name+'">'+opts+'</select></label>';
const form=(kind,heading,content,label)=>'<form data-form="'+kind+'" class="card form-grid"><h2>'+heading+'</h2>'+content+'<button class="action" type="submit">'+label+'</button><div class="span muted" role="status"></div></form>';
const button=(label,target)=>'<button type="button" class="quiet" data-target="'+escapeText(target)+'">'+escapeText(label)+'</button>';
function refreshButtons(){const b='<button type="button" class="quiet" data-refresh>Refresh</button>';return '<div class="row tenant-actions">'+b+'</div>'}
function timetableToolbar(view){
 const draft=can.Classes(),schedule=can.Timetable();
 if(!draft&&!schedule)return '';
 const panel=(label,target,isActive)=>'<button type="button" class="quiet timetable-view-button" data-target="'+escapeText(target)+'" aria-pressed="'+String(isActive)+'">'+label+'</button>';
 const sections=draft?'<div class="timetable-views" role="group" aria-label="Timetable views">'+panel('Published','Timetable',view==='published')+panel('Draft','Timetable draft',view==='draft')+'</div>':'';
 const actions=view==='published'?'<div class="timetable-tools">'+
  (schedule?'<button type="button" class="action" data-open-schedule-lesson>Schedule lesson</button>':'')+
  (draft?button('Timetable settings','Timetable settings')+button('Manage rolling timetable','Create timetable'):'')+'</div>':'';
 return '<div class="timetable-toolbar">'+sections+actions+'</div>';
}
function showPagePager(count,offset=0){return count===51||offset?'<div class="row tenant-actions"><span class="muted">Showing '+(offset+1)+'–'+(offset+Math.min(50,count))+'</span>'+(offset?'<button class="quiet" type="button" data-page="-50">Previous</button>':'')+(count===51?'<button class="quiet" type="button" data-page="50">Next</button>':'')+'</div>':''}

const managers=['owner','principal','vice_principal','administrator'];
const academics=[...managers,'exam_officer'];
const finance=['owner','administrator','accountant'];
const librarians=['owner','administrator','principal','librarian'];
const employees=['owner','principal','vice_principal','administrator','receptionist','accountant','hr_manager','teacher','librarian','transport_manager','driver','exam_officer','support_staff','nurse'];
const manageStudentProfiles=()=>role('owner','administrator');
const seeStudentPerformance=()=>role(...managers,'teacher','student','parent')&&teacherPanelAllowed('Students')&&teacherPanelAllowed('Learning');
const transporters=['owner','administrator','principal','transport_manager'];
const role=(...names)=>state.members.some(m=>m.school_id===state.school?.id&&names.includes(m.role));
const teacherAction=key=>role('teacher')&&state.teacherActions?.has(key)===true;
const mayCreatePaper=()=>role('owner')||teacherAction('create_paper');
const mayReviewStudentLeave=()=>role('owner','administrator')||teacherAction('student_leave_decide');
const guardianOnly=()=>role('parent')&&!state.members.some(m=>m.school_id===state.school?.id&&m.active!==false&&m.role!=='parent');
const studentOnly=()=>role('student')&&!state.members.some(m=>m.school_id===state.school?.id&&m.active!==false&&m.role!=='student');
const can={
 Classes:()=>role(...managers), Admissions:()=>role(...managers,'receptionist'),Students:()=>role(...managers),Attendance:()=>role(...managers,'teacher'),
 'Fees & finance':()=>role(...finance),'School settings':()=>role('owner','administrator'),'Staff access':()=>role('owner'),
 Exams:()=>role(...academics),Timetable:()=>role(...academics),Learning:()=>role(...academics,'teacher'),Communications:()=>role(...managers),Library:()=>role(...librarians),Transport:()=>role(...transporters)
};
let headerPhotoRun=0,ownPhotoValue=null,profilePhotoTools=null;
function paintOwnPhotoTargets(){
 if(!profilePhotoTools)return;
 profilePhotoTools.paintProfileButton($('my-profile'),ownPhotoValue);
 for(const node of screen.querySelectorAll?.('[data-own-photo-avatar]')??[]){
  profilePhotoTools.paintOwnNameAvatar?.(node,ownPhotoValue);
 }
}
function decorateOwnPhoto(node){if(node){node.dataset.ownPhotoAvatar='';profilePhotoTools?.paintOwnNameAvatar?.(node,ownPhotoValue);}}

function wipeHeaderPhoto(){
 headerPhotoRun++;ownPhotoValue=null;paintOwnPhotoTargets();
 const button=$('my-profile'),image=button?.querySelector?.('[data-school-header-photo]'),fallback=button?.querySelector?.('svg');
 if(image){image.hidden=true;image.removeAttribute('src');}
 if(fallback)fallback.removeAttribute('hidden');
}
async function refreshProfileHeader(){
 wipeHeaderPhoto();
 const school=state.school?.id,account=state.account?.id,run=headerPhotoRun;
 const current=()=>run===headerPhotoRun&&state.school?.id===school&&state.account?.id===account&&schoolOwnProfileAllowed();
 if(!current())return;
 try{
  const [ui,photo]=await Promise.all([import('./school-profile-photo.mjs?v=avatar-spacing-1'),rpc('schools_my_profile_photo',{p_school_id:school,p_action:'read',p_jpeg_base64:null})]);
  if(current()){profilePhotoTools=ui;ownPhotoValue=photo?.jpeg_base64;paintOwnPhotoTargets();}
 }catch{}
}
async function staffDirectoryPhotoBatch(school,surface,rows,offset,current){
 if(!current()||state.school?.id!==school)return {photos:new Map(),nextOffset:null};
 const {loadStaffDirectoryAvatars}=await import('./school-staff-directory-avatars.mjs?v=1');
 return loadStaffDirectoryAvatars({rpc,schoolId:school,surface,rows,offset,active:()=>current()&&state.school?.id===school});
}
function schoolOwnProfileAllowed(){
 const school=state.school?.id;
 return !!school&&school!=='_platform'&&state.school?.gate?.access_allowed===true&&
  state.members.some(m=>m.school_id===school&&m.active!==false);
}
function ownProfileContent(){
 const wrapper=document.createElement('section');wrapper.className='school-own-profile';screen.append(wrapper);return wrapper;
}
async function setupOwnProfilePhoto(wrapper,run){
 const school=state.school?.id,user=state.account?.id;
 const current=()=>still(run)&&state.screen==='My profile'&&state.school?.id===school&&state.account?.id===user&&schoolOwnProfileAllowed();
 if(!current())return;
 const pane=document.createElement('section');wrapper.append(pane);
 try{
  const ui=await import('./school-profile-photo.mjs?v=avatar-spacing-1');
  if(!current())return;
  const roleLabel=state.members.filter(m=>m.school_id===school&&m.active!==false).map(m=>short(m.role)).join(' · ');
  await ui.mountSchoolProfilePhoto(pane,{current,schoolName:state.school?.name,roleLabel,
   onPhotoChange:photo=>{if(current()){headerPhotoRun++;profilePhotoTools=ui;ownPhotoValue=photo;paintOwnPhotoTargets();}},
   visibility:role(...employees)?{
    read:()=>{if(!current())throw new ApiError(403);return rpc('schools_my_staff_photo_visibility',{p_school_id:school});},
    save:(show,confirm)=>{if(!current()||typeof show!=='boolean')throw new ApiError(403);return rpc('schools_my_staff_photo_visibility',{p_school_id:school,p_show:show,p_adult_confirmed:confirm});}
   }:null,
   call:(action,data=null)=>{if(!current()||!['read','save','remove'].includes(action))throw new ApiError(403);
    return rpc('schools_my_profile_photo',{p_school_id:school,p_action:action,p_jpeg_base64:action==='save'?data:null});}
  });
 }catch(error){if(current())pane.textContent=nameError(error);}
}
const read={
 'Lesson Feedback':studentOnly,'School Performance':()=>role('owner','administrator'),
 'Grade trend review':()=>role(...managers,'teacher'),
 'Student follow-ups':()=>role(...managers,'teacher'),
 'Employee Attendance':()=>role('owner','administrator','accountant','hr_manager'),
 'Leave':()=>role('student')||guardianOnly()||mayReviewStudentLeave(),
 'My profile':schoolOwnProfileAllowed,'Security':()=>!!state.token&&!!state.account,'My performance':()=>role('student','teacher'),
 'My Class':studentOnly,'Child Performance':guardianOnly,'Action inbox':guardianOnly,
 'Classes':()=>!studentOnly()&&role(...managers,'receptionist','teacher','student','parent','exam_officer'),
 'Subjects':can.Timetable,'Teachers':can.Classes,
 'Create Paper':mayCreatePaper,'Admissions':can.Admissions,'Students':()=>!studentOnly()&&!guardianOnly()&&role(...managers,'receptionist','teacher','parent','student','exam_officer'),
 'Attendance':()=>role(...managers,'teacher','parent','student'),'Fees & finance':()=>role(...finance,'parent','student'),
 'School settings':can['School settings'],'Public Website Settings':()=>role('owner'),'Website Stats':()=>role('owner'),'Recruitment':()=>role('owner','administrator'),'Online admissions enquiries':()=>role('owner','administrator'),'Academic settings':()=>!studentOnly()&&!guardianOnly(),'Staff time':()=>role(...employees),'Timetable draft':()=>role(...managers),'Nurse follow-ups':()=>role('nurse'),'Documents':()=>role('owner','administrator'),'Canteen':()=>true,'Hostel':()=>role('owner','administrator'),'Calendar':()=>true,'Inventory':()=>role('owner','administrator','support_staff'),'Visitors':()=>role('owner','administrator','receptionist'),'Payroll':()=>role(...employees),'Family services':()=>true,'Staff access':can['Staff access'],'School membership':()=>role('owner'),'Staff & leave':()=>role('owner','principal','vice_principal','administrator','receptionist','accountant','hr_manager','teacher','librarian','transport_manager','driver','exam_officer','support_staff','nurse'),
 'Timetable':()=>role(...academics,'teacher','student','parent'),'Learning':()=>role(...academics,'teacher','student','parent'),
 'Exams':()=>role(...academics,'teacher','student','parent'),Library:()=>true,Transport:()=>role(...transporters,'driver','student','parent')
};
const sections=['Overview','Action inbox','Classes','My Class','Subjects','Teachers','Admissions','Online admissions enquiries','Students','My profile','Security','My performance','Child Performance','Student follow-ups','Grade trend review','Lesson Feedback','Leave','Attendance','Timetable','Learning','Exams','Create Paper','Fees & finance','Library','Transport','Communications','Family services','Calendar','Canteen','Hostel','Documents','Nurse follow-ups','Inventory','Visitors','Staff & leave','Recruitment','Staff time','Employee Attendance','Payroll','Staff access','School settings','Public Website Settings','Website Stats','Academic settings','School Performance','School membership'];
const schoolModuleFlags={'Library':'library','Transport':'transport','Inventory':'inventory','Visitors':'visitors','Canteen':'canteen','Hostel':'hostel'};
const teacherPanelCode={
 Classes:'classes',Students:'students','Student follow-ups':'attendance',Attendance:'attendance',Timetable:'timetable',Learning:'learning',Exams:'exams',
 'Academic settings':'academic_settings','Student records':'academic_reports','Staff time':'staff_time',Library:'library',
 'Calendar':'calendar_progression',Canteen:'canteen',Transport:'transport',Payroll:'payroll',
 'Family services':'family_services','Staff & leave':'staff_leave'
};
const teacherWorkspace=()=>role('teacher')&&!role(...managers);
const teacherPanelAllowed=name=>!teacherWorkspace()||(name==='Grade trend review'?
 state.teacherAccess?.panels.has('attendance')===true&&state.teacherAccess?.panels.has('exams')===true:
 !teacherPanelCode[name]||state.teacherAccess?.panels.has(teacherPanelCode[name])===true);
function refreshTeacherPanelAccess(reconcile=false){
 if(!state.token||!teacherWorkspace()||state.school?.gate?.access_allowed!==true)return Promise.resolve();
 const school=state.school.id, source=state.teacherAccessLoad=Symbol();
 const current=()=>state.teacherAccessLoad===source&&!!state.token&&state.school?.id===school&&teacherWorkspace();
 const finish=()=>{
  if(!current())return;
  renderNav();
  if(reconcile&&!teacherPanelAllowed(state.screen))void openPage('Overview','Your teacher workspace access has changed.');
  if(reconcile&&!teacherPanelAllowed('Student records')&&$('student-records-dialog')?.open)$('student-records-dialog').close();
 };
 const ready=rpc('schools_teacher_panel_access',{p_school_id:school}).then(data=>{
  if(!current())return;
  if(!Array.isArray(data?.panels))throw new ApiError(502);
  const previous=state.teacherAccess?.panels;
  const panels=new Set(data.panels.filter(x=>Object.values(teacherPanelCode).includes(x)));
  const changed=!previous||previous.size!==panels.size||[...panels].some(x=>!previous.has(x));
  const refreshOverview=state.screen==='Overview';
  state.teacherAccess={panels,canMarkAttendance:data.can_mark_attendance===true};finish();
  if(reconcile&&changed&&refreshOverview)void openPage('Overview');
 }).catch(()=>{
  if(!current())return;
  if(!state.teacherAccess)finish();
 });
 state.teacherAccessReady=ready;return ready;
}
function refreshTeacherActions(reconcile=false){
 if(!state.token||!role('teacher')||state.school?.gate?.access_allowed!==true)return Promise.resolve();
 const school=state.school.id,account=state.account?.id,source=state.teacherActionsLoad=Symbol();
 const current=()=>state.teacherActionsLoad===source&&state.school?.id===school&&state.account?.id===account&&!!state.token&&role('teacher');
 return rpc('schools_my_teacher_actions',{p_school_id:school}).then(items=>{
  if(!current())return;
  if(!Array.isArray(items))throw new ApiError(502);
  state.teacherActions=new Set(items.filter(k=>typeof k==='string'&&/^[a-z][a-z0-9_]{1,62}$/.test(k)));
  renderNav();
  if(reconcile&&((state.screen==='Create Paper'&&!mayCreatePaper())||(state.screen==='Leave'&&!read.Leave())))void openPage('Overview','Your teacher actions have changed.');
 }).catch(()=>{
  if(!current())return;
  state.teacherActions=null;renderNav();
  if(reconcile&&((state.screen==='Create Paper'&&!mayCreatePaper())||(state.screen==='Leave'&&!read.Leave())))void openPage('Overview','Your teacher access could not be verified.');
 });
}
function entries(){if(state.school?.id==='_platform')return ['Platform schools','School controls','School access','Membership plans','Requests','Platform overview','Audit history','Security'];if(!state.school)return [];if(state.school.gate?.access_allowed!==true)return state.token?['Membership access','Security']:['Membership access'];return sections.filter(x=>(!Object.hasOwn(schoolModuleFlags,x)||state.features?.[schoolModuleFlags[x]]===true)&&(!read[x]||read[x]())&&teacherPanelAllowed(x));}
const schoolCounterPanels=new Set(['Admissions','Online admissions enquiries','Students','Leave','Staff & leave','Recruitment','Family services','Payroll']);
let schoolBadgeClock=null,schoolBadgeLoader=null,schoolBadgePaint=null,schoolBadgeScope=null,schoolBadgeData={};
function counterScope(){
 const schoolId=state.school?.id,accountId=state.account?.id;
 if(!schoolId||schoolId==='_platform'||!accountId||!state.token||state.school.gate?.access_allowed!==true)return null;
 const roles=state.members.filter(m=>m.school_id===schoolId&&m.active!==false).map(m=>m.role).sort();
 return {schoolId,accountId,viewKey:JSON.stringify([state.branch?.id??null,roles])};
}
const counterScopeKey=scope=>scope?JSON.stringify([scope.schoolId,scope.accountId,scope.viewKey]):null;
function stopSchoolPendingBadges(){
 schoolBadgeClock?.stop();schoolBadgeClock=null;schoolBadgeScope=null;schoolBadgeLoader=null;schoolBadgeData={};
}
function syncSchoolPendingBadges(){
 const scope=counterScope(),key=counterScopeKey(scope);
 if(key!==schoolBadgeScope){schoolBadgeScope=key;schoolBadgeData={};}
 schoolBadgePaint?.($('nav'),schoolBadgeData,entries());
 if(schoolBadgeClock){schoolBadgeClock.syncScope();return;}
 if(!scope||schoolBadgeLoader)return;
 const loader=schoolBadgeLoader=Promise.all([import('./school-live-freshness.mjs?v=1'),import('./school-pending-badges.mjs?v=1')]);
 void loader.then(([{createWorkspaceFreshness},{paintPendingNavigation}])=>{
  if(schoolBadgeLoader!==loader||!counterScope())return;
  schoolBadgePaint=paintPendingNavigation;
  schoolBadgeClock=createWorkspaceFreshness({
   getScope:counterScope,mayRefresh:()=>true,pollMs:15000,maxPollMs:30000,
   read:async({scope:requested,signal})=>{
    if(counterScopeKey(requested)!==counterScopeKey(counterScope()))throw new ApiError(403);
    let data;
    try{data=await api('/rest/v1/rpc/schools_pending_navigation_counts',{method:'POST',signal,body:{p_school_id:requested.schoolId,p_branch_id:state.branch?.id??null}});}
    catch(error){if(error?.status===401||error?.status===403||error?.code==='42501')return {stamp:'empty',data:{}};throw error;}
    if(!data||typeof data!=='object'||Array.isArray(data))return {stamp:'empty',data:{}};
    const safe=Object.fromEntries(Object.keys(data).sort().filter(k=>Number.isSafeInteger(data[k])&&data[k]>=0).map(k=>[k,data[k]]));
    const stamp=JSON.stringify(safe);
    return {stamp,data:safe};
   },
   apply:({scope:requested,data})=>{
    if(counterScopeKey(requested)!==counterScopeKey(counterScope()))return;
    schoolBadgeData=data;schoolBadgePaint($('nav'),data,entries());paintSchoolGroupDots();
   }
  });
  schoolBadgeClock.start();
 }).catch(()=>{}).finally(()=>{if(schoolBadgeLoader===loader)schoolBadgeLoader=null;});
}
const schoolNavFolders=Object.freeze({
 Applications:['Admissions','Online admissions enquiries','Recruitment'],
 Academics:['Classes','My Class','Subjects','Timetable','Learning','Exams','Create Paper'],
 People:['Students','Teachers','Staff access'],
 Performance:['My performance','Child Performance','School Performance','Student follow-ups','Grade trend review','Lesson Feedback'],
 'Attendance & Leave':['Attendance','Leave','Staff & leave','Staff time','Employee Attendance'],
 Finance:['Fees & finance','Payroll','School membership'],
 Services:['Library','Transport','Communications','Family services','Calendar','Canteen','Hostel','Documents','Nurse follow-ups','Inventory','Visitors'],
 Settings:['School settings','Academic settings','Public Website Settings','Website Stats','Security']
});
const platformNavFolders=Object.freeze({
 Schools:['Platform schools','School controls','School access'],
 Membership:['Membership plans','Requests']
});
function schoolNavigationGroups(allowed,platform){
 const taxonomy=platform?platformNavFolders:schoolNavFolders,owner=new Map(),output=[],seen=new Set();
 const visible=allowed.filter(name=>name!=='My profile');
 for(const [group,panels] of Object.entries(taxonomy))for(const panel of panels)owner.set(panel,group);
 for(const panel of visible){
  const group=owner.get(panel);
  const items=group?visible.filter(name=>owner.get(name)===group):[];
  if(!group||(items.length===1&&group!=='Applications')){output.push({items:[panel]});continue;}
  if(!seen.has(group)){seen.add(group);output.push({group,items});}
 }
 return output;
}
const isCurrentNavPanel=name=>state.screen===name||(name==='Timetable'&&state.screen==='Timetable draft');
function drawNavButton(name){
 const badges=name==='Requests'?'<span class="badge nav-request-count" data-platform-request-count hidden></span>':
  schoolCounterPanels.has(name)?'<span class="badge nav-request-count" data-school-pending-count="'+escapeText(name)+'" hidden></span>':'';
 return '<button type="button" class="nav" data-target="'+escapeText(name)+'"'+(isCurrentNavPanel(name)?' aria-current="page"':'')+'>'+escapeText(name)+badges+'</button>';
}
function paintSchoolGroupDots(){
 const nav=$('nav');
 for(const group of nav?.querySelectorAll?.('[data-school-nav-group]')??[]){
  const dot=group.querySelector('[data-school-group-count]');
  if(dot)dot.hidden=!group.querySelector('[data-school-pending-count]:not([hidden]),[data-platform-request-count]:not([hidden])');
 }
}
function renderNav(){
 const list=entries(),profile=$('my-profile');
 if(document.head?.append&&!document.head.querySelector?.('link[data-school-nav-style]')){
  const sheet=document.createElement('link');sheet.rel='stylesheet';sheet.href='./school-workspace-nav.css?v=1';
  sheet.setAttribute('data-school-nav-style','');document.head.append(sheet);
 }
 profile.hidden=!state.token||!list.includes('My profile');
 if(!profile.hidden&&state.screen==='My profile')profile.setAttribute('aria-current','page');
 else profile.removeAttribute('aria-current');
 const mobileAccount=$('mobile-account');
 if(mobileAccount){
  mobileAccount.hidden=!state.token||!profile.hidden||!list.includes('Security');
  if(!mobileAccount.hidden&&state.screen==='Security')mobileAccount.setAttribute('aria-current','page');
  else mobileAccount.removeAttribute('aria-current');
 }
 const nav=$('nav'),priorGroup=nav.querySelector?.('[data-school-nav-group][open]')?.getAttribute?.('data-school-nav-group');
 const grouped=schoolNavigationGroups(list,inPlatform());
 const activeGroup=grouped.find(x=>x.group&&x.items.some(isCurrentNavPanel))?.group;
 nav.innerHTML=grouped.map(row=>{
  if(!row.group)return drawNavButton(row.items[0]);
  const open=(activeGroup||priorGroup)===row.group?' open':'';
  return '<details class="school-nav-group" name="schools-sidebar-groups" data-school-nav-group="'+escapeText(row.group)+'"'+open+'>'+
   '<summary>'+escapeText(row.group)+'<span class="school-nav-group-dot" data-school-group-count hidden aria-label="Contains updates"></span></summary>'+
   '<div class="school-nav-children">'+row.items.map(drawNavButton).join('')+'</div></details>';
 }).join('');
 paintPlatformCount();syncSchoolPendingBadges();paintSchoolGroupDots();
 $('membership').textContent=state.school?.id==='_platform'?'Allowlisted platform access':state.members.filter(m=>m.school_id===state.school?.id).map(m=>short(m.role)).join(' · ');
}
function branchManager(){return !!state.token&&state.school?.id!=='_platform'&&state.school?.gate?.access_allowed===true&&role('owner','administrator');}
function renderBranchTrigger(){
 const trigger=$('choose-branch');if(!trigger)return;
 trigger.hidden=!branchManager(); trigger.textContent=state.branch?.name??'Choose branch';
 trigger.setAttribute('aria-label',state.branch?'Choose branch. Selected: '+state.branch.name:'Choose branch');
}
function clearBranchScope(){
 state.branch=null;branchRows=[];branchSequence++;const d=$('branch-picker');if(d?.open)d.close();renderBranchTrigger();
}
function showBranchChoices(){
 const list=$('branch-picker-list'),msg=$('branch-picker-status');if(!list||!msg)return;
 const search=$('search-branches').value.trim().toLocaleLowerCase();
 const choices=branchRows.filter(b=>b.name.toLocaleLowerCase().includes(search));
 msg.textContent=choices.length?(choices.length===1?'One matching branch.':choices.length+' matching branches.'):'No matching branches.';
 list.innerHTML='<button class="quiet" type="button" data-branch-id="">All branches</button>'+choices.map(b=>'<button class="quiet" type="button" data-branch-id="'+escapeText(b.id)+'">'+escapeText(b.name)+(b.id===state.branch?.id?' · Selected':'')+'</button>').join('');
}
async function openBranchPicker(){
 if(!branchManager())return;
 const d=$('branch-picker'), school=state.school.id, token=state.token, seq=++branchSequence;
 if(!d)return;branchRows=[];$('search-branches').value='';$('branch-picker-list').replaceChildren();$('branch-picker-status').textContent='Loading branches…';
 if(!d.open)d.showModal();$('search-branches').focus();
 try{
  const rows=await records('school_branches','id,name',{school,order:'name.asc,id.asc',limit:1000,allBranches:true});
  if(seq!==branchSequence||state.school?.id!==school||!ownsSessionToken(token)||!d.open)return;
  branchRows=Array.isArray(rows)?rows.filter(x=>uuid(x.id)&&typeof x.name==='string'):[];showBranchChoices();
 }catch(error){if(seq===branchSequence&&d.open)$('branch-picker-status').textContent=nameError(error);}
}
async function selectBranchScope(id){
 if(!branchManager())return;
 const school=state.school.id, token=state.token, choice=branchRows.find(x=>x.id===id);
 if(id&&!choice)return;
 const seq=++branchSequence;
 try{
  branchTools??=await import('./school-branch-scope.mjs?v=5');
  if(seq!==branchSequence||state.school?.id!==school||!ownsSessionToken(token)||!branchManager())return;
  state.branch=choice?{...choice,schoolId:school}:null;
  const d=$('branch-picker');if(d?.open)d.close();
  releaseReports();state.cache={};state.page={};state.directoryQueries={};state.studentDetail=null;
  renderBranchTrigger();void openPage(state.screen==='Student details'?'Students':state.screen,'',null,state.screen==='Attendance'?state.classDetail:null);
 }catch(error){if(seq===branchSequence)$('branch-picker-status').textContent='Unable to load the branch view. Try again.';}
}
function switchTenant(id,resume=null){
 releaseReports();
 const target=state.schools.find(x=>x.id===id)??(id==='_platform'&&state.platform?{id:'_platform',name:'Platform administration'}:null);
 if(!target)return;if(state.school?.id!==id)clearBranchScope();state.school=target;$('tenant').value=id;void refreshProfileHeader();
 state.screen=id==='_platform'?'Platform schools':target.gate?.access_allowed===true?'Overview':'Membership access';
 state.cache={};state.page={};state.requests.clear();state.directoryQueries={};state.studentDetail=null;state.documentArchived=false;
 closeSchoolPicker();renderSchoolPickerTrigger();renderBranchTrigger();
 state.features=null;const featureLoad=state.featureLoad=Symbol();
 state.teacherAccess=null;state.teacherAccessLoad=null;state.teacherAccessReady=null;state.teacherActions=null;state.teacherActionsLoad=null;
 const teacherActionsReady=role('teacher')?refreshTeacherActions():null;
 const teacherReady=teacherWorkspace()?refreshTeacherPanelAccess():null;
 const initial=state.screen,user=state.account?.id;
 const current=()=>state.featureLoad===featureLoad&&state.school?.id===id&&state.account?.id===user&&!!state.token;
 drawer(false);renderNav();
 const flags=id!=='_platform'&&target.gate?.access_allowed===true?
  rpc('schools_feature_flags',{p_school_id:id}).then(value=>{if(!current())return;state.features=value;renderNav();}).catch(()=>{}):null;
 if(!resume){void openPage(initial);return;}
 const epoch=++state.epoch;
 const valid=()=>current()&&state.epoch===epoch;
 screen.innerHTML=title('Schools workspace','')+'<p role="status">Restoring your last panel…</p>';
 const branchId=resume.branch;
 const branchReady=branchId&&branchManager()?
  Promise.all([records('school_branches','id,name',{school:id,allBranches:true,filters:{id:branchId},limit:1}),
   branchTools?Promise.resolve(branchTools):import('./school-branch-scope.mjs?v=5')]).then(([rows,tools])=>{
   if(!valid()||!branchManager()||!Array.isArray(rows))return;
   const match=rows.find(row=>row.id===branchId&&typeof row.name==='string');
   if(match){branchTools=tools;state.branch={...match,schoolId:id};renderBranchTrigger();}
  }).catch(()=>{}):null;
 return Promise.all([flags,teacherActionsReady,teacherReady,branchReady]).then(()=>{
  if(!valid())return;
  const destination=scannedResultToken()&&studentOnly()?initial:canOpenPanel(resume.panel)?resume.panel:initial;
  state.learningView=resume.learning;
  return openPage(destination);
 });
}
const external={
 'Timetable':{table:'school_lessons',columns:'id,class_id,subject_id,teacher_user_id,begins_at,ends_at,room',order:'begins_at.asc'},
 'Learning':{table:'school_assignments',columns:'id,class_id,subject_id,title,instructions,due_at,published,scheduled_for,submission_type,duration_minutes,passing_marks,assignment_total_marks,assignment_pass_marks',order:'due_at.asc.nullslast'},
 'Exams':{table:'school_exams',columns:'id,class_id,subject_id,name,scheduled_at,published',order:'scheduled_at.asc'},
 'Fees & finance':{table:'school_fee_balances',columns:'*',order:'due_date.asc.nullslast'},
 'Communications':{table:'school_announcements',columns:'*'},
 'Library':{table:'school_library_titles',columns:'id,title,author,isbn,archived',order:'title.asc'},
 'Transport':{table:'school_transport_routes',columns:'id,name,vehicle_label,capacity,driver_user_id',order:'name.asc,id.asc'},
 'Staff access':{table:'school_memberships',columns:'user_id,role,active',order:'role.asc,user_id.asc'},
 'School settings':{table:'school_branch_preferences',columns:'branch_id,public_label,contact_email'}
};
function tokenForSchoolPage(current){
 const getFresh=sessionTokenProvider();
 return async()=>{if(!current())throw new ApiError(403);const token=await getFresh();if(!current()||!token)throw new ApiError(403);return token;};
}
const canReadClassAnnouncements=()=>role(...managers,'teacher','student');
async function startClassAnnouncements(run,pane){
 const school=state.school?.id,account=state.account?.id,branch=state.branch?.id??null;
 const current=()=>still(run)&&state.screen==='Communications'&&state.school?.id===school&&state.account?.id===account&&
  (state.branch?.id??null)===branch&&canReadClassAnnouncements();
 if(!current())return;
 const {mountClassAnnouncements}=await import('./school-class-announcements.mjs?v=1');
 if(!current())return;
 await mountClassAnnouncements(pane,{current,canPost:()=>current()&&role('teacher'),
  call:(action,input)=>{if(!current()||!['list','classes','post'].includes(action)||action!=='list'&&!role('teacher'))throw new ApiError(403);
   return rpc('schools_class_announcements',{p_school_id:school,p_branch_id:branch,p_action:action,p_input:input});}
 });
}
const canOpenPlanner=name=>['Timetable settings','Create timetable','Timetable draft'].includes(name)&&state.school?.gate?.access_allowed===true&&can.Classes();
function canOpenPanel(name){
 const planner=canOpenPlanner(name);
 const progression=name==='Progression & alumni'&&entries().includes('Calendar')&&entries().includes('Students');
 return entries().includes(name)||planner||progression||
  (name==='Student details'&&!!state.studentDetail&&manageStudentProfiles()&&state.school?.id!=='_platform'&&state.school?.gate?.access_allowed===true);
}
async function openPage(name,notice='',admissionStudent=null,classId=null,plannerBranch=null,timetableView='published'){
 const scheduling=name==='Timetable'&&timetableView==='schedule',planner=canOpenPlanner(name);
 if((scheduling&&!can.Timetable())||!canOpenPanel(name))return;
 releaseReports();state.screen=name;state.timetableView=scheduling?'schedule':'published';state.classDetail=['Classes','Attendance'].includes(name)&&uuid(classId)?classId:null;rememberPanel();renderNav();const run=++state.epoch;const offset=state.page[name]??0;
 screen.innerHTML=title(name,'')+'<p class="muted" role="status">Loading school records…</p>';
 try{
 if(name==='Grade trend review'){
  const school=state.school.id,actor=state.account?.id,branch=state.branch?.id??null;
  const current=()=>still(run)&&state.screen===name&&state.school?.id===school&&state.account?.id===actor&&
   (state.branch?.id??null)===branch&&canOpenPanel(name);
  const {mountCertifiedGradeTrends}=await import('./school-certified-grade-trends.mjs?v=1');
  if(!current())return;
  screen.innerHTML=title(name,'Privately review scores from explicitly comparable published exams.');
  const pane=document.createElement('section');pane.className='stack';screen.append(pane);
  const guarded=(method,input)=>{if(!current())throw new ApiError(403);
   return rpc('schools_grade_trend_'+method,{...input,p_school_id:school});};
  await mountCertifiedGradeTrends(pane,{current,
   workspace:(cls,subject)=>guarded('workspace',{p_class_id:cls,p_subject_id:subject,p_branch_id:branch}),
   preview:(id,offset)=>guarded('preview',{p_series_id:id,p_branch_id:branch,p_offset:offset}),
   certify:(cls,subject,title,rubric,papers,certified)=>guarded('certify',{p_class_id:cls,p_subject_id:subject,p_title:title,p_rubric_version:rubric,p_paper_ids:papers,p_certified:certified}),
   disable:id=>guarded('disable',{p_series_id:id}),
   errorText:error=>error.code==='22023'?'Select 3–8 released papers on different school dates within 120 days that use a shared rubric.':nameError(error)
  });
  return;
 }
 if(name==='Student follow-ups'){
  const school=state.school.id, actor=state.account?.id, branch=state.branch?.id??null;
  const current=()=>still(run)&&state.screen===name&&state.school?.id===school&&state.account?.id===actor&&
   (state.branch?.id??null)===branch&&canOpenPanel(name);
  const {mountStudentFollowups}=await import('./school-student-followups.mjs?v=2');
  if(!current())return;
  screen.innerHTML=title(name,'Assign and record attendance and online homework follow-ups within your school.');
  const pane=document.createElement('section');pane.className='stack';screen.append(pane);
  const guarded=(method,input)=>{if(!current())throw new ApiError(403);
   return rpc('schools_student_followup_'+method,{...input,p_school_id:school});};
  await mountStudentFollowups(pane,{current,
   listClasses:()=>guarded('workspace',{p_branch_id:branch}),
   load:(id,offset)=>guarded('workspace',{p_class_id:id,p_branch_id:branch,p_offset:offset}),
   assign:(cls,pupil,assignee)=>guarded('assign',{p_class_id:cls,p_student_id:pupil,p_assignee_id:assignee}),
   resolve:(id,outcome)=>guarded('resolve',{p_followup_id:id,p_outcome:outcome}),
   errorText:error=>error.code==='22023'?'That follow-up is no longer open or its evidence changed. Reopen the class and check.':nameError(error)
  });
  return;
 }
 if(name==='Security'){
  const account=state.account,school=state.school?.id;
  const current=()=>still(run)&&state.screen==='Security'&&state.account?.id===account?.id&&state.school?.id===school;
  const {mountSchoolSecurity}=await import('./school-security.mjs?v=2');
  if(!current())return;
  screen.innerHTML=title(name,'Manage the security of your own account.');
  const pane=document.createElement('section');pane.className='stack';screen.append(pane);
  const factors=account?.factors;
  const authenticator=Array.isArray(factors)?(factors.some(f=>f?.factor_type==='totp'&&f?.status==='verified')?'enabled':'not_enabled'):'unknown';
  await mountSchoolSecurity(pane,{current,email:account?.email,authenticator,canEnroll:current()&&$('set-authenticator')?.hidden===false,
   enroll:()=>{const control=$('set-authenticator');if(current()&&control?.hidden===false)control.click();},
   signOut:()=>{if(current())$('signout').click();},loadSessions:()=>{
    if(!current())throw new ApiError(403);
    return rpc('schools_my_signin_sessions',{});
   }});

  return;
 }
 if(name==='Website Stats'&&role('owner')){
  const school=state.school.id,owner=state.account?.id;
  const current=()=>still(run)&&state.screen===name&&state.school?.id===school&&state.account?.id===owner&&
   state.school?.gate?.access_allowed===true&&role('owner');
  const {mountOwnerWebsiteInsights}=await import('./school-public-site-insights.mjs?v=owner-layout-2');
  if(!current())return;
  screen.innerHTML=title(name,'Private 30-day summaries from your school’s public website.');
  const pane=document.createElement('section');pane.className='card scroll';screen.append(pane);
  const read=signal=>{
   if(!current())throw new ApiError(403);
   return api('/rest/v1/rpc/schools_public_site_analytics',{method:'POST',signal,body:{p_school_id:school,p_days:30}});
  };
  const view=await mountOwnerWebsiteInsights(pane,{current,read:()=>read()});
  if(current()&&typeof view?.refresh==='function'){
   try{
    const {createWorkspaceFreshness}=await import('./school-live-freshness.mjs?v=1');
    if(!current())return;
    const live=createWorkspaceFreshness({
     getScope:()=>current()?{schoolId:school,accountId:owner,viewKey:'Website Stats'}:null,
     mayRefresh:()=>true,pollMs:30000,maxPollMs:60000,
     read:async({signal})=>{
      const data=await read(signal),serial=JSON.stringify(data);let hash=0;
      for(let i=0;i<serial.length;i++)hash=(Math.imul(hash,31)+serial.charCodeAt(i))|0;
      return {stamp:serial.length+':'+hash,data};
     },
     apply:({data})=>{if(current())void view.refresh(data);}
    });
    reportCleanup=()=>live.stop();live.start();
   }catch{}
  }
  return;
 }
 if(name==='Public Website Settings'&&role('owner')){
  const school=state.school.id,owner=state.account?.id;
  const current=()=>still(run)&&state.screen===name&&state.school?.id===school&&state.account?.id===owner&&
   state.school?.gate?.access_allowed===true&&role('owner');
  const {mountPublicSiteSettings}=await import('./school-public-site-settings.mjs?v=1');
  if(!current())return;
  screen.innerHTML=title(name,'Manage and preview the six pages on your school’s public website.');
  const pane=document.createElement('div');screen.append(pane);
  await mountPublicSiteSettings(pane,{current,call:input=>{
   if(!current())throw new ApiError(403);
   return rpc('schools_public_site_settings',{...input,p_school_id:school});
  }});
  return;
 }
 if(name==='Overview'&&studentOnly()){
  const school=state.school.id,user=state.account?.id;
  const proof=scannedResultToken(),proofAttempt=proof&&[school,user,proof].join('/');
  if(proofAttempt&&!triedResultProof.has(proofAttempt)){
   triedResultProof.add(proofAttempt);
   const checking=()=>still(run)&&state.screen===name&&state.school?.id===school&&state.account?.id===user&&studentOnly();
   try{
    const verified=await rpc('schools_resolve_my_exam_result_card',{p_school_id:school,p_token:proof});
    if(!checking())return;
    if(verified&&Array.isArray(verified.subjects)){
     const {renderOwnVerifiedResult}=await import('./school-result-verifier.mjs?v=1');
     if(!checking())return;
     state.screen='Exams';rememberPanel();renderNav();
     screen.innerHTML=title('Verified result','Compare these official published scores with the PDF.')+
      '<div id="verified-result" class="card"></div>'+button('Back to Exams','Exams');
     renderOwnVerifiedResult($('verified-result'),verified);
     try{window.history.replaceState(null,'',window.location.pathname);}catch{}
     return;
    }
    notice='This result could not be opened with this account. Use the student login and the school shown on the verification page.';
   }catch{if(!checking())return;notice='The result could not be loaded. Reopen the verification link to try again.';}
  }
  const current=()=>still(run)&&state.screen===name&&state.school?.id===school&&state.account?.id===user&&studentOnly();
  const bound=(method,body={})=>{if(!current())throw new ApiError(403);return rpc(method,{...body,p_school_id:school});};
  const loadLearning=async()=>{
   if(!current())throw new ApiError(403);
   const pupils=await records('school_students','class_id',{school,filters:{user_id:user},limit:1,allBranches:true});
   if(!current())throw new ApiError(403);
   const classId=Array.isArray(pupils)?pupils[0]?.class_id:null;
   if(!uuid(classId))return [];
   const q=new URLSearchParams({select:'id,title,due_at,submission_type,published',school_id:'eq.'+school,class_id:'eq.'+classId,
    published:'eq.true',due_at:'gte.'+new Date().toISOString(),order:'due_at.asc,id.asc',limit:'50'});
   q.append('due_at','lt.'+new Date(Date.now()+7*86400000).toISOString());
   return api('/rest/v1/school_assignments?'+q);
  };
  let todayData=null;
  const loadToday=()=>todayData??=bound('schools_timetable_today',{p_branch_id:null}).catch(error=>{todayData=null;throw error;});
  const loadEvents=async()=>{
   if(!current())throw new ApiError(403);
   const query=new URLSearchParams({select:'id,title,starts_at,ends_at,published',school_id:'eq.'+school,
    published:'eq.true',starts_at:'gte.'+new Date().toISOString(),order:'starts_at.asc,id.asc',limit:'4'});
   const [items,timetable]=await Promise.all([api('/rest/v1/school_calendar_events?'+query),loadToday().catch(()=>null)]);
   if(!current())throw new ApiError(403);
   return {items,timeZone:timetable?.time_zone};
  };
  const {mountStudentOverview}=await import('./school-student-overview.mjs?v=calendar-preview-1');if(!current())return;
  screen.innerHTML=title(name,'Your school day, deadlines, exam dates, recent marks and attendance.')+
   (notice?'<p class="note" role="status">'+escapeText(notice)+'</p>':'');
  const pane=document.createElement('section');pane.className='stack';screen.append(pane);
  await mountStudentOverview(pane,{current,loadLearning,errorText:nameError,
   loadToday,loadEvents,
   loadExams:()=>bound('schools_exam_feed',{p_branch_id:null,p_view:'upcoming',p_limit:51,p_offset:0}),
   loadResults:()=>bound('schools_assessment_performance',{p_student_id:null,p_branch_id:null,p_limit:20,p_offset:0}),
   loadExamAverages:()=>bound('schools_my_exam_averages'),
   loadAttendance:()=>bound('schools_my_attendance_summary',{p_period:'month',p_anchor:null}),
   go:target=>{if(current()&&['Attendance','Learning','Timetable','My performance','Exams','Calendar'].includes(target))void openPage(target);}
  });
  return;
 }
 if(name==='Overview'&&teacherWorkspace()){
  const school=state.school.id,branch=state.branch?.id??null,account=state.account?.id;
  const current=()=>still(run)&&state.screen===name&&state.school?.id===school&&state.account?.id===account&&(state.branch?.id??null)===branch&&teacherWorkspace();
  const [ui]=await Promise.all([import('./school-teacher-overview.mjs?v=charts-1'),state.teacherAccessReady]);if(!current())return;
  screen.innerHTML=title('Overview','Your linked classes and scheduled teaching periods.')+
   (notice?'<p class="note" role="status">'+escapeText(notice)+'</p>':'');
  const pane=document.createElement('section'),appointments=document.createElement('section');
  pane.className=appointments.className='stack';screen.append(pane,appointments);
  const overviewReady=ui.mountTeacherOverview(pane,{current,schoolId:school,branchId:branch,branchName:state.branch?.name??'',
   panels:[...(state.teacherAccess?.panels??[])],navigate:target=>{if(current())void openPage(target);},errorText:nameError,
   rpc:(route,args)=>{if(!current()||!['schools_attendance_subject_dashboard','schools_attendance_lessons'].includes(route))throw new ApiError(403);return rpc(route,{...args,p_school_id:school});}
  });
  const appointmentsReady=import('./school-teacher-appointments.mjs?v=live-refresh-1').then(({mountTeacherAppointments})=>{
   if(!current())return;
   return mountTeacherAppointments(appointments,{current,freshnessScope:{schoolId:school,accountId:account},call:(view,offset=0,{signal}={})=>{
    if(!current()||!['upcoming','past'].includes(view)||!Number.isInteger(offset)||offset<0||offset>10000)throw new ApiError(403);
    return api('/rest/v1/rpc/schools_my_teacher_appointments',{method:'POST',signal,body:{p_school_id:school,p_view:view,p_offset:offset}});
   }});
  }).then(dispose=>{
   if(typeof dispose!=='function')return;
   if(!current()){dispose();return;}
   const prior=reportCleanup;reportCleanup=()=>{try{prior?.();}finally{dispose();}};
  }).catch(()=>{if(current())appointments.textContent='My Appointments could not load. Refresh to try again.';});
  await Promise.all([overviewReady,appointmentsReady]);
  return;
 }
 if(name==='Action inbox'&&guardianOnly()){
  const school=state.school.id,guardian=state.account?.id;
  const current=()=>still(run)&&state.screen===name&&state.school?.id===school&&state.account?.id===guardian&&
   state.school?.gate?.access_allowed===true&&!!state.token&&guardianOnly();
  const {mountParentActionInbox}=await import('./school-parent-action-inbox.mjs?v=1');
  if(!current())return;
  screen.innerHTML=title(name,'Check outstanding fees and upcoming appointments for your linked children.');
  const pane=document.createElement('section');pane.className='stack';screen.append(pane);
  const available=panel=>current()&&canOpenPanel(panel);
  await mountParentActionInbox(pane,{school,guardian,current,
   loadChildren:()=>{if(!current())throw new ApiError(403);
    return rpc('schools_guardian_attendance_children',{p_school_id:school});},
   loadFees:available('Fees & finance')?studentId=>{
    if(!available('Fees & finance')||!uuid(studentId))throw new ApiError(403);
    return rpc('schools_parent_fee_overview',{p_school_id:school,p_student_id:studentId,p_offset:0});
   }:null,
   loadMeetings:available('Family services')?after=>{
    if(!available('Family services')||!Number.isFinite(after))throw new ApiError(403);
    const query=new URLSearchParams({select:'id,school_id,student_id,guardian_user_id,starts_at,status',
     school_id:'eq.'+school,guardian_user_id:'eq.'+guardian,starts_at:'gt.'+new Date(after).toISOString(),
     status:'eq.confirmed',order:'starts_at.asc,id.asc',limit:'51'});
    return api('/rest/v1/school_family_appointments?'+query);
   }:null,
   go:target=>{if(['Fees & finance','Family services'].includes(target)&&available(target))void openPage(target);}
  });
  return;
 }
 if(name==='Overview'&&guardianOnly()){
  const school=state.school.id,user=state.account?.id,branch=state.branch?.id??null;
  const current=()=>still(run)&&state.screen===name&&state.school?.id===school&&state.account?.id===user&&(state.branch?.id??null)===branch&&guardianOnly();
  const {mountParentOverview}=await import('./school-parent-overview.mjs?v=family-1');if(!current())return;
  screen.innerHTML=title(name,'Your children’s school day, attendance, results and fees.');
  const pane=document.createElement('section');pane.className='stack';screen.append(pane);
  const allowed=new Set();
  await mountParentOverview(pane,{current,go:target=>{if(current()&&['Classes','Attendance','Timetable','Fees & finance'].includes(target))void openPage(target);},
   loadRoster:async()=>{
    if(!current())throw new ApiError(403);
    allowed.clear();
    const children=await rpc('schools_guardian_attendance_children',{p_school_id:school});
    if(!current())throw new ApiError(403);
    if(!Array.isArray(children))throw new ApiError(502);
    const roster=await Promise.all(children.filter(child=>uuid(child?.id)).map(async child=>{
     try{
      const data=await rpc('schools_guardian_attendance_summary',{p_school_id:school,p_student_id:child.id,p_anchor:null});
      return {student_id:child.id,display_name:child.display_name,status:data?.days?.find(d=>d.date===data.today)?.status};
     }catch(error){
      if(error?.code==='42501'||[401,403].includes(error?.status))return null;
      return {student_id:child.id,display_name:child.display_name};
     }
    }));
    if(!current())throw new ApiError(403);
    for(const child of roster)if(child)allowed.add(child.student_id);
    return {roster:roster.filter(Boolean)};
   },
   loadResults:id=>{if(!current()||!allowed.has(id))throw new ApiError(403);
    return rpc('schools_assessment_performance',{p_school_id:school,p_branch_id:null,p_student_id:id,p_limit:8,p_offset:0});}
  });
  return;
 }
 if(name==='Overview'&&branchManager()){
  const school=state.school.id, branch=state.branch?.id??null;
  const [stats,ui]=await Promise.all([
   rpc('schools_admin_overview',{p_school_id:school,p_branch_id:branch}),
   import('./school-admin-overview.mjs?v=charts-1')
  ]);
  if(!still(run)||state.school?.id!==school||(state.branch?.id??null)!==branch||!branchManager())return;
  screen.innerHTML=title(name,'')+ui.renderSchoolAdminOverview(stats)+refreshButtons();
  return;
 }
 if(name==='Create Paper'&&mayCreatePaper()){
  const school=state.school.id, account=state.account?.id, schoolName=state.school.name,owner=role('owner');
  const active=()=>still(run)&&state.screen==='Create Paper'&&state.school?.id===school&&state.account?.id===account&&mayCreatePaper();
  const module=import('./school-paper-builder.mjs?v=teacher-paper-1');
  const context=owner?null:await rpc('schools_teacher_paper_context',{p_school_id:school});
  const [paper,subjects,settings,classes,letterhead]=owner?await Promise.all([
   module,
   records('school_subjects','id,name',{school,limit:1000,order:'name.asc,id.asc',allBranches:true}),
   records('school_settings','timezone',{school,limit:1,allBranches:true}),
   records('school_classes','name',{school,limit:1000,order:'name.asc,id.asc',allBranches:true}),
   rpc('schools_paper_letterhead',{p_school_id:school,p_action:'read'}).catch(()=>null)
  ]):[await module,context?.subjects,[{timezone:context?.time_zone}],(context?.class_names??[]).map(name=>({name})),context?.letterhead];
  if(!active()||(!owner&&!context))return;
  screen.innerHTML=title(name,'Create a private exam paper manually or format it from sections and questions.');
  const pane=document.createElement('section');screen.append(pane);
  const call=(action,args={})=>{
   if(!active())throw new ApiError(403);
   return rpc('schools_paper_drafts',{p_school_id:school,p_action:action,...args});
  };
  await paper.mountPaperBuilder(pane,{active,schoolName,timeZone:settings?.[0]?.timezone??'UTC',subjects:Array.isArray(subjects)?subjects:[],
   classNames:Array.isArray(classes)?classes.map(c=>c.name):[],letterhead,
   teacherRestricted:!owner,classSubjects:owner?null:context.class_subjects,
   saveLetterhead:owner&&letterhead&&typeof letterhead.logo==='string'?input=>{
    if(!active())throw new ApiError(403);
    return rpc('schools_paper_letterhead',{p_school_id:school,p_action:'save',p_input:input});
   }:null,
   list:()=>call('list'),
   remove:owner?null:({id,updated_at})=>{if(!uuid(id))throw new ApiError(400);return call('delete',{p_id:id,p_updated_at:updated_at});},
   load:id=>{if(!uuid(id))throw new ApiError(400);return call('read',{p_id:id});},
   save:({id,title,document,updated_at})=>{
    if(id!==null&&!uuid(id))throw new ApiError(400);
    return call('save',{p_id:id,p_title:title,p_document:document,p_updated_at:updated_at});
   },
   errorText:e=>e?.code==='40001'?'This draft or letterhead changed in another tab. Reopen Create Paper to get the latest version.':nameError(e)
  });
  return;
 }
 if(name==='Employee Attendance'&&role('owner','administrator','accountant','hr_manager')){
  const school=state.school.id,account=state.account?.id;
  const current=()=>still(run)&&state.screen===name&&state.school?.id===school&&state.account?.id===account&&role('owner','administrator','accountant','hr_manager');
  const canWrite=()=>current()&&role('owner','administrator','hr_manager');
  const [{mountEmployeeAttendance},settings]=await Promise.all([import('./school-employee-attendance.mjs?v=status-and-deductions-1'),
   records('school_settings','timezone',{school,limit:1,allBranches:true})]);
  if(!current())return;
  const zone=periodZone(settings?.[0]?.timezone??'UTC')??'UTC';
  const date=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date()).map(x=>[x.type,x.value]));
  const day=date.year+'-'+date.month+'-'+date.day;
  screen.innerHTML=title(name,'School-wide staff attendance. Confirm each person’s status.');
  const pane=document.createElement('section');screen.append(pane);
  const canAdjust=()=>current()&&role('owner','administrator');
  const deductions=canAdjust()?{canManage:canAdjust,call:(action,input)=>{
   if(!canAdjust()||!['list','read','save_present','clear'].includes(action))throw new ApiError(403);
   const fields={list:['work_date'],read:['employee_id','work_date'],save_present:['employee_id','work_date','attendance_revision','revision','currency','amount_minor','reason'],clear:['employee_id','work_date','revision']};
   const payload=Object.fromEntries(fields[action].filter(k=>Object.hasOwn(input??{},k)).map(k=>[k,input[k]]));
   return rpc('schools_employee_attendance_deduction',{p_school_id:school,p_action:action,p_input:payload});
  }}:null;
  await mountEmployeeAttendance(pane,{day,current,canWrite,deductions,errorText:e=>e?.code==='40001'?'That entry changed. Reload the date before editing it again.':nameError(e),
   call:(action,input)=>{if(!current()||!['roster','list','save'].includes(action)||action==='save'&&!canWrite())throw new ApiError(403);
    return rpc('schools_employee_attendance',{p_school_id:school,p_action:action,p_input:input});}});
  return;
 }
 if(name==='Staff access'&&role('owner')){
  const id=state.school.id,account=state.account?.id;
  const active=()=>still(run)&&state.school?.id===id&&state.account?.id===account&&state.screen===name&&role('owner');
  const [ui,invite,rows,settings]=await Promise.all([
   import('./school-staff-access.mjs?v=staff-avatars-1'),import('./school-staff-invites.mjs?v=2'),
   records('school_memberships','user_id,role,active',{school:id,limit:1000,order:'role.asc,user_id.asc',allBranches:true}),
   records('school_settings','currency',{school:id,limit:1,allBranches:true})
  ]);
  if(!active())return;
  if(!Array.isArray(rows))throw new ApiError(502);
  state.cache={list:rows};
  screen.innerHTML=title(name,intros[name])+(notice?'<p class="note" role="status">'+escapeText(notice)+'</p>':'');
  const pane=document.createElement('section');screen.append(pane);
  const ready=cfg.onboardingInvitesReady===true&&['https://schools-workspace-live.pages.dev','https://schools.softqira.com'].includes(window.location?.origin)&&cfg.sessionOrigin===window.location.origin;
  const currency=settings?.[0]?.currency;
  const validCurrency=typeof currency==='string'&&/^[A-Z]{3}$/.test(currency);
  const errorText=e=>e?.code==='40001'?'The salary changed. Close and reopen the profile before saving.':nameError(e);
  await ui.mountStaffAccess(pane,{active,rows,userId:account,canRemove:claims(state.token)?.aal==='aal2',roleChoices:staffRoleChoices,errorText,
   loadAvatars:(staff,offset)=>staffDirectoryPhotoBatch(id,'staff_access',staff,offset,active),
   loadNames:()=>{if(!active())throw new ApiError(403);return rpc('schools_staff_onboarding_roster',{p_school_id:id});},
   mountInvite:(node,isCurrent)=>invite.mountStaffInvite(node,{ready,active:isCurrent,send:body=>{
    if(!ready||!active()||!isCurrent())throw new ApiError(403);
    return api('/functions/v1/schools-onboarding-invites',{method:'POST',body:{kind:'staff',school_id:id,...body},timeoutMs:45000});
   }}),
   mountSalary:validCurrency?(node,row,isCurrent)=>{
    const current=()=>active()&&isCurrent()&&uuid(row.user_id)&&row.active===true&&row.user_id!==account;
    const call=(action,input={})=>{if(!current())throw new ApiError(403);
     return rpc('schools_employee_salary',{p_school_id:id,p_employee_id:row.user_id,p_action:action,p_input:input});};
    return ui.mountStaffSalaryEditor(node,{active:current,currency,
     minorDigits:new Intl.NumberFormat('en',{style:'currency',currency}).resolvedOptions().maximumFractionDigits,
     load:()=>call('read'),save:input=>call('save',input),errorText});
   }:null
  });
  return;
 }
 if(name==='Communications'&&state.branch&&canReadClassAnnouncements()){
  screen.innerHTML=title(name,'Class announcements in the selected branch. Official school announcements are in the school-wide view.')+
   '<button type="button" class="quiet" id="class-announcement-branch">Choose a view</button>';
  $('class-announcement-branch')?.addEventListener('click',openBranchPicker);
  const pane=document.createElement('section');pane.className='stack';screen.append(pane);
  await startClassAnnouncements(run,pane);return;
 }
 if(name==='Online admissions enquiries'&&role('owner','administrator')){
  const school=state.school.id,user=state.account?.id;
  const current=()=>still(run)&&state.screen===name&&state.school?.id===school&&state.account?.id===user&&role('owner','administrator');
  const [{mountPublicAdmissionsReview},{mountAdmissionsSchedule}]=await Promise.all([
   import('./school-public-admissions-review.mjs?v=1'),import('./school-admissions-status-ui.mjs?v=1')]);
  if(!current())return;
  screen.innerHTML=title(name,'Review private online enquiries without enrolling or accepting a student.');
  const pane=document.createElement('section');pane.className='stack';screen.append(pane);
  const controls=document.createElement('section'),enquiries=document.createElement('section');
  pane.append(controls,enquiries);
  await Promise.all([
   mountAdmissionsSchedule(controls,{current,call:params=>{if(!current())throw new ApiError(403);
    return rpc('schools_public_admissions_schedule',{...params,p_school_id:school});}}),
   mountPublicAdmissionsReview(enquiries,{current,call:params=>{if(!current())throw new ApiError(403);
    return rpc('schools_review_public_admissions',{...params,p_school_id:school});}})
  ]);
  return;
 }
 if(name==='Recruitment'&&role('owner','administrator')){
  const school=state.school.id,account=state.account?.id,branch=state.branch?.id??null;
  const current=()=>still(run)&&state.screen===name&&state.school?.id===school&&state.account?.id===account&&
   (state.branch?.id??null)===branch&&role('owner','administrator');
  const {mountSchoolRecruitment}=await import('./school-recruitment.mjs?v=1');if(!current())return;
  screen.innerHTML=title(name,'Create school-wide vacancies and review private applications.');
  const pane=document.createElement('section');screen.append(pane);
  await mountSchoolRecruitment(pane,{current,errorText:e=>e?.code==='40001'?'This record changed. Refresh recruitment and try again.':nameError(e),
   call:(action,input)=>{if(!current()||!['vacancies','applications','create','edit','publish','close','review'].includes(action))throw new ApiError(403);
    return rpc('schools_manage_recruitment',{p_school_id:school,p_action:action,p_input:input});}
  });return;
 }
 if(state.branch&&branchTools&&name!=='Subjects'&&!planner&&!branchTools.scopedPages.has(name)){
  screen.innerHTML=title(name,'Selected branch: '+state.branch.name)+
   '<section class="card"><h2>School-wide view</h2><p>This page does not have a branch-specific view. To avoid mixing records, no school-wide data is shown while a branch is selected.</p><button type="button" class="quiet" id="branch-scope-settings">Choose a different view</button></section>';
  $('branch-scope-settings')?.addEventListener('click',openBranchPicker);
  return;
 }

 if(planner){
  const school=state.school.id, scoped=state.branch?.id??null, token=state.token;
  const active=()=>still(run)&&state.school?.id===school&&(state.branch?.id??null)===scoped&&state.screen===name&&can.Classes();
  const call=(route,values)=>{if(!active()||(scoped&&values.p_branch_id!==scoped))throw new ApiError(403);return api('/rest/v1/rpc/'+route,{method:'POST',body:{...values,p_school_id:school},token});};
  const [ui,branches]=await Promise.all([name==='Timetable draft'?import('./school-timetable-review.mjs?v=exact-start-1'):import('./school-timetable-planner.mjs?v=exact-start-1'),records('school_branches','id,name',{school,limit:250,order:'name.asc,id.asc',allBranches:true})]);
  if(!active())return;
  const allowed=branches.filter(b=>!scoped||scoped===b.id);
  const draft=name==='Timetable draft';
  screen.innerHTML=title(draft?'Timetable':name,name==='Timetable settings'?'Configure weekly lessons and a branch break. Teacher links come from Teachers and Classes.':draft?'Review or publish the saved draft for this branch.':'Generate a timetable and review it in Timetable draft before publishing.')+
   (draft?timetableToolbar('draft'):'<div class="row tenant-actions">'+button('Back to timetable','Timetable')+'</div>')+'<div id="timetable-planner" class="stack"></div>';
  const all=async(table,columns,order,filters={})=>{
   const result=[];for(let offset=0;offset<=3000;offset+=250){
    if(!active())return result;
    const batch=await records(table,columns,{school,limit:250,offset,order,filters,allBranches:true});
    if(!Array.isArray(batch))throw new ApiError(502);
    result.push(...batch);if(result.length>3000)throw new ApiError(413);
    if(batch.length<250)return result;
   }
   return result;
  };
  const config={
   mode:name==='Timetable settings'?'settings':'preview',branches:allowed,initial:scoped??plannerBranch,active,rpc:call,errorText:nameError,
   navigate:(page,branch)=>{if(active())void openPage(page,'',null,null,branch);},
   load:async branch=>{
    if(!active()||!allowed.some(b=>b.id===branch))throw new ApiError(403);

    const [plan,rooms,rolling,draftState]=await Promise.all([
     call('schools_load_timetable_plan',{p_branch_id:branch}),
     all('school_timetable_rooms','room_key,label,available','label.asc,room_key.asc',{branch_id:branch}),

     name==='Create timetable'?call('schools_rolling_timetable_control',{p_branch_id:branch}):null,
     name==='Create timetable'?call('schools_timetable_draft_checkout',{p_branch_id:branch,p_action:'read'}):null
    ]);
    if(name==='Create timetable')return {plan,rooms,rolling,draftState};
    const [classes,links,teachers,seedQualifications]=await Promise.all([
     all('school_classes',core.school_classes,'name.asc,id.asc',{branch_id:branch}),
     all('school_class_subjects','class_id,subject_id,school_subjects(name),scope:school_classes!inner(branch_id)','class_id.asc,subject_id.asc',{'scope.branch_id':branch}),
     api('/rest/v1/rpc/schools_timetable_teachers',{method:'POST',body:{p_school_id:school},token}),
     plan.config?[]:all('school_teacher_subjects','class_id,subject_id,teacher_user_id,scope:school_class_subjects!inner(class_scope:school_classes!inner(branch_id))',
      'class_id.asc,subject_id.asc,teacher_user_id.asc',{'scope.class_scope.branch_id':branch}).catch(()=>[])
    ]);
    if(!active())throw new ApiError(403);
    const classIds=new Set(classes.map(c=>c.id));
    return {plan,rooms,classes,subjects:links.filter(r=>classIds.has(r.class_id)).map(r=>({...r,subject_name:r.school_subjects?.name})),
     teachers:teachers.filter(r=>r.membership_active&&uuid(r.user_id)).map((r,i)=>({id:r.user_id,name:teacherLabel(r,i)})),
     seedQualifications:seedQualifications.filter(r=>classIds.has(r.class_id))};

   }
  };
  reportCleanup=name==='Timetable draft'?
   ui.mountDraftWorkbench($('timetable-planner'),{...config,loadChoices:config.load,go:config.navigate}):
   ui.mountTimetablePlanner($('timetable-planner'),config);
  return;
 }
 if(name==='My Class'){await studentClassPage(run,notice);return;}
 if(name==='Classes'&&guardianOnly()){
  const school=state.school.id,user=state.account?.id;
  const current=()=>still(run)&&state.screen==='Classes'&&state.school?.id===school&&state.account?.id===user&&guardianOnly();
  const {mountGuardianClasses}=await import('./school-guardian-classes.mjs?v=2');
  if(!current())return;
  screen.innerHTML=title('Classes','See the classes your linked children are enrolled in.');
  const pane=document.createElement('section');pane.className='stack';screen.append(pane);
  const read=signal=>{
   if(!current())throw new ApiError(403);
   return api('/rest/v1/rpc/schools_guardian_classes',{method:'POST',signal,body:{p_school_id:school}});
  };
  const view=await mountGuardianClasses(pane,{current,initial:state.classDetail,read:()=>read()});
  if(current()&&typeof view?.refresh==='function'){
   try{
    const {createWorkspaceFreshness}=await import('./school-live-freshness.mjs?v=1');
    if(!current())return;
    const live=createWorkspaceFreshness({
     getScope:()=>current()?{schoolId:school,accountId:user,viewKey:'Guardian classes'}:null,
     mayRefresh:()=>!pane.contains?.(document.activeElement),
     read:async({signal})=>{
      let data;
      try{data=await read(signal);}
      catch(error){if(error?.status===403||error?.code==='42501')data=[];else throw error;}
      const serial=JSON.stringify(data);let hash=0;
      for(let i=0;i<serial.length;i++)hash=(Math.imul(hash,31)+serial.charCodeAt(i))|0;
      return {stamp:serial.length+':'+hash,data};
     },
     apply:({data})=>{if(current())void view.refresh(data);}
    });
    reportCleanup=()=>live.stop();live.start();
   }catch{}
  }
  return;
 }
 if(name==='Classes'){await classDirectoryPage(run,notice,state.classDetail,offset);return;}
 if(name==='Teachers'){
  const school=state.school.id,branch=state.branch?.id??null,branchName=state.branch?.name??null,token=state.token;
  const active=()=>still(run)&&state.screen===name&&state.school?.id===school&&(state.branch?.id??null)===branch&&can.Classes();
  const mod=await import('./school-teachers.mjs?v=staff-avatars-1');if(!active())return;
  screen.innerHTML=title(name,intros[name])+'<div id="teachers-panel" class="stack"></div>'+refreshButtons();
  const accessCall=(method,teacherId,patch={})=>{
   if(!active()||!role('owner')||!uuid(teacherId))throw new ApiError(403);
   return rpc(method,{p_school_id:school,p_teacher_id:teacherId,...patch});
  };
  const canEditPayRules=()=>role('owner','administrator');
  const mountPayRules=canEditPayRules()?async(pane,teacherId,visible)=>{
   const current=()=>visible()&&active()&&canEditPayRules()&&uuid(teacherId);
   const {mountTeacherPayRules}=await import('./school-teacher-pay-rules.mjs?v=individual-salary-1');if(!current())return;
   return mountTeacherPayRules(pane,{schoolId:school,teacherId,url:host,key,getToken:tokenForSchoolPage(current),showExistingTemplate:true});
  }:null;
  const legacyMarkKey='mark_publish_attendance';
  const legacyRead=id=>accessCall('schools_teacher_panel_access',id);
  const readActions=async id=>{
   const [registered,legacy]=await Promise.all([accessCall('schools_teacher_action_grants',id),legacyRead(id)]);
   if(!active()||!Array.isArray(registered?.actions)||typeof legacy?.can_mark_attendance!=='boolean')throw new ApiError(502);
   const existingMark={key:legacyMarkKey,label:'Mark and publish attendance',description:'Mark and publish attendance for assigned lessons within their usual editing window.',allowed:legacy.can_mark_attendance};
   return {actions:[existingMark,...registered.actions]};
  };
  await mod.mountSchoolTeachers($('teachers-panel'),{active,branchName,loadAvatars:(roster,offset)=>staffDirectoryPhotoBatch(school,'teachers',roster,offset,active),errorText:e=>e?.code==='42501'?'Owner verification is required. Verify with your authenticator, then try again.':nameError(e),mountPayRules,actionAccess:role('owner')?{
   read:readActions,
   save:async (id,action,allowed)=>{
    if(!active()||!role('owner')||typeof allowed!=='boolean'||!/^[a-z][a-z0-9_]{1,62}$/.test(action??''))throw new ApiError(403);
    if(action===legacyMarkKey){
     const before=await legacyRead(id);if(!Array.isArray(before?.panels))throw new ApiError(502);
     await accessCall('schools_set_teacher_panel_access',id,{p_panels:before.panels,p_can_mark_attendance:allowed});
    }else await accessCall('schools_teacher_action_grants',id,{p_action:action,p_allowed:allowed});
    return readActions(id);
   }
  }:null,call:values=>{
   if(!active())throw new ApiError(403);
   return api('/rest/v1/rpc/schools_teachers_workspace',{method:'POST',body:{...values,p_school_id:school,p_branch_id:branch},token});
  }});
  return;
 }
 if(name==='Leave'&&guardianOnly()){
  const school=state.school.id,user=state.account?.id;
  const current=()=>still(run)&&state.screen===name&&state.school?.id===school&&state.account?.id===user&&guardianOnly();
  const {mountGuardianLeave}=await import('./school-guardian-leave.mjs?v=batch-1');
  if(!current())return;
  screen.innerHTML=title(name,'Request time off for a linked child and track the school’s decision.');
  const pane=document.createElement('section');pane.className='stack';screen.append(pane);
  const allowed=new Set(['schools_guardian_attendance_children','schools_guardian_leave_workspace','schools_request_guardian_leave_range','schools_request_guardian_leave_batch']);
  await mountGuardianLeave(pane,{current,errorText:nameError,call:(method,params={})=>{
   if(!current()||!allowed.has(method))throw new ApiError(403);
   return rpc(method,{...params,p_school_id:school});
  }});
  return;
 }
 if(name==='Leave'){
  const school=state.school?.id,branch=state.branch?.id??null;
  const current=()=>still(run)&&state.screen==='Leave'&&state.school?.id===school&&(state.branch?.id??null)===branch&&read.Leave();
  const mod=await import('./school-student-leave.mjs?v=student-leave-ui-1');if(!current())return;
  screen.innerHTML=title(name,studentOnly()?'Request time off and track your requests.':'Request student leave or review requests for your school.');
  const pane=document.createElement('section');pane.className='stack';screen.append(pane);
  const allowed=new Set(['schools_student_leave_workspace','schools_request_student_leave','schools_request_student_leave_range','schools_review_student_leave']);
  await mod.mountStudentLeave(pane,{branchId:branch,requestAllowed:role('student'),reviewAllowed:mayReviewStudentLeave(),current,errorText:nameError,
   rpc:(method,body)=>{if(!current()||!allowed.has(method)||['schools_request_student_leave','schools_request_student_leave_range'].includes(method)&&!role('student')||method==='schools_review_student_leave'&&!mayReviewStudentLeave())throw new ApiError(403);
    return rpc(method,{...body,p_school_id:school});}
  });
  return;
 }
 if(name==='Child Performance'&&guardianOnly()){
  const school=state.school.id,user=state.account?.id;
  const current=()=>still(run)&&state.screen===name&&state.school?.id===school&&state.account?.id===user&&guardianOnly();
  const {mountGuardianPerformance}=await import('./school-guardian-performance.mjs?v=1');
  if(!current())return;
  screen.innerHTML=title(name,'Published assessment results and attendance trends for your linked children.');
  const pane=document.createElement('section');pane.className='stack';screen.append(pane);
  const allow=new Set(['schools_guardian_attendance_children','schools_guardian_assessment_performance','schools_guardian_performance_attendance']);
  await mountGuardianPerformance(pane,{current,errorText:nameError,call:(method,params={})=>{
   if(!current()||!allow.has(method))throw new ApiError(403);
   return rpc(method,{...params,p_school_id:school});
  }});
  return;
 }
 if(name==='My performance'&&!role('teacher')){
  const school=state.school.id;
  const current=()=>still(run)&&state.screen===name&&state.school?.id===school&&role('student');
  screen.innerHTML=title(name,'Your exams, assignments, quizzes, in-class tests and attendance trends.');
  const stack=document.createElement('div'),attendance=document.createElement('section'),results=document.createElement('section');
  stack.className='stack';attendance.id='my-performance-attendance';results.id='my-performance-results';
  stack.append(results,attendance);screen.append(stack);
  try{
   const [rate,performance]=await Promise.all([import('./school-student-attendance-rate.mjs?v=2'),import('./school-student-performance.mjs?v=unified-1')]);
   if(!current())return;
   await Promise.all([
    rate.mountStudentAttendanceRate(attendance,{current,errorText:nameError,
     call:(method,{p_period,p_anchor})=>{if(!current()||method!=='schools_my_attendance_summary')throw new ApiError(403);
      return rpc(method,{p_school_id:school,p_period,p_anchor});}}),
    performance.mountStudentPerformance(results,{current,studentId:null,branchId:null,errorText:nameError,
     call:(method,{p_limit,p_offset})=>{if(!current()||method!=='schools_assessment_performance')throw new ApiError(403);
      return rpc(method,{p_school_id:school,p_student_id:null,p_branch_id:null,p_limit,p_offset});}})
   ]);
  }catch(error){if(current())attendance.textContent=nameError(error);}
  return;
 }
 if(name==='Attendance'&&guardianOnly()){
  const school=state.school.id,user=state.account?.id;
  const current=()=>still(run)&&state.screen==='Attendance'&&state.school?.id===school&&state.account?.id===user&&guardianOnly();
  const {mountGuardianAttendanceCalendar}=await import('./school-guardian-attendance.mjs?v=1');
  if(!current())return;
  screen.innerHTML=title('Attendance','See monthly attendance and individual lesson marks for your linked children.');
  const pane=document.createElement('section');pane.className='stack';screen.append(pane);
  const allowed=new Set(['schools_guardian_attendance_children','schools_guardian_attendance_summary','schools_guardian_attendance_day']);
  await mountGuardianAttendanceCalendar(pane,{current,errorText:nameError,call:(method,params={})=>{
   if(!current()||!allowed.has(method))throw new ApiError(403);
   return rpc(method,{...params,p_school_id:school});
  }});
  return;
 }
 if(name==='Attendance'&&role('student')&&!can.Attendance()){
  const school=state.school.id;
  const current=()=>still(run)&&state.screen===name&&state.school?.id===school&&role('student')&&!can.Attendance();
  screen.innerHTML=title(name,'See your lesson attendance by date. For the overall day-based rate, open My performance.');
  const pane=document.createElement('section');pane.className='stack';pane.id='my-attendance-calendar';screen.append(pane);
  try{
   const {mountStudentAttendanceCalendar}=await import('./school-student-attendance-calendar.mjs?v=lesson-colors-1');if(!current())return;
   await mountStudentAttendanceCalendar(pane,{current,errorText:nameError,
    rpc:(method,{p_anchor,p_day})=>{
     if(!current())throw new ApiError(403);
     if(method==='schools_my_attendance_summary')return rpc(method,{p_school_id:school,p_period:'month',p_anchor});
     if(method==='schools_my_attendance_day'&&typeof p_day==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(p_day))
      return rpc(method,{p_school_id:school,p_day});
     throw new ApiError(403);
    }});
  }catch(error){if(current())pane.textContent=nameError(error);}
  return;
 }
 if(name==='Attendance'){
  const schoolId=state.school.id,token=state.token,branch=state.branch?.id??null;
  const active=()=>still(run)&&state.school?.id===schoolId&&state.screen===name&&(state.branch?.id??null)===branch;
  const request=(path,options={})=>{if(!active())throw new ApiError(403);return api(path,{...options,token});};
  const backend=(key,body)=>request('/rest/v1/rpc/'+key,{method:'POST',body});
  const read=(table,columns,{limit=50,offset=0,order,filters={}}={})=>{
   const params=new URLSearchParams({select:columns,school_id:'eq.'+schoolId,limit:String(limit),offset:String(offset),...filters});
   if(order)params.set('order',order);
   if(branch)branchTools.branchQuery(table,params,branch);
   return request('/rest/v1/'+table+'?'+params);
  };
  const mod=await import('./school-attendance.mjs?v=teacher-locked-actions-1');if(!active())return;
  screen.innerHTML=title(name,classId?'Attendance for the selected class only.':'Attendance by class, subject and scheduled period.')+(notice?'<div class="note" role="status">'+escapeText(notice)+'</div>':'');
  const pane=document.createElement('section');pane.className='card';screen.append(pane);
  await mod.mountSchoolsAttendance(pane,{school:schoolId,schoolName:state.school.name,branchName:state.branch?.name,roles:state.members.filter(m=>m.school_id===schoolId&&m.active!==false).map(m=>m.role),teacherLockedCorrection:teacherAction('attendance_correct_locked'),rpc:backend,records:read,live:active,branchId:branch,initialClass:classId,onReturnToClass:classId?()=>{if(active())void openPage('Classes','',null,classId);}:null});return;
 }
 if(name==='Membership access'){
  const schoolId=state.school.id;
  const rows=await rpc('schools_membership_gate',{});if(!still(run))return;
  const row=Array.isArray(rows)?rows.find(item=>item.school_id===schoolId):null;
  if(!row){screen.innerHTML=title('No school access','This school is no longer linked to your account.');return;}
  state.school.gate=row;
  if(row.access_allowed===true){
   const members=await records('school_memberships','school_id,role,active',{school:schoolId,filters:{active:'true',user_id:state.account.id},limit:300});if(!still(run))return;
   state.members=state.members.filter(m=>m.school_id!==schoolId).concat(Array.isArray(members)?members:[]);
   switchTenant(schoolId);return;
  }
  const {mountMembershipGate}=await import('./school-memberships.mjs?v=membership-approval-4');if(!still(run))return;
  screen.innerHTML=title('School membership','Your sign-in is complete. A current membership is required to open the school workspace.');
  const pane=document.createElement('div');pane.className='stack';screen.append(pane);
  mountMembershipGate(pane,{gate:row,request:planId=>{if(!still(run))throw new ApiError(403);return rpc('schools_request_membership',{p_school_id:schoolId,p_plan_id:planId});},refresh:()=>{if(still(run))void openPage(name);}});return;
 }
 if(name==='School controls'&&inPlatform()){
  const school=state.platformScope,account=state.account?.id;
  const active=()=>still(run)&&inPlatform()&&state.screen===name&&state.account?.id===account&&state.platformScope?.id===school?.id;
  const {mountPlatformSchoolControls}=await import('./school-platform-school-controls.mjs?v=1');if(!active())return;
  screen.innerHTML=title(name,school?'Manage platform access and settings for '+school.name+'.':'Choose a school to see its settings and readiness.');
  const root=document.createElement('section');root.className='stack';screen.append(root);
  await mountPlatformSchoolControls(root,{school,active,errorText:nameError,
   read:()=>{if(!active()||!uuid(school?.id))throw new ApiError(403);return rpc('schools_platform_school_controls',{p_school_id:school.id});},
   go:target=>{if(active()&&['School access','Membership plans','Requests','Audit history','Platform schools'].includes(target))void openPage(target);}
  });
  return;
 }
 if(['School access','Platform overview','Audit history'].includes(name)){
  if(!state.platform||state.school?.id!=='_platform')return;
  const tools=await import('./platform-admin.mjs?v=overview-charts-1');if(!still(run))return;
  const token=state.token,chosen=state.platformScope;
  const routeCurrent=()=>still(run)&&inPlatform()&&state.screen===name&&state.platformScope?.id===chosen?.id;
  const descriptions={'School access':'Set up the first owner, choose school features, and review existing staff access.','Platform overview':'Aggregate counts across the platform without showing private student records.','Audit history':chosen?'Review management events for '+chosen.name+'.':'Review platform and school management events across all schools.'};
  screen.innerHTML=title(name,descriptions[name]);const root=document.createElement('section');root.className='card platform-admin-card';screen.append(root);
  await tools.mountPlatformAdmin(root,{view:name,school:chosen,active:routeCurrent,errorText:nameError,
    rpc:(route,body)=>{if(!routeCurrent())throw new ApiError(403);return api('/rest/v1/rpc/'+route,{method:'POST',body,token});},inviteBlockedLabel:typeof cfg.sessionOrigin==='string'&&cfg.sessionOrigin===window.location?.origin?'New owner invitations need a verified school email sender. Until it is configured, link an existing confirmed Owner below.':'Use the dedicated Schools site to set up an invitation.',provisionOwner:cfg.firstOwnerInvitesReady===true&&cfg.sessionOrigin===window.location?.origin?body=>api('/functions/v1/schools-first-owner',{method:'POST',body,token,timeoutMs:45000}):null});return;
 }
 if(name==='Admissions'){
  const school=state.school?.id,branch=state.branch?.id??null,token=state.token;
  const current=()=>still(run)&&state.school?.id===school&&(state.branch?.id??null)===branch&&state.screen===name;
  const [mod,branches]=await Promise.all([
   import('./school-admissions.mjs?v=simpler-result-details-1'),
   records('school_branches',core.school_branches,{school,limit:250,order:'name.asc'})
  ]);
  if(!current())return;
  screen.innerHTML=title(name,'Collect private applications, review decisions and enrol into the selected branch.');
  const pane=document.createElement('div');screen.append(pane);
  const scopedRpc=(route,body)=>{
   if(!current())throw new ApiError(403);
   return api('/rest/v1/rpc/'+route,{method:'POST',body:{...body,p_school_id:school},token});
  };
  reportCleanup=mod.mountAdmissions(pane,{
   rpc:scopedRpc,branches,branchId:branch,manager:role(...managers),owner:role('owner'),active:current,errorText:nameError,
   readClasses:selected=>{if(!current()||(branch&&branch!==selected))throw new ApiError(403);
    return records('school_classes',core.school_classes,{school,limit:250,order:'name.asc,academic_year.desc',filters:{branch_id:selected}});
   },
   openStudent:(id,number)=>{if(current()&&uuid(id)){state.page.Students=0;void openPage('Students','Student record · '+String(number??'').slice(0,45),id);}},
   resultCard:cfg.sessionOrigin===window.location?.origin&&role('owner')
    ?(action,applicationId,file)=>{if(!current())throw new ApiError(403);return admissionsResultTransfer({action,applicationId,file,school,token,current});}
    :null,
   requestInvite:cfg.onboardingInvitesReady===true&&cfg.sessionOrigin===window.location?.origin&&role('owner')
    ?body=>{if(!current())throw new ApiError(403);
      return api('/functions/v1/schools-onboarding-invites',{method:'POST',body:{...body,school_id:school},token,timeoutMs:45000});}
    :null
  });
  return;
 }
 if(name==='Staff time'){
 const records=await loadStaffTime(offset);if(!still(run))return;
 const importAllowed=()=>role('owner','administrator','hr_manager');
 state.cache=records;screen.innerHTML=title(name,intros[name])+(notice?'<div class="note" role="status">'+escapeText(notice)+'</div>':'')+'<div class="stack"><div id="staff-time-records" class="stack">'+drawStaffTime(records,offset)+'</div>'+(importAllowed()?'<section id="staff-time-import" class="card"></section>':'')+refreshButtons()+'</div>';
 if(importAllowed()){
  const school=state.school.id,active=()=>still(run)&&state.school?.id===school&&state.screen==='Staff time'&&importAllowed();
  try{
   const {mountStaffTimeImport}=await import('./school-staff-time-import.mjs?v=1');
   const pane=$('staff-time-import');
   if(pane&&active())mountStaffTimeImport(pane,{active,call:(method,body)=>{if(!active())throw new ApiError(403);return rpc(method,{...body,p_school_id:school});},
    onImported:async()=>{try{
     const fresh=await loadStaffTime(0);if(!active())return;const list=$('staff-time-records');
     if(list){state.page['Staff time']=0;state.cache=fresh;list.innerHTML=drawStaffTime(fresh,0);}
    }catch{if(active()){const refresh=screen.querySelector('[data-refresh]');if(refresh)refresh.textContent='Refresh to see imported times';}}}});
  }catch{if(active()&&$('staff-time-import'))$('staff-time-import').textContent='Staff time import could not load.';}
 }
 return;
 }
 if(name==='Fees & finance'&&guardianOnly()){
  const school=state.school.id,user=state.account?.id;
  const current=()=>still(run)&&state.screen===name&&state.school?.id===school&&state.account?.id===user&&guardianOnly();
  const {mountParentFees}=await import('./school-parent-fees.mjs?v=guardian-documents-1');
  if(!current())return;
  screen.innerHTML=title(name,'View monthly bills, download invoices, and see school payment options for your linked children.');
  const pane=document.createElement('section');pane.className='stack';screen.append(pane);
  await mountParentFees(pane,{active:current,read:(studentId=null,offset=0)=>{
   if(!current()||(studentId!==null&&!uuid(studentId))||!Number.isSafeInteger(offset)||offset<0)throw new ApiError(403);
   return rpc('schools_parent_fee_overview',{p_school_id:school,p_student_id:studentId,p_offset:offset});
  },readDocument:(studentId,invoiceId)=>{
   if(!current()||!uuid(studentId)||!uuid(invoiceId))throw new ApiError(403);
   return rpc('schools_parent_fee_document',{p_school_id:school,p_student_id:studentId,p_invoice_id:invoiceId});
  }});

  return;
 }
 if(name==='Timetable'&&guardianOnly()){
  const school=state.school.id,user=state.account?.id;
  const current=()=>still(run)&&state.screen===name&&state.school?.id===school&&state.account?.id===user&&guardianOnly();
  const {mountGuardianTimetable}=await import('./school-guardian-timetable.mjs?v=live-refresh-1');
  if(!current())return;
  screen.innerHTML=title(name,'See the published daily schedule for your linked children.');
  const pane=document.createElement('section');pane.className='stack';screen.append(pane);
  const allowed=new Set(['schools_guardian_attendance_children','schools_guardian_timetable_day']);
  const cleanup=await mountGuardianTimetable(pane,{current,errorText:nameError,freshnessScope:{schoolId:school,accountId:user},call:(method,params={},{signal}={})=>{
   if(!current()||!allowed.has(method))throw new ApiError(403);
   return api('/rest/v1/rpc/'+method,{method:'POST',signal,body:{...params,p_school_id:school}});
  }});
  if(current())reportCleanup=cleanup;else if(typeof cleanup==='function')cleanup();
  return;
 }
 if(name==='Timetable'&&studentOnly()){
  const school=state.school.id;
  const data=await rpc('schools_my_timetable',{p_school_id:school});
  if(!still(run)||state.school?.id!==school||state.screen!==name)return;
  screen.innerHTML=title('My timetable','See today’s periods and your upcoming lessons.')+
   '<section id="timetable-today" class="card"></section>'+
   (data?.rolling_active===true?'<section class="card"><h2>Current class</h2><div id="student-current-lesson"></div></section>':'')+
   '<div id="published-timetable"></div>'+refreshButtons();
  const update=()=>{
   if(!still(run)||state.school?.id!==school||state.screen!==name)return;
   const elapsed=performance.now()-opened, now=serverTime+elapsed;
   const {current}=studentLessonGroups(data?.lessons,now);
   const drawRows=rows=>table(['Subject','Class','Starts','Ends','Room'],rows.map(row=>[
    escapeText(row.subject),escapeText(row.class_name),escapeText(lessonDate(row.begins_at,data?.time_zone)),
    escapeText(lessonDate(row.ends_at,data?.time_zone)),escapeText(row.room||'Room not assigned')
   ]));
   const hall=$('student-current-lesson');
   if(hall)hall.innerHTML=current.length?drawRows(current):empty('No class is in progress right now.');
  };
  const opened=performance.now(), parsed=Date.parse(data?.server_now), serverTime=Number.isFinite(parsed)?parsed:Date.now();
  update();const timer=setInterval(update,10000);
  document.addEventListener('visibilitychange',update);
  reportCleanup=()=>{clearInterval(timer);document.removeEventListener('visibilitychange',update);};
  await setupPublishedSchedule(run,'my-timetable');return;
 }
 if(name==='Timetable draft'){
 const [classes,subjects]=await Promise.all([
 records('school_classes',core.school_classes,{limit:200,order:'name.asc'}),
 records('school_subjects','id,name',{limit:200,order:'name.asc'})
 ]);
 if(!still(run))return;
 state.cache={classes,subjects,draft:null,teachers:new Set(),activeClass:null};
 screen.innerHTML=title(name,intros[name])+'<div class="stack">'+drawTimetableDraft(classes,subjects)+refreshButtons()+'</div>';
 setupDraftClass();return;
 }
 if(name==='My performance'&&role('teacher')&&!studentOnly()){
  const schoolId=state.school.id,user=state.account?.id;
  const current=()=>still(run)&&state.screen===name&&state.school?.id===schoolId&&state.account?.id===user&&role('teacher');
  const call=method=>{
   if(!current()||!['schools_my_teacher_attendance_summary','schools_my_teacher_feedback_summary'].includes(method))throw new ApiError(403);
   return rpc(method,{p_school_id:schoolId});
  };
  const {mountTeacherPerformance}=await import('./school-teacher-performance.mjs?v=1');if(!current())return;
  screen.innerHTML=title('My performance','Your staff attendance and anonymous student feedback.');
  const pane=document.createElement('section');pane.className='stack';screen.append(pane);
  await mountTeacherPerformance(pane,{current,call});
  return;
 }
 if(name==='Lesson Feedback'||name==='School Performance'){
  const schoolId=state.school.id,user=state.account?.id;
  const student=name==='Lesson Feedback',eligible=()=>student?studentOnly():role('owner','administrator');
  const current=()=>still(run)&&state.screen===name&&state.school?.id===schoolId&&state.account?.id===user&&eligible();
  const call=(method,params={})=>{
   if(!current()||!(student?['schools_my_lesson_feedback','schools_submit_lesson_feedback']:['schools_school_feedback_summary']).includes(method))throw new ApiError(403);
   return rpc(method,{...params,p_school_id:schoolId});
  };
  const ui=await import('./school-lesson-feedback.mjs?v=1');if(!current())return;
  screen.innerHTML=title(name,student?'Share optional feedback after an attended class.':'Anonymous monthly ratings for the school environment and resources.');
  const pane=document.createElement('section');pane.className='stack';screen.append(pane);
  if(student)await ui.mountLessonFeedback(pane,{current,call});
  else await ui.mountSchoolPerformance(pane,{current,call});
  return;
 }
 if(name==='Documents'){
 const row=await loadDocumentIndex(offset);if(!still(run))return;
 state.cache=row;
 screen.innerHTML=title(name,intros[name])+(notice?'<div class="note" role="status">'+escapeText(notice)+'</div>':'')+'<div class="stack">'+drawDocuments(row,offset)+'<section id="policyTransfer" class="card" hidden></section>'+refreshButtons()+'</div>';
 const origin=window.location?.origin, configured=window.SCHOOLS_POLICY_FILE_ORIGIN, schoolId=state.school?.id;
 const isCurrent=()=>still(run)&&state.screen===name&&state.school?.id===schoolId&&role('owner','administrator');
 if(configured&&origin===configured&&host&&isCurrent()){
  try {
   const policy=await import('./school-policy-transfer.mjs?v=private-pdf-pilot-1');
   if(isCurrent()&&policy.allowed(origin,configured))reportCleanup=policy.mount($('policyTransfer'),{rpc,rows:row.docs,origin,configured,host,key,token:state.token,getToken:tokenForSchoolPage(isCurrent),schoolId,isCurrent});
  } catch { /* Preserve the metadata register when transfers are unavailable. */ }
 }
 return;
 }
 if(['Inventory','Visitors','Payroll','Family services','Calendar','Progression & alumni','Canteen','Hostel','Nurse follow-ups'].includes(name)){
 const token=state.token, schoolId=state.school?.id;
 const ownRoles=state.members.filter(m=>m.school_id===schoolId).map(m=>m.role);
 const getToken=tokenForSchoolPage(()=>still(run)&&state.school?.id===schoolId&&state.screen===name);
 const routeApi=(path,options={})=>{
  if(!still(run)||state.school?.id!==schoolId||state.screen!==name)throw new ApiError(403);
  return api(path,{...options,token});
 };
 const routeRpc=(key,body)=>routeApi('/rest/v1/rpc/'+key,{method:'POST',body});
 screen.innerHTML=title(name,intros[name]);
 const pane=document.createElement('div');pane.className='card';screen.append(pane);
 if(name==='Inventory'||name==='Visitors'){
  const mod=await import('./school-inventory-visitors.mjs');if(!still(run))return;
  await mod.mountSchoolInventoryVisitors(pane,{url:host,key,token,getToken,schoolId,roles:ownRoles,mode:name==='Visitors'?'visitors':'inventory'});
 }else if(name==='Canteen'||name==='Hostel'){
  const mod=await import('./school-campus-services.mjs');if(!still(run))return;
  await mod.mountSchoolCampusServices(pane,{url:host,key,token,getToken,schoolId,roles:ownRoles,mode:name==='Hostel'?'hostel':'canteen'});
 }else if(name==='Calendar'||name==='Progression & alumni'){
  await import('./school-calendar-progression.js?v=event-export-1');if(!still(run))return;
  if(name==='Progression & alumni')pane.insertAdjacentHTML('beforebegin',button('Back to Students','Students'));
  reportCleanup=window.mountSchoolsCalendarProgression(pane,{url:host,key,token,getToken,schoolId,roles:ownRoles,mode:name==='Calendar'?'calendar':'progression'});
 }else if(name==='Nurse follow-ups'){
  if(!ownRoles.includes('nurse'))return;
  const availability=await routeRpc('schools_welfare_context',{p_school:schoolId});if(!still(run))return;
  if(availability?.enabled!==true){pane.innerHTML='<p class="empty">Nurse follow-up scheduling is not enabled for this school.</p>';return;}
  const mod=await import('./school-welfare.mjs');if(!still(run))return;
  await mod.mountSchoolWelfare(pane,{url:host,key,token,getToken,schoolId,roles:ownRoles});
 }else if(name==='Payroll'){
  const mod=await import('./school-monthly-payroll.mjs?v=live-payroll-credit-1');if(!still(run))return;
  const viewer=state.account?.id;
  await mod.mountMonthlyPayroll(pane,{api:routeApi,rpc:routeRpc,schoolId,canPrepare:role('owner','administrator','accountant','hr_manager'),canOpenTeachers:can.Classes(),
   onOwnCreditShown:async ({employeeId,month})=>{
    if(!still(run)||state.screen!==name||state.school?.id!==schoolId||state.account?.id!==viewer||!viewer||employeeId!==viewer)return;
    await rpc('schools_acknowledge_payroll_credit',{p_school_id:schoolId,p_month:month});
    schoolBadgeClock?.requestRefresh('change');
   }});

 }else await mountFamily(pane,{api:routeApi,rpc:routeRpc,schoolId,roles:ownRoles,userId:state.account?.id});
 return;
 }
 if(name==='Academic settings'){
 const data=await loadAcademicSettings();if(!still(run))return;
 state.cache=data;
 screen.innerHTML=title(name,intros[name])+(notice?'<div class="note" role="status">'+escapeText(notice)+'</div>':'')+'<div class="stack">'+drawAcademicSettings(data)+refreshButtons()+'</div>';return;
 }
 if(name==='My profile'&&role('teacher')){
  const schoolId=state.school.id;
  const current=()=>still(run)&&state.school?.id===schoolId&&state.screen==='My profile'&&role('teacher');
  const getToken=tokenForSchoolPage(current);
  screen.innerHTML=title('My profile','Manage your personal teacher profile.');
  const wrapper=ownProfileContent();void setupOwnProfilePhoto(wrapper,run);
  const pane=document.createElement('section');pane.className='teacher-my-profile';wrapper.append(pane);
  const {mountTeacherMyProfile}=await import('./school-teacher-my-profile.mjs?v=own-avatar-1');
  if(current())await mountTeacherMyProfile(pane,{schoolId,getToken,url:host,key,current,decorateAvatar:decorateOwnPhoto});
  return;
 }
 if(name==='My profile'&&!role('student')){
  if(!schoolOwnProfileAllowed())return;
  screen.innerHTML=title(name,'Manage your own profile for this school.');
  await setupOwnProfilePhoto(ownProfileContent(),run);return;
 }
 if(['Student details','My profile'].includes(name)){
  const school=state.school.id,branch=state.branch?.id??null,selected=name==='Student details'?state.studentDetail:null;
  const {mountStudentProfile}=await import('./school-student-profile.mjs?v=own-avatar-1');
  if(!still(run))return;
  const current=()=>still(run)&&state.school?.id===school&&(state.branch?.id??null)===branch&&state.screen===name&&(name==='My profile'?role('student'):manageStudentProfiles())&&(!selected||state.studentDetail===selected);
  const call=(method,params={})=>{if(!current())throw new ApiError(403);return rpc(method,{...params,p_school_id:school});};
  screen.innerHTML=title(name,name==='My profile'?'View your official details and ask the school to approve corrections.':name==='Student details'?'View and update approved details. Enrolment identifiers remain read-only.':'Review changes requested by students in this school.')+
   '<div class="row tenant-actions">'+(name==='Student details'?'<button type="button" class="quiet" data-target="Students">Back to students</button>':'')+
   (seeStudentPerformance()?'<button type="button" class="quiet" aria-haspopup="dialog" data-student-performance="'+escapeText(selected??'own')+'">Student performance</button>':'')+'</div>'+
   (seeStudentPerformance()?studentPerformanceDialog():'')+
   (notice?'<p class="note" role="status">'+escapeText(notice)+'</p>':'');
  const wrapper=name==='My profile'?ownProfileContent():screen;
  if(name==='My profile')void setupOwnProfilePhoto(wrapper,run);
  const pane=document.createElement('section');pane.className='student-profile';wrapper.append(pane);
  await mountStudentProfile(pane,{call,current,errorText:nameError,studentId:selected,own:name==='My profile',decorateAvatar:name==='My profile'?decorateOwnPhoto:null,
   onDeleted:name==='Student details'?()=>{if(current()){state.studentDetail=null;void openPage('Students','Student deleted.');}}:null,
   sendGuardian:name==='Student details'&&role('owner')&&cfg.onboardingInvitesReady===true&&cfg.sessionOrigin===window.location?.origin
    ?payload=>{if(!current()||payload.student_id!==selected||!role('owner'))throw new ApiError(403,'not_authorized');
     return api('/functions/v1/schools-onboarding-invites',{method:'POST',body:{...payload,school_id:school},timeoutMs:45000});
    }:null});
  return;
 }
 if(name==='Membership plans'||name==='School membership'||name==='Requests'){
 const requestsOnly=name==='Requests',platform=requestsOnly||name==='Membership plans';
 if(platform&&!state.platform||!platform&&!role('owner'))return;
 const token=state.token, actingSchool=state.school?.id;
 const catalog=await import('./school-memberships.mjs?v=membership-approval-4');
 if(!still(run))return;
 const boundApi=(path,options={})=>{
  if(!still(run)||state.school?.id!==actingSchool||state.screen!==name)throw new ApiError(403);
  return api(path,{...options,token});
 };
 const boundRpc=(key,body)=>boundApi('/rest/v1/rpc/'+key,{method:'POST',body});
 if(requestsOnly)void refreshPlatformRequests();
 const chosen=platform?state.platformScope:{id:actingSchool,name:state.school.name};
 screen.innerHTML=title(name,requestsOnly?(chosen?'Viewing requests for '+chosen.name+'. The pending badge counts all schools.':'Review pending platform requests across all schools.'):platform?'Create and assign memberships without initiating charges.':'View this school’s active plan and assignment history.')+
 (requestsOnly?refreshButtons():platform?'<section class="card">'+(chosen?'<p>Selected school: <strong>'+escapeText(chosen.name)+'</strong></p><button type="button" class="quiet" data-clear-plan>Clear school selection</button>':'<p>The plan catalogue is platform-wide. Choose a school to manage its membership.</p><button type="button" class="quiet" data-choose-school>Choose a school</button>')+'</section>':'');
 const element=document.createElement('div');element.className='card';element.style.marginTop='12px';screen.append(element);
 await catalog.mountMembershipPlans(element,{api:boundApi,rpc:boundRpc,platform,schoolId:chosen?.id??null,schoolName:chosen?.name,schoolStatus:chosen?.status,approvalWorkflow:platform,requestsOnly,onRequestChange:()=>refreshPlatformRequests(true)});return;
 }
 if(name==='Staff & leave'){
 const hr=await import('./school-hr-leave.mjs?v=staff-leave-tabs-2');if(!still(run))return;
 screen.innerHTML=title(name,intros[name])+(notice?'<div class="note" role="status">'+escapeText(notice)+'</div>':'');
 const element=document.createElement('div');element.className='card';screen.append(element);
 const schoolId=state.school.id,getToken=tokenForSchoolPage(()=>still(run)&&state.school?.id===schoolId&&state.screen===name);
 await hr.mountSchoolHr(element,{url:host,key,token:state.token,getToken,schoolId,userId:state.account?.id,roles:state.members.filter(m=>m.school_id===state.school.id).map(m=>m.role)});return;
 }
 if(name==='Learning'&&state.learningView==='in_class'&&role('student')&&!can.Learning()){
  const school=state.school.id;
  const active=()=>still(run)&&state.school?.id===school&&state.screen==='Learning'&&state.learningView==='in_class'&&role('student')&&!can.Learning();
  screen.innerHTML=title(name,'See your published in-class test results.')+learningModes()+
   '<section id="my-in-class-results" class="stack"><p role="status">Loading your in-class test results…</p></section>';
  const {mountStudentPerformance}=await import('./school-student-performance.mjs?v=unified-1'),panel=$('my-in-class-results');
  if(active()&&panel)await mountStudentPerformance(panel,{current:active,view:'in_class',errorText:nameError,
   call:(method,{p_limit,p_offset})=>{if(!active()||method!=='schools_my_in_class_results')throw new ApiError(403);
    return rpc(method,{p_school_id:school,p_limit,p_offset});}
  });
  return;
 }
 if(name==='Learning'&&state.learningView==='in_class'&&can.Learning()&&teacherPanelAllowed('Learning')){
  const school=state.school.id,branch=state.branch?.id??null;
  const active=()=>still(run)&&state.school?.id===school&&state.screen==='Learning'&&state.learningView==='in_class'&&(state.branch?.id??null)===branch;
  screen.innerHTML=title(name,intros[name])+learningModes()+'<section id="in-class-tests" class="card"><p role="status">Loading in-class tests…</p></section>';
  const module=await import('./school-physical-assessments.mjs?v=1'),panel=$('in-class-tests');
  if(active()&&panel)await module.mountPhysicalAssessments(panel,{school,branch,active,rpc,errorText:nameError});
  return;
 }
 if(name==='Exams'&&guardianOnly()){
  const school=state.school.id,user=state.account?.id;
  const current=()=>still(run)&&state.screen===name&&state.school?.id===school&&state.account?.id===user&&guardianOnly();
  const {mountGuardianExams}=await import('./school-guardian-exams.mjs?v=1');
  if(!current())return;
  screen.innerHTML=title(name,'See scheduled exams and published results for your linked children.');
  const pane=document.createElement('section');pane.className='stack';screen.append(pane);
  await mountGuardianExams(pane,{current,listChildren:()=>{
   if(!current())throw new ApiError(403);
   return rpc('schools_guardian_attendance_children',{p_school_id:school});
  },read:(child,view,limit=51,offset=0)=>{
   if(!current()||!uuid(child)||!['ongoing','upcoming','past','results'].includes(view)||!Number.isInteger(limit)||limit<1||limit>51||!Number.isInteger(offset)||offset<0||offset>10000)throw new ApiError(403);
   return rpc('schools_guardian_exam_feed',{p_school_id:school,p_student_id:child,p_view:view,p_limit:limit,p_offset:offset});
  }});
  return;
 }
 if(name==='Exams'){
  const school=state.school.id,branch=state.branch?.id??null,editable=can.Exams(),teacher=role('teacher'),owner=role('owner');
  const active=()=>still(run)&&state.school?.id===school&&state.screen===name&&(state.branch?.id??null)===branch&&teacherPanelAllowed('Exams');
  const call=(method,values)=>{if(!active())throw new ApiError(403);return rpc(method,{p_school_id:school,...values});};
  const all=async(table,columns,filters,order)=>{
   const out=[];
   for(let offset=0;offset<5000;offset+=250){
    if(!active())throw new ApiError(403);
    const rows=await records(table,columns,{school,filters,order,limit:250,offset});
    if(!Array.isArray(rows))throw new ApiError(502);
    out.push(...rows);if(rows.length<250)return out;
   }
   throw new ApiError(413);
  };
  screen.innerHTML=title(name,editable?'Manage exam dates and results separately.':teacher?'Enter marks for your assigned subjects and submit them for owner approval.':'See your exam dates and published results.')+
   '<section id="class-exams" class="stack"><p role="status">Loading exams…</p></section>';
  const {mountSchoolExams}=await import('./school-exams.mjs?v=shareable-result-1'),panel=$('class-exams');
  if(active()&&panel)await mountSchoolExams(panel,{active,editable,teacher,owner,student:studentOnly(),schoolName:state.school.name,
   errorText:e=>['22023','55000','23505','40001'].includes(e.code)&&e.serverMessage?e.serverMessage:nameError(e),
   read:(view,limit,offset)=>call('schools_exam_feed',{p_branch_id:branch,p_view:view,p_limit:limit,p_offset:offset}),
   publishDates:(id,legacy)=>{if(!editable||!can.Exams())throw new ApiError(403);
    return call('schools_publish_exam_dates',{p_branch_id:branch,p_exam_id:id,p_legacy:legacy});},
   reschedule:(id,expected,scheduled)=>{if(!editable||!can.Exams())throw new ApiError(403);
    return call('schools_reschedule_exam_paper',{p_branch_id:branch,p_paper_id:id,p_expected_scheduled_at:expected,p_scheduled_at:scheduled});},
   correction:(id,action,data)=>call('schools_exam_result_correction',{p_branch_id:branch,p_paper_id:id,p_action:action,p_input:data}),
   review:(id,action,data)=>call('schools_exam_review_action',{p_branch_id:branch,p_paper_id:id,p_action:action,p_input:data}),
   write:(action,data)=>{if(!editable||!can.Exams())throw new ApiError(403);
    return call('schools_manage_class_exam',{p_branch_id:branch,p_action:action,p_input:data});},
   loadClasses:()=>all('school_classes','id,name',branch?{branch_id:branch}:{},'name.asc,id.asc'),
   loadSubjects:async cls=>(await all('school_class_subjects','subject_id,school_subjects(name)',{class_id:cls},'subject_id.asc'))
     .map(r=>({id:r.subject_id,name:r.school_subjects?.name})).filter(r=>r.name).sort((a,b)=>a.name.localeCompare(b.name)),
   loadMarks:(id,limit,offset)=>call('schools_exam_paper_marks',{p_paper_id:id,p_limit:limit,p_offset:offset}),
   issueProof:studentOnly()?(exam,share=false)=>{if(!studentOnly()||!uuid(exam?.id))throw new ApiError(403);
    return call(share===true?'schools_issue_linked_exam_result_card':'schools_issue_exam_result_card',{p_exam_id:exam.id,p_legacy:exam.legacy===true});
   }:null,
   resolveProof:studentOnly()?token=>{if(!studentOnly()||!/^[0-9a-f]{64}$/.test(token??''))throw new ApiError(403);
    return call('schools_resolve_my_exam_result_card',{p_token:token});
   }:null,
   loadStudents:cls=>all('school_students','id,display_name',{class_id:cls},'display_name.asc,id.asc')
  });
  return;
 }
 const base=['Overview','Classes','Admissions','Students','Attendance','Timetable','Learning','Exams','Fees & finance','School settings'].includes(name);
 const needsStudentChoices=name==='Fees & finance'&&can[name]();
 const teacherLearning=name==='Learning'&&(teacherWorkspace()||(state.learningView==='quizzes'&&can.Learning()));
 const needsSubject=name==='Learning'||name==='Exams';
 const q=(table,n,o=0,filters={})=>records(table,core[table],{limit:n,offset:o,filters,order:table==='school_attendance'?'student_id.asc':'id.asc'});
 const schoolSetup=name==='Platform schools'?(await import('./platform-admin.mjs?v=overview-charts-1')).schoolFeatureChecklist({}):'';
 if(!still(run))return;
 const [branches,classes,students,subjects,list,extra,teachers,classYear,assignmentChoices]=await Promise.all([
 scheduling?records('school_branches','id,name',{limit:200,order:'name.asc,id.asc',allBranches:true}):base?q('school_branches',200):[],name==='Subjects'?records('school_classes',core.school_classes,{limit:250,order:'name.asc,academic_year.desc,id.asc'}):base&&!scheduling?q('school_classes',200):[],needsStudentChoices?directoryChoices('finance'):[],
 needsSubject?records('school_subjects','id,name',{limit:200,order:'name.asc'}):[],
 name==='Platform schools'?api('/rest/v1/rpc/schools_platform_schools?p_limit=51&p_offset='+offset):
 name==='Subjects'?records('school_subjects',subjectClassFilter()?'id,name,school_class_subjects!inner(class_id)':'id,name',
 {limit:51,offset,order:'name.asc,id.asc',filters:subjectClassFilter()?{'school_class_subjects.class_id':subjectClassFilter()}:{}}):
 name==='Students'?(teacherWorkspace()?rpc('schools_teacher_student_directory',{p_school_id:state.school.id,p_branch_id:state.branch?.id??null,p_limit:51,p_offset:offset}):uuid(admissionStudent)?q('school_students',1,0,{id:admissionStudent}):q('school_students',51,offset)):
 name==='Admissions'?q('school_admissions',51,offset):
 name==='Attendance'?records('school_students',core.school_students,{limit:51,offset,order:'student_number.asc,id.asc'}):
 (name==='Timetable'||(name==='Fees & finance'&&studentOnly()))?[]:external[name]?records(external[name].table,external[name].columns,{limit:51,offset,order:external[name].order,...(name==='Learning'?{assignmentView:state.learningView}:{})}):[],
 name==='Attendance'?q('school_attendance',2000,0,{day:state.date}):name==='Communications'?records('school_announcement_receipts','announcement_id',{limit:500}):[],
 scheduling?rpc('schools_timetable_teachers',{p_school_id:state.school.id}).catch(()=>null):[],
 null,teacherLearning?rpc('schools_assignment_choices',{p_school_id:state.school.id,p_branch_id:state.branch?.id??null}).catch(()=>null):null
 ]);
 if(!still(run))return;
 state.cache={branches,classes,students,subjects,list,extra,schoolSetup,teachers,classYear,assignmentChoices};
 screen.innerHTML=title(name,name==='Students'&&teacherWorkspace()?'Students from your linked classes.':intros[name]??'')+(notice?'<div class="note" role="status">'+escapeText(notice)+'</div>':'')+'<div class="stack">'+draw(name,state.cache)+(['Overview','Timetable'].includes(name)?'':showPagePager(list.length,offset))+(name==='Students'&&uuid(admissionStudent)?'<button class="quiet" type="button" data-refresh>Show all students</button>':refreshButtons())+'</div>';
 if(name==='Communications'&&canReadClassAnnouncements()){
  const pane=document.createElement('section');pane.className='stack';screen.append(pane);
  await startClassAnnouncements(run,pane);
 }
 if(name==='Timetable'){if(scheduling)setupLessonRoom();else await setupPublishedSchedule(run,'school-timetable');}
 if(name==='Fees & finance')void setupMonthlyFeeReport(run,students);
 if(teacherLearning)setupTeacherAssignmentForm(run,assignmentChoices);
 if(name==='School settings'&&role('owner')){
  void loadBankSettings(run);
  const school=state.school.id,owner=state.account?.id,branch=state.branch?.id??null,pane=$('attendance-lock-settings');
  const current=()=>still(run)&&state.screen===name&&state.school?.id===school&&state.account?.id===owner&&(state.branch?.id??null)===branch&&role('owner');
  const {mountAttendanceLockSettings}=await import('./school-attendance-lock-settings.mjs?v=1');
  if(current()&&pane)await mountAttendanceLockSettings(pane,{current,errorText:nameError,call:days=>{
   if(!current())throw new ApiError(403);
   return rpc('schools_attendance_lock_setting',{p_school_id:school,...(days===undefined?{}:{p_lock_days:days})});
  }});
 }

 }catch(error){if(still(run)){if(error.status===401&&!authSession?.refresh_token){resetSession('Session could not be verified. Please sign in again.');return}renderError(nameError(error));}}
}
const intros={
 'Overview':'Your authorised school modules and real records.',
 'Platform schools':'Register schools, set their status, and manage access. School IDs are generated automatically.',
 'Classes':'Manage class groups, branch assignment and academic years.',
 'Teachers':'Manage teacher, class and subject links.',
 'Subjects':'Manage your school-wide subject list. Assign subjects from the Classes panel.',
 'Admissions':'Progress an application from enquiry through approval and enrolment.',
 'Students':'Only school records this account is permitted to see are shown.',
 'Attendance':'Review or record attendance for the selected day.',
 'Timetable':'School lessons and room assignments from the timetable database.',
 'Learning':'Assignments and published learning work.',
 'Exams':'Create exams and control when results are made visible.',
 'Fees & finance':'Review balances and use offline payment instructions. Staff record only verified collections.',
 'Library':'Browse the school catalogue, view copies and track permitted loans.',
 'Transport':'Manage or view assigned routes, stops and allocations. No live location tracking is used.',
 'Communications':'In-app announcements, restricted by school and audience. They do not send emails or texts.',
 'Staff & leave':'Staff directory and leave requests. Payroll is not enabled here.',
 'Staff access':'Manage school access and salary settings for non-teaching staff.',
 'Employee Attendance':'Confirm staff attendance separately from clock-in and clock-out records.',
 'School settings':'Set each branch’s public display label and contact email.',
 'Academic settings':'Manage school identity, branch names, academic years and terms.',
 'Nurse follow-ups':'Scheduling only. Do not enter medical or safeguarding notes.',
 'Documents':'Register a policy, form, staff resource or notice. For PDF uploads, choose PDF and register the title first. Verified staff at an enabled school can then upload one generic PDF up to 5 MB. Do not upload personal or confidential records.',
 'Canteen':'View your school’s published menus; staff can update food listings. No orders or payments are taken here.',
 'Hostel':'Manage rooms, bed capacity and allocations with your school’s staff access.',
 'Calendar':'Browse school events by date.',
 'Progression & alumni':'View historical progression decisions and alumni records.',
 'Staff time':'Record your work start and finish. Uses the server clock; does not request location or calculate payroll.',
 'Timetable draft':'Generate possible lessons, review the proposed slots, then save an approved batch. Enter the planning window in school time. Review shows the corresponding UTC times.',
 'Inventory':'School stock and stock adjustments.',
 'Visitors':'Manage your school visitor register.',
 'Payroll':'Track monthly earnings, generated salary bills and recorded payments.',
 'Family services':'Linked families can request a school meeting. Members can open and track support or feedback tickets.'
};
const lookup=(list,id,fallback='—')=>list.find(x=>x.id===id)?.name??fallback;
const collection=(rows,key='name')=>'<option value="">Select…</option>'+rows.map(r=>option(r.id,r[key])).join('');
function teacherLabel(row,index=0){
 return [row.display_name,row.email].filter(Boolean).join(' · ')||'Teacher '+(index+1);
}
async function studentClassPage(run,notice){
 const school=state.school?.id,user=state.account?.id;
 const current=()=>still(run)&&state.screen==='My Class'&&state.school?.id===school&&state.account?.id===user&&studentOnly();
 if(!school||!user||!current())return;
 const pupils=await records('school_students','id,class_id',{school,filters:{user_id:user},allBranches:true,limit:2});
 if(!current())return;
 const own=Array.isArray(pupils)&&pupils.length===1?pupils[0]:null;
 const noClass=()=>{screen.innerHTML=title('My Class','Your assigned class and subjects.')+empty('No assigned class could be confirmed. Please check with your school office.')+refreshButtons();};
 if(!uuid(own?.class_id)||!uuid(own?.id)){noClass();return;}
 const id=own.class_id;
 const [classes,ui]=await Promise.all([
  records('school_classes','id,name,academic_year,school_branches(name)',{school,filters:{id},allBranches:true,limit:1}),
  import('./school-my-class-dashboard.mjs?v=1')
 ]);
 if(!current())return;
 const assigned=Array.isArray(classes)?classes.find(row=>row.id===id):null;
 if(!assigned){noClass();return;}
 const bound=(method,body={})=>{if(!current())throw new ApiError(403);return rpc(method,{...body,p_school_id:school});};
 let details,timetable;
 const loadDetails=()=>details??=bound('schools_my_class_details',{p_expected_class_id:id});
 const loadTimetable=()=>timetable??=bound('schools_my_timetable');
 const loadHomework=async()=>{
  if(!current())throw new ApiError(403);
  const q=new URLSearchParams({select:'id,title,due_at,submission_type,published',school_id:'eq.'+school,class_id:'eq.'+id,
   published:'eq.true',submission_type:'in.(online,physical)',due_at:'gte.'+new Date().toISOString(),order:'due_at.asc,id.asc',limit:'60'});
  const [assignments,t]=await Promise.all([api('/rest/v1/school_assignments?'+q),loadTimetable().catch(()=>null)]);
  if(!current())throw new ApiError(403);
  if(!Array.isArray(assignments))throw new ApiError(502);
  const assignmentIds=assignments.map(a=>a.id).filter(uuid);
  const submissions=assignmentIds.length?await api('/rest/v1/school_assignment_submissions?'+new URLSearchParams({
   select:'assignment_id',school_id:'eq.'+school,class_id:'eq.'+id,student_id:'eq.'+own.id,assignment_id:'in.('+assignmentIds.join(',')+')',limit:'60'
  })):[];
  if(!current())throw new ApiError(403);
  return {assignments,submissions,zone:t?.time_zone};
 };
 screen.innerHTML='<div id="student-my-class"></div>'+refreshButtons();
 await ui.mountMyClass($('student-my-class'),{assigned,current,notice,loadDetails,loadTimetable,loadHomework,
  loadExams:()=>bound('schools_exam_feed',{p_branch_id:null,p_view:'upcoming',p_limit:51,p_offset:0}),
  loadParticipants:offset=>bound('schools_my_class_participants',{p_expected_class_id:id,p_offset:offset}),
  go:target=>{if(current()&&['Timetable','Learning','Exams','Attendance'].includes(target))void openPage(target);}
 });
}
async function classDirectoryPage(run,notice,classId,offset){
 const school=state.school.id, branch=state.branch?.id??null, text=escapeText;
 const current=()=>still(run)&&state.school?.id===school&&(state.branch?.id??null)===branch&&state.screen==='Classes'&&state.classDetail===classId;
 const note=notice?'<p class="note" role="status">'+text(notice)+'</p>':'';
 const canManage=can.Classes(), canEnrol=manageStudentProfiles();
 const teacherScoped=role('teacher')&&!canManage&&!role('receptionist','exam_officer');
 const [branches,result,year]=await Promise.all([
  records('school_branches',core.school_branches,{school,limit:250,order:'name.asc,id.asc'}),
  records('school_classes',core.school_classes,{school,limit:classId?1:51,offset:classId?0:offset,filters:classId?{id:classId}:{},order:'name.asc,academic_year.desc,id.asc'}),
  !classId&&canManage?rpc('schools_current_class_year',{p_school_id:school}).catch(()=>null):null
 ]);
 if(!current())return;
 const list=Array.isArray(result)?result:[];
 if(classId&&!list.some(r=>r.id===classId)){void openPage('Classes',teacherScoped?'That class is not linked to your account in this view.':'That class is not available in the selected branch.');return;}
 state.cache={branches,list,classes:list,classYear:year};
 const mayCount=canManage||role('teacher');
 const classIds=list.slice(0,50).map(c=>c.id).filter(uuid);
 const countRequest=(mayCount&&classIds.length?rpc('schools_class_roster_counts',{p_school_id:school,p_class_ids:classIds,p_branch_id:branch}):Promise.resolve([]))
  .then(rows=>new Map((Array.isArray(rows)?rows:[]).filter(x=>classIds.includes(x.class_id)&&Number.isInteger(x.student_count)&&x.student_count>=0).map(x=>[x.class_id,x.student_count]))).catch(()=>new Map());
 const labelCount=n=>n+' '+(n===1?'student':'students');
 const chevron='<svg width="18" height="18" viewBox="0 0 20 20" aria-hidden="true"><path d="m7 4 6 6-6 6" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>';
 if(!classId){
  const counts=await countRequest;if(!current())return;
  const canAdd=canManage&&branches.length>0;
  screen.innerHTML='<div class="class-directory-heading">'+title('Classes',teacherScoped?(branch?'Your linked classes in '+lookup(branches,branch)+'.':'Only classes linked to your account are shown.'):branch?'Classes in '+lookup(branches,branch):'Choose a class to see its students, subjects and schedule.')+
   (canAdd?'<button type="button" class="action" data-class-add>Add class</button>':'')+'</div>'+note+
   (list.length?'<ul class="class-directory class-directory-grid">'+list.slice(0,50).map(r=>{
    const total=counts.get(r.id);
    return '<li><button class="class-directory-card" type="button" data-open-class="'+text(r.id)+'">'+
     '<span class="class-directory-card-top"><small>'+text(lookup(branches,r.branch_id,'Branch'))+'</small>'+chevron+'</span>'+
     '<strong>'+text(r.name)+'</strong><span class="class-directory-card-meta"><span>'+text('Rooms from timetable')+'</span><span>'+text(r.academic_year||'')+'</span></span>'+
     (Number.isInteger(total)?'<span class="class-directory-count">'+labelCount(total)+'</span>':'')+'</button></li>';
   }).join('')+'</ul>':empty(teacherScoped?(branch?'No classes are linked to your account in this branch.':'No classes are linked to your account yet.'):'No classes found.'))+
   showPagePager(list.length,offset)+
   (canAdd?'<dialog id="class-create-dialog" aria-label="Add class"><div class="class-dialog-top"><button type="button" class="quiet" data-close-add-class aria-label="Close add class form">Cancel</button></div>'+classForm(branches,null,year)+'</dialog>':'');
  return;
 }
 const row=list[0], rosterKey='class-roster:'+classId, rosterOffset=state.page[rosterKey]??0;
 const rosterAllowed=canManage||role('teacher','receptionist','exam_officer');
 const [roster,subjects,settings,periods,teachers,counts,subjectEdges,teacherSubjects]=await Promise.all([
  rosterAllowed?records('school_students','id,student_number,display_name',{school,filters:{class_id:classId},limit:51,offset:rosterOffset,order:'display_name.asc,id.asc'}).catch(()=>null):[],
  records('school_class_subjects','subject_id,school_subjects(name)',{school,filters:{class_id:classId},limit:1000}).catch(()=>null),
  records('school_settings','timezone',{school,limit:1}).catch(()=>null),rpc('schools_class_timetable_periods',{p_school_id:school,p_class_id:classId}).catch(()=>null),
  canManage?rpc('schools_timetable_teachers',{p_school_id:school,p_class_id:classId}).catch(()=>[]):[],countRequest,
  canManage?records('school_teacher_subjects','subject_id,teacher_user_id',{school,filters:{class_id:classId},limit:1000}).catch(()=>null):[],
  teacherWorkspace()?rpc('schools_teacher_class_subjects',{p_school_id:school,p_class_id:classId}).catch(()=>null):null
 ]);
 if(!current())return;
 const zone=settings===null?null:periodZone(settings[0]?.timezone??'UTC'), teacherNames=canManage?new Map(teachers.map((r,i)=>[r.user_id,teacherLabel(r,i)])):null;
 const classSubjects=Array.isArray(subjects)?subjects.map(r=>({id:r.subject_id,name:r.school_subjects?.name})).filter(r=>r.name):[];
 const subjectRooms=periodRoomLabels(periods);
 state.cache.classSubjects={rows:classSubjects,edges:subjectEdges,teachers,rooms:subjectRooms};
 const acts=(canManage?'<button type="button" class="quiet" data-edit-class="'+text(classId)+'" aria-haspopup="dialog">Edit class</button> <button type="button" class="quiet" data-class-subjects="'+text(classId)+'" aria-haspopup="dialog">Assign subjects</button>':'')+
  (canManage?'<button type="button" class="quiet" data-class-attendance>View attendance</button> ':'')+
  (canEnrol?'<button type="button" class="action" data-class-add-student>Add student</button> <button type="button" class="quiet" data-promote-batch>Promote batch</button>':'');
 const total=counts.get(classId);
 const studentsSection=rosterAllowed?'<section class="card class-detail-roster"><div class="class-section-header"><h2>Students</h2>'+
  (Number.isInteger(total)?'<span class="class-directory-count">'+labelCount(total)+'</span>':'')+'</div>'+
  (roster===null?empty('The student list could not load.'):roster.length?
   '<ul class="class-student-list">'+roster.slice(0,50).map(s=>{
    const display=String(s.display_name??'Student'),initials=display.trim().split(/\s+/u).slice(0,2).map(part=>[...part][0]?.toLocaleUpperCase()||'').join('')||'?';
    const summary='<span class="class-student-avatar" aria-hidden="true">'+text(initials)+'</span><span><strong>'+text(display)+'</strong><small>'+text(s.student_number)+'</small></span>';
    return '<li>'+(canEnrol&&uuid(s.id)?'<button type="button" class="quiet class-student-row" data-class-student="'+text(s.id)+'">'+summary+chevron+'</button>':'<div class="class-student-row">'+summary+'</div>')+'</li>';
   }).join('')+'</ul>':empty('No students in this class.'))+
  '<div class="class-actions">'+(rosterOffset?'<button type="button" class="quiet" data-class-roster-page="-50">Previous students</button>':'')+
  (roster?.length===51?'<button type="button" class="quiet" data-class-roster-page="50">Next students</button>':'')+'</div></section>':'';
 state.cache.classRoster=Array.isArray(roster)?roster:[];
 screen.innerHTML='<div class="row tenant-actions"><button type="button" class="quiet" data-target="Classes">Back to classes</button></div>'+note+
  '<section class="card class-detail-hero"><div class="class-detail-head"><div><p class="eyebrow">Class overview</p><h1>'+text(row.name)+'</h1></div>'+
  (Number.isInteger(total)?'<div class="class-detail-total"><strong>'+total+'</strong><span>Total students</span></div>':'')+'</div><dl class="class-metadata">'+
  '<div><dt>Branch</dt><dd>'+text(lookup(branches,row.branch_id))+'</dd></div>'+
  '<div><dt>Academic year</dt><dd>'+text(row.academic_year||'—')+'</dd></div></dl>'+
  (acts?'<div class="class-actions">'+acts+'</div>':'')+'</section>'+
  '<dialog id="class-edit" aria-label="Edit class"></dialog><dialog id="class-subject-editor" class="class-subject-assign-dialog" aria-labelledby="class-subject-assign-title"></dialog>'+
  '<dialog id="record-links" class="class-subject-link-dialog" aria-labelledby="class-subject-link-title"></dialog><section id="class-add-student" class="card class-work-pane" hidden></section>'+
  '<div class="class-overview-grid'+(!rosterAllowed?' class-overview-single':'')+'">'+studentsSection+
  '<div class="stack class-detail-academic"><section class="card"><h2>Subjects</h2><div id="class-subject-summary">'+(subjects===null?empty('Subjects could not load.'):(teacherWorkspace()?teacherClassSubjectSummary(classSubjects,teacherSubjects,subjectRooms):classSubjectSummary(classSubjects,subjectEdges,teachers,canManage,subjectRooms)))+'</div></section>'+
  '<section class="card"><h2>Subject timings</h2><p class="muted">From the timetable'+(zone?' · '+text(zone):'')+'</p>'+
  (periods===null||zone===null?empty('Subject timings could not load.'):renderClassPeriods(periods,zone,teacherNames))+'</section></div></div>'+
 refreshButtons();
}
function periodZone(zone){try{new Intl.DateTimeFormat('en',{timeZone:zone});return zone;}catch{return null}}
function classClockParts(when,zone){
 const p=new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).formatToParts(new Date(when));
 const n=Object.fromEntries(p.map(t=>[t.type,t.value]));
 return {day:n.year+'-'+n.month+'-'+n.day,time:n.hour+':'+n.minute,
  asUtc:Date.parse(n.year+'-'+n.month+'-'+n.day+'T'+n.hour+':'+n.minute+':'+n.second+'Z')};
}
function periodRoomLabels(periods){
 if(!Array.isArray(periods))return null;
 const rooms=new Map();
 for(const p of periods){
  if(!p?.subject_id||typeof p.room!=='string'||!p.room.trim())continue;
  if(!rooms.has(p.subject_id))rooms.set(p.subject_id,new Set());
  rooms.get(p.subject_id).add(p.room.trim());
 }
 return rooms;
}
function renderClassPeriods(rows,zone,teacherNames){
 const today=classClockParts(Date.now(),zone).day;
 const display=(instant,clock)=>new Intl.DateTimeFormat(undefined,{timeZone:zone,...(clock?{hour:'numeric',minute:'2-digit'}:{weekday:'short',day:'numeric',month:'short'})}).format(new Date(instant));
 const visible=Array.isArray(rows)?rows.filter(r=>Number.isFinite(Date.parse(r.begins_at))&&Number.isFinite(Date.parse(r.ends_at))&&classClockParts(r.ends_at,zone).day>=today):[];
 if(!visible.length)return empty('No periods scheduled today or coming up.');
 return table(['Subject','Date','Starts','Ends','Room',...(teacherNames?['Teacher']:[])],visible.slice(0,50).map(p=>{
  const overnight=classClockParts(p.begins_at,zone).day!==classClockParts(p.ends_at,zone).day;
  return [escapeText(p.school_subjects?.name||'—'),escapeText(display(p.begins_at,false)),escapeText(display(p.begins_at,true)),escapeText((overnight?display(p.ends_at,false)+' ':'')+display(p.ends_at,true)),escapeText(p.room||'—'),...(teacherNames?[escapeText(teacherNames.get(p.teacher_user_id)||'—')]:[])];
 }))+(visible.length>50?'<p class="muted">Showing the first 50 periods.</p>':'');
}
function teacherClassSubjectSummary(subjects,links,rooms){
 if(!Array.isArray(links))return empty('Your subject assignments could not be verified.')+classSubjectSummary(subjects,[],[],false,rooms);
 const own=new Set(links.filter(item=>typeof item==='string'||item?.is_mine===true).map(item=>typeof item==='string'?item:item.subject_id));
 const group=(heading,rows,missing)=>'<section class="teacher-class-subject-group"><h3>'+heading+'</h3>'+
  (rows.length?classSubjectSummary(rows,[],[],false,rooms):empty(missing))+'</section>';
 return group('My subjects',subjects.filter(s=>own.has(s.id)),'No subjects assigned to you in this class.')+
  group('Other subjects',subjects.filter(s=>!own.has(s.id)),'No other subjects in this class.');
}
function classSubjectSummary(subjects,edges,teachers,manage,rooms){
 if(!subjects.length)return empty('No subjects to show.');
 const byId=new Map(teachers.map(t=>[t.user_id,String(t.display_name??'').trim()]));
 return '<ul class="class-subject-list">'+[...subjects].sort((a,b)=>a.name.localeCompare(b.name)).map(subject=>{
  const links=Array.isArray(edges)?[...new Set(edges.filter(edge=>edge.subject_id===subject.id).map(edge=>edge.teacher_user_id))]:null;
  const teacher=links?.length?links.map(id=>byId.get(id)||'Teacher name unavailable').join(', '):links?'Not assigned':'Teacher assignment unavailable';
  const assigned=rooms?.get(subject.id);
  const roomLabel=assigned?.size?(assigned.size>1?'Rooms: ':'Room: ')+[...assigned].sort((a,b)=>a.localeCompare(b,undefined,{numeric:true})).join(', '):
   rooms===null?'Timetable rooms could not load':'No timetable room yet';
  const content='<strong>'+escapeText(subject.name)+'</strong>'+(manage?'<small>'+escapeText(teacher)+'</small>':'')+'<small>'+escapeText(roomLabel)+'</small>';
  return '<li>'+(manage&&uuid(subject.id)?'<button type="button" class="quiet class-subject-card" data-class-subject-link="'+escapeText(subject.id)+'" aria-haspopup="dialog">'+content+'</button>':content)+'</li>';
 }).join('')+'</ul>';
}
function showClassPane(id){
 for(const name of ['class-add-student']){
  const pane=$(name);if(pane&&name!==id){pane.hidden=true;pane.innerHTML='';if(pane._links)pane._links=null;}
 }
 const pane=$(id);if(pane)pane.hidden=false;return pane;
}
function classForm(branches,row=null,year=null){
 const input=(label,name,value,max)=>field(label,'text',name,'required maxlength="'+max+'" value="'+escapeText(value??'')+'"');
 const branch='<label>Branch<select required name="branch">'+option('','Select a branch')+branches.map(b=>'<option value="'+escapeText(b.id)+'"'+(b.id===row?.branch_id?' selected':'')+'>'+escapeText(b.name)+'</option>').join('')+'</select></label>';
 return form('class',row?'Edit class':'Add class',(row?hiddenField('id',row.id):'')+branch+input('Class name','name',row?.name,100)+
 '<p class="span muted">'+(row?'Academic year stays '+escapeText(row.academic_year)+'.':(year?'Academic year: '+escapeText(year)+'. ':'The current academic year is set automatically. ')+'An academic year, such as 2026–27, is a school year spanning two calendar years.')+'</p>',row?'Save class':'Add class');
}
function draw(name,{list,branches,classes,students,subjects,extra,teachers,classYear}){
 const rows=list.slice(0,50), editable=can[name]?.()??false, text=escapeText;
 const branchesPicker=()=>select('Branch','branch',collection(branches));
 const classPicker=()=>select('Class','class',collection(classes));
 const subjectPicker=()=>select('Subject','subject',collection(subjects));
 switch(name){
 case 'Overview':return '<section class="hero"><div class="hero-copy"><div class="eyebrow">Authenticated workspace</div><h2>Welcome to '+text(state.school.name)+'</h2><p>Only your permitted records and actions appear here. All permissions are enforced by the database.</p></div></section><div class="sections">'+entries().slice(1).map(x=>'<button class="tile" type="button" data-target="'+text(x)+'"><strong>'+text(x)+'</strong><span class="muted">'+text(intros[x])+'</span></button>').join('')+'</div>';
 case 'Platform schools':return '<header class="platform-banner"><div><div class="eyebrow">School operations</div><h2>Manage your schools</h2><p>Create a school, set its first owner and optional features, then choose a membership plan.</p></div><button type="button" class="quiet" data-target="Platform overview">Platform overview</button></header>'+
 '<details class="platform-setup"><summary>Create a school</summary>'+form('createSchool','School details',field('School name','text','name','required maxlength="100"')+field('School slug','text','slug','required maxlength="63" pattern="[a-z0-9][a-z0-9-]+"')+field('First branch','text','branch','required maxlength="100"')+state.cache.schoolSetup,'Create school and continue')+'</details>'+
 '<section class="card platform-directory"><div class="platform-subhead"><h2>School directory</h2><button type="button" class="quiet" data-target="Membership plans">Manage plan catalogue</button></div>'+
 (rows.length?table(['School','Status','Management','Change status'],rows.slice(0,50).map(r=>['<div class="platform-school-cell"><strong>'+text(r.name)+'</strong><small>'+text(r.slug)+'</small></div>',status(r.status),'<div class="platform-actions"><button type="button" class="quiet" data-manage-school="'+text(r.id)+'">School access</button><button type="button" class="quiet" data-plan-school="'+text(r.id)+'">Membership</button></div>','<form data-form="schoolStatus" class="row"><input type="hidden" name="id" value="'+text(r.id)+'">'+select('New status','status',['pending','active','suspended'].map(v=>'<option value="'+v+'"'+(v===r.status?' selected':'')+'>'+short(v)+'</option>').join(''))+'<button class="quiet" type="submit">Save</button><div role="status"></div></form>'])):empty('No schools have been created.'))+'</section>';
 case 'Subjects':{
  const manage=can.Timetable();
  const groups=new Map(),selected=subjectClassFilter();
  for(const c of classes.filter(c=>uuid(c.id)&&(!state.branch||c.branch_id===state.branch.id))){
   const key=lookup(branches,c.branch_id,'Branch')+' · '+c.academic_year;
   if(!groups.has(key))groups.set(key,[]);
   groups.get(key).push(c);
  }
  const sorted=[...groups].sort(([a],[b])=>a.localeCompare(b,undefined,{numeric:true}));
  const filter='<label>Filter by grade or class <select id="subject-class-filter"><option value="">All subjects</option>'+
   sorted.map(([key,rows])=>'<optgroup label="'+text(key)+'">'+rows.map(c=>'<option value="'+text(c.id)+'"'+(c.id===selected?' selected':'')+'>'+text(c.name)+'</option>').join('')+'</optgroup>').join('')+'</select></label>';
  const classChoices=sorted.length?sorted.map(([key,rows])=>'<fieldset><legend>'+text(key)+'</legend>'+rows.map(c=>'<label class="subject-class-choice"><input type="checkbox" name="subject_class" value="'+text(c.id)+'"> <span>'+text(c.name)+'</span></label>').join('')+'</fieldset>').join(''):'<p>No classes are available in this view. You can still add the subject to the catalogue.</p>';
  return '<div class="subject-catalogue-head">'+filter+(manage?'<button type="button" class="action" data-add-subject>Add subject</button>':'')+'</div>'+
   '<p class="muted">'+(selected?'Only subjects assigned to the selected class are shown.':'This subject catalogue is shared across the school. Choose a class to see its assigned subjects.')+'</p>'+
   (rows.length?'<div class="subject-profile-grid">'+rows.map(r=>'<button type="button" class="subject-profile-card" data-subject-profile="'+text(r.id)+'" aria-haspopup="dialog"><span class="subject-profile-initial" aria-hidden="true">'+text(Array.from(String(r.name??''))[0]?.toUpperCase()??'')+'</span><strong>'+text(r.name)+'</strong><span class="subject-profile-chevron" aria-hidden="true">›</span></button>').join('')+'</div>':empty(selected?'No subjects are assigned to this class.':'No subjects yet.'))+
   (manage?'<dialog id="subject-create-dialog" aria-label="Add subject"><div class="class-dialog-top"><button type="button" class="quiet" data-close-add-subject>Cancel</button></div>'+
    form('subject','Add subject',field('Subject name','text','name','required maxlength="100"')+'<div class="span subject-create-classes"><h3>Link to grades or class sections</h3><p>Select every section that should use this subject. Leave these blank to add it to the catalogue only.</p>'+classChoices+'</div>','Create subject')+'</dialog>':'')+
   button('Go to classes','Classes');
 }
 case 'Admissions':return (editable&&branches.length?form('admission','New application',branchesPicker()+field('Applicant name','text','name','required maxlength="100"')+select('Stage','stage',option('enquiry','Enquiry')+option('applied','Applied')),'Create application'):'')+
 (rows.length?table(['Applicant','Branch','Stage','Actions'],rows.map(r=>{
 const next={enquiry:['applied','rejected'],applied:['interview','approved','rejected'],interview:['approved','rejected'],approved:['rejected']}[r.stage]??[];
 const allowed=next.filter(t=>!['approved','rejected'].includes(t)||role(...managers));
 let controls=editable&&allowed.length?'<form class="row" data-form="admissionStage"><input type="hidden" name="id" value="'+text(r.id)+'">'+select('New stage','stage',allowed.map(v=>option(v,short(v))).join(''))+'<button type="submit" class="quiet">Update</button><div role="status"></div></form>':'';
 if(r.stage==='approved'&&can.Students()&&classes.some(c=>c.branch_id===r.branch_id))controls+='<details><summary>Enrol approved applicant</summary>'+form('enrol','Enrol applicant','<input type="hidden" name="admission" value="'+text(r.id)+'"><p class="span muted">The student number and record ID are generated automatically.</p>'+select('Class','class',collection(classes.filter(c=>c.branch_id===r.branch_id))),'Enrol student')+'</details>';
 return [text(r.applicant_name),text(lookup(branches,r.branch_id)),status(r.stage),controls||'—'];
 })):empty('No accessible applications yet.'));
 case 'Students':{
  const manage=manageStudentProfiles(), cards=rows.map(r=>{
   const name=String(r.display_name??'').trim()||'Student',className=r.class_name||lookup(classes,r.class_id),
    initials=name.split(/\s+/u).filter(Boolean).slice(0,2).map(word=>[...word][0].toLocaleUpperCase()).join('')||'?';
   const identity='<span class="teacher-avatar student-card-avatar" aria-hidden="true">'+text(initials)+'</span>'+
    '<span class="student-card-identity"><strong>'+text(name)+'</strong><small>'+text(className)+'</small></span>';
   const card=manage&&uuid(r.id)?
    '<button type="button" class="student-card-control" data-student-details="'+text(r.id)+'">'+identity+'<span class="student-card-open" aria-hidden="true">›</span>'+
     '<span class="student-card-number">'+text(r.student_number)+'</span></button>':
    '<details class="student-card-readonly"><summary class="student-card-control">'+identity+'<span class="student-card-open" aria-hidden="true">›</span></summary>'+
     '<p class="student-card-number">Student number: '+text(r.student_number)+'</p>'+
     (seeStudentPerformance()&&uuid(r.id)?'<button type="button" class="quiet" aria-haspopup="dialog" data-student-performance="'+text(r.id)+'">Student performance</button>':'')+'</details>';
   return '<li class="student-directory-card">'+card+'</li>';
  });
  const maySeeRecords=role(...managers,'teacher','student','parent')&&teacherPanelAllowed('Student records');
  const tools='<div class="row tenant-actions student-directory-actions">'+
   (entries().includes('Calendar')?button('Progression & alumni','Progression & alumni'):'')+
   (maySeeRecords?'<button type="button" class="quiet" aria-haspopup="dialog" data-student-records>Student records</button>':'')+
   (manage?'<button type="button" class="quiet" aria-haspopup="dialog" data-open-student-requests>Student requests</button>':'')+'</div>';
  return tools+(manage&&classes.length?form('enrolStudent','Enrol student','<p class="span muted">Enter a name and choose a class. The student number and record ID are created automatically.</p>'+field('Student name','text','name','required maxlength="100"')+classPicker(),'Enrol student'):'')+
   (cards.length?'<ul class="student-directory-grid" aria-label="Student directory">'+cards.join('')+'</ul>':empty('No accessible students yet.'))+
   (manage?'<dialog id="student-requests-dialog" class="platform-dialog student-records-dialog" aria-labelledby="student-requests-title"><header class="class-subject-link-header"><h2 id="student-requests-title">Student requests</h2><button type="button" class="quiet" data-close-student-requests autofocus>Close</button></header><div data-student-requests-body></div></dialog>':'')+
   (maySeeRecords?'<dialog id="student-records-dialog" class="platform-dialog student-records-dialog" aria-labelledby="student-records-title"><header class="class-subject-link-header"><h2 id="student-records-title">Student records</h2><button type="button" class="quiet" data-close-student-records autofocus>Close</button></header><div data-student-records-body></div></dialog>':'')+(seeStudentPerformance()?studentPerformanceDialog():'');
 }
 case 'Attendance':{const current=new Map(extra.map(a=>[a.student_id,a.status]));return '<section class="card"><label for="day">Attendance date</label><input type="date" id="day" value="'+text(state.date)+'"></section>'+
 (rows.length?table(['Student','Class','Recorded status',...(editable?['Update']:[])],rows.map(r=>[text(r.display_name),text(lookup(classes,r.class_id)),current.has(r.id)?status(current.get(r.id)):'Not recorded',...(editable?['<form class="row" data-form="attendance"><input type="hidden" name="id" value="'+text(r.id)+'">'+select('Status','status',['present','late','absent','excused'].map(v=>option(v,short(v)).replace(' value="'+v+'"', ' value="'+v+'"'+(current.get(r.id)===v?' selected':''))).join(''))+'<button type="submit" class="quiet">Save</button><div role="status"></div></form>']:[])])):empty('No accessible students for the attendance register.'));}
 case 'Timetable':{
  if(state.timetableView==='schedule'){
   const activeTeachers=(teachers??[]).filter(r=>r.membership_active===true&&uuid(r.user_id));
   return '<div class="row tenant-actions">'+button('Back to timetable','Timetable')+'</div>'+
    (editable&&branches.length?(activeTeachers.length?
    form('lesson','Schedule lesson','<p class="span muted">Add an extra or makeup class without changing the rolling timetable.</p>'+
    select('Branch','branch',option('','Choose a branch')+collection(branches))+
    select('Class','class',option('','Choose a branch first'))+
    select('Subject','subject',option('','Choose a class first'))+
    select('Teacher','teacher',option('','Choose class and subject first'))+(role(...managers)?'<button class="quiet" type="button" data-lesson-other-teacher disabled>Select other teacher</button>':'')+
    '<p class="span muted" data-lesson-class-hint role="status"></p>'+
    select('Room','room',option('','Choose a class first'))+
    field('Begins (your local time)','datetime-local','start','required')+
    field('Duration (minutes)','number','duration','required min="1" max="720" step="1"')+
    '<p class="span muted" data-lesson-end role="status"></p><p class="span muted" data-lesson-room-hint role="status"></p><p class="span muted" data-lesson-teacher-hint role="status"></p>','Schedule lesson'):
    empty(teachers===null?'Teacher names could not load. Refresh the timetable to try again.':'No active teachers are available. Add an active teacher in Staff access first.')):empty('Add a branch before scheduling a lesson.'));
  }
  return timetableToolbar('published')+(teacherWorkspace()?'<div id="published-timetable" class="stack"></div><section id="timetable-today" class="card"></section><section id="my-period-cover" class="card" hidden></section>':'<div id="published-timetable"></div>')+(role(...managers)?'<section class="card" id="period-cover"></section>':'');
 }
 case 'Learning':{
 const teacher=teacherWorkspace(), choices=state.cache.assignmentChoices, quizzes=state.learningView==='quizzes';
 const linked=Array.isArray(choices)?choices:[];
 const modes=learningModes();
 const assignmentForm=(teacher||quizzes&&editable)?teacherAssignmentForm(choices,classes,branches,quizzes):!quizzes&&editable&&classes.length&&subjects.length?form('assignment','Add assignment',classPicker()+subjectPicker()+assignmentWritingFields()+assignmentMarkFields()+field('Due (your local time)','datetime-local','due','')+assignmentSubmissionType()+select('Visibility','publish',option('false','Draft')+option('true','Publish')),'Save assignment'):'';
 const visible=rows.filter(r=>(r.submission_type==='quiz')===quizzes);
 const creator=assignmentForm.startsWith('<form')?'<button type="button" class="action" data-open-learning-create aria-haspopup="dialog">'+(quizzes?'Create quiz':'Add assignment')+'</button>':'';
 const composer=creator?'<dialog id="learning-create-dialog" class="platform-dialog learning-create-dialog" aria-labelledby="learning-create-heading">'+
  '<header class="learning-dialog-head"><h2 id="learning-create-heading">'+(quizzes?'Create quiz':'Add assignment')+'</h2><button type="button" class="quiet" data-close-learning-create autofocus>Close</button></header>'+assignmentForm+'</dialog>':assignmentForm;
 return '<div class="learning-toolbar">'+modes+creator+'</div>'+composer+'<section class="card learning-assignment-list">'+(visible.length?table([quizzes?'Quiz':'Assignment','Class','Subject','Due','Status','Responses'],visible.map(r=>{
 const scheduled=!r.published&&r.scheduled_for;
 const className=lookup(classes,r.class_id,teacher?linked.find(x=>x.class_id===r.class_id)?.class_name??'—':'—');
 const subjectName=lookup(subjects,r.subject_id,teacher?linked.find(x=>x.class_id===r.class_id&&x.subject_id===r.subject_id)?.subject_name??'—':'—');
 const label=scheduled?status('scheduled')+'<br><span class="muted">'+text(displayDate(r.scheduled_for))+'</span>':status(r.published?'published':'draft');
 const responses=scheduled&&(!quizzes||!editable)?'—':'<button type="button" class="quiet" data-homework="'+text(r.id)+'">'+(role('student','parent')&&!role(...academics,'teacher')?(quizzes?'Open quiz':'View assignment'):(quizzes?'Review quiz':r.assignment_total_marks!=null?'Grade assignment':r.submission_type==='physical'?'View assignment':'Review responses'))+'</button>';
 const publish=editable&&!quizzes&&!r.published&&!scheduled?'<details><summary>Publish draft</summary>'+form('publishAssignment','Set deadline and publish',hiddenField('assignment',r.id)+field('Due (your local time)','datetime-local','due'),'Publish assignment')+'</details>':'';
 return [text(r.title)+(!quizzes?'<br><span class="muted">'+(r.submission_type==='physical'?'Physical submission':'Online submission')+'</span>':'')+(r.instructions?'<br><span class="muted">'+text(r.instructions)+'</span>':''),text(className),text(subjectName),text(displayDate(r.due_at)),label,responses+publish];
 })):empty(quizzes?'No accessible quizzes.':'No accessible assignments.'))+'</section><section id="homework-details" class="card" hidden></section>';
 }

 case 'Exams':return (editable&&classes.length&&subjects.length?form('exam','Add exam',classPicker()+subjectPicker()+field('Exam title','text','title','required maxlength="120"')+field('Scheduled (your local time)','datetime-local','when'),'Create draft exam'):'')+
 (rows.length?table(['Exam','Class','Scheduled','Status','Results'],rows.map(r=>[text(r.name),text(lookup(classes,r.class_id)),text(displayDate(r.scheduled_at)),status(r.published?'published':'draft'),'<div class="row"><button type="button" class="quiet" data-results="'+text(r.id)+'">View results</button>'+(editable&&!r.published?'<form data-form="publishExam"><input type="hidden" name="id" value="'+text(r.id)+'"><button type="submit" class="quiet">Publish exam</button><div role="status"></div></form>':'')+'</div>'])):empty('No accessible exams.'))+'<section id="exam-results" class="card" hidden></section>';
 case 'Fees & finance':return '<section id="monthly-fee-report" class="card"><p role="status">Loading monthly fees…</p></section>'+(studentOnly()?'':(editable?directoryFilter('finance'):'')+(editable&&students.length?form('fee','Issue invoice',select('Student','student',collection(students,'display_name'))+field('Invoice label','text','label','required maxlength="100"')+field('Currency (ISO code)','text','currency','required pattern="[A-Za-z]{3}" value="GBP"')+field('Invoice amount','number','amount','required min="0" step="any"')+field('Due date','date','date'),'Issue invoice'):editable?directoryEmpty('finance'):'')+
 '<h2>All invoices and receipts</h2>'+(rows.length?table(['Invoice','Label','Billed','Net paid','Refunds recorded','Outstanding','Actions'],rows.map(r=>{const id=r.invoice_id??r.id;return[text(r.invoice_reference??id),text(r.label),text(money(r.amount_minor,r.currency,r.minor_digits)),text(money(r.paid_minor,r.currency,r.minor_digits)),r.refunded_minor==null?'—':text(money(r.refunded_minor,r.currency,r.minor_digits)),text(money(r.outstanding_minor,r.currency,r.minor_digits)),'<button type="button" class="quiet" data-receipts="'+text(id)+'">View receipts</button>'+' <button type="button" class="quiet" data-bank-options="'+text(id)+'">Invoice / payment options</button>']})):empty('No accessible invoices.'))+'<section id="fee-payment-options" class="card" hidden></section><section id="fee-receipts" class="card" hidden></section>');
 case 'Library':return (editable?form('title','Add book title',field('Title','text','title','required maxlength="140"')+field('Author','text','author','maxlength="120"')+field('ISBN','text','isbn','maxlength="25"'),'Add title'):'')+
 (rows.length?table(['Title','Author','ISBN','State','Copies and loans'],rows.map(r=>[text(r.title),text(r.author||'—'),text(r.isbn||'—'),status(r.archived?'archived':'in catalogue'),'<button class="quiet" type="button" data-circulation="'+text(r.id)+'">View copies</button>'])):empty('No catalogue entries yet.'))+'<section class="card" id="circulation" hidden></section>';
 case 'Transport':return (editable?form('route','Add route',field('Route name','text','name','required maxlength="120"')+field('Vehicle label','text','vehicle','required maxlength="100"')+field('Capacity','number','capacity','required min="1" step="1"')+field('Existing driver account UUID (optional)','text','driver','maxlength="36"'),'Add route'):'')+(rows.length?table(['Route','Vehicle','Capacity','Stops and allocation'],rows.map(r=>[text(r.name),text(r.vehicle_label),text(r.capacity),'<button class="quiet" type="button" data-route="'+text(r.id)+'">View route</button>'])):empty('No accessible routes.'))+'<section class="card" id="route-detail" hidden></section>';
 case 'Communications':{const readIds=new Set(extra.map(x=>x.announcement_id));const a=['owner','principal','vice_principal','administrator','receptionist','accountant','hr_manager','teacher','student','parent','librarian','transport_manager','driver','exam_officer','support_staff','nurse'];
 return '<h2>Official school announcements</h2>'+(editable?form('announcement','Create an official school announcement',field('Title','text','title','required maxlength="120"')+field('Message','text','body','required maxlength="1000"')+select('Audience','audience',option('_all','All school members')+a.map(x=>option(x,short(x))).join('')),'Post announcement'):'')+
 (rows.length?rows.map(r=>'<article class="card"><div class="row between"><h2>'+text(r.title)+'</h2><span class="badge">Official school announcement</span>'+status(r.audience||'all')+'</div><p>'+text(r.body)+'</p>'+(readIds.has(r.id)?'<span class="badge green">Read</span>':'<form data-form="readAnnouncement"><input type="hidden" name="id" value="'+text(r.id)+'"><button type="submit" class="quiet">Mark read</button><div role="status"></div></form>')+'</article>').join(''):empty('No official school announcements for this account.'));}
 case 'School settings':return (role('owner')?'<section id="attendance-lock-settings" class="card"><h2>Attendance register lock</h2></section><section id="bank-settings" class="card"><h2>Billing settings</h2><p>Loading billing settings…</p></section>':'')+(branches.length?branches.map(b=>{const current=rows.find(r=>r.branch_id===b.id);return form('branchPreference','Branch settings: '+text(b.name),'<input type="hidden" name="id" value="'+text(b.id)+'">'+field('Display label','text','label','required maxlength="100" value="'+text(current?.public_label??b.name)+'"')+field('Contact email','email','email','maxlength="254" value="'+text(current?.contact_email??'')+'"'),'Save branch settings')}).join(''):empty('No accessible branches.'));
 default:return empty('No records.');}
}
function studentLessonGroups(lessons,now){
 const current=[],upcoming=[];
 for(const row of Array.isArray(lessons)?lessons:[]){
  const starts=Date.parse(row?.begins_at), ends=Date.parse(row?.ends_at);
  if(!Number.isFinite(starts)||!Number.isFinite(ends)||ends<=starts||ends<=now)continue;
  (starts<=now?current:upcoming).push(row);
 }
 const ascending=(a,b)=>Date.parse(a.begins_at)-Date.parse(b.begins_at);
 return {current:current.sort(ascending),upcoming:upcoming.sort(ascending)};
}
function lessonDate(value,zone){
 const options={weekday:'short',day:'numeric',month:'short',hour:'numeric',minute:'2-digit',timeZoneName:'short',timeZone:zone||'UTC'};
 try{return new Intl.DateTimeFormat(undefined,options).format(new Date(value));}
 catch{return new Intl.DateTimeFormat(undefined,{...options,timeZone:'UTC'}).format(new Date(value));}
}
function displayDate(v){if(!v)return '—';const d=new Date(v);return Number.isNaN(+d)?'—':d.toLocaleString()}
function money(n,c,digits=2){try{const d=c==='PKR'&&digits===2&&Number(n)%100===0?0:digits;return new Intl.NumberFormat('en',{style:'currency',currency:c,minimumFractionDigits:d,maximumFractionDigits:d}).format(Number(n)/10**digits)}catch{return '—'}}

function assignmentWritingFields(quiz=false){
 return '<label class="span learning-writing-field">'+(quiz?'Quiz title':'Assignment title')+'<input name="title" type="text" required maxlength="120" placeholder="Enter a short subject line"></label>'+
  '<label class="span learning-writing-field">Instructions<textarea name="instructions" rows="7" maxlength="6000" placeholder="Write what students should do and how to submit it."></textarea></label>';
}
const canOpenInClassTests=()=>can.Learning()?teacherPanelAllowed('Learning'):role('student');
function learningModes(){
 const choices=[['assignments','Assignments'],['quizzes','Quizzes']];
 if(canOpenInClassTests())choices.push(['in_class','In-class tests']);
 return '<div class="row" role="group" aria-label="Learning view">'+choices.map(([key,label])=>'<button type="button" class="quiet" data-learning-view="'+key+'" aria-pressed="'+(state.learningView===key)+'">'+label+'</button>').join('')+'</div>';
}
function assignmentMarkFields(){
 return field('Total marks','number','total_marks','required min="0.01" max="10000" step="0.01"')+
  field('Passing marks','number','pass_marks','required min="0.01" max="10000" step="0.01"')+
  '<p class="span muted">A student passes when their score meets or exceeds the passing marks.</p>';
}
function assignmentSubmissionType(){return select('Submission type','submission_type',option('online','Online submission')+option('physical','Physical submission'));}
function teacherAssignmentForm(choices,classes,branches,quizzes=false){
 if(!Array.isArray(choices))return empty('Your teaching assignments could not load. Refresh this page to try again.');
 const unique=new Map(choices.filter(x=>uuid(x.class_id)&&uuid(x.subject_id)).map(x=>[x.class_id,x.class_name]));
 if(!unique.size)return empty('No linked classes and subjects are available in this view.');
 const options=[...unique].sort((a,b)=>String(a[1]).localeCompare(String(b[1]),undefined,{numeric:true})).map(([id,name])=>{
  const cls=classes.find(c=>c.id===id);
  const branch=cls?lookup(branches,cls.branch_id,''):null;
  return option(id,[name,branch].filter(Boolean).join(' · '));
 }).join('');
 const composer=quizzes?'<div class="span" data-quiz-composer>'+hiddenField('submission_type','quiz')+hiddenField('quiz_count','0')+field('Time limit in minutes (optional)','number','duration_minutes','min="1" max="180" step="1"')+field('Passing marks (optional)','number','passing_marks','min="1" max="40" step="1" aria-describedby="quiz-pass-help"')+'<p class="muted" id="quiz-pass-help" data-quiz-pass-help>Enter the number of correct answers needed to pass, or leave blank to show a score only.</p><p class="muted">Add questions, answer options, and one correct answer per question.</p><div class="stack" data-quiz-editor></div><div class="row"><button type="button" class="quiet" data-quiz-add-question>Add question</button><button type="button" class="quiet" data-quiz-remove-question>Remove last question</button></div></div>':assignmentSubmissionType()+assignmentMarkFields();
 const deadline=quizzes?'<div class="span">'+field('Quiz deadline (your local time)','datetime-local','due','required aria-describedby="quiz-deadline-help"')+'<p class="muted" id="quiz-deadline-help">The last date and time students can submit. If you choose Schedule, “Post at” is when the quiz opens, and the deadline must be later. A time limit starts when a student selects Start quiz, but never extends this deadline.</p></div>':field('Due (your local time)','datetime-local','due');
 const markup=form('teacherAssignment',quizzes?'New quiz':'Add assignment',select('Class', 'class',option('','Choose a linked class')+options)+
 select('Subject','subject',option('','Choose a class first'))+assignmentWritingFields(quizzes)+deadline+composer+
 select('Posting','mode',option('now','Post now')+option('schedule','Schedule'))+
 '<div data-assignment-schedule hidden>'+field('Post at (your local date and time)','datetime-local','schedule_at','disabled')+'</div>', quizzes?'Post quiz':'Post assignment');
 return markup;
}
function setupTeacherAssignmentForm(run,choices){
 const form=screen.querySelector('form[data-form="teacherAssignment"]');
 if(!form||!Array.isArray(choices)||!choices.length)return;
 const cls=form.querySelector('[name=class]'),subject=form.querySelector('[name=subject]'),mode=form.querySelector('[name=mode]'),schedule=form.querySelector('[name=schedule_at]'),wrapper=form.querySelector('[data-assignment-schedule]'),submit=form.querySelector('button[type=submit]');
 const updateSubjects=()=>{
  if(!still(run))return;
  const subjects=new Map(choices.filter(x=>x.class_id===cls.value&&uuid(x.subject_id)).map(x=>[x.subject_id,x.subject_name]));
  subject.innerHTML=option('',subjects.size?'Choose a linked subject':'Choose a class first')+[...subjects].sort((a,b)=>String(a[1]).localeCompare(String(b[1]))).map(([id,label])=>option(id,label)).join('');
  subject.value='';subject.disabled=!subjects.size;
 };
 const updateMode=()=>{
  if(!still(run))return;
  const scheduling=mode.value==='schedule';wrapper.hidden=!scheduling;schedule.disabled=!scheduling;schedule.required=scheduling;
  const item=state.learningView==='quizzes'?'quiz':'assignment';
  submit.textContent=(scheduling?'Schedule ':'Post ')+item;
 };
 cls.addEventListener('change',updateSubjects);mode.addEventListener('change',updateMode);
 updateSubjects();updateMode();
 if(state.learningView==='quizzes'){
  const due=form.querySelector('[name=due]');
  due?.addEventListener('invalid',()=>quizFormIssue(form,form.querySelector('[role=status]'),'due','Enter a date and time in Quiz deadline.'));
  setupQuizComposer(form,run);
 }
}
function quizFormIssue(formEl,feedback,name,message){
 statusText(feedback,message);
 const details=formEl.closest?.('details');
 if(details)details.open=true;
 formEl.querySelector('[name='+name+']')?.focus();
}
function setupQuizComposer(form,run){
 const editor=form.querySelector('[data-quiz-editor]'),count=form.querySelector('[name=quiz_count]'),add=form.querySelector('[data-quiz-add-question]'),remove=form.querySelector('[data-quiz-remove-question]');
 if(!editor||!count||!add||!remove)return;
 const questions=[];
 const pass=form.querySelector('[name=passing_marks]'),help=form.querySelector('[data-quiz-pass-help]');
 const update=()=>{
  count.value=String(questions.length);add.disabled=questions.length>=40;remove.disabled=questions.length<=1;
  if(pass)pass.max=String(Math.max(questions.length,1));
  if(help)help.textContent=(questions.length===1?'This quiz has 1 question. Enter 1 to require a correct answer.':'Enter 1–'+questions.length+' correct answers to pass this '+questions.length+'-question quiz.')+' Leave blank to show a score only.';
 };
 pass?.addEventListener('invalid',()=>quizFormIssue(form,form.querySelector('[role=status]'),'passing_marks','Enter a whole number from 1 to '+questions.length+', or leave Passing marks blank.'));
 const addQuestion=focus=>{
  if(!still(run)||questions.length>=40)return;
  const q=questions.length;
  const set=document.createElement('fieldset');set.className='card';
  const correct=nameForQuiz(q,'correct');
  set.innerHTML='<legend>Question '+(q+1)+'</legend>'+field('Question','text',nameForQuiz(q,'prompt'),'required maxlength="500"')+
   hiddenField(nameForQuiz(q,'count'),'2')+'<div data-quiz-options></div><button type="button" class="quiet" data-quiz-add-option>Add answer option</button> '+
   '<button type="button" class="quiet" data-quiz-remove-option>Remove last option</button>'+
   select('Correct answer',correct,option('','Select the correct option'));
  const choices=set.querySelector('[data-quiz-options]'),selectBox=set.querySelector('[name="'+correct+'"]'),optionCount=set.querySelector('[name="'+nameForQuiz(q,'count')+'"]'),more=set.querySelector('[data-quiz-add-option]'),less=set.querySelector('[data-quiz-remove-option]');
  const options=[];
  const sync=()=>{
   const prior=selectBox.value;
   selectBox.innerHTML=option('','Select the correct option')+options.map((_,i)=>option(i,'Option '+(i+1))).join('');
   selectBox.value=prior!==''&&Number(prior)<options.length?prior:'';
   optionCount.value=String(options.length);more.disabled=options.length>=6;less.disabled=options.length<=2;
  };
  const addOption=focus=>{
   if(!still(run)||options.length>=6)return;
   const i=options.length,label=document.createElement('label');label.textContent='Option '+(i+1);
   const input=document.createElement('input');input.type='text';input.name=nameForQuiz(q,'option_'+i);input.required=true;input.maxLength=240;
   label.append(input);choices.append(label);options.push(label);sync();if(focus)input.focus();
  };
  more.addEventListener('click',()=>addOption(true));less.addEventListener('click',()=>{if(still(run)&&options.length>2){options.pop().remove();sync();}});
  editor.append(set);questions.push(set);addOption(false);addOption(false);update();
  if(focus)set.querySelector('[name="'+nameForQuiz(q,'prompt')+'"]').focus();
 };
 add.addEventListener('click',()=>addQuestion(true));
 remove.addEventListener('click',()=>{if(still(run)&&questions.length>1){questions.pop().remove();update();}});
 addQuestion(false);
}
const nameForQuiz=(question,field)=>'quiz_'+question+'_'+field;
function quizDefinitions(data){
 const count=Number(data.quiz_count);if(!Number.isInteger(count)||count<1||count>40)return null;
 const questions=[];
 for(let q=0;q<count;q++){
  const value=key=>String(data[nameForQuiz(q,key)]??'').trim();
  const prompt=value('prompt'),size=Number(value('count')),raw=value('correct'),correct=Number(raw);
  if(!prompt||prompt.length>500||!Number.isInteger(size)||size<2||size>6||raw===''||!Number.isInteger(correct)||correct<0||correct>=size)return null;
  const options=Array.from({length:size},(_,i)=>value('option_'+i));
  if(options.some(x=>!x||x.length>240)||new Set(options).size!==size)return null;
  questions.push({prompt,options,correct_option:correct});
 }
 return questions;
}
function datetime(value){if(!value)return null;const date=new Date(value);if(Number.isNaN(+date))throw new ApiError(400);return date.toISOString()}
function payload(table,data,method='POST',filters={}){
 const q=new URLSearchParams();for(const [k,v] of Object.entries(filters))q.set(k,'eq.'+v);
 return api('/rest/v1/'+table+(q.size?'?'+q:''),{method,body:data});
}
function uuid(v){return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(v))}
function minor(v){const x=Number(v);if(!Number.isSafeInteger(x)||x<1||x>10000000000)throw new ApiError(400);return x}
function paymentIntent(kind,details){
 const id=kind+':'+JSON.stringify(details);if(!state.requests.has(id))state.requests.set(id,crypto.randomUUID());
 return {id,details:{...details,p_request_id:state.requests.get(id)}};
}
async function submitRecord(formEl){
 const key=formEl.dataset.form,button=formEl.querySelector('button[type=submit]'), feedback=formEl.querySelector('[role=status]');
 if(button.disabled||!state.token)return;
 const ver=controller(),school=state.school?.id;
 const a=Object.fromEntries(new FormData(formEl));const schoolKey={p_school_id:school}, scope={school_id:school};
 const guards={createSchool:()=>state.platform&&school==='_platform',schoolStatus:()=>state.platform&&school==='_platform',class:can.Classes,admission:can.Admissions,admissionStage:can.Admissions,enrol:can.Students,enrolStudent:()=>manageStudentProfiles()&&(state.screen==='Students'||state.screen==='Classes'&&uuid(state.classDetail)),attendance:can.Attendance,subject:can.Timetable,subjectRename:can.Timetable,subjectDelete:()=>role(...managers),lesson:can.Timetable,assignment:can.Learning,teacherAssignment:()=>can.Learning()&&teacherPanelAllowed('Learning')&&(teacherWorkspace()||state.learningView==='quizzes'),exam:can.Exams,publishExam:can.Exams,result:can.Exams,fee:can['Fees & finance'],payment:can['Fees & finance'],refund:can['Fees & finance'],title:can.Library,announcement:can.Communications,readAnnouncement:()=>entries().includes('Communications'),branchPreference:can['School settings'],membership:can['Staff access'],staffRole:can['Staff access'],staffRemove:can['Staff access'],staffIn:()=>role(...employees),staffOut:()=>role(...employees),staffCorrect:()=>role('owner','administrator','hr_manager'),timetablePreview:()=>role(...managers),timetableCommit:()=>role(...managers),teacherSubject:can.Classes,documentRegister:()=>role('owner','administrator'),documentArchive:()=>role('owner','administrator'),saveSchoolSettings:()=>role('owner'),saveBranch:()=>role('owner'),saveYear:()=>role(...managers),saveTerm:()=>role(...managers),publishAssignment:can.Learning,homeworkResponse:()=>role('student'),submitQuiz:()=>role('student'),homeworkFeedback:()=>role('teacher'),copy:can.Library,checkout:can.Library,returnLoan:can.Library,route:can.Transport,stop:can.Transport,allocate:can.Transport,unallocate:can.Transport};
 if(!guards[key]?.())return;
 button.disabled=true;statusText(feedback,'Saving…');let intent=null, resultTarget=null, linkTarget=null, circulationTarget=null, routeTarget=null, homeworkTarget=null, refundTarget=null;
 try {
 switch(key){
 case 'createSchool':{
 const selected=new Set(new FormData(formEl).getAll('school_feature'));
 const id=await rpc('schools_create_school_with_features',{p_name:a.name.trim(),p_slug:a.slug.trim(),p_owner_user_id:null,p_branch_name:a.branch.trim(),p_features:Object.fromEntries(Object.values(schoolModuleFlags).map(flag=>[flag,selected.has(flag)]))});
 if(!uuid(id))throw new ApiError(409);
 if(still(ver)){setPlatformSchool({id,name:a.name.trim(),status:'pending'},false);await openPage('School access','School created. Set up its first owner next.');}return;
 }
 case 'schoolStatus':await rpc('schools_set_status',{p_school_id:a.id,p_status:a.status});if(still(ver)&&state.platformScope?.id===a.id)state.platformScope={...state.platformScope,status:a.status};break;
 case 'class':{
 if(state.screen!=='Classes'||!state.cache.branches?.some(row=>row.id===a.branch)||(a.id&&!state.cache.list?.some(row=>row.id===a.id)))throw new ApiError(400);
 const name=String(a.name??'').trim();
 if(!name)throw new ApiError(400);
 await rpc('schools_save_class_details',{...schoolKey,p_branch_id:a.branch,p_name:name,...(a.id?{p_class_id:a.id}:{})});break;}
 case 'admission':await rpc('schools_save_admission',{...schoolKey,p_branch_id:a.branch,p_applicant_name:a.name.trim(),p_stage:a.stage});break;
 case 'admissionStage':{const prev=state.cache.list.find(r=>r.id===a.id);if(!prev)throw new ApiError(409);
 await rpc('schools_save_admission',{...schoolKey,p_branch_id:prev.branch_id,p_applicant_name:prev.applicant_name,p_stage:a.stage,p_admission_id:a.id});break;}
 case 'enrolStudent':{
 const displayName=String(a.name??'').trim();
 if(!displayName||!state.cache.classes?.some(c=>c.id===a.class)||(state.screen==='Classes'&&state.classDetail!==a.class))throw new ApiError(400);
 const profile=await rpc('schools_enrol_student',{...schoolKey,p_class_id:a.class,p_display_name:displayName});
 if(!uuid(profile?.id))throw new ApiError(502);
 if(still(ver)){
   if(state.screen==='Classes'){await openPage('Classes','Student added. Student number: '+String(profile.student_number??''),null,a.class);return;}
   if(manageStudentProfiles()){state.studentDetail=profile.id;await openPage('Student details','Student enrolled. The student number was generated automatically.');}
   else await openPage('Students','Student enrolled. The student number was generated automatically.');
 }
 return;}
 case 'enrol':{
 if(state.screen!=='Admissions')return;
 const application=state.cache.list?.find(r=>r.id===a.admission&&r.stage==='approved');
 if(!application||!state.cache.classes?.some(c=>c.id===a.class&&c.branch_id===application.branch_id))throw new ApiError(409);
 await rpc('schools_enrol_student',{...schoolKey,p_class_id:a.class,p_display_name:application.applicant_name.trim(),p_admission_id:application.id});
 if(still(ver))await openPage('Admissions','Applicant enrolled. The student number was generated automatically.');
 return;}

 case 'attendance':await rpc('schools_set_attendance',{...schoolKey,p_student_id:a.id,p_day:state.date,p_status:a.status});break;
 case 'staffRole':case 'staffRemove':{
  const remove=key==='staffRemove';
  if(state.screen!=='Staff access'||!uuid(a.user)||a.user===state.account?.id||['owner','student','parent'].includes(a.role)
    ||!state.cache.list?.some(r=>r.user_id===a.user&&r.role===a.role&&r.active===!remove)
    ||(remove?a.confirmation!=='REMOVE':!staffRoleChoices.includes(a.newrole)||a.newrole===a.role))throw new ApiError(400);
  const done=remove?await rpc('schools_remove_unused_staff_membership',{...schoolKey,p_user_id:a.user,p_role:a.role,p_confirmation:a.confirmation}):
   await rpc('schools_change_staff_role',{...schoolKey,p_user_id:a.user,p_old_role:a.role,p_new_role:a.newrole});
  if(done!==true)throw new ApiError(502);
  if(still(ver))await openPage('Staff access',remove?'Unused school membership removed.':'Staff role changed. Existing records were kept.');
  return;}
 case 'membership':if(!uuid(a.user))throw new ApiError(400);
 await rpc('schools_upsert_membership',{...schoolKey,p_user_id:a.user,p_role:a.role,p_active:a.active==='true'});break;
 case 'teacherSubject':{
  const ctx=state.cache.teacherLink, link=a.active==='true';
  if(state.screen!=='Classes'||!$('record-links')?.open||state.classDetail!==a.target||ctx?.id!==a.target||!uuid(a.user)||!uuid(a.subject)||!['true','false'].includes(a.active)
    ||!ctx.subjects?.some(r=>r.id===a.subject)||!ctx.teachers.some(r=>r.user_id===a.user&&(link?r.membership_active:r.assigned))
    ||(!link&&!ctx.edges.some(r=>r.teacher_user_id===a.user&&r.subject_id===a.subject)))throw new ApiError(400);
  const saved=await rpc('schools_set_class_teacher_subject',{...schoolKey,p_class_id:a.target,p_user_id:a.user,p_subject_id:a.subject,p_active:link});
  if(saved!==true)throw new ApiError(502);
  const popup=$('record-links');
  if(popup?.open&&state.cache.teacherLink===ctx){linkTarget=['teacher',a.target,a.subject];popup.close();}
  break;
 }

 case 'subject':{
  if(state.screen!=='Subjects')return;
  const classIds=[...new Set(new FormData(formEl).getAll('subject_class'))],branch=state.branch?.id??null;
  if(classIds.length>250||classIds.some(id=>!uuid(id)||!state.cache.classes?.some(c=>c.id===id&&(!branch||c.branch_id===branch))))throw new ApiError(400);
  const id=await rpc('schools_create_subject_with_classes',{...schoolKey,p_name:String(a.name??'').trim(),p_class_ids:classIds,p_branch_id:branch});
  if(!uuid(id))throw new ApiError(502);
  if(still(ver)){state.page.Subjects=0;await openPage('Subjects',classIds.length?'Subject added and linked to the selected classes.':'Subject added to the catalogue.');}
  return;}

 case 'subjectRename':case 'subjectDelete':{
  const remove=key==='subjectDelete',name=String(a.name??'').trim();
  if(state.screen!=='Subjects'||!uuid(a.id)||!state.cache.list?.some(r=>r.id===a.id&&r.name===a.expected)||(!remove&&(!name||name.length>100)))throw new ApiError(400);
  const done=await rpc('schools_manage_subject',{...schoolKey,p_subject_id:a.id,p_expected_name:a.expected,p_action:remove?'delete':'rename',p_name:remove?null:name});
  if(done!==true)throw new ApiError(502);
  if(still(ver))await openPage('Subjects',remove?'Subject deleted.':'Subject name updated.');
  return;}
 case 'lesson':{
  const lesson=state.cache.lessonInputs, room=lesson?.rooms.find(r=>r.branch_id===a.branch&&r.room_key===a.room&&r.available===true);
  if(state.screen!=='Timetable'||state.timetableView!=='schedule'||!lesson||lesson.branch!==a.branch||lesson.classId!==a.class||
   !state.cache.branches.some(row=>row.id===a.branch)||!room||!lesson.subjects.some(row=>row.id===a.subject)||
   !uuid(a.teacher))throw new ApiError(400);
  const canonical=lesson.choices.some(row=>row.class_id===a.class&&row.subject_id===a.subject&&row.teacher_user_id===a.teacher);
  const override=!canonical&&lesson.alternate&&role(...managers)&&state.cache.teachers.some(t=>t.user_id===a.teacher&&t.membership_active===true);
  if(!canonical&&!override)throw new ApiError(400);
  const window=customLessonWindow(a.start,a.duration);
  if(!window)throw new ApiError(400);
  if(override){
   const id=await rpc('schools_save_period_teacher',{...schoolKey,p_lesson_id:null,p_teacher:a.teacher,p_branch:a.branch,p_class:a.class,p_subject:a.subject,
    p_begins:window.start,p_minutes:Number(a.duration),p_room:room.room_key});
   if(!uuid(id))throw new ApiError(502);
  }else await payload('school_lessons',{...scope,class_id:a.class,subject_id:a.subject,teacher_user_id:a.teacher,begins_at:window.start,ends_at:window.end,room:room.room_key});break;}
 case 'teacherAssignment':{
 if(state.screen!=='Learning'||!uuid(a.class)||!uuid(a.subject)||!Array.isArray(state.cache.assignmentChoices)||!state.cache.assignmentChoices.some(x=>x.class_id===a.class&&x.subject_id===a.subject)||!['now','schedule'].includes(a.mode))throw new ApiError(400);
 const title=String(a.title??'').trim(),instructions=String(a.instructions??'').trim(),due=datetime(a.due),schedule=a.mode==='schedule'?datetime(a.schedule_at):null, now=Date.now();
 const quizzes=state.learningView==='quizzes',type=a.submission_type??'online';
 if(!title||title.length>120||instructions.length>6000||(quizzes?type!=='quiz':!['physical','online'].includes(type)))throw new ApiError(400);
 const questions=quizzes?quizDefinitions(a):null;
 if(quizzes){
  if(!due){quizFormIssue(formEl,feedback,'due','Enter a date and time in Quiz deadline.');return;}
  if(a.mode==='schedule'&&(!schedule||Date.parse(schedule)<=now)){quizFormIssue(formEl,feedback,'schedule_at','Choose a future date and time in Post at.');return;}
  if(Date.parse(due)<=(schedule?Date.parse(schedule):now)){quizFormIssue(formEl,feedback,'due',schedule?'Quiz deadline must be later than Post at.':'Quiz deadline must be in the future.');return;}
  if(!questions){statusText(feedback,'Each quiz question needs distinct options and a correct answer.');return;}
 }else{
  if(a.mode==='schedule'&&(!schedule||Date.parse(schedule)<=now)){statusText(feedback,'Choose a future date and time to schedule the assignment.');return;}
  if(!due||Date.parse(due)<=(schedule?Date.parse(schedule):now)){statusText(feedback,'Choose a deadline after the assignment will be posted.');return;}
 }
 const duration=quizzes&&a.duration_minutes?Number(a.duration_minutes):null;
 if(duration!==null&&(!Number.isInteger(duration)||duration<1||duration>180)){statusText(feedback,'Enter a time limit between 1 and 180 minutes.');return;}
 const passing=quizzes&&a.passing_marks?Number(a.passing_marks):null;
 if(passing!==null&&(!Number.isInteger(passing)||passing<1||passing>questions.length)){
  quizFormIssue(formEl,feedback,'passing_marks','Enter a whole number from 1 to '+questions.length+', or leave Passing marks blank.');return;
 }
 const common={...schoolKey,p_class_id:a.class,p_subject_id:a.subject,p_title:title,p_instructions:instructions,p_due_at:due,p_schedule_at:schedule};
 let result;
 if(!quizzes){
  const {assignmentGradingRule}=await import('./school-assignment-gradebook.mjs?v=1');if(!still(ver))return;
  const rule=assignmentGradingRule(a.total_marks,a.pass_marks);
  if(!rule){statusText(feedback,'Enter total and passing marks. Passing marks must not exceed the total.');return;}
  result=await rpc('schools_post_marked_assignment',{...common,p_submission_type:type,p_total_marks:rule.total,p_pass_marks:rule.passing});
 }else{
 const args={...common,p_questions:questions};
 result=passing!==null?await rpc('schools_post_quiz_with_rules',{...args,p_passing_marks:passing,p_duration_minutes:duration}):duration===null?await rpc('schools_post_assignment',{...args,p_submission_type:type}):await rpc('schools_post_timed_quiz',{...args,p_duration_minutes:duration});
 }
 if(!uuid(result?.id)||result.published!==(schedule===null)||Boolean(result.scheduled_for)!==Boolean(schedule))throw new ApiError(502);
 if(still(ver))await openPage('Learning',quizzes?(schedule?'Quiz scheduled.':'Quiz posted.'):(schedule?'Assignment scheduled.':'Assignment posted.'));
 return;}
 case 'assignment':{
  if(teacherWorkspace())throw new ApiError(403);
  if(a.publish==='true'&&(!a.due||Date.parse(a.due)<=Date.now()))throw new ApiError(400);
  const {assignmentGradingRule}=await import('./school-assignment-gradebook.mjs?v=1');if(!still(ver))return;
  const rule=assignmentGradingRule(a.total_marks,a.pass_marks);
  if(!rule){statusText(feedback,'Enter total and passing marks. Passing marks must not exceed the total.');return;}
  await payload('school_assignments',{...scope,class_id:a.class,subject_id:a.subject,title:a.title.trim(),instructions:a.instructions.trim(),due_at:datetime(a.due),published:a.publish==='true',submission_type:a.submission_type==='physical'?'physical':'online',assignment_total_marks:rule.total,assignment_pass_marks:rule.passing});break;}
 case 'documentRegister':await rpc('schools_register_document',{...schoolKey,p_title:a.title.trim(),p_kind:a.kind,p_extension:a.extension});break;
 case 'documentArchive':if(!state.cache.docs?.some(r=>r.id===a.id&&r.state!=='archived'))throw new ApiError(409);
 await rpc('schools_archive_document',{...schoolKey,p_document_id:a.id});break;
 case 'saveSchoolSettings':await rpc('schools_save_settings',{...schoolKey,p_timezone:a.timezone.trim(),p_currency:a.currency.trim().toUpperCase(),p_language:a.language.trim(),p_brand_name:a.brand.trim(),p_website_url:a.website.trim()||null});break;
 case 'saveBranch':await rpc('schools_save_branch',{...schoolKey,p_name:a.name.trim(),p_branch_id:a.id||null});break;
 case 'saveYear':await rpc('schools_save_academic_year',{...schoolKey,p_name:a.name.trim(),p_starts_on:a.start,p_ends_on:a.end,p_year_id:a.id||null});break;
 case 'saveTerm':await rpc('schools_save_term',{...schoolKey,p_year_id:a.year,p_name:a.name.trim(),p_starts_on:a.start,p_ends_on:a.end,p_term_id:a.id||null});break;
 case 'publishAssignment':{const draft=state.cache.list.find(r=>r.id===a.assignment);if(!draft||draft.published||draft.scheduled_for||!a.due||Date.parse(a.due)<=Date.now())throw new ApiError(400);await payload('school_assignments',{due_at:datetime(a.due),published:true},'PATCH',{...scope,id:a.assignment});break;}
 case 'submitQuiz':{
 const panel=$('homework-details'), attempt=panel?._quiz, candidate=state.cache.list.find(r=>r.id===a.assignment);
 if(state.screen!=='Learning'||state.learningView!=='quizzes'||!candidate?.published||candidate.submission_type!=='quiz'||!attempt||attempt.id!==a.assignment||attempt.request!==panel._request)throw new ApiError(400);
 const answers=attempt.questions.map((q,i)=>{
  const raw=a['quiz_answer_'+i],value=Number(raw);
  return raw!==undefined&&raw!==''&&Number.isInteger(value)&&value>=0&&value<q.options.length?value:null;
 });
 if(answers.some(v=>v===null)||answers.length===0){statusText(feedback,'Answer every question before submitting.');return;}
 const result=await rpc('schools_submit_assignment_quiz',{...schoolKey,p_assignment_id:a.assignment,p_answers:answers});
 if(!validQuizResult(result)||result.total!==answers.length)throw new ApiError(502);
 if(still(ver)&&panel._quiz===attempt&&panel._request===attempt.request){
  panel._quiz=null;panel.innerHTML=assignmentHeading(candidate)+quizRequiredMarks(result.passing_marks??candidate.passing_marks)+quizScore(result);
 }
 return;}
 case 'homeworkResponse':case 'homeworkFeedback':{
 const candidate=state.cache.list.find(r=>r.id===a.assignment);
 const isResponse=key==='homeworkResponse', message=String(a.answer??'').trim();
 if(state.screen!=='Learning'||!candidate?.published||!uuid(a.student)||message.length<1||message.length>(isResponse?8000:4000))throw new ApiError(400);
 if((candidate.submission_type??'online')!=='online')throw new ApiError(400);
 if(isResponse&&(!candidate.due_at||Date.now()>=Date.parse(candidate.due_at)))throw new ApiError(400);
 const body={...scope,class_id:candidate.class_id,assignment_id:candidate.id,student_id:a.student,[isResponse?'response':'feedback']:message};
 await payload(isResponse?'school_assignment_submissions':'school_assignment_feedback',body);
 homeworkTarget=candidate.id;break;}
 case 'exam':await payload('school_exams',{...scope,class_id:a.class,subject_id:a.subject,name:a.title.trim(),scheduled_at:datetime(a.when),published:false});break;
 case 'publishExam':await payload('school_exams',{published:true},'PATCH',{...scope,id:a.id});break;
 case 'result':{const scan=state.cache.list.find(r=>r.id===a.exam);const score=Number(a.score);
 if(!scan||a.score===''||!Number.isFinite(score)||score<0||score>100)throw new ApiError(400);
 const matching=await records('school_exam_results','student_id',{filters:{exam_id:a.exam,student_id:a.student},limit:1});
 if(!still(ver))return;
 if(matching.length)await payload('school_exam_results',{score_percent:score},'PATCH',{...scope,exam_id:a.exam,student_id:a.student});
 else await payload('school_exam_results',{...scope,class_id:scan.class_id,exam_id:a.exam,student_id:a.student,score_percent:score});
 resultTarget=a.exam;break;}
 case 'fee':{
 const currency=a.currency.toUpperCase(), bill=await import('./school-billing-money.mjs?v=1');
 if(!still(ver))return;
 const amount=bill.chargeUnits(a.amount,currency);
 if(amount===null||!bill.billingCurrencies.includes(currency))throw new ApiError(400);
 intent=paymentIntent(key,{...schoolKey,p_student_id:a.student,p_label:a.label.trim(),p_currency:currency,p_amount_minor:amount,p_due_date:a.date});
 await rpc('schools_issue_fee',intent.details);break;}
 case 'staffIn':{
 if(state.screen!=='Staff time'||state.cache.openEntry)throw new ApiError(409);
 intent=paymentIntent(key,{...schoolKey});await rpc('schools_staff_clock_in',intent.details);break;}
 case 'staffOut':{
 if(state.screen!=='Staff time'||!state.cache.ownDirectory?.length||state.cache.openEntry?.id!==a.entry)throw new ApiError(409);
 intent=paymentIntent(key,{...schoolKey,p_entry_id:a.entry});await rpc('schools_staff_clock_out',intent.details);break;}
 case 'staffCorrect':{
 const entry=state.cache.rows?.find(r=>r.id===a.entry), reason=String(a.reason??'').trim(), time=managerCloseUtc(a.verified);
 if(state.screen!=='Staff time'||!entry||entry.clocked_out_at||entry.employee_id===state.account?.id||!time||!Number.isFinite(Date.parse(entry.clocked_in_at))||Date.parse(time)<Date.parse(entry.clocked_in_at)||Date.parse(time)>Date.now()||reason.length<5||reason.length>300)
  throw new ApiError(400);
 await rpc('schools_hr_close_staff_time',{...schoolKey,p_entry_id:entry.id,p_clocked_out_at:time,p_reason:reason});break;}
 case 'timetablePreview':{await previewTimetable(a,formEl,ver);return;}
 case 'timetableCommit':{await commitTimetable(a,ver);return;}
 case 'refund':{
 const context=$('fee-receipts')?._refundContext, cap=context?.remaining.get(a.payment);
 if(state.screen!=='Fees & finance'||context?.invoice!==a.id||a.confirm!=='yes'||!Number.isSafeInteger(cap)||minor(a.amount)>cap)throw new ApiError(400);
 const reason=String(a.reason??'').trim();if(reason.length<1||reason.length>160)throw new ApiError(400);
 intent=paymentIntent(key,{...schoolKey,p_payment_id:a.payment,p_amount_minor:minor(a.amount),p_reason:reason});
 await rpc('schools_record_fee_refund',intent.details);refundTarget=context.invoice;break;}
 case 'payment':intent=paymentIntent(key,{...schoolKey,p_invoice_id:a.id,p_amount_minor:minor(a.amount),p_method:a.method});await rpc('schools_record_fee_payment',intent.details);break;
 case 'title':await rpc('schools_library_add_title',{...schoolKey,p_title:a.title.trim(),p_author:a.author.trim()||null,p_isbn:a.isbn.trim()||null});break;
 case 'copy':await rpc('schools_library_add_copy',{...schoolKey,p_title_id:a.title,p_barcode:a.barcode.trim()});circulationTarget=a.title;break;
 case 'checkout':if(!uuid(a.student))throw new ApiError(400);await rpc('schools_library_checkout',{...schoolKey,p_copy_id:a.copy,p_student_id:a.student,p_due_on:a.due});circulationTarget=a.title;break;
 case 'returnLoan':await rpc('schools_library_return',{...schoolKey,p_loan_id:a.loan});circulationTarget=a.title;break;
 case 'route':if((a.driver&&!uuid(a.driver))||!Number.isInteger(Number(a.capacity))||Number(a.capacity)<1)throw new ApiError(400);await rpc('schools_transport_add_route',{...schoolKey,p_name:a.name.trim(),p_vehicle_label:a.vehicle.trim(),p_capacity:Number(a.capacity),p_driver_user_id:a.driver||null});break;
 case 'stop':if(!Number.isInteger(Number(a.order))||Number(a.order)<1)throw new ApiError(400);await rpc('schools_transport_add_stop',{...schoolKey,p_route_id:a.route,p_name:a.name.trim(),p_stop_order:Number(a.order)});routeTarget=a.route;break;
 case 'allocate':if(!uuid(a.student))throw new ApiError(400);await rpc('schools_transport_assign',{...schoolKey,p_route_id:a.route,p_stop_id:a.stop,p_student_id:a.student});routeTarget=a.route;break;
 case 'unallocate':await rpc('schools_transport_unassign',{...schoolKey,p_route_id:a.route,p_student_id:a.student});routeTarget=a.route;break;
 case 'announcement':await payload('school_announcements',{...scope,title:a.title.trim(),body:a.body.trim(),audience:a.audience==='_all'?null:a.audience});break;
 case 'readAnnouncement':try{await payload('school_announcement_receipts',{...scope,announcement_id:a.id});}catch(e){if(e.status!==409)throw e}break;
 case 'branchPreference':{const found=state.cache.list.some(r=>r.branch_id===a.id);
 const details={public_label:a.label.trim(),contact_email:a.email.trim()||null};
 if(found)await payload('school_branch_preferences',details,'PATCH',{...scope,branch_id:a.id});
 else await payload('school_branch_preferences',{...scope,branch_id:a.id,...details});break;}
 default:return;
 }
 if(still(ver)){if(intent)state.requests.delete(intent.id);await openPage(state.screen,'Saved to the school workspace.',null,state.classDetail);if(resultTarget&&state.screen==='Exams')void details('results',resultTarget);if(linkTarget&&['Classes','Students'].includes(state.screen))void recordLinks(...linkTarget);if(circulationTarget&&state.screen==='Library')void libraryDetails(circulationTarget);if(routeTarget&&state.screen==='Transport')void routeDetails(routeTarget);if(homeworkTarget&&state.screen==='Learning')void homeworkDetails(homeworkTarget);if(refundTarget&&state.screen==='Fees & finance')void details('receipts',refundTarget);}
 }catch(error){if(still(ver)){if(error.status===401&&!authSession?.refresh_token){resetSession('Session could not be verified. Sign in again.');return}statusText(feedback,nameError(error));}}
 finally{button.disabled=false;}
}
async function openPlatformMembership(tenant){
 if(!state.platform||state.school?.id!=='_platform'||state.screen!=='Platform schools'||!uuid(tenant?.id)||$('platform-plan-picker'))return;
 const token=state.token,run=controller(),dialog=document.createElement('dialog');
 dialog.id='platform-plan-picker';dialog.className='platform-dialog';dialog.setAttribute('aria-labelledby','platform-plan-heading');
 dialog.innerHTML='<div class="platform-subhead"><h2 id="platform-plan-heading">School membership</h2><button type="button" class="quiet" data-close-platform-plan>Close</button></div><div class="stack" data-plan-body role="region" aria-label="School membership options">Loading plans…</div>';
 document.body.append(dialog);dialog.querySelector('[data-close-platform-plan]').addEventListener('click',()=>dialog.close());
 dialog.addEventListener('close',()=>dialog.remove(),{once:true});dialog.showModal();
 const allowed=()=>dialog.open&&still(run)&&state.school?.id==='_platform'&&state.screen==='Platform schools'&&state.platformScope?.id===tenant.id;
 const boundApi=(path,options={})=>{if(!allowed())throw new ApiError(403);return api(path,{...options,token})};
 const boundRpc=(key,body)=>boundApi('/rest/v1/rpc/'+key,{method:'POST',body});
 const target=dialog.querySelector('[data-plan-body]');
 try{const catalog=await import('./school-memberships.mjs?v=membership-approval-4');if(!allowed())return;
 await catalog.mountMembershipPlans(target,{api:boundApi,rpc:boundRpc,platform:true,assignmentOnly:true,schoolId:tenant.id,schoolName:tenant.name,schoolStatus:tenant.status,approvalWorkflow:true,onRequestChange:()=>refreshPlatformRequests(true)});
 }catch(error){if(allowed())target.textContent=nameError(error);}
}
const monthlyFeeFilters=new Map();
function schoolFinanceContext(school){
 return records('school_settings','timezone,currency',{school,limit:1,allBranches:true}).then(rows=>({zone:rows?.[0]?.timezone??'UTC',currency:rows?.[0]?.currency??'GBP'}));
}
async function setupMonthlyFeeReport(run,students){
 const school=state.school.id,branch=state.branch?.id??null,staff=can['Fees & finance'](), panel=$('monthly-fee-report');
 const active=()=>still(run)&&state.school?.id===school&&(state.branch?.id??null)===branch&&state.screen==='Fees & finance';
 if(!panel)return;
 const key=[school,branch,state.account?.id].join('/');
 if(!monthlyFeeFilters.has(key))monthlyFeeFilters.set(key,{});
 try{
  const [ui,ctx]=await Promise.all([import('./school-monthly-fees.mjs?v=monthly-fee-dialogs-1'),schoolFinanceContext(school)]);
  if(!active())return;
  const call=(name,body)=>{if(!active())throw new ApiError(403);return rpc(name,{p_school_id:school,...body});};
  const manual=screen.querySelector('form[data-form="fee"] input[name="currency"]');
  if(manual&&manual.value===manual.defaultValue)manual.value=ctx.currency;
  await ui.mountMonthlyFeeReport(panel,{active,staff,student:studentOnly(),students,...ctx,remember:monthlyFeeFilters.get(key),
   errorText:e=>e.code==='22023'&&e.serverMessage?e.serverMessage:nameError(e),
   read:(month,status,offset)=>call('schools_monthly_fee_report',{p_branch_id:branch,p_month:month,p_status:status,p_limit:51,p_offset:offset}),
   add:data=>{if(!staff||!can['Fees & finance']())throw new ApiError(403);return call('schools_add_next_month_fee',{...data,p_branch_id:branch});},
   readTotal:async()=>{
    if(!studentOnly()||!active())throw new ApiError(403);
    const balances=[];
    for(let offset=0;offset<5000;offset+=250){
     const page=await records('school_fee_balances','outstanding_minor,currency,minor_digits,id',{school,limit:250,offset,order:'id.asc',allBranches:true});
     if(!active()||!Array.isArray(page))throw new ApiError(403);
     balances.push(...page);if(page.length<250)return balances;
    }
    throw new ApiError(400);
   },
   openInvoice:(row,mode)=>{if(!active())return;if(!state.cache.list.some(x=>(x.invoice_id??x.id)===row.id))state.cache.list.push(row);
    if(staff)void details('receipts',row.id).then(()=>$('fee-receipts')?.scrollIntoView?.({block:'nearest'}));
    else if(mode)void openBankOptions(row.id,mode);
    else void openBankOptions(row.id).then(()=>$('fee-payment-options')?.scrollIntoView?.({block:'nearest'}));}
  });
 }catch(error){if(active())panel.textContent=nameError(error);}
}
async function setupClassMonthlyFee(school,classId,panel,active){
 if(!panel)return;
 try{
  const ui=await import('./school-monthly-fees.mjs?v=international-billing-1');if(!active())return;
  await ui.mountClassMonthlyFee(panel,{active,
   errorText:e=>e.code==='22023'&&e.serverMessage?e.serverMessage:nameError(e),
   load:async()=>{const [ctx,rates]=await Promise.all([schoolFinanceContext(school),records('school_class_monthly_fees','starts_month,amount_minor,currency',{school,allBranches:true,filters:{class_id:classId},limit:30,order:'starts_month.desc'})]);return {...ctx,rates};},
   save:minor=>{if(!active()||!role('owner','administrator'))throw new ApiError(403);
     return rpc('schools_save_class_monthly_fee',{p_school_id:school,p_class_id:classId,p_amount_minor:minor});}
  });
 }catch(e){if(active())panel.textContent=nameError(e);}
}
async function openBankOptions(id,mode='combined'){
 if(state.screen!=='Fees & finance'||!uuid(id))return;
 const school=state.school?.id, run=controller(), panel=$('fee-payment-options');
 const invoice=state.cache.list.find(r=>(r.invoice_id??r.id)===id);
 if(!school||!panel||!invoice)return;
 const selection=Symbol();panel._selection=selection;panel.hidden=false;panel.textContent='Checking available payment options…';
 const current=()=>still(run)&&state.school?.id===school&&state.screen==='Fees & finance'&&panel._selection===selection&&(mode==='combined'||panel.closest('dialog')?.open===true);
 const call=(name,args)=>{if(!current())throw new ApiError(403);return rpc(name,{...args,p_school_id:school})};
 try{
  const {mountInvoiceDocuments}=await import('./school-billing-documents.mjs?v=fee-document-dialogs-1');
  if(current())await mountInvoiceDocuments(panel,{invoiceId:id,call,current,mode});
 }catch{if(current())panel.textContent='Payment options are unavailable. Try refreshing the invoice.';}
}
async function loadBankSettings(run){
 const panel=$('bank-settings'), school=state.school?.id;
 if(!panel||!school)return;
 const current=()=>still(run)&&state.screen==='School settings'&&state.school?.id===school&&role('owner');
 const call=(name,args)=>{if(!current())throw new ApiError(403);return rpc(name,{...args,p_school_id:school})};
 try{const {mountBillingSettings}=await import('./school-billing-documents.mjs?v=bank-import-1');if(current())await mountBillingSettings(panel,{call,current});}
 catch{if(current())panel.textContent='Bank payment settings are unavailable.';}
}
async function details(kind,id){
 const ver=controller();const panel=$(kind==='receipts'?'fee-receipts':'exam-results');
 if(!panel)return;
 const listRow=state.cache.list.find(r=>(kind==='receipts'?(r.invoice_id??r.id):r.id)===id);
 if(!listRow)return;
 const lookupId=Symbol();panel._details=lookupId;
 panel.hidden=false;panel.textContent='Loading '+kind+'…';
 try{
 if(kind==='receipts'){
 panel._refundContext=null;
 const [payments,refundResult]=await Promise.all([
 records('school_fee_payments','id,receipt_reference,amount_minor,method,recorded_at',{filters:{invoice_id:id},order:'recorded_at.desc,id.asc',limit:100}),
 records('school_fee_refunds','id,payment_id,amount_minor,reason,refund_reference,recorded_at',{filters:{invoice_id:id},order:'recorded_at.desc,id.asc',limit:1000}).then(rows=>({rows})).catch(error=>({error}))
 ]);
 if(!still(ver)||panel._details!==lookupId)return;
 const refunds=refundResult.rows??[], refunded=new Map(), remaining=new Map();
 const paymentRefs=new Map(payments.map(p=>[p.id,p.receipt_reference]));
 for(const record of refunds)refunded.set(record.payment_id,(refunded.get(record.payment_id)??0)+Number(record.amount_minor));
 const writable=can['Fees & finance']()&&!refundResult.error&&refunds.length<1000;
 if(writable)for(const p of payments){const cap=Number(p.amount_minor)-(refunded.get(p.id)??0);if(Number.isSafeInteger(cap)&&cap>0)remaining.set(p.id,cap)}
 if(writable)panel._refundContext={invoice:id,remaining};
 panel.innerHTML='<h2>Recorded receipts</h2><p class="note">This records money already refunded outside Schools. It does not transfer funds or email a guardian.</p>'+
 (payments.length?table(['Receipt reference','Amount received','Method','Date',...(writable?['External refund']:[])],payments.map(p=>{
 const cap=remaining.get(p.id);
 const controls=cap?'<details><summary>Record external refund</summary>'+form('refund','Record external refund',
 hiddenField('id',id)+hiddenField('payment',p.id)+field('Amount in minor units ('+listRow.currency+')','number','amount','required min="1" step="1" max="'+escapeText(cap)+'"')+
 field('Reason (visible to a linked guardian)','text','reason','required maxlength="160"')+'<label class="span"><input style="width:auto;min-height:auto" type="checkbox" name="confirm" value="yes" required> I confirm the money has already been returned outside Schools.</label>','Save refund record')+'</details>':'—';
 return [escapeText(p.receipt_reference),escapeText(money(p.amount_minor,listRow.currency,listRow.minor_digits)),escapeText(short(p.method)),escapeText(displayDate(p.recorded_at)),...(writable?[controls]:[])];
 })):empty('No accessible receipts for this invoice.'))+
 '<h3 class="data-title">Recorded external refunds</h3>'+
 (refundResult.error?'<p class="note warn" role="status">Refund records are currently unavailable.</p>':refunds.length?table(['Original receipt','Refund reference','Amount refunded','Date','Reason'],refunds.map(r=>[escapeText(paymentRefs.get(r.payment_id)??'Receipt'),escapeText(r.refund_reference??'—'),escapeText(money(r.amount_minor,listRow.currency,listRow.minor_digits)),escapeText(displayDate(r.recorded_at)),escapeText(r.reason??'—')])):empty('No accessible external refunds recorded for this invoice.'))+
 (refunds.length===1000?'<p class="note warn">Only the latest 1,000 refunds are shown. Recording further refunds from this view is disabled until the existing records can be reviewed.</p>':'')+
 (can['Fees & finance']()&&Number(listRow.outstanding_minor)>0?form('payment','Record money already received',hiddenField('id',id)+field('Amount in minor units','number','amount','required min="1" step="1" max="'+escapeText(listRow.outstanding_minor)+'"')+select('Method','method',option('cash','Cash')+option('bank_transfer','Bank transfer')+option('card_external','Card paid elsewhere')),'Record payment'):'');
 }else{
 const [results,students]=await Promise.all([
 records('school_exam_results','student_id,score_percent',{filters:{exam_id:id},limit:100}),
 records('school_students',core.school_students,{filters:{class_id:listRow.class_id},limit:100})
 ]);
 if(!still(ver)||panel._details!==lookupId)return;
 const byId=new Map(students.map(x=>[x.id,x]));
 panel.innerHTML='<h2>'+escapeText(listRow.name)+' results</h2>'+(results.length?table(['Student','Score'],results.map(r=>[escapeText(byId.get(r.student_id)?.display_name??'Student'),escapeText(r.score_percent)+'%'])):empty('No accessible results. Draft results are not visible to students or guardians.'))+
 (can.Exams()&&students.length?form('result','Record a mark','<input type="hidden" name="exam" value="'+escapeText(id)+'">'+select('Student','student',collection(students,'display_name'))+field('Percentage score','number','score','required min="0" max="100" step="0.01"'),'Save mark'):'');
 }
 }catch(error){if(still(ver)&&panel._details===lookupId)panel.innerHTML='<div class="note warn" role="alert">'+escapeText(nameError(error))+'</div>';}
}
$('choose-school').addEventListener('click',openSchoolPicker);
$('school-picker-close').addEventListener('click',closeSchoolPicker);
$('school-picker').addEventListener('close',()=>{clearTimeout(pickerState.timer);pickerState.sequence++;pickerState.rows=[];$('choose-school').focus();});
$('school-picker-query').addEventListener('input',()=>{clearTimeout(pickerState.timer);pickerState.sequence++;pickerState.rows=[];$('school-picker-rows').innerHTML='';$('school-picker-prev').hidden=$('school-picker-next').hidden=true;pickerState.offset=0;pickerState.timer=setTimeout(()=>void loadSchoolPicker(),180);});
$('school-picker-prev').addEventListener('click',()=>{if(pickerState.offset<schoolPickerSize)return;pickerState.offset-=schoolPickerSize;void loadSchoolPicker()});
$('school-picker-next').addEventListener('click',()=>{if(!pickerState.more)return;pickerState.offset+=schoolPickerSize;void loadSchoolPicker()});
$('school-picker-rows').addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return;
 if(b.hasAttribute('data-school-picker-clear')&&inPlatform()){closeSchoolPicker();setPlatformSchool(null);return;}
 if(b.dataset.schoolPickerIndex!==undefined)selectSchoolFromPicker(Number(b.dataset.schoolPickerIndex));
});
window.addEventListener?.('focus',()=>void refreshPlatformRequests());
document.addEventListener('visibilitychange',()=>{if(!document.hidden)void refreshPlatformRequests();});
$('choose-branch')?.addEventListener('click',openBranchPicker);
$('close-branch-picker')?.addEventListener('click',()=>$('branch-picker')?.close());
$('branch-picker')?.addEventListener('close',()=>{branchSequence++;});
$('search-branches')?.addEventListener('input',showBranchChoices);
$('branch-picker-list')?.addEventListener('click',event=>{
 const b=event.target.closest('button[data-branch-id]');if(b)void selectBranchScope(b.dataset.branchId);
});
$('login').addEventListener('submit',submitLogin);
$('mfa-form').addEventListener('submit',submitMfa);
$('mfa-cancel').addEventListener('click',()=>$('mfa').close());
$('mfa').addEventListener('close',closeMfa);
$('my-profile').addEventListener('click',()=>{
 if(!state.token||!entries().includes('My profile'))return;
 drawer(false);return openPage('My profile');
});
$('mobile-account')?.addEventListener('click',()=>{
 if(!state.token||!entries().includes('Security'))return;
 drawer(false);return openPage('Security');
});
$('signout').addEventListener('click',()=>{const token=state.token;resetSession('You signed out.');void revoke(token);$('email').focus()});
$('tenant').addEventListener('change',e=>switchTenant(e.target.value));
$('open-nav').addEventListener('click',()=>drawer(!$('sidebar').classList.contains('open')));
$('close-nav').addEventListener('click',()=>{drawer(false);$('open-nav').focus()});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!document.querySelector('dialog[open]')&&$('sidebar').classList.contains('open')){drawer(false);$('open-nav').focus()}});
$('workspace').addEventListener('change',e=>{
 if(e.target.id==='day'&&e.target.value){state.date=e.target.value;state.page.Attendance=0;void openPage('Attendance');return;}
 if(e.target.id!=='subject-class-filter'||state.screen!=='Subjects'||!can.Timetable())return;
 const id=e.target.value,branch=state.branch?.id??null;
 if(id&&(!uuid(id)||!state.cache.classes?.some(c=>c.id===id&&(!branch||c.branch_id===branch))))return;
 state.subjectClassFilter=id?{school:state.school.id,branch,classId:id}:null;state.page.Subjects=0;
 void openPage('Subjects');
});
document.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return;
 if(b.hasAttribute('data-documents-archived')&&state.screen==='Documents'&&role('owner','administrator')){state.documentArchived=!state.documentArchived;state.page.Documents=0;void openPage('Documents');return}
 if(b.hasAttribute('data-export-documents')&&state.screen==='Documents'&&role('owner')){void exportDocumentIndex(b);return}
 if(b.hasAttribute('data-choose-school')){openSchoolPicker();return}
 if(b.dataset.manageSchool&&inPlatform()&&state.screen==='Platform schools'){const school=state.cache.list.find(r=>r.id===b.dataset.manageSchool);if(school){setPlatformSchool(school,false);void openPage('School access')}return}
 if(b.dataset.planSchool&&state.platform&&state.school?.id==='_platform'&&state.screen==='Platform schools'){const tenant=state.cache.list.find(s=>s.id===b.dataset.planSchool);if(tenant){setPlatformSchool(tenant,false);void openPlatformMembership(tenant)}return}
 if(b.hasAttribute('data-clear-plan')&&state.platform&&state.school?.id==='_platform'){setPlatformSchool(null);return}
 if(b.hasAttribute('data-open-learning-create')&&state.screen==='Learning'&&can.Learning()&&teacherPanelAllowed('Learning')){
  const dialog=$('learning-create-dialog');if(dialog&&!dialog.open)dialog.showModal();return;
 }
 if(b.hasAttribute('data-close-learning-create')){if($('learning-create-dialog')?.open)$('learning-create-dialog').close();return;}
 if(b.hasAttribute('data-open-schedule-lesson')&&state.screen==='Timetable'&&can.Timetable()){void openPage('Timetable','',null,null,null,'schedule');return;}
 if(b.dataset.target){drawer(false);$('workspace').focus();void openPage(b.dataset.target);return}
 if(b.hasAttribute('data-student-performance')){void openStudentPerformance(b.dataset.studentPerformance,b);return;}
 if(b.hasAttribute('data-close-student-performance')){if($('student-performance-dialog')?.open)$('student-performance-dialog').close();return;}
 if(b.hasAttribute('data-open-student-requests')){void openStudentRequests();return;}
 if(b.hasAttribute('data-close-student-requests')){$('student-requests-dialog')?.close();return;}
 if(b.hasAttribute('data-student-records')){void openStudentRecords();return;}
 if(b.hasAttribute('data-close-student-records')){$('student-records-dialog')?.close();return;}
 if(b.dataset.studentDetails&&state.screen==='Students'&&manageStudentProfiles()){
  const id=b.dataset.studentDetails;
  if(uuid(id)&&state.cache.list?.some(row=>row.id===id)){state.studentDetail=id;void openPage('Student details');}
  return;
 }
 if(b.hasAttribute('data-refresh')){void openPage(state.screen,'',null,state.classDetail,null,state.timetableView);return}
 if(b.dataset.page){state.page[state.screen]=Math.max(0,(state.page[state.screen]??0)+Number(b.dataset.page));void openPage(state.screen);return}
 if(b.dataset.openClass&&state.screen==='Classes'&&!state.classDetail&&state.cache.list?.some(r=>r.id===b.dataset.openClass)){
  void openPage('Classes','',null,b.dataset.openClass);return;
 }
 if(b.dataset.subjectProfile&&state.screen==='Subjects'){void openSubjectProfile(b.dataset.subjectProfile);return;}
 if(b.hasAttribute('data-add-subject')&&state.screen==='Subjects'&&can.Timetable()){$('subject-create-dialog')?.showModal();return;}
 if(b.hasAttribute('data-close-add-subject')){$('subject-create-dialog')?.close();return;}
 if(b.hasAttribute('data-class-add')&&state.screen==='Classes'&&!state.classDetail&&can.Classes()){
  $('class-create-dialog')?.showModal();return;
 }
 if(b.hasAttribute('data-close-add-class')){$('class-create-dialog')?.close();return;}
 if(b.dataset.classRosterPage&&state.screen==='Classes'&&state.classDetail){
  const key='class-roster:'+state.classDetail;state.page[key]=Math.max(0,(state.page[key]??0)+Number(b.dataset.classRosterPage));
  void openPage('Classes','',null,state.classDetail);return;
 }
 if(b.hasAttribute('data-class-attendance')&&state.screen==='Classes'&&uuid(state.classDetail)&&can.Classes()){
  void openPage('Attendance','',null,state.classDetail);return;
 }
 if(b.dataset.classStudent&&state.screen==='Classes'&&state.classDetail&&manageStudentProfiles()){
  const id=b.dataset.classStudent;
  if(uuid(id)&&state.cache.classRoster?.some(row=>row.id===id)){state.studentDetail=id;void openPage('Student details');}
  return;
 }
 if(b.hasAttribute('data-promote-batch')&&state.screen==='Classes'&&uuid(state.classDetail)&&manageStudentProfiles()){
  const run=controller(),school=state.school?.id,cid=state.classDetail;
  const active=()=>still(run)&&state.screen==='Classes'&&state.school?.id===school&&state.classDetail===cid&&manageStudentProfiles();
  void import('./school-batch-promotion.mjs?v=1').then(module=>{
   if(!active()||screen.querySelector('.class-promotion-dialog'))return;
   return module.openBatchPromotion({host:screen,active,errorText:nameError,
    call:(target,students,expected)=>{if(!active())throw new ApiError(403);return rpc('schools_promote_class_batch',{p_school_id:school,p_source:cid,p_target:target,p_students:students,p_expected:expected});},
    complete:count=>{if(active()){state.page['class-roster:'+cid]=0;void openPage('Classes',count+' students promoted.',null,cid);}}
   });
  }).catch(error=>{if(active())void openPage('Classes',nameError(error),null,cid);});
  return;
 }
 if(b.hasAttribute('data-class-add-student')&&state.screen==='Classes'&&state.classDetail&&manageStudentProfiles()){
  const pane=showClassPane('class-add-student');
  if(pane){pane.innerHTML=form('enrolStudent','Add student',hiddenField('class',state.classDetail)+field('Student name','text','name','required maxlength="100"')+'<p class="span muted">This creates a student record and number in this class, not a login.</p>','Add student');pane.scrollIntoView({block:'nearest'});}
  return;
 }
 if(b.dataset.classSubjects&&state.classDetail===b.dataset.classSubjects){void editClassSubjects(b.dataset.classSubjects);return}
 if(b.dataset.editClass&&state.screen==='Classes'&&can.Classes()){
  if(state.classDetail!==b.dataset.editClass)return;
  const row=state.cache.list.find(r=>r.id===b.dataset.editClass),pane=$('class-edit');
  if(row&&pane&&!pane.open){
   const mayEditFee=role('owner','administrator'),school=state.school.id,run=controller(),classId=row.id;
   pane.innerHTML='<div class="class-dialog-top"><button type="button" class="quiet" data-close-edit-class aria-label="Close edit class form">Close</button></div>'+
    classForm(state.cache.branches,row)+(mayEditFee?'<section id="class-monthly-fee" class="class-fee-card class-fee-in-dialog"><p role="status">Loading class fee…</p></section>':'');
   pane.showModal();
   if(mayEditFee){
    const feePanel=pane.querySelector('#class-monthly-fee');
    const feeActive=()=>still(run)&&state.school?.id===school&&state.screen==='Classes'&&state.classDetail===classId&&
     pane.open&&pane.querySelector('#class-monthly-fee')===feePanel&&role('owner','administrator');
    void setupClassMonthlyFee(school,classId,feePanel,feeActive);
   }
  }
  return;
 }
 if(b.hasAttribute('data-close-edit-class')){const pane=$('class-edit');if(pane?.open)pane.close();return;}
 if(b.dataset.classSubjectLink&&state.screen==='Classes'&&can.Classes()){void recordLinks('teacher',state.classDetail,b.dataset.classSubjectLink);return;}
 if(b.hasAttribute('data-close-class-subject-link')){const panel=$('record-links');if(panel?.open)panel.close();return;}
 if(b.dataset.results)void details('results',b.dataset.results);
 if(b.dataset.receipts)void details('receipts',b.dataset.receipts);
 if(b.dataset.bankOptions)void openBankOptions(b.dataset.bankOptions);
 if(b.dataset.circulation)void libraryDetails(b.dataset.circulation);
 if(b.dataset.route)void routeDetails(b.dataset.route);
 if(b.dataset.learningView&&state.screen==='Learning'&&(['assignments','quizzes'].includes(b.dataset.learningView)||b.dataset.learningView==='in_class'&&canOpenInClassTests())){
  if(state.learningView!==b.dataset.learningView){state.learningView=b.dataset.learningView;state.page.Learning=0;void openPage('Learning');}
  return;
 }
 if(b.dataset.homework)void homeworkDetails(b.dataset.homework);
});
screen.addEventListener('submit',e=>{
 const lookup=e.target.closest('form[data-directory]');
 if(lookup){e.preventDefault();const type=lookup.dataset.directory,target=lookup.dataset.directoryTarget;
 const module={finance:'Fees & finance',library:'Library',transport:'Transport'}[type];
 if(!module||state.screen!==module||!can[module]?.())return;
 state.directoryQueries[type]=String(new FormData(lookup).get('query')??'').trim().slice(0,80);
 if(type==='finance')void openPage(module);
 else if(type==='library')void libraryDetails(target);
 else void routeDetails(target);
 return}
 const formEl=e.target.closest('form[data-form]');if(formEl){e.preventDefault();void submitRecord(formEl)}
});
function openWorkspace(){
 const submit=$('login').querySelector('button[type=submit]');
 if(!host){
  submit.disabled=true;
  authMessage('The secure workspace is not configured. You can still use the fictional design preview.');
  finishOpening(false);return;
 }
 const restored=tabSession.restore()??tabSession.readFamily?.();
 if(!restored){finishOpening(false);return;}
 const attempt=++requestEpoch;
 state.pending=true;submit.disabled=true;
 void startSession(restored,attempt,true).finally(()=>{if(attempt===requestEpoch){state.pending=false;submit.disabled=!!authSession&&!state.account;}});
}
async function resumeWorkspaceConnection(){
 const session=authSession;if(!session||state.pending)return;
 if(!session.verified||!state.account||$('screen').hidden){
  const attempt=++requestEpoch;state.pending=true;
  try{await startSession(session,attempt,true);}
  finally{if(attempt===requestEpoch){state.pending=false;$('login').querySelector('button[type=submit]').disabled=!!authSession&&$('screen').hidden;}}
  return;
 }
 try{if(await refreshWorkspaceSession()){
  if(session.familyEligible)await verifyFamilyEligibility(session,requestEpoch);
  await api('/auth/v1/user');
  if(teacherWorkspace())void refreshTeacherPanelAccess(true);
 if(role('teacher'))void refreshTeacherActions(true);
 }}catch(error){if(authSession===session&&error.code==='family_role_changed')resetSession('Your Schools access changed. Sign in again.');}
}
window.addEventListener?.('storage',event=>{
 const session=authSession;
 if(session?.family&&tabSession.familyChanged?.(event)&&tabSession.readFamily?.()?.familyId!==session.familyId)
  resetSession('This Schools session was signed out in another tab.',false);
});
window.addEventListener?.('online',()=>void resumeWorkspaceConnection());
window.addEventListener?.('focus',()=>void resumeWorkspaceConnection());
document.addEventListener('visibilitychange',()=>{if(!document.hidden)void resumeWorkspaceConnection()});
openWorkspace();


async function setupPublishedSchedule(run,label){
 const teacher=teacherWorkspace(),personal=studentOnly()||teacher;
 const [work,todayUi]=await Promise.all([teacher?import('./school-teacher-timetable.mjs?v=1'):import('./school-timetable-review.mjs?v=exact-start-1'),personal?import('./school-timetable-today.mjs?v=1'):null]);
 if(!still(run)||state.screen!=='Timetable')return;
 const root=$('published-timetable'),school=state.school.id,branch=state.branch?.id??null,token=state.token;
 if(!root)return;
 const active=()=>still(run)&&state.screen==='Timetable'&&state.school?.id===school&&(state.branch?.id??null)===branch&&root.isConnected;
 const teacherActive=()=>active()&&teacherWorkspace()&&teacherPanelAllowed('Timetable');
 const clean=teacher?work.mountTeacherTimetable(root,{active:teacherActive,errorText:nameError,
  call:classId=>{if(!teacherActive()||(classId!==null&&!uuid(classId)))throw new ApiError(403);
   return rpc('schools_teacher_class_timetable',{p_school_id:school,p_branch_id:branch,p_class_id:classId});}
 }):work.mountPublishedTimetable(root,{active,label,errorText:nameError,
  call:()=>{if(!active())throw new ApiError(403);return api('/rest/v1/rpc/schools_timetable_active_view',{method:'POST',body:{p_school_id:school,p_branch_id:branch},token});}});
 const todayRoot=personal?$('timetable-today'):null;
 const cleanToday=todayRoot?todayUi.mountTodayTimetable(todayRoot,{active,viewer:studentOnly()?'student':'teacher',errorText:nameError,
  call:()=>{if(!active()||(!studentOnly()&&!teacherWorkspace()))throw new ApiError(403);return rpc('schools_timetable_today',{p_school_id:school,p_branch_id:branch});}}):null;
 const myCover=screen.querySelector('#my-period-cover');
 if(myCover&&teacherWorkspace()){
  const current=()=>active()&&myCover.isConnected&&teacherWorkspace();
  void import('./school-period-cover.mjs?v=2').then(ui=>{if(current())return ui.mountMyPeriodCover(myCover,{current,
   call:()=>rpc('schools_my_period_cover',{p_school_id:school,p_branch_id:branch})});}).catch(()=>{});
 }
 const cover=screen.querySelector('#period-cover');
 if(cover&&role(...managers)){
  const current=()=>active()&&cover.isConnected&&role(...managers);
  const call=(route,params)=>{if(!current())throw new ApiError(403);return rpc(route,{...params,p_school_id:school,...(route==='schools_period_cover_options'?{p_branch_id:branch}:{})});};
  void import('./school-period-cover.mjs?v=2').then(ui=>{if(current())return ui.mountPeriodCover(cover,{current,call,errorText:e=>e?.serverMessage&&['22023','40001','P0020'].includes(e.code)?e.serverMessage:nameError(e)});}).catch(()=>{if(current())cover.textContent='Substitute options are unavailable.';});
 }
 const earlier=reportCleanup;reportCleanup=()=>{if(typeof earlier==='function')earlier();clean();cleanToday?.();};
}
function customLessonWindow(start,minutes){
 const value=String(minutes??'').trim(),duration=Number(value);
 if(!/^\d{1,3}$/.test(value)||duration<1||duration>720||!start)return null;
 const begins=new Date(start);
 if(!Number.isFinite(+begins))return null;
 return {start:begins.toISOString(),end:new Date(+begins+duration*60000).toISOString()};
}
function setupLessonRoom(){
 const f=screen.querySelector('form[data-form=lesson]');if(!f)return;
 const branch=f.querySelector('[name=branch]'),classSelect=f.querySelector('[name=class]'),subject=f.querySelector('[name=subject]'),teacher=f.querySelector('[name=teacher]'),
  room=f.querySelector('[name=room]'),start=f.querySelector('[name=start]'),duration=f.querySelector('[name=duration]'),
  end=f.querySelector('[data-lesson-end]'),roomHint=f.querySelector('[data-lesson-room-hint]'),hint=f.querySelector('[data-lesson-teacher-hint]'),
  other=f.querySelector('[data-lesson-other-teacher]'),classHint=f.querySelector('[data-lesson-class-hint]'),submit=f.querySelector('button[type=submit]');
 if(!branch||!classSelect||!subject||!teacher||!room||!start||!duration||!end||!roomHint||!hint||!classHint||!submit)return;
 const run=controller(),school=state.school.id,cache=state.cache;
 const ctx=cache.lessonInputs={branch:'',classId:'',classes:[],subjects:[],rooms:[],choices:[],alternate:false};
 let bSeq=0,cSeq=0,tSeq=0;
 const active=()=>still(run)&&state.cache===cache&&f.isConnected;
 const reset=(select,message)=>{select.innerHTML=option('',message);select.value='';select.disabled=true;};
 const isReady=()=>{const allowed=ctx.choices.some(r=>r.teacher_user_id===teacher.value&&r.subject_id===subject.value)||(ctx.alternate&&cache.teachers.some(t=>t.user_id===teacher.value&&t.membership_active===true));submit.disabled=!allowed||
  !ctx.rooms.some(r=>r.room_key===room.value)||!customLessonWindow(start.value,duration.value);};
 const updateEnd=()=>{
  const window=customLessonWindow(start.value,duration.value);
  end.textContent=window?'Ends automatically at '+new Date(window.end).toLocaleString(undefined,{dateStyle:'medium',timeStyle:'short'})+' (your local time).':'';
  isReady();
 };
 async function loadBranch(){
  const version=++bSeq; ++cSeq;++tSeq;
  ctx.branch=branch.value;ctx.classId='';ctx.classes=[];ctx.subjects=[];ctx.rooms=[];ctx.choices=[];ctx.alternate=false;if(other)other.disabled=true;
  reset(classSelect,'Choose a branch first');reset(subject,'Choose a class first');reset(teacher,'Choose class and subject first');reset(room,'Choose a class first');
  classHint.textContent=roomHint.textContent=hint.textContent='';isReady();
  if(!cache.branches.some(r=>r.id===ctx.branch))return;
  classHint.textContent='Loading branch classes…';
  try{
   const rows=await records('school_classes','id,branch_id,name,academic_year',{school,limit:250,filters:{branch_id:ctx.branch},order:'name.asc,id.asc',allBranches:true});
   if(!active()||version!==bSeq)return;
   ctx.classes=rows.filter(r=>r.branch_id===ctx.branch);
   classSelect.innerHTML=option('','Choose a class')+ctx.classes.map(r=>option(r.id,r.name)).join('');
   classSelect.disabled=!ctx.classes.length;
   classHint.textContent=ctx.classes.length?'':'No classes are configured for this branch.';
  }catch{if(active()&&version===bSeq)classHint.textContent='Could not load classes. Re-select the branch to try again.';}
 }
 async function loadClass(){
  const version=++cSeq; ++tSeq;
  const klass=ctx.classes.find(r=>r.id===classSelect.value&&r.branch_id===ctx.branch);
  ctx.classId=klass?.id??'';ctx.subjects=[];ctx.rooms=[];ctx.choices=[];ctx.alternate=false;if(other)other.disabled=true;
  reset(subject,'Choose a class first');reset(teacher,'Choose class and subject first');reset(room,'Choose a class first');
  classHint.textContent=roomHint.textContent=hint.textContent='';isReady();
  if(!klass)return;
  const scope=()=>active()&&version===cSeq;
  classHint.textContent='Loading class subjects and branch rooms…';
  const subjects=records('school_class_subjects','subject_id,school_subjects(name)',{school,limit:250,filters:{class_id:klass.id},order:'subject_id.asc',allBranches:true}).then(rows=>{
   if(!scope())return;
   ctx.subjects=rows.map(r=>({id:r.subject_id,name:r.school_subjects?.name})).filter(r=>uuid(r.id)&&r.name).sort((a,b)=>a.name.localeCompare(b.name));
   subject.innerHTML=option('','Choose a subject')+ctx.subjects.map(r=>option(r.id,r.name)).join('');
   subject.disabled=!ctx.subjects.length;
   classHint.textContent=ctx.subjects.length?'':'Link subjects to this class before scheduling.';
  }).catch(()=>{if(scope())classHint.textContent='Could not load class subjects. Re-select the class to try again.';});
  const rooms=records('school_timetable_rooms','branch_id,room_key,label,available',{school,limit:200,filters:{branch_id:klass.branch_id,available:true},order:'label.asc,room_key.asc',allBranches:true}).then(rows=>{
   if(!scope())return;
   ctx.rooms=rows.filter(r=>r.branch_id===klass.branch_id&&r.available===true&&r.room_key);
   room.innerHTML=option('',ctx.rooms.length?'Select a room':'No available rooms')+ctx.rooms.map(r=>option(r.room_key,r.label)).join('');
   room.disabled=!ctx.rooms.length;
   if(!ctx.rooms.length)roomHint.textContent='Add an available room in Timetable settings for this branch.';
   isReady();
  }).catch(()=>{if(scope())roomHint.textContent='Could not load rooms. Re-select the class to try again.';});
  await Promise.all([subjects,rooms]);
 }
 async function loadTeacher(){
  const version=++tSeq,cid=ctx.classId,sid=subject.value;
  const current=()=>active()&&version===tSeq;
  ctx.choices=[];ctx.alternate=false;if(other)other.disabled=true;reset(teacher,'Choose class and subject first');hint.textContent='';isReady();
  if(!cid||!ctx.subjects.some(r=>r.id===sid))return;
  hint.textContent='Checking the linked teacher…';
  try{
   const rows=await records('school_teacher_subjects','class_id,subject_id,teacher_user_id',{school,limit:200,filters:{class_id:cid,subject_id:sid},allBranches:true});
   if(!current())return;
   ctx.choices=rows.filter(r=>r.class_id===cid&&r.subject_id===sid&&cache.teachers.some(x=>x.membership_active===true&&x.user_id===r.teacher_user_id));
   if(other)other.disabled=!cache.teachers.some(t=>t.membership_active===true&&!ctx.choices.some(q=>q.teacher_user_id===t.user_id));
   if(ctx.choices.length!==1){hint.textContent=ctx.choices.length?'More than one teacher is linked. Resolve this in Teachers.':'No teacher is linked. Select another active teacher for this period only.';return;}
   const t=cache.teachers.find(r=>r.user_id===ctx.choices[0].teacher_user_id);
   teacher.innerHTML=option(t.user_id,teacherLabel(t));teacher.value=t.user_id;teacher.disabled=false;hint.textContent='';isReady();
  }catch(error){if(current())hint.textContent=nameError(error);}
 }
 branch.addEventListener('change',()=>void loadBranch());classSelect.addEventListener('change',()=>void loadClass());subject.addEventListener('change',()=>void loadTeacher());
 other?.addEventListener('click',()=>{
  if(other.disabled||!active()||!role(...managers)||!ctx.subjects.some(r=>r.id===subject.value))return;
  ctx.alternate=true;
  const teachers=cache.teachers.filter(t=>t.membership_active===true&&uuid(t.user_id)&&!ctx.choices.some(r=>r.teacher_user_id===t.user_id));
  const linked=cache.teachers.find(t=>ctx.choices.length===1&&t.user_id===ctx.choices[0].teacher_user_id);
  teacher.innerHTML=option('','Choose a teacher')+(linked?option(linked.user_id,teacherLabel(linked)+' (linked teacher)'):'')+teachers.map(t=>option(t.user_id,teacherLabel(t))).join('');teacher.value='';teacher.disabled=!teachers.length;
  hint.textContent='This teacher is assigned only to this lesson. Permanent subject assignments do not change.';isReady();
 });
 teacher.addEventListener('change',isReady);
 room.addEventListener('change',isReady);start.addEventListener('input',updateEnd);duration.addEventListener('input',updateEnd);
 if(cache.branches.some(r=>r.id===state.branch?.id))branch.value=state.branch.id;
 void loadBranch();
}
async function openSubjectProfile(id){
 if(state.screen!=='Subjects'||!uuid(id)||$('subject-profile-dialog'))return;
 const subject=state.cache.list?.find(row=>row.id===id);if(!subject)return;
 const dialog=document.createElement('dialog'),run=controller(),school=state.school.id,branch=state.branch?.id??null;
 const identity=hiddenField('id',subject.id)+hiddenField('expected',subject.name);
 const rename=can.Timetable()?form('subjectRename','Subject name',identity+
  field('Subject name','text','name','required maxlength="100" value="'+escapeText(subject.name)+'"'),'Save name'):'';
 const remove=role(...managers)?'<details class="subject-profile-delete"><summary>Delete</summary>'+form('subjectDelete','Delete subject',identity+
  '<p class="span">Class, teacher and timetable setup links will be removed. Published periods, assignments and exams are protected.</p>','Delete subject and links')+'</details>':'';
 const current=()=>still(run)&&state.screen==='Subjects'&&state.school?.id===school&&(state.branch?.id??null)===branch&&dialog.isConnected;
 dialog.id='subject-profile-dialog';dialog.className='platform-dialog subject-profile-dialog';
 dialog.setAttribute('aria-labelledby','subject-profile-heading');
 dialog.innerHTML='<header class="subject-profile-header"><div><p class="eyebrow">Subject profile</p><h2 id="subject-profile-heading">'+escapeText(subject.name)+'</h2></div><button type="button" class="quiet" data-close-subject-profile>Close</button></header><div class="stack" data-subject-profile-body><p role="status">Loading subject profile…</p></div>'+remove+'<template data-subject-rename>'+rename+'</template>';
 screen.append(dialog);dialog.addEventListener('close',()=>dialog.remove(),{once:true});dialog.showModal();
 try{
  const {mountSubjectProfile}=await import('./school-subject-profiles.mjs?v=2');
  if(!current()||!dialog.open)return;
  await mountSubjectProfile(dialog,{subject,current,branchId:branch,branchName:state.branch?.name,manageable:can.Classes(),editable:can.Timetable(),rename:dialog.querySelector('[data-subject-rename]').content,errorText:nameError,
   read:(table,fields,opts)=>{if(!current()||!dialog.open)throw new ApiError(403);return records(table,fields,{...opts,school});},
   rpc:(route,body)=>{if(!current()||!dialog.open||!can.Classes())throw new ApiError(403);return rpc(route,{...body,p_school_id:school});},
   onChange:changed=>{if(changed&&still(run)&&state.school?.id===school&&(state.branch?.id??null)===branch&&state.screen==='Subjects')void openPage('Subjects');}
  });
 }catch(error){if(current()&&dialog.open){dialog.querySelector('[data-subject-profile-body]').textContent=nameError(error);dialog.querySelector('[data-close-subject-profile]').addEventListener('click',()=>dialog.close(),{once:true});}}
}
function studentPerformanceDialog(){
 return '<dialog id="student-performance-dialog" class="platform-dialog student-records-dialog" aria-labelledby="student-performance-title"><header class="class-subject-link-header"><h2 id="student-performance-title">Student performance</h2><button type="button" class="quiet" data-close-student-performance autofocus>Close</button></header><div data-student-performance-body></div></dialog>';
}
async function openStudentPerformance(value,trigger){
 const dialog=$('student-performance-dialog'),school=state.school?.id,branch=state.branch?.id??null,screenAtStart=state.screen,run=controller();
 const own=screenAtStart==='My profile'&&value==='own'&&role('student');
 const fromProfile=screenAtStart==='Student details'&&uuid(value)&&state.studentDetail===value&&manageStudentProfiles();
 const row=screenAtStart==='Students'&&uuid(value)?state.cache.list?.find(x=>x.id===value):null;
 if(!school||!dialog||dialog.open||!seeStudentPerformance()||!(own||fromProfile||row))return;
 const body=dialog.querySelector('[data-student-performance-body]'),marker=Symbol();
 if(!body)return;
 dialog._studentPerformance=marker;body.textContent='Loading performance…';
 const current=()=>still(run)&&state.screen===screenAtStart&&state.school?.id===school&&(state.branch?.id??null)===branch&&seeStudentPerformance()&&dialog.open&&dialog._studentPerformance===marker;
 dialog.addEventListener('close',()=>{
  if(dialog._studentPerformance!==marker)return;
  dialog._studentPerformance=null;body.replaceChildren();
  if(still(run)&&trigger?.isConnected)trigger.focus();
 },{once:true});
 dialog.showModal();
 try{
  const {mountStudentPerformance}=await import('./school-student-performance.mjs?v=unified-1');if(!current())return;
  await mountStudentPerformance(body,{current,studentId:own?null:value,branchId:own?null:branch,
    studentName:row?.display_name??'',errorText:nameError,
    call:(method,params)=>{if(!current()||method!=='schools_assessment_performance')throw new ApiError(403);
     return rpc(method,{...params,p_school_id:school,p_student_id:own?null:value,p_branch_id:own?null:branch});}
  });
 }catch(error){if(current())body.textContent=nameError(error);}
}
async function openStudentRequests(){
 const dialog=$('student-requests-dialog'), school=state.school?.id, branch=state.branch?.id??null, run=controller();
 const allowed=()=>still(run)&&state.screen==='Students'&&state.school?.id===school&&(state.branch?.id??null)===branch&&manageStudentProfiles();
 if(!dialog||dialog.open||!allowed())return;
 const body=dialog.querySelector('[data-student-requests-body]'), marker=Symbol();
 dialog._studentRequests=marker;
 body.textContent='Loading student requests…';
 const current=()=>allowed()&&dialog.isConnected&&dialog.open&&dialog._studentRequests===marker;
 dialog.addEventListener('close',()=>{
  if(dialog.open||dialog._studentRequests!==marker)return;
  dialog._studentRequests=null;body.replaceChildren();
 },{once:true});
 dialog.showModal();
 try{
  const [profileModule,loginModule]=await Promise.all([import('./school-student-profile.mjs?v=own-avatar-1'),import('./school-student-login-requests.mjs?v=1')]);
  if(!current())return;
  const call=(method,values)=>{if(!current())throw new ApiError(403);return rpc(method,{...values,p_school_id:school,p_branch_id:branch});};
  const profile=document.createElement('section');profile.className='card student-requests-group';profile.setAttribute('aria-label','Profile changes');
  const access=document.createElement('section');access.className='card student-requests-group';access.setAttribute('aria-label','Login access');
  const heading=document.createElement('h3');heading.textContent='Login access requests';access.append(heading);
  const accessItems=document.createElement('div');accessItems.className='stack';access.append(accessItems);
  const groups=document.createElement('div');groups.className='stack student-requests-groups';groups.append(profile,access);body.replaceChildren(groups);
  await Promise.all([
   profileModule.mountStudentProfileRequests(profile,{current,errorText:nameError,call:(method,values)=>call(method+'_scoped',values)}),
   loginModule.mountStudentLoginReview(accessItems,{current,errorText:nameError,call:values=>call('schools_review_student_access_requests',values)})
  ]);
 }catch(error){if(current())body.textContent=nameError(error);}
}
async function openStudentRecords(){
 const dialog=$('student-records-dialog'), school=state.school?.id, branch=state.branch?.id??null, run=controller();
 const allowed=()=>still(run)&&state.screen==='Students'&&state.school?.id===school&&(state.branch?.id??null)===branch&&role(...managers,'teacher','student','parent')&&teacherPanelAllowed('Student records');
 if(!dialog||dialog.open||!allowed())return;
 releaseReports();
 const body=dialog.querySelector('[data-student-records-body]'),marker=Symbol();
 dialog._studentRecords=marker;body.textContent='Loading student records…';
 const current=()=>allowed()&&dialog.open&&dialog._studentRecords===marker;
 let cleanup=null;
 dialog.addEventListener('close',()=>{
  if(dialog._studentRecords!==marker)return;
  dialog._studentRecords=null;
  if(cleanup&&reportCleanup===cleanup)releaseReports();
  body.replaceChildren();
 },{once:true});
 dialog.showModal();
 try{
  await import('./academic-reports.js?v=student-records-1');if(!current())return;
  const roles=state.members.filter(m=>m.school_id===school&&m.active!==false).map(m=>m.role);
  cleanup=window.mountSchoolsAcademicReports(body,{url:host,key,token:state.token,getToken:tokenForSchoolPage(current),schoolId:school,roles,branchId:branch,recordsPopup:true});
  reportCleanup=cleanup;
 }catch(error){if(current())body.textContent=nameError(error);}
}
let subjectEditorSequence=0;
async function editClassSubjects(classId){
 const pane=$('class-subject-editor'), row=state.cache.list?.find(r=>r.id===classId);
 if(!pane||pane.open||!row||!uuid(classId)||state.screen!=='Classes'||!can.Classes())return;
 const epoch=controller(),seq=++subjectEditorSequence,school=state.school.id,branch=state.branch?.id??null;
 const active=()=>still(epoch)&&seq===subjectEditorSequence&&state.school?.id===school&&(state.branch?.id??null)===branch&&state.screen==='Classes'&&pane.isConnected&&pane.open&&can.Classes();
 const all=async(table,columns,order,filters={})=>{
  const result=[];
  for(let offset=0;offset<=1000;offset+=200){
   if(!active())return [];
   const batch=await records(table,columns,{school,limit:200,offset,order,filters});
   if(!Array.isArray(batch))throw new ApiError(502);
   result.push(...batch);
   if(result.length>1000)throw new ApiError(413);
   if(batch.length<200)return result;
  }
  return result;
 };
 const header='<div class="class-subject-link-header"><h2 id="class-subject-assign-title">Assign subjects · '+escapeText(row.name)+'</h2><button type="button" class="quiet" data-close-subject-editor autofocus>Close</button></div>';
 let saving=false;
 function close(){if(!saving)pane.close();}
 function cancel(e){if(saving)e.preventDefault();}
 pane.addEventListener('cancel',cancel);
 pane.addEventListener('close',()=>pane.removeEventListener?.('cancel',cancel),{once:true});
 function render(content){pane.innerHTML=header+content;pane.querySelector('[data-close-subject-editor]').addEventListener('click',close);}
 render('<p role="status">Loading subjects…</p>');pane.showModal();
 try{
  const [subjects,links]=await Promise.all([
   all('school_subjects','id,name','name.asc,id.asc'),
   all('school_class_subjects','subject_id','subject_id.asc',{class_id:classId})
  ]);
  if(!active())return;
  let previous=links.map(r=>r.subject_id);
  const assigned=new Set(previous);
  if(previous.some(id=>!subjects.some(s=>s.id===id)))throw new ApiError(409);
  if(!subjects.length){render(empty('Add subjects to the school list first.')+button('Open subjects','Subjects'));return;}
  render('<p>Choose the subjects taught in this class. Timetable entries stay unchanged.</p>'+
   '<label>Find a subject<input type="search" data-class-subject-search placeholder="Search subjects"></label>'+
   '<form data-class-subject-form><fieldset><legend>Subjects taught</legend><div class="stack">'+
   subjects.map(r=>'<label data-subject-choice style="display:flex;align-items:center;gap:.55rem"><input style="width:auto;min-height:auto" type="checkbox" name="subject" value="'+escapeText(r.id)+'"'+(assigned.has(r.id)?' checked':'')+'> <span>'+escapeText(r.name)+'</span></label>').join('')+
   '</div></fieldset><p data-subject-count class="muted"></p><button type="submit">Save subjects</button><p role="status"></p></form>');
  const form=pane.querySelector('form'),search=pane.querySelector('[data-class-subject-search]'),message=form.querySelector('[role=status]'),submit=form.querySelector('button[type=submit]'),field=form.querySelector('fieldset');
  const choices=()=>new FormData(form).getAll('subject');
  function count(){form.querySelector('[data-subject-count]').textContent=choices().length+' selected';}
  count();search.focus();
  search.addEventListener('input',()=>{
   const query=search.value.trim().toLocaleLowerCase();
   for(const label of form.querySelectorAll('[data-subject-choice]'))label.style.display=label.textContent.toLocaleLowerCase().includes(query)?'flex':'none';
  });
  form.addEventListener('change',count);
  form.addEventListener('submit',async e=>{
   e.preventDefault();if(!active()||submit.disabled)return;
   const selected=choices();saving=true;submit.disabled=true;field.disabled=true;message.textContent='Saving…';
   try{
    const saved=await rpc('schools_set_class_subjects',{p_school_id:school,p_class_id:classId,p_expected:previous,p_subject_ids:selected});
    if(!active())return;
    if(!Array.isArray(saved)||saved.length!==selected.length||saved.some(id=>!selected.includes(id)))throw new ApiError(502);
    previous=saved;message.textContent='Class subjects saved.';
    const cached=state.cache.classSubjects;
    if(cached){cached.rows=subjects.filter(r=>saved.includes(r.id));const summary=$('class-subject-summary');if(summary)summary.innerHTML=classSubjectSummary(cached.rows,cached.edges,cached.teachers,can.Classes(),cached.rooms);}
   }catch(error){if(active())message.textContent=error.code==='40001'?'Someone changed these subjects. Reopen this class before saving again.':nameError(error);}
   finally{saving=false;if(active()){submit.disabled=false;field.disabled=false;}}
  });
 }catch(error){if(active())render('<p role="alert">'+escapeText(nameError(error))+'</p>');}
}
async function recordLinks(kind,id,subjectId){
 const ver=controller(),panel=$('record-links'),school=state.school?.id;
 if(!panel||panel.open||kind!=='teacher'||!can.Classes()||state.classDetail!==id||!uuid(subjectId))return;
 const row=state.cache.list.find(r=>r.id===id);if(!row)return;
 const latest=Symbol();panel._links=latest;state.cache.teacherLink=null;
 const header=label=>'<div class="class-subject-link-header"><h2 id="class-subject-link-title">'+escapeText(label)+'</h2><button type="button" class="quiet" data-close-class-subject-link autofocus>Close</button></div>';
 const render=(label,content)=>{panel.innerHTML=header(label)+content;panel.querySelector('[data-close-class-subject-link]')?.focus();};
 panel.addEventListener('close',()=>{
  if(panel._links!==latest)return;
  panel._links=null;
  if(still(ver)&&state.screen==='Classes'&&state.classDetail===id){
   state.cache.teacherLink=null;screen.querySelector('[data-class-subject-link="'+subjectId+'"]')?.focus();
  }
 },{once:true});
 render('Teacher assignment','<p role="status">Loading teacher assignment…</p>');
 panel.showModal();
 const current=()=>panel.open&&still(ver)&&state.screen==='Classes'&&state.school?.id===school&&state.classDetail===id&&panel._links===latest;
 try{
  const [teachers,subjectRows,edges]=await Promise.all([
   rpc('schools_timetable_teachers',{p_school_id:school,p_class_id:id}),
   records('school_class_subjects','subject_id,school_subjects(name)',{school,filters:{class_id:id,subject_id:subjectId},limit:1}),
   records('school_teacher_subjects','teacher_user_id,subject_id',{school,filters:{class_id:id,subject_id:subjectId},limit:1000})
  ]);
  if(!current())return;
  const subject=subjectRows.find(r=>r.subject_id===subjectId),name=subject?.school_subjects?.name;
  if(!name){render('Teacher assignment',empty('This subject is no longer linked to this class.'));return;}
  const choices=teachers.filter(t=>uuid(t.user_id)&&(t.membership_active||t.assigned));
  state.cache.teacherLink={id,teachers:choices,subjects:[{id:subjectId,name}],edges};
  const fixed=hiddenField('target',id)+hiddenField('subject',subjectId);
  const label=t=>String(t?.display_name??'').trim()||'Teacher name unavailable';
  let content='';
  if(edges.length){
   content+='<ul>'+edges.map(edge=>{
    const teacher=choices.find(t=>t.user_id===edge.teacher_user_id);
    return '<li>'+escapeText(label(teacher))+(teacher?.assigned?form('teacherSubject','Unlink teacher',fixed+hiddenField('active','false')+hiddenField('user',teacher.user_id),'Unlink teacher'):'')+'</li>';
   }).join('')+'</ul>';
  }else{
   const eligible=choices.filter(t=>t.membership_active);
   content+=eligible.length?form('teacherSubject','Assign teacher',fixed+hiddenField('active','true')+
    select('Teacher','user',option('','Choose a teacher')+eligible.map(t=>option(t.user_id,teacherLabel(t))).join('')),'Assign teacher'):empty('No eligible teachers were found.');
  }
  render(name+' · '+row.name,content);
 }catch(error){if(current())render('Teacher assignment','<div class="note warn" role="alert">'+escapeText(nameError(error))+'</div>');}
}

let setupFactor=null, setupRun=0;
function hideSetup(){
 setupRun++;const factor=setupFactor,token=state.token;setupFactor=null;
 $('setup-secret').textContent='';$('setup-secret').hidden=true;
 $('mfa-setup-form').hidden=true;$('setup-code').value='';$('setup-status').textContent='';
 if(factor&&token)void api('/auth/v1/factors/'+encodeURIComponent(factor),{method:'DELETE',token}).catch(()=>{});
}
$('mfa-setup').addEventListener('close',hideSetup);
$('setup-cancel').addEventListener('click',()=>$('mfa-setup').close());
$('set-authenticator').addEventListener('click',async ()=>{
 if(!state.token||$('set-authenticator').hidden||$('mfa-setup').open)return;
 const run=++setupRun, token=state.token;
 $('mfa-setup').showModal();$('setup-status').textContent='Creating a private setup key…';
 try{
 const setup=await api('/auth/v1/factors',{method:'POST',token,body:{friendly_name:'Schools '+new Date().toISOString().slice(0,16),factor_type:'totp',issuer:'Schools'}});
 if(run!==setupRun||!$('mfa-setup').open){if(setup?.id)void api('/auth/v1/factors/'+encodeURIComponent(setup.id),{method:'DELETE',token}).catch(()=>{});return}
 if(typeof setup?.totp?.secret!=='string'||!setup?.id)throw Error();
 setupFactor=setup.id;
 $('setup-secret').textContent=setup.totp.secret;$('setup-secret').hidden=false;
 $('mfa-setup-form').hidden=false;$('setup-status').textContent='Enter the current code after adding the setup key.';
 }catch(error){if(run===setupRun)$('setup-status').textContent=nameError(error)}
});
$('mfa-setup-form').addEventListener('submit',async e=>{
 e.preventDefault();
 const submit=e.target.querySelector('button[type=submit]');
 if(!setupFactor||!state.token||submit.disabled)return;
 const run=setupRun, token=state.token, factor=encodeURIComponent(setupFactor);
 submit.disabled=true;$('setup-status').textContent='Checking the code…';
 try{
 const challenge=await api('/auth/v1/factors/'+factor+'/challenge',{method:'POST',token,body:{}});
 if(run!==setupRun)return;
 if(!challenge?.id)throw Error();
 const result=await api('/auth/v1/factors/'+factor+'/verify',{method:'POST',token,body:{challenge_id:challenge.id,code:$('setup-code').value.trim()}});
 if(run!==setupRun)return;
 if(typeof result?.access_token!=='string')throw Error();
 setupFactor=null;$('set-authenticator').hidden=true;$('mfa-setup').close();await startSession(result,++requestEpoch);
 }catch(error){if(run===setupRun)$('setup-status').textContent='The code wasn’t accepted. Try an up-to-date code.';}
 finally{submit.disabled=false;$('setup-code').value='';}
});

function directoryChoices(purpose){
 const q=state.directoryQueries[purpose]||null;
 return rpc('schools_directory_choices',{p_school_id:state.school.id,p_purpose:purpose,p_search:q,p_limit:50,p_offset:0});
}
function directoryFilter(purpose,target=''){
 const current=state.directoryQueries[purpose]??'';
 return '<form class="card form-grid" data-directory="'+escapeText(purpose)+'" data-directory-target="'+escapeText(target)+'"><h3 class="span">Find an eligible student</h3>'+field('Search by student name','search','query','maxlength="80" value="'+escapeText(current)+'"')+'<button type="submit" class="quiet">Search student list</button><div class="span muted">Shows up to 50 eligible students in this school. Use a name to narrow the list.</div></form>';
}
function directoryEmpty(purpose){
 return empty(state.directoryQueries[purpose]?'No eligible students match this search. Try a different name.':'No eligible students are available in this school yet.');
}
function hiddenField(name,value){return '<input type="hidden" name="'+name+'" value="'+escapeText(value)+'">'}
async function libraryDetails(id){
 const ver=controller(), panel=$('circulation'), row=state.cache.list.find(r=>r.id===id);
 if(!panel||!row)return;
 const run=Symbol();panel._request=run;panel.hidden=false;panel.textContent='Loading copies and loans…';
 try{
 const staff=can.Library();
 const [copies,students]=await Promise.all([
 records('school_library_copies','id,title_id,barcode,status',{filters:{title_id:id},order:'barcode.asc',limit:100}),
 staff?directoryChoices('library'):[]
 ]);
 if(!still(ver)||panel._request!==run)return;
 const copyIds=new Set(copies.map(r=>r.id));
 const q=new URLSearchParams({school_id:'eq.'+state.school.id,select:'id,copy_id,student_id,checked_out_at,due_on,returned_at',order:'checked_out_at.desc',limit:'100'});
 if(copies.length)q.set('copy_id','in.('+[...copyIds].join(',')+')');
 const loans=copies.length?await api('/rest/v1/school_library_loans?'+q):[];
 if(!still(ver)||panel._request!==run)return;
 const name=new Map(students.map(s=>[s.id,s.display_name]));const barcode=new Map(copies.map(s=>[s.id,s.barcode]));
 panel.innerHTML='<h2>'+escapeText(row.title)+'</h2>'+
 (copies.length?table(['Copy barcode','State'],copies.map(x=>[escapeText(x.barcode),status(x.status)])):empty('No accessible copies.'))+
 (staff?form('copy','Add a physical copy',hiddenField('title',id)+field('Barcode','text','barcode','required maxlength="100"'),'Add copy'):'')+
 (staff&&copies.some(x=>x.status==='available')?directoryFilter('library',id)+(students.length?form('checkout','Check out a copy',hiddenField('title',id)+select('Copy barcode','copy',collection(copies.filter(x=>x.status==='available'),'barcode'))+select('Student','student',collection(students,'display_name'))+field('Due date','date','due'),'Check out'):directoryEmpty('library')):'')+
 '<h3 class="data-title">Accessible loans</h3>'+
 (loans.length?table(['Copy','Borrower','Due date','State',...(staff?['Action']:[])],loans.map(l=>[escapeText(barcode.get(l.copy_id)??'—'),escapeText(name.get(l.student_id)??(staff?l.student_id:'Linked student')),escapeText(l.due_on),status(l.returned_at?'returned':'checked out'),...(staff?[l.returned_at?'—':'<form data-form="returnLoan">'+hiddenField('title',id)+hiddenField('loan',l.id)+'<button type="submit" class="quiet">Return copy</button><div role="status"></div></form>']:[])])):empty('No loans available to this account for this title.'));
 panel.scrollIntoView({block:'nearest'});
 }catch(e){if(still(ver)&&panel._request===run)panel.innerHTML='<div class="note warn" role="alert">'+escapeText(nameError(e))+'</div>';}
}
async function routeDetails(id){
 const ver=controller(), panel=$('route-detail'),row=state.cache.list.find(r=>r.id===id);
 if(!panel||!row)return;
 const run=Symbol();panel._request=run;panel.hidden=false;panel.textContent='Loading route details…';
 try{
 const staff=can.Transport();
 const [stops,allocations,students]=await Promise.all([
 records('school_transport_stops','id,route_id,name,stop_order',{filters:{route_id:id},order:'stop_order.asc',limit:100}),
 records('school_transport_allocations','route_id,stop_id,student_id',{filters:{route_id:id},limit:100}),
 staff?directoryChoices('transport'):[]
 ]);
 if(!still(ver)||panel._request!==run)return;
 const name=new Map(students.map(s=>[s.id,s.display_name]));
 panel.innerHTML='<h2>'+escapeText(row.name)+'</h2>'+
 (stops.length?table(['Stop order','Stop'],stops.map(s=>[escapeText(s.stop_order),escapeText(s.name)])):empty('No accessible stops.'))+
 (staff?form('stop','Add a stop',hiddenField('route',id)+field('Stop name','text','name','required maxlength="100"')+field('Stop order','number','order','required min="1" step="1"'),'Add stop'):'')+
 (staff&&stops.length?directoryFilter('transport',id)+(students.length?form('allocate','Allocate a student',hiddenField('route',id)+select('Stop','stop',collection(stops))+select('Student','student',collection(students,'display_name')),'Assign route'):directoryEmpty('transport')):'')+
 '<h3 class="data-title">Visible allocations</h3>'+
 (allocations.length?table(['Stop','Student',...(staff?['Action']:[])],allocations.map(r=>[escapeText(lookup(stops,r.stop_id)),escapeText(name.get(r.student_id)??(staff||role('driver')?r.student_id:'Linked student')),...(staff?['<form data-form="unallocate">'+hiddenField('route',id)+hiddenField('student',r.student_id)+'<button type="submit" class="quiet">Remove allocation</button><div role="status"></div></form>']:[])])):empty('No allocations available to this account.'));
 panel.scrollIntoView({block:'nearest'});
 }catch(e){if(still(ver)&&panel._request===run)panel.innerHTML='<div class="note warn" role="alert">'+escapeText(nameError(e))+'</div>';}
}

function noteField(label,name,max){return '<label class="span">'+escapeText(label)+'<textarea style="display:block;width:100%;min-height:100px" name="'+name+'" required maxlength="'+max+'"></textarea></label>';}
function assignmentHeading(a){
 return '<h2>'+escapeText(a.title)+'</h2>'+(a.instructions?'<p style="white-space:pre-wrap">'+escapeText(a.instructions)+'</p>':'')+
 (a.due_at?'<p class="muted">Due '+escapeText(displayDate(a.due_at))+'</p>':'')+ (a.assignment_total_marks!=null&&a.assignment_pass_marks!=null?'<p>Total marks: '+escapeText(a.assignment_total_marks)+' · Passing marks: '+escapeText(a.assignment_pass_marks)+'</p>':'');
}
function validQuizResult(result){
 return Number.isInteger(result?.score)&&Number.isInteger(result?.total)&&result.total>=1&&result.total<=40&&result.score>=0&&result.score<=result.total;
}
function quizNotAttempted(result){
 return result?.status==='not_attempted'&&result.score===null&&Number.isInteger(result.total)&&result.total>=1&&result.total<=40;
}
function quizOutcome(result){
 return quizNotAttempted(result)?'Fail · Not attempted':result.status==='pass'?'Pass':result.status==='fail'?'Fail':'Graded';
}
function quizRequiredMarks(marks){
 return Number.isInteger(marks)&&marks>=1&&marks<=40?'<p class="muted">Passing marks: '+marks+' correct '+(marks===1?'answer':'answers')+'.</p>':'';
}
function quizScore(result){
 if(quizNotAttempted(result))return '<div class="note" role="status"><strong>Fail · Not attempted.</strong> The quiz deadline has passed.</div>';
 return '<div class="note" role="status"><strong>'+(quizOutcome(result)==='Graded'?'Quiz complete':quizOutcome(result))+'.</strong> Score: '+result.score+' / '+result.total+'.</div>';
}
function quizQuestionsValid(questions){
 return Array.isArray(questions)&&questions.length>=1&&questions.length<=40&&questions.every(q=>typeof q?.prompt==='string'&&Array.isArray(q.options)&&q.options.length>=2&&q.options.length<=6&&q.options.every(v=>typeof v==='string'));
}
function renderTimedQuiz(panel,assignment,data,current,args){
 const duration=Number(data?.duration_minutes??assignment.duration_minutes);
 if(!Number.isInteger(duration)||duration<1||duration>180)throw new ApiError(502);
 const heading=assignmentHeading(assignment)+quizRequiredMarks(data.passing_marks??assignment.passing_marks);
 if(data.result){
  if(!validQuizResult(data.result))throw new ApiError(502);
  panel.innerHTML=heading+quizScore(data.result);return;
 }
 if(!data.started_at){
  panel.innerHTML=heading+(data.can_start===true?'<p>You have '+duration+' minutes once you start (or until the quiz deadline, if sooner). Your saved choices are graded when time runs out.</p><button type="button" class="action" data-timed-start>Start quiz</button><p class="muted" role="status"></p>':empty('This quiz is not accepting submissions.'));
  const start=panel.querySelector('[data-timed-start]');
  if(data.can_start===true&&start)start.addEventListener('click',async()=>{
   start.disabled=true;
   try{const result=await rpc('schools_start_assignment_quiz',args);if(current())renderTimedQuiz(panel,assignment,result,current,args);}
   catch{if(current()){start.disabled=false;panel.querySelector('[role=status]').textContent='Could not start or reconnect. Try Start quiz again to resume any attempt already started.';}}
  });return;
 }
 if(!quizQuestionsValid(data.questions))throw new ApiError(502);
 let deadline=Date.parse(data.expires_at)-Date.parse(data.server_now)+performance.now();
 if(!Number.isFinite(deadline))throw new ApiError(502);
 const picked=data.answers??[];
 const fields=data.questions.map((q,i)=>'<fieldset class="span"><legend>'+escapeText((i+1)+'. '+q.prompt)+'</legend>'+q.options.map((answer,n)=>
   '<label class="row"><input type="radio" style="width:auto;min-height:auto" name="quiz_answer_'+i+'" value="'+n+'"'+(picked[i]===n?' checked':'')+'> '+escapeText(answer)+'</label>').join('')+'</fieldset>').join('');
 panel.innerHTML=heading+'<p role="timer" data-quiz-clock aria-label="Time remaining"></p><form class="card form-grid" data-timed-form>'+fields+
  '<p class="span muted">Each choice saves as you go. When time runs out, only saved choices count and unanswered questions receive no marks.</p>'+
  '<p class="span muted" role="status"></p><button type="submit" class="action">Submit quiz</button></form><button type="button" data-timed-retry class="quiet" hidden>Retry</button>';
 const form=panel.querySelector('[data-timed-form]'),clock=panel.querySelector('[data-quiz-clock]'),feedback=form.querySelector('[role=status]'),finishButton=form.querySelector('button[type=submit]'),retry=panel.querySelector('[data-timed-retry]');
 const pending=new Map();
 let busy=false,finishing=false,failed=false,finished=false,timer;
 const active=()=>!finished&&current()&&panel.isConnected;
 const end=()=>{finished=true;clearTimeout(timer);document.removeEventListener('visibilitychange',reconcile);window.removeEventListener?.('focus',reconcile);};
 const controls=(expired=false)=>{for(const input of form.querySelectorAll('input'))input.disabled=expired||finishing;finishButton.disabled=expired||finishing||busy||pending.size>0;};
 function showResult(result){
  if(!validQuizResult(result)||result.total!==data.questions.length)throw new ApiError(502);
  end();panel.innerHTML=heading+quizScore(result);
 }
 async function finish(manual){
  if(!active()||finishing||busy)return;
  finishing=true;failed=false;retry.hidden=true;controls(!manual);
  feedback.textContent=manual?'Submitting saved answers…':'Time is up. Getting your score…';
  try{
   const result=manual?await rpc('schools_submit_assignment_quiz',{...args,p_answers:null}):(await rpc('schools_assignment_quiz',args));
   if(!active())return;
   if(!manual&&!result?.result){
    const remaining=Date.parse(result?.expires_at)-Date.parse(result?.server_now);
    if(!Number.isFinite(remaining))throw new ApiError(502);
    deadline=performance.now()+Math.max(remaining,500);finishing=false;controls();return;
   }
   showResult(manual?result:result.result);
  }catch{if(active()){
   failed=true;retry.hidden=false;feedback.textContent='Could not confirm your score. Only saved choices count when time runs out. Retry to reconnect.';
  }}finally{finishing=false;if(active())controls(performance.now()>=deadline);}
 }
 async function flush(){
  if(busy||finishing||!pending.size||!active()||performance.now()>=deadline)return;
  busy=true;failed=false;retry.hidden=true;controls();feedback.textContent='Saving answers…';
  try{
   while(pending.size&&active()&&performance.now()<deadline){
    const [i,n]=pending.entries().next().value;
    const result=await rpc('schools_save_assignment_quiz_answer',{...args,p_question_index:i,p_option_index:n});
    if(!active())return;
    if(result?.result){showResult(result.result);return;}
    if(result?.answers?.[i]!==n)throw new ApiError(502);
    if(pending.get(i)===n)pending.delete(i);
   }
   if(!pending.size)feedback.textContent='Answers saved.';
  }catch{if(active()){
   failed=true;retry.hidden=false;feedback.textContent='Some choices are not saved. Only saved choices count when time runs out. Retry to reconnect.';
  }}finally{busy=false;if(active()){controls(performance.now()>=deadline);if(performance.now()>=deadline){failed=false;void finish(false);}}}
 }
 async function reconcile(){
  if(!active()){end();return;}
  if(document.hidden||busy||finishing||pending.size)return;
  if(performance.now()>=deadline){void finish(false);return;}
  try{
   const updated=await rpc('schools_assignment_quiz',args);
   if(!active()||finishing||busy||pending.size)return;
   if(updated?.result){showResult(updated.result);return;}
   const remaining=Date.parse(updated?.expires_at)-Date.parse(updated?.server_now);
   if(Number.isFinite(remaining))deadline=performance.now()+Math.max(remaining,0);
  }catch{/* Keep the last known deadline; expiry or retry confirms the score. */}
 }
 function tick(){
  if(!active()){end();return;}
  const left=Math.max(0,Math.ceil((deadline-performance.now())/1000));
  clock.textContent='Time remaining: '+Math.floor(left/60)+':'+String(left%60).padStart(2,'0');
  if(!left){controls(true);if(!failed||pending.size){failed=false;pending.clear();void finish(false);}}
  timer=setTimeout(tick,250);
 }
 form.addEventListener('change',event=>{
  const i=Number(event.target.name?.match(/^quiz_answer_(\d+)$/)?.[1]),n=Number(event.target.value);
  if(performance.now()>=deadline||!Number.isInteger(i)||!Number.isInteger(n)||n<0||n>=(data.questions[i]?.options.length??0))return;
  pending.set(i,n);void flush();
 });
 form.addEventListener('submit',event=>{event.preventDefault();if(!pending.size)void finish(performance.now()<deadline);});
 retry.addEventListener('click',()=>{if(performance.now()>=deadline)void finish(false);else if(pending.size)void flush();else void finish(true);});
 document.addEventListener('visibilitychange',reconcile);window.addEventListener?.('focus',reconcile);
 tick();
}
async function quizDetails(panel,run,ver,assignment){
 const school=state.school?.id,current=()=>still(ver)&&panel._request===run&&state.screen==='Learning'&&state.school?.id===school;
 const staff=role(...academics,'teacher');
 if(!staff&&!role('student')){panel.innerHTML=assignmentHeading(assignment)+empty('The student can open this quiz from their own account.');return;}
 const data=await rpc(staff?'schools_assignment_quiz_review':'schools_assignment_quiz',{p_school_id:school,p_assignment_id:assignment.id});
 if(!current())return;
 if(!staff&&quizNotAttempted(data?.result)){panel.innerHTML=assignmentHeading(assignment)+quizScore(data.result);panel.scrollIntoView({block:'nearest'});return;}
 if(!staff&&(data?.duration_minutes||assignment.duration_minutes)){renderTimedQuiz(panel,assignment,data,current,{p_school_id:school,p_assignment_id:assignment.id});if(current())panel.scrollIntoView({block:'nearest'});return;}
 if(!quizQuestionsValid(data?.questions))throw new ApiError(502);
 const {questions}=data,heading=assignmentHeading(assignment)+quizRequiredMarks(data.passing_marks??assignment.passing_marks);
 if(staff){
  if(!Array.isArray(data.results)||questions.some(q=>!Number.isInteger(q.correct_option)||q.correct_option<0||q.correct_option>=q.options.length))throw new ApiError(502);
  const list='<ol>'+questions.map(q=>'<li><strong>'+escapeText(q.prompt)+'</strong><p>Correct answer: '+escapeText(q.options[q.correct_option])+'</p></li>').join('')+'</ol>';
  const results=data.results.filter(r=>validQuizResult(r)||quizNotAttempted(r));
  panel.innerHTML=heading+list+'<h3>Quiz scores</h3>'+
   (results.length?table(['Student','Score','Outcome'],results.map((r,i)=>[escapeText(r.student_name??'Student '+(i+1)),quizNotAttempted(r)?'—':r.score+' / '+r.total,quizOutcome(r)])):empty('No quiz results yet.'));
 }else if(data.result!==null){
  if(!validQuizResult(data.result))throw new ApiError(502);
  panel.innerHTML=heading+quizScore(data.result);
 }else if(data.can_submit===true){
  const fields=questions.map((q,i)=>'<fieldset class="span"><legend>'+escapeText((i+1)+'. '+q.prompt)+'</legend>'+q.options.map((answer,n)=>
   '<label class="row"><input type="radio" style="width:auto;min-height:auto" required name="quiz_answer_'+i+'" value="'+n+'"> '+escapeText(answer)+'</label>').join('')+'</fieldset>').join('');
  panel._quiz={id:assignment.id,questions,request:run};
  panel.innerHTML=heading+form('submitQuiz','Take quiz',hiddenField('assignment',assignment.id)+fields+'<p class="span muted">Submit once to see your score. Answers cannot be changed after submission.</p>','Submit quiz');
 }else panel.innerHTML=assignmentHeading(assignment)+empty('This quiz is not accepting submissions.');
 if(current())panel.scrollIntoView({block:'nearest'});
}
async function homeworkDetails(id){
 const ver=controller(),panel=$('homework-details'), assignment=state.cache.list.find(r=>r.id===id);
 if(!panel||state.screen!=='Learning'||!assignment)return;
 const run=Symbol(),school=state.school.id;panel._request=run;panel._quiz=null;panel.hidden=false;panel.textContent='Loading assignment…';
 const current=()=>still(ver)&&panel._request===run&&state.screen==='Learning'&&state.school?.id===school&&teacherPanelAllowed('Learning');
 const graded=assignment.published&&assignment.assignment_total_marks!=null;
 const gradeSlot=graded?'<section data-assignment-gradebook></section>':'';
 const loadGradebook=async()=>{
  const root=panel.querySelector('[data-assignment-gradebook]');if(!graded||!current()||!root)return;
  const {mountAssignmentGradebook}=await import('./school-assignment-gradebook.mjs?v=1');if(!current())return;
  await mountAssignmentGradebook(root,{current,onError:nameError,call:(action,params)=>{
   if(!current())throw new ApiError(403);
   return rpc(action==='save'?'schools_save_assignment_grade':'schools_assignment_gradebook',{...params,p_school_id:school,p_assignment_id:id});
  }});
 };
 try{
 if(assignment.submission_type==='physical'){
  panel.innerHTML=assignmentHeading(assignment)+'<p class="note">Physical submission. Hand in your work to your teacher; no online response is required.</p>'+gradeSlot;
  panel.scrollIntoView({block:'nearest'});await loadGradebook();return;
 }
 if(assignment.submission_type==='quiz'){await quizDetails(panel,run,ver,assignment);return;}

 const [results,feedback,students]=await Promise.all([
 records('school_assignment_submissions','student_id,response',{filters:{assignment_id:id},limit:100}),
 records('school_assignment_feedback','student_id,feedback',{filters:{assignment_id:id},limit:100}),
 records('school_students',core.school_students,{filters:{class_id:assignment.class_id},limit:100})
 ]);
 if(!still(ver)||panel._request!==run)return;
 const byStudent=new Map(students.map(s=>[s.id,s])),feedbackByStudent=new Map(feedback.map(f=>[f.student_id,f.feedback]));
 const activeStudent=role('student')?students.find(s=>s.user_id===state.account?.id):null;
 let notices='';
 if(activeStudent&&assignment.published&&!results.some(x=>x.student_id===activeStudent.id)){
 if(!assignment.due_at)notices='<p class="note">This assignment does not have a submission deadline yet.</p>';
 else if(Date.now()>=Date.parse(assignment.due_at))notices='<p class="note">The submission deadline has passed.</p>';
 else notices=form('homeworkResponse','Submit your response',hiddenField('assignment',id)+hiddenField('student',activeStudent.id)+noteField('Your response (one submission)','answer',8000),'Submit response');
 }
 panel.innerHTML=assignmentHeading(assignment)+gradeSlot+notices+
 '<h3 class="data-title">Responses available to your account</h3>'+
 (results.length?results.map(r=>{
 const existing=feedbackByStudent.get(r.student_id);const label=byStudent.get(r.student_id)?.display_name??'Student';
 return '<article class="card"><h3>'+escapeText(label)+'</h3><p style="white-space:pre-wrap">'+escapeText(r.response)+'</p>'+
 (existing?'<div class="note"><strong>Private feedback</strong><p style="white-space:pre-wrap">'+escapeText(existing)+'</p></div>':assignment.published&&role('teacher')?form('homeworkFeedback','Give private feedback',hiddenField('assignment',id)+hiddenField('student',r.student_id)+noteField('Feedback (one entry per student)','answer',4000),'Save feedback'):'')+'</article>'
 }).join(''):empty('No submitted responses are visible to this account.'))+
 (results.length===100?'<p class="muted">Showing the first 100 accessible submissions.</p>':'');
 panel.scrollIntoView({block:'nearest'});await loadGradebook();
 }catch(e){if(still(ver)&&panel._request===run)panel.innerHTML='<div class="note warn" role="alert">'+escapeText(nameError(e))+'</div>';}
}

async function loadAcademicSettings(){
 const [settings,branches,years,terms]=await Promise.all([
  records('school_settings','timezone,currency,language,brand_name,website_url',{limit:1}),
  records('school_branches','id,name',{limit:100,order:'name.asc'}),
  records('school_academic_years','id,name,starts_on,ends_on',{limit:150,order:'starts_on.desc'}),
  records('school_terms','id,year_id,name,starts_on,ends_on',{limit:300,order:'starts_on.asc'})
 ]);
 return {settings:settings[0]??{},branches,years,terms};
}
function drawAcademicSettings({settings,branches,years,terms}){
 const owner=role('owner'), leadership=role(...managers), text=escapeText;
 const val=(value)=>' value="'+text(value??'')+'"';
 const dayFields=(r={})=>field('Starts on','date','start','required'+val(r.starts_on))+field('Ends on','date','end','required'+val(r.ends_on));
 const nameField=name=>field('Name','text','name','required maxlength="120"'+val(name));
 const readInfo='<section class="card"><h2>School identity</h2><p><strong>'+text(settings.brand_name??state.school.name)+'</strong></p><dl><dt>Time zone</dt><dd>'+text(settings.timezone??'Not configured')+'</dd><dt>Currency</dt><dd>'+text(settings.currency??'Not configured')+'</dd><dt>Language</dt><dd>'+text(settings.language??'Not configured')+'</dd><dt>Website</dt><dd>'+text(settings.website_url??'Not configured')+'</dd></dl></section>';
 const writeInfo=form('saveSchoolSettings','School identity',field('Brand name','text','brand','required maxlength="120"'+val(settings.brand_name??state.school.name))+field('IANA time zone','text','timezone','required maxlength="80"'+val(settings.timezone??'Europe/London'))+field('Currency code','text','currency','required minlength="3" maxlength="3"'+val(settings.currency??'GBP'))+field('Language code','text','language','required maxlength="35"'+val(settings.language??'en-GB'))+field('HTTPS website (optional)','url','website','maxlength="400"'+val(settings.website_url)),'Save identity');
 const branchRows=branches.length?table(['Branch',...(owner?['Action']:[])],branches.map(r=>[text(r.name),...(owner?['<details><summary>Rename</summary>'+form('saveBranch','Rename branch',hiddenField('id',r.id)+nameField(r.name),'Save name')+'</details>']:[])])):empty('No branches.');
 const yearRows=years.length?table(['Academic year','Starts','Ends',...(leadership?['Action']:[])],years.map(r=>[text(r.name),text(r.starts_on),text(r.ends_on),...(leadership?['<details><summary>Edit</summary>'+form('saveYear','Edit academic year',hiddenField('id',r.id)+nameField(r.name)+dayFields(r),'Save year')+'</details>']:[])])):empty('No academic years.');
 const termRows=terms.length?table(['Term','Academic year','Starts','Ends',...(leadership?['Action']:[])],terms.map(r=>[text(r.name),text(lookup(years,r.year_id)),text(r.starts_on),text(r.ends_on),...(leadership?['<details><summary>Edit</summary>'+form('saveTerm','Edit term',hiddenField('id',r.id)+hiddenField('year',r.year_id)+nameField(r.name)+dayFields(r),'Save term')+'</details>']:[])])):empty('No academic terms.');
 return (owner?writeInfo:readInfo)+'<section class="card"><h2>Branches</h2>'+branchRows+'</section>'+(owner?form('saveBranch','Add branch',nameField(''),'Create branch'):'')+
 '<section class="card"><h2>Academic years</h2>'+yearRows+'</section>'+(leadership?form('saveYear','Add academic year',nameField('')+dayFields(),'Create year'):'')+
 '<section class="card"><h2>Terms</h2>'+termRows+'</section>'+(leadership&&years.length?form('saveTerm','Add term',select('Academic year','year',collection(years))+nameField('')+dayFields(),'Create term'):'');
}

async function mountFamily(pane,{api,rpc,schoolId,roles,userId}){
 const staff=roles.some(r=>['owner','administrator','principal'].includes(r)), teacher=roles.includes('teacher'), parent=roles.includes('parent');
 const enc=encodeURIComponent, tenant='school_id=eq.'+enc(schoolId);
 const {renderFamilyServices,attachFamilyServicesStyles}=await import('./school-family-services.mjs?v=1');
 if(pane.ownerDocument)attachFamilyServicesStyles(pane.ownerDocument);
 const scoped=(table,columns,extra)=>api('/rest/v1/'+table+'?'+tenant+'&select='+enc(columns)+(extra?'&'+extra:'')+'&limit=100');
 const wrap=(kind,label,body,action)=>'<form data-family="'+kind+'" class="form-grid"><h3 class="span">'+label+'</h3>'+body+'<button class="action" type="submit">'+action+'</button><div class="span muted" role="status"></div></form>';
 const mark=(kind,label,data)=>'<form data-family="'+kind+'" class="row">'+Object.entries(data).map(([k,v])=>hiddenField(k,v)).join('')+'<button class="quiet" type="submit">'+label+'</button><span class="muted" role="status"></span></form>';
 const viewMeeting=parent||teacher||staff;
 let teacherChoices=null;
 const priorStatus=document.createElement('div');priorStatus.setAttribute('role','status');
 const content=document.createElement('div');content.className='stack';pane.replaceChildren(priorStatus,content);
 async function load(message=''){
  priorStatus.textContent='Loading family services…';
  const [appointments,tickets,children,settings]=await Promise.all([
   viewMeeting?scoped('school_family_appointments','id,student_id,teacher_user_id,guardian_user_id,starts_at,status','order=starts_at.asc'):[],
   scoped('school_support_tickets','id,requester_user_id,subject,category,status,created_at,resolved_at','order=created_at.desc'),
   viewMeeting?scoped('school_students','id,display_name','order=display_name.asc'):[],
   viewMeeting?scoped('school_settings','timezone','').catch(()=>[]):[]
  ]);
  const kids=new Map(children.map(r=>[r.id,r.display_name]));
  const meetingActions=r=>{
   const canRespond=r.status==='requested'&&(staff||teacher&&r.teacher_user_id===userId);
   const canCancel=['confirmed','requested'].includes(r.status)&&(staff||parent&&r.guardian_user_id===userId||teacher&&r.teacher_user_id===userId);
   return (canRespond?mark('meetingDecision','Confirm',{id:r.id,accept:'true'})+mark('meetingDecision','Decline',{id:r.id,accept:'false'}):'')+(canCancel?mark('meetingCancel','Cancel appointment',{id:r.id}):'');
  };
  const meetingForm=parent?(children.length?wrap('meetingRequest','Request a meeting',
   select('Linked student','student',collection(children,'display_name'))+select('Teacher','teacher',option('','Select a linked student first'))+
   '<span class="span muted" data-teacher-status role="status"></span><button class="quiet" type="button" data-teacher-retry hidden>Retry teacher lookup</button>'+
   field('Start time (your local time)','datetime-local','start','required step="1800"'),'Request meeting'):empty('No verified linked student is available for a new request.')):'';
  const ticketForm=wrap('ticketOpen','Open a ticket',field('Subject','text','subject','required maxlength="150"')+
   select('Category','category',option('support','Support')+option('feedback','Feedback')),'Open ticket');
  const ticketActions=t=>staff&&t.status==='open'?mark('ticketResolve','Resolve ticket',{id:t.id}):'';
  content.innerHTML=renderFamilyServices({appointments,tickets,students:kids,viewMeeting,meetingForm,ticketForm,meetingActions,ticketActions,timeZone:settings?.[0]?.timezone});
  priorStatus.textContent=message;
  teacherChoices=null;
  const request=content.querySelector('form[data-family=meetingRequest]');
  if(request){
   const student=request.querySelector('[name=student]'), teacherSelect=request.querySelector('[name=teacher]');
   const feedback=request.querySelector('[data-teacher-status]'), retry=request.querySelector('[data-teacher-retry]'), submit=request.querySelector('button[type=submit]');
   let lookup=0;
   const update=async()=>{
    const version=++lookup, selected=student.value;
    teacherChoices=null;
    submit.disabled=true;teacherSelect.disabled=true;teacherSelect.innerHTML=option('','Select a linked student first');
    feedback.textContent='';retry.hidden=true;
    if(!selected||!kids.has(selected))return;
    teacherSelect.innerHTML=option('','Loading assigned teachers…');feedback.textContent='Loading assigned teachers…';
    try{
     const rows=await rpc('schools_family_teacher_options',{p_school_id:schoolId,p_student_id:selected});
     if(version!==lookup||!request.isConnected||student.value!==selected)return;
     if(!Array.isArray(rows))throw Error('Invalid teacher response');
     const usable=rows.filter(t=>uuid(t.user_id)&&typeof t.display_name==='string'&&t.display_name.trim());
     if(!usable.length){teacherSelect.innerHTML=option('','No assigned teachers');feedback.textContent='No active assigned teachers are available for this student. Contact the school office if you need a meeting.';return}
     teacherSelect.innerHTML=option('','Choose an active teacher')+usable.map(t=>option(t.user_id,t.display_name)).join('');
     teacherChoices={student:selected,ids:new Set(usable.map(t=>t.user_id)),form:request};
     teacherSelect.disabled=false;submit.disabled=false;feedback.textContent=usable.length===1?'One teacher is available.':usable.length+' teachers are available.';
    }catch(error){
     if(version!==lookup||!request.isConnected||student.value!==selected)return;
     teacherSelect.innerHTML=option('','Teacher lookup unavailable');
     feedback.textContent='Could not load assigned teachers. Retry or choose a different linked student.';retry.hidden=false;
    }
   };
   student.addEventListener('change',update);retry.addEventListener('click',update);void update();
  }
 }
 pane.addEventListener('submit',async e=>{
  const f=e.target.closest('form[data-family]');if(!f)return;e.preventDefault();
  const control=f.querySelector('button'), result=f.querySelector('[role=status]'), action=f.dataset.family, fields=Object.fromEntries(new FormData(f));
  if(control.disabled)return;control.disabled=true;result.textContent='Saving…';
  const scope={p_school_id:schoolId};
  try{
   if(action==='meetingRequest'&&parent){
    const starts=datetime(fields.start);
    if(!starts||!uuid(fields.student)||!uuid(fields.teacher)||Date.parse(starts)%1800000!==0||teacherChoices?.form!==f||teacherChoices.student!==fields.student||!teacherChoices.ids.has(fields.teacher))throw new ApiError(400);
    await rpc('schools_family_request_meeting',{...scope,p_student_id:fields.student,p_teacher_user_id:fields.teacher,p_starts_at:starts});
   }else if(action==='meetingDecision'&&(staff||teacher)){
    await rpc('schools_family_respond_meeting',{...scope,p_appointment_id:fields.id,p_accept:fields.accept==='true'});
   }else if(action==='meetingCancel'&&viewMeeting){
    await rpc('schools_family_cancel_meeting',{...scope,p_appointment_id:fields.id});
   }else if(action==='ticketOpen'){
    await rpc('schools_family_open_ticket',{...scope,p_subject:fields.subject.trim(),p_category:fields.category});
   }else if(action==='ticketResolve'&&staff){
    await rpc('schools_family_resolve_ticket',{...scope,p_ticket_id:fields.id});
   }else return;
   await load('Saved to the school workspace.');
  }catch(error){result.textContent=nameError(error);}
  finally{control.disabled=false;}
 });
 await load();
}

async function admissionsResultTransfer({action,applicationId,file,school,token,current}){
 if(!current()||!uuid(school)||!uuid(applicationId)||!['status','upload','download'].includes(action))throw new ApiError(403);
 const route='/functions/v1/schools-admission-result-cards',headers={apikey:key,Authorization:'Bearer '+token};
 const params={action,schoolId:school,applicationId};
 let body;
 if(action==='upload'){
  if(!file||file.type!=='application/pdf'||file.size<8||file.size>5242880)throw new ApiError(413);
  body=new FormData();for(const [name,value] of Object.entries(params))body.append(name,value);
  body.append('file',file,'previous-result-card.pdf');
 }else{headers['Content-Type']='application/json';body=JSON.stringify(params);}
 const opts={cache:'no-store',credentials:'omit',redirect:'error',signal:AbortSignal.timeout(45000),referrerPolicy:'no-referrer'};
 const response=await workspaceFetch(host+route,{...opts,method:'POST',headers,body});
 if(!response.ok)throw new ApiError(response.status);
 if(!current())throw new ApiError(403);
 if(action!=='download')return response.json();
 if(response.headers.get('content-type')!=='application/pdf'||!response.body)throw new ApiError(502);
 const reader=response.body.getReader(),chunks=[];let bytes=0;
 try{
  for(;;){const {done,value}=await reader.read();if(done)break;bytes+=value.byteLength;if(bytes>5242880)throw new ApiError(413);chunks.push(value);}
 }finally{void reader.cancel().catch(()=>{});reader.releaseLock();}
 if(!current()||bytes<8)throw new ApiError(502);
 return new Blob(chunks,{type:'application/pdf'});
}

async function loadDocumentIndex(offset){
 const school=state.school.id;
 const params=new URLSearchParams({p_school_id:school,p_include_archived:String(state.documentArchived),p_limit:'51',p_offset:String(offset)});
 const audit=new URLSearchParams({p_school_id:school,p_limit:'30',p_offset:'0'});
 const [docs,events]=await Promise.all([
 api('/rest/v1/rpc/schools_list_documents?'+params),
 role('owner')?api('/rest/v1/rpc/schools_membership_audit?'+audit):[]
 ]);
 return {docs,events};
}
function drawDocuments({docs,events},offset){
 const text=escapeText;
 const kinds=['policy','form','staff_resource','public_notice','other'].map(v=>option(v,short(v))).join('');
 const extensions=['pdf','docx','xlsx','txt','png','jpg','jpeg'].map(v=>option(v,v.toUpperCase())).join('');
 const rows=docs.slice(0,50);
 return form('documentRegister','Add metadata record',field('Document title','text','title','required maxlength="120"')+select('Category','kind',kinds)+select('Expected file type','extension',extensions),'Register title')+
 '<section class="card"><div class="row between"><h2>Document index</h2><button class="quiet" type="button" data-documents-archived>'+ (state.documentArchived?'Hide archived':'Include archived') +'</button>'+
 (role('owner')?'<button class="quiet" type="button" data-export-documents>Export metadata JSON</button>':'')+'</div><div data-export-status class="muted" role="status"></div>'+
 (rows.length?table(['Title','Category','File type','State','Created','Action'],rows.map(r=>[text(r.title),status(r.kind),text(r.extension),status(r.state),text(displayDate(r.created_at)),r.state==='archived'?'—':'<form data-form="documentArchive">'+hiddenField('id',r.id)+'<button class="quiet" type="submit">Archive title</button><div role="status"></div></form>'])):empty('No matching document titles.'))+showPagePager(docs.length,offset)+'</section>'+
 (role('owner')?'<section class="card"><h2>Recent membership audit</h2><p class="muted">The 30 most recent access changes, where available.</p>'+
 (events.length?table(['Time','Action','Actor ID','Target ID'],events.map(r=>[text(displayDate(r.occurred_at)),status(r.action),text(r.actor_id),text(r.target_id)])):empty('No membership audit entries found.'))+'</section>':'');
}
async function exportDocumentIndex(btn){
 if(btn.disabled||!role('owner'))return;
 const ver=controller(), statusNode=screen.querySelector('[data-export-status]');btn.disabled=true;
 statusNode.textContent='Preparing metadata export…';
 try{
  const result=await rpc('schools_export_document_index',{p_school_id:state.school.id});
  if(!still(ver))return;
  const entries=Array.isArray(result)?result:[];
  const permitted=entries.map(({id,title,kind,extension,state:recordState,created_at})=>({id,title,kind,extension,state:recordState,created_at}));
  const url=URL.createObjectURL(new Blob([JSON.stringify(permitted,null,2)],{type:'application/json'}));
  const link=document.createElement('a');link.href=url;link.download='schools-document-index.json';link.rel='noreferrer';link.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);statusNode.textContent='Metadata export ready.';
 }catch(error){if(still(ver))statusNode.textContent=nameError(error);}
 finally{btn.disabled=false;}
}

async function loadStaffTime(offset){
 const own=state.account?.id;
 if(!own)throw new ApiError(403);
 const params=new URLSearchParams({school_id:'eq.'+state.school.id,employee_id:'eq.'+own,clocked_out_at:'is.null',select:'id,employee_id,employee_name,clocked_in_at,clocked_out_at',limit:'1'});
 const [rows,ownDirectory,active]=await Promise.all([
  records('school_staff_time_entries','id,employee_id,employee_name,clocked_in_at,clocked_out_at',{limit:51,offset,order:'clocked_in_at.desc,id.asc'}),
  records('school_staff_directory','user_id,display_name',{filters:{user_id:own},limit:1}),
  api('/rest/v1/school_staff_time_entries?'+params)
 ]);
 return {rows,ownDirectory,openEntry:active[0]??null};
}
function drawStaffTime({rows,ownDirectory,openEntry},offset){
 const text=escapeText, mayAdjust=role('owner','administrator','hr_manager');
 const mine=openEntry?
 '<section class="card"><h2>Your open work session</h2><p>Started '+text(staffTimeLabel(openEntry.clocked_in_at))+'</p>'+
 form('staffOut','Finish this session',hiddenField('entry',openEntry.id),'Clock out')+'</section>':
 form('staffIn','Your work session','<p class="span muted">'+(ownDirectory.length?'The server records the time at which you clock in.':'Verified staff can clock in to set up their time record and start a work session.')+'</p>','Clock in');
 return mine+'<section class="card"><h2>Accessible staff time records</h2>'+
 (rows.length?table(['Staff member','Started','Finished','Status',...(mayAdjust?['Manager action']:[])],rows.slice(0,50).map(x=>[text(x.employee_name),text(staffTimeLabel(x.clocked_in_at)),text(staffTimeLabel(x.clocked_out_at)),status(x.clocked_out_at?'recorded':'open'),...(mayAdjust?[managerCloseControl(x)]:[])])):empty('No accessible time records.'))+showPagePager(rows.length,offset)+'</section>';
}
function drawTimetableDraft(classes,subjects){
 if(!classes.length||!subjects.length)return empty('Create at least one class and one subject in the timetable workspace before generating a draft.')+button('Open timetable','Timetable');
 const days=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map((d,i)=>'<label><input style="width:auto;min-height:auto" type="checkbox" name="weekday_'+(i+1)+'" value="yes"'+(i<5?' checked':'')+'> '+d+'</label>').join('');
 const inputs=select('Class','class',collection(classes))+select('Subject','subject',collection(subjects))+
 select('Teacher','teacher',option('','Select a class first'))+
 '<p class="span muted" data-draft-teachers role="status"></p><button type="button" class="quiet" data-draft-retry hidden>Retry teacher lookup</button>'+
 field('Room','text','room','required maxlength="80"')+
 field('First date','date','from')+field('Last date','date','to')+
 field('Day starts (school time)','time','start','required value="09:00"')+field('Day ends (school time)','time','end','required value="15:00"')+
 field('Lesson duration in minutes','number','minutes','required min="15" max="180" step="1" value="60"')+
 field('Requested lesson count','number','count','required min="1" max="40" step="1" value="4"')+
 '<fieldset class="span"><legend>Weekdays (school time)</legend><div class="row">'+days+'</div></fieldset>';
 return '<section class="card"><p>Schedules at most one lesson per selected day. The server excludes conflicts already recorded for the class, teacher or room. Nothing is saved by generation.</p>'+form('timetablePreview','Generate draft',inputs,'Check proposed slots')+'</section><section class="card" id="timetable-draft-result" hidden></section>';
}
function setupDraftClass(){
 const controls=screen.querySelector('form[data-form=timetablePreview]');
 if(!controls)return;
 const classSelect=controls.querySelector('[name=class]'), teacher=controls.querySelector('[name=teacher]'), feedback=controls.querySelector('[data-draft-teachers]');
 const retry=controls.querySelector('[data-draft-retry]'), btn=controls.querySelector('button[type=submit]');let counter=0;
 const clear=()=>{state.cache.draft=null;const result=$('timetable-draft-result');if(result){result.innerHTML='';result.hidden=true}};
 async function getTeachers(){
  const seq=++counter, ver=controller(), classId=classSelect.value;
  state.cache.teachers=new Set();state.cache.activeClass=null;teacher.disabled=true;btn.disabled=true;retry.hidden=true;clear();
  teacher.innerHTML=option('','Select a class first');feedback.textContent='';
  if(!classId||!state.cache.classes.some(row=>row.id===classId))return;
  teacher.innerHTML=option('','Loading teacher assignments…');feedback.textContent='Loading teacher assignments…';
  try{
   const rows=await rpc('schools_timetable_teachers',{p_school_id:state.school.id,p_class_id:classId});
   if(!still(ver)||seq!==counter||!controls.isConnected)return;
   const allowed=rows.filter(r=>r.membership_active&&uuid(r.user_id));
   if(!allowed.length){teacher.innerHTML=option('','No active teachers');feedback.textContent='Add an active school teacher before generating a draft.';return;}
   teacher.innerHTML=option('','Choose an assigned teacher')+allowed.map((r,i)=>option(r.user_id,teacherLabel(r,i))).join('');
   state.cache.teachers=new Set(allowed.map(r=>r.user_id));state.cache.activeClass=classId;
   teacher.disabled=false;btn.disabled=false;feedback.textContent='Choose an active school teacher. Saving also links them to the class and subject.';
  }catch(error){
   if(!still(ver)||seq!==counter||!controls.isConnected)return;
   teacher.innerHTML=option('','Teacher lookup unavailable');feedback.textContent='Could not load teacher assignments.';retry.hidden=false;
  }
 }
 classSelect.addEventListener('change',getTeachers);retry.addEventListener('click',getTeachers);
 controls.addEventListener('input',clear);void getTeachers();
}
async function previewTimetable(a,controls,ver){
 const weekday=[1,2,3,4,5,6,7].filter(n=>a['weekday_'+n]==='yes');
 const minutes=Number(a.minutes), count=Number(a.count), start=Date.parse(a.from+'T00:00:00Z'), end=Date.parse(a.to+'T00:00:00Z');
 const room=String(a.room??'').trim().toLowerCase();
 if(state.screen!=='Timetable draft'||state.cache.activeClass!==a.class||!state.cache.teachers.has(a.teacher)||
 !state.cache.subjects.some(r=>r.id===a.subject)||!room||!Number.isFinite(start)||!Number.isFinite(end)||end<start||(end-start)/86400000>62||
 !/^\d{2}:\d{2}$/.test(a.start)||!/^\d{2}:\d{2}$/.test(a.end)||a.start>=a.end||
 !Number.isInteger(minutes)||minutes<15||minutes>180||!Number.isInteger(count)||count<1||count>40||!weekday.length)throw new ApiError(400);
 const args={p_school_id:state.school.id,p_class_id:a.class,p_subject_id:a.subject,p_teacher_id:a.teacher,p_room:room,p_from:a.from,p_to:a.to,p_weekdays:weekday,p_day_start:a.start,p_day_end:a.end,p_minutes:minutes,p_count:count};
 state.cache.draft=null;const panel=$('timetable-draft-result');panel.innerHTML='';panel.hidden=true;
 const response=await rpc('schools_draft_timetable',args);
 if(!still(ver)||JSON.stringify(a)!==JSON.stringify(Object.fromEntries(new FormData(controls))))return;
 const slots=Array.isArray(response)?response.filter(x=>Number.isFinite(Date.parse(x.begins_at))&&Number.isFinite(Date.parse(x.ends_at))&&Date.parse(x.ends_at)>Date.parse(x.begins_at)):[];
 panel.hidden=false;
 if(!slots.length){panel.innerHTML=empty('No conflict-free slots were found in this date range. Try a wider window or another room.');controls.querySelector('[role=status]').textContent='No slots found.';return;}
 state.cache.draft={args,slots};
 panel.innerHTML='<h2>Review proposed timetable</h2><p class="note">'+escapeText(slots.length+' of '+count+' requested slots found. Nothing has been saved.')+'</p>'+
 table(['Begins (UTC)','Ends (UTC)','Room'],slots.map(x=>[escapeText(utc(x.begins_at)),escapeText(utc(x.ends_at)),escapeText(room)]))+
 form('timetableCommit','Save this reviewed batch','<label class="span"><input style="width:auto;min-height:auto" name="confirm" type="checkbox" value="yes" required> I reviewed these proposed lessons. Save all shown slots.</label>','Save reviewed lessons');
 panel.scrollIntoView({block:'nearest'});controls.querySelector('[role=status]').textContent='Draft ready for review.';
}
async function commitTimetable(a,ver){
 const draft=state.cache.draft;
 if(state.screen!=='Timetable draft'||!draft||draft.args.p_school_id!==state.school.id||a.confirm!=='yes')throw new ApiError(400);
 const {p_school_id,p_class_id,p_subject_id,p_teacher_id,p_room,p_minutes}=draft.args;
 let number;try{number=await rpc('schools_save_timetable_batch',{p_school_id,p_class_id,p_subject_id,p_teacher_id,p_room,p_minutes,p_starts:draft.slots.map(s=>s.begins_at)});}
 catch(error){if(still(ver)&&error.code==='23P01')state.cache.draft=null;throw error}
 if(!still(ver))return;
 if(!Number.isInteger(number)||number!==draft.slots.length)throw new ApiError(409);
 state.cache.draft=null;await openPage('Timetable',number+' reviewed lessons saved.');
}
function utc(v){return new Date(v).toISOString().replace('T',' ').slice(0,16)+' UTC';}

function staffTimeLabel(value){if(!value||!Number.isFinite(Date.parse(value)))return '—';return new Intl.DateTimeFormat(undefined,{year:'numeric',month:'short',day:'numeric',hour:'numeric',minute:'2-digit',timeZoneName:'short'}).format(new Date(value));}

function managerCloseUtc(value){
 if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?$/.test(value??''))return null;
 const candidate=value.length===16?value+':00':value;
 const out=new Date(candidate+'Z');
 if(!Number.isFinite(+out)||out.toISOString().slice(0,19)!==candidate)return null;
 return out.toISOString();
}
function managerCloseControl(entry){
 if(entry.clocked_out_at||!state.account?.id||entry.employee_id===state.account.id)return '—';
 const startUtc=Number.isFinite(Date.parse(entry.clocked_in_at))?new Date(entry.clocked_in_at).toISOString().slice(0,19):'';
 if(!startUtc)return '—';
 // Rounded up for second-granularity input. Database verifies the exact authorised entry.
 const min=new Date(Math.ceil(Date.parse(entry.clocked_in_at)/1000)*1000).toISOString().slice(0,19);
 const max=new Date().toISOString().slice(0,19);
 return '<details><summary>Record verified clock-out</summary>'+form('staffCorrect','Close someone else’s open session',hiddenField('entry',entry.id)+
 '<p class="span muted">Recorded clock-in: '+escapeText(startUtc.replace('T',' '))+' UTC. Enter the actual verified clock-out time in UTC, not your local time. This does not change payroll.</p>'+
 field('Verified clock-out (UTC)','datetime-local','verified','required step="1" min="'+min+'" max="'+max+'"')+
 field('Private manager reason','text','reason','required minlength="5" maxlength="300"')+
 '<p class="span muted">Use a short factual reason. Do not add medical, safeguarding or payment details. The reason is stored only in the private audit record.</p>','Save audited clock-out')+'</details>';
}
