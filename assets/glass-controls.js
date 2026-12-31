/* Native form controls remain the source of truth. Only the picker surface is replaced. */
(() => {
  'use strict';
  const controls = new WeakMap();
  let active = null;
  let serial = 0;
  const element = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  };
  const optionDisabled = option => option.disabled || option.parentElement?.disabled;
  function enhance(select) {
    if (controls.has(select) || select.multiple || select.size > 1 || select.closest('[data-native-picker]')) return;
    const originalTabIndex = select.tabIndex;
    const shell = element('div', 'sq-glass-select');
    const trigger = element('button', 'sq-glass-select-trigger');
    trigger.type = 'button';
    trigger.tabIndex = originalTabIndex;
    trigger.setAttribute('role', 'combobox');
    trigger.setAttribute('aria-haspopup', 'listbox');
    trigger.setAttribute('aria-expanded', 'false');
    const label = element('span', 'sq-glass-select-value');
    const arrow = element('span', 'sq-glass-select-chevron');
    arrow.setAttribute('aria-hidden', 'true');
    trigger.append(label, arrow);
    const list = element('div', 'sq-glass-select-list');
    list.id = 'sq-glass-options-' + (++serial);
    list.setAttribute('role', 'listbox');
    list.hidden = true;
    trigger.setAttribute('aria-controls', list.id);
    const feedback = element('span', 'sq-glass-select-error');
    feedback.id = list.id + '-error';
    feedback.hidden = true;
    feedback.setAttribute('role', 'alert');
    shell.append(trigger, feedback);
    select.after(shell);
    select.classList.add('sq-glass-select-native');
    select.tabIndex = -1;
    select.setAttribute('aria-hidden', 'true');
    document.body.append(list); // positioned outside card/backdrop clipping
    let cursor = -1, timer, typed = '';
    const available = () => Array.from(select.options).map((option, index) => ({option,index})).filter(({option}) => !optionDisabled(option) && !option.hidden);
    function refresh() {
      const name = select.getAttribute('aria-label') || Array.from(select.labels || []).map(l => {const copy=l.cloneNode(true);copy.querySelectorAll('select,.sq-glass-select').forEach(node=>node.remove());return copy.textContent.trim();}).join(' ') || select.name || select.id || 'Choose an option';
      const labelled = select.getAttribute('aria-labelledby');
      if (labelled) trigger.setAttribute('aria-labelledby', labelled);
      else trigger.setAttribute('aria-label', name);
      list.setAttribute('aria-label', name);
      label.textContent = select.selectedOptions[0]?.label || 'Choose an option';
      trigger.disabled = select.matches(':disabled');
      trigger.setAttribute('aria-required', String(select.required));
      trigger.setAttribute('aria-invalid', String(!select.validity.valid && !feedback.hidden));
      if (select.validity.valid) feedback.hidden = true;
      if (!feedback.hidden) trigger.setAttribute('aria-describedby', feedback.id);
      else trigger.removeAttribute('aria-describedby');
      shell.hidden = select.hidden || getComputedStyle(select).display === 'none';
      if ((trigger.disabled || shell.hidden) && active?.select === select) close(false);
    }
    function draw() {
      list.replaceChildren();
      let group;
      Array.from(select.options).forEach((option,index) => {
        if (option.hidden) return;
        const parent = option.parentElement;
        if (parent?.tagName === 'OPTGROUP' && parent !== group) {
          const heading = element('div','sq-glass-select-group',parent.label);
          heading.setAttribute('role','presentation');list.append(heading);group=parent;
        } else if (parent?.tagName !== 'OPTGROUP') group=null;
        const item = element('div','sq-glass-select-option',option.label);
        item.id=list.id+'-'+index;
        item.dataset.index=index;
        item.setAttribute('role','option');
        item.setAttribute('aria-selected',String(index===select.selectedIndex));
        item.setAttribute('aria-disabled',String(!!optionDisabled(option)));
        list.append(item);
      });
    }
    function position() {
      const rect = trigger.getBoundingClientRect();
      const max = Math.min(320, Math.max(110, innerHeight - 24));
      const below = innerHeight - rect.bottom - 10, above = rect.top - 10;
      const flip = below < Math.min(max, list.scrollHeight + 8) && above > below;
      const width = Math.min(Math.max(rect.width, 160), innerWidth - 20);
      Object.assign(list.style,{width:width+'px', left:Math.max(10,Math.min(rect.left,innerWidth-width-10))+'px',maxHeight:Math.max(76,Math.min(max,flip?above:below))+'px',top:'auto',bottom:'auto'});
      if (flip) list.style.bottom=(innerHeight-rect.top+6)+'px';
      else list.style.top=(rect.bottom+6)+'px';
    }
    function highlight(index) {
      cursor=index;
      for(const item of list.querySelectorAll('[role=option]')) item.classList.toggle('sq-glass-option-active',Number(item.dataset.index)===index);
      const item = document.getElementById(list.id+'-'+index);
      if(item){trigger.setAttribute('aria-activedescendant',item.id);item.scrollIntoView({block:'nearest'});}
      else trigger.removeAttribute('aria-activedescendant');
    }
    function open() {
      if(trigger.disabled) return;
      if(active && active.select!==select) active.close(false);
      refresh();draw();list.hidden=false;
      trigger.setAttribute('aria-expanded','true');
      active={select,shell,list,close,position};
      position();highlight(available().some(x=>x.index===select.selectedIndex)?select.selectedIndex:(available()[0]?.index??-1));
      trigger.focus({preventScroll:true});
    }
    function close(focus=true) {
      list.hidden=true;trigger.setAttribute('aria-expanded','false');
      trigger.removeAttribute('aria-activedescendant');typed='';
      if(active?.select===select)active=null;
      if(focus && trigger.isConnected)trigger.focus({preventScroll:true});
    }
    function choose(index) {
      const option=select.options[index];
      if(!option||optionDisabled(option)||option.hidden)return;
      const changed = select.selectedIndex!==index;
      select.selectedIndex=index;
      if(changed){select.dispatchEvent(new Event('input',{bubbles:true}));select.dispatchEvent(new Event('change',{bubbles:true}));}
      refresh();close();
    }
    trigger.addEventListener('click',()=>list.hidden?open():close());
    list.addEventListener('click',event=>{const option=event.target.closest('[data-index]');if(option)choose(Number(option.dataset.index));});
    trigger.addEventListener('keydown',event=>{
      const items=available(),index=items.findIndex(x=>x.index===cursor);
      if(['ArrowDown','ArrowUp','Home','End'].includes(event.key)){
        event.preventDefault();if(list.hidden)open();
        else if(items.length){const next=event.key==='Home'?0:event.key==='End'?items.length-1:Math.max(0,Math.min(items.length-1,index+(event.key==='ArrowUp'?-1:1)));highlight(items[next].index);}
      }else if(event.key==='Escape'&&!list.hidden){event.preventDefault();event.stopPropagation();close();}
      else if((event.key==='Enter'||event.key===' ')&&!list.hidden){event.preventDefault();choose(cursor);}
      else if(event.key==='Tab'&&!list.hidden){close(false);}
      else if(event.key.length===1&&!event.ctrlKey&&!event.altKey&&!event.metaKey&&event.key!==' '){
        event.preventDefault();if(list.hidden)open();clearTimeout(timer);
        typed+=event.key.toLocaleLowerCase();
        timer=setTimeout(()=>typed='',650);
        const match=items.find(x=>x.option.label.toLocaleLowerCase().startsWith(typed));if(match)highlight(match.index);
      }
    });
    select.addEventListener('input',refresh);select.addEventListener('change',refresh);
    select.addEventListener('invalid',event=>{
      event.preventDefault();feedback.textContent=select.validationMessage;feedback.hidden=false;refresh();trigger.focus();
    });
    select.addEventListener('focus',()=>trigger.focus({preventScroll:true}));
    const observer=new MutationObserver(()=>{refresh();if(!list.hidden){draw();position();highlight(select.selectedIndex);}});
    observer.observe(select,{attributes:true,childList:true,subtree:true,characterData:true,attributeFilter:['label','value','selected','disabled','required','hidden','style','class','aria-label','aria-labelledby']});
    select.form?.addEventListener('reset',()=>setTimeout(refresh,0));
    // Reflect programmatic changes immediately without replacing the form control.
    for(const key of ['value','selectedIndex']){const descriptor=Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,key);if(descriptor?.get&&descriptor.set&&!Object.hasOwn(select,key))Object.defineProperty(select,key,{configurable:true,get(){return descriptor.get.call(this);},set(value){descriptor.set.call(this,value);refresh();}});}
    controls.set(select,{refresh,destroy(){observer.disconnect();list.remove();shell.remove();}});
    refresh();
  }
  const controlSelector='select,input[type="color"]';
  function enhanceColor(input) {
    if(controls.has(input)||input.closest('[data-native-picker]'))return;
    const tabIndex=input.tabIndex;
    const trigger=element('button','sq-glass-color-trigger');
    trigger.type='button';trigger.tabIndex=tabIndex;
    trigger.setAttribute('aria-haspopup','dialog');
    const swatch=element('span','sq-glass-color-swatch');
    swatch.setAttribute('aria-hidden','true');trigger.append(swatch);
    const name=()=>input.getAttribute('aria-label')||Array.from(input.labels||[]).map(l=>{const copy=l.cloneNode(true);copy.querySelectorAll('input,button,.qr-color').forEach(x=>x.remove());return copy.textContent.trim();}).join(' ')||'Color';
    let dialog=null;
    input.after(trigger);input.classList.add('sq-glass-select-native');input.tabIndex=-1;input.setAttribute('aria-hidden','true');
    const externalLabel=input.parentElement?.querySelector('span[id]');
    if(externalLabel?.id)trigger.setAttribute('aria-describedby',externalLabel.id);
    function refresh(){
      swatch.style.backgroundColor=input.value;
      trigger.setAttribute('aria-label',name()+': '+input.value.toUpperCase());
      trigger.title='Choose '+name().toLowerCase();
      trigger.disabled=input.matches(':disabled');
      trigger.hidden=input.hidden||getComputedStyle(input).display==='none';
      if((trigger.disabled||trigger.hidden)&&dialog?.open)dialog.close();
    }
    function open(){
      if(trigger.disabled||dialog)return;
      if(active)active.close(false);
      dialog=element('dialog','sq-glass-color-dialog');
      const title=element('h2','',name());
      title.id='sq-color-heading-'+(++serial);
      dialog.setAttribute('aria-labelledby',title.id);
      const header=element('div','sq-glass-color-heading');
      const closeButton=element('button','sq-glass-color-close','×');closeButton.type='button';closeButton.setAttribute('aria-label','Close color picker');
      header.append(title,closeButton);dialog.append(header);
      const display=element('div','sq-glass-color-current');
      const preview=element('span','sq-glass-color-preview');
      preview.setAttribute('aria-hidden','true');
      const label=element('label','sq-glass-color-hex-label','Hex color');
      const hex=element('input','sq-glass-color-hex');hex.type='text';hex.maxLength=7;hex.placeholder='#112233';hex.autocomplete='off';hex.spellcheck=false;hex.setAttribute('autocapitalize','characters');label.append(hex);display.append(preview,label);
      const palette=element('div','sq-glass-color-palette');palette.setAttribute('role','group');palette.setAttribute('aria-label','Preset colors');
      const error=element('p','sq-glass-color-error');error.setAttribute('aria-live','polite');error.hidden=true;
      const apply=element('button','sq-glass-alert-ok','Apply color');apply.type='button';
      const presets=['#111827','#000000','#334155','#14532d','#075985','#3730a3','#7f1d1d','#9a3412','#ffffff','#f8fafc','#dbeafe','#dcfce7','#fef3c7','#fce7f3','#ede9fe','#e2e8f0'];
      const options=[];
      const parse=()=>{const value=hex.value.trim().replace(/^#/,'');return /^[a-fA-F0-9]{6}$/.test(value)?'#'+value.toLowerCase():null};
      function update(value){
        if(value)hex.value=value.toUpperCase();
        const valid=parse();
        if(valid)preview.style.backgroundColor=valid;
        hex.setAttribute('aria-invalid',String(!valid));
        error.hidden=!!valid;error.textContent=valid?'':'Enter six hexadecimal digits, for example #336699.';
        apply.disabled=!valid;
        for(const option of options)option.setAttribute('aria-pressed',String(option.dataset.color===valid));
      }
      for(const color of presets){
        const option=element('button','sq-glass-color-preset');option.type='button';option.dataset.color=color;option.style.backgroundColor=color;option.setAttribute('aria-label',color.toUpperCase());option.onclick=()=>update(color);options.push(option);palette.append(option);
      }
      const commit=()=>{
        const valid=parse();if(!valid)return;
        const changed=input.value!==valid;
        input.value=valid;
        if(changed){input.dispatchEvent(new Event('input',{bubbles:true}));input.dispatchEvent(new Event('change',{bubbles:true}));}
        refresh();dialog.close();
      };
      closeButton.onclick=()=>dialog.close();
      apply.onclick=commit;hex.addEventListener('input',()=>update());hex.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();commit();}});
      dialog.append(display,palette,error,apply);
      dialog.addEventListener('close',()=>{dialog.remove();dialog=null;trigger.focus({preventScroll:true});},{once:true});
      document.body.append(dialog);dialog.showModal();update(input.value);closeButton.focus({preventScroll:true});
    }
    trigger.addEventListener('click',open);
    // Clicking the original associated label must not invoke a device colour chooser.
    input.addEventListener('click',event=>{event.preventDefault();open();});
    input.addEventListener('focus',()=>trigger.focus({preventScroll:true}));
    input.addEventListener('input',refresh);input.addEventListener('change',refresh);
    const observer=new MutationObserver(refresh);observer.observe(input,{attributes:true,attributeFilter:['value','disabled','hidden','style','class','aria-label']});
    input.form?.addEventListener('reset',()=>setTimeout(refresh,0));
    const descriptor=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value');
    if(descriptor?.get&&descriptor.set&&!Object.hasOwn(input,'value'))Object.defineProperty(input,'value',{configurable:true,get(){return descriptor.get.call(this);},set(value){descriptor.set.call(this,value);refresh();}});
    controls.set(input,{refresh,destroy(){observer.disconnect();dialog?.remove();dialog=null;trigger.remove();}});
    refresh();
  }
  function scan(root=document) {
    const bind=node=>node.matches('select')?enhance(node):enhanceColor(node);
    if(root.matches?.(controlSelector))bind(root);
    root.querySelectorAll?.(controlSelector).forEach(bind);
  }
  function attach(){
    scan();
    new MutationObserver(records=>{
      for(const record of records)for(const node of record.addedNodes)if(node.nodeType===1)scan(node);
      for(const record of records)for(const removed of record.removedNodes)if(removed.nodeType===1){
        const candidates=removed.matches(controlSelector)?[removed]:Array.from(removed.querySelectorAll(controlSelector));
        for(const select of candidates)if(!select.isConnected&&controls.has(select)){if(active?.select===select)active.close(false);controls.get(select).destroy();controls.delete(select);}
      }
    }).observe(document.body,{childList:true,subtree:true});
    // Existing scripts may use .value/selectedIndex directly; synchronize before each interaction.
    document.addEventListener('pointerdown',event=>{
      if(active&&!active.shell.contains(event.target)&&!active.list.contains(event.target))active.close(false);
      document.querySelectorAll('.sq-glass-select-native').forEach(select=>controls.get(select)?.refresh());
    },true);
    window.addEventListener('resize',()=>active?.position(),{passive:true});
    document.addEventListener('scroll',event=>{if(active&&!active.list.contains(event.target))active.position();},{capture:true,passive:true});
  }
  function alert(message,title='Softqira') {
    return new Promise(resolve=>{
      const previously=document.activeElement;
      const dialog=element('dialog','sq-glass-alert');
      dialog.setAttribute('aria-label',title);
      dialog.append(element('h2','',title),element('p','',String(message||'Please try again.')));
      const okay=element('button','sq-glass-alert-ok','OK');
      okay.type='button';dialog.append(okay);document.body.append(dialog);
      dialog.addEventListener('close',()=>{dialog.remove();previously?.focus?.({preventScroll:true});resolve();},{once:true});
      okay.addEventListener('click',()=>dialog.close());
      dialog.showModal();okay.focus();
    });
  }
  window.SoftqiraGlass={alert,refresh(select){controls.get(select)?.refresh();}};
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',attach,{once:true});
  else attach();
})();
