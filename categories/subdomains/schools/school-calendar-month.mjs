export function monthWindow(month){
 const y=month.getFullYear(),m=month.getMonth();
 return {start:new Date(y,m,1),end:new Date(y,m+1,1)};
}
export function monthDays(month){
 const {start,end}=monthWindow(month),cells=Array.from({length:(start.getDay()+6)%7},()=>null);
 for(let day=new Date(start);day<end;day.setDate(day.getDate()+1))cells.push(new Date(day));
 while(cells.length%7)cells.push(null);
 return cells;
}
export function dayEvents(rows,day){
 const start=new Date(day.getFullYear(),day.getMonth(),day.getDate());
 const end=new Date(day.getFullYear(),day.getMonth(),day.getDate()+1);
 return rows.filter(r=>new Date(r.starts_at)<end&&new Date(r.ends_at)>start);
}
