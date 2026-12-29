import {normalizePaperLogo} from './school-paper-logo.mjs?v=1';
import {autoMarkMinor,formatAutoMinor} from './school-paper-auto-content.mjs?v=1';
const clock=t=>/^([01]\d|2[0-3]):[0-5]\d$/.test(t)?+t.slice(0,2)*60+ +t.slice(3):null;
function timeDisplay(t){
 const value=clock(t);if(value===null)return '';
 const hour=Math.floor(value/60);
 return (hour%12||12)+':'+t.slice(3)+' '+(hour>=12?'PM':'AM');
}
function duration(start,end){
 const a=clock(start),b=clock(end),minutes=a===null||b===null?0:b-a;
 if(minutes<=0)return '';
 const h=Math.floor(minutes/60),m=minutes%60;
 return [h?h+' '+(h===1?'Hour':'Hours'):'',m?m+' '+(m===1?'Minute':'Minutes'):''].filter(Boolean).join(' ');
}
const dateLabel=value=>/^\d{4}-\d{2}-\d{2}$/.test(value??'')?value.split('-').reverse().join('/'):'';
const joined=(...strings)=>strings.filter(Boolean).join('  |  ');
export function renderAutoReferencePaper(doc,model,{schoolName='',subjects=[],logo=null}={}){
 const el=(tag,value='',cls='')=>{const n=doc.createElement(tag);n.textContent=value;if(cls)n.className=cls;return n;};
 const sheet=el('article','','paper-a4 paper-reference'),mast=el('header','','reference-paper-masthead');
 const emblem=el('div','','reference-paper-emblem'),school=el('div','','reference-paper-school');
 const safeLogo=normalizePaperLogo(logo);
 if(safeLogo){
  const img=el('img');img.setAttribute('src',safeLogo);img.setAttribute('alt','School logo');emblem.append(img);
 }else emblem.append(el('span','School logo','reference-paper-no-logo'));
 school.append(el('p',schoolName,'reference-paper-name'));
 if(model.letterhead?.address)school.append(el('p',model.letterhead.address,'reference-paper-contact'));
 const contacts=joined(model.letterhead?.phone?'Phone: '+model.letterhead.phone:'',model.letterhead?.email?'Email: '+model.letterhead.email:'');
 if(contacts)school.append(el('p',contacts,'reference-paper-contact'));
 mast.append(emblem,school,el('div'));sheet.append(mast,el('h1',model.title||'Examination paper','reference-paper-title'));

 const details=el('div','','reference-paper-details'),subject=subjects.find(s=>s.id===model.subject)?.name??'';
 function field(label,value='',wide=false){
  const n=el('div','','reference-paper-field'+(wide?' wide':''));n.append(el('span',label));
  if(value)n.append(el('span',value));else n.append(el('span','','reference-paper-blank'));
  return n;
 }
 const max=autoMarkMinor(model.maxMarks);
 details.append(field('Class:',model.className),field('Max. Marks:',max===null?'':formatAutoMinor(max)),
  field('Subject:',subject),field('Duration:',duration(model.start,model.end)),
  field('Start Time:',timeDisplay(model.start)),field('End Time:',timeDisplay(model.end)),
  field('Date:',dateLabel(model.date)));
 if(model.format?.identity!==false){
  details.append(field('Roll No.:'),field('Student’s Name:','',true),field('Section:'));
 }
 sheet.append(details);
 const instructions=(model.instructions??'').split(/\r?\n/).map(x=>x.trim().replace(/^\d+[.)]\s+/,'')).filter(Boolean);
 if(instructions.length){
  const info=el('section','','reference-paper-instructions'),list=el('ol');
  for(const text of instructions)list.append(el('li',text));info.append(el('h2','General Instructions:'),list);sheet.append(info);
 }
 let next=1;
 for(const section of model.sections??[]){
  if(model.format?.numbering==='sections')next=1;
  const group=el('section','','reference-paper-section'),title=el('h2','','reference-paper-section-title');
  const total=autoMarkMinor(section.total),questions=section.questions??[],marks=questions.map(q=>autoMarkMinor(q.marks));
  title.append(el('span',section.name||'Section'));
  if(total!==null){
   const suffix=marks.length&&marks[0]!==null&&marks.every(m=>m===marks[0])&&marks[0]*marks.length===total
    ?formatAutoMinor(marks[0])+' × '+marks.length+' = '+formatAutoMinor(total)+' Marks':formatAutoMinor(total)+' Marks';
   title.append(el('span','('+suffix+')'));
  }
  group.append(title);
  for(const q of questions){
   const question=el('div','','reference-paper-question'),line=el('div','','reference-paper-question-line');
   line.append(el('span','Q'+next+'.','reference-paper-number'),el('span',q.text,'reference-paper-question-text'));next++;
   const score=autoMarkMinor(q.marks);
   if(model.format?.showMarks!==false&&score!==null)line.append(el('span','['+formatAutoMinor(score)+']','reference-paper-marks'));
   question.append(line);
   if(q.type==='mcq'&&Array.isArray(q.options)){
    const opts=el('ol','','reference-paper-choices');
    opts.setAttribute('aria-label','Multiple choice options');
    q.options.forEach((option,i)=>{const item=el('li');item.append(el('span','('+String.fromCharCode(97+i)+') '+option));opts.append(item);});question.append(opts);
   }
   group.append(question);
  }
  sheet.append(group);
 }
 sheet.append(el('footer','*** All the Best ***','reference-paper-footer'));
 return sheet;
}
