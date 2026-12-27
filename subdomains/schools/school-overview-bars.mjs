const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const numeric=n=>typeof n==='number'&&Number.isFinite(n)&&n>=0;
const format=new Intl.NumberFormat(undefined,{maximumFractionDigits:1});
const colors=new Set(['present','late','absent','excused','unmarked']);
export function overviewBars(title,rows,{maximum,suffix=''}={}){
 const valid=rows.map(([,n])=>n).filter(numeric);
 if(!valid.length)return '<p class="overview-empty">No data recorded.</p>';
 const scale=numeric(maximum)&&maximum>0?maximum:Math.max(1,...valid);
 return '<ul class="overview-visual-bars" aria-label="'+esc(title)+'">'+rows.map(([label,n,color])=>'<li><div class="overview-visual-label"><span>'+esc(label)+'</span><strong>'+(numeric(n)?esc(format.format(n)+suffix):'—')+'</strong></div>'+
 (numeric(n)?'<div class="overview-visual-track" aria-hidden="true"><span'+(colors.has(color)?' class="overview-state-'+color+'"':'')+' style="width:'+Math.min(100,n/scale*100).toFixed(2)+'%"></span></div>':'')+'</li>').join('')+'</ul>';
}
export function resultPercent(row){
 const asNumber=n=>typeof n==='number'||typeof n==='string'&&n.trim()?Number(n):NaN;
 const score=asNumber(row?.marks),max=asNumber(row?.max_marks);
 return ['pass','fail','graded'].includes(row?.status)&&numeric(score)&&numeric(max)&&max>0&&score<=max?100*score/max:null;
}
