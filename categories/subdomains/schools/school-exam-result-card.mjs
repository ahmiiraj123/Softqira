import {create} from './school-result-qr-encoder.mjs?v=1';

// A self-contained PDF. Rendering into a high-resolution canvas preserves names in any
// script the device can display; no student data is sent to a third-party PDF service.
const ascii=new TextEncoder();
export function resultCardPDF(jpegs,width,height){
 const parts=[],offsets=[0];let length=0;
 const append=x=>{const bytes=typeof x==='string'?ascii.encode(x):x;parts.push(bytes);length+=bytes.byteLength;};
 const object=(id,...body)=>{offsets[id]=length;append(id+' 0 obj\n');body.forEach(append);append('\nendobj\n');};
 const pages=jpegs.map((_,i)=>3+i*3);
 append('%PDF-1.4\n');
 object(1,'<< /Type /Catalog /Pages 2 0 R >>');
 object(2,'<< /Type /Pages /Count '+pages.length+' /Kids ['+pages.map(i=>i+' 0 R').join(' ')+'] >>');
 for(let i=0;i<pages.length;i++){
  const id=pages[i],photo=jpegs[i],content='q 595.28 0 0 841.89 0 0 cm /PageArt Do Q\n';
  object(id,'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /XObject << /PageArt '+(id+1)+' 0 R >> >> /Contents '+(id+2)+' 0 R >>');
  object(id+1,'<< /Type /XObject /Subtype /Image /Width '+width+' /Height '+height+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+photo.length+' >>\nstream\n',photo,'\nendstream');
  object(id+2,'<< /Length '+content.length+' >>\nstream\n'+content+'endstream');
 }
 const start=length;
 append('xref\n0 '+offsets.length+'\n0000000000 65535 f \n'+offsets.slice(1).map(x=>String(x).padStart(10,'0')+' 00000 n \n').join(''));
 append('trailer\n<< /Root 1 0 R /Size '+offsets.length+' >>\nstartxref\n'+start+'\n%%EOF\n');
 return new Blob(parts,{type:'application/pdf'});
}
const size={w:595,h:842,scale:2};
const perPage=15;
const scoreNumber=value=>value==null||String(value).trim()===''||!Number.isFinite(Number(value))?null:Number(value);
const pct=value=>value==null?'—':new Intl.NumberFormat('en-GB',{maximumFractionDigits:2}).format(value)+'%';
function reportDate(value,zone){
 const date=value==null?null:new Date(value);
 if(!date||!Number.isFinite(+date))return '—';
 const format={day:'2-digit',month:'short',year:'numeric'};
 try{return new Intl.DateTimeFormat('en-GB',{...format,timeZone:zone||undefined}).format(date);}
 catch{return new Intl.DateTimeFormat('en-GB',format).format(date);}
}
export function resultCardSummary(rows){
 const values=rows.map(row=>scoreNumber(row.score)).filter(n=>n!==null);
 return {released:rows.length,graded:values.length,
  passed:rows.filter(r=>scoreNumber(r.score)!==null&&r.remark==='Pass').length,
  failed:rows.filter(r=>scoreNumber(r.score)!==null&&r.remark==='Fail').length,
  ungraded:rows.length-values.length,
  average:values.length?values.reduce((sum,n)=>sum+n,0)/values.length:null};
}
const palette={navy:'#142e48',navyLight:'#223e58',teal:'#0b726c',ink:'#21364a',muted:'#4b6175',
 line:'#d3dfe6',wash:'#f1f6f8',pale:'#f8fafb',white:'#ffffff',good:'#145a44',goodBg:'#e6f4ed',
 bad:'#8d302d',badBg:'#faedeb'};
