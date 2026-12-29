import {profilePhotoSrc} from './school-profile-photo.mjs';

const pageSize=8;
const maxPages=4;
const latestOffset=10000;
const uuid=value=>typeof value==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(value);
const empty=()=>({photos:new Map(),nextOffset:null});

// Mount only after the containing roster read succeeds. active() must be
// tied to that mount and captured school, not to a mutable current school ID.
export async function loadStaffDirectoryAvatars({
 rpc,schoolId,surface,rows,active,offset=0
}={}){
 if(typeof rpc!=='function'||typeof active!=='function'||!active()||!uuid(schoolId)
   ||!['teachers','staff_access'].includes(surface)||!Array.isArray(rows)
   ||!Number.isInteger(offset)||offset<0||offset>latestOffset||offset%pageSize!==0)return empty();
 const field=surface==='teachers'?'id':'user_id';
 const allowedIds=new Set(rows.filter(row=>row?.active===true&&uuid(row[field])
   &&(surface==='teachers'||!['student','parent'].includes(row.role))).map(row=>row[field]));
 const photos=new Map();
 if(!allowedIds.size)return empty();
 for(let page=0;page<maxPages&&offset<=latestOffset;page++){
  if(!active())return empty();
  let response;
  try{
   response=await rpc('schools_staff_directory_avatars',{
    p_school_id:schoolId,p_surface:surface,p_limit:pageSize,p_offset:offset
   });
  }catch{return active()?{photos,nextOffset:null}:empty();}
  if(!active())return empty();
  if(response?.error||!Array.isArray(response?.data)||response.data.length>pageSize)return {photos,nextOffset:null};
  for(const row of response.data){
   if(!allowedIds.has(row?.user_id)||photos.has(row?.user_id))continue;
   const src=profilePhotoSrc(row.jpeg_base64);
   if(src)photos.set(row.user_id,src);
  }
  if(response.data.length<pageSize||photos.size===allowedIds.size)return {photos,nextOffset:null};
  offset+=pageSize;
 }
 return {photos,nextOffset:offset<=latestOffset?offset:null};
}
