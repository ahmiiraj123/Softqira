const utf8=new TextEncoder();
const stamp=date=>date.toISOString().replace(/[-:]/g,"").replace(/\.\d{3}Z$/,"Z");
const escapeText=text=>text.replace(/\\/g,"\\\\").replace(/\r\n?|\n/g,"\\n").replace(/[,;]/g,"\\$&").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g,"");
function fold(line){
 let result="",used=0;
 for(const ch of line){
  const size=utf8.encode(ch).length;
  if(used+size>75){result+="\r\n ";used=1;}
  result+=ch;used+=size;
 }
 return result;
}
export function calendarEventFile(event,schoolId,now=new Date()){
 const {id,title,starts_at,ends_at,published}=event??{};
 if(!published||typeof id!=="string"||!/^[a-z0-9-]{1,64}$/i.test(id)||
  typeof schoolId!=="string"||!/^[a-z0-9-]{1,64}$/i.test(schoolId)||
  typeof title!=="string"||!title.trim()||typeof starts_at!=="string"||typeof ends_at!=="string")
  throw Error("Calendar event is not available.");
 const start=new Date(starts_at),end=new Date(ends_at);
 if(!(end>start))throw Error("Calendar event has invalid dates.");
 return [
  "BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//Schools//School Calendar//EN","CALSCALE:GREGORIAN",
  "BEGIN:VEVENT",`UID:${id}.${schoolId}@schools-workspace-live.pages.dev`,`DTSTAMP:${stamp(now)}`,
  `DTSTART:${stamp(start)}`,`DTEND:${stamp(end)}`,`SUMMARY:${escapeText(title)}`,
  "BEGIN:VALARM","TRIGGER:-PT30M","ACTION:DISPLAY",`DESCRIPTION:${escapeText(title)}`,
  "END:VALARM","END:VEVENT","END:VCALENDAR"
 ].map(fold).join("\r\n")+"\r\n";
}
