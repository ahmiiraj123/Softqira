/**
 * Hisab Google Mail relay. Deploy as a web app, executing as the owner.
 * Set HISAB_MAIL_SECRET in Project Settings > Script properties.
 * Never embed the secret in this source file or the browser.
 */
const HISAB_URL='https://ahmiiraj123.github.io/Softqira/hisab/';
const TEMPLATES={
  verify:{subject:'Verify your Hisab email'},
  approval_required:{subject:'Hisab: payment needs your confirmation',text:'A payment was recorded in your family circle and needs your confirmation.'},
  receipt_recorded:{subject:'Hisab: payment received and recorded',text:'A payment you made was acknowledged by the recipient and recorded in your family circle.'},
  payment_confirmed:{subject:'Hisab: payment confirmed',text:'A payment you recorded has been confirmed by its recipient.'},
  payment_rejected:{subject:'Hisab: payment rejected',text:'The recipient rejected a payment record involving you.'},
  payment_cancelled:{subject:'Hisab: payment cancelled',text:'The sender cancelled a pending payment request involving you.'}
};
function json_(obj){return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON)}
function equal_(a,b){if(typeof a!=='string'||typeof b!=='string'||a.length!==b.length)return false;let diff=0;for(let i=0;i<a.length;i++)diff|=a.charCodeAt(i)^b.charCodeAt(i);return diff===0}
function doGet(){return json_({ok:true,service:'Hisab Google Mail'})}
function doPost(e){
  const props=PropertiesService.getScriptProperties(),secret=props.getProperty('HISAB_MAIL_SECRET');
  if(!secret||!/^[a-f0-9]{64}$/.test(secret))return json_({ok:false,error:'Not configured'});
  let q;try{if(!e||!e.postData||e.postData.contents.length>5000)return json_({ok:false,error:'Invalid request'});q=JSON.parse(e.postData.contents)}catch(_){return json_({ok:false,error:'Invalid request'})}
  if(!q||!equal_(q.secret,secret))return json_({ok:false,error:'Unauthorized'});
  if(typeof q.id!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(q.id)||typeof q.to!=='string'||q.to.length>254||!/^[a-z0-9.!#$%&'*+\/=?^_\x60{|}~-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i.test(q.to)||!Object.prototype.hasOwnProperty.call(TEMPLATES,q.kind))return json_({ok:false,error:'Invalid message'});
  let body,template=TEMPLATES[q.kind];
  if(q.kind==='verify'){
    const match=typeof q.body==='string'&&q.body.match(/https:\/\/ahmiiraj123\.github\.io\/Softqira\/hisab\/#verify=([a-f0-9]{64})(?:\s|$)/);
    if(!match)return json_({ok:false,error:'Invalid verification'});
    body='Verify your Hisab email address using this link (valid for 30 minutes):\n'+HISAB_URL+'#verify='+match[1]+'\n\nIf you did not request this, ignore this message.';
  }else{
    // The authenticated backend constructs these details from the ledger; only accept bounded plain text.
    const details=typeof q.body==='string'&&q.body.match(/Transaction details:\nSender: [^\r\n]{1,50}\nRecipient: [^\r\n]{1,50}\nAmount: (?:GBP|PKR) [0-9]+\.[0-9]{2}\nType: (?:Loan|Repayment|Settlement)\nDate: [0-9]{2} [A-Za-z]{3} [0-9]{4}\nStatus: (?:Pending — awaiting recipient confirmation|Confirmed|Rejected by recipient|Cancelled by sender)/);
    body=template.text+(details?'\n\n'+details[0]:'')+'\n\nOpen Hisab to review your private ledger:\n'+HISAB_URL;
  }
  const lock=LockService.getScriptLock();if(!lock.tryLock(10000))return json_({ok:false,error:'Busy'});
  try{
    const key='sent_'+q.id;if(props.getProperty(key))return json_({ok:true,duplicate:true});
    const now=Date.now(),all=props.getProperties();
    let daily=0;for(const k in all){if(k.indexOf('sent_')===0){const at=Number(all[k]);if(now-at>7*86400000)props.deleteProperty(k);else if(now-at<86400000)daily++}}
    if(daily>=85||MailApp.getRemainingDailyQuota()<1)return json_({ok:false,error:'Daily email limit reached'});
    MailApp.sendEmail({to:q.to,subject:template.subject,body:body,name:'Hisab'});
    props.setProperty(key,String(now));return json_({ok:true});
  }catch(ex){return json_({ok:false,error:'Mail service unavailable'})}finally{lock.releaseLock()}
}
