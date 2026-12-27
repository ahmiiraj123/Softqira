function coordinate(value, limit) {
  const cleaned = typeof value === 'string' ? value.trim() : value;
  if ((typeof cleaned !== 'number' && typeof cleaned !== 'string') || cleaned === '') return null;
  const number=Number(cleaned);
  return Number.isFinite(number) && Math.abs(number)<=limit ? number : null;
}
export function locationPoint(row) {
  const latitude=coordinate(row?.latitude,90), longitude=coordinate(row?.longitude,180);
  return latitude===null||longitude===null ? null : {latitude,longitude};
}
const normalize=x=>String(x??'').trim().replace(/\s+/gu,' ').toLowerCase();
const radians=x=>x*Math.PI/180;
function distanceKm(a,b) {
  const x=Math.sin(radians(b.latitude-a.latitude)/2)**2+Math.cos(radians(a.latitude))*Math.cos(radians(b.latitude))*Math.sin(radians(b.longitude-a.longitude)/2)**2;
  return 12742*Math.asin(Math.sqrt(Math.min(1,Math.max(0,x))));
}
function sitePin(hospital){return hospital?.status==='active'&&hospital.location_status==='verified'?locationPoint(hospital):null;}
export function rankHospitals(hospitals,{area='',origin=null}={}) {
  const here=locationPoint(origin), key=normalize(area);
  return hospitals.filter(h=>h.status==='active'&&(here||!key||normalize(h.area).includes(key))).map(h=>{
    const pin=sitePin(h);
    return {...h,distance:here&&pin?distanceKm(here,pin):null};
  }).sort((a,b)=>(a.distance??Infinity)-(b.distance??Infinity)||String(a.name).localeCompare(String(b.name)));
}
export function hospitalDirections(hospital) {
  const pin=sitePin(hospital);if(!pin)return null;
  const url=new URL('https://www.google.com/maps/dir/');
  url.searchParams.set('api','1');
  url.searchParams.set('destination',[pin.latitude,pin.longitude].join(','));
  return url.href;
}
export function bindNearbyHospitals({hospitals,form,areaInput,locate,status,render,defaultArea='',geolocation=globalThis.navigator?.geolocation}) {
  let generation=0;
  areaInput.value=defaultArea;
  const byArea=()=>{
    ++generation;locate.disabled=false;
    const rows=rankHospitals(hospitals,{area:areaInput.value});
    render(rows,{mode:'area'});
    status.textContent=rows.length?(areaInput.value.trim()?'Showing approved hospitals matching this area.':'Showing all approved hospitals.'):'No approved hospitals match. Try another area, clear the search, or use your current location.';
  };
  form.addEventListener('submit',event=>{event.preventDefault();byArea();});
  locate.addEventListener('click',()=>{
    if(locate.disabled)return;
    if(!geolocation?.getCurrentPosition){status.textContent='This browser cannot provide a location. Search by area instead.';return;}
    const n=++generation,current=()=>n===generation&&status.isConnected;
    const end=message=>{if(!current())return;locate.disabled=false;status.textContent=message;};
    locate.disabled=true;status.textContent='Finding your current location…';
    try{geolocation.getCurrentPosition(({coords})=>{
      if(!current())return;
      const here=locationPoint(coords);
      if(!here){end('Your location could not be read. Search by area instead.');return;}
      const rows=rankHospitals(hospitals,{origin:here}),mapped=rows.filter(h=>h.distance!==null).length;
      end(mapped?'Sorted by approximate straight-line distance.'+(coords.accuracy>500?' Your location reading is rough.':'')+(mapped<rows.length?' Hospitals without confirmed pins are listed last.':''):'No approved hospitals with confirmed coordinates are available.');
      render(rows,{mode:'nearby'});
    },error=>end(error?.code===1?'Location permission was denied. Search by area instead.':'Location is unavailable. Retry or search by area.'),{enableHighAccuracy:true,maximumAge:0,timeout:12000});}
    catch{end('Location is unavailable. Search by area instead.');}
  });
  byArea();
}