const sans='system-ui, sans-serif',serif='Georgia, "Times New Roman", serif';
function validVerification(value){
 if(typeof value?.url!=='string'||typeof value.reference!=='string')return null;
 const url=value.url.trim(),reference=value.reference.trim();
 if(!url||url.length>300||!reference||reference.length>60||/[\u0000-\u001f\u007f]/.test(reference))return null;
 try{
  const parsed=new URL(url);
  return parsed.protocol==='https:'&&!parsed.username&&!parsed.password?{url,reference}:null;
 }catch{return null;}
}
export function drawExamResultCardPage(g,{exam,studentName,rows,schoolName,generatedAt,verification},index,count){
 const {w,h,scale}=size,c=palette,first=index===0;
 g.scale(scale,scale);
 const box=(x,y,width,height,color)=>{g.fillStyle=color;g.fillRect(x,y,width,height);};
 const text=(value,x,y,font,color,max,alignment='left')=>{
  const normalized=String(value??'').trim().replace(/\s+/g,' ');
  g.fillStyle=color;g.font=font;g.textAlign=alignment;g.fillText(normalized,x,y,max);
 };
 const label=(value,x,y,max=195)=>text(value,x,y,'600 9px '+sans,c.muted,max);
 const edge=40,right=555,width=right-edge;
 const totals=resultCardSummary(rows);
 const publication=rows.map(r=>Date.parse(r.releasedAt)).filter(Number.isFinite);
 const lastRelease=publication.length?reportDate(Math.max(...publication),exam.time_zone):'—';
 const rendered=first?validVerification(verification):null;
 box(0,0,w,h,c.white);
 box(0,0,w,7,c.navy);box(0,0,125,7,c.teal);
 box(edge,42,4,24,c.teal);
 text(schoolName||'School',52,59,'700 14px '+sans,c.navy,rendered?365:502);
 text('ACADEMIC RECORD',edge,90,'700 9px '+sans,c.teal,350);
 text(first?'Examination result card':'Examination result card · continued',edge,first?125:118,first?'700 32px '+serif:'700 24px '+serif,c.navy,rendered?395:515);
 text(exam.name,edge,first?153:143,'600 17px '+sans,c.navyLight,rendered?368:515);

 if(rendered){
  const {modules}=create(rendered.url,{errorCorrectionLevel:'M'});
  const quiet=4,unit=Math.floor(110*scale/(modules.size+quiet*2))/scale;
  const extent=(modules.size+quiet*2)*unit,mid=499,top=38,x=Math.round((mid-extent/2)*scale)/scale;
  box(x,top,extent,extent,c.white);
  for(let row=0;row<modules.size;row++)for(let col=0;col<modules.size;col++){
   if(modules.get(row,col))box(x+(col+quiet)*unit,top+(row+quiet)*unit,unit,unit,'#000000');
  }
  text('Verify this result',mid,161,'700 10px '+sans,c.navy,112,'center');
  text(rendered.reference,mid,174,'9px '+sans,c.muted,112,'center');
 }
 const identityY=first?198:163;
 box(edge,identityY,width,57,c.wash);box(edge,identityY+56,width,1,c.line);
 box(268,identityY+11,1,35,c.line);box(409,identityY+11,1,35,c.line);
 const identity=[
  ['STUDENT',studentName,52,202],['CLASS',exam.class_name,282,113],
  [first?'LAST RELEASE':'DOCUMENT',first?lastRelease:'Published results',422,118],
 ];
 identity.forEach(([title,value,x,space])=>{
  label(title,x,identityY+20,space);
  text(value||'—',x,identityY+42,'700 13px '+sans,c.navy,space);
 });
 if(first){
  const cards=[
   ['Graded subjects',totals.graded+' / '+totals.released,c.navy],
   ['Average score',pct(totals.average),c.navy],
   ['Passed',String(totals.passed),c.good],
   ['Failed',String(totals.failed),c.bad],
  ];
  cards.forEach(([title,value,color],i)=>{
   const x=edge+i*130;
   box(x,270,125,59,c.pale);box(x,270,125,2,i===1?c.teal:c.line);
   label(title,x+10,291,105);text(value,x+10,317,'700 20px '+sans,color,105);
  });
 }

 const titleY=first?357:245;
 text('Subject results',edge,titleY,'700 14px '+sans,c.navy,300);
 text('Published subjects only',right,titleY,'9px '+sans,c.muted,200,'right');
 const headY=titleY+10,headHeight=25,rowStart=headY+headHeight,rowHeight=24;
 box(edge,headY,width,headHeight,c.navy);
 text('SUBJECT',52,headY+16,'700 9px '+sans,c.white,213);
 text('EXAM DATE',282,headY+16,'700 9px '+sans,c.white,94);
 text('SCORE',417,headY+16,'700 9px '+sans,c.white,55,'right');
 text('REMARK',474,headY+16,'700 9px '+sans,c.white,72,'center');
 rows.slice(index*perPage,(index+1)*perPage).forEach((r,i)=>{
  const y=rowStart+i*rowHeight,score=scoreNumber(r.score);
  const remark=score===null?'Not graded':r.remark==='Not set'?'—':r.remark;
  box(edge,y,width,rowHeight,i%2?c.pale:c.white);
  box(edge,y+rowHeight-1,width,1,c.line);
  text(r.subject,52,y+16,'600 11px '+sans,c.ink,215);
  text(reportDate(r.scheduledAt,exam.time_zone),282,y+16,'10px '+sans,c.muted,92);
  text(pct(score),417,y+16,'700 11px '+sans,c.ink,61,'right');
  if(remark==='Pass'||remark==='Fail'){
   const passed=remark==='Pass';
   box(444,y+4,60,16,passed?c.goodBg:c.badBg);
   text(remark,474,y+15,'700 9px '+sans,passed?c.good:c.bad,56,'center');
  }else text(remark,474,y+16,'10px '+sans,c.muted,80,'center');
 });
 box(edge,771,width,1,c.line);
 text('The average uses recorded scores only. Unreleased subjects are not included.',edge,787,'9px '+sans,c.muted,width);
 text('Private student record',edge,810,'700 9px '+sans,c.navy,150);
 text('Generated: '+reportDate(generatedAt,exam.time_zone),260,810,'9px '+sans,c.muted,195,'center');
 text('Page '+(index+1)+' of '+count,right,810,'700 9px '+sans,c.navy,90,'right');
}
export async function downloadExamResultCard(data){
 const generatedAt=new Date(),pages=[],count=Math.ceil(data.rows.length/perPage),{w,h,scale}=size;
 if(!count)throw Error('There are no released subjects to download.');
 for(let i=0;i<count;i++){
  const c=document.createElement('canvas');c.width=w*scale;c.height=h*scale;
  const g=c.getContext('2d',{alpha:false});if(!g)throw Error('Cannot render the result card in this browser.');
  drawExamResultCardPage(g,{...data,generatedAt},i,count);
  const image=await new Promise(resolve=>c.toBlob(resolve,'image/jpeg',.92));
  if(!image)throw Error('Cannot export the result card in this browser.');
  pages.push(new Uint8Array(await image.arrayBuffer()));
 }
 const url=URL.createObjectURL(resultCardPDF(pages,w*scale,h*scale));
 const a=document.createElement('a');a.href=url;a.download=(String(data.exam.name??'Exam').replace(/[^a-z0-9]+/gi,'-').replace(/^-|-$/g,'').slice(0,60)||'Exam')+'-result-card.pdf';
 document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
}
