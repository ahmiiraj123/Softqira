const isoMonth=/^\d{4}-(0[1-9]|1[0-2])$/;
export function payrollMonthBounds(value){
 if(typeof value!=='string'||!isoMonth.test(value)||value<'1900-01'||value>'9998-12')return null;
 const [year,month]=value.split('-').map(Number);
 const next=new Date(Date.UTC(year,month,1)),last=new Date(+next-86400000);
 return {starts_on:value+'-01',ends_on:last.toISOString().slice(0,10),next_on:next.toISOString().slice(0,10)};
}
export function payrollTotals(rows){
 if(!Array.isArray(rows)||!rows.length)return null;
 const fields=['gross_minor','deductions_minor','net_minor'];
 const totals=Object.fromEntries(fields.map(f=>[f,0]));
 for(const row of rows){
   const amounts=fields.map(f=>typeof row?.[f]==='number'||typeof row?.[f]==='string'&&/^\d+$/.test(row[f])?Number(row[f]):NaN);
   if(amounts.some(n=>!Number.isSafeInteger(n)||n<0)||amounts[0]-amounts[1]!==amounts[2])return null;
   for(const [i,f] of fields.entries()){
     totals[f]+=amounts[i];
     if(!Number.isSafeInteger(totals[f]))return null;
   }
 }
 return totals;
}

export function payrollMonthLabel(month){
 const bounds=payrollMonthBounds(month);
 return bounds?new Intl.DateTimeFormat('en-GB',{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(bounds.starts_on+'T00:00:00Z')):null;
}
