const deviceLabels={iphone:'iPhone',ipad:'iPad',android:'Android',windows:'Windows',mac:'Mac',linux:'Linux',chromeos:'ChromeOS'};
const browserLabels={edge:'Edge',opera:'Opera',samsung:'Samsung Internet',firefox:'Firefox',chrome:'Chrome',safari:'Safari'};
const ownLabel=(labels,key)=>typeof key==='string'&&Object.hasOwn(labels,key)?labels[key]:'';
const activityTime=new Intl.DateTimeFormat(undefined,{dateStyle:'medium',timeStyle:'short'});
const formatTime=value=>{
 if(typeof value!=='string')return '';
 const when=Date.parse(value);return Number.isFinite(when)?activityTime.format(when):'';
};
const authenticatorLabels={enabled:'Enabled',not_enabled:'Not set up',unknown:'Status unavailable'};

export function mountSchoolSecurity(root,{
 current,email,authenticator='unknown',canEnroll=false,enroll,signOut,loadSessions
}){
 if(!current())return;
 const doc=root.ownerDocument;
 const el=(tag,value='',cls='')=>{
  const n=doc.createElement(tag);n.textContent=value;if(cls)n.className=cls;return n;
 };
 const pane=el('div','','student-overview-vision');
 const stylesheet=el('link');stylesheet.rel='stylesheet';stylesheet.href='./school-student-overview-style.css?v=1';
 const grid=el('div','','student-overview-grid');
 function card(title,kicker,className=''){
  const view=el('section','','card student-overview-card '+className),head=el('header','','student-overview-card-header'),copy=el('div');
  copy.append(el('p',kicker,'student-overview-card-eyebrow'),el('h2',title));head.append(copy);
  const body=el('div','','stack student-overview-card-body');view.append(head,body);grid.append(view);return body;
 }
 function action(body,label,handler,errorMessage){
  if(typeof handler!=='function')return;
  const error=el('p','','note warn');error.setAttribute('role','status');error.hidden=true;
  const item=el('button',label,'quiet student-overview-card-link');item.type='button';
  item.addEventListener('click',async()=>{
   if(!current()||item.disabled)return;
   item.disabled=true;error.hidden=true;error.textContent='';
   try{await handler();}
   catch{if(current()){error.textContent=errorMessage;error.hidden=false;}}
   finally{if(current())item.disabled=false;}
  });
  body.append(item,error);
 }
 const signedIn=card('Sign-in email','Your account');
 const ownEmail=typeof email==='string'&&email.trim()?email.trim():'Email not available';
 signedIn.append(el('strong',ownEmail),el('p','This is the email address for your signed-in Schools account.','muted'));

 const recovery=el('a','Reset password by email','quiet student-overview-card-link');
 recovery.href='./account.html';
 signedIn.append(recovery);

 const mfa=card('Authenticator app','Two-step sign-in','student-overview-card-progress');
 const status=Object.hasOwn(authenticatorLabels,authenticator)?authenticatorLabels[authenticator]:authenticatorLabels.unknown;
 mfa.append(el('strong',status),el('p',authenticator==='enabled'?
  'Your authenticator app adds a code check when you sign in.' :
  'An authenticator app can add a code check when you sign in.','muted'));
 if(canEnroll===true&&authenticator!=='enabled')action(mfa,'Set up authenticator',enroll,'Could not open authenticator setup. Try again.');

 if(typeof signOut==='function'){
  const session=card('Current session','This browser','student-overview-card-schedule');
  session.append(el('p','Sign out here when you’re finished, especially on a shared device.','muted'));
  action(session,'Sign out of this session',signOut,'Could not sign out. Try again.');
 }
 const sessions=typeof loadSessions==='function'?card('Sign-in sessions','Your browsers and devices','student-overview-card-schedule'):null;
 let request=0;
 async function updateSessions(){
  if(!current()||!sessions)return;
  const run=++request,active=()=>current()&&run===request;
  sessions.setAttribute('aria-live','polite');
  sessions.replaceChildren(el('p','Loading sign-in sessions…','muted'));
  try{
   const value=await loadSessions();
   if(!active())return;
   if(!Array.isArray(value?.sessions))throw Error('Missing sessions');
   const data=value.sessions.filter(row=>row&&typeof row==='object').slice(0,20);
   if(!data.length){sessions.replaceChildren(el('p','No sign-in sessions to show.','muted'));return;}
   const list=el('ul','','student-overview-list');
   for(const item of data){
    const row=el('li'),device=ownLabel(deviceLabels,item.device),browser=ownLabel(browserLabels,item.browser);
    row.append(el('strong',[browser,device].filter(Boolean).join(' · ')||'Unknown device or browser'));
    if(item.current===true)row.append(el('p','Current session','student-overview-chip'));
    const start=formatTime(item.created_at),refresh=formatTime(item.last_refreshed_at);
    row.append(el('p',start?'Signed in: '+start:'Sign-in time unavailable','muted'),
     el('p',refresh?'Last session refresh: '+refresh:'No refresh recorded','muted'));
    list.append(row);
   }
   sessions.replaceChildren(el('p','Device labels are approximate. Session refresh shows when sign-in was renewed, not when this device last used Schools. Times use this device’s time zone.','muted'),list);
   if(value.has_more===true)sessions.append(el('p','Showing up to 20 sessions, with your current session first.','muted'));
  }catch{
   if(active()){
    sessions.replaceChildren(el('p','Could not load sign-in sessions.','note warn'));
    action(sessions,'Retry sign-in sessions',updateSessions,'Could not load sign-in sessions.');
   }
  }
 }
 pane.append(grid);root.replaceChildren(stylesheet,pane);
 return sessions?updateSessions():undefined;
}
