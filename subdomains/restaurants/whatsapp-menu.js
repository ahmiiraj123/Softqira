/* Same public anonymous read-only menu configuration as index.html. Not a service-role key. */
const SUPABASE_URL="https://khmooxevdkoaayfvbaki.supabase.co";
const SUPABASE_KEY="sb_publishable_tXh1744T0g-X0JM8Dh5hIQ_8Vh5aocZ";
const RID="3280f6c9-8d02-4091-bdd5-9e342b573706";

async function loadWhatsAppMenu(){
 const get=async(table,query)=>{
   const url=new URL(SUPABASE_URL+'/rest/v1/'+table);Object.entries(query).forEach(([k,v])=>url.searchParams.set(k,v));
   const response=await fetch(url,{method:'GET',headers:{apikey:SUPABASE_KEY,Authorization:'Bearer '+SUPABASE_KEY,Accept:'application/json'},cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(15000)});
   if(!response.ok)throw Error('Live menu unavailable ('+response.status+')');
   const rows=await response.json();if(!Array.isArray(rows))throw Error('Invalid menu response');return rows;
 };
 const [categories,items]=await Promise.all([
   get('menu_categories',{select:'id,name,sort_order',restaurant_id:'eq.'+RID,is_active:'eq.true',order:'sort_order'}),
   get('menu_items',{select:'id,category_id,name,description,price,image_url,sort_order,is_available',restaurant_id:'eq.'+RID,order:'sort_order'})
 ]);
 const names=new Map(categories.map(c=>[String(c.id),c.name]));
 return TTWhatsApp.sanitizeMenu(items.map(item=>({...item,category:names.get(String(item.category_id))||'Menu'})));
}
