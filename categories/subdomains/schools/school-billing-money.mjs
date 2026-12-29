export const billingCurrencies=["AED","AFN","ALL","AMD","ANG","AOA","ARS","AUD","AWG","AZN","BAM","BBD","BDT","BHD","BIF","BMD","BND","BOB","BRL","BSD","BTN","BWP","BYN","BZD","CAD","CDF","CHF","CLF","CLP","CNY","COP","CRC","CUP","CVE","CZK","DJF","DKK","DOP","DZD","EGP","ERN","ETB","EUR","FJD","FKP","GBP","GEL","GHS","GIP","GMD","GNF","GTQ","GYD","HKD","HNL","HTG","HUF","IDR","ILS","INR","IQD","IRR","ISK","JMD","JOD","JPY","KES","KGS","KHR","KMF","KPW","KRW","KWD","KYD","KZT","LAK","LBP","LKR","LRD","LSL","LYD","MAD","MDL","MGA","MKD","MMK","MNT","MOP","MRU","MUR","MVR","MWK","MXN","MYR","MZN","NAD","NGN","NIO","NOK","NPR","NZD","OMR","PAB","PEN","PGK","PHP","PKR","PLN","PYG","QAR","RON","RSD","RUB","RWF","SAR","SBD","SCR","SDG","SEK","SGD","SHP","SLE","SOS","SRD","SSP","STN","SVC","SYP","SZL","THB","TJS","TMT","TND","TOP","TRY","TTD","TWD","TZS","UAH","UGX","USD","UYI","UYU","UYW","UZS","VES","VND","VUV","WST","XAF","XCD","XCG","XOF","XPF","YER","ZAR","ZMW","ZWG"];
// ISO 4217 minor units, maintained by SIX. PKR stores two decimals even
// where local display conventions normally hide fractions.
const zero=new Set('BIF CLP DJF GNF ISK JPY KMF KRW PYG RWF UGX UYI VND VUV XAF XOF XPF'.split(' '));
const three=new Set('BHD IQD JOD KWD LYD OMR TND'.split(' '));
const four=new Set(['CLF','UYW']);
export function currencyDigits(code){
 return zero.has(code)?0:three.has(code)?3:four.has(code)?4:2;
}
export function chargeUnits(input,code,allowZero=false,digits=currencyDigits(code)){
 const v=String(input??'').trim();if(!/^\d{1,10}(\.\d{1,4})?$/.test(v)||!Number.isInteger(digits)||digits<0||digits>4)return null;
 const [whole,frac='']=v.split('.');if(frac.length>digits)return null;
 const n=Number(whole)*10**digits+Number(frac.padEnd(digits,'0'));
 return !Number.isSafeInteger(n)||n>1e12||(!allowZero&&n===0)?null:n;
}
export function formatBillingMoney(units,currency,digits=currencyDigits(currency),locale){
 const displayed=currency==='PKR'&&digits===2&&Number(units)%100===0?0:digits;
 try{return new Intl.NumberFormat(locale,{style:'currency',currency:currency||'GBP',minimumFractionDigits:displayed,maximumFractionDigits:displayed}).format(Number(units)/10**digits);}
 catch{return '—';}
}
export const bankPreset=country=>({
 PK:{title:'Bank fee challan',routing:'Branch code',account:'Account number or IBAN',locale:'en-PK'},
 GB:{title:'Bank payment slip',routing:'Sort code',account:'Account number',locale:'en-GB'},
 US:{title:'Bank transfer instructions',routing:'ACH routing number',account:'Account number',locale:'en-US'}
}[country]||{title:'Bank payment instructions',routing:'Routing / branch code',account:'Account number or IBAN',locale:'en'});
