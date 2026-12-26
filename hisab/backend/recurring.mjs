// Calendar arithmetic uses the schedule's starting day, never the shortened month.
const ISO=/^\d{4}-\d{2}-\d{2}$/;
const asDate=s=>new Date(s+'T00:00:00Z');
const iso=d=>d.toISOString().slice(0,10);
export function validScheduleDate(s){return typeof s==='string'&&ISO.test(s)&&s>='1900-01-01'&&s<='9999-12-31'&&!Number.isNaN(+asDate(s))&&iso(asDate(s))===s}
export function localDay(zone='Europe/London',now=new Date()){
 const p=new Intl.DateTimeFormat('en-GB',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now);
 const v=Object.fromEntries(p.map(({type,value})=>[type,value]));return v.year+'-'+v.month+'-'+v.day
}
export function occurrence(anchor,frequency,n){
 const a=asDate(anchor);
 if(frequency==='daily'||frequency==='weekly'){a.setUTCDate(a.getUTCDate()+n*(frequency==='weekly'?7:1));return iso(a)}
 const day=a.getUTCDate(),month=a.getUTCMonth(),year=a.getUTCFullYear();
 const cursor=new Date(Date.UTC(year,month+(frequency==='yearly'?n*12:n),1));
 const max=new Date(Date.UTC(cursor.getUTCFullYear(),cursor.getUTCMonth()+1,0)).getUTCDate();
 cursor.setUTCDate(Math.min(day,max));return iso(cursor)
}
export function onOrAfter(anchor,frequency,from){
 if(anchor>=from)return anchor;
 const a=asDate(anchor),b=asDate(from);
 let n=frequency==='daily'?Math.floor((b-a)/86400000):frequency==='weekly'?Math.floor((b-a)/604800000):frequency==='yearly'?b.getUTCFullYear()-a.getUTCFullYear():(b.getUTCFullYear()-a.getUTCFullYear())*12+b.getUTCMonth()-a.getUTCMonth();
 n=Math.max(0,n);let result=occurrence(anchor,frequency,n);while(result<from)result=occurrence(anchor,frequency,++n);return result
}
export function nextOccurrence(anchor,frequency,last){const next=asDate(last);next.setUTCDate(next.getUTCDate()+1);return onOrAfter(anchor,frequency,iso(next))}
export function photoData(v){
 if(v===null||v==='')return null;
 if(typeof v!=='string'||v.length>90000||!/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(v))throw Error('Choose a valid profile photo.');
 const b=Buffer.from(v.slice(23),'base64');
 if(b.length<12||b[0]!==255||b[1]!==216||b[2]!==255||b[b.length-2]!==255||b[b.length-1]!==217)throw Error('Choose a valid JPEG photo.');
 // Inspect JPEG dimensions before accepting; only small, bounded avatars are stored.
 let i=2;while(i+4<b.length){if(b[i++]!==255)break;while(b[i]===255)i++;const marker=b[i++];if(marker===0xda||marker===0xd9)break;const len=b.readUInt16BE(i);if(len<2||i+len>b.length)break;if([0xc0,0xc1,0xc2].includes(marker)){if(len<8)break;const h=b.readUInt16BE(i+3),w=b.readUInt16BE(i+5);if(w>0&&h>0&&w<=512&&h<=512)return v;break}i+=len}
 throw Error('Profile photo must be a small, valid JPEG.');
}
