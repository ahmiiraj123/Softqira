const options=Object.freeze({
 library:'Library',transport:'Transport',inventory:'Inventory',visitors:'Visitors',canteen:'Canteen',hostel:'Hostel'
});
const links=Object.freeze([
 ['School access','First owner, enabled features and existing staff access.'],
 ['Membership plans','View plans and manage this school’s membership.'],
 ['Requests','Review this school’s membership requests.'],
 ['Audit history','Review school management events.'],
 ['Platform schools','Return to the school directory.']
]);
const statusLabel=Object.freeze({active:'Active',pending:'Pending',suspended:'Suspended'});
const validId=value=>typeof value==='string'&&/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value);

export async function mountPlatformSchoolControls(root,{school,active=()=>true,read,go=()=>{},errorText}={}){
 if(!active())return;
 const el=(tag,text,cls)=>{const n=root.ownerDocument.createElement(tag);if(text!=null)n.textContent=String(text);if(cls)n.className=cls;return n;};
 const stat=(label,value)=>{const card=el('article',null,'platform-metric');card.append(el('strong',value),el('span',label));return card;};
 const jump=(target)=>{const button=el('button',target,'quiet');button.type='button';button.addEventListener('click',()=>{if(active())go(target);});return button;};
 const note=(message,problem=false)=>{const n=el('p',message,problem?'note warn':'muted');n.setAttribute('role',problem?'alert':'status');return n;};
 if(!validId(school?.id)){
  root.replaceChildren(note('Choose a school in the header to view its settings and access readiness.'),jump('Platform schools'));
  return;
 }
 let request=0;
 const load=async()=>{
  if(!active())return;
  const step=++request,filed=()=>active()&&request===step;
  root.replaceChildren(note('Loading school controls…'));
  try{
   const data=await read();
   if(!filed())return;
   const goodCount=value=>Number.isSafeInteger(value)&&value>=0;
   if(data?.school_id!==school.id||!Object.hasOwn(statusLabel,data.status)||typeof data.name!=='string'||
     typeof data.slug!=='string'||!goodCount(data.branch_count)||!Array.isArray(data.branches)||
     !Object.keys(options).every(k=>typeof data.features?.[k]==='boolean')||
     !['owner_count','confirmed_owner_count','active_staff_count','pending_requests'].every(k=>goodCount(data.access?.[k]))||
     !['active_plan','workspace_entitled','plan_required'].every(k=>typeof data.access?.[k]==='boolean'))throw Error('Invalid school summary');
   const {access}=data;
   const hero=el('header',null,'platform-banner'),headline=el('div');
   headline.append(el('div','Selected school','eyebrow'),el('h2',data.name),el('p',data.slug+' · '+statusLabel[data.status]));
   hero.append(headline,jump('Platform schools'));
   const route=el('section',null,'overview-panel');
   route.append(el('h3','Workspace readiness'));
   const cards=el('div',null,'platform-metrics');
   cards.append(stat('Confirmed active owners',access.confirmed_owner_count+' / '+access.owner_count),
    stat('Active staff (including owners)',access.active_staff_count),stat('Branches',data.branch_count),
    stat('Pending membership requests',access.pending_requests));route.append(cards);
   route.append(el('p',(access.active_plan?'Active plan':'No active plan')+' · '+(access.plan_required?'Membership requirement enabled':'Membership requirement off')),
    el('p',data.status!=='active'?'School workspace unavailable while '+statusLabel[data.status].toLowerCase()+'.':
     access.workspace_entitled?'School workspace is open to eligible school members.':'School workspace is waiting for membership.'));
   if(!access.confirmed_owner_count)route.append(el('p','No active owner has a confirmed, enabled account. Open School access to review setup.','note'));
   const features=el('section',null,'overview-panel');features.append(el('h3','Optional modules'));
   const featureList=el('ul');for(const [key,name] of Object.entries(options))featureList.append(el('li',name+' · '+(data.features[key]?'Enabled':'Disabled')));
   features.append(featureList);
   const branches=el('section',null,'overview-panel');branches.append(el('h3','Branches'));
   const names=el('ul');for(const branch of data.branches.slice(0,50))if(typeof branch?.name==='string')names.append(el('li',branch.name));
   if(data.branch_count>50)branches.append(el('p','Showing the first 50 of '+data.branch_count+' branches.','muted'));
   branches.append(data.branch_count?names:el('p','No branches configured.','muted'));
   const manage=el('section',null,'overview-panel');manage.append(el('h3','Existing management tools'));
   const actions=el('ul');for(const [target,description] of links.slice(0,4)){const item=el('li');item.append(jump(target),el('p',description,'muted'));actions.append(item);}
   manage.append(actions);
   root.replaceChildren(hero,route,features,branches,manage);
  }catch(error){
   if(!filed())return;
   const retry=el('button','Retry','quiet');retry.type='button';retry.addEventListener('click',()=>void load());
   const detail=typeof errorText==='function'?errorText(error):'';
   root.replaceChildren(note('Could not load school controls.'+(detail?' '+detail:''),true),retry);
  }
 };
 await load();
}
