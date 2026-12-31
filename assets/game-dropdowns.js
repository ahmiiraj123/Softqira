/* Enhance the three existing game selects without changing the game code or state. */
(()=>{
 'use strict';
 // Register capture handlers before the game's own capture handler, which
 // intentionally consumes all keys while paused or in the missions menu.
 // Only keys originating in the enhanced listboxes are intercepted.
 const handlers=new WeakMap();
 function intercept(e){
  const host=e.target instanceof Element&&e.target.closest('.sq-game-dropdown'),handle=host&&handlers.get(host);
  if(!handle)return;e.stopImmediatePropagation();if(e.type==='keydown')handle(e)
 }
 window.addEventListener('keydown',intercept,true);window.addEventListener('keyup',intercept,true);
 function init(){
 if(document.body?.dataset.sqGame!=='city-driver')return;
 let opened=null;
 function closeOpen(restore=false){if(opened){opened.close(restore);opened=null}}
 for(const id of ['district','skyMode','distance']){
  const source=document.getElementById(id);
  if(!(source instanceof HTMLSelectElement)||source.multiple||source.dataset.sqGameMenu)continue;
  const label=Array.from(source.parentNode.childNodes).filter(n=>n.nodeType===3).map(n=>n.textContent.trim()).filter(Boolean).join(' ')||id;
  const host=document.createElement('span');host.className='sq-game-dropdown';
  const trigger=document.createElement('button');trigger.type='button';trigger.className='sq-game-dropdown-trigger';
  trigger.setAttribute('aria-haspopup','listbox');trigger.setAttribute('aria-expanded','false');trigger.setAttribute('aria-controls',id+'-sq-listbox');
  const menu=document.createElement('span');menu.className='sq-game-dropdown-menu';menu.id=id+'-sq-listbox';menu.hidden=true;menu.setAttribute('role','listbox');menu.setAttribute('aria-label',label);
  host.append(trigger,menu);source.after(host);source.dataset.sqGameMenu='';source.hidden=true;source.tabIndex=-1;
  const entries=[];
  function sync(){
   const opt=source.options[source.selectedIndex],text=opt?.textContent||'Choose';
   trigger.textContent=text;trigger.setAttribute('aria-label',label+': '+text);trigger.disabled=source.disabled;
   entries.forEach((item,index)=>{item.setAttribute('aria-selected',String(index===source.selectedIndex));item.disabled=source.options[index].disabled});
  }
  function choose(index){
   if(source.options[index].disabled)return;source.selectedIndex=index;
   source.dispatchEvent(new Event('input',{bubbles:true}));source.dispatchEvent(new Event('change',{bubbles:true}));sync();closeOpen(true)
  }
  Array.from(source.options).forEach((opt,index)=>{
   const option=document.createElement('button');option.type='button';option.className='sq-game-dropdown-option';option.textContent=opt.textContent;
   option.setAttribute('role','option');option.tabIndex=-1;
   option.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();choose(index)});menu.append(option);entries.push(option)
  });
  function open(){
   closeOpen();sync();menu.hidden=false;trigger.setAttribute('aria-expanded','true');opened=control;
   const button=trigger.getBoundingClientRect(),container=host.closest('dialog,#menu'),rect=container?.getBoundingClientRect();
   const bottom=Math.min(window.innerHeight,rect?.bottom??window.innerHeight);
   const top=Math.max(0,rect?.top??0);
   menu.dataset.up=String(bottom-button.bottom<menu.offsetHeight+10&&button.top-top>bottom-button.bottom);
   (entries[source.selectedIndex]||entries.find(e=>!e.disabled))?.focus({preventScroll:true})
  }
  function close(restore){menu.hidden=true;trigger.setAttribute('aria-expanded','false');if(restore)trigger.focus({preventScroll:true})}
  const control={host,close,sync};
  trigger.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();menu.hidden?open():closeOpen(true)});
  handlers.set(host,e=>{
   if(e.key==='Escape'){if(!menu.hidden){e.preventDefault();closeOpen(true)}return}
   if(e.key==='Tab'){if(!menu.hidden)closeOpen(true);return}
   if(menu.hidden){if(['ArrowDown','ArrowUp','Enter',' '].includes(e.key)){e.preventDefault();open()}return}
   let index=entries.indexOf(document.activeElement);
   if(['ArrowDown','ArrowUp','Home','End'].includes(e.key)){
    e.preventDefault();let direction=e.key==='ArrowUp'||e.key==='End'?-1:1;
    if(e.key==='Home')index=-1;else if(e.key==='End')index=entries.length;
    for(let n=0;n<entries.length;n++){index=(index+direction+entries.length)%entries.length;if(!entries[index].disabled){entries[index].focus({preventScroll:true});break}}
   }else if((e.key==='Enter'||e.key===' ')&&index>=0){e.preventDefault();choose(index)}
  });
  source.addEventListener('change',sync);source.addEventListener('input',sync);
  new MutationObserver(sync).observe(source,{attributes:true,attributeFilter:['disabled']});
  // Game settings are refreshed programmatically when the pause dialog opens.
  const dialog=host.closest('dialog');
  if(dialog)new MutationObserver(()=>{sync();if(!dialog.open&&opened===control)closeOpen()}).observe(dialog,{attributes:true,attributeFilter:['open']});
  sync()
 }
 document.addEventListener('pointerdown',e=>{if(opened&&!opened.host.contains(e.target))closeOpen()},true);
 window.addEventListener('resize',()=>closeOpen())
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init()
})();
