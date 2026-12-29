const uuid=value=>typeof value==='string'&&/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value);
const time=new Intl.DateTimeFormat(undefined,{dateStyle:'medium',timeStyle:'short'});
const pageSize=25;

export async function mountClassAnnouncements(root,{call,canPost=false,current=()=>true,errorText}={}){
 if(!current())return;
 const doc=root.ownerDocument;
 const el=(tag,copy,cls)=>{const n=doc.createElement(tag);if(copy!=null)n.textContent=copy;if(cls)n.className=cls;return n;};
 const button=(label,act,cls='quiet')=>{const b=el('button',label,cls);b.type='button';b.addEventListener('click',act);return b;};
 const field=(name,control)=>{const label=el('label',name);label.append(control);return label;};
 const status=(copy='')=>{const n=el('p',copy,'muted');n.setAttribute('role','status');return n;};
 const formatError=(e,fallback)=>typeof errorText==='function'?errorText(e)||fallback:fallback;
 const mayPost=()=>typeof canPost==='function'?canPost()===true:canPost===true;
 const area=el('section',null,'card stack');
 const intro=el('header');intro.append(el('p','For linked classes','eyebrow'),el('h2','Class announcements'),
  el('p','Teacher messages for individual classes, separate from official school announcements.','muted'));
 const composer=el('div'),updates=el('div',null,'stack'),feedback=status();
 area.append(intro,composer,updates,feedback);root.replaceChildren(area);
 let loading=false,pendingRefresh=false,postBusy=false,offset=0;
 const cards=el('div',null,'stack'),pager=el('div',null,'row');
 updates.append(cards,pager);
 function card(row){
  const panel=el('article',null,'card stack'),head=el('header',null,'row');
  head.append(el('span','Class announcement','badge'),el('span',[row.class_name,row.branch_name].filter(Boolean).join(' · '),'muted'));
  const message=el('p',row.body);message.style.whiteSpace='pre-wrap';message.style.overflowWrap='anywhere';
  const when=Date.parse(row.published_at);
  panel.append(head,el('h3',row.title),message);
  if(Number.isFinite(when)){const stamp=el('time',time.format(new Date(when)),'muted');stamp.dateTime=row.published_at;panel.append(stamp);}
  return panel;
 }
 async function load(reset=false){
  if(!current())return;
  if(loading){pendingRefresh ||= reset;return;}
  loading=true;if(reset){offset=0;cards.replaceChildren();}pager.replaceChildren();
  const wait=status('Loading class announcements…');pager.append(wait);
  try{
   const rows=await call('list',{limit:pageSize+1,offset});
   if(!current())return;
   if(!Array.isArray(rows))throw Error();
   const shown=rows.slice(0,pageSize);
   if(reset&&!shown.length)cards.append(el('p','No class announcements for this account and view.','muted'));
   for(const row of shown)cards.append(card(row));
   offset+=shown.length;pager.replaceChildren();
   if(rows.length>pageSize)pager.append(button('Show older class announcements',()=>load()));
  }catch(e){if(current()){wait.textContent=formatError(e,'Could not load class announcements.');pager.append(button('Retry class announcements',()=>load(reset)));}}
  finally{loading=false;if(current()&&pendingRefresh){pendingRefresh=false;void load(true);}}
 }
 async function mountComposer(){
  if(!current()||!mayPost())return;
  const wait=status('Loading your linked classes…');composer.replaceChildren(wait);
  try{
   const classes=await call('classes',{});
   if(!current()||!mayPost())return;
   if(!Array.isArray(classes))throw Error();
   const options=new Map(classes.filter(x=>uuid(x?.class_id)).map(x=>[x.class_id,x]));
   if(!options.size){wait.textContent='No classes are currently linked to you in this view.';return;}
   const form=el('form',null,'card stack'),destination=el('select'),title=el('input'),body=el('textarea');
   form.append(el('h3','Post to one class'),el('p','Only students in that class and authorized school staff can see this message. No email or text is sent.','muted'));
   destination.required=true;title.type='text';title.required=true;title.maxLength=120;
   body.required=true;body.maxLength=1000;body.rows=4;body.style.width='100%';
   const placeholder=el('option','Choose one linked class');placeholder.value='';destination.append(placeholder);
   for(const row of options.values()){const o=el('option',[row.class_name,row.branch_name].filter(Boolean).join(' · '));o.value=row.class_id;destination.append(o);}
   destination.value='';
   const post=el('button','Post class announcement','action');post.type='submit';
   form.append(field('Class',destination),field('Title',title),field('Message',body),post);
   form.addEventListener('submit',async e=>{
    e.preventDefault();
    if(!current()||!mayPost()||postBusy)return;
    const class_id=destination.value,heading=title.value.trim(),message=body.value.trim();
    if(!options.has(class_id)){feedback.textContent='Choose a linked class.';destination.focus();return;}
    if(!heading||heading.length>120||!message||message.length>1000){feedback.textContent='Enter a title and message within the length limits.';return;}
    postBusy=true;post.disabled=true;feedback.textContent='Posting class announcement…';
    try{
     const saved=await call('post',{class_id,title:heading,body:message});
     if(!current())return;
     if(!uuid(saved?.id))throw Error();
     title.value='';body.value='';feedback.textContent='Class announcement posted.';
     await load(true);
    }catch(err){if(current())feedback.textContent=formatError(err,'Could not post to this class. Your message is still here.');}
    finally{postBusy=false;if(current())post.disabled=false;}
   });
   composer.replaceChildren(form);
  }catch(e){if(current()){wait.textContent=formatError(e,'Could not load linked classes.');composer.append(button('Retry linked classes',mountComposer));}}
 }
 await Promise.all([load(true),mountComposer()]);
}
