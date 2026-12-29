export const publicSitePages=['home','about','branches','admissions','jobs','contact'];
export const publicSitePresets=['sage','navy','indigo','stone'];
export const publicSiteSections={
 home:['welcome','highlights'],about:['mission','values'],branches:['overview','visits'],
 admissions:['steps','requirements'],jobs:['working_here','application_process'],contact:['enquiries','visiting']
};
const label=x=>x.charAt(0).toUpperCase()+x.slice(1).replaceAll('_',' ');
function make(parent,tag,text,className){
 const el=parent.ownerDocument.createElement(tag);if(text!==undefined)el.textContent=text;
 if(className)el.className=className;parent.append(el);return el;
}
export function publicSitePageInput(page,{title='',content='',preset='',sections={}}={}){
 const keys=publicSiteSections[page];
 if(!Array.isArray(keys)||!publicSitePresets.includes(preset)||typeof title!=='string'||typeof content!=='string')return null;
 title=title.trim();content=content.trim();
 const bad=t=>/[<>\u0000-\u0009\u000b\u000c\u000e-\u001f\u007f]/.test(t);
 if(!title||title.length>100||bad(title)||/[\r\n]/.test(title)||content.length>2000||bad(content))return null;
 const parts=[];
 for(const key of keys){
  const value=sections[key]??'';
  if(typeof value!=='string'||value.length>1000||bad(value))return null;
  if(value.trim())parts.push({key,text:value.trim()});
 }
 return {title,content,preset,sections:parts};
}
export function ownerPublicWebsiteDestination(state){
 const slug=state?.slug;
 if(typeof slug!=='string'||slug.length>80||!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug))return null;
 if(state.enabled===true&&state.published?.home&&typeof state.published.home==='object')
  return {href:'/school/'+slug,legacy:false};
 // Dawn already has its separately published public homepage. Do not activate the editable template.
 return slug==='dsc'?{href:'/dawn-science-school',legacy:true}:null;
}
export async function mountPublicSiteSettings(root,{current=()=>true,call}){
 if(!current())return;
 const doc=root.ownerDocument;
 if(!doc.querySelector('link[data-school-public-site-settings-css]')){
  const css=doc.createElement('link');css.rel='stylesheet';css.href='./school-public-site-settings.css?v=1';css.dataset.schoolPublicSiteSettingsCss='';doc.head.append(css);
 }
 root.replaceChildren();
 const panel=make(root,'section',undefined,'public-site-settings');
 make(panel,'h2','Public website settings');
 make(panel,'p','Edit only the six fixed pages. Saving a draft will not change the live website.');
 const status=make(panel,'p','Loading website settings…');status.setAttribute('role','status');
 const body=make(panel,'div');
 let state,page='home',busy=false;
 const blocks=(parent,copy,fn)=>{
  const button=make(parent,'button',copy,'quiet');button.type='button';
  button.addEventListener('click',fn);return button;
 };
 async function request(action,values={}){
  if(busy||!current())return;
  busy=true;const buttons=[...body.querySelectorAll('button')];
  for(const b of buttons)b.disabled=true;
  try{
   const result=await call({p_action:action,p_revision:state.revision,...values});
   if(!current())return;
   state=result;draw();
   status.textContent={save:'Draft saved. The public page was not changed.',publish:'Published '+label(page)+'.',enable:'Public website enabled.',disable:'Public website disabled.'}[action];
  }catch(e){if(current())status.textContent=e?.serverMessage||'Could not save website settings. Reload and try again.';}
  finally{busy=false;for(const b of buttons)b.disabled=false;}
 }
 function draw(){
  body.replaceChildren();
  const summary=make(body,'section',undefined,'public-site-settings-card');
  make(summary,'h3',state.enabled?'Website enabled':'Website disabled');
  make(summary,'p','School website slug: '+state.slug);
  const published=publicSitePages.filter(p=>state.published?.[p]);
  make(summary,'p',published.length+' of 6 pages published. All six must be published before enabling the website.');
  const site=ownerPublicWebsiteDestination(state);
  const controls=make(summary,'div',undefined,'row');
  if(site){
   const open=make(controls,'a','Go to website','action');
   open.href=site.href;open.target='_blank';open.rel='noopener noreferrer';
   open.setAttribute('aria-label','Go to website (opens in a new tab)');
  }else{
   const unavailable=make(controls,'button','Go to website','quiet');unavailable.type='button';unavailable.disabled=true;
  }
  const toggle=blocks(controls,state.enabled?'Disable public website':'Enable public website',()=>void request(state.enabled?'disable':'enable'));
  if(site?.legacy)make(summary,'p','Opens Dawn’s current public website. The editable website above is not active yet.','muted');
  else if(!site)make(summary,'p','Publish and enable the website before opening its public link.','muted');
  toggle.disabled=!state.enabled&&published.length<6;
  const tabs=make(body,'nav',undefined,'public-site-settings-tabs');tabs.setAttribute('aria-label','Website pages');
  for(const p of publicSitePages){
   const b=blocks(tabs,label(p),()=>{if(!busy){page=p;status.textContent='';draw();}});
   if(p===page)b.setAttribute('aria-current','page');
  }
  const d=state.draft[page], live=state.published?.[page];
  const card=make(body,'section',undefined,'public-site-settings-card');
  make(card,'h3',label(page)+' draft');
  make(card,'p',live?'This page has a published version. Only Publish changes it.':'This page has not been published.');
  const form=make(card,'form');
  const field=(name,tag,value,limit)=>{
   const n=make(make(form,'label',name),tag);n.value=value??'';n.maxLength=limit;if(tag==='textarea')n.rows=4;return n;
  };
  const title=field('Page title','input',d.title,100);title.required=true;
  const content=field('Page text','textarea',d.content,2000);
  const preset=make(make(form,'label','Color preset'),'select');
  for(const p of publicSitePresets)make(preset,'option',label(p)).value=p;
  preset.value=d.preset;
  const fields=Object.fromEntries(publicSiteSections[page].map(key=>[key,field(label(key)+' (optional)','textarea',d.sections.find(s=>s.key===key)?.text,1000)]));
  const read=()=>publicSitePageInput(page,{title:title.value,content:content.value,preset:preset.value,
   sections:Object.fromEntries(Object.entries(fields).map(([k,n])=>[k,n.value]))});
  const actions=make(form,'div',undefined,'public-site-settings-actions');
  const submit=make(actions,'button','Save draft','action');submit.type='submit';
  let publish;
  const preview=make(card,'section',undefined,'public-site-settings-preview');preview.hidden=true;
  blocks(actions,'Preview draft',()=>{
   if(busy)return;
   const values=read();if(!values){status.textContent='Enter a title and plain text using the allowed fields.';return;}
   preview.replaceChildren();preview.hidden=false;preview.dataset.sitePreset=values.preset;
   make(preview,'p','Draft preview (not public)');make(preview,'h3',values.title);make(preview,'p',values.content);
   for(const section of values.sections){make(preview,'h4',label(section.key));make(preview,'p',section.text);}
   preview.tabIndex=-1;preview.focus?.();
  });
  publish=blocks(actions,'Publish saved '+label(page)+' page',()=>{
   if(busy||publish.disabled)return;
   const confirm=make(card,'section',undefined,'public-site-settings-confirm');
   publish.disabled=true;
   make(confirm,'p','Publish this saved page now? Other pages will not change.');
   blocks(confirm,'Cancel',()=>{confirm.remove();publish.disabled=false;});
   blocks(confirm,'Publish page',()=>void request('publish',{p_page:page}));
  });
  const dirty=()=>{publish.disabled=JSON.stringify(read())!==JSON.stringify({title:d.title,content:d.content,preset:d.preset,sections:d.sections});};
  form.addEventListener('input',dirty);form.addEventListener('change',dirty);
  form.addEventListener('submit',e=>{
   e.preventDefault();if(busy)return;
   const values=read();if(!values){status.textContent='Enter a title and plain text using the allowed fields.';return;}
   void request('save',{p_page:page,p_input:values});
  });
 }
 try{
  state=await call({p_action:'read'});if(!current())return;
  draw();status.textContent='';
 }catch{if(current())status.textContent='Could not load public website settings.';}
}
