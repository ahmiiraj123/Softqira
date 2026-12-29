import {resultCardPDF} from './school-exam-result-card.mjs?v=2';

const width=595,height=842,scale=2,perPage=24;
const palette={ink:'#14243a',muted:'#4b5c70',navy:'#16334f',blue:'#2e668e',line:'#dae3eb',tint:'#f1f6fa',white:'#ffffff'};
const column=[
 ['No.',37,27],['Student name',68,161],['Student ID',237,80],['Class',326,80],['Branch',415,74],['Status',498,64]
];
const clean=value=>String(value??'').replace(/[\u0000-\u001f\u007f]/g,' ').trim()||'—';
const statusText=value=>({present:'Present',absent:'Absent',late:'Late',excused:'Excused',unmarked:'Unmarked'})[value]||'Unmarked';
const dayFormat=new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'});

export function drawAttendanceRosterPage(g,data,index,pageCount){
 const {rows,schoolName,branchName,className,day,filterLabel}=data;
 const p=palette, start=index*perPage, end=Math.min(rows.length,start+perPage);
 g.scale(scale,scale);
 const fill=(x,y,w,h,color)=>{g.fillStyle=color;g.fillRect(x,y,w,h);};
 const write=(value,x,y,font,color,max=515,align='left')=>{
  g.fillStyle=color;g.font=font;g.textAlign=align;g.fillText(clean(value),x,y,max);
 };
 const readableDay=new Date(day+'T00:00:00Z');
 fill(0,0,width,height,p.white);fill(0,0,width,8,p.blue);
 write(schoolName||'School',34,42,'bold 12px sans-serif',p.blue);
 write('Student attendance register',34,78,'bold 26px sans-serif',p.ink);
 write((className?className+' · ':'')+(branchName||'All branches'),34,104,'12px sans-serif',p.muted);
 fill(33,124,529,52,p.tint);
 const metrics=[
  ['ATTENDANCE DATE',Number.isFinite(+readableDay)?dayFormat.format(readableDay)+' (UTC)':day,46,200],
  ['STATUS FILTER',filterLabel,265,136],['STUDENTS',String(rows.length),451,95]
 ];
 for(const [label,value,x,w] of metrics){
  write(label,x,143,'bold 9px sans-serif',p.muted,w);write(value,x,162,'bold 12px sans-serif',p.ink,w);
 }
 fill(33,191,529,26,p.navy);
 column.forEach(([title,x,w])=>write(title,x,208,'bold 9px sans-serif',p.white,w));
 for(let i=start;i<end;i++){
  const row=rows[i],y=217+(i-start)*23;
  fill(33,y,529,23,(i-start)%2?p.tint:p.white);fill(33,y+22,529,1,p.line);
  const vals=[i+1,row.display_name,row.student_number,row.class_name,row.branch_name,statusText(row.status)];
  column.forEach(([,x,w],j)=>write(vals[j],x,y+15,j===1?'bold 10px sans-serif':'9px sans-serif',j===1?p.ink:p.muted,w));
 }
 fill(33,788,529,1,p.line);
 write('Private school record · Students '+(start+1)+'–'+end+' of '+rows.length,33,808,'9px sans-serif',p.muted,410);
 write('Page '+(index+1)+' of '+pageCount,562,808,'bold 9px sans-serif',p.muted,104,'right');
}

export async function createAttendanceRosterPdf(data,doc,current=()=>true){
 const count=Math.ceil(data.rows.length/perPage),images=[];
 if(!count)throw Error('There are no students to download.');
 for(let index=0;index<count;index++){
  if(!current())return null;
  const canvas=doc.createElement('canvas');canvas.width=width*scale;canvas.height=height*scale;
  const g=canvas.getContext('2d',{alpha:false});
  if(!g)throw Error('This browser cannot render the attendance list.');
  drawAttendanceRosterPage(g,data,index,count);
  const image=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.92));
  if(!current())return null;
  if(!image||image.type!=='image/jpeg')throw Error('This browser cannot format the attendance list.');
  images.push(new Uint8Array(await image.arrayBuffer()));
 }
 return current()?resultCardPDF(images,width*scale,height*scale):null;
}

export async function downloadAttendanceRosterPdf(data,file,doc,current){
 const pdf=await createAttendanceRosterPdf(data,doc,current);
 if(!pdf||!current())return false;
 const url=URL.createObjectURL(pdf);
 const a=doc.createElement('a');a.href=url;a.download=file;
 try{doc.body.append(a);a.click();return true;}
 finally{a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);}
}
