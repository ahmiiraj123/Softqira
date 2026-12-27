const definitions=[
 ['admissions','Admissions','pending application'],
 ['online_admissions','Online admissions enquiries','pending enquiry','pending enquiries'],
 ['students','Students','pending student request'],
 ['student_leave','Leave','pending leave request'],
 ['staff_leave','Staff & leave','pending staff leave request'],
 ['recruitment','Recruitment','pending job application'],
 ['family_services','Family services','pending family request'],
 ['payroll_credits','Payroll','new salary credit']
];
export function pendingNavigationBadges(raw,panels){
 const enabled=new Set(panels);
 if(!raw||typeof raw!=='object'||Array.isArray(raw))return [];
 return definitions.flatMap(([k,panel,singular,pl])=>{
  const count=Object.hasOwn(raw,k)?raw[k]:null;
  if(!enabled.has(panel)||!Number.isSafeInteger(count)||count<=0)return [];
  return [{panel,count,label:count+' '+(count===1?singular:pl??singular+'s'),display:count>99?'99+':String(count)}];
 });
}
export function paintPendingNavigation(nav,raw,panels){
 const byPanel=new Map(pendingNavigationBadges(raw,panels).map(r=>[r.panel,r]));
 for(const badge of nav?.querySelectorAll?.('[data-school-pending-count]')??[]){
  const value=byPanel.get(badge.getAttribute('data-school-pending-count'));
  badge.hidden=!value;
  badge.textContent=value?.display??'';
  if(value){badge.setAttribute('aria-label',value.label);badge.setAttribute('title',value.label);}
  else{badge.removeAttribute('aria-label');badge.removeAttribute('title');}
 }
}
