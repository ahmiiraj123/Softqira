const tags={bold:'strong',italic:'em',underline:'u'};
const blockNames={paragraph:'Paragraph',heading:'Heading',bullet:'Bullet',number:'Numbered',table:'Table',bar:'Bar graph',line:'Line graph'};
const emptyBlock=kind=>({kind,text:'',bold:false,italic:false,underline:false,marks:[],cells:kind==='table'?[['',''],['','']]:[],points:kind==='bar'||kind==='line'?[{label:'',value:''}]:[]});
export function toggleManualMark(block,style,start,end){
 if(!Object.hasOwn(tags,style)||!Number.isInteger(start)||!Number.isInteger(end)||start<0||end>block.text.length||start>=end)return false;
 const marks=block.marks??(block.marks=[]), relevant=marks.filter(m=>m.style===style);
 const events=[start,end,...relevant.flatMap(m=>[m.start,m.end])].sort((a,b)=>a-b);
 const at=(i)=>block[style]===true||relevant.some(m=>m.start<=i&&i<m.end);
 const on=events.some((x,i)=>x>=start&&x<end&&events[i+1]>x&&!at(x));
 if(block[style]===true){events.push(0,block.text.length);events.sort((a,b)=>a-b);}
 const out=marks.filter(m=>m.style!==style);
 let range=null;
 for(let i=0;i+1<events.length;i++){
  const a=events[i],b=events[i+1];if(a===b)continue;
  const enabled=a>=start&&a<end?on:at(a);
  if(enabled){if(range?.end===a)range.end=b;else{range={start:a,end:b,style};out.push(range);}}
 }
 if(out.length>120)return false;
 block[style]=false;block.marks=out;return true;
}
export function adjustManualText(block,text){
 text=String(text).slice(0,4000);
 const old=block.text;
 let from=0,tail=0;
 while(from<Math.min(old.length,text.length)&&old[from]===text[from])from++;
 while(tail<Math.min(old.length-from,text.length-from)&&old[old.length-1-tail]===text[text.length-1-tail])tail++;
 const oldEnd=old.length-tail,newEnd=text.length-tail,delta=newEnd-oldEnd;
 const pos=(i,isEnd)=>i<from||(i===from&&(isEnd||from===oldEnd))?i:i>=oldEnd?i+delta:(isEnd?newEnd:from);
 block.marks=(block.marks||[]).map(m=>({...m,start:pos(m.start,false),end:pos(m.end,true)})).filter(m=>m.end>m.start);
 block.text=text;
}
export function mountManualPaperEditor(root,{model,schoolName='',subjectName='',timeZone='',onChange=()=>{},renderGraph}){
 const doc=root.ownerDocument;
 if(!doc.querySelector('link[data-manual-paper-style]')){
  const css=doc.createElement('link');css.rel='stylesheet';css.href='./school-paper-manual-editor.css?v=1';css.setAttribute('data-manual-paper-style','');doc.head.append(css);
 }
 const e=(tag,text='',cls='')=>{const n=doc.createElement(tag);n.textContent=text;if(cls)n.className=cls;return n;};
 const b=(label,act)=>{const n=e('button',label,'quiet');n.type='button';n.addEventListener('click',act);return n;};
 const toolbar=e('div','','manual-paper-toolbar'),notice=e('p','','muted manual-paper-notice'),sheet=e('article','','paper-a4 manual-paper-sheet'),content=e('div','','manual-paper-content');
 notice.setAttribute('role','status');toolbar.setAttribute('role','group');toolbar.setAttribute('aria-label','Paper formatting and content');
 const pageHeader=e('header','','paper-sheet-header');
 pageHeader.append(e('p',schoolName,'paper-school-name'),e('h1',model.title||'Examination paper'),e('p',[subjectName,model.date,model.start&&model.end?model.start+'–'+model.end:'',timeZone].filter(Boolean).join(' · '),'paper-sheet-meta'));
 sheet.append(pageHeader);if(model.instructions)sheet.append(e('p',model.instructions,'paper-instructions'));sheet.append(content);
 const insert=e('select');insert.setAttribute('aria-label','Content type');
 for(const [key,label] of Object.entries(blockNames)){const o=e('option',label);o.value=key;insert.append(o);}
 insert.value='paragraph';
 let current=-1,selected=null;
 if(!model.blocks.length)model.blocks.push(emptyBlock('paragraph'));
 const formatGroup=e('div','','row'),insertGroup=e('div','','row'),moveGroup=e('div','','row');
 const select=(idx,field)=>{current=idx;for(const n of content.children)n.classList.toggle('is-selected',Number(n.dataset.paperIndex)===idx);if(selected?.field!==field)selected=null;};
 function modelSelection(field){
  const sel=doc.getSelection();if(!sel?.rangeCount)return null;
  const range=sel.getRangeAt(0);
  if(!field.contains(range.startContainer)||!field.contains(range.endContainer))return null;
  const offset=(node,at)=>{const prefix=doc.createRange();prefix.selectNodeContents(field);prefix.setEnd(node,at);return prefix.toString().length;};
  return {field,start:offset(range.startContainer,range.startOffset),end:offset(range.endContainer,range.endOffset)};
 }
 function safeField(tag,label,onInput,max){
  const field=e(tag,'','manual-editable');field.setAttribute('contenteditable','plaintext-only');field.setAttribute('role','textbox');field.setAttribute('aria-multiline','true');field.setAttribute('aria-label',label);
  field.addEventListener('input',()=>{const text=field.innerText??field.textContent;if(text.length>max)field.textContent=text.slice(0,max);onInput(text.slice(0,max));onChange();});
  field.addEventListener('drop',event=>event.preventDefault());
  const insertPlain=data=>{
   const sel=doc.getSelection();if(!sel?.rangeCount||!field.contains(sel.getRangeAt(0).commonAncestorContainer))return;
   const r=sel.getRangeAt(0);r.deleteContents();const text=doc.createTextNode(data.slice(0,max));r.insertNode(text);r.setStartAfter(text);r.collapse(true);sel.removeAllRanges();sel.addRange(r);
   const next=field.innerText??field.textContent;
   if(next.length>max)field.textContent=next.slice(0,max);
   onInput(next.slice(0,max));onChange();
  };
  field.addEventListener('paste',event=>{event.preventDefault();insertPlain(event.clipboardData?.getData('text/plain')||'');});
  field.addEventListener('beforeinput',event=>{if(event.inputType==='insertParagraph'||event.inputType==='insertLineBreak'){event.preventDefault();insertPlain('\n');}});
  return field;
 }
 function paint(field,block){
  const marks=block.marks||[],cuts=[...new Set([0,block.text.length,...marks.flatMap(m=>[m.start,m.end]).filter(i=>i>=0&&i<=block.text.length)])].sort((a,b)=>a-b);
  const pieces=[];
  for(let j=0;j+1<cuts.length;j++){
   const from=cuts[j],to=cuts[j+1];let node=doc.createTextNode(block.text.slice(from,to));
   for(const [style,tag] of Object.entries(tags))if(block[style]||marks.some(m=>m.style===style&&m.start<=from&&m.end>=to)){const outer=e(tag);outer.append(node);node=outer;}
   pieces.push(node);
  }
  field.replaceChildren(...pieces);
 }
 function restore(field,start,end){
  const walker=doc.createTreeWalker(field,4);let sum=0,atStart,atEnd,node;
  while(node=walker.nextNode()){
   const next=sum+node.length;
   if(!atStart&&start<=next)atStart=[node,Math.max(0,start-sum)];
   if(!atEnd&&end<=next)atEnd=[node,Math.max(0,end-sum)];
   sum=next;
  }
  if(!atStart||!atEnd)return;
  const r=doc.createRange();r.setStart(...atStart);r.setEnd(...atEnd);
  const sel=doc.getSelection();sel.removeAllRanges();sel.addRange(r);
 }
 function graphDialog(block,focus){
  const dialog=e('dialog','','manual-graph-dialog'),form=e('form','','stack'),label=e('h3',block.kind==='bar'?'Bar graph data':'Line graph data'),rows=e('div','','stack'),actions=e('div','','row'),feedback=e('p');feedback.setAttribute('role','status');dialog.setAttribute('aria-label',label.textContent);
  const data=block.points.length?block.points.map(p=>({...p})):[{label:'',value:''}];
  function fields(){
   rows.replaceChildren();
   data.forEach((p,i)=>{
    const line=e('div','','row'),name=e('label','Label '+(i+1)),value=e('label','Value '+(i+1)),a=e('input'),v=e('input');
    a.maxLength=40;v.maxLength=24;v.inputMode='decimal';a.value=p.label;v.value=p.value;
    a.addEventListener('input',()=>p.label=a.value);v.addEventListener('input',()=>p.value=v.value);
    name.append(a);value.append(v);line.append(name,value,b('Remove',()=>{data.splice(i,1);fields();}));rows.append(line);
   });
  }
  const save=e('button','Apply graph data','action');save.type='submit';
  actions.append(b('Add value',()=>{if(data.length<20){data.push({label:'',value:''});fields();}}),save,b('Cancel',()=>dialog.close()));
  form.append(label,rows,feedback,actions);dialog.append(form);root.append(dialog);
  dialog.addEventListener('close',()=>{dialog.remove();focus.focus();},{once:true});
  form.addEventListener('submit',event=>{
   event.preventDefault();const used=data.filter(p=>p.label.trim()||p.value.trim());
   if(used.some(p=>!p.label.trim()||!/^-?\d+(\.\d+)?$/.test(p.value.trim())||Math.abs(Number(p.value))>1e9)){feedback.textContent='Enter a label and a valid numeric value for each point.';return;}
   block.points=used;dialog.close();onChange();draw(true);
  });
  fields();dialog.showModal();
 }
 function draw(focus=false){
  content.replaceChildren();
  if(!model.blocks.length)content.append(e('p','Add a paragraph or choose another content type to begin.','muted'));
  let last='',number=0;
  model.blocks.forEach((block,idx)=>{
   const row=e('div','','manual-paper-row');row.dataset.paperIndex=String(idx);row.classList.toggle('is-selected',idx===current);
   row.addEventListener('pointerdown',()=>select(idx));
   if(block.kind==='table'){
    const table=e('table','','paper-table');
    block.cells.forEach((cells,r)=>{const tr=e('tr');cells.forEach((value,c)=>{
     const cell=e(r?'td':'th'),field=safeField('div','Table row '+(r+1)+', column '+(c+1),v=>block.cells[r][c]=v,300);
     if(!r)cell.scope='col';field.textContent=value;field.addEventListener('focus',()=>select(idx,field));cell.append(field);tr.append(cell);
    });table.append(tr);});
    const tableTools=e('div','','row manual-table-tools');
    tableTools.append(b('Add row',()=>{current=idx;if(block.cells.length<20){block.cells.push((block.cells[0]||['','']).map(()=>''));onChange();draw(true);}}),b('Add column',()=>{current=idx;if(block.cells[0]?.length<10){for(const r of block.cells)r.push('');onChange();draw(true);}}));
    if(block.cells.length>1)tableTools.append(b('Remove last row',()=>{current=idx;block.cells.pop();onChange();draw(true);}));
    if(block.cells[0]?.length>1)tableTools.append(b('Remove last column',()=>{current=idx;for(const r of block.cells)r.pop();onChange();draw(true);}));
    row.append(table,tableTools);
   }else if(block.kind==='bar'||block.kind==='line'){
    const graphic=renderGraph?.(block);if(graphic)row.append(graphic);
    const edit=b(graphic?'Edit graph data':'Enter graph data',()=>{current=idx;graphDialog(block,edit);});row.append(edit);
   }else{
    if(block.kind==='number')number=last==='number'?number+1:1;
    if(block.kind==='bullet'||block.kind==='number'){
     const marker=e('span',block.kind==='bullet'?'•':number+'.','manual-list-marker');marker.setAttribute('aria-hidden','true');row.classList.add('manual-list-row');row.append(marker);
    }
    const field=safeField(block.kind==='heading'?'h2':'div',blockNames[block.kind]+' '+(idx+1),text=>adjustManualText(block,text),4000);
    field.dataset.paperText=String(idx);field.dataset.placeholder=blockNames[block.kind]+'…';paint(field,block);
    field.addEventListener('focus',()=>select(idx,field));field.addEventListener('blur',()=>paint(field,block));
    for(const event of ['pointerup','keyup','select'])field.addEventListener(event,()=>{selected=modelSelection(field);});
    row.append(field);
   }
   content.append(row);last=block.kind;
  });
  if(focus&&current>=0){const row=content.querySelector('[data-paper-index="'+current+'"]');row?.querySelector('[contenteditable],button')?.focus();}
 }
 for(const [style,title] of [['bold','Bold'],['italic','Italic'],['underline','Underline']]){
  const button=b(title,()=>{
   const field=selected?.field??content.querySelector('[data-paper-text="'+current+'"]'),sel=(field&&modelSelection(field))||selected,block=model.blocks[current];
   if(!block||!sel||sel.start===sel.end){notice.textContent='Select text on the page first.';return;}
   if(!toggleManualMark(block,style,sel.start,sel.end))return;
   notice.textContent='';field.focus();paint(field,block);restore(field,sel.start,sel.end);onChange();
  });
  button.addEventListener('pointerdown',event=>{const field=content.querySelector('[data-paper-text="'+current+'"]');if(field)selected=modelSelection(field)||selected;event.preventDefault();});
  formatGroup.append(button);
 }
 insertGroup.append(insert,b('Insert',()=>{if(model.blocks.length>=100)return;current=current<0?model.blocks.length:current+1;model.blocks.splice(current,0,emptyBlock(Object.hasOwn(blockNames,insert.value)?insert.value:'paragraph'));selected=null;onChange();draw(true);}));
 const move=d=>{if(current<0||current+d<0||current+d>=model.blocks.length)return;[model.blocks[current],model.blocks[current+d]]=[model.blocks[current+d],model.blocks[current]];current+=d;selected=null;onChange();draw(true);};
 moveGroup.append(b('Move up',()=>move(-1)),b('Move down',()=>move(1)),b('Remove',()=>{if(current<0)return;model.blocks.splice(current,1);current=Math.min(current,model.blocks.length-1);selected=null;onChange();draw(true);}));
 toolbar.append(formatGroup,insertGroup,moveGroup);root.replaceChildren(toolbar,notice,sheet);root.classList.add('manual-paper-editor');draw();
}
