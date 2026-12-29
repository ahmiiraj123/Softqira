// Public availability and branding read endpoints. No writes or user data.
const slugPattern=/^[a-z0-9](?:[a-z0-9-]{0,58}[a-z0-9])?$/;
const reserved=new Set(['admin','main','tools','www','accounts','auth','api','mail','private','backend','server','assets','secrets']);
export async function projectAccess(query,slug){
 if(typeof slug!=='string'||!slugPattern.test(slug)||reserved.has(slug))return {status:404,locked:true};
 const base='https://'+slug+'.softqira.com';
 try{
  const result=await query(`SELECT c.id,c.deleted,c.data->>'url' AS url,i.status,
    (SELECT status FROM sq_items WHERE id=$4) AS exact_status
    FROM sq_cms c LEFT JOIN sq_items i ON i.id='project:'||c.id
    WHERE c.kind='project' AND (c.id=$1 OR c.data->>'url' IN ($2,$3))`,[slug,base,base+'/', 'project:'+slug]);
  const rows=result.rows;
  if(!Array.isArray(rows)||!rows.some(x=>x.url===base||x.url===base+'/'))return {status:404,locked:true};
  const locked=rows.some(x=>x.deleted!==false||x.status!=null&&x.status!=='open'||x.exact_status!=null&&x.exact_status!=='open'||(x.id===slug&&x.url!==base&&x.url!==base+'/'));
  return {status:200,locked};
 }catch{return {status:503,locked:true}}
}
const hex=/^#[\da-f]{6}$/i;
const clean=(x,max)=>typeof x==='string'?x.slice(0,max):'';
const dim=(x,min,max,fallback)=>Number.isFinite(Number(x))&&Number(x)>=min&&Number(x)<=max?Math.round(Number(x)):fallback;
export function publicAppearance(b,logoValidator){
 let logo='';try{logo=logoValidator(b.logo||'')}catch{}
 return {name:clean(b.name,80)||'Softqira',tagline:clean(b.tagline,160),description:clean(b.description,500),logo,
 accent:hex.test(b.accent)?b.accent:'#72e8ff',secondary:hex.test(b.secondary)?b.secondary:'#9a80ff',
 logoWidth:dim(b.logoWidth,16,512,42),logoHeight:dim(b.logoHeight,16,512,42),faviconSize:dim(b.faviconSize,16,512,64)};
}
const transparent=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+X2XcAAAAASUVORK5CYII=','base64');
export function publicFavicon(value){
 if(typeof value!=='string'||value.length>112000||!/^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/.test(value))return transparent;
 const raw=value.slice(22),b=Buffer.from(raw,'base64');
 if(b.length<33||b.length>80000||b.toString('base64')!==raw||!b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))||b.readUInt32BE(8)!==13||b.subarray(12,16).toString()!=='IHDR')return transparent;
 const w=b.readUInt32BE(16),h=b.readUInt32BE(20);
 if(w<1||h<1||w>512||h>512)return transparent;
 return b;
}
