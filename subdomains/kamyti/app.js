'use strict';
const API_URL = 'https://br-cold-sea-bgibv8qm-kamytiapi.compute.c-9.eu-central-1.aws.neon.tech';
const PAGE = window.KAMYTI_PAGE || 'home';
const I18N = {
en:{tagline:'Committee savings, beautifully organised',heroTitle:'Your kamyti, now digital.',
heroLine:'Everyone pays in each month, one member takes the full pot — Kamyti tracks every share, turn and payment for you.',
feat1t:'Turns without confusion',feat1d:'A clear order for every month, so everyone knows whose pot is next.',
feat2t:'Every payment recorded',feat2d:'Paid, partial or pending — see the full hisaab at a glance.',
feat3t:'Gentle WhatsApp reminders',feat3d:'One tap sends a polite reminder with the amount and due date.',
login:'Log in',signup:'Create account',welcomeBack:'Welcome back',joinTitle:'Start your first kamyti',
name:'Your name',email:'Email',password:'Password',passwordHint:'At least 6 characters.',
noAccount:'New to Kamyti?',haveAccount:'Already have an account?',pleaseWait:'Please wait…',
connected:'Connected',connecting:'Checking connection…',offline:'Server not reachable yet',
hello:'Assalam-o-Alaikum',dashSub:'Here is your kamyti hisaab at a glance.',
activeKamytis:'Active kamytis',totalPot:'Total pot',collected:'Collected',pending:'Pending',
yourKamytis:'Your kamytis',create:'Create kamyti',searchPh:'Search kamytis…',
all:'All',active:'Active',completed:'Completed',archived:'Archived',
members:'members',shares:'shares',share:'share',perShare:'per share',pot:'Pot',
nextTurn:'Next turn',due:'Due',cycle:'Cycle',of:'of',collectedOf:'collected',
emptyTitle:'No kamytis yet',emptyText:'Create your first committee, or add a sample to see how Kamyti works.',
sample:'Add sample kamyti',createFirst:'Create your first kamyti',noResults:'Nothing matches your search.',
logout:'Log out',refresh:'Refresh',back:'Back',
createTitle:'Create a kamyti',createSub:'Add the members, set the amount — Kamyti builds every month and turn for you.',
kamytiName:'Kamyti name',kamytiNamePh:'e.g. Family Committee 2027',currency:'Currency',
amountPerShare:'Amount per share / month',startDate:'Start date',dueDay:'Due day of month',
note:'Note (optional)',notePh:'Anything members should know…',
membersTitle:'Members',memberName:'Member name',phone:'Phone (optional)',phonePh:'07… or +44…',
addMember:'Add member',remove:'Remove',turnOrder:'Turn order',
asListed:'As listed',asListedD:'Turns follow the member order above.',
draw:'Draw (parchi)',drawD:'Kamyti shuffles the order fairly, like a ballot draw.',
summary:'Summary',totalShares:'Total shares',monthlyPot:'Monthly pot',duration:'Duration',
months:'months',ends:'Ends',createBtn:'Create kamyti',
errName:'Please give your kamyti a name.',errAmount:'Enter an amount above zero.',
errMembers:'Add at least two members with names.',errShares:'Total shares must be at least 2.',
errDate:'Please pick a start date.',errDueDay:'Due day must be between 1 and 31.',
errAuthFields:'Please fill in all fields.',errEmail:'That email does not look right.',
errPassword:'Password must be at least 6 characters.',
created:'Kamyti created',sampleCreated:'Sample kamyti added',
payments:'Payments',activity:'Activity',manage:'Manage',membersTab:'Members',
progress:'Progress',thisCycle:'This cycle',getsPot:'gets the pot',
payout:'Payout',payoutPaid:'Payout paid',markPayout:'Mark payout paid',undoPayout:'Undo payout',
paid:'Paid',partial:'Partial',pendingP:'Pending',markPaid:'Mark paid',undo:'Undo',edit:'Edit',
remind:'Remind',remaining:'remaining',paidOf:'paid of',
editPayment:'Edit payment',paidAmount:'Paid amount',method:'Method',save:'Save',cancel:'Cancel',
cash:'Cash',bank:'Bank transfer',card:'Card',other:'Other',
memberTotals:'Member totals',totalPaid:'Paid so far',stillToPay:'Still to pay',turnIn:'Turn in cycle',
editMember:'Edit member',saved:'Saved',deleted:'Kamyti deleted',
shareTitle:'Share read-only link',shareText:'Anyone with this link can view progress — no login, no phone numbers, no editing.',
enableShare:'Enable share link',disableShare:'Disable link',copyLink:'Copy link',copied:'Link copied',
sharedView:'Shared view · read only',
exportCsv:'Export CSV',printSummary:'Print summary',
editKamyti:'Edit kamyti',status:'Status',deleteKamyti:'Delete kamyti',
deleteWarn:'This permanently deletes the kamyti, its members and all payment records.',
deleteConfirm:'Yes, delete it',areYouSure:'Are you sure?',
noActivity:'No activity yet.',act_created:'Kamyti created',act_payment_paid:'Payment received',act_payment_updated:'Payment updated',act_payout_paid:'Pot payout given',act_payout_undone:'Payout undone',act_share_enabled:'Share link enabled',act_share_disabled:'Share link disabled',act_updated:'Kamyti updated',loading:'Loading…',retry:'Try again',
loadError:'Could not load. Check your connection and try again.',
notFound:'This link is not valid or sharing was turned off.',
goHome:'Go to Kamyti',paymentUpdated:'Payment updated',payoutUpdated:'Payout updated',
waMsg:(name,amt,kname,date)=>`Assalam-o-Alaikum ${name}, a gentle reminder: your kamyti payment of ${amt} for "${kname}" is due on ${date}. JazakAllah khair.`,
sampleName:'Sample Family Kamyti',sampleNote:'Sample — edit or delete any time.',
turn:'Turn',dueDate:'Due date',member:'Member',amount:'Amount',paidAt:'Paid on',
summaryFor:'Kamyti summary',generatedOn:'Generated on',
welcomeUser:(n)=>`Assalam-o-Alaikum, ${n}`,
cycleCollected:'collected this cycle',expected:'expected',
shareOn:'Share link enabled',shareOff:'Share link disabled',
confirmUndoPayout:'Undo this payout?',confirmUndoPay:'Mark this payment as unpaid again?',
yes:'Yes',close:'Close',viewOnly:'You are viewing a shared, read-only copy.'},
ur:{tagline:'کمیٹی کی بچت، خوبصورت انداز میں منظم',heroTitle:'آپ کی کمیٹی، اب ڈیجیٹل۔',
heroLine:'ہر مہینے سب حصہ ڈالتے ہیں، ایک رکن پوری رقم لیتا ہے — Kamyti ہر حصے، باری اور ادائیگی کا حساب رکھتی ہے۔',
feat1t:'باری بغیر کسی الجھن کے',feat1d:'ہر مہینے کی واضح ترتیب، تاکہ سب کو معلوم ہو اگلی باری کس کی ہے۔',
feat2t:'ہر ادائیگی درج',feat2d:'ادا شدہ، جزوی یا باقی — پورا حساب ایک نظر میں دیکھیں۔',
feat3t:'واٹس ایپ پر نرم یاد دہانی',feat3d:'ایک ٹیپ سے رقم اور تاریخ کے ساتھ شائستہ یاد دہانی بھیجیں۔',
login:'لاگ ان کریں',signup:'اکاؤنٹ بنائیں',welcomeBack:'خوش آمدید',joinTitle:'اپنی پہلی کمیٹی شروع کریں',
name:'آپ کا نام',email:'ای میل',password:'پاس ورڈ',passwordHint:'کم از کم 6 حروف۔',
noAccount:'Kamyti پر نئے ہیں؟',haveAccount:'پہلے سے اکاؤنٹ ہے؟',pleaseWait:'براہ کرم انتظار کریں…',
connected:'منسلک ہے',connecting:'رابطہ جانچا جا رہا ہے…',offline:'سرور ابھی دستیاب نہیں',
hello:'السلام علیکم',dashSub:'آپ کی کمیٹیوں کا حساب ایک نظر میں۔',
activeKamytis:'فعال کمیٹیاں',totalPot:'کل رقم (پاٹ)',collected:'وصول شدہ',pending:'باقی',
yourKamytis:'آپ کی کمیٹیاں',create:'کمیٹی بنائیں',searchPh:'کمیٹی تلاش کریں…',
all:'تمام',active:'فعال',completed:'مکمل',archived:'محفوظ شدہ',
members:'اراکین',shares:'حصے',share:'حصہ',perShare:'فی حصہ',pot:'کل رقم',
nextTurn:'اگلی باری',due:'آخری تاریخ',cycle:'مہینہ',of:'از',collectedOf:'وصول',
emptyTitle:'ابھی کوئی کمیٹی نہیں',emptyText:'اپنی پہلی کمیٹی بنائیں، یا نمونہ شامل کر کے دیکھیں کہ Kamyti کیسے کام کرتی ہے۔',
sample:'نمونہ کمیٹی شامل کریں',createFirst:'اپنی پہلی کمیٹی بنائیں',noResults:'آپ کی تلاش سے کچھ نہیں ملا۔',
logout:'لاگ آؤٹ',refresh:'تازہ کریں',back:'واپس',
createTitle:'کمیٹی بنائیں',createSub:'اراکین شامل کریں، رقم مقرر کریں — Kamyti ہر مہینہ اور باری خود بنا دے گی۔',
kamytiName:'کمیٹی کا نام',kamytiNamePh:'مثلاً خاندانی کمیٹی 2027',currency:'کرنسی',
amountPerShare:'فی حصہ ماہانہ رقم',startDate:'شروع کی تاریخ',dueDay:'مہینے کی آخری تاریخ (دن)',
note:'نوٹ (اختیاری)',notePh:'جو کچھ اراکین کو معلوم ہونا چاہیے…',
membersTitle:'اراکین',memberName:'رکن کا نام',phone:'فون (اختیاری)',phonePh:'07… یا +44…',
addMember:'رکن شامل کریں',remove:'حذف کریں',turnOrder:'باری کی ترتیب',
asListed:'فہرست کے مطابق',asListedD:'باری اوپر دی گئی ترتیب سے ہوگی۔',
draw:'قرعہ اندازی (پرچی)',drawD:'Kamyti ترتیب کو منصفانہ طور پر بدل دے گی، قرعے کی طرح۔',
summary:'خلاصہ',totalShares:'کل حصے',monthlyPot:'ماہانہ کل رقم',duration:'مدت',
months:'مہینے',ends:'اختتام',createBtn:'کمیٹی بنائیں',
errName:'براہ کرم کمیٹی کا نام لکھیں۔',errAmount:'صفر سے زیادہ رقم لکھیں۔',
errMembers:'ناموں کے ساتھ کم از کم دو اراکین شامل کریں۔',errShares:'کل حصے کم از کم 2 ہونے چاہئیں۔',
errDate:'براہ کرم شروع کی تاریخ منتخب کریں۔',errDueDay:'دن 1 سے 31 کے درمیان ہونا چاہیے۔',
errAuthFields:'براہ کرم تمام خانے پُر کریں۔',errEmail:'یہ ای میل درست نہیں لگتی۔',
errPassword:'پاس ورڈ کم از کم 6 حروف کا ہونا چاہیے۔',
created:'کمیٹی بن گئی',sampleCreated:'نمونہ کمیٹی شامل ہو گئی',
payments:'ادائیگیاں',activity:'سرگرمی',manage:'انتظام',membersTab:'اراکین',
progress:'پیش رفت',thisCycle:'اس مہینے',getsPot:'کو رقم ملے گی',
payout:'رقم کی ادائیگی',payoutPaid:'رقم ادا ہو گئی',markPayout:'رقم ادا شدہ نشان زد کریں',undoPayout:'ادائیگی واپس لیں',
paid:'ادا شدہ',partial:'جزوی',pendingP:'باقی',markPaid:'ادا شدہ کریں',undo:'واپس لیں',edit:'تبدیل کریں',
remind:'یاد دہانی',remaining:'باقی',paidOf:'ادا از',
editPayment:'ادائیگی تبدیل کریں',paidAmount:'ادا شدہ رقم',method:'طریقہ',save:'محفوظ کریں',cancel:'منسوخ کریں',
cash:'نقد',bank:'بینک ٹرانسفر',card:'کارڈ',other:'دیگر',
memberTotals:'اراکین کا حساب',totalPaid:'اب تک ادا',stillToPay:'ابھی باقی',turnIn:'باری مہینے میں',
editMember:'رکن تبدیل کریں',saved:'محفوظ ہو گیا',deleted:'کمیٹی حذف ہو گئی',
shareTitle:'صرف دیکھنے کا لنک بانٹیں',shareText:'جس کے پاس یہ لنک ہو وہ پیش رفت دیکھ سکتا ہے — لاگ ان نہیں، فون نمبر نہیں، تبدیلی نہیں۔',
enableShare:'لنک فعال کریں',disableShare:'لنک بند کریں',copyLink:'لنک کاپی کریں',copied:'لنک کاپی ہو گیا',
sharedView:'مشترکہ منظر · صرف دیکھنے کے لیے',
exportCsv:'CSV برآمد کریں',printSummary:'خلاصہ پرنٹ کریں',
editKamyti:'کمیٹی تبدیل کریں',status:'حالت',deleteKamyti:'کمیٹی حذف کریں',
deleteWarn:'اس سے کمیٹی، اس کے اراکین اور تمام ادائیگیوں کا ریکارڈ مستقل حذف ہو جائے گا۔',
deleteConfirm:'جی ہاں، حذف کریں',areYouSure:'کیا آپ کو یقین ہے؟',
noActivity:'ابھی کوئی سرگرمی نہیں۔',act_created:'کمیٹی بنائی گئی',act_payment_paid:'ادائیگی موصول ہوئی',act_payment_updated:'ادائیگی تازہ ہوئی',act_payout_paid:'رقم ادا کر دی گئی',act_payout_undone:'ادائیگی واپس لی گئی',act_share_enabled:'لنک فعال کیا گیا',act_share_disabled:'لنک بند کیا گیا',act_updated:'کمیٹی تازہ ہوئی',loading:'لوڈ ہو رہا ہے…',retry:'دوبارہ کوشش کریں',
loadError:'لوڈ نہیں ہو سکا۔ اپنا رابطہ جانچ کر دوبارہ کوشش کریں۔',
notFound:'یہ لنک درست نہیں یا بانٹنا بند کر دیا گیا ہے۔',
goHome:'Kamyti پر جائیں',paymentUpdated:'ادائیگی تازہ ہو گئی',payoutUpdated:'رقم کی ادائیگی تازہ ہو گئی',
waMsg:(name,amt,kname,date)=>`السلام علیکم ${name}، نرم یاد دہانی: آپ کی کمیٹی "${kname}" کی ${amt} کی ادائیگی ${date} کو واجب ہے۔ جزاک اللہ خیر۔`,
sampleName:'نمونہ خاندانی کمیٹی',sampleNote:'نمونہ — کسی بھی وقت تبدیل یا حذف کریں۔',
turn:'باری',dueDate:'آخری تاریخ',member:'رکن',amount:'رقم',paidAt:'ادائیگی کی تاریخ',
summaryFor:'کمیٹی کا خلاصہ',generatedOn:'تیار کیا گیا',
welcomeUser:(n)=>`السلام علیکم، ${n}`,
cycleCollected:'اس مہینے وصول',expected:'متوقع',
shareOn:'لنک فعال ہو گیا',shareOff:'لنک بند ہو گیا',
confirmUndoPayout:'کیا یہ ادائیگی واپس لیں؟',confirmUndoPay:'کیا اس ادائیگی کو دوبارہ غیر ادا شدہ کریں؟',
yes:'جی ہاں',close:'بند کریں',viewOnly:'آپ مشترکہ، صرف دیکھنے والی نقل دیکھ رہے ہیں۔'}
};

Object.assign(I18N.en,{
username:'Username',usernameHint:'3–20 characters: lowercase letters, numbers, dot or underscore. Friends invite you with @username.',
usernamePh:'e.g. ahmar.k',errUsername:'Username must be 3–20 characters: lowercase letters, numbers, . or _',
setUsernameTitle:'Choose your username',setUsernameText:'So hosts can invite you to their committee by @username.',
setUsernameBtn:'Save username',usernameSaved:'Username saved',later:'Later',
hosted:'Hosted by me',joinedTab:'Joined',host:'Host',memberRole:'Member',open:'Open — not started',
scanQr:'Scan QR',scanTitle:'Scan QR code',scanText:'Point your camera at a Kamyti QR code — join a committee or mark your payment paid.',
scanManual:'Or paste the code',scanManualBtn:'Use code',cameraError:'Camera could not be opened. Allow camera access, or paste the code below.',
unknownQr:'That is not a Kamyti QR code. Keep scanning…',qrJoined:'You joined the committee!',qrAlreadyMember:'You are already a member of this committee.',
qrPaid:'Payment marked as paid. JazakAllah!',qrAlreadyPaid:'This cycle is already marked paid.',
invitationsTitle:'Committee invitations',invitedYou:(h)=>h+' invited you to join',accept:'Accept',reject:'Reject',
inviteAccepted:'Invitation accepted',inviteRejected:'Invitation rejected',
inviteTitle:'Invite members',inviteText:'Share the link, invite by @username, or let members scan the join QR inside the Kamyti app.',
inviteLink:'Committee invite link',copyInviteLink:'Copy invite link',regenLink:'New link',regenQr:'New QR',
inviteByUsername:'Invite by username',inviteUsernamePh:'Search @username…',sendInvite:'Send invite',inviteSent:'Invitation sent',
joinQrTitle:'Join QR',joinQrText:'Members scan this inside the Kamyti app to join instantly. It does not work with an outside scanner.',
regenDone:'New code generated',sharesLabel:'Shares',
statusOpenTitle:'Committee is open',statusOpenText:'Invite your members, then start the committee when everyone is in. After starting, removal needs settlement and member approval.',
startCommittee:'Start committee',startConfirmTitle:'Start this committee?',startConfirmText:'Turns and payments will be locked in. After starting, a member can only be removed with settlement and their approval.',
started:'Committee started',statusActiveTitle:'Committee is running',statusActiveText:'Collect payments each cycle. Show the payment QR and members scan it in the app to mark themselves paid.',
completedTitle:'Committee completed',deletesIn:(n)=>'These records will be deleted in '+n+(n===1?' day.':' days.'),
deletesToday:'These records will be deleted today.',exportBefore:'Export the CSV or print the summary before then if you need a copy.',
addMemberManual:'Add member manually',addMemberText:'Add someone without an account, or a late member after starting — past collections can still be recorded for them.',
memberAdded:'Member added',removeMember:'Remove member',cancelInvite:'Cancel invitation',
removeConfirm:(n)=>'Remove '+n+' from this committee?',memberRemoved:'Member removed',
st_joined:'Joined',st_invited:'Invited',st_manual:'Manual',st_rejected:'Rejected',st_expired:'Expired',
showPayQr:'Show payment QR',payQrTitle:'Payment QR',payQrText:'The member scans this inside the Kamyti app and is marked paid for this cycle automatically.',
payQrCycle:(n,name)=>'Cycle '+n+' · '+name+' gets the pot',paidLocked:'Paid — locked',viaQr:'via QR scan',
collectionSettings:'Collection & draw settings',collectionFreq:'Collection',perMonth:'Per month',perDay:'Per day',perHalfMonth:'Half month',
collectionDate:'Collection date (day of month)',collectionDayDaily:'Collection day (start day)',
collectionDate1:'Collection date 1 (day of month)',collectionDate2:'Collection date 2 (day of month)',
drawPeriod:'Draw (pot) period',drawMonthly:'Monthly',drawHalf:'Half month',drawDate:'Draw date (day of month)',
drawDate1:'Draw date 1 (day of month)',drawDate2:'Draw date 2 (day of month)',
errTwoDates:'Half month needs two different dates (1-31).',
halfMonthHint:'Two dates every month — half the monthly amount is collected on each date.',
halfDrawHint:'The pot is given twice a month, on these two dates.',
amountPerShareDaily:'Amount per share / day',amountPerShareMonthly:'Amount per share / month',
collectionsPerDraw:'Collections per draw',potPerDraw:'Pot per draw',draws:'draws',approxMonths:'approx. months',
createInvite:'Create & invite members',createStart:'Create & start now',
createInviteD:'Open committee — invite by link, username or QR, then start when ready.',
createStartD:'Lock members and turns now and start collecting.',
membersOptional:'Manual members (optional)',membersOptionalText:'You can skip this and invite people after creating. Add names here for members without an account.',
errStartShares:'To start now you need at least 2 shares. Add members, or create & invite instead.',
myStatus:'My status',myShares:'My shares',myTurn:'My turn',myPayments:'My payments',myHistory:'My payment history',
scanPayQr:'Scan payment QR',committeeInfo:'Committee info',hostedBy:(n)=>'Host: '+n,
settingsLine:(cf,cd,dp,dd)=>'Collection: '+cf+' (day '+cd+') · Draw: '+dp+' (day '+dd+')',
settingsColl:'Collection',settingsDraw:'Draw',settingsDay:'day',settingsDays:'days',
freq_monthly:'monthly',freq_daily:'daily',freq_half:'half month',draw_monthly:'monthly',draw_half:'half month',
joinPromptTitle:'Join this committee?',joinToView:'Log in or create an account to join this committee.',
joinBtn:'Join committee',rejectBtn:'Reject',alreadyMemberText:'You are already a member of this committee.',
youHostText:'You are the host of this committee.',openCommittee:'Open committee',joinedCommittee:'You joined the committee!',
joinRejected:'Invitation rejected',membersCount:(n)=>n+' members',waitingStart:'Waiting for the host to start this committee.',
noJoined:'You have not joined any committee yet. Scan a join QR or open an invite link.',
noHosted:'You are not hosting any committee yet.',
act_member_invited:'Member invited',act_member_joined:'Member joined',act_member_rejected:'Invitation rejected',
act_member_removed:'Member removed',act_member_added:'Member added',act_started:'Committee started',
act_invite_regenerated:'Invite code regenerated',act_payment_qr_paid:'Payment marked via QR',
act_joined_via_qr:'Member joined via QR',act_joined_via_link:'Member joined via link',act_completed:'Committee completed',
act_invitation_accepted:'Invitation accepted',act_invitation_rejected:'Invitation rejected'
});
Object.assign(I18N.ur,{
username:'یوزر نیم',usernameHint:'3 سے 20 حروف: چھوٹے انگریزی حروف، نمبر، نقطہ یا انڈر اسکور۔ دوست آپ کو @username سے دعوت دیں گے۔',
usernamePh:'مثلاً ahmar.k',errUsername:'یوزر نیم 3 سے 20 حروف کا ہو: چھوٹے حروف، نمبر، . یا _',
setUsernameTitle:'اپنا یوزر نیم منتخب کریں',setUsernameText:'تاکہ میزبان آپ کو @username سے اپنی کمیٹی میں دعوت دے سکیں۔',
setUsernameBtn:'یوزر نیم محفوظ کریں',usernameSaved:'یوزر نیم محفوظ ہو گیا',later:'بعد میں',
hosted:'میری کمیٹیاں',joinedTab:'شامل کمیٹیاں',host:'میزبان',memberRole:'رکن',open:'کھلی — شروع نہیں ہوئی',
scanQr:'QR اسکین کریں',scanTitle:'QR کوڈ اسکین کریں',scanText:'کیمرہ Kamyti QR کوڈ کی طرف کریں — کمیٹی میں شامل ہوں یا ادائیگی ادا شدہ کریں۔',
scanManual:'یا کوڈ یہاں لکھیں',scanManualBtn:'کوڈ استعمال کریں',cameraError:'کیمرہ نہیں کھل سکا۔ کیمرے کی اجازت دیں، یا نیچے کوڈ لکھیں۔',
unknownQr:'یہ Kamyti QR کوڈ نہیں ہے۔ اسکین جاری رکھیں…',qrJoined:'آپ کمیٹی میں شامل ہو گئے!',qrAlreadyMember:'آپ پہلے سے اس کمیٹی کے رکن ہیں۔',
qrPaid:'ادائیگی ادا شدہ ہو گئی۔ جزاک اللہ!',qrAlreadyPaid:'اس مہینے کی ادائیگی پہلے سے ادا شدہ ہے۔',
invitationsTitle:'کمیٹی کی دعوتیں',invitedYou:(h)=>h+' نے آپ کو شامل ہونے کی دعوت دی ہے',accept:'قبول کریں',reject:'رد کریں',
inviteAccepted:'دعوت قبول ہو گئی',inviteRejected:'دعوت رد کر دی گئی',
inviteTitle:'اراکین کو دعوت دیں',inviteText:'لنک بھیجیں، @username سے دعوت دیں، یا اراکین Kamyti ایپ میں جوائن QR اسکین کریں۔',
inviteLink:'کمیٹی کا دعوتی لنک',copyInviteLink:'دعوتی لنک کاپی کریں',regenLink:'نیا لنک',regenQr:'نیا QR',
inviteByUsername:'یوزر نیم سے دعوت',inviteUsernamePh:'@username تلاش کریں…',sendInvite:'دعوت بھیجیں',inviteSent:'دعوت بھیج دی گئی',
joinQrTitle:'جوائن QR',joinQrText:'اراکین یہ Kamyti ایپ کے اندر اسکین کر کے فوراً شامل ہوتے ہیں۔ باہر کے اسکینر سے یہ کام نہیں کرے گا۔',
regenDone:'نیا کوڈ بن گیا',sharesLabel:'حصے',
statusOpenTitle:'کمیٹی کھلی ہے',statusOpenText:'اراکین کو دعوت دیں، پھر جب سب شامل ہو جائیں تو کمیٹی شروع کریں۔ شروع ہونے کے بعد اراکین حذف نہیں ہو سکتے۔',
startCommittee:'کمیٹی شروع کریں',startConfirmTitle:'کیا کمیٹی شروع کریں؟',startConfirmText:'باریاں اور ادائیگیاں طے ہو جائیں گی۔ شروع ہونے کے بعد اراکین حذف نہیں ہو سکتے — نئے اراکین پھر بھی شامل ہو سکتے ہیں۔',
started:'کمیٹی شروع ہو گئی',statusActiveTitle:'کمیٹی چل رہی ہے',statusActiveText:'ہر مہینے ادائیگیاں وصول کریں۔ ادائیگی QR دکھائیں، اراکین ایپ میں اسکین کر کے خود کو ادا شدہ کریں گے۔',
completedTitle:'کمیٹی مکمل ہو گئی',deletesIn:(n)=>'یہ ریکارڈ '+n+' دن میں حذف ہو جائے گا۔',
deletesToday:'یہ ریکارڈ آج حذف ہو جائے گا۔',exportBefore:'اگر نقل چاہیے تو اس سے پہلے CSV برآمد یا خلاصہ پرنٹ کر لیں۔',
addMemberManual:'رکن دستی طور پر شامل کریں',addMemberText:'بغیر اکاؤنٹ والا رکن شامل کریں، یا شروع ہونے کے بعد دیر سے آنے والا رکن — اس کی پچھلی ادائیگیاں بھی درج ہو سکتی ہیں۔',
memberAdded:'رکن شامل ہو گیا',removeMember:'رکن حذف کریں',cancelInvite:'دعوت منسوخ کریں',
removeConfirm:(n)=>'کیا '+n+' کو اس کمیٹی سے حذف کریں؟',memberRemoved:'رکن حذف ہو گیا',
st_joined:'شامل',st_invited:'مدعو',st_manual:'دستی',st_rejected:'رد شدہ',st_expired:'میعاد ختم',
showPayQr:'ادائیگی QR دکھائیں',payQrTitle:'ادائیگی QR',payQrText:'رکن یہ Kamyti ایپ کے اندر اسکین کرے گا اور اس مہینے کے لیے خود بخود ادا شدہ ہو جائے گا۔',
payQrCycle:(n,name)=>'مہینہ '+n+' · '+name+' کو رقم ملے گی',paidLocked:'ادا شدہ — مقفل',viaQr:'QR اسکین سے',
collectionSettings:'وصولی اور قرعے کی ترتیبات',collectionFreq:'وصولی',perMonth:'ماہانہ',perDay:'روزانہ',perHalfMonth:'آدھا مہینہ',
collectionDate:'وصولی کی تاریخ (مہینے کا دن)',collectionDayDaily:'وصولی کا دن (شروع کا دن)',
collectionDate1:'وصولی تاریخ 1 (مہینے کا دن)',collectionDate2:'وصولی تاریخ 2 (مہینے کا دن)',
drawPeriod:'قرعے (رقم) کا دورانیہ',drawMonthly:'ماہانہ',drawHalf:'آدھا مہینہ',drawDate:'قرعے کی تاریخ (مہینے کا دن)',
drawDate1:'قرعہ تاریخ 1 (مہینے کا دن)',drawDate2:'قرعہ تاریخ 2 (مہینے کا دن)',
errTwoDates:'آدھے مہینے کے لیے دو مختلف تاریخیں چاہئیں (1 سے 31)۔',
halfMonthHint:'ہر مہینے دو تاریخیں — ہر تاریخ پر ماہانہ رقم کا آدھا وصول ہوگا۔',
halfDrawHint:'رقم مہینے میں دو بار، ان دو تاریخوں پر دی جائے گی۔',
amountPerShareDaily:'فی حصہ روزانہ رقم',amountPerShareMonthly:'فی حصہ ماہانہ رقم',
collectionsPerDraw:'فی قرعہ وصولیاں',potPerDraw:'فی قرعہ کل رقم',draws:'قرعے',approxMonths:'تقریباً مہینے',
createInvite:'بنائیں اور دعوت دیں',createStart:'بنائیں اور ابھی شروع کریں',
createInviteD:'کھلی کمیٹی — لنک، یوزر نیم یا QR سے دعوت دیں، پھر تیار ہونے پر شروع کریں۔',
createStartD:'اراکین اور باریاں ابھی طے کریں اور وصولی شروع کریں۔',
membersOptional:'دستی اراکین (اختیاری)',membersOptionalText:'یہ چھوڑ سکتے ہیں اور بنانے کے بعد دعوت دے سکتے ہیں۔ بغیر اکاؤنٹ والے اراکین کے نام یہاں لکھیں۔',
errStartShares:'ابھی شروع کرنے کے لیے کم از کم 2 حصے چاہئیں۔ اراکین شامل کریں، یا بنا کر دعوت دیں۔',
myStatus:'میری حالت',myShares:'میرے حصے',myTurn:'میری باری',myPayments:'میری ادائیگیاں',myHistory:'میری ادائیگیوں کا ریکارڈ',
scanPayQr:'ادائیگی QR اسکین کریں',committeeInfo:'کمیٹی کی معلومات',hostedBy:(n)=>'میزبان: '+n,
settingsLine:(cf,cd,dp,dd)=>'وصولی: '+cf+' (دن '+cd+') · قرعہ: '+dp+' (دن '+dd+')',
settingsColl:'وصولی',settingsDraw:'قرعہ',settingsDay:'دن',settingsDays:'دن',
freq_monthly:'ماہانہ',freq_daily:'روزانہ',freq_half:'آدھا مہینہ',draw_monthly:'ماہانہ',draw_half:'آدھا مہینہ',
joinPromptTitle:'کیا اس کمیٹی میں شامل ہوں؟',joinToView:'اس کمیٹی میں شامل ہونے کے لیے لاگ ان کریں یا اکاؤنٹ بنائیں۔',
joinBtn:'کمیٹی میں شامل ہوں',rejectBtn:'رد کریں',alreadyMemberText:'آپ پہلے سے اس کمیٹی کے رکن ہیں۔',
youHostText:'آپ اس کمیٹی کے میزبان ہیں۔',openCommittee:'کمیٹی کھولیں',joinedCommittee:'آپ کمیٹی میں شامل ہو گئے!',
joinRejected:'دعوت رد کر دی گئی',membersCount:(n)=>n+' اراکین',waitingStart:'میزبان کے کمیٹی شروع کرنے کا انتظار ہے۔',
noJoined:'آپ ابھی کسی کمیٹی میں شامل نہیں ہوئے۔ جوائن QR اسکین کریں یا دعوتی لنک کھولیں۔',
noHosted:'آپ ابھی کسی کمیٹی کے میزبان نہیں ہیں۔',
act_member_invited:'رکن کو دعوت دی گئی',act_member_joined:'رکن شامل ہوا',act_member_rejected:'دعوت رد ہوئی',
act_member_removed:'رکن حذف ہوا',act_member_added:'رکن شامل کیا گیا',act_started:'کمیٹی شروع ہوئی',
act_invite_regenerated:'دعوتی کوڈ نیا بنایا گیا',act_payment_qr_paid:'QR سے ادائیگی ادا شدہ ہوئی',
act_joined_via_qr:'رکن QR سے شامل ہوا',act_joined_via_link:'رکن لنک سے شامل ہوا',act_completed:'کمیٹی مکمل ہوئی',
act_invitation_accepted:'دعوت قبول ہوئی',act_invitation_rejected:'دعوت رد ہوئی'
});

Object.assign(I18N.en,{
hostedByMe:'Hosted by me',allCommittees:'All committees',live:'Live',
missing:'Missing',upcoming:'Upcoming',today:'Today',
missingBadge:(n,amt)=>n+' missing · '+amt,
missingSummary:(n,amt)=>n+(n===1?' missing payment':' missing payments')+' · '+amt+' still to collect',
myMissingSummary:(n,amt)=>'You have '+n+(n===1?' missing payment':' missing payments')+' · '+amt,
joinById:'Join with committee ID',joinByIdText:'Ask the host for the committee ID, search it, and request to join. The host approves you.',
enterCommitteeId:'Enter committee ID (KMT-…)',searchBtn:'Search',committeeId:'Committee ID',
requestJoin:'Request to join',requestSent:'Request sent — the host will approve you.',
alreadyRequestedText:'Your request is waiting for the host to approve.',
joinRequestsTitle:'Join requests',requestedToJoin:(n)=>n+' requested to join',
approve:'Approve',requestApproved:'Request approved',requestRejected:'Request rejected',
st_requested:'Requested',copyCommitteeId:'Copy ID',
shareIdText:(name,code)=>'Join my committee "'+name+'" on Kamyti. Committee ID: '+code+' — search this ID in the app and request to join.',
shareIdBtn:'Copy share text',committeeIdText:'Members can search this ID in the app and request to join. You approve each request.',
yourRole:'Your role in this committee',hostMember:'Host + member',hostMemberD:'I also pay every collection and get my own turn.',
justHost:'Just host',justHostD:'I only manage the committee — I do not pay or take a turn.',
yourShares:'Your shares',hostSharesRow:'Your shares (host)',
markPayoutGiven:'Mark payout given',payoutPending:'Payout pending',
payoutGivenWaiting:(n)=>'Given — waiting for '+n+' to confirm receipt',
waitingConfirm:'Waiting for confirmation',payoutConfirmed:'Confirmed received',
confirmReceived:'Confirm received',hostMarkedPayout:'Host marked your payout as given',
hostMarkedPayoutText:(amt)=>'Please confirm you received '+amt+'.',
payoutConfirmedToast:'Payout confirmed. JazakAllah!',payoutGivenNote:'The member will confirm receipt in the app.',
dailyRecords:'Daily collection records',collectionDateLabel:'Collection date',
qrPaidOn:(d)=>'Paid for '+d+'.',qrRemainingMissing:(n,amt)=>n+' still missing ('+amt+').',
act_join_requested:'Join requested',act_join_approved:'Join request approved',act_join_rejected:'Join request rejected',
act_payout_confirmed:'Payout confirmed received',act_payout_given:'Payout marked given',
noCommittees:'No committees yet. Create one, scan a QR, or join with a committee ID.'
});
Object.assign(I18N.ur,{
hostedByMe:'میری میزبانی میں',allCommittees:'تمام کمیٹیاں',live:'لائیو',
missing:'رہ گئی',upcoming:'آنے والی',today:'آج',
missingBadge:(n,amt)=>n+' رہ گئیں · '+amt,
missingSummary:(n,amt)=>n+' ادائیگیاں رہ گئیں · '+amt+' وصول کرنا باقی ہے',
myMissingSummary:(n,amt)=>'آپ کی '+n+' ادائیگیاں رہ گئی ہیں · '+amt,
joinById:'کمیٹی آئی ڈی سے شامل ہوں',joinByIdText:'میزبان سے کمیٹی آئی ڈی لیں، تلاش کریں اور شامل ہونے کی درخواست بھیجیں۔ میزبان منظور کرے گا۔',
enterCommitteeId:'کمیٹی آئی ڈی لکھیں (KMT-…)',searchBtn:'تلاش کریں',committeeId:'کمیٹی آئی ڈی',
requestJoin:'شامل ہونے کی درخواست',requestSent:'درخواست بھیج دی گئی — میزبان منظور کرے گا۔',
alreadyRequestedText:'آپ کی درخواست میزبان کی منظوری کے انتظار میں ہے۔',
joinRequestsTitle:'شامل ہونے کی درخواستیں',requestedToJoin:(n)=>n+' نے شامل ہونے کی درخواست دی ہے',
approve:'منظور کریں',requestApproved:'درخواست منظور ہو گئی',requestRejected:'درخواست رد کر دی گئی',
st_requested:'درخواست دی',copyCommitteeId:'آئی ڈی کاپی کریں',
shareIdText:(name,code)=>'Kamyti پر میری کمیٹی "'+name+'" میں شامل ہوں۔ کمیٹی آئی ڈی: '+code+' — ایپ میں یہ آئی ڈی تلاش کر کے شامل ہونے کی درخواست بھیجیں۔',
shareIdBtn:'شیئر متن کاپی کریں',committeeIdText:'اراکین ایپ میں یہ آئی ڈی تلاش کر کے شامل ہونے کی درخواست دے سکتے ہیں۔ ہر درخواست آپ منظور کرتے ہیں۔',
yourRole:'اس کمیٹی میں آپ کا کردار',hostMember:'میزبان + رکن',hostMemberD:'میں بھی ہر وصولی میں ادائیگی کروں گا اور میری اپنی باری بھی ہوگی۔',
justHost:'صرف میزبان',justHostD:'میں صرف کمیٹی چلاؤں گا — ادائیگی یا باری نہیں لوں گا۔',
yourShares:'آپ کے حصے',hostSharesRow:'آپ کے حصے (میزبان)',
markPayoutGiven:'رقم دی گئی نشان زد کریں',payoutPending:'رقم باقی ہے',
payoutGivenWaiting:(n)=>'دے دی گئی — '+n+' کی تصدیق کا انتظار ہے',
waitingConfirm:'تصدیق کا انتظار',payoutConfirmed:'وصولی کی تصدیق ہو گئی',
confirmReceived:'وصولی کی تصدیق کریں',hostMarkedPayout:'میزبان نے آپ کی رقم دی گئی نشان زد کی ہے',
hostMarkedPayoutText:(amt)=>'براہ کرم تصدیق کریں کہ آپ کو '+amt+' مل گئے ہیں۔',
payoutConfirmedToast:'رقم کی تصدیق ہو گئی۔ جزاک اللہ!',payoutGivenNote:'رکن ایپ میں وصولی کی تصدیق کرے گا۔',
dailyRecords:'روزانہ وصولی کا ریکارڈ',collectionDateLabel:'وصولی کی تاریخ',
qrPaidOn:(d)=>d+' کی ادائیگی ہو گئی۔',qrRemainingMissing:(n,amt)=>n+' ابھی رہ گئی ہیں ('+amt+')۔',
act_join_requested:'شامل ہونے کی درخواست آئی',act_join_approved:'درخواست منظور ہوئی',act_join_rejected:'درخواست رد ہوئی',
act_payout_confirmed:'رقم کی وصولی کی تصدیق ہوئی',act_payout_given:'رقم دی گئی نشان زد ہوئی',
noCommittees:'ابھی کوئی کمیٹی نہیں۔ بنائیں، QR اسکین کریں، یا کمیٹی آئی ڈی سے شامل ہوں۔'
});

Object.assign(I18N.en,{
drawNo:(n)=>'Draw #'+n,noDrawYet:'No draw yet',you:'You',hostBadge:'Host',
calendarTitle:'Collection calendar',calendarDailyText:'Tap a day block to see that day\u2019s collections and payment QR.',
calendarMonthlyText:'Tap a month block to see that month\u2019s collections and payment QR.',
calendarHalfText:'Tap a date block to see that collection date\u2019s payments and payment QR.',
halfContribution:'Half-month collection',settingsLockedNote:'Collection & draw settings can only be changed before the committee starts.',
loadMore:'Load more',dayDetail:'Day detail',monthDetail:'Month detail',backToCalendar:'Back to calendar',
expectedLabel:'Expected',collectedLabel:'Collected',missingLabel:'Missing',paidCount:(a,b)=>a+'/'+b+' paid',
othersHidden:'Other members\u2019 payments are hidden — you only see your own.',
payQrForDay:'Payment QR for this day',payQrDayText:(d)=>'Member scans inside the app and is marked paid for '+d+'.',
payQrForMonth:'Payment QR for this month',payQrMonthText:(d)=>'Member scans inside the app and is marked paid for '+d+'.',
completeBlock:'Complete',hostFirst:'Host first',hostFirstD:'My 1 share is always the first draw; my other shares go in the middle and last. Remaining turns are random, never consecutive for one person.',
randomDraw:'Random draw',randomDrawD:'All turns are shuffled fairly, like a parchi draw — one person never gets consecutive draws.',
hostFirstHint:'Host first needs Host + member — switched on for you.',
editWarn:'This edit will be saved in activity and shown in the member\u2019s payment history.',
edited:'Edited',paymentEditedNote:'Edited by host',
collectPoolFirst:(col,exp,miss)=>'Collect the full pool first ('+col+' / '+exp+(miss?', '+miss+' missing':'')+')',
poolCollected:'Pool collected',
settlementTitle:'Removal settlement',paidIn:'Paid in',payoutReceived:'Payout received',netLabel:'Net',
hostReturns:(amt,n)=>'You must return '+amt+' to '+n+' before removal.',
memberReturns:(amt,n)=>n+' must return '+amt+' to you before removal.',
nothingToSettle:'Nothing to settle — no money is owed either way.',
settlementDone:'Settlement done / money received',sendRemoval:'Send removal request',
removalSent:'Removal request sent — member must approve in their panel.',
removalAwaiting:'Removal awaiting member approval',removalTitle:'Removal request',
removalPanelText:(h,k)=>h+' wants to remove you from '+k+'. Check the settlement, then accept or reject.',
acceptRemoval:'Accept removal',rejectRemoval:'Reject removal',
removalAccepted:'You have been removed from the committee.',removalRejected:'Removal rejected.',
removalBannerTitle:'Host requested your removal',
act_payment_edited:'Payment edited by host',act_removal_requested:'Member removal requested',
act_removal_rejected:'Member removal rejected',act_removal_accepted:'Member removal accepted',
act_member_removed:'Member removed',loadingMore:'Loading…',showingOf:(a,b)=>'Showing '+a+' of '+b,
universalPayQr:'Universal payment QR',universalPayQrText:'Enter the amount the member is paying. When they scan, it is allocated automatically to their oldest payments first — full payments first, then a partial.',
enterPayAmount:'Payment amount',generateQr:'Generate QR',amountInvalid:'Enter an amount above zero.',
waitingScan:'Waiting for member to scan…',qrExpiresIn:(s)=>'Expires in '+s+'s',qrExpired:'This QR has expired.',
regenerateQr:'Generate new QR',shareAmount:(a)=>'1 share = '+a,
qrUsedToast:(name,amt,n)=>name+' paid '+amt+' — '+n+' payment'+(n===1?'':'s')+' allocated',
allocSummary:(full,partial)=>full+' full'+(partial?', '+partial+' partial':''),
leftoverNote:(a)=>a+' left over (nothing more due)',
paidAllocToast:(amt,full,partial)=>'Paid '+amt+': '+full+' payment'+(full===1?'':'s')+' full'+(partial?', '+partial+' partial':''),
inviteFoldedHint:'Committee ID, link, username invite and join QR',
reshuffleDraws:'Reshuffle draws',reshuffleText:'Reshuffle is only possible before the committee starts. The planned draw order will change now and locks once you start the committee. No member will get consecutive draws.',reshuffleDone:'Draws reshuffled.',act_draws_reshuffled:'Draws reshuffled',
plannedDrawOrder:'Planned draw order',plannedDrawText:'Draws will follow this order. You can reshuffle until the committee starts — after starting, the order is locked.',plannedDrawTextMember:'Draws will follow this order once the committee starts. The host can reshuffle it until then.',reshuffleListedNote:'Draw order is set as listed, so reshuffle is not available.',drawOrderLocks:'Draw order locks when the committee starts.',
showSection:'Show',hideSection:'Hide'
});
Object.assign(I18N.ur,{
drawNo:(n)=>'قرعہ #'+n,noDrawYet:'ابھی قرعہ نہیں',you:'آپ',hostBadge:'میزبان',
calendarTitle:'وصولی کیلنڈر',calendarDailyText:'دن کے بلاک پر ٹیپ کریں — اس دن کی وصولی اور ادائیگی QR دیکھیں۔',
calendarMonthlyText:'مہینے کے بلاک پر ٹیپ کریں — اس مہینے کی وصولی اور ادائیگی QR دیکھیں۔',
calendarHalfText:'تاریخ کے بلاک پر ٹیپ کریں — اس وصولی تاریخ کی ادائیگیاں اور ادائیگی QR دیکھیں۔',
halfContribution:'آدھے مہینے کی وصولی',settingsLockedNote:'وصولی اور قرعے کی ترتیبات صرف کمیٹی شروع ہونے سے پہلے بدلی جا سکتی ہیں۔',
loadMore:'مزید دکھائیں',dayDetail:'دن کی تفصیل',monthDetail:'مہینے کی تفصیل',backToCalendar:'کیلنڈر پر واپس',
expectedLabel:'متوقع',collectedLabel:'وصول شدہ',missingLabel:'رہ گئی',paidCount:(a,b)=>a+'/'+b+' ادا شدہ',
othersHidden:'دوسرے اراکین کی ادائیگیاں پوشیدہ ہیں — آپ صرف اپنی دیکھتے ہیں۔',
payQrForDay:'اس دن کا ادائیگی QR',payQrDayText:(d)=>'رکن ایپ میں اسکین کرے گا اور '+d+' کی ادائیگی ادا شدہ ہو جائے گی۔',
payQrForMonth:'اس مہینے کا ادائیگی QR',payQrMonthText:(d)=>'رکن ایپ میں اسکین کرے گا اور '+d+' کی ادائیگی ادا شدہ ہو جائے گی۔',
completeBlock:'مکمل',hostFirst:'میزبان پہلے',hostFirstD:'میرا 1 حصہ ہمیشہ پہلا قرعہ ہوگا؛ میرے باقی حصے درمیان اور آخر میں ہوں گے۔ باقی باریاں بے ترتیب ہوں گی، کسی ایک کی لگاتار باریاں نہیں آئیں گی۔',
randomDraw:'بے ترتیب قرعہ',randomDrawD:'تمام باریاں پرچی کی طرح منصفانہ طور پر بدلی جائیں گی — کسی ایک رکن کی لگاتار باریاں نہیں آئیں گی۔',
hostFirstHint:'میزبان پہلے کے لیے میزبان + رکن ضروری ہے — آپ کے لیے آن کر دیا گیا۔',
editWarn:'یہ تبدیلی سرگرمی میں محفوظ ہوگی اور رکن کی ادائیگی تاریخ میں نظر آئے گی۔',
edited:'تبدیل شدہ',paymentEditedNote:'میزبان نے تبدیل کیا',
collectPoolFirst:(col,exp,miss)=>'پہلے پوری رقم وصول کریں ('+col+' / '+exp+(miss?'، '+miss+' رہ گئی':'')+')',
poolCollected:'رقم وصول شدہ',
settlementTitle:'حذف کا حساب',paidIn:'ادا کیا',payoutReceived:'رقم ملی',netLabel:'خالص',
hostReturns:(amt,n)=>'حذف سے پہلے آپ کو '+amt+' '+n+' کو واپس کرنے ہیں۔',
memberReturns:(amt,n)=>n+' کو حذف سے پہلے '+amt+' آپ کو واپس کرنے ہیں۔',
nothingToSettle:'کوئی حساب باقی نہیں — کسی طرف رقم نہیں بنتی۔',
settlementDone:'حساب مکمل / رقم مل گئی',sendRemoval:'حذف کی درخواست بھیجیں',
removalSent:'حذف کی درخواست بھیج دی گئی — رکن اپنے پینل سے منظور کرے گا۔',
removalAwaiting:'رکن کی منظوری کا انتظار ہے',removalTitle:'حذف کی درخواست',
removalPanelText:(h,k)=>h+' آپ کو '+k+' سے حذف کرنا چاہتا ہے۔ حساب دیکھ کر قبول یا رد کریں۔',
acceptRemoval:'حذف قبول کریں',rejectRemoval:'حذف رد کریں',
removalAccepted:'آپ کمیٹی سے حذف ہو گئے ہیں۔',removalRejected:'حذف رد کر دیا گیا۔',
removalBannerTitle:'میزبان نے آپ کے حذف کی درخواست دی ہے',
act_payment_edited:'میزبان نے ادائیگی تبدیل کی',act_removal_requested:'رکن کے حذف کی درخواست',
act_removal_rejected:'رکن کا حذف رد ہوا',act_removal_accepted:'رکن کا حذف قبول ہوا',
act_member_removed:'رکن حذف ہوا',loadingMore:'لوڈ ہو رہا ہے…',showingOf:(a,b)=>a+' از '+b+' دکھائے جا رہے ہیں',
universalPayQr:'عمومی ادائیگی QR',universalPayQrText:'وہ رقم لکھیں جو رکن ادا کر رہا ہے۔ اسکین کرتے ہی رقم خود بخود اس کی پرانی ادائیگیوں میں لگ جائے گی — پہلے مکمل، پھر جزوی۔',
enterPayAmount:'ادائیگی کی رقم',generateQr:'QR بنائیں',amountInvalid:'صفر سے زیادہ رقم لکھیں۔',
waitingScan:'رکن کے اسکین کا انتظار ہے…',qrExpiresIn:(s)=>s+' سیکنڈ میں ختم ہوگا',qrExpired:'یہ QR ختم ہو گیا ہے۔',
regenerateQr:'نیا QR بنائیں',shareAmount:(a)=>'1 حصہ = '+a,
qrUsedToast:(name,amt,n)=>name+' نے '+amt+' ادا کیے — '+n+' ادائیگیاں لگ گئیں',
allocSummary:(full,partial)=>full+' مکمل'+(partial?'، '+partial+' جزوی':''),
leftoverNote:(a)=>a+' بچ گئے (مزید کچھ واجب نہیں)',
paidAllocToast:(amt,full,partial)=>amt+' ادا ہوئے: '+full+' ادائیگیاں مکمل'+(partial?'، '+partial+' جزوی':''),
inviteFoldedHint:'کمیٹی آئی ڈی، لنک، یوزرنیم دعوت اور جوائن QR',
reshuffleDraws:'قرعے دوبارہ بدلیں',reshuffleText:'قرعے صرف کمیٹی شروع ہونے سے پہلے بدلے جا سکتے ہیں۔ منصوبہ بند ترتیب اب بدل جائے گی اور کمیٹی شروع ہوتے ہی طے ہو جائے گی۔ کسی رکن کی لگاتار باریاں نہیں آئیں گی۔',reshuffleDone:'قرعے دوبارہ بدل دیے گئے۔',act_draws_reshuffled:'قرعے دوبارہ بدلے گئے',
plannedDrawOrder:'منصوبہ بند قرعہ ترتیب',plannedDrawText:'قرعے اسی ترتیب سے ہوں گے۔ کمیٹی شروع ہونے تک آپ دوبارہ بدل سکتے ہیں — شروع ہونے کے بعد ترتیب طے ہو جائے گی۔',plannedDrawTextMember:'کمیٹی شروع ہونے پر قرعے اسی ترتیب سے ہوں گے۔ اس وقت تک میزبان ترتیب بدل سکتا ہے۔',reshuffleListedNote:'قرعہ ترتیب فہرست کے مطابق طے ہے، اس لیے دوبارہ بدلنا ممکن نہیں۔',drawOrderLocks:'کمیٹی شروع ہوتے ہی قرعہ ترتیب طے ہو جائے گی۔',
showSection:'دکھائیں',hideSection:'چھپائیں'
});
const ICONS={
logo:'<circle cx="12" cy="12" r="3.2"/><path d="M12 2.8v3M12 18.2v3M2.8 12h3M18.2 12h3M5.5 5.5l2.1 2.1M16.4 16.4l2.1 2.1M18.5 5.5l-2.1 2.1M7.6 16.4l-2.1 2.1"/>',
plus:'<path d="M12 5v14M5 12h14"/>',
wallet:'<path d="M3 7a2 2 0 0 1 2-2h13a1 1 0 0 1 1 1v2"/><path d="M3 7v10a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1H5a2 2 0 0 1-2-2Z"/><circle cx="16.5" cy="14" r="1.3" fill="currentColor" stroke="none"/>',
users:'<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.4 3.4-5 6.5-5s5.7 1.6 6.5 5"/><path d="M16 5.2a3.5 3.5 0 0 1 0 5.9M18.5 15.4c1.6.7 2.7 2.2 3.1 4.6"/>',
calendar:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>',
check:'<path d="m4.5 12.5 5 5 10-11"/>',
clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>',
share:'<circle cx="6" cy="12" r="2.6"/><circle cx="17.5" cy="5.5" r="2.6"/><circle cx="17.5" cy="18.5" r="2.6"/><path d="m8.4 10.8 6.8-4M8.4 13.2l6.8 4"/>',
download:'<path d="M12 3v12m0 0 4.5-4.5M12 15 7.5 10.5"/><path d="M4 19h16"/>',
printer:'<path d="M7 8V3h10v5"/><rect x="3" y="8" width="18" height="8" rx="2"/><path d="M7 13h10v8H7z"/>',
edit:'<path d="M16.5 4.5a2.1 2.1 0 0 1 3 3L8 19l-4.2 1.2L5 16Z"/>',
trash:'<path d="M4 7h16M9 7V4h6v3M6.5 7l1 13h9l1-13M10 11v6M14 11v6"/>',
logout:'<path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3"/><path d="m10 8-4 4 4 4M6 12h11"/>',
globe:'<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.7 2.6 4 5.7 4 9s-1.3 6.4-4 9c-2.7-2.6-4-5.7-4-9s1.3-6.4 4-9Z"/>',
back:'<path d="M19 12H5m0 0 6-6m-6 6 6 6"/>',
x:'<path d="M6 6l12 12M18 6 6 18"/>',
copy:'<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
eye:'<path d="M2.5 12S6 5 12 5s9.5 7 9.5 7-3.5 7-9.5 7-9.5-7-9.5-7Z"/><circle cx="12" cy="12" r="3"/>',
shield:'<path d="M12 3 5 5.8v5.4c0 4.6 3 7.9 7 9.8 4-1.9 7-5.2 7-9.8V5.8Z"/><path d="m9 11.8 2.2 2.2L15.5 9.7"/>',
chart:'<path d="M4 20V10M10 20V4M16 20v-8M22 20H2" transform="translate(-1 0)"/>',
refresh:'<path d="M20 12a8 8 0 1 1-2.3-5.6M20 3v5h-5"/>',
search:'<circle cx="11" cy="11" r="7"/><path d="m20.5 20.5-4.6-4.6"/>',
message:'<path d="M21 12a8.5 8.5 0 0 1-12.4 7.5L3 21l1.6-5.4A8.5 8.5 0 1 1 21 12Z"/><path d="M8.5 10.5h7M8.5 13.8h4.5"/>',
sparkle:'<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8Z"/><path d="M19 16.5l.8 2.2 2.2.8-2.2.8L19 22.5l-.8-2.2-2.2-.8 2.2-.8Z"/>',
coins:'<circle cx="9" cy="9" r="6"/><path d="M14.5 5.6A6 6 0 1 1 9 18.4M9 6.5v5M7.2 8h2.6a1.4 1.4 0 0 1 0 2.8H7.6"/>',
shuffle:'<path d="M3 6h4l10 12h4m0 0-3-3m3 3-3 3M3 18h4l2.5-3M13.5 9 17 6h4m0 0-3-3m3 3-3 3"/>',
list:'<path d="M8.5 6h12M8.5 12h12M8.5 18h12"/><circle cx="4" cy="6" r="1.2" fill="currentColor" stroke="none"/><circle cx="4" cy="12" r="1.2" fill="currentColor" stroke="none"/><circle cx="4" cy="18" r="1.2" fill="currentColor" stroke="none"/>',
qr:'<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><path d="M14 14h3v3h-3zM21 14v.01M14 21v.01M18 18h3v3h-3z"/>',
scan:'<path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2"/><path d="M3 12h18"/>',
lock:'<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
userPlus:'<circle cx="10" cy="8" r="3.5"/><path d="M3.5 20c.8-3.4 3.4-5 6.5-5 1.7 0 3.2.5 4.4 1.5M18.5 15v6M15.5 18h6"/>',
link:'<path d="M10 14a5 5 0 0 0 7.1 0l2.4-2.4a5 5 0 0 0-7-7.1L11 5.9"/><path d="M14 10a5 5 0 0 0-7.1 0L4.5 12.4a5 5 0 0 0 7 7.1L13 18.1"/>',
play:'<circle cx="12" cy="12" r="9"/><path d="m10 8.5 6 3.5-6 3.5z"/>',
send:'<path d="M21 3 10.5 13.5M21 3l-6.8 18-3.7-7.5L3 9.8Z"/>',
chev:'<path d="m6 9 6 6 6-6"/>',
camera:'<path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1Z"/><circle cx="12" cy="13.5" r="3.5"/>',
user:'<circle cx="12" cy="8" r="3.8"/><path d="M4.5 20.5c1-3.8 4-5.5 7.5-5.5s6.5 1.7 7.5 5.5"/>',
layers:'<path d="m12 3 9 5-9 5-9-5Z"/><path d="m3 13 9 5 9-5"/>',
home:'<path d="m4 11 8-7 8 7"/><path d="M6 9.5V20h12V9.5"/><path d="M10 20v-6h4v6"/>',
bell:'<path d="M6 16v-5a6 6 0 0 1 12 0v5l1.5 3h-15Z"/><path d="M10 21a2.2 2.2 0 0 0 4 0"/>',
mail:'<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="m3.5 7 8.5 6 8.5-6"/>',
gift:'<rect x="4" y="10" width="16" height="4"/><path d="M6 14v7h12v-7M12 10v11M12 10a3 3 0 1 1 3-3c0 2-3 3-3 3Zm0 0a3 3 0 1 0-3-3c0 2 3 3 3 3Z"/>',
chevR:'<path d="m9 5 7 7-7 7"/>',
settings:'<circle cx="12" cy="12" r="3.2"/><path d="M12 2.8v3M12 18.2v3M2.8 12h3M18.2 12h3M5.5 5.5l2.1 2.1M16.4 16.4l2.1 2.1M18.5 5.5l-2.1 2.1M7.6 16.4l-2.1 2.1"/>',
info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><circle cx="12" cy="8" r="1.1" fill="currentColor" stroke="none"/>',
alert:'<path d="M12 4 2.8 20h18.4Z"/><path d="M12 10v4.5"/><circle cx="12" cy="17.3" r="1" fill="currentColor" stroke="none"/>'
};
function icon(n,cls){return '<svg class="ic '+(cls||'')+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(ICONS[n]||'')+'</svg>';}
const $=s=>document.querySelector(s);
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const num=v=>{const n=Number(v);return Number.isFinite(n)?n:0;};
const todayISO=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');};
function parseDate(s){if(!s)return null;const p=String(s).slice(0,10).split('-').map(Number);if(p.length!==3||p.some(isNaN))return null;return new Date(p[0],p[1]-1,p[2]);}
function addMonthsISO(iso,months,dueDay){const d=parseDate(iso);if(!d)return '';const t=new Date(d.getFullYear(),d.getMonth()+months,1);const last=new Date(t.getFullYear(),t.getMonth()+1,0).getDate();t.setDate(Math.min(dueDay||d.getDate(),last));return t.getFullYear()+'-'+String(t.getMonth()+1).padStart(2,'0')+'-'+String(t.getDate()).padStart(2,'0');}
const state={
  lang:localStorage.getItem('kamyti_lang')||'en',
  token:localStorage.getItem('kamyti_token')||'',
  user:null,view:'loading',authMode:'login',authError:'',busy:false,
  kamytis:[],search:'',filter:'all',detail:null,readOnly:false,
  cycleId:null,tab:'payments',health:'',
  createMembers:[{name:'',phone:'',shares:1},{name:'',phone:'',shares:1},{name:'',phone:'',shares:1}],
  createShuffle:false,invitations:[],joinRequests:[],dashTab:'all',pendingJoin:null,
  createFreq:'monthly',createDrawPeriod:'monthly',inviteShares:1,joinShares:1,
  addShares:1,editShares:1,usernameDismissed:false,createHostIsMember:true,createHostShares:1,codeShares:1,codePreview:null,
  createTurnRule:'listed',removalRequests:[],dashPage:1,dashHasMore:false,dashTotal:0,
  calendar:{blocks:[],page:0,hasMore:false,total:0,loading:false,forId:null},
  dayView:null,myPayments:{items:[],page:0,hasMore:false,total:0,summary:null,loading:false,forId:null},
  activityHasMore:false,activityTotal:0,paymentsHasMore:false,paymentsTotal:0,
  inviteFolded:{},modalKind:null,payQrSession:null,
  friends:[],friendRequests:{incoming:[],outgoing:[]},profile:null,profileUser:null,autoAcceptList:[],profileDraftAvatar:undefined,
  homeView:'home',createFriendInvites:{},friendInviteShares:{},scanTab:'join',joinTab:'id',
  notifications:[],notifUnread:0,notifLoaded:false,profileSection:'',pushSubscribed:null,pushBusy:false
};
const t=k=>(I18N[state.lang]&&I18N[state.lang][k])||I18N.en[k]||k;
function fmtMoney(amount,currency){
  const n=num(amount);const cur=currency||'GBP';
  try{return new Intl.NumberFormat(state.lang==='ur'?'ur-PK':'en-GB',{style:'currency',currency:cur,minimumFractionDigits:Number.isInteger(n)?0:2,maximumFractionDigits:2}).format(n);}
  catch(e){return cur+' '+n.toLocaleString();}
}
function fmtDate(s,long){
  const d=parseDate(s)||(s?new Date(s):null);if(!d||isNaN(d))return '—';
  return new Intl.DateTimeFormat(state.lang==='ur'?'ur-PK':'en-GB',long?{day:'numeric',month:'long',year:'numeric'}:{day:'numeric',month:'short',year:'numeric'}).format(d);
}
function fmtDateTime(s){const d=s?new Date(s):null;if(!d||isNaN(d))return '—';
  return new Intl.DateTimeFormat(state.lang==='ur'?'ur-PK':'en-GB',{day:'numeric',month:'short',hour:'numeric',minute:'2-digit'}).format(d);}
function initials(name){const p=String(name||'?').trim().split(/\s+/);return ((p[0]||'?')[0]+(p[1]?p[1][0]:'')).toUpperCase();}
const AV_COLORS=['linear-gradient(140deg,#f2c14e,#d4a017)','linear-gradient(140deg,#047857,#0d9488)','linear-gradient(140deg,#0d9488,#14b8a6)','linear-gradient(140deg,#b45309,#f59e0b)','linear-gradient(140deg,#065f46,#047857)'];
function avatar(name,i,size,photo){
  const sz=size?';width:'+size+'px;height:'+size+'px':'';
  if(photo&&/^(data:image\/|https:\/\/)/.test(String(photo)))
    return '<img class="avatar avatar-img" src="'+esc(photo)+'" alt="" style="'+sz.slice(1)+'">';
  const c=AV_COLORS[Math.abs([...String(name||'')].reduce((a,ch)=>a+ch.charCodeAt(0),i||0))%AV_COLORS.length];
  return '<span class="avatar" style="background:'+c+';color:#fff'+sz+(size?';font-size:'+Math.round(size*.36)+'px':'')+'">'+esc(initials(name))+'</span>';}
function setLang(l){state.lang=l;localStorage.setItem('kamyti_lang',l);applyLang();render();}
function applyLang(){document.documentElement.lang=state.lang;document.documentElement.dir=state.lang==='ur'?'rtl':'ltr';}
function langBtn(){return '<button class="lang-btn" onclick="setLang(\''+(state.lang==='ur'?'en':'ur')+'\')" aria-label="Language">'+icon('globe','sm')+(state.lang==='ur'?'English':'اردو')+'</button>';}
function toast(msg,type){
  const kind=['error','info','warning','success'].includes(type)?type:'success';
  const ic=kind==='error'||kind==='warning'?'alert':kind==='info'?'info':'check';
  const el=document.createElement('div');el.className='toast '+kind;
  el.setAttribute('role',kind==='error'?'alert':'status');
  el.innerHTML=icon(ic,'sm')+'<span>'+esc(msg)+'</span>';
  el.title=t('close');el.onclick=()=>el.remove();
  const box=$('#toasts');if(box)box.appendChild(el);
  setTimeout(()=>{el.style.opacity='0';el.style.transition='.4s';setTimeout(()=>el.remove(),420);},kind==='error'?5200:3600);
}
function btnBusy(btn,busy,label){
  if(!btn)return;
  if(busy){
    if(btn.dataset.busyHtml===undefined)btn.dataset.busyHtml=btn.innerHTML;
    btn.disabled=true;btn.setAttribute('aria-busy','true');
    btn.innerHTML='<span class="spinner'+(btn.classList&&btn.classList.contains&&((btn.classList.contains('btn-gold')||btn.classList.contains('btn-ghost')||btn.classList.contains('mini-btn')))?' dark':'')+'"></span>'+esc(label||t('pleaseWait'));
  }else{
    btn.disabled=false;btn.removeAttribute('aria-busy');
    if(btn.dataset.busyHtml!==undefined){btn.innerHTML=btn.dataset.busyHtml;delete btn.dataset.busyHtml;}
  }
}
function fieldError(id,msg){
  const el=document.getElementById(id);if(!el)return;
  el.classList.add('input-error');el.setAttribute('aria-invalid','true');
  let box=document.getElementById(id+'-error');
  if(!box){box=document.createElement('div');box.id=id+'-error';box.className='field-error';el.insertAdjacentElement('afterend',box);}
  box.textContent=msg||'';
  el.addEventListener('input',()=>{el.classList.remove('input-error');el.removeAttribute('aria-invalid');if(box)box.textContent='';},{once:true});
  el.focus();
}
async function api(path,opts){
  opts=opts||{};
  const headers={'Content-Type':'application/json'};
  if(state.token&&!opts.noAuth)headers['Authorization']='Bearer '+state.token;
  let res;
  try{res=await fetch(API_URL+path,{method:opts.method||'GET',headers,body:opts.body!==undefined?JSON.stringify(opts.body):undefined});}
  catch(e){const err=new Error(t('networkError'));err.code='NETWORK';throw err;}
  let data=null;try{data=await res.json();}catch(e){}
  if(!res.ok){
    if(res.status===401&&state.token&&!opts.noAuth&&path.indexOf('/auth/')!==0){
      stopPayQrSession();state.dayView=null;state.modalKind=null;state.token='';state.user=null;localStorage.removeItem('kamyti_token');
    }
    const err=new Error((data&&data.error)||t('loadError'));
    err.code=(data&&data.code)||'';err.status=res.status;err.data=data||null;
    throw err;
  }
  return data||{};
}

function logoMark(size){
  const sz=size||40;
  return '<svg class="logo-arc" width="'+sz+'" height="'+Math.round(sz*.78)+'" viewBox="0 0 64 50" aria-hidden="true">'+
  '<circle cx="32" cy="9" r="6.5" fill="#d4a017"/><circle cx="13" cy="17" r="5.5" fill="#d4a017"/><circle cx="51" cy="17" r="5.5" fill="#d4a017"/>'+
  '<path d="M7 45c4-13 13-20 25-20s21 7 25 20" fill="none" stroke="#0b6b4f" stroke-width="6" stroke-linecap="round"/>'+
  '<path d="M18 45c2.5-7 7.5-11 14-11s11.5 4 14 11" fill="none" stroke="#d4a017" stroke-width="5" stroke-linecap="round"/></svg>';
}
function topbar(extra){
  return '<header class="topbar no-print"><div class="topbar-in">'+
  '<a class="logo" href="#" onclick="goHome(event)"><span class="logo-mark">'+logoMark(38)+'</span><span>Kamyti<small>'+esc(t('tagline'))+'</small></span></a>'+
  '<div class="spacer"></div>'+(extra||'')+langBtn()+'</div></header>';
}
function sideNav(active){
  if(!state.user||state.readOnly)return '';
  const u=state.user;
  const item=(key,ic,label,fn)=>'<button class="snav-item'+(active===key?' on':'')+'" onclick="'+fn+'">'+icon(ic)+'<span>'+esc(label)+'</span></button>';
  const alerts=state.invitations.length+(state.friendRequests?state.friendRequests.incoming.length:0);
  return '<aside class="side-nav no-print" aria-label="Main">'+
  '<a class="side-logo" href="#" onclick="goHome(event)"><span class="logo-mark">'+logoMark(40)+'</span>'+
  '<span>Kamyti<small>'+esc(t('tagline'))+'</small></span></a>'+
  '<nav class="snav-list">'+
  item('home','home',t('navHome'),"navGo('home')")+
  item('committees','users',t('navCommittees'),"navGo('committees')")+
  item('scan','scan',t('navScan'),'openScanner()')+
  item('find','userPlus',t('findFriends'),'openFindFriends()')+
  '<button class="snav-item" onclick="openNotifications()">'+icon('bell')+'<span>'+esc(t('notifications'))+'</span>'+
  (state.notifUnread?'<span class="bell-dot side notif-badge">'+state.notifUnread+'</span>':'<span class="bell-dot side notif-badge" style="display:none"></span>')+'</button>'+
  item('profile','user',t('profile'),"goProfile()")+
  (isAdminUser()?item('admin','shield',t('adminPanel'),'openAdmin()'):'')+
  '</nav>'+
  (alerts?'<button class="snav-alert" onclick="navGo(\'committees\')">'+icon('bell','sm')+
    '<span>'+esc(t('invitationsTitle'))+'</span><span class="bell-dot side">'+alerts+'</span></button>':'')+
  '<div class="side-user">'+avatar(u.name,0,44,photoOf(u))+
  '<span class="side-user-main"><b>'+esc(u.name||'')+'</b>'+
  (u.username?'<small>@'+esc(u.username)+'</small>':'')+'</span>'+
  '<button class="icon-btn" onclick="logout()" title="'+esc(t('logout'))+'" aria-label="'+esc(t('logout'))+'">'+icon('logout')+'</button></div>'+
  '<div class="side-lang">'+langBtn()+'</div></aside>';
}
function bottomNav(active){
  if(!state.user||state.readOnly)return '';
  const item=(key,ic,label,fn)=>'<button class="bnav-item'+(active===key?' on':'')+'" onclick="'+fn+'">'+icon(ic)+'<span>'+esc(label)+'</span></button>';
  return sideNav(active)+'<nav class="bottom-nav no-print" aria-label="Main">'+
  item('home','home',t('navHome'),"navGo('home')")+
  item('committees','users',t('navCommittees'),"navGo('committees')")+
  item('scan','scan',t('navScan'),'openScanner()')+
  (isAdminUser()?item('admin','shield',t('adminPanel'),'openAdmin()'):'')+
  item('profile','user',t('profile'),"goProfile()")+'</nav>';
}
function navGo(view){
  if(view==='admin'){openAdmin();return;}
  if(PAGE!=='home'){location.href=pageUrl('index.html')+'#'+view;return;}
  state.homeView=view;state.view='dashboard';render();window.scrollTo(0,0);
}
function sharesText(n){const v=num(n)||0;return v+' '+(v===1?t('share'):t('shares'));}
function detailTabsHtml(tabs){
  if(state.readOnly)return '';
  return '<nav class="bottom-nav detail-tabs no-print" aria-label="Committee">'+tabs.map(tb=>
    '<button class="bnav-item'+(state.tab===tb[0]?' on':'')+'" onclick="state.tab=\''+tb[0]+'\';render();document.getElementById(\'tab-body\')?.scrollIntoView({behavior:\'smooth\',block:\'start\'})">'+
    icon(tb[1])+'<span>'+esc(tb[0]==='members'?t('membersTab'):t(tb[0]))+'</span></button>').join('')+'</nav>';
}
function skeletonCards(n){let h='<div class="k-grid mt">';for(let i=0;i<(n||4);i++)h+='<div class="skel" style="height:190px"></div>';return h+'</div>';}

/* ---------------- v2 helpers ---------------- */
const USERNAME_RE=/^[a-z0-9_.]{3,20}$/;
function isHost(){return !state.readOnly&&state.detail&&state.detail.role==='host';}
function collectionsPerCycle(freq,draw){if(freq==='daily')return draw==='half'?15:30;return draw==='half'?0.5:1;}
function secondDaySuggest(day){day=num(day)||1;return day+15<=31?day+15:Math.max(1,day-15);}
function settingsText(k){if(!k||!k.collectionFreq)return '';
  const collDays=k.collectionFreq==='half'
    ?t('settingsDays')+' '+(k.collectionDay||'—')+' & '+(k.collectionDay2||secondDaySuggest(k.collectionDay))
    :t('settingsDay')+' '+(k.collectionDay||'—');
  const drawDays=(k.drawPeriod||'monthly')==='half'
    ?t('settingsDays')+' '+(k.drawDay||'—')+' & '+(k.drawDay2||secondDaySuggest(k.drawDay))
    :t('settingsDay')+' '+(k.drawDay||'—');
  return t('settingsColl')+': '+t('freq_'+k.collectionFreq)+' ('+collDays+') · '
    +t('settingsDraw')+': '+t('draw_'+(k.drawPeriod||'monthly'))+' ('+drawDays+')';}
function deleteCountdown(k){
  if(!k||k.status!=='completed'||!k.deleteAfter)return '';
  const ms=new Date(k.deleteAfter).getTime()-Date.now();
  if(isNaN(ms))return '';
  const days=Math.ceil(ms/86400000);
  return days<=0?t('deletesToday'):t('deletesIn')(days);
}
function normalizeListItem(k){
  k=k||{};k.role=k.role||'host';
  k.committeeCode=k.committeeCode||'';k.missingCount=num(k.missingCount);k.missingAmount=num(k.missingAmount);k.hostFirst=!!k.hostFirst;
  k.collectedTotal=(k.collected!==undefined?k.collected:k.collectedTotal);
  if(k.expectedTotal===undefined&&k.progress!==undefined&&num(k.collectedTotal)>0&&num(k.progress)>0)
    k.expectedTotal=num(k.collectedTotal)/Math.max(0.0001,num(k.progress)>1?num(k.progress)/100:num(k.progress));
  if(k.nextTurn&&typeof k.nextTurn==='object'){k.nextTurnName=k.nextTurn.memberName||k.nextTurnName;k.nextDueDate=k.nextTurn.date||k.nextDueDate;}
  if(!k.pot)k.pot=num(k.amount)*num(k.totalShares)*collectionsPerCycle(k.collectionFreq,k.drawPeriod);
  return k;
}
function normalizeDetail(d){
  if(!d)return d;const k=d.kamyti||{};
  d.role=d.role||(state.readOnly?'share':'host');
  if(!k.hostName&&d.hostName)k.hostName=d.hostName;
  (d.members||[]).forEach(m=>{m.status=m.status||'manual';
    if(!Array.isArray(m.drawNumbers))m.drawNumbers=[];
    m.removalStatus=m.removalStatus||(m.removal&&m.removal.status)||null;});
  const cycleById={};
  (d.cycles||[]).forEach(c=>{
    c.turnName=c.turnMemberName||c.turnName||'';
    if(c.payoutStatus==='paid')c.payoutStatus='confirmed';
    if(!c.payoutStatus)c.payoutStatus=c.payoutPaid?'confirmed':'pending';
    c.payoutPaid=(c.payoutStatus==='given'||c.payoutStatus==='confirmed');
    c.dueDate=c.dueDate||c.payoutDate||c.endDate||'';
    if(c.poolComplete===undefined&&c.poolExpected!==undefined)
      c.poolComplete=num(c.poolCollected)>=num(c.poolExpected)&&num(c.poolExpected)>0;
    if(!c.payoutAmount)c.payoutAmount=k.pot;
    cycleById[c.id]=c;
  });
  (d.members||[]).forEach(m=>{
    if(!m.drawNumbers.length)
      m.drawNumbers=(d.cycles||[]).filter(c=>String(c.turnMemberId)===String(m.id)).map(c=>c.cycleNo);
  });
  d.plannedTurns=Array.isArray(d.plannedTurns)?d.plannedTurns.slice()
    .sort((a,b)=>num(a.drawNo)-num(b.drawNo)):[];
  if(!d.plannedTurns.length&&(k.status==='open'))
    (d.members||[]).forEach(m=>(m.drawNumbers||[]).forEach(n=>
      d.plannedTurns.push({drawNo:n,memberId:m.id,memberName:m.name})));
  d.plannedTurns.sort((a,b)=>num(a.drawNo)-num(b.drawNo));
  if(d.plannedTurns.length)(d.members||[]).forEach(m=>{
    if(!m.drawNumbers.length)
      m.drawNumbers=d.plannedTurns.filter(pt=>String(pt.memberId)===String(m.id)).map(pt=>pt.drawNo);
  });
  const today=todayISO();
  (d.payments||[]).forEach(pay=>{
    const c=cycleById[pay.cycleId]||{};
    pay.collectionDate=pay.collectionDate||c.dueDate||'';
    if(pay.isMissing===undefined)
      pay.isMissing=payStatus(pay)!=='paid'&&!!pay.collectionDate&&String(pay.collectionDate).slice(0,10)<today;
  });
  if(!k.pot)k.pot=num(k.amount)*num(k.totalShares)*collectionsPerCycle(k.collectionFreq,k.drawPeriod);
  if(!k.totalShares)k.totalShares=(d.members||[]).reduce((a,m)=>a+num(m.shares),0);
  return d;
}
function myMember(){
  if(!state.detail||!state.user)return null;
  return (state.detail.members||[]).find(m=>
    (m.userId&&String(m.userId)===String(state.user.id))||
    (m.username&&state.user.username&&m.username===state.user.username)||m.isMe)||null;
}
function userChip(){
  if(!state.user)return '';
  return '<div class="user-chip">'+bellBtnHtml()+'<a class="avatar-link" href="'+esc(pageUrl('profile.html'))+'" title="'+esc(t('myProfile'))+'" aria-label="'+esc(t('myProfile'))+'">'+
  avatar(state.user.name,0,44,photoOf(state.user))+'</a>'+
  (state.user.username?'<a class="username-tag" style="text-decoration:none" href="'+esc(pageUrl('profile.html'))+'">@'+esc(state.user.username)+'</a>':'')+
  '<button class="icon-btn" onclick="logout()" title="'+esc(t('logout'))+'" aria-label="'+esc(t('logout'))+'">'+icon('logout')+'</button></div>';
}
async function loadInvitations(){
  try{const d=await api('/invitations');state.invitations=d.invitations||[];}
  catch(e){state.invitations=[];}
}
async function loadJoinRequests(){
  try{const d=await api('/join-requests');state.joinRequests=d.requests||[];}
  catch(e){state.joinRequests=[];}
}
async function loadRemovalRequests(){
  try{const d=await api('/removal-requests');state.removalRequests=d.requests||d.removalRequests||[];}
  catch(e){state.removalRequests=[];}
}
function settlementOf(r){
  const st=(r&&r.settlement)||r||{};
  const paidIn=num(st.paidIn),payoutReceived=num(st.payoutReceived);
  let amount=st.amount!==undefined?num(st.amount):Math.abs(payoutReceived-paidIn);
  let direction=st.direction||'';
  if(!direction||direction==='none')direction=amount<=0?'none':(payoutReceived>paidIn?'member_to_host':'host_to_member');
  return {paidIn,payoutReceived,net:st.net!==undefined?num(st.net):(payoutReceived-paidIn),
    amount,direction,hasPayout:st.hasPayout!==undefined?!!st.hasPayout:payoutReceived>0};
}
function settlementText(st,memberName,currency){
  if(!st||st.amount<=0||st.direction==='none')return t('nothingToSettle');
  const amt=fmtMoney(st.amount,currency);
  return String(st.direction).includes('member')&&String(st.direction).includes('host')&&String(st.direction).indexOf('member')<String(st.direction).indexOf('host')
    ?t('memberReturns')(amt,memberName):t('hostReturns')(amt,memberName);
}
function liveTag(){return '<span class="live-tag"><span class="live-dot"></span>'+esc(t('live'))+'</span>';}
/* ---- realtime polling (no reload needed) ---- */
let pollTimer=null,pollBusy=false;
function startPolling(){
  if(pollTimer||!state.token||state.readOnly)return;
  pollTimer=setInterval(pollTick,7000);
}
function stopPolling(){if(pollTimer){clearInterval(pollTimer);pollTimer=null;}}
function modalOpen(){const r=$('#modal-root');return !!(r&&r.innerHTML.trim());}
function inputFocused(){
  const a=document.activeElement;
  return !!(a&&/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName));
}
async function pollTick(){
  if(pollBusy||!state.token||state.readOnly||document.hidden||state.busy)return;
  if((modalOpen()&&state.modalKind!=='day')||inputFocused())return;
  if(state.view!=='dashboard'&&state.view!=='detail'&&state.view!=='profile')return;
  pollBusy=true;
  try{
    if(state.view==='profile'){
      const d=await api('/notifications/unread-count').catch(()=>null);
      if(d&&num(d.unread)!==state.notifUnread){state.notifUnread=num(d.unread);updateNotifBadges();}
    }else if(state.view==='dashboard'){
      const limit=Math.max(20,state.kamytis.length);
      const [data,inv,req,rem,frq,unc]=await Promise.all([
        api('/kamytis?page=1&limit='+limit),
        api('/invitations').catch(()=>({invitations:state.invitations})),
        api('/join-requests').catch(()=>({requests:state.joinRequests})),
        api('/removal-requests').catch(()=>({requests:state.removalRequests})),
        api('/friend-requests').catch(()=>state.friendRequests),
        api('/notifications/unread-count').catch(()=>({unread:state.notifUnread}))
      ]);
      if(unc&&num(unc.unread)!==state.notifUnread){state.notifUnread=num(unc.unread);updateNotifBadges();}
      const next={k:(data.kamytis||[]).map(normalizeListItem),
        i:inv.invitations||[],r:req.requests||[],rem:rem.requests||rem.removalRequests||[],frq:{incoming:frq.incoming||[],outgoing:frq.outgoing||[]},
        hm:!!data.hasMore,tot:num(data.total)||next0(data)};
      function next0(d){return (d.kamytis||[]).length;}
      const cur={k:state.kamytis,i:state.invitations,r:state.joinRequests,rem:state.removalRequests,frq:state.friendRequests,
        hm:state.dashHasMore,tot:state.dashTotal};
      if(JSON.stringify(next)!==JSON.stringify(cur)){
        if((modalOpen()&&state.modalKind!=='day')||inputFocused())return;
        const y=window.scrollY;
        state.kamytis=next.k;state.invitations=next.i;state.joinRequests=next.r;
        state.removalRequests=next.rem;state.friendRequests=next.frq;state.dashHasMore=next.hm;state.dashTotal=next.tot;
        state.dashPage=Math.max(1,Math.ceil(next.k.length/20));
        render();window.scrollTo(0,y);
      }
    }else if(state.view==='detail'&&state.detail){
      const id=state.detail.kamyti.id;
      const payLim=Math.max(50,(state.detail.payments||[]).length);
      const actLim=Math.max(30,(state.detail.activity||[]).length);
      const fresh=normalizeDetail(await api(detailUrl(id,payLim,actLim)));
      api('/notifications/unread-count').then(d=>{if(d&&num(d.unread)!==state.notifUnread){state.notifUnread=num(d.unread);updateNotifBadges();}}).catch(()=>{});
      let cal=null,day=null,mp=null;
      if(state.calendar.forId===id&&state.calendar.blocks.length){
        cal=await api('/kamytis/'+encodeURIComponent(id)+'/calendar?page=1&limit='+
          Math.max(62,state.calendar.blocks.length)).catch(()=>null);
      }
      if(state.dayView&&state.dayView.date&&!state.dayView.loading){
        day=await api('/kamytis/'+encodeURIComponent(id)+'/day?date='+
          encodeURIComponent(state.dayView.date)).catch(()=>null);
      }
      if(state.myPayments.forId===id&&state.myPayments.items.length){
        mp=await api('/kamytis/'+encodeURIComponent(id)+'/my-payments?page=1&limit='+
          Math.max(30,state.myPayments.items.length)).catch(()=>null);
      }
      const changed=JSON.stringify(fresh)!==JSON.stringify(state.detail)||
        (cal&&JSON.stringify(cal.blocks||[])!==JSON.stringify(state.calendar.blocks))||
        (day&&JSON.stringify(day)!==JSON.stringify(state.dayView.data))||
        (mp&&JSON.stringify(mp.payments||[])!==JSON.stringify(state.myPayments.items));
      if(changed){
        if((modalOpen()&&state.modalKind!=='day')||inputFocused())return;
        const y=window.scrollY;const tab=state.tab;const cyc=state.cycleId;
        const dv=state.dayView;
        state.detail=fresh;state.tab=tab;state.dayView=dv;
        applyDetailPaging(fresh);
        if(cal){state.calendar.blocks=cal.blocks||[];state.calendar.hasMore=!!cal.hasMore;
          state.calendar.total=num(cal.totalBlocks)||state.calendar.blocks.length;
          state.calendar.page=Math.max(1,Math.ceil(state.calendar.blocks.length/62));}
        if(day&&state.dayView)state.dayView.data=day;
        if(mp){state.myPayments.items=mp.payments||[];state.myPayments.hasMore=!!mp.hasMore;
          state.myPayments.total=num(mp.total)||state.myPayments.items.length;
          state.myPayments.summary=mp.summary||state.myPayments.summary;
          state.myPayments.page=Math.max(1,Math.ceil(state.myPayments.items.length/30));}
        if(fresh.cycles.some(c=>String(c.id)===String(cyc)))state.cycleId=cyc;
        else pickDefaultCycle();
        render();window.scrollTo(0,y);
        if(state.dayView&&state.modalKind==='day')renderDayPopup(true);
      }
    }
  }catch(e){/* silent: next tick retries */}
  finally{pollBusy=false;}
}
function detailUrl(id,payLim,actLim){
  return '/kamytis/'+encodeURIComponent(id)+'?paymentsPage=1&paymentsLimit='+(payLim||50)+
    '&activityPage=1&activityLimit='+(actLim||30);
}
function applyDetailPaging(d){
  state.paymentsHasMore=!!(d.paymentsHasMore||(d.kamyti&&d.kamyti.paymentsHasMore));
  state.paymentsTotal=num(d.paymentsTotal)||(d.payments||[]).length;
  state.activityHasMore=!!d.activityHasMore;
  state.activityTotal=num(d.activityTotal)||(d.activity||[]).length;
}
/* ---------------- Auth ---------------- */


/* Softqira central sign-in. Existing Kamyti credentials remain usable. */
const SSO_ORIGIN='https://kamyti.softqira.com';
const SSO_ISSUER='https://ep-spring-star-bhp21vck.neonauth.c-10.eu-central-1.aws.neon.tech';
let ssoPending=null;
async function startSoftqira(silent=false){
  if(location.origin!==SSO_ORIGIN||state.busy||state.token)return;
  state.busy=true;state.authError='';render();
  try{
    const binding=Array.from(crypto.getRandomValues(new Uint8Array(32)),n=>n.toString(16).padStart(2,'0')).join('');
    sessionStorage.setItem('kamyti_sso_binding',binding);if(silent)sessionStorage.setItem('kamyti_sso_silent','1');else{sessionStorage.removeItem('kamyti_sso_silent');sessionStorage.removeItem('kamyti_sso_signedout')} 
    const data=await api('/auth/softqira/start',{method:'POST',noAuth:true,body:{binding}});
    const url=new URL(data.url);
    if(url.origin!==SSO_ISSUER||url.pathname!=='/neondb/auth/oauth2/authorize')throw Error('Invalid sign-in destination.');
    if(silent)url.searchParams.set('prompt','none');location.assign(url.href);
  }catch(e){sessionStorage.removeItem('kamyti_sso_binding');state.busy=false;state.authError=silent?'':e.message;render();}
}
async function applySoftqiraSession(data){
  if(!data.token||!data.user||!data.user.id)throw Error('The account could not be opened.');
  ssoPending=null;sessionStorage.removeItem('kamyti_sso_binding');
  state.token=data.token;state.user=data.user;localStorage.setItem('kamyti_token',data.token);state.busy=false;await afterAuth();
}
async function finishSoftqira(params){
  const binding=sessionStorage.getItem('kamyti_sso_binding');
  if(!binding||location.origin!==SSO_ORIGIN||PAGE!=='home'||(!params.has('code')&&!params.has('error')))return false;
  const silent=sessionStorage.getItem('kamyti_sso_silent')==='1';sessionStorage.removeItem('kamyti_sso_silent');const code=params.get('code'),oauthState=params.get('state');
  history.replaceState(null,'',location.pathname+location.hash);
  if(state.token){sessionStorage.removeItem('kamyti_sso_binding');return false;}
  state.view='auth';state.busy=true;render();
  try{
    if(params.has('error')||!code||!oauthState)throw Error('Softqira sign-in was cancelled. Please try again.');
    const data=await api('/auth/softqira/finish',{method:'POST',noAuth:true,body:{code,state:oauthState,binding}});
    if(data.linkRequired){
      if(!data.grant)throw Error('Invalid account link.');
      ssoPending={binding,grant:data.grant};state.busy=false;renderSoftqiraLink();return true;
    }
    await applySoftqiraSession(data);
  }catch(e){sessionStorage.removeItem('kamyti_sso_binding');state.busy=false;state.authError=silent?'':e.message;render();}
  return true;
}
function cancelSoftqira(){
  ssoPending=null;sessionStorage.removeItem('kamyti_sso_binding');state.authError='';state.busy=false;render();
}
function renderSoftqiraLink(createAccount=false,error=''){
  if(!ssoPending)return render();
  $('#app').innerHTML='<main class="auth-wrap"><section class="auth-card anim"><div class="auth-logo">'+logoMark(76)+'</div><h1 class="auth-word">Kamyti</h1><p class="auth-tag">'+(createAccount?'Create your Kamyti profile':'Link your existing Kamyti account')+'</p><p class="muted small">Your Softqira email is verified. Existing committee data stays with its original account.</p>'+
  (error?'<div class="err-box" role="alert">'+esc(error)+'</div>':'')+
  '<form id="sso-link-form">'+(createAccount?'<div class="field"><label class="f" for="sso-name">Name</label><input class="input" id="sso-name" autocomplete="name" maxlength="80" required></div><div class="field"><label class="f" for="sso-username">Username</label><input class="input" id="sso-username" autocomplete="username" required maxlength="40"></div>':'<div class="field"><label class="f" for="sso-email">Existing email or username</label><input class="input" id="sso-email" autocomplete="username" maxlength="160" required></div><div class="field"><label class="f" for="sso-pass">Existing Kamyti password</label><input class="input" id="sso-pass" type="password" autocomplete="current-password" maxlength="128" required></div>')+
  '<button type="submit" class="btn btn-primary btn-block">'+(createAccount?'Create profile':'Verify and link')+'</button></form><button type="button" id="sso-switch" class="btn btn-ghost btn-block">'+(createAccount?'I have an existing account':'I am new to Kamyti')+'</button><button type="button" id="sso-cancel" class="btn btn-ghost btn-block">Cancel</button></section></main>';
  $('#sso-switch').onclick=()=>renderSoftqiraLink(!createAccount);
  $('#sso-cancel').onclick=cancelSoftqira;
  $('#sso-link-form').onsubmit=async ev=>{
    ev.preventDefault();if(state.busy||!ssoPending)return;
    state.busy=true;const b=ev.target.querySelector('button[type=submit]');b.disabled=true;$('#sso-switch').disabled=true;$('#sso-cancel').disabled=true;
    try{
      const body={...ssoPending,...(createAccount?{name:$('#sso-name').value.trim(),username:$('#sso-username').value.trim().toLowerCase() }:{email:$('#sso-email').value.trim(),password:$('#sso-pass').value})};
      const data=await api('/auth/softqira/'+(createAccount?'create':'link'),{method:'POST',noAuth:true,body});
      await applySoftqiraSession(data);
    }catch(e){state.busy=false;renderSoftqiraLink(createAccount,e.message);}
  };
}

function renderAuth(){
  if(location.origin===SSO_ORIGIN){$('#app').innerHTML='<main class="auth-wrap"><section class="auth-card anim"><div class="auth-logo">'+logoMark(76)+'</div><h1 class="auth-word">Kamyti</h1><p class="auth-tag">'+esc(t('authTagline'))+'</p>'+(state.authError?'<div class="err-box" role="alert">'+esc(state.authError)+'</div>':'')+'<button type="button" class="btn btn-primary btn-block" onclick="startSoftqira()" '+(state.busy?'disabled':'')+'>Sign in</button><p class="muted small">Use your common Softqira account to sign in or register.</p></section></main>';return;}
  const signup=state.authMode==='signup';
  const langPill='<div class="lang-pill" role="tablist">'+
    '<button type="button" class="'+(state.lang==='en'?'on':'')+'" onclick="setLang(\'en\')">English</button>'+
    '<button type="button" class="'+(state.lang==='ur'?'on':'')+'" onclick="setLang(\'ur\')">اردو</button></div>';
  const inputRow=(ic,inner)=>'<div class="input-icon">'+icon(ic,'sm')+inner+'</div>';
  $('#app').innerHTML='<main class="auth-wrap"><section class="auth-card anim">'+
  '<div class="auth-logo">'+logoMark(76)+'</div>'+
  '<h1 class="auth-word">Kamyti</h1>'+
  '<p class="auth-tag">'+esc(t('authTagline'))+'</p>'+
  '<div class="coins-art" aria-hidden="true"><span class="coin c1"></span><span class="coin c2"></span><span class="coin c3"></span></div>'+
  langPill+
  '<p class="muted small" style="text-align:center;margin:0 0 14px" id="health-line">'+esc(state.health||t('connecting'))+'</p>'+
  (state.pendingJoin?'<div class="err-box" style="background:var(--amber-bg);color:var(--amber);border-color:#fedf89">'+icon('users','sm')+'<span>'+esc(t('joinToView'))+'</span></div>':'')+
  (state.authError?'<div class="err-box">'+icon('alert','sm')+'<span>'+esc(state.authError)+'</span></div>':'')+
  '<form onsubmit="return submitAuth(event)">'+
  (signup?'<div class="field"><label class="f" for="auth-name">'+esc(t('name'))+'</label>'+
    inputRow('user','<input class="input" id="auth-name" autocomplete="name" placeholder="Ahmar">')+'</div>'+
  '<div class="field"><label class="f" for="auth-username">'+esc(t('username'))+'</label>'+
    inputRow('userPlus','<input class="input" id="auth-username" autocomplete="username" placeholder="'+esc(t('usernamePh'))+'" oninput="this.value=this.value.toLowerCase()">')+
    '<div class="hint">'+esc(t('usernameHint'))+'</div></div>':'')+
  '<div class="field"><label class="f" for="auth-email">'+esc(t('email'))+'</label>'+
    inputRow('mail','<input class="input" id="auth-email" type="email" autocomplete="email" placeholder="you@example.com">')+'</div>'+
  '<div class="field"><label class="f" for="auth-pass">'+esc(t('password'))+'</label>'+
    inputRow('lock','<input class="input" id="auth-pass" type="password" autocomplete="'+(signup?'new-password':'current-password')+'" placeholder="••••••••">')+
  (signup?'<div class="hint">'+esc(t('passwordHint'))+'</div>':'')+'</div>'+
  '<button class="btn btn-primary btn-block auth-main-btn" id="auth-btn" type="submit">'+
    (state.busy?'<span class="spinner"></span>'+esc(t('pleaseWait')):esc(signup?t('signup'):t('signIn')))+'</button>'+
  '<button class="btn btn-ghost btn-block auth-alt-btn" type="button" onclick="setAuthMode(\''+(signup?'login':'signup')+'\')">'+
    esc(signup?t('signIn'):t('signup'))+'</button></form>'+
  '<p class="muted small" style="text-align:center;margin:16px 0 0">'+esc(signup?t('haveAccount'):t('noAccount'))+'</p>'+
  '</section></main>';
}
function setAuthMode(m){state.authMode=m;state.authError='';render();}
async function submitAuth(ev){
  ev.preventDefault();if(state.busy)return false;
  const signup=state.authMode==='signup';
  const name=signup?($('#auth-name').value||'').trim():'';
  const username=signup?($('#auth-username').value||'').trim().toLowerCase():'';
  const email=($('#auth-email').value||'').trim();
  const password=$('#auth-pass').value||'';
  state.authError='';
  if((signup&&!name)||!email||!password)state.authError=t('errAuthFields');
  else if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))state.authError=t('errEmail');
  else if(signup&&password.length<6)state.authError=t('errPassword');
  else if(signup&&username&&!USERNAME_RE.test(username))state.authError=t('errUsername');
  if(state.authError){render();return false;}
  state.busy=true;render();
  try{
    const data=await api(signup?'/auth/signup':'/auth/login',{method:'POST',noAuth:true,
      body:signup?Object.assign({name,email,password},username?{username}:{}):{email,password}});
    state.token=data.token;state.user=data.user;
    localStorage.setItem('kamyti_token',state.token);
    state.busy=false;await afterAuth();
  }catch(e){state.busy=false;state.authError=e.message;state.view='auth';render();}
  return false;
}
async function afterAuth(){
  state.view='dashboard';
  await loadKamytis();
  startPolling();
  if(state.pendingJoin)showJoinPrompt();
}
async function logout(){
  stopPolling();
  try{await api('/auth/logout',{method:'POST'});}catch(e){}
  state.token='';state.user=null;state.kamytis=[];state.detail=null;state.invitations=[];state.joinRequests=[];state.removalRequests=[];state.dayView=null;state.notifications=[];state.notifUnread=0;state.notifLoaded=false;state.profileSection='';
  localStorage.removeItem('kamyti_token');sessionStorage.setItem('kamyti_sso_signedout','1');state.authMode='login';if(location.origin===SSO_ORIGIN){location.assign('https://br-sweet-art-bhqxcw1e-accounts.compute.c-10.eu-central-1.aws.neon.tech/logout?return=kamyti');return;}
  if(PAGE!=='home'){location.href=pageUrl('index.html');return;}
  state.view='auth';render();
}
function goHome(ev){if(ev)ev.preventDefault();
  if(PAGE!=='home'||state.readOnly){location.href=pageUrl('index.html');return;}
  if(state.user){state.view='dashboard';render();loadKamytis(true);}else{state.view='auth';render();}
}
/* ---------------- Dashboard ---------------- */
async function loadKamytis(silent){
  if(!silent){state.view='loading';render();}
  try{
    const data=await api('/kamytis?page=1&limit=20');
    state.kamytis=(data.kamytis||[]).map(normalizeListItem);
    state.dashPage=1;state.dashHasMore=!!data.hasMore;
    state.dashTotal=num(data.total)||state.kamytis.length;
    await Promise.all([loadInvitations(),loadJoinRequests(),loadRemovalRequests(),loadFriends(),loadUnreadCount(),loadTurnSwaps()]);
    state.view='dashboard';render();startPolling();
  }catch(e){
    if(!state.token){state.view='auth';render();return;}
    state.view='dashboard';render();toast(e.message,'error');
  }
}
async function loadMoreKamytis(){
  if(!state.dashHasMore)return;
  try{
    const data=await api('/kamytis?page='+(state.dashPage+1)+'&limit=20');
    const seen={};state.kamytis.forEach(k=>seen[k.id]=1);
    (data.kamytis||[]).map(normalizeListItem).forEach(k=>{if(!seen[k.id])state.kamytis.push(k);});
    state.dashPage+=1;state.dashHasMore=!!data.hasMore;
    state.dashTotal=num(data.total)||state.kamytis.length;
    render();
  }catch(e){toast(e.message,'error');btnBusy(btn,false);}
}
function statusPill(s){return '<span class="pill '+esc(s||'active')+'">'+esc(t(s||'active'))+'</span>';}

function renderDashboard(){
  const list=state.kamytis;
  const active=list.filter(k=>k.status==='active');
  const cur=(active[0]||list[0]||{}).currency||'GBP';
  const totalPot=list.filter(k=>k.status!=='archived').reduce((a,k)=>a+num(k.pot),0);
  const collected=list.reduce((a,k)=>a+num(k.collectedTotal),0);
  const expected=list.reduce((a,k)=>a+num(k.expectedTotal),0);
  const pending=Math.max(0,expected-collected);
  const shown=dashShown();
  const first=state.user?String(state.user.name).split(' ')[0]:'';
  const usernameBanner=(state.user&&!state.user.username&&!state.usernameDismissed)?
    '<section class="banner user-b anim"><span class="ic-wrap" style="width:42px;height:42px;border-radius:13px;background:var(--cream-2);color:#92600a;display:grid;place-items:center;flex:none">'+icon('userPlus','lg')+'</span>'+
    '<div class="grow"><b style="font-size:17px">'+esc(t('setUsernameTitle'))+'</b><div class="muted small">'+esc(t('setUsernameText'))+'</div></div>'+
    '<span class="flex"><button class="btn btn-gold btn-sm" onclick="usernameModal()">'+esc(t('setUsernameBtn'))+'</button>'+
    '<button class="btn btn-ghost btn-sm" onclick="state.usernameDismissed=true;render()">'+esc(t('later'))+'</button></span></section>':'';
  const panels=invitationsHtml()+friendRequestsHtml()+joinRequestsHtml()+removalRequestsHtml()+turnSwapsHtml();
  const emptyHtml='<section class="card empty anim anim-2 mt"><div class="art">'+icon('coins','lg')+'</div>'+
    '<h3 style="margin:0 0 6px;font-size:21px">'+esc(list.length?t('noResults'):t('emptyTitle'))+'</h3>'+
    '<p class="muted" style="max-width:440px;margin:0 auto 20px">'+esc(list.length?t('noResults'):t('noCommittees'))+'</p>'+
    '<div class="flex" style="justify-content:center"><button class="btn btn-primary" onclick="openCreate()">'+icon('plus','sm')+esc(t('createFirst'))+'</button>'+
    '<button class="btn btn-ghost" onclick="openScanner()">'+icon('scan','sm')+esc(t('scanQr'))+'</button>'+
    (list.length?'':'<button class="btn btn-ghost" id="sample-btn" onclick="addSample()">'+icon('sparkle','sm')+esc(t('sample'))+'</button>')+
    '</div></section>';
  const loadMore=state.dashHasMore?'<div class="load-more"><button class="btn btn-ghost btn-sm" onclick="loadMoreKamytis()">'+icon('refresh','sm')+esc(t('loadMore'))+' · '+esc(t('showingOf')(list.length,state.dashTotal))+'</button></div>':'';

  if(state.homeView==='committees'){
    $('#app').innerHTML=topbar(userChip())+'<main class="wrap app-main">'+
    '<h1 class="page-title anim">'+esc(t('navCommittees'))+'</h1>'+
    '<p class="muted anim anim-1" style="margin:0 0 6px">'+esc(t('committeesSub'))+'</p>'+
    usernameBanner+panels+
    '<div class="search-row"><div class="search-box">'+icon('search','sm')+
    '<input class="input" id="search" placeholder="'+esc(t('searchPh'))+'" value="'+esc(state.search)+'" oninput="state.search=this.value;renderDashboardList()"></div>'+
    '<button class="mini-btn" onclick="loadKamytis()">'+icon('refresh','sm')+esc(t('refresh'))+'</button></div>'+
    '<div class="chips" id="filter-chips">'+[['all',t('all')],['hosted',t('hosted')],['joined',t('joinedTab')],['active',t('active')],['completed',t('completed')]].map(c=>
      '<button class="chip '+(dashChipOn(c[0])?'on':'')+'" onclick="setDashChip(\''+c[0]+'\')">'+esc(c[1])+'</button>').join('')+'</div>'+
    (list.length?'<div id="k-list">'+kamytiCards(shown)+'</div>'+loadMore:emptyHtml)+
    joinByIdHtml()+
    '</main>'+bottomNav('committees');
    return;
  }

  // Home view
  const nextK=active.filter(k=>(k.nextDueDate||k.missingCount>0)&&!k.fullyPaid&&!k.fullyCollected)
    .sort((a,b)=>String(a.nextDueDate||'9999').localeCompare(String(b.nextDueDate||'9999')))[0];
  const nextDue=nextK?(nextK.dueNow!==undefined?Math.max(0,num(nextK.dueNow))
    :nextK.myDueNow!==undefined?Math.max(0,num(nextK.myDueNow)):num(nextK.amount)):0;
  const nextAdvance=nextK?Math.max(0,num(nextK.advancePaid)):0;
  const stats=[
    ['coins','',fmtMoney(collected,cur),t('totalContributed')],
    ['users','',fmtMoney(totalPot,cur),t('totalPotValue')],
    ['check','',active.length,t('activeKamytis')],
    ['gift','gold',fmtMoney(pending,cur),t('remainingPot')]
  ];
  $('#app').innerHTML=topbar(userChip())+'<main class="wrap app-main">'+
  '<div class="home-head anim"><div><h1 class="page-title" style="margin:0">'+esc(t('helloName')(first))+'</h1>'+
  '<p class="muted" style="margin:3px 0 0">'+esc(t('dashSub'))+'</p></div>'+
  '<span class="flex">'+liveTag()+'</span></div>'+
  usernameBanner+pushBannerHtml()+
  (nextK?'<section class="next-contrib anim anim-1" onclick="goDetail(\''+esc(nextK.id)+'\')" role="button" tabindex="0">'+
    '<span class="nc-ic">'+icon('calendar')+'</span><span class="nc-main">'+
    '<span class="nc-label">'+esc(t('nextContribution'))+' · '+esc(nextK.name)+'</span>'+
    '<span class="nc-amt">'+esc(fmtMoney(nextDue,nextK.currency))+'</span>'+
    (nextK.nextDueDate?'<span class="nc-due">'+esc(t('due'))+': '+esc(fmtDate(nextK.nextDueDate,true))+'</span>':'')+
    (num(nextK.ownLateFeeDue)>0?'<span class="nc-due" style="color:var(--danger)">'+esc(t('lateFeeLine')(fmtMoney(nextK.ownLateFeeDue,nextK.currency),''))+'</span>':'')+
    '</span>'+(nextAdvance>0||nextDue===0
      ?'<span class="pill advance">'+icon('check','sm')+esc(t('paidInAdvance'))+'</span>'
      :'<span class="pill due-soon">'+esc(nextK.missingCount>0?t('missing'):t('dueSoon'))+'</span>')+'</section>':'')+
  '<section class="stats home-stats">'+stats.map((st,i)=>
    '<div class="stat '+st[1]+' anim anim-'+(i+1)+'"><span class="ic-wrap">'+icon(st[0])+'</span><div class="v">'+esc(st[2])+'</div><div class="l">'+esc(st[3])+'</div></div>').join('')+'</section>'+
  panels+
  (list.length?kamytiCards(list.slice(0,3))+
    (list.length>3?'<div class="load-more"><button class="btn btn-ghost btn-sm" onclick="navGo(\'committees\')">'+esc(t('viewAllCommittees'))+'</button></div>':'')
    :emptyHtml)+
  '<div class="home-actions"><button class="btn btn-primary" onclick="openCreate()">'+icon('plus','sm')+esc(t('create'))+'</button>'+
  '<button class="btn btn-ghost" onclick="navGo(\'committees\');setTimeout(()=>{const el=document.getElementById(\'committee-code\');if(el){el.scrollIntoView({behavior:\'smooth\',block:\'center\'});el.focus();}},60)">'+icon('link','sm')+esc(t('joinCommittee'))+'</button>'+
  '<button class="btn btn-gold" onclick="openFindFriends()">'+icon('userPlus','sm')+esc(t('findFriends'))+'</button></div>'+
  '</main>'+bottomNav('home');
}
function invitationsHtml(){
  if(!state.invitations.length)return '';
  return '<section class="card anim" style="margin-top:16px;border-color:#e8d9ae;background:linear-gradient(180deg,#fffdf4,#fff)"><h3 style="margin:0 0 12px" class="flex">'+icon('send')+esc(t('invitationsTitle'))+'<span class="pill gold">'+state.invitations.length+'</span></h3>'+
  state.invitations.map(inv=>
    '<div class="member-row">'+avatar(inv.hostName||inv.kamytiName,0,44,inv.hostAvatar||inv.avatar)+
    '<div style="flex:1;min-width:200px"><div class="pay-name">'+esc(inv.kamytiName)+'</div>'+
    '<div class="pay-sub">'+esc(t('invitedYou')(inv.hostName||''))+' · '+esc(fmtMoney(inv.amount,inv.currency))+' / '+esc(t('share'))+' · '+esc(sharesText(inv.shares||1))+'</div></div>'+
    '<span class="row-actions"><button class="mini-btn solid" onclick="respondInvitation(\''+esc(inv.memberId)+'\',true,\''+esc(inv.kamytiId)+'\')">'+icon('check','sm')+esc(t('accept'))+'</button>'+
    '<button class="mini-btn" onclick="respondInvitation(\''+esc(inv.memberId)+'\',false)">'+icon('x','sm')+esc(t('reject'))+'</button></span></div>').join('')+
  '</section>';
}
function joinRequestsHtml(){
  if(!state.joinRequests.length)return '';
  return '<section class="card anim" style="margin-top:16px;border-color:#e8d9ae;background:linear-gradient(180deg,#fffdf4,#fff)"><h3 style="margin:0 0 12px" class="flex">'+icon('userPlus')+esc(t('joinRequestsTitle'))+'<span class="pill gold">'+state.joinRequests.length+'</span></h3>'+
  state.joinRequests.map(r=>
    '<div class="member-row">'+avatar(r.name||r.username||'?',0,44,r.avatar)+
    '<div style="flex:1;min-width:200px"><div class="pay-name">'+esc(r.name||'')+
    (r.username?' <span class="username-tag">@'+esc(r.username)+'</span>':'')+'</div>'+
    '<div class="pay-sub">'+esc(t('requestedToJoin')(r.name||''))+' · <b>'+esc(r.kamytiName||'')+'</b>'+
    (r.committeeCode?' · <span class="code-nowrap">'+esc(r.committeeCode)+'</span>':'')+' · '+esc(sharesText(r.shares||1))+'</div></div>'+
    '<span class="row-actions"><button class="mini-btn solid" onclick="respondJoinRequest(\''+esc(r.memberId)+'\',true)">'+icon('check','sm')+esc(t('approve'))+'</button>'+
    '<button class="mini-btn" onclick="respondJoinRequest(\''+esc(r.memberId)+'\',false)">'+icon('x','sm')+esc(t('reject'))+'</button></span></div>').join('')+
  '</section>';
}
function removalRequestsHtml(){
  if(!state.removalRequests.length)return '';
  return '<section class="card anim" style="margin-top:16px;border-color:#fecdca;background:linear-gradient(180deg,#fff7f5,#fff)"><h3 style="margin:0 0 12px" class="flex">'+icon('alert')+esc(t('removalTitle'))+'<span class="pill missing">'+state.removalRequests.length+'</span></h3>'+
  state.removalRequests.map(r=>{
    const st=settlementOf(r);const cur=r.currency||'GBP';
    return '<div class="member-row">'+avatar(r.hostName||r.kamytiName||'?',0,44)+
    '<div style="flex:1;min-width:200px"><div class="pay-name">'+esc(r.kamytiName||'')+'</div>'+
    '<div class="pay-sub">'+esc(t('removalPanelText')(r.hostName||'',r.kamytiName||''))+'</div>'+
    '<div class="pay-sub">'+esc(t('paidIn'))+': '+esc(fmtMoney(st.paidIn,cur))+' · '+esc(t('payoutReceived'))+': '+esc(fmtMoney(st.payoutReceived,cur))+
    ' · <b>'+esc(settlementText(st,t('you'),cur))+'</b></div></div>'+
    '<span class="row-actions"><button class="mini-btn" style="color:var(--danger)" onclick="respondRemoval(\''+esc(r.memberId)+'\',true)">'+icon('check','sm')+esc(t('acceptRemoval'))+'</button>'+
    '<button class="mini-btn solid" onclick="respondRemoval(\''+esc(r.memberId)+'\',false)">'+icon('x','sm')+esc(t('rejectRemoval'))+'</button></span></div>';
  }).join('')+'</section>';
}
async function respondRemoval(memberId,accept){
  try{
    await api('/removal-requests/'+encodeURIComponent(memberId)+'/'+(accept?'accept':'reject'),{method:'POST',body:{}});
    toast(accept?t('removalAccepted'):t('removalRejected'));
    await loadRemovalRequests();
    if(accept){state.detail=null;state.dayView=null;goHome();}
    else if(state.view==='detail'&&state.detail)await reloadDetail();
    else loadKamytis(true);
  }catch(e){toast(e.message,'error');}
}
async function respondJoinRequest(memberId,approve,fromDetail){
  try{
    await api('/join-requests/'+encodeURIComponent(memberId)+'/'+(approve?'approve':'reject'),{method:'POST',body:{}});
    toast(approve?t('requestApproved'):t('requestRejected'));
    await loadJoinRequests();
    if(fromDetail&&state.detail){await reloadDetail();return;}
    loadKamytis(true);
  }catch(e){toast(e.message,'error');}
}

function joinByIdHtml(){
  const tab=state.joinTab||'id';
  return '<section class="card anim" style="margin-top:16px"><h3 style="margin:0 0 4px" class="flex">'+icon('userPlus')+esc(t('joinCommittee'))+'</h3>'+
  '<p class="muted small" style="margin:0 0 14px">'+esc(t('joinByIdText'))+'</p>'+
  '<div class="seg" role="tablist"><button class="'+(tab==='id'?'on':'')+'" onclick="state.joinTab=\'id\';render()">'+esc(t('byCommitteeId'))+'</button>'+
  '<button class="'+(tab==='qr'?'on':'')+'" onclick="state.joinTab=\'qr\';render()">'+esc(t('byQrCode'))+'</button></div>'+
  (tab==='qr'
    ?'<button class="btn btn-primary btn-block" onclick="openScanner(\'join\')">'+icon('scan','sm')+esc(t('scanJoinQr'))+'</button>'
    :'<div class="flex"><input class="input" id="committee-code" style="flex:1;min-width:180px;text-transform:uppercase;font-family:ui-monospace,Menlo,monospace;font-weight:700" placeholder="'+esc(t('enterCommitteeId'))+'" autocomplete="off" onkeydown="if(event.key===\'Enter\')searchCommitteeId()">'+
     '<button class="btn btn-primary btn-sm" id="code-search-btn" onclick="searchCommitteeId()">'+icon('search','sm')+esc(t('searchBtn'))+'</button></div>')+
  '</section>';
}
async function searchCommitteeId(){
  const code=(($('#committee-code')||{}).value||'').trim().toUpperCase();
  if(!code){toast(t('enterCommitteeId'),'error');return;}
  const btn=$('#code-search-btn');if(btn){btn.disabled=true;btn.innerHTML='<span class="spinner"></span>'+esc(t('pleaseWait'));}
  try{
    const data=await api('/committee-id/'+encodeURIComponent(code));
    state.codePreview={code,data};state.codeShares=1;
    showCommitteePreview();
  }catch(e){toast(e.message,'error');}
  if(btn){btn.disabled=false;btn.innerHTML=icon('search','sm')+esc(t('searchBtn'));}
}
function showCommitteePreview(){
  const pv=state.codePreview;if(!pv)return;
  const data=pv.data,k=data.kamyti||{};
  const settings=(k.collectionFreq?settingsText(k):'');
  openModal('<h3 class="flex">'+icon('users')+esc(t('committeePreview'))+'</h3>'+
  '<div class="card preview-card" style="box-shadow:none;margin:12px 0"><div class="pay-name" style="font-size:19px">'+esc(k.name||'')+
  '<span class="pill '+esc(k.status||'open')+'">'+esc(t(k.status||'open'))+'</span></div>'+
  '<div class="meta-row">'+
  '<span class="code-nowrap" style="font-family:ui-monospace,Menlo,monospace;font-weight:800;color:var(--emerald-800)">'+esc(k.committeeCode||pv.code)+'</span>'+
  (k.hostName?'<span>'+icon('shield','sm')+esc(t('hostedBy')(k.hostName))+'</span>':'')+
  '<span>'+icon('wallet','sm')+esc(fmtMoney(k.amount,k.currency))+' / '+esc(t('share'))+'</span>'+
  '<span>'+icon('users','sm')+esc(t('membersCount')(k.memberCount||0))+'</span>'+
  (settings?'<span>'+icon('calendar','sm')+esc(settings)+'</span>':'')+
  '</div></div>'+
  (data.isHost?'<p class="muted">'+esc(t('youHostText'))+'</p>'
    :data.alreadyMember?'<p class="muted">'+esc(t('alreadyMemberText'))+'</p>'
    :data.pendingRequest?'<p class="muted">'+esc(t('alreadyRequestedText'))+'</p>'
    :'<div class="field"><label class="f">'+esc(t('sharesLabel'))+'</label><span class="stepper">'+
     '<button type="button" onclick="stepCodeShares(-1)" aria-label="-">−</button><b id="code-shares-v">1</b>'+
     '<button type="button" onclick="stepCodeShares(1)" aria-label="+">+</button></span></div>')+
  '<div class="flex" style="justify-content:flex-end">'+
  ((data.isHost||data.alreadyMember)
    ?'<button class="btn btn-ghost btn-sm" onclick="closeModal()">'+esc(t('close'))+'</button>'+
     '<button class="btn btn-primary btn-sm" onclick="closeModal();goDetail(\''+esc(k.id)+'\')">'+esc(t('openCommittee'))+'</button>'
    :data.pendingRequest
    ?'<button class="btn btn-primary btn-sm" onclick="closeModal()">'+esc(t('close'))+'</button>'
    :'<button class="btn btn-ghost btn-sm" onclick="closeModal()">'+esc(t('cancel'))+'</button>'+
     '<button class="btn btn-primary btn-sm" id="code-req-btn" onclick="requestJoinByCode()">'+icon('send','sm')+esc(t('requestJoin'))+'</button>')+
  '</div>');
}
function stepCodeShares(d){state.codeShares=Math.max(1,Math.min(20,state.codeShares+d));
  const el=$('#code-shares-v');if(el)el.textContent=state.codeShares;}
async function requestJoinByCode(){
  const pv=state.codePreview;if(!pv)return;
  const btn=$('#code-req-btn');if(btn){btn.disabled=true;btn.innerHTML='<span class="spinner"></span>'+esc(t('pleaseWait'));}
  try{
    await api('/committee-id/'+encodeURIComponent(pv.code)+'/request',{method:'POST',body:{shares:state.codeShares}});
    closeModal();toast(t('requestSent'));loadKamytis(true);
  }catch(e){toast(e.message,'error');if(btn)btn.disabled=false;}
}
async function respondInvitation(memberId,accept,kamytiId){
  try{
    await api('/invitations/'+encodeURIComponent(memberId)+'/'+(accept?'accept':'reject'),{method:'POST',body:{}});
    toast(accept?t('inviteAccepted'):t('inviteRejected'));
    await loadInvitations();
    if(accept&&kamytiId){goDetail(kamytiId);return;}
    loadKamytis(true);
  }catch(e){toast(e.message,'error');}
}

function dashShown(){
  const list=state.kamytis;
  let tabList=list;
  if(state.dashTab==='joined')tabList=list.filter(k=>k.role==='member');
  else if(state.dashTab==='hosted')tabList=list.filter(k=>k.role!=='member');
  const q=state.search.trim().toLowerCase();
  return tabList.filter(k=>(state.filter==='all'||k.status===state.filter)&&
    (!q||String(k.name).toLowerCase().includes(q)||String(k.committeeCode||'').toLowerCase().includes(q)));
}
function setDashChip(v){
  if(v==='hosted'||v==='joined'){state.dashTab=v;state.filter='all';}
  else if(v==='all'){state.dashTab='all';state.filter='all';}
  else{state.dashTab='all';state.filter=v;}
  render();
}
function dashChipOn(v){
  if(v==='hosted')return state.dashTab==='hosted';
  if(v==='joined')return state.dashTab==='joined';
  if(v==='all')return state.dashTab==='all'&&state.filter==='all';
  return state.dashTab==='all'&&state.filter===v;
}
function renderDashboardList(){
  const el=$('#k-list');if(el)el.innerHTML=kamytiCards(dashShown());
}

function kamytiCards(shown){
  if(!shown.length)return '<div class="card empty"><p class="muted" style="margin:0">'+esc(t('noResults'))+'</p></div>';
  return '<div class="k-list">'+shown.map((k,i)=>{
    const exp=num(k.expectedTotal),col=num(k.collectedTotal);
    let pct=exp>0?Math.min(100,Math.round(col/exp*100)):(k.progress!==undefined?Math.round(num(k.progress)>1?num(k.progress):num(k.progress)*100):0);
    const cd=deleteCountdown(k);
    const isHosted=k.role!=='member';
    const round=k.currentRound||k.round||k.currentCycle||k.cycleNo||'';
    const rounds=k.totalCycles||k.totalRounds||k.totalShares||'';
    return '<button class="k-card anim'+(isHosted?' hosted':'')+'" style="animation-delay:'+(i*0.05)+'s" onclick="goDetail(\''+esc(k.id)+'\')">'+
    '<span class="k-card-top"><span class="k-ic">'+icon('users')+'</span>'+
    '<span class="k-card-main"><span class="k-name">'+esc(k.name)+'</span>'+
    '<span class="k-sub">'+esc(fmtMoney(k.amount,k.currency))+' · '+esc(k.memberCount||0)+' '+esc(t('members'))+
    (k.committeeCode?' · <span class="code-nowrap">'+esc(k.committeeCode)+'</span>':'')+'</span></span>'+
    statusPill(k.status)+icon('chevR','sm flip')+'</span>'+
    (k.missingCount>0?'<span class="k-missing"><span class="pill missing">'+icon('alert','sm')+esc(t('missingBadge')(k.missingCount,fmtMoney(k.missingAmount,k.currency)))+'</span></span>':'')+
    '<span class="k-meta"><span>'+(round?esc(t('roundOf')(round,rounds||'—')):esc(fmtMoney(k.pot,k.currency))+' '+esc(t('pot')))+'</span>'+
    '<span>'+(k.nextTurnName?esc(t('nextDraw'))+': '+esc(k.nextTurnName)+(k.nextDueDate?' · '+esc(fmtDate(k.nextDueDate)):'')
      :(isHosted?esc(t('hostedByMe')):esc(t('memberRole'))))+'</span></span>'+
    '<span class="k-prog"><span class="progress"><i style="width:'+pct+'%"></i></span><b>'+pct+'%</b></span>'+
    (cd?'<span class="next-turn" style="background:var(--amber-bg);border-color:#fedf89">'+icon('clock')+'<span><b>'+esc(cd)+'</b></span></span>':'')+
    '</button>';
  }).join('')+'</div>';
}
async function addSample(){
  if(state.busy)return;state.busy=true;
  const btn=$('#sample-btn');if(btn){btn.disabled=true;btn.innerHTML='<span class="spinner dark"></span>'+esc(t('pleaseWait'));}
  try{
    const now=new Date();
    const data=await api('/kamytis',{method:'POST',body:{
      name:t('sampleName'),currency:'GBP',amount:200,startDate:todayISO(),
      collectionFreq:'monthly',collectionDay:now.getDate(),drawPeriod:'monthly',drawDay:now.getDate(),
      turnOrder:'listed',startNow:true,note:t('sampleNote'),hostIsMember:false,hostShares:0,
      members:['Ahmed','Fatima','Bilal','Ayesha','Usman'].map(name=>({name,phone:'',shares:1}))
    }});
    state.busy=false;toast(t('sampleCreated'));
    if(data.kamyti&&data.kamyti.id)goDetail(data.kamyti.id);else goHome();
  }catch(e){state.busy=false;toast(e.message,'error');render();}
}
/* ---------------- Create ---------------- */

function openCreate(){
  if($('#create-step-one'))$('#app').innerHTML='';
  state.view='create';state.createStep=1;state.createShuffle=false;state.createTurnRule='listed';state.createFreq='monthly';state.createDrawPeriod='monthly';
  state.createHostIsMember=true;state.createHostShares=1;state.createFriendInvites={};
  state.createMembers=[{name:'',phone:'',shares:1},{name:'',phone:'',shares:1}];
  render();
  loadFriends().then(()=>{if(state.view==='create')renderCreateFriends();});
}
function renderCreateFriends(){
  const el=$('#create-friends');if(el)el.innerHTML=createFriendsHtml();
}
function createFriendsHtml(){
  if(!state.friends.length)
    return '<div class="friend-hint">'+icon('users','sm')+'<span>'+esc(t('noFriendsInviteHint'))+
    ' <a href="#" onclick="event.preventDefault();openFindFriends()"><b>'+esc(t('findFriends'))+'</b></a></span></div>';
  return '<p class="muted small" style="margin:0 0 10px">'+esc(t('createFriendsText'))+'</p>'+
  state.friends.map(f=>{
    const sel=state.createFriendInvites[f.username];
    return '<div class="friend-invite-row'+(sel?' selected':'')+'">'+avatarOf(f,44)+
    '<div class="person-main"><div class="pay-name">'+esc(f.name||f.username)+'</div>'+
    '<span class="username-tag">@'+esc(f.username)+'</span></div>'+
    (sel?'<span class="stepper small-stepper"><button type="button" onclick="stepCreateFriend(\''+esc(f.username)+'\',-1)" aria-label="-">−</button><b>'+sel+'</b>'+
      '<button type="button" onclick="stepCreateFriend(\''+esc(f.username)+'\',1)" aria-label="+">+</button></span>'+
      '<button type="button" class="mini-btn solid" onclick="toggleCreateFriend(\''+esc(f.username)+'\')">'+icon('check','sm')+esc(t('selected'))+'</button>'
      :'<button type="button" class="mini-btn" onclick="toggleCreateFriend(\''+esc(f.username)+'\')">'+icon('userPlus','sm')+esc(t('invite'))+'</button>')+
    '</div>';
  }).join('');
}
function toggleCreateFriend(username){
  if(state.createFriendInvites[username])delete state.createFriendInvites[username];
  else state.createFriendInvites[username]=1;
  renderCreateFriends();
}
function stepCreateFriend(username,d){
  const v=Math.max(1,Math.min(20,(state.createFriendInvites[username]||1)+d));
  state.createFriendInvites[username]=v;renderCreateFriends();
}
function segHtml(id,options,current,fn){
  return '<div class="seg small" id="'+id+'">'+options.map(o=>
    '<button type="button" data-v="'+o[0]+'" class="'+(current===o[0]?'on':'')+'" onclick="'+fn+'(\''+o[0]+'\')">'+esc(t(o[1]))+'</button>').join('')+'</div>';
}
function renderCreate(){
  // Preserve form values during presentation-only rerenders (for example language).
  const draft={};
  if($('#create-step-one'))document.querySelectorAll('#create-step-one input,#create-step-one select,#create-step-one textarea').forEach(el=>{
    if(el.id)draft[el.id]={value:el.value,touched:el.dataset.touched};
  });
  const currencies=['GBP','PKR','USD','EUR','AED','SAR'];
  const today=new Date().getDate();
  $('#app').innerHTML=topbar(userChip())+'<main class="wrap app-main" style="max-width:860px">'+
  '<button class="mini-btn mt" onclick="state.view=\'dashboard\';render()">'+icon('back','sm flip')+esc(t('back'))+'</button>'+
  '<h1 class="anim" style="font-size:clamp(27px,4.5vw,38px);letter-spacing:-.02em;margin:18px 0 4px">'+esc(t('createTitle'))+'</h1>'+
  '<p class="muted anim anim-1" style="margin:0 0 16px">'+esc(t('createSub'))+'</p>'+
  '<div class="steps anim anim-1" id="create-step-indicator" tabindex="-1"><span class="step on"><span class="step-n">1</span>'+esc(t('stepDetails'))+'</span><span class="step-line"></span>'+
  '<span class="step"><span class="step-n">2</span>'+esc(t('stepMembersDraw'))+'</span></div>'+
  '<div id="create-err" role="alert"></div>'+
  '<div class="create-step" id="create-step-one"><h2 class="section-title">'+esc(t('stepDetails'))+'</h2>'+
  '<section class="card anim anim-1"><div class="field"><label class="f" for="c-name">'+esc(t('kamytiName'))+'</label>'+
  '<input class="input" id="c-name" placeholder="'+esc(t('kamytiNamePh'))+'"></div>'+
  '<div class="grid2"><div class="field"><label class="f" for="c-currency">'+esc(t('currency'))+'</label>'+
  '<select class="input" id="c-currency" onchange="updateCreateSummary()">'+currencies.map(c=>'<option'+(c==='GBP'?' selected':'')+'>'+c+'</option>').join('')+'</select></div>'+
  '<div class="field"><label class="f" for="c-amount" id="c-amount-label">'+esc(t(state.createFreq==='daily'?'amountPerShareDaily':'amountPerShareMonthly'))+'</label>'+
  '<input class="input" id="c-amount" type="number" min="0" step="any" inputmode="decimal" placeholder="200" oninput="updateCreateSummary()"></div></div>'+
  '<div class="field" style="margin:0"><label class="f" for="c-note">'+esc(t('note'))+'</label>'+
  '<textarea class="input" id="c-note" placeholder="'+esc(t('notePh'))+'"></textarea></div></section>'+
  '<h2 class="section-title">'+esc(t('collectionSettings'))+'</h2>'+
  '<section class="card anim anim-2">'+
  '<div class="field"><label class="f">'+esc(t('collectionFreq'))+'</label>'+
  segHtml('seg-freq',[['monthly','perMonth'],['half','perHalfMonth'],['daily','perDay']],state.createFreq,'setCreateFreq')+'</div>'+
  '<div class="grid2"><div class="field"><label class="f" for="c-collday" id="c-collday-label">'+esc(t(state.createFreq==='daily'?'collectionDayDaily':state.createFreq==='half'?'collectionDate1':'collectionDate'))+'</label>'+
  '<input class="input" id="c-collday" type="number" min="1" max="31" value="'+today+'" oninput="suggestSecondDay(\'c-collday\',\'c-collday2\');updateCreateSummary()"></div>'+
  '<div class="field" id="c-collday2-wrap" style="'+(state.createFreq==='half'?'':'display:none')+'"><label class="f" for="c-collday2">'+esc(t('collectionDate2'))+'</label>'+
  '<input class="input" id="c-collday2" type="number" min="1" max="31" value="'+secondDaySuggest(today)+'" oninput="this.dataset.touched=1;updateCreateSummary()"></div></div>'+
  '<div class="hint" id="c-coll-hint" style="margin:-6px 0 12px;'+(state.createFreq==='half'?'':'display:none')+'">'+esc(t('halfMonthHint'))+'</div>'+
  '<div class="field"><label class="f">'+esc(t('drawPeriod'))+'</label>'+
  segHtml('seg-draw',[['monthly','drawMonthly'],['half','drawHalf']],state.createDrawPeriod,'setCreateDraw')+'</div>'+
  '<div class="grid2"><div class="field"><label class="f" for="c-drawday" id="c-drawday-label">'+esc(t(state.createDrawPeriod==='half'?'drawDate1':'drawDate'))+'</label>'+
  '<input class="input" id="c-drawday" type="number" min="1" max="31" value="'+today+'" oninput="suggestSecondDay(\'c-drawday\',\'c-drawday2\');updateCreateSummary()"></div>'+
  '<div class="field" id="c-drawday2-wrap" style="'+(state.createDrawPeriod==='half'?'':'display:none')+'"><label class="f" for="c-drawday2">'+esc(t('drawDate2'))+'</label>'+
  '<input class="input" id="c-drawday2" type="number" min="1" max="31" value="'+secondDaySuggest(today)+'" oninput="this.dataset.touched=1;updateCreateSummary()"></div></div>'+
  '<div class="hint" id="c-draw-hint" style="margin:-6px 0 12px;'+(state.createDrawPeriod==='half'?'':'display:none')+'">'+esc(t('halfDrawHint'))+'</div>'+
  '<div class="field"><label class="f" for="c-start">'+esc(t('startDate'))+'</label>'+
  '<input class="input" id="c-start" type="date" value="'+todayISO()+'" onchange="updateCreateSummary()"></div>'+
  '<div class="grid2"><div class="field"><label class="f" for="c-latefee">'+esc(t('lateFeeAmount'))+'</label>'+
  '<input class="input" id="c-latefee" type="number" min="0" step="any" inputmode="decimal" value="0">'+
  '<div class="hint">'+esc(t('lateFeeText'))+'</div></div>'+
  '<div class="field"><label class="f" for="c-lategrace">'+esc(t('lateFeeGrace'))+'</label>'+
  '<input class="input" id="c-lategrace" type="number" min="0" max="60" value="0"></div></div></section>'+
'<div class="create-step-nav"><button type="button" class="btn btn-primary" onclick="advanceCreateStep()">'+esc(t('stepMembersDraw'))+icon('chevR','sm flip')+'</button></div></div>'+
  '<div class="create-step" id="create-step-two" hidden>'+
  '<h2 class="section-title">'+esc(t('inviteFriends'))+'</h2>'+
  '<section class="card anim" id="create-friends">'+createFriendsHtml()+'</section>'+
  '<h2 class="section-title">'+esc(t('yourRole'))+'</h2><div class="choice-grid">'+
  '<button class="choice '+(state.createHostIsMember?'on':'')+'" id="role-member" onclick="setHostRole(true)"><span class="flex">'+icon('users')+'<b>'+esc(t('hostMember'))+'</b></span><span class="muted small" style="display:block;margin-top:5px">'+esc(t('hostMemberD'))+'</span></button>'+
  '<button class="choice '+(!state.createHostIsMember?'on':'')+'" id="role-host" onclick="setHostRole(false)"><span class="flex">'+icon('shield')+'<b>'+esc(t('justHost'))+'</b></span><span class="muted small" style="display:block;margin-top:5px">'+esc(t('justHostD'))+'</span></button></div>'+
  '<div id="host-shares-row" style="margin-top:14px;'+(state.createHostIsMember?'':'display:none')+'"><label class="f">'+esc(t('yourShares'))+'</label><span class="stepper">'+
  '<button type="button" onclick="stepHostShares(-1)" aria-label="-">−</button><b id="host-shares-v">'+state.createHostShares+'</b>'+
  '<button type="button" onclick="stepHostShares(1)" aria-label="+">+</button></span></div>'+
  '<h2 class="section-title">'+esc(t('membersOptional'))+'</h2>'+
  '<p class="muted small" style="margin:0 0 14px">'+esc(t('membersOptionalText'))+'</p>'+
  '<div id="member-list">'+state.createMembers.map(memberEditRow).join('')+'</div>'+
  '<button class="btn btn-ghost btn-block" onclick="addCreateMember()">'+icon('plus','sm')+esc(t('addMember'))+'</button>'+
  '<h2 class="section-title">'+esc(t('turnOrder'))+'</h2><div class="choice-grid" style="grid-template-columns:repeat(auto-fit,minmax(200px,1fr))">'+
  '<button class="choice '+(state.createTurnRule==='host_first'?'on':'')+(state.createHostIsMember?'':' disabled')+'" id="choice-hostfirst" onclick="setTurnRule(\'host_first\')"><span class="flex">'+icon('shield')+'<b>'+esc(t('hostFirst'))+'</b></span><span class="muted small" style="display:block;margin-top:5px">'+esc(t('hostFirstD'))+'</span></button>'+
  '<button class="choice '+(state.createTurnRule==='draw'?'on':'')+'" id="choice-draw" onclick="setTurnRule(\'draw\')"><span class="flex">'+icon('shuffle')+'<b>'+esc(t('randomDraw'))+'</b></span><span class="muted small" style="display:block;margin-top:5px">'+esc(t('randomDrawD'))+'</span></button>'+
  '<button class="choice '+(state.createTurnRule==='listed'?'on':'')+'" id="choice-listed" onclick="setTurnRule(\'listed\')"><span class="flex">'+icon('list')+'<b>'+esc(t('asListed'))+'</b></span><span class="muted small" style="display:block;margin-top:5px">'+esc(t('asListedD'))+'</span></button></div>'+
  '<h2 class="section-title">'+esc(t('potPreview'))+'</h2><div class="summary-box mint" id="create-summary"></div>'+
  '<div class="choice-grid mt">'+
  '<button class="btn btn-primary" id="create-btn" style="padding:16px;flex-direction:column;gap:3px" onclick="submitCreate(false)"><span class="flex">'+icon('userPlus','sm')+esc(t('createInvite'))+'</span><span style="font-size:12px;font-weight:600;opacity:.85">'+esc(t('createInviteD'))+'</span></button>'+
  '<button class="btn btn-gold" id="create-start-btn" style="padding:16px;flex-direction:column;gap:3px" onclick="submitCreate(true)"><span class="flex">'+icon('play','sm')+esc(t('createStart'))+'</span><span style="font-size:12px;font-weight:600;opacity:.8">'+esc(t('createStartD'))+'</span></button></div>'+
  '<div class="create-step-nav"><button type="button" class="btn btn-ghost" onclick="setCreateStep(1)">'+icon('back','sm flip')+esc(t('back'))+'</button></div></div>'+
  '</main>'+bottomNav('committees');
  Object.entries(draft).forEach(([id,data])=>{
    const el=document.getElementById(id);
    if(el){el.value=data.value;if(data.touched!==undefined)el.dataset.touched=data.touched;}
  });
  updateCreateSummary();
  setCreateStep(state.createStep||1,false);
}
function setCreateStep(step,scroll=true){
  state.createStep=step===2?2:1;
  const one=$('#create-step-one'),two=$('#create-step-two'),ind=$('#create-step-indicator');
  if(!one||!two||!ind)return;
  one.hidden=state.createStep!==1;two.hidden=state.createStep!==2;
  const steps=ind.querySelectorAll('.step');
  steps.forEach((el,i)=>{
    el.classList.toggle('on',i+1===state.createStep);
    el.classList.toggle('done',i+1<state.createStep);
    if(i+1===state.createStep)el.setAttribute('aria-current','step');else el.removeAttribute('aria-current');
  });
  const err=$('#create-err');if(err)err.innerHTML='';
  if(scroll){window.scrollTo({top:0,behavior:'smooth'});ind.focus({preventScroll:true});}
}
function createDetailsError(){
  const s=createTotals();
  if(!($('#c-name').value||'').trim())return t('errName');
  if(!(s.amount>0))return t('errAmount');
  if(!$('#c-start').value||!s.start)return t('errDate');
  if(!(s.collectionDay>=1&&s.collectionDay<=31)||!(s.drawDay>=1&&s.drawDay<=31))return t('errDueDay');
  if(state.createFreq==='half'&&(!(s.collectionDay2>=1&&s.collectionDay2<=31)||s.collectionDay2===s.collectionDay))return t('errTwoDates');
  if(state.createDrawPeriod==='half'&&(!(s.drawDay2>=1&&s.drawDay2<=31)||s.drawDay2===s.drawDay))return t('errTwoDates');
  return '';
}
function advanceCreateStep(){
  const err=createDetailsError();
  const el=$('#create-err');
  if(err){el.innerHTML='<div class="err-box">'+icon('alert','sm')+'<span>'+esc(err)+'</span></div>';el.scrollIntoView({behavior:'smooth',block:'center'});return;}
  setCreateStep(2);
}
function suggestSecondDay(firstId,secondId){
  const first=document.getElementById(firstId),second=document.getElementById(secondId);
  if(first&&second&&!second.dataset.touched)second.value=secondDaySuggest(parseInt(first.value,10));
}
function setCreateFreq(v){state.createFreq=v;
  document.querySelectorAll('#seg-freq button').forEach(b=>b.classList.toggle('on',b.dataset.v===v));
  const a=$('#c-amount-label');if(a)a.textContent=t(v==='daily'?'amountPerShareDaily':'amountPerShareMonthly');
  const c=$('#c-collday-label');if(c)c.textContent=t(v==='daily'?'collectionDayDaily':v==='half'?'collectionDate1':'collectionDate');
  const w=$('#c-collday2-wrap');if(w)w.style.display=v==='half'?'':'none';
  const h=$('#c-coll-hint');if(h)h.style.display=v==='half'?'':'none';
  updateCreateSummary();}
function setCreateDraw(v){state.createDrawPeriod=v;
  document.querySelectorAll('#seg-draw button').forEach(b=>b.classList.toggle('on',b.dataset.v===v));
  const c=$('#c-drawday-label');if(c)c.textContent=t(v==='half'?'drawDate1':'drawDate');
  const w=$('#c-drawday2-wrap');if(w)w.style.display=v==='half'?'':'none';
  const h=$('#c-draw-hint');if(h)h.style.display=v==='half'?'':'none';
  updateCreateSummary();}
function memberEditRow(m,i){
  return '<div class="member-edit"><div><label class="f">'+esc(t('memberName'))+' '+(i+1)+'</label>'+
  '<input class="input" value="'+esc(m.name)+'" placeholder="'+esc(t('memberName'))+'" oninput="state.createMembers['+i+'].name=this.value;updateCreateSummary()"></div>'+
  '<div class="phone-f"><label class="f">'+esc(t('phone'))+'</label>'+
  '<input class="input" type="tel" value="'+esc(m.phone)+'" placeholder="'+esc(t('phonePh'))+'" oninput="state.createMembers['+i+'].phone=this.value"></div>'+
  '<div><label class="f">'+esc(t('sharesLabel'))+'</label><span class="stepper">'+
  '<button type="button" onclick="stepShares('+i+',-1)" aria-label="-">−</button><b>'+m.shares+'</b>'+
  '<button type="button" onclick="stepShares('+i+',1)" aria-label="+">+</button></span></div>'+
  '<button class="icon-btn danger" style="margin-bottom:2px" onclick="removeCreateMember('+i+')" title="'+esc(t('remove'))+'" aria-label="'+esc(t('remove'))+'">'+icon('trash','sm')+'</button></div>';
}
function refreshMemberList(){const el=$('#member-list');if(el)el.innerHTML=state.createMembers.map(memberEditRow).join('');updateCreateSummary();}
function addCreateMember(){state.createMembers.push({name:'',phone:'',shares:1});refreshMemberList();
  const inputs=document.querySelectorAll('#member-list .member-edit input');if(inputs.length)inputs[inputs.length-2].focus();}
function removeCreateMember(i){state.createMembers.splice(i,1);refreshMemberList();}
function stepShares(i,d){const m=state.createMembers[i];m.shares=Math.max(1,Math.min(20,(m.shares||1)+d));refreshMemberList();}
function setShuffle(v){setTurnRule(v?'draw':'listed');}
function setTurnRule(v){
  if(v==='host_first'&&!state.createHostIsMember){
    setHostRole(true);toast(t('hostFirstHint'));
  }
  state.createTurnRule=v;state.createShuffle=(v==='draw');
  const map={host_first:'#choice-hostfirst',draw:'#choice-draw',listed:'#choice-listed'};
  Object.keys(map).forEach(k=>{const el=$(map[k]);if(el)el.classList.toggle('on',k===v);});
  const hf=$('#choice-hostfirst');if(hf)hf.classList.toggle('disabled',!state.createHostIsMember);
}
function setHostRole(isMember){state.createHostIsMember=isMember;
  const a=$('#role-member'),b=$('#role-host'),row=$('#host-shares-row');
  if(a)a.classList.toggle('on',isMember);if(b)b.classList.toggle('on',!isMember);
  if(row)row.style.display=isMember?'':'none';
  const hf=$('#choice-hostfirst');if(hf)hf.classList.toggle('disabled',!isMember);
  if(!isMember&&state.createTurnRule==='host_first')setTurnRule('draw');
  updateCreateSummary();}
function stepHostShares(d){state.createHostShares=Math.max(1,Math.min(20,state.createHostShares+d));
  const el=$('#host-shares-v');if(el)el.textContent=state.createHostShares;
  updateCreateSummary();}
function createTotals(){
  const amount=num(($('#c-amount')||{}).value);
  const currency=($('#c-currency')||{}).value||'GBP';
  const start=($('#c-start')||{}).value||todayISO();
  const collectionDay=parseInt(($('#c-collday')||{}).value,10);
  const collectionDay2=parseInt(($('#c-collday2')||{}).value,10);
  const drawDay=parseInt(($('#c-drawday')||{}).value,10);
  const drawDay2=parseInt(($('#c-drawday2')||{}).value,10);
  const named=state.createMembers.filter(m=>(m.name||'').trim());
  const friendShares=Object.values(state.createFriendInvites||{}).reduce((a,v)=>a+num(v),0);
  const totalShares=named.reduce((a,m)=>a+(m.shares||0),0)+(state.createHostIsMember?state.createHostShares:0)+friendShares;
  const cpc=collectionsPerCycle(state.createFreq,state.createDrawPeriod);
  const drawMonths=state.createDrawPeriod==='half'?0.5:1;
  return {amount,currency,start,collectionDay,collectionDay2,drawDay,drawDay2,totalShares,cpc,
    pot:amount*totalShares*cpc,approxMonths:totalShares*drawMonths,
    end:totalShares>0?addMonthsISO(start,Math.max(0,Math.round((totalShares-1)*drawMonths)),Math.min(31,Math.max(1,drawDay||1))):''};
}
function updateCreateSummary(){
  const el=$('#create-summary');if(!el)return;const s=createTotals();
  el.innerHTML=
  '<div class="row"><span>'+esc(t('totalShares'))+'</span><b>'+s.totalShares+'</b></div>'+
  (state.createHostIsMember?'<div class="row"><span>'+esc(t('hostSharesRow'))+'</span><b>'+state.createHostShares+'</b></div>':'')+
  '<div class="row"><span>'+esc(t(state.createFreq==='daily'?'amountPerShareDaily':'amountPerShareMonthly'))+'</span><b>'+esc(fmtMoney(s.amount,s.currency))+'</b></div>'+
  '<div class="row"><span>'+esc(t('collectionsPerDraw'))+'</span><b>'+s.cpc+'</b></div>'+
  '<div class="row"><span>'+esc(t('potPerDraw'))+'</span><span class="big">'+esc(fmtMoney(s.pot,s.currency))+'</span></div>'+
  '<div class="row"><span>'+esc(t('duration'))+'</span><b>'+s.totalShares+' '+esc(t('draws'))+' · '+s.approxMonths+' '+esc(t('approxMonths'))+'</b></div>'+
  '<div class="row"><span>'+esc(t('ends'))+'</span><b>'+esc(fmtDate(s.end,true))+'</b></div>';
}
async function submitCreate(startNow){
  if(state.busy)return;
  const name=($('#c-name').value||'').trim();
  const note=($('#c-note').value||'').trim();
  const s=createTotals();
  const members=state.createMembers.map(m=>({name:(m.name||'').trim(),phone:(m.phone||'').trim(),shares:m.shares}))
    .filter(m=>m.name);
  let err='';
  if(!name)err=t('errName');
  else if(!(s.amount>0))err=t('errAmount');
  else if(!s.start)err=t('errDate');
  else if(!(s.collectionDay>=1&&s.collectionDay<=31)||!(s.drawDay>=1&&s.drawDay<=31))err=t('errDueDay');
  else if(state.createFreq==='half'&&(!(s.collectionDay2>=1&&s.collectionDay2<=31)||s.collectionDay2===s.collectionDay))err=t('errTwoDates');
  else if(state.createDrawPeriod==='half'&&(!(s.drawDay2>=1&&s.drawDay2<=31)||s.drawDay2===s.drawDay))err=t('errTwoDates');
  else if(startNow&&s.totalShares<2)err=t('errStartShares');
  const errEl=$('#create-err');
  if(err){if(createDetailsError())setCreateStep(1,false);
    errEl.innerHTML='<div class="err-box">'+icon('alert','sm')+'<span>'+esc(err)+'</span></div>';
    errEl.scrollIntoView({behavior:'smooth',block:'center'});return;}
  errEl.innerHTML='';state.busy=true;
  const btn=$(startNow?'#create-start-btn':'#create-btn');
  const other=$(startNow?'#create-btn':'#create-start-btn');
  if(btn){btn.disabled=true;btn.innerHTML='<span class="spinner"></span>'+esc(t('pleaseWait'));}
  if(other)other.disabled=true;
  try{
    const data=await api('/kamytis',{method:'POST',body:{name,currency:s.currency,amount:s.amount,
      startDate:s.start,collectionFreq:state.createFreq,collectionDay:s.collectionDay,
      collectionDay2:state.createFreq==='half'?s.collectionDay2:null,
      drawPeriod:state.createDrawPeriod,drawDay:s.drawDay,
      drawDay2:state.createDrawPeriod==='half'?s.drawDay2:null,
      turnOrder:state.createTurnRule,hostFirst:state.createTurnRule==='host_first',note,members,startNow:!!startNow,
      hostIsMember:!!state.createHostIsMember,hostShares:state.createHostIsMember?state.createHostShares:0,
      lateFeeAmount:Math.max(0,num(($('#c-latefee')||{}).value)),
      lateFeeGraceDays:Math.max(0,Math.min(60,parseInt(($('#c-lategrace')||{}).value,10)||0))}});
    const newId=data.kamyti&&data.kamyti.id;
    const friendInvites=Object.entries(state.createFriendInvites||{});
    let invited=0,autoJoined=0;
    if(newId&&friendInvites.length){
      for(const [username,shares] of friendInvites){
        try{
          const inv=await api('/kamytis/'+encodeURIComponent(newId)+'/invite-username',
            {method:'POST',body:{username:username,shares:shares}});
          invited++;if(inv&&inv.autoAccepted)autoJoined++;
        }catch(e){/* keep going: host can re-invite from detail */}
      }
    }
    state.createFriendInvites={};
    state.busy=false;toast(t('created'));
    if(invited)toast(autoJoined?t('autoAcceptedToast'):t('friendInvitesSent')(invited));
    if(newId)goDetail(newId);else goHome();
  }catch(e){
    state.busy=false;toast(e.message,'error');
    if(btn){btn.disabled=false;btn.innerHTML='<span class="flex">'+icon(startNow?'play':'userPlus','sm')+esc(t(startNow?'createStart':'createInvite'))+'</span><span style="font-size:12px;font-weight:600;opacity:.85">'+esc(t(startNow?'createStartD':'createInviteD'))+'</span>';}
    if(other)other.disabled=false;
  }
}
/* ---------------- Detail ---------------- */
async function openDetail(id){
  state.view='loading';state.readOnly=false;state.dayView=null;state._returnDay=false;closeModal(true);render();
  try{
    state.detail=normalizeDetail(await api(detailUrl(id,50,30)));
    applyDetailPaging(state.detail);
    state.calendar={blocks:[],page:0,hasMore:false,total:0,loading:false,forId:id,tried:false};
    state.myPayments={items:[],page:0,hasMore:false,total:0,summary:null,loading:false,forId:id};
    pickDefaultCycle();state.tab='payments';state.view='detail';render();
    window.scrollTo(0,0);
    if(state.detail.cycles.length){loadCalendar(true);if(!isHost())loadMyPayments(true);}
  }catch(e){
    if(PAGE==='kamyti'){
      $('#app').innerHTML=topbar(userChip())+'<main class="wrap" style="max-width:560px">'+
      '<section class="card empty" style="margin-top:40px"><div class="art">'+icon('alert','lg')+'</div>'+
      '<h3 style="margin:0 0 6px">'+esc(t('notFound'))+'</h3><p class="muted">'+esc(e.message)+'</p>'+
      '<button class="btn btn-primary" onclick="goHome()">'+esc(t('backHome'))+'</button></section></main>';
    }else{toast(e.message,'error');loadKamytis();}
  }
}
async function reloadDetail(){
  const id=state.detail&&state.detail.kamyti.id;if(!id)return;
  const payLim=Math.max(50,(state.detail.payments||[]).length);
  const actLim=Math.max(30,(state.detail.activity||[]).length);
  state.detail=normalizeDetail(await api(detailUrl(id,payLim,actLim)));
  applyDetailPaging(state.detail);
  if(!state.detail.cycles.some(c=>String(c.id)===String(state.cycleId)))pickDefaultCycle();
  render();
  if(state.calendar.forId===id&&state.detail.cycles.length)loadCalendar(true,true);
  if(state.dayView&&state.dayView.date)loadDay(state.dayView.date,true);
  if(!isHost()&&state.myPayments.forId===id)loadMyPayments(true,true);
}
async function loadCalendar(reset,keepCount){
  const id=state.detail&&state.detail.kamyti.id;if(!id||state.readOnly)return;
  if(state.calendar.loading)return;
  const page=reset?1:state.calendar.page+1;
  const limit=keepCount?Math.max(62,state.calendar.blocks.length):62;
  state.calendar.loading=true;state.calendar.tried=true;
  try{
    const data=await api('/kamytis/'+encodeURIComponent(id)+'/calendar?page='+page+'&limit='+limit);
    const blocks=data.blocks||[];
    if(reset||page===1)state.calendar.blocks=blocks;
    else{
      const seen={};state.calendar.blocks.forEach(b=>seen[b.date+'|'+b.cycleId]=1);
      blocks.forEach(b=>{if(!seen[b.date+'|'+b.cycleId])state.calendar.blocks.push(b);});
    }
    state.calendar.page=page;state.calendar.hasMore=!!data.hasMore;
    state.calendar.total=num(data.totalBlocks)||state.calendar.blocks.length;
    state.calendar.forId=id;
  }catch(e){/* calendar optional: detail payments still shown in day fallback */}
  state.calendar.loading=false;
  if(state.view==='detail'&&state.tab==='payments'&&(!modalOpen()||state.modalKind==='day'))render();
}
async function loadMyPayments(reset,keepCount){
  const id=state.detail&&state.detail.kamyti.id;if(!id||state.readOnly)return;
  if(state.myPayments.loading)return;
  const page=reset?1:state.myPayments.page+1;
  const limit=keepCount?Math.max(30,state.myPayments.items.length):30;
  state.myPayments.loading=true;
  try{
    const data=await api('/kamytis/'+encodeURIComponent(id)+'/my-payments?page='+page+'&limit='+limit);
    const items=(data.payments||[]).map(normalizePayment);
    if(reset||page===1)state.myPayments.items=items;
    else{
      const seen={};state.myPayments.items.forEach(x=>seen[x.id]=1);
      items.forEach(x=>{if(!seen[x.id])state.myPayments.items.push(x);});
    }
    state.myPayments.page=page;state.myPayments.hasMore=!!data.hasMore;
    state.myPayments.total=num(data.total)||state.myPayments.items.length;
    if(data.summary)state.myPayments.summary=data.summary;
    state.myPayments.forId=id;
  }catch(e){}
  state.myPayments.loading=false;
  if(state.view==='detail'&&(!modalOpen()||state.modalKind==='day'))render();
}
function normalizePayment(pay){
  const cycles=(state.detail&&state.detail.cycles)||[];
  const c=cycles.find(x=>String(x.id)===String(pay.cycleId))||{};
  pay.collectionDate=pay.collectionDate||c.dueDate||'';
  if(pay.isMissing===undefined)
    pay.isMissing=payStatus(pay)!=='paid'&&!!pay.collectionDate&&
      String(pay.collectionDate).slice(0,10)<todayISO();
  return pay;
}
async function openDay(date){
  state.dayView={date:String(date).slice(0,10),data:null,loading:true};
  renderDayPopup();
  loadDay(state.dayView.date);
}
function renderDayPopup(keepScroll){
  if(!state.dayView)return;
  const old=$('#modal-root .modal');
  const y=keepScroll&&old?old.scrollTop:0;
  openModal(dayViewHtml(),'day',true);
  const m=$('#modal-root .modal');if(m&&y)m.scrollTop=y;
}
async function loadDay(date,silent){
  const id=state.detail&&state.detail.kamyti.id;if(!id)return;
  try{
    const data=await api('/kamytis/'+encodeURIComponent(id)+'/day?date='+encodeURIComponent(date));
    (data.payments||[]).forEach(normalizePayment);
    if(state.dayView&&state.dayView.date===date){
      state.dayView.data=data;state.dayView.loading=false;
    }
  }catch(e){
    if(state.dayView&&state.dayView.date===date)state.dayView.loading=false;
    if(!silent)toast(e.message,'error');
  }
  if(state.view==='detail'&&state.dayView&&state.modalKind==='day')renderDayPopup(true);
}
function closeDay(){state.dayView=null;state._returnDay=false;closeModal(true);}
async function markAllDayPaid(){
  const pays=((state.dayView&&state.dayView.data&&state.dayView.data.payments)||[])
    .filter(p=>payStatus(p)!=='paid');
  if(!pays.length){toast(t('allPaid'),'info');return;}
  const btn=$('#mark-all-btn');btnBusy(btn,true);
  try{
    for(const p of pays){
      await api('/payments/'+encodeURIComponent(p.id),{method:'POST',body:{
        paidAmount:num(p.dueAmount),method:p.method||'Cash',note:p.note||''}});
    }
    toast(t('paymentUpdated'));await reloadDetail();
    if(state.dayView)await loadDay(state.dayView.date,true);
  }catch(e){toast(e.message,'error');btnBusy(btn,false);}
}
function pickDefaultCycle(){
  const cycles=(state.detail&&state.detail.cycles)||[];
  if(!cycles.length){state.cycleId=null;return;}
  const today=todayISO();
  const next=cycles.find(c=>!c.payoutPaid&&String(c.dueDate)>=today)
    ||cycles.find(c=>!c.payoutPaid)||cycles[cycles.length-1];
  state.cycleId=next.id;
}
function detailCalcs(){
  const d=state.detail,k=d.kamyti;
  const payments=d.payments||[],cycles=d.cycles||[],members=d.members||[];
  let expected=payments.reduce((a,p)=>a+num(p.dueAmount),0);
  let collected=payments.reduce((a,p)=>a+Math.min(num(p.paidAmount),num(p.dueAmount)),0);
  if(k.expectedTotal!==undefined)expected=num(k.expectedTotal);
  if(k.collectedTotal!==undefined)collected=num(k.collectedTotal);
  else if(k.collected!==undefined)collected=num(k.collected);
  const pct=expected>0?Math.min(100,Math.round(collected/expected*100)):0;
  return {k,payments,cycles,members,expected,collected,pct,
    paidCycles:cycles.filter(c=>c.payoutPaid).length};
}
function memberFinance(m,payments){
  m=m||{};payments=payments||(state.detail&&state.detail.payments)||[];
  const mine=payments.filter(p=>String(p.memberId)===String(m.id));
  const today=todayISO();
  const totalExpected=m.financeExpected!==undefined?num(m.financeExpected)
    :m.expectedTotal!==undefined?num(m.expectedTotal)
    :mine.reduce((a,p)=>a+num(p.dueAmount),0);
  const paidTotal=m.financePaid!==undefined?num(m.financePaid)
    :m.paidTotal!==undefined?num(m.paidTotal)
    :mine.reduce((a,p)=>a+num(p.paidAmount),0);
  const dueToDate=m.dueToDate!==undefined?num(m.dueToDate)
    :mine.filter(p=>String(p.collectionDate||'').slice(0,10)<=today)
      .reduce((a,p)=>a+num(p.dueAmount),0);
  const fullyPaid=m.fullyPaid!==undefined?!!m.fullyPaid
    :(totalExpected>0&&paidTotal>=totalExpected-0.005);
  const advancePaid=m.advancePaid!==undefined?Math.max(0,num(m.advancePaid))
    :(fullyPaid?0:Math.max(0,paidTotal-dueToDate));
  const dueNow=fullyPaid?0:(m.dueNow!==undefined?Math.max(0,num(m.dueNow))
    :Math.max(0,dueToDate-paidTotal));
  const lateFeeDue=Math.max(0,num(m.lateFeeDue));
  return {totalExpected,paidTotal,dueToDate,dueNow,advancePaid,fullyPaid,
    lateFeeDue,lateFeeCount:num(m.lateFeeCount),
    totalToPay:dueNow+lateFeeDue,
    remainingTotal:Math.max(0,totalExpected-paidTotal)};
}
function advancePillHtml(fin,currency){
  if(fin&&fin.fullyPaid)
    return '<span class="pill paid">'+icon('check','sm')+esc(t('fullyPaid'))+'</span>';
  if(fin&&fin.advancePaid>0)
    return '<span class="pill advance">'+icon('check','sm')+esc(t('paidInAdvance'))+
      ' · '+esc(fmtMoney(fin.advancePaid,currency))+'</span>';
  return '';
}
function committeeFullyCollected(){
  if(!state.detail)return false;
  const k=state.detail.kamyti||{};
  if(k.fullyCollected!==undefined)return !!k.fullyCollected;
  const {expected,collected,members,payments}=detailCalcs();
  if(expected>0&&collected>=expected-0.005)return true;
  const parts=(members||[]).filter(m=>m.status==='joined'||m.status==='manual');
  return parts.length>0&&parts.every(m=>memberFinance(m,payments).fullyPaid);
}
function universalQrBtnHtml(extraCls){
  const full=committeeFullyCollected();
  return '<button class="btn btn-primary btn-sm '+(extraCls||'')+'"'+
    (full?' disabled title="'+esc(t('fullyCollectedText'))+'" aria-disabled="true"':'')+
    ' onclick="universalPayQrModal()">'+icon('qr','sm')+esc(t('universalPayQr'))+'</button>'+
    (full?'<span class="qr-disabled-note">'+icon('check','sm')+esc(t('fullyCollected'))+'</span>':'');
}
function statusBannerHtml(){
  const k=state.detail.kamyti;const host=isHost();
  if(k.status==='open'){
    return '<section class="banner open-b anim"><span style="color:var(--amber)">'+icon('clock','lg')+'</span>'+
    '<div class="grow"><b style="font-size:17px">'+esc(t('statusOpenTitle'))+'</b>'+
    '<div class="muted small">'+esc(host?t('statusOpenText'):t('waitingStart'))+'</div>'+
    (host?'<div class="muted small bold" style="margin-top:3px">'+icon('shuffle','sm')+' '+esc(t('drawOrderLocks'))+'</div>':'')+'</div>'+
    (host?'<button class="btn btn-primary btn-sm" onclick="startCommittee()">'+icon('play','sm')+esc(t('startCommittee'))+'</button>':'')+
    '</section>';
  }
  if(k.status==='active'){
    return '<section class="banner active-b anim"><span style="color:#027a48">'+icon('check','lg')+'</span>'+
    '<div class="grow"><b style="font-size:17px">'+esc(t('statusActiveTitle'))+'</b>'+
    '<div class="muted small">'+esc(t('statusActiveText'))+'</div></div>'+
    (!host&&!state.readOnly?'<button class="btn btn-primary btn-sm" onclick="openScanner(\'pay\')">'+icon('scan','sm')+esc(t('scanPayQr'))+'</button>':'')+
    '</section>';
  }
  if(k.status==='completed'){
    const cd=deleteCountdown(k);
    return '<section class="banner done-b anim"><span style="color:var(--amber)">'+icon('alert','lg')+'</span>'+
    '<div class="grow"><b style="font-size:17px">'+esc(t('completedTitle'))+'</b>'+
    '<div class="muted small">'+esc(cd)+(cd?' '+esc(t('exportBefore')):'')+'</div></div></section>';
  }
  return '';
}
function inviteFolded(){
  const k=state.detail.kamyti;
  if(state.inviteFolded[k.id]!==undefined)return !!state.inviteFolded[k.id];
  return k.status!=='open'; // running committee: folded, focus on ongoing
}
function toggleInviteFold(){
  const k=state.detail.kamyti;
  state.inviteFolded[k.id]=!inviteFolded();
  render();
}
function inviteSectionHtml(){
  const k=state.detail.kamyti;
  if(!isHost()||(k.status!=='open'&&k.status!=='active'))return '';
  const folded=inviteFolded();
  const head='<button type="button" class="fold-head" onclick="toggleInviteFold()" aria-expanded="'+(!folded)+'">'+
  '<span><h3 style="margin:0" class="flex">'+icon('userPlus')+esc(t('inviteTitle'))+
  (k.committeeCode?'<span class="pill gold">'+esc(k.committeeCode)+'</span>':'')+'</h3>'+
  '<span class="muted small" style="display:block;margin-top:3px">'+esc(folded?t('inviteFoldedHint'):t('inviteText'))+'</span></span>'+
  '<span class="flex" style="gap:4px"><span class="muted small bold">'+esc(folded?t('showSection'):t('hideSection'))+'</span>'+
  '<span class="chev'+(folded?'':' open')+'">'+icon('chev')+'</span></span></button>';
  if(folded)return '<section class="card anim" style="margin:16px 0">'+head+'</section>';
  const link=k.inviteToken?location.origin+pageUrl('index.html',{join:k.inviteToken}):'';
  return '<section class="card anim" style="margin:16px 0">'+head+'<div style="height:16px"></div>'+friendsInviteHtml()+
  (k.committeeCode?'<div class="code-box"><div style="flex:1;min-width:200px"><div class="small bold" style="opacity:.85">'+esc(t('committeeId'))+'</div>'+
    '<div class="code">'+esc(k.committeeCode)+'</div>'+
    '<div class="small" style="opacity:.85;margin-top:4px">'+esc(t('committeeIdText'))+'</div></div>'+
    '<span class="flex"><button class="btn btn-gold btn-sm" onclick="copyText(\''+esc(k.committeeCode)+'\')">'+icon('copy','sm')+esc(t('copyCommitteeId'))+'</button>'+
    '<button class="btn btn-ghost btn-sm" onclick="copyText(t(\'shareIdText\')(state.detail.kamyti.name,state.detail.kamyti.committeeCode))">'+icon('share','sm')+esc(t('shareIdBtn'))+'</button></span></div>':'')+
  '<div class="invite-grid"><div>'+
  '<div class="field"><label class="f">'+esc(t('inviteLink'))+'</label>'+
  '<div class="flex"><input class="input" style="flex:1;min-width:200px" readonly value="'+esc(link)+'" onclick="this.select()">'+
  '<button class="btn btn-primary btn-sm" onclick="copyText(\''+esc(link)+'\')">'+icon('copy','sm')+esc(t('copyInviteLink'))+'</button>'+
  '<button class="mini-btn" onclick="regenerateInvite(\'link\')">'+icon('refresh','sm')+esc(t('regenLink'))+'</button></div></div>'+
  '<div class="field" style="margin:0"><label class="f">'+esc(t('inviteByUsername'))+'</label>'+
  '<div class="flex" style="align-items:flex-start"><div class="ac-wrap">'+
  '<input class="input" id="invite-username" placeholder="'+esc(t('inviteUsernamePh'))+'" autocomplete="off" oninput="inviteSearch(this.value)">'+
  '<div id="invite-ac"></div></div>'+
  '<span><label class="f" style="margin-bottom:5px">'+esc(t('sharesLabel'))+'</label><span class="stepper">'+
  '<button type="button" onclick="stepInviteShares(-1)" aria-label="-">−</button><b id="invite-shares-v">'+state.inviteShares+'</b>'+
  '<button type="button" onclick="stepInviteShares(1)" aria-label="+">+</button></span></span>'+
  '<button class="btn btn-mint btn-sm" id="invite-send-btn" style="margin-top:24px" onclick="inviteByUsername()">'+icon('send','sm')+esc(t('sendInvite'))+'</button>'+
  '</div></div></div>'+
  '<div style="text-align:center"><label class="f" style="text-align:center">'+esc(t('joinQrTitle'))+'</label>'+
  '<div class="qr-box" id="join-qr-box"><span class="spinner dark"></span></div>'+
  (k.joinQrToken?'<div class="qr-code">KAMYTI-JOIN:'+esc(k.joinQrToken)+'</div>':'')+
  '<p class="muted small" style="max-width:260px;margin:10px auto">'+esc(t('joinQrText'))+'</p>'+
  '<button class="mini-btn" onclick="regenerateInvite(\'qr\')">'+icon('refresh','sm')+esc(t('regenQr'))+'</button></div>'+
  '</div></section>';
}
function memberOwnHtml(){
  const {k,payments,cycles}=detailCalcs();
  const me=myMember();
  let card='';
  if(me){
    const mine=payments.filter(p=>String(p.memberId)===String(me.id));
    const sum=state.myPayments.summary||{};
    const due=sum.expected!==undefined?num(sum.expected):sum.due!==undefined?num(sum.due)
      :mine.reduce((a,p)=>a+num(p.dueAmount),0);
    const paid=sum.paid!==undefined?num(sum.paid):sum.collected!==undefined?num(sum.collected)
      :mine.reduce((a,p)=>a+Math.min(num(p.paidAmount),num(p.dueAmount)),0);
    const fin=memberFinance(me,payments);
    if(sum.dueNow!==undefined)fin.dueNow=Math.max(0,num(sum.dueNow));
    if(sum.advancePaid!==undefined)fin.advancePaid=Math.max(0,num(sum.advancePaid));
    if(sum.fullyPaid!==undefined)fin.fullyPaid=!!sum.fullyPaid;
    const turns=cycles.filter(c=>String(c.turnMemberId)===String(me.id));
    card='<section class="card anim" style="margin:16px 0"><h3 style="margin:0 0 14px" class="flex">'+icon('wallet')+esc(t('myStatus'))+'</h3>'+
    '<div class="stats" style="margin:0">'+
    '<div class="stat"><div class="v">'+esc(me.shares)+'</div><div class="l">'+esc(t('myShares'))+'</div></div>'+
    '<div class="stat gold"><div class="v" style="font-size:17px">'+esc(turns.length?turns.map(c=>t('cycle')+' '+c.cycleNo+' · '+fmtDate(c.payoutDate||c.dueDate)).join(', '):'—')+'</div><div class="l">'+esc(t('myTurn'))+'</div></div>'+
    '<div class="stat"><div class="v" style="font-size:17px">'+esc(fmtMoney(paid,k.currency))+'</div><div class="l">'+esc(t('totalPaid'))+'</div></div>'+
    '<div class="stat gold"><div class="v" style="font-size:17px">'+esc(fmtMoney(fin.dueNow,k.currency))+'</div><div class="l">'+esc(t('dueNow'))+'</div></div>'+
    '</div><div class="flex" style="gap:8px;margin-top:12px">'+advancePillHtml(fin,k.currency)+lateFeePillHtml(fin,k.currency)+
    (fin.lateFeeDue>0?'<span class="pill partial">'+esc(t('totalToPay'))+': '+esc(fmtMoney(fin.totalToPay,k.currency))+'</span>':'')+'</div></section>';
  }
  const info='<section class="card anim anim-1" style="margin:16px 0"><h3 style="margin:0 0 8px" class="flex">'+icon('users')+esc(t('committeeInfo'))+'</h3>'+
  '<div class="meta-row" style="margin-top:0">'+
  (k.hostName?'<span>'+icon('shield','sm')+esc(t('hostedBy')(k.hostName))+'</span>':'')+
  '<span>'+icon('coins','sm')+esc(fmtMoney(k.pot,k.currency))+' '+esc(t('pot'))+'</span>'+
  '<span>'+icon('wallet','sm')+esc(fmtMoney(k.amount,k.currency))+' / '+esc(t('share'))+'</span>'+
  (k.collectionFreq?'<span>'+icon('calendar','sm')+esc(settingsText(k))+'</span>':'')+
  (num(k.lateFeeAmount)>0?'<span>'+icon('alert','sm')+esc(t('lateFee'))+': '+esc(fmtMoney(k.lateFeeAmount,k.currency))+'</span>':'')+
  '</div><button class="btn btn-ghost btn-sm no-print" style="margin-top:14px" onclick="openAgreement()">'+icon('printer','sm')+esc(t('agreementPdf'))+'</button></section>';
  return card+info;
}

function renderDetail(){
  const {k,payments,cycles,members,expected,collected,pct,paidCycles}=detailCalcs();
  const ro=state.readOnly;const host=isHost();
  const tabs=host?[['payments','wallet'],['members','users'],['activity','clock'],['manage','settings']]
    :ro?[['payments','wallet'],['members','users']]
    :[['payments','wallet'],['members','users'],['activity','clock']];
  if(!host&&state.tab==='manage')state.tab='payments';
  const me=myMember();
  const yourShare=num(k.amount)*((me&&num(me.shares))||1);
  const nextCycle=cycles.find(c=>payoutState(c)!=='confirmed');
  const sideHtml=(ro?'':detailSwapsHtml()+(host?friendsInviteCardHtml()+inviteSectionHtml()
    :myRemovalBannerHtml()+myPayoutBannerHtml()+memberOwnHtml()));
  $('#app').innerHTML=topbar(ro?'<span class="pill gold">'+icon('eye','sm')+esc(t('sharedView'))+'</span>':userChip())+
  '<main class="wrap app-main detail-main">'+
  (ro?'':'<button class="mini-btn mt no-print" onclick="goHome()">'+icon('back','sm flip')+esc(t('back'))+'</button>')+
  '<div class="detail-grid"><div class="detail-main-col">'+
  '<section class="card committee-card anim" style="margin-top:14px">'+
  '<div class="flex" style="justify-content:space-between;align-items:flex-start">'+
  '<div class="flex" style="align-items:flex-start"><span class="k-ic big">'+icon('users')+'</span><div>'+
  '<h1 class="committee-name">'+esc(k.name)+'</h1>'+
  '<div class="muted small bold">'+esc(k.note||t('rotatingCommittee'))+'</div>'+
  (k.collectionFreq?'<div class="muted small" style="margin-top:2px">'+esc(settingsText(k))+'</div>':'')+
  (k.committeeCode?'<div class="committee-code">'+esc(t('committeeId'))+': '+esc(k.committeeCode)+'</div>':'')+
  '</div></div>'+
  '<span class="flex" style="gap:6px">'+(ro?'':liveTag()+'<span class="pill '+(host?'hosted-me':'member')+'">'+(host?icon('shield','sm'):'')+esc(host?t('hostedByMe'):t('memberRole'))+'</span>')+statusPill(k.status)+'</span></div>'+
  '<div class="mint-stats"><div class="mint-stat">'+icon('coins','sm')+'<span><b>'+esc(fmtMoney(k.pot,k.currency))+'</b><small>'+esc(t('committeePot'))+'</small></span></div>'+
  '<div class="mint-stat">'+icon('wallet','sm')+'<span><b>'+esc(fmtMoney(yourShare,k.currency))+'</b><small>'+esc(t('yourShare'))+'</small></span></div></div>'+
  '<div class="flex" style="justify-content:space-between;font-size:13.5px;margin-top:14px"><b>'+esc(t('collectionProgress'))+'</b><span class="muted bold">'+pct+'% · '+paidCycles+'/'+cycles.length+' '+esc(t('draws'))+'</span></div>'+
  '<div class="progress" style="margin-top:7px"><i style="width:'+pct+'%"></i></div>'+
  '<div class="muted small bold" style="margin-top:7px">'+esc(fmtMoney(collected,k.currency))+' '+esc(t('collectedOf'))+' · '+esc(fmtMoney(expected,k.currency))+' '+esc(t('expected'))+'</div>'+
  (nextCycle&&k.status==='active'?'<div class="next-payout">'+icon('calendar')+
    '<span class="np-main"><b>'+esc(t('nextPayout'))+'</b><small>'+esc(t('toMember')(nextCycle.turnName||''))+'</small></span>'+
    '<b>'+esc(fmtDate(nextCycle.payoutDate||nextCycle.dueDate))+'</b>'+icon('chevR','sm flip')+'</div>':'')+
  '</section>'+
  (ro?'<div class="err-box mt no-print" style="background:var(--amber-bg);color:var(--amber);border-color:#fedf89">'+icon('eye','sm')+'<span>'+esc(t('viewOnly'))+'</span></div>':'')+
  statusBannerHtml()+
  plannedDrawSectionHtml()+detailTabsHtml(tabs)+
  '<div id="tab-body">'+renderTab()+'</div>'+
  '</div>'+(sideHtml?'<aside class="detail-side">'+sideHtml+'</aside>':'')+'</div>'+
  printSummaryHtml()+
  '</main>'+(ro?'':sideNav('committees'));
  if(host&&k.joinQrToken&&(k.status==='open'||k.status==='active')){
    const el=$('#join-qr-box');if(el)renderQrInto(el,'KAMYTI-JOIN:'+k.joinQrToken);
  }
}
function renderTab(){
  if(state.tab==='members')return renderMembersTab();
  if(state.tab==='activity'&&!state.readOnly)return renderActivityTab();
  if(state.tab==='manage'&&isHost())return renderManageTab();
  return renderPaymentsTab();
}
function payStatus(p){
  const due=num(p.dueAmount),paid=num(p.paidAmount);
  if(paid>=due&&due>0)return 'paid';if(paid>0)return 'partial';return 'pending';
}
function waLink(member,remaining,k,cycle){
  let digits=String(member.phone||'').replace(/[^\d]/g,'');
  if(digits.startsWith('00'))digits=digits.slice(2);
  else if(digits.startsWith('0'))digits='44'+digits.slice(1);
  const msg=t('waMsg')(member.name,fmtMoney(remaining,k.currency),k.name,fmtDate(cycle.dueDate,true));
  return 'https://wa.me/'+digits+'?text='+encodeURIComponent(msg);
}
function payRowHtml(p,i,k,memberById,cycle,ro,aggByMember){
  const m=memberById[p.memberId]||{name:'—',shares:0};
  const st=payStatus(p);const remaining=Math.max(0,num(p.dueAmount)-num(p.paidAmount));
  const cdate=String(p.collectionDate||cycle.dueDate||'').slice(0,10);
  const today=todayISO();
  const missing=st!=='paid'&&!!p.isMissing;
  const upcoming=st==='pending'&&cdate>today;
  const agg=aggByMember?aggByMember[p.memberId]:null;
  const fin=memberFinance(m,(state.detail&&state.detail.payments)||[]);
  const waAmt=agg&&agg.amount>remaining?agg.amount:remaining;
  const waDate=agg&&agg.earliest?agg.earliest:cdate;
  return '<div class="pay-row'+(cdate===today?' today':'')+(missing?' missing-row':'')+'">'+avatar(m.name,i)+
  '<div class="pay-main"><div class="pay-name">'+esc(m.name)+
    '<span class="pill '+(missing?'missing':upcoming?'upcoming':st)+'">'+(st==='paid'?icon('check','sm'):missing?icon('alert','sm'):'')+
    esc(missing?t('missing'):upcoming?t('upcoming'):t(st==='pending'?'pendingP':st))+'</span>'+
    (cdate===today?'<span class="pill gold">'+esc(t('today'))+'</span>':'')+
    ((p.edited||p.editedAt||num(p.editCount)>0)?'<span class="pill edited">'+icon('edit','sm')+esc(t('edited'))+'</span>':'')+
    advancePillHtml(fin,k.currency)+
    (num(p.lateFee)>0?'<span class="pill missing">'+icon('alert','sm')+esc(t('lateFee'))+' '+esc(fmtMoney(p.lateFee,k.currency))+'</span>':'')+'</div>'+
  '<div class="pay-sub">'+esc(fmtDate(cdate,true))+' · '+esc(sharesText(m.shares))+
    (num(p.paidAmount)>0?' · '+esc(fmtMoney(p.paidAmount,k.currency))+' '+esc(t('paidOf'))+' '+esc(fmtMoney(p.dueAmount,k.currency)):'')+
    (p.paidVia==='qr'?' · '+esc(t('viaQr')):(p.method?' · '+esc(t(String(p.method).toLowerCase().includes('bank')?'bank':String(p.method).toLowerCase().includes('card')?'card':String(p.method).toLowerCase().includes('cash')?'cash':'other')):''))+
    (p.paidAt?' · '+esc(fmtDate(p.paidAt)):'')+
    (p.note?' · '+esc(p.note):'')+'</div></div>'+
  '<div class="pay-amt"><div class="due">'+esc(fmtMoney(fin.fullyPaid?0:(remaining>0?remaining:p.dueAmount),k.currency))+'</div>'+
  '<div class="of">'+esc(fin.fullyPaid?t('fullyPaid'):(remaining>0?t('remaining'):t('paid')))+'</div>'+
  (fin.advancePaid>0&&!fin.fullyPaid?'<div class="of due-now">'+esc(t('dueNow'))+': '+esc(fmtMoney(0,k.currency))+'</div>':'')+'</div>'+
  (ro?'':'<div class="row-actions">'+
    (fin.fullyPaid?'<button class="mini-btn" disabled title="'+esc(t('qrDisabledFullyPaid'))+'" aria-disabled="true">'+icon('qr','sm')+esc(t('fullyPaid'))+'</button>'
      :st!=='paid'?'<button class="mini-btn solid" id="pay-btn-'+esc(p.id)+'" onclick="togglePayment(\''+esc(p.id)+'\')">'+icon('check','sm')+esc(t('markPaid'))+'</button>':'')+
    '<button class="mini-btn" onclick="editPaymentModal(\''+esc(p.id)+'\')">'+icon('edit','sm')+esc(t('edit'))+'</button>'+
    (m.phone&&remaining>0?'<a class="mini-btn wa" target="_blank" rel="noopener" href="'+esc(waLink(m,waAmt,k,{dueDate:waDate}))+'">'+icon('message','sm')+esc(t('remind'))+'</a>':'')+
  '</div>')+'</div>';
}
function poolInfo(cycle){
  const payments=(state.detail&&state.detail.payments)||[];
  const cycPays=payments.filter(p=>String(p.cycleId)===String(cycle.id));
  let expected=cycle.poolExpected!==undefined?num(cycle.poolExpected)
    :cycPays.reduce((a,p)=>a+num(p.dueAmount),0);
  let collected=cycle.poolCollected!==undefined?num(cycle.poolCollected)
    :cycPays.reduce((a,p)=>a+Math.min(num(p.paidAmount),num(p.dueAmount)),0);
  const missing=cycPays.filter(p=>p.isMissing&&payStatus(p)!=='paid').length;
  const complete=cycle.poolComplete!==undefined?!!cycle.poolComplete
    :(expected>0&&collected>=expected);
  return {expected,collected,missing,complete,
    pct:expected>0?Math.min(100,Math.round(collected/expected*100)):0};
}
function payoutSectionHtml(cycle,opts){
  const {k,cycles}=detailCalcs();const ro=state.readOnly;const host=isHost();
  const inPopup=!!(opts&&opts.inPopup);
  const pst=payoutState(cycle);const pool=poolInfo(cycle);
  let actions='';
  if(!ro){
    if(host&&k.status==='active'&&!inPopup)actions+=universalQrBtnHtml();
    if(!host&&pst==='given'&&(cycle.isMyTurn||String(cycle.turnMemberId)===String((myMember()||{}).id)))
      actions+='<button class="btn btn-primary btn-sm" onclick="confirmPayout(\''+esc(cycle.id)+'\',this)">'+icon('check','sm')+esc(t('confirmReceived'))+'</button>';
    if(host&&pst==='given')
      actions+='<button class="btn btn-ghost btn-sm" onclick="undoPayout(\''+esc(cycle.id)+'\')">'+icon('refresh','sm')+esc(t('undoPayout'))+'</button>';
    else if(host&&pst==='pending'){
      const dis=pool.complete?'':' disabled title="'+esc(t('collectPoolFirst')(fmtMoney(pool.collected,k.currency),fmtMoney(pool.expected,k.currency),pool.missing))+'"';
      actions+='<button class="btn btn-gold btn-sm"'+dis+' onclick="payoutModal(\''+esc(cycle.id)+'\')">'+icon('coins','sm')+esc(t('markPayoutGiven'))+'</button>';
    }
  }
  return '<section class="card anim" style="margin-bottom:16px"><div class="flex" style="justify-content:space-between;align-items:flex-start">'+
  '<div class="flex">'+avatar(cycle.turnName||'?',cycle.cycleNo,52)+'<div><div class="muted small bold">'+esc(t('thisCycle'))+' · '+esc(t('cycle'))+' '+esc(cycle.cycleNo)+' '+esc(t('of'))+' '+cycles.length+'</div>'+
  '<div style="font-size:20px;font-weight:800">'+esc(cycle.turnName||'—')+' '+esc(t('getsPot'))+' '+esc(fmtMoney(cycle.payoutAmount||k.pot,k.currency))+'</div>'+
  '<div class="muted small bold">'+esc(t('drawDate'))+': '+esc(fmtDate(cycle.payoutDate||cycle.dueDate,true))+
  (cycle.startDate&&cycle.endDate?' · '+esc(fmtDate(cycle.startDate))+' – '+esc(fmtDate(cycle.endDate)):'')+'</div></div></div>'+
  payoutPill(cycle)+'</div>'+
  '<div class="mt"><div class="flex" style="justify-content:space-between;font-size:13.5px"><b>'+esc(fmtMoney(pool.collected,k.currency))+' '+esc(t('poolCollected'))+'</b><span class="muted bold">'+pool.pct+'% · '+esc(fmtMoney(pool.expected,k.currency))+'</span></div>'+
  '<div class="progress" style="margin-top:7px"><i style="width:'+pool.pct+'%"></i></div></div>'+
  (pst==='given'?'<p class="muted small bold" style="margin:12px 0 0">'+esc(t('payoutGivenWaiting')(cycle.turnName||''))+'</p>':'')+
  (host&&pst==='pending'&&!pool.complete?'<p class="muted small bold" style="margin:12px 0 0;color:var(--amber)">'+
    esc(t('collectPoolFirst')(fmtMoney(pool.collected,k.currency),fmtMoney(pool.expected,k.currency),pool.missing))+'</p>':'')+
  (actions?'<div class="flex mt no-print">'+actions+'</div>':'')+'</section>';
}
function plannedDrawSectionHtml(){
  const d=state.detail;if(!d||state.readOnly)return '';
  const k=d.kamyti;if(k.status!=='open')return '';
  const turns=d.plannedTurns||[];if(!turns.length)return '';
  const host=isHost();const listed=(k.turnOrder==='listed');
  const memberById={};(d.members||[]).forEach(m=>memberById[m.id]=m);
  const rows=turns.map((pt,i)=>{
    const m=memberById[pt.memberId]||{};
    const name=pt.memberName||m.name||'—';
    return '<div class="pay-row"><span class="avatar" style="background:linear-gradient(140deg,var(--gold-2),var(--gold));color:#3a2a00">'+esc(pt.drawNo||(i+1))+'</span>'+
    '<div class="pay-main"><div class="pay-name">'+esc(name)+
    (m.isHostMember?'<span class="pill hosted-me">'+icon('shield','sm')+esc(t('hostBadge'))+'</span>':'')+
    (isSelfMember(m)?'<span class="pill member">'+esc(t('you'))+'</span>':'')+'</div>'+
    '<div class="pay-sub">'+esc(t('drawNo')(pt.drawNo||(i+1)))+'</div></div></div>';
  }).join('');
  return '<section class="card anim" style="margin:16px 0;padding:20px">'+
  '<div class="flex" style="justify-content:space-between;align-items:flex-start"><div>'+
  '<h3 style="margin:0" class="flex">'+icon('shuffle')+esc(t('plannedDrawOrder'))+'</h3>'+
  '<p class="muted small" style="margin:5px 0 0;max-width:520px">'+esc(host?t('plannedDrawText'):t('plannedDrawTextMember'))+'</p></div>'+
  (host&&!listed?'<button class="btn btn-ghost btn-sm no-print" onclick="reshuffleDraws()">'+icon('shuffle','sm')+esc(t('reshuffleDraws'))+'</button>':'')+
  '</div>'+
  (host&&listed?'<p class="muted small bold" style="margin:10px 0 0">'+esc(t('reshuffleListedNote'))+'</p>':'')+
  '<div style="margin-top:8px">'+rows+'</div></section>';
}
function reshuffleDraws(){
  if(!state.detail||state.detail.kamyti.status!=='open'||!isHost())return;
  confirmModal(t('reshuffleDraws'),t('reshuffleText'),t('reshuffleDraws'),false,async()=>{
    try{
      const data=await api('/kamytis/'+encodeURIComponent(state.detail.kamyti.id)+'/reshuffle',{method:'POST',body:{}});
      if(data&&Array.isArray(data.plannedTurns))state.detail.plannedTurns=data.plannedTurns;
      toast(t('reshuffleDone'));await reloadDetail();
    }catch(e){toast(e.message,'error');}
  });
}
function cycleChipsHtml(cycles){
  return '<div class="chips no-print">'+cycles.map(c=>
    '<button class="cycle-chip '+(String(c.id)===String(state.cycleId)?'on':'')+'" onclick="state.cycleId=\''+esc(c.id)+'\';render()">'+
    '<span class="n">'+esc(t('cycle'))+' '+esc(c.cycleNo)+(payoutState(c)==='confirmed'?' ✓':'')+'</span>'+
    '<span class="who" style="display:block">'+esc(c.turnName||'—')+'</span>'+
    '<span class="when">'+icon('calendar','sm')+esc(fmtDate(c.payoutDate||c.dueDate))+'</span></button>'
  ).join('')+'</div>';
}
function blockLabel(b,monthly){
  const d=parseDate(b.date);
  if(monthly&&d)return new Intl.DateTimeFormat(state.lang==='ur'?'ur-PK':'en-GB',{month:'long',year:'numeric'}).format(d);
  return fmtDate(b.date,true);
}
function calendarHtml(){
  const {k}=detailCalcs();const monthly=k.collectionFreq==='monthly';
  const blocks=state.calendar.blocks||[];const today=todayISO();
  if(!blocks.length){
    return '<section class="card anim"><h3 style="margin:0 0 4px" class="flex">'+icon('calendar')+esc(t('calendarTitle'))+'</h3>'+
    '<p class="muted small" style="margin:0">'+esc(state.calendar.loading?t('loading'):t('noResults'))+'</p></section>';
  }
  return '<section class="anim"><div class="flex" style="justify-content:space-between"><div>'+
  '<h3 style="margin:0" class="flex">'+icon('calendar')+esc(t('calendarTitle'))+'</h3>'+
  '<p class="muted small" style="margin:4px 0 14px">'+esc(monthly?t('calendarMonthlyText'):k.collectionFreq==='half'?t('calendarHalfText'):t('calendarDailyText'))+'</p></div>'+
  '<span class="flex">'+liveTag()+
  (isHost()&&k.status==='active'?universalQrBtnHtml('no-print'):'')+
  '</span></div>'+
  '<div class="cal-grid">'+blocks.map(b=>{
    const date=String(b.date||'').slice(0,10);
    const expected=num(b.expected),collected=num(b.collected);
    const complete=expected>0&&collected>=expected;
    const pct=expected>0?Math.min(100,Math.round(collected/expected*100)):0;
    return '<button class="cal-block'+(complete?' complete':num(b.missingCount)>0?' has-missing':'')+(date===today?' today':'')+
    '" onclick="openDay(\''+esc(date)+'\')">'+
    '<span class="flex" style="justify-content:space-between;gap:6px"><span class="d">'+esc(blockLabel(b,monthly))+'</span>'+
    (date===today?'<span class="pill gold">'+esc(t('today'))+'</span>':
      complete?'<span class="pill paid">'+icon('check','sm')+esc(t('completeBlock'))+'</span>':
      num(b.missingCount)>0?'<span class="pill missing">'+icon('alert','sm')+esc(b.missingCount)+' '+esc(t('missing'))+'</span>':
      '<span class="pill upcoming">'+esc(t('upcoming'))+'</span>')+'</span>'+
    '<span class="sub" style="display:block">'+esc(t('cycle'))+' '+esc(b.cycleNo||'')+' · '+esc(t('paidCount')(b.paidCount||0,b.totalCount||0))+'</span>'+
    '<span class="amt" style="display:block">'+esc(fmtMoney(collected,k.currency))+' <span class="muted">/ '+esc(fmtMoney(expected,k.currency))+'</span></span>'+
    '<span class="progress" style="display:block;margin-top:9px"><i style="width:'+pct+'%"></i></span>'+
    (num(b.missingCount)>0?'<span class="sub" style="display:block;color:var(--danger)">'+esc(t('missingBadge')(b.missingCount,fmtMoney(b.missingAmount,k.currency)))+'</span>':'')+
    '</button>';
  }).join('')+'</div>'+
  (state.calendar.hasMore?'<div class="load-more"><button class="btn btn-ghost btn-sm" onclick="loadCalendar(false)">'+icon('refresh','sm')+esc(t('loadMore'))+
    ' · '+esc(t('showingOf')(blocks.length,state.calendar.total))+'</button></div>':'')+
  '</section>';
}
function dayViewHtml(){
  const {k,members,cycles}=detailCalcs();const host=isHost();const ro=state.readOnly;
  const dv=state.dayView;const monthly=k.collectionFreq==='monthly';
  const back='<div class="sheet-head flex" style="justify-content:space-between"><b class="flex">'+icon('calendar')+esc(monthly?t('monthDetail'):t('dayDetail'))+'</b>'+
  '<button class="mini-btn icon-only" onclick="closeDay()" aria-label="'+esc(t('close'))+'">'+icon('x','sm')+'</button></div>';
  if(!dv.data){
    return back+'<div class="empty" style="padding:28px 0"><div class="art">'+icon('calendar','lg')+'</div><p class="muted" style="margin:0">'+esc(t('loading'))+'</p></div>';
  }
  const data=dv.data;
  const cycle=(data.cycle&&cycles.find(c=>String(c.id)===String(data.cycle.id)))||data.cycle||{};
  const fullCycle=Object.assign({},cycle,data.cycle||{});
  if(!fullCycle.turnName)fullCycle.turnName=fullCycle.turnMemberName||'';
  const pays=(data.payments||[]).slice();
  const memberById={};members.forEach(m=>memberById[m.id]=m);
  const expected=data.expected!==undefined?num(data.expected):pays.reduce((a,p)=>a+num(p.dueAmount),0);
  const collected=data.collected!==undefined?num(data.collected)
    :pays.reduce((a,p)=>a+Math.min(num(p.paidAmount),num(p.dueAmount)),0);
  const missingCount=data.missingCount!==undefined?num(data.missingCount)
    :pays.filter(p=>p.isMissing&&payStatus(p)!=='paid').length;
  const stats=[
    [t('expectedLabel'),fmtMoney(expected,k.currency),''],
    [t('collectedLabel'),fmtMoney(collected,k.currency),''],
    [t('outstanding'),fmtMoney(Math.max(0,expected-collected),k.currency),
      missingCount?missingCount+' '+t('missing'):'outstanding-stat']
  ];
  return back+
  '<section class="card anim" style="margin-bottom:16px"><div class="flex" style="justify-content:space-between;align-items:flex-start">'+
  '<div><div class="muted small bold">'+esc(monthly?t('monthDetail'):t('dayDetail'))+' · '+esc(t('cycle'))+' '+esc(fullCycle.cycleNo||'')+'</div>'+
  '<h3 style="margin:4px 0;font-size:24px">'+esc(blockLabel({date:dv.date},monthly))+'</h3>'+
  '<div class="muted small bold">'+esc(fullCycle.turnName||'')+' '+esc(t('getsPot'))+' · '+esc(t('drawDate'))+': '+esc(fmtDate(fullCycle.payoutDate||fullCycle.dueDate,true))+'</div></div>'+
  (String(dv.date)===todayISO()?'<span class="pill gold">'+esc(t('today'))+'</span>':'')+'</div>'+
  '<div class="stats day-stats" style="grid-template-columns:repeat(3,1fr);margin:16px 0 0">'+stats.map(st=>
    '<div class="stat '+(st[2]==='outstanding-stat'?'gold':'')+'"><div class="v" style="font-size:17px">'+esc(st[1])+'</div><div class="l">'+esc(st[0])+(st[2]&&st[2]!=='outstanding-stat'?' · '+esc(st[2]):'')+'</div></div>').join('')+'</div>'+
  (host&&k.status==='active'?
    '<div class="day-actions no-print">'+
    '<button class="btn btn-primary" id="mark-all-btn" onclick="markAllDayPaid()">'+icon('check','sm')+esc(t('markAsPaid'))+'</button>'+
    ((fullCycle.payQrToken||cycle.payQrToken)?
      (expected>0&&collected>=expected-0.005
        ?'<button class="btn btn-ghost" disabled title="'+esc(t('fullyCollectedText'))+'" aria-disabled="true">'+
          icon('qr','sm')+esc(t('fullyCollected'))+'</button>'
        :'<button class="btn btn-ghost" onclick="payQrModal(\''+esc(fullCycle.id)+'\',\''+esc(dv.date)+'\')">'+
          icon('qr','sm')+esc(monthly?t('payQrForMonth'):t('payQrForDay'))+'</button>'):'')+
    '</div>'+
    (expected>0&&collected>=expected-0.005?'<p class="qr-disabled-note" style="margin-top:10px">'+icon('check','sm')+esc(t('fullyCollectedText'))+'</p>':''):'')+
  '</section>'+
  (num(data.lateFeeDue)>0?'<div class="err-box" style="background:#fff7f5;color:var(--danger);border-color:#fecdca;margin-bottom:16px">'+icon('alert','sm')+
    '<span>'+esc(t('lateFeeLine')(fmtMoney(data.lateFeeDue,k.currency),data.lateFeeCount||0))+'</span></div>':'')+
  (fullCycle.id?payoutSectionHtml(fullCycle,{inPopup:true}):'')+
  '<section class="card anim anim-1" style="padding:8px 20px">'+
  (pays.length?pays.map((p,i)=>payRowHtml(p,i,k,memberById,fullCycle,ro,null)).join('')
    :'<p class="muted" style="padding:16px 0;margin:0">'+esc(t('noResults'))+'</p>')+
  (!host&&!ro?'<p class="muted small bold" style="padding:12px 0;margin:0">'+icon('eye','sm')+' '+esc(t('othersHidden'))+'</p>':'')+
  '</section>';
}
function renderPaymentsTab(){
  const {k,cycles}=detailCalcs();
  const ro=state.readOnly;const host=isHost();
  if(!cycles.length){
    return (host||ro?'':'<button class="btn btn-primary btn-block" style="margin-bottom:16px;padding:16px" onclick="openScanner(\'pay\')">'+icon('scan')+esc(t('scanPayQr'))+'</button>')+
    '<div class="card empty"><div class="art">'+icon('calendar','lg')+'</div>'+
    '<p class="muted" style="margin:0">'+esc(k.status==='open'?t('statusOpenText'):t('noResults'))+'</p></div>';
  }
  const cycle=cycles.find(c=>String(c.id)===String(state.cycleId))||cycles[0];
  if(ro){
    // share view: no calendar endpoint; show payout + first page rows for selected cycle
    const {payments,members}=detailCalcs();
    const memberById={};members.forEach(m=>memberById[m.id]=m);
    const rows=payments.filter(p=>String(p.cycleId)===String(cycle.id))
      .map((p,i)=>payRowHtml(p,i,k,memberById,cycle,true,null)).join('');
    return cycleChipsHtml(cycles)+payoutSectionHtml(cycle)+
    '<section class="card anim anim-1" style="padding:8px 20px">'+
    (rows||'<p class="muted" style="padding:16px 0;margin:0">'+esc(t('noResults'))+'</p>')+'</section>';
  }
  if(!state.calendar.blocks.length&&!state.calendar.loading&&!state.calendar.tried&&state.calendar.forId===k.id)
    setTimeout(()=>loadCalendar(true),0);
  let html='';
  if(!host)html+='<button class="btn btn-primary btn-block" style="margin-bottom:16px;padding:16px" onclick="openScanner(\'pay\')">'+icon('scan')+esc(t('scanPayQr'))+'</button>';
  html+=cycleChipsHtml(cycles)+payoutSectionHtml(cycle)+calendarHtml();
  if(!host)html+=myHistoryHtml();
  return html;
}
function myHistoryHtml(){
  const {k,cycles}=detailCalcs();const me=myMember();
  if(!me)return '';
  const cycleById={};cycles.forEach(c=>cycleById[c.id]=c);
  const today=todayISO();
  let items=state.myPayments.items.slice();
  if(!items.length&&state.myPayments.forId!==k.id)
    items=(state.detail.payments||[]).filter(p=>String(p.memberId)===String(me.id));
  items.sort((a,b)=>String(a.collectionDate||'').localeCompare(String(b.collectionDate||'')));
  const missing=items.filter(p=>p.isMissing&&payStatus(p)!=='paid');
  const missingAmt=missing.reduce((a,p)=>a+Math.max(0,num(p.dueAmount)-num(p.paidAmount)),0);
  const myTurns=cycles.filter(c=>c.isMyTurn||String(c.turnMemberId)===String(me.id));
  const turnsHtml=myTurns.length?'<section class="card anim" style="padding:8px 20px;margin:16px 0">'+
    myTurns.map(c=>'<div class="pay-row"><span class="avatar" style="background:linear-gradient(140deg,var(--gold-2),var(--gold));color:#3a2a00">'+esc(c.cycleNo)+'</span>'+
    '<div class="pay-main"><div class="pay-name">'+esc(t('myTurn'))+' · '+esc(t('cycle'))+' '+esc(c.cycleNo)+'</div>'+
    '<div class="pay-sub">'+esc(fmtDate(c.payoutDate||c.dueDate,true))+' · '+esc(fmtMoney(c.payoutAmount||k.pot,k.currency))+'</div></div>'+
    payoutPill(c)+
    (payoutState(c)==='given'?'<button class="mini-btn solid" onclick="confirmPayout(\''+esc(c.id)+'\',this)">'+icon('check','sm')+esc(t('confirmReceived'))+'</button>':'')+
    '</div>').join('')+'</section>':'';
  const editedActs=(state.detail.activity||[]).filter(a=>a.action==='payment_edited');
  const rows=items.map(p=>{
    const c=cycleById[p.cycleId]||{};const st=payStatus(p);
    const cdate=String(p.collectionDate||c.dueDate||'').slice(0,10);
    const isMiss=st!=='paid'&&!!p.isMissing;
    const upcoming=st==='pending'&&cdate>today;
    const remaining=Math.max(0,num(p.dueAmount)-num(p.paidAmount));
    return '<div class="pay-row'+(cdate===today?' today':'')+(isMiss?' missing-row':'')+'"><span class="avatar" style="background:linear-gradient(140deg,var(--emerald-700),var(--teal));color:#fff">'+esc(c.cycleNo||'—')+'</span>'+
    '<div class="pay-main"><div class="pay-name">'+esc(fmtDate(cdate,true))+
    '<span class="pill '+(isMiss?'missing':upcoming?'upcoming':st)+'">'+(st==='paid'?icon('check','sm'):isMiss?icon('alert','sm'):'')+
    esc(isMiss?t('missing'):upcoming?t('upcoming'):t(st==='pending'?'pendingP':st))+'</span>'+
    (cdate===today?'<span class="pill gold">'+esc(t('today'))+'</span>':'')+
    ((p.edited||p.editedAt||num(p.editCount)>0)?'<span class="pill edited">'+icon('edit','sm')+esc(t('paymentEditedNote'))+'</span>':'')+'</div>'+
    '<div class="pay-sub">'+esc(t('cycle'))+' '+esc(c.cycleNo||'')+
    (p.paidAt?' · '+esc(t('paidAt'))+' '+esc(fmtDate(p.paidAt)):'')+
    (p.paidVia==='qr'?' · '+esc(t('viaQr')):(p.method?' · '+esc(p.method):''))+
    (p.note?' · '+esc(p.note):'')+'</div></div>'+
    '<div class="pay-amt"><div class="due">'+esc(fmtMoney(remaining>0?remaining:p.dueAmount,k.currency))+'</div>'+
    '<div class="of">'+esc(remaining>0?t('remaining'):t('paid'))+'</div></div></div>';
  }).join('');
  const myFin=memberFinance(me,(state.detail&&state.detail.payments)||items);
  const sum2=state.myPayments.summary||{};
  if(sum2.dueNow!==undefined)myFin.dueNow=Math.max(0,num(sum2.dueNow));
  if(sum2.advancePaid!==undefined)myFin.advancePaid=Math.max(0,num(sum2.advancePaid));
  if(sum2.fullyPaid!==undefined)myFin.fullyPaid=!!sum2.fullyPaid;
  return turnsHtml+
  (myFin.fullyPaid?'<div class="mint-info" style="margin-top:16px">'+icon('check','sm')+'<span><b>'+esc(t('fullyPaid'))+'</b><small>'+esc(t('dueNow'))+': '+esc(fmtMoney(0,k.currency))+'</small></span></div>'
    :myFin.advancePaid>0?'<div class="mint-info" style="margin-top:16px">'+icon('check','sm')+'<span><b>'+esc(t('paidInAdvance'))+'</b><small>'+esc(t('dueNow'))+': '+esc(fmtMoney(0,k.currency))+' · '+esc(fmtMoney(myFin.advancePaid,k.currency))+'</small></span></div>':'')+
  (missing.length?'<div class="missing-banner" style="margin-top:16px">'+icon('alert','sm')+'<span>'+esc(t('myMissingSummary')(missing.length,fmtMoney(missingAmt,k.currency)))+'</span></div>':'')+
  '<section class="card anim" style="padding:8px 20px;margin-top:16px"><h3 style="margin:16px 0 4px">'+esc(t('myHistory'))+'</h3>'+
  (rows||'<p class="muted" style="padding:16px 0;margin:0">'+esc(state.myPayments.loading?t('loading'):t('noResults'))+'</p>')+
  (editedActs.length?'<div style="padding:8px 0 14px">'+editedActs.map(a=>
    '<div class="pay-sub" style="padding:6px 0;border-top:1px solid #f0ebdb">'+icon('edit','sm')+' <b>'+esc(t('act_payment_edited'))+'</b>'+
    (a.detail?' · '+esc(a.detail):'')+' · '+esc(fmtDateTime(a.createdAt))+'</div>').join('')+'</div>':'')+
  (state.myPayments.hasMore?'<div class="load-more"><button class="btn btn-ghost btn-sm" onclick="loadMyPayments(false)">'+icon('refresh','sm')+esc(t('loadMore'))+
    ' · '+esc(t('showingOf')(items.length,state.myPayments.total))+'</button></div>':'')+
  '</section>';
}
function renderMyPaymentsTab(){return renderPaymentsTab();}

function drawChipsHtml(m){
  const draws=(m.drawNumbers||[]).slice().sort((a,b)=>a-b);
  if(!draws.length)return '<span class="muted small bold">'+esc(t('noDrawYet'))+'</span>';
  return draws.map(n=>'<span class="draw-chip">'+icon('shuffle','sm')+esc(t('drawNo')(n))+'</span>').join(' ');
}
function isSelfMember(m){
  return !!(m&&(m.isMe||(m.userId&&state.user&&String(m.userId)===String(state.user.id))||
    (m.username&&state.user&&state.user.username&&m.username===state.user.username)));
}
function myRemovalBannerHtml(){
  const d=state.detail;if(!d||state.readOnly)return '';
  const rem=d.myRemoval||(d.kamyti&&d.kamyti.myRemoval);
  if(!rem)return '';
  const me=myMember();const st=settlementOf(rem);const k=d.kamyti;
  const memberId=rem.memberId||(me&&me.id);
  return '<section class="banner done-b anim"><span style="color:var(--danger)">'+icon('alert','lg')+'</span>'+
  '<div class="grow"><b style="font-size:17px">'+esc(t('removalBannerTitle'))+'</b>'+
  '<div class="muted small">'+esc(t('paidIn'))+': '+esc(fmtMoney(st.paidIn,k.currency))+
  ' · '+esc(t('payoutReceived'))+': '+esc(fmtMoney(st.payoutReceived,k.currency))+
  ' · <b>'+esc(settlementText(st,t('you'),k.currency))+'</b></div></div>'+
  '<span class="flex"><button class="btn btn-danger btn-sm" onclick="respondRemoval(\''+esc(memberId)+'\',true)">'+esc(t('acceptRemoval'))+'</button>'+
  '<button class="btn btn-ghost btn-sm" onclick="respondRemoval(\''+esc(memberId)+'\',false)">'+esc(t('rejectRemoval'))+'</button></span></section>';
}
function renderMembersTab(){
  const {k,payments,members}=detailCalcs();const ro=state.readOnly;const host=isHost();
  const list=members.slice().sort((a,b)=>{
    const da=(a.drawNumbers&&a.drawNumbers[0])||999,db=(b.drawNumbers&&b.drawNumbers[0])||999;
    return da-db||(a.sortOrder||0)-(b.sortOrder||0);
  });
  const rows=list.map((m,i)=>{
    const self=isSelfMember(m);
    const awaiting=m.removalStatus==='awaiting'||m.removalStatus==='pending'||m.removalStatus==='requested';
    let finance='';
    if(host){
      const mine=payments.filter(p=>String(p.memberId)===String(m.id));
      const due=m.financeExpected!==undefined?num(m.financeExpected):mine.reduce((a,p)=>a+num(p.dueAmount),0);
      const paid=m.financePaid!==undefined?num(m.financePaid)
        :m.paidTotal!==undefined?num(m.paidTotal)
        :mine.reduce((a,p)=>a+Math.min(num(p.paidAmount),num(p.dueAmount)),0);
      const pct=due>0?Math.min(100,Math.round(paid/due*100)):0;
      const fin=memberFinance(m,payments);
      finance='<div class="progress" style="margin-top:8px;max-width:340px"><i style="width:'+pct+'%"></i></div>'+
      (advancePillHtml(fin,k.currency)?'<div style="margin-top:8px">'+advancePillHtml(fin,k.currency)+'</div>':'')+'</div>'+
      '<div style="text-align:end"><div class="bold">'+esc(fmtMoney(paid,k.currency))+'</div><div class="muted small bold">'+esc(t('totalPaid'))+'</div>'+
      '<div class="bold" style="margin-top:5px;color:'+(fin.dueNow>0?'var(--amber)':'var(--emerald-700)')+'">'+esc(fmtMoney(fin.dueNow,k.currency))+'</div><div class="muted small bold">'+esc(t('dueNow'))+'</div>'+
      '<div class="muted small bold" style="margin-top:5px">'+esc(t('stillToPay'))+': '+esc(fmtMoney(fin.remainingTotal,k.currency))+'</div>'+
      (fin.lateFeeDue>0?'<div class="bold" style="margin-top:5px;color:var(--danger)">'+esc(fmtMoney(fin.lateFeeDue,k.currency))+'</div><div class="muted small bold">'+esc(t('lateFeeDue'))+'</div>'+
        '<div class="muted small bold" style="margin-top:3px">'+esc(t('totalToPay'))+': '+esc(fmtMoney(fin.totalToPay,k.currency))+'</div>':'')+
      (fin.fullyPaid?'<button class="mini-btn" style="margin-top:8px" disabled title="'+esc(t('qrDisabledFullyPaid'))+'" aria-disabled="true">'+icon('qr','sm')+esc(t('fullyPaid'))+'</button>':'')+'</div>';
    }else if(self){
      const fin=memberFinance(m,payments);
      finance='<div class="flex" style="gap:8px;margin-top:8px"><span class="pill '+(fin.dueNow>0?'partial':'paid')+'">'+
        esc(t('dueNow'))+': '+esc(fmtMoney(fin.dueNow,k.currency))+'</span>'+advancePillHtml(fin,k.currency)+lateFeePillHtml(fin,k.currency)+
        (fin.lateFeeDue>0?'<span class="pill partial">'+esc(t('totalToPay'))+': '+esc(fmtMoney(fin.totalToPay,k.currency))+'</span>':'')+'</div></div>';
    }else finance='</div>';
    const canDirectRemove=host&&!self&&m.status!=='requested'&&
      (k.status==='open'||m.status==='invited'||m.status==='rejected'||m.status==='expired');
    const canSettlementRemove=host&&!self&&k.status==='active'&&
      (m.status==='joined'||m.status==='manual')&&!awaiting;
    return '<div class="member-row">'+avatar(m.name,i,46,m.avatar)+
    '<div style="flex:1;min-width:180px"><div class="pay-name">'+esc(m.name)+
    (m.isHostMember?'<span class="pill hosted-me">'+icon('shield','sm')+esc(t('hostBadge'))+'</span>':'')+
    (self?'<span class="pill member">'+esc(t('you'))+'</span>':'')+
    '<span class="pill gold">'+esc(sharesText(m.shares))+'</span>'+
    '<span class="pill '+esc(m.status||'manual')+'">'+esc(t('st_'+(m.status||'manual')))+'</span>'+
    (awaiting?'<span class="pill removal">'+icon('clock','sm')+esc(t('removalAwaiting'))+'</span>':'')+
    (m.username&&!ro?'<a class="username-tag" style="text-decoration:none" href="'+esc(pageUrl('profile.html',{user:m.username}))+'">@'+esc(m.username)+'</a>'
      :m.username?'<span class="username-tag">@'+esc(m.username)+'</span>':'')+
    (!ro&&!self&&m.username?friendBtnHtml(m):'')+'</div>'+
    '<div class="flex" style="gap:6px;margin-top:6px">'+drawChipsHtml(m)+'</div>'+
    '<div class="pay-sub">'+(host&&m.phone?esc(m.phone):'')+'</div>'+finance+
    (host&&m.status==='requested'?'<span class="row-actions no-print">'+
      '<button class="mini-btn solid" onclick="respondJoinRequest(\''+esc(m.id)+'\',true,true)">'+icon('check','sm')+esc(t('approve'))+'</button>'+
      '<button class="mini-btn" onclick="respondJoinRequest(\''+esc(m.id)+'\',false,true)">'+icon('x','sm')+esc(t('reject'))+'</button></span>'
    :host?'<span class="row-actions no-print">'+swapBtnHtml(m)+
      (num(m.lateFeeDue)>0?'<button class="mini-btn" onclick="lateFeeAction(\''+esc(m.id)+'\',\'waive\','+num(m.lateFeeDue)+',\''+esc(String(m.name).replace(/'/g,''))+'\')">'+icon('check','sm')+esc(t('waiveLateFee'))+'</button>'+
        '<button class="mini-btn solid" onclick="lateFeeAction(\''+esc(m.id)+'\',\'pay\','+num(m.lateFeeDue)+',\''+esc(String(m.name).replace(/'/g,''))+'\')">'+icon('wallet','sm')+esc(t('markLateFeePaid'))+'</button>':'')+
      '<button class="mini-btn icon-only" onclick="editMemberModal(\''+esc(m.id)+'\')" title="'+esc(t('edit'))+'" aria-label="'+esc(t('edit'))+'">'+icon('edit','sm')+'</button>'+
      (canDirectRemove?'<button class="mini-btn icon-only" style="color:var(--danger)" onclick="removeMember(\''+esc(m.id)+'\',\''+esc(String(m.name).replace(/'/g,''))+'\','+(m.status==='invited')+')" title="'+esc(m.status==='invited'?t('cancelInvite'):t('removeMember'))+'" aria-label="'+esc(t('removeMember'))+'">'+icon('trash','sm')+'</button>':'')+
      (canSettlementRemove?'<button class="mini-btn" style="color:var(--danger)" onclick="settlementModal(\''+esc(m.id)+'\')">'+icon('trash','sm')+esc(t('removeMember'))+'</button>':'')+
      '</span>':(!ro&&self?'<span class="row-actions no-print">'+swapBtnHtml(m)+'</span>':''))+
    '</div>';
  }).join('');
  const totalShares=members.reduce((a,m)=>a+num(m.shares),0);
  return '<section class="card anim" style="padding:8px 20px">'+
  '<div class="mint-stats three" style="margin:16px 0 6px">'+
  '<div class="mint-stat">'+icon('users','sm')+'<span><b>'+members.length+'</b><small>'+esc(t('members'))+'</small></span></div>'+
  '<div class="mint-stat">'+icon('layers','sm')+'<span><b>'+totalShares+'</b><small>'+esc(t('totalShares'))+'</small></span></div>'+
  '<div class="mint-stat">'+icon('coins','sm')+'<span><b>'+esc(fmtMoney(k.pot,k.currency))+'</b><small>'+esc(t('monthlyPot'))+'</small></span></div></div>'+
  '<div class="flex" style="justify-content:space-between;margin:10px 0 4px">'+
  '<h3 style="margin:0">'+esc(host?t('memberTotals'):t('membersTab'))+'</h3></div>'+
  (rows||'<p class="muted" style="padding:16px 0;margin:0">'+esc(t('noResults'))+'</p>')+
  (host&&(k.status==='open'||k.status==='active')?'<button class="btn btn-mint btn-block no-print" style="margin:14px 0 16px" onclick="addMemberModal()">'+icon('plus','sm')+esc(t('addMember'))+'</button>':'')+
  '</section>';
}
async function settlementModal(memberId){
  const m=(state.detail.members||[]).find(x=>String(x.id)===String(memberId));
  const k=state.detail.kamyti;
  openModal('<h3 class="flex">'+icon('trash')+esc(t('settlementTitle'))+' — '+esc(m?m.name:'')+'</h3>'+
  '<p class="muted small" style="margin:0 0 14px">'+esc(t('loading'))+'</p>');
  let data;
  try{data=await api('/members/'+encodeURIComponent(memberId)+'/settlement');}
  catch(e){closeModal();toast(e.message,'error');return;}
  const st=settlementOf(data);
  const manual=!m||m.status==='manual'||!m.userId;
  openModal('<h3 class="flex">'+icon('trash')+esc(t('settlementTitle'))+' — '+esc(m?m.name:'')+'</h3>'+
  '<div style="margin:8px 0 14px">'+
  '<div class="settle-row"><span>'+esc(t('paidIn'))+'</span><b>'+esc(fmtMoney(st.paidIn,k.currency))+'</b></div>'+
  '<div class="settle-row"><span>'+esc(t('payoutReceived'))+'</span><b>'+esc(fmtMoney(st.payoutReceived,k.currency))+'</b></div>'+
  '<div class="settle-row"><span>'+esc(t('netLabel'))+'</span><b>'+esc(fmtMoney(st.net,k.currency))+'</b></div></div>'+
  '<div class="err-box" style="background:var(--amber-bg);color:var(--amber);border-color:#fedf89">'+icon('alert','sm')+
  '<span>'+esc(settlementText(st,m?m.name:'',k.currency))+'</span></div>'+
  '<label class="flex" style="align-items:flex-start;gap:10px;font-weight:700;margin:6px 0 18px;cursor:pointer">'+
  '<input type="checkbox" id="settle-check" style="width:20px;height:20px;margin-top:2px" onchange="document.getElementById(\'settle-send\').disabled=!this.checked">'+
  '<span>'+esc(t('settlementDone'))+'</span></label>'+
  '<div class="flex" style="justify-content:flex-end"><button class="btn btn-ghost btn-sm" onclick="closeModal()">'+esc(t('cancel'))+'</button>'+
  '<button class="btn btn-danger btn-sm" id="settle-send" disabled onclick="sendRemoval(\''+esc(memberId)+'\','+manual+')">'+
  icon('send','sm')+esc(manual?t('removeMember'):t('sendRemoval'))+'</button></div>');
}
async function sendRemoval(memberId,manual){
  const btn=$('#settle-send');if(btn)btn.disabled=true;
  try{
    const data=await api('/members/'+encodeURIComponent(memberId)+'/removal',
      {method:'POST',body:{settlementConfirmed:true}});
    closeModal();
    toast(data&&(data.removed||data.status==='removed')?t('memberRemoved'):t('removalSent'));
    await reloadDetail();
  }catch(e){toast(e.message,'error');if(btn)btn.disabled=false;}
}


function activityIcon(action){
  const a=String(action||'');
  if(a.includes('payout'))return ['gift','gold'];
  if(a.includes('payment'))return ['check','green'];
  if(a.includes('member')||a.includes('join')||a.includes('invite'))return ['userPlus','mint'];
  if(a.includes('reshuffle')||a.includes('swap'))return ['shuffle','mint'];
  if(a.includes('late_fee'))return ['alert','gold'];
  if(a.includes('removal')||a.includes('removed'))return ['alert','red'];
  return ['clock','mint'];
}
function renderActivityTab(){
  const acts=(state.detail.activity||[]).slice();
  if(!acts.length)return '<div class="card empty"><p class="muted" style="margin:0">'+esc(t('noActivity'))+'</p></div>';
  const groups={};const order=[];
  acts.forEach(a=>{
    const key=String(a.createdAt||'').slice(0,10)||'—';
    if(!groups[key]){groups[key]=[];order.push(key);}
    groups[key].push(a);
  });
  return '<section class="card anim">'+order.map(key=>
    '<div class="act-date"><span class="pill mint-pill">'+esc(fmtDate(key,true))+'</span></div>'+
    groups[key].map(a=>{
      const ic=activityIcon(a.action);
      const title=t('act_'+(a.action||''))==='act_'+(a.action||'')
        ?(a.action||'').replace(/_/g,' '):t('act_'+(a.action||''));
      const time=a.createdAt?new Intl.DateTimeFormat(state.lang==='ur'?'ur-PK':'en-GB',
        {hour:'numeric',minute:'2-digit'}).format(new Date(a.createdAt)):'';
      return '<div class="act-row"><span class="act-ic '+ic[1]+'">'+icon(ic[0],'sm')+'</span>'+
      '<div class="person-main"><b>'+esc(title)+'</b>'+
      (a.detail?'<div class="muted small">'+esc(a.detail)+'</div>':'')+'</div>'+
      '<span class="muted small bold">'+esc(time)+'</span></div>';
    }).join('')
  ).join('')+
  (state.activityHasMore?'<div class="load-more"><button class="btn btn-ghost btn-sm" onclick="loadMoreActivity()">'+icon('refresh','sm')+esc(t('loadMore'))+
    ' · '+esc(t('showingOf')(acts.length,state.activityTotal))+'</button></div>':'')+'</section>';
}
async function loadMoreActivity(){
  const id=state.detail&&state.detail.kamyti.id;if(!id||!state.activityHasMore)return;
  const page=Math.floor((state.detail.activity||[]).length/30)+1;
  try{
    const data=await api('/kamytis/'+encodeURIComponent(id)+
      '?paymentsPage=1&paymentsLimit=1&activityPage='+page+'&activityLimit=30');
    const seen={};(state.detail.activity||[]).forEach(a=>seen[a.id||JSON.stringify(a)]=1);
    (data.activity||[]).forEach(a=>{const key=a.id||JSON.stringify(a);
      if(!seen[key])state.detail.activity.push(a);});
    state.activityHasMore=!!data.activityHasMore;
    state.activityTotal=num(data.activityTotal)||state.detail.activity.length;
    render();
  }catch(e){toast(e.message,'error');btnBusy(btn,false);}
}
function shareUrl(token){return location.origin+pageUrl('kamyti.html',{share:token});}

function manageSettingsHtml(k){
  const freq=k.collectionFreq||'monthly',draw=k.drawPeriod||'monthly';
  const opt=(v,label,cur)=>'<option value="'+v+'"'+(cur===v?' selected':'')+'>'+esc(t(label))+'</option>';
  return '<div class="field"><label class="f">'+esc(t('collectionSettings'))+'</label>'+
  '<div class="muted small bold" style="margin-bottom:10px">'+esc(settingsText(k))+'</div>'+
  '<div class="grid2"><div class="field"><label class="f" for="e-freq">'+esc(t('collectionFreq'))+'</label>'+
  '<select class="input" id="e-freq" onchange="toggleManageDay2()">'+
  opt('monthly','perMonth',freq)+opt('half','perHalfMonth',freq)+opt('daily','perDay',freq)+'</select></div>'+
  '<div class="field"><label class="f" for="e-drawperiod">'+esc(t('drawPeriod'))+'</label>'+
  '<select class="input" id="e-drawperiod" onchange="toggleManageDay2()">'+
  opt('monthly','drawMonthly',draw)+opt('half','drawHalf',draw)+'</select></div></div>'+
  '<div class="grid2"><div class="field"><label class="f" for="e-collday" id="e-collday-label">'+esc(t(freq==='half'?'collectionDate1':'collectionDate'))+'</label>'+
  '<input class="input" id="e-collday" type="number" min="1" max="31" value="'+esc(k.collectionDay||1)+'" oninput="suggestSecondDay(\'e-collday\',\'e-collday2\')"></div>'+
  '<div class="field" id="e-collday2-wrap" style="'+(freq==='half'?'':'display:none')+'"><label class="f" for="e-collday2">'+esc(t('collectionDate2'))+'</label>'+
  '<input class="input" id="e-collday2" type="number" min="1" max="31" value="'+esc(k.collectionDay2||secondDaySuggest(k.collectionDay))+'" oninput="this.dataset.touched=1"></div></div>'+
  '<div class="grid2"><div class="field"><label class="f" for="e-drawday" id="e-drawday-label">'+esc(t(draw==='half'?'drawDate1':'drawDate'))+'</label>'+
  '<input class="input" id="e-drawday" type="number" min="1" max="31" value="'+esc(k.drawDay||1)+'" oninput="suggestSecondDay(\'e-drawday\',\'e-drawday2\')"></div>'+
  '<div class="field" id="e-drawday2-wrap" style="'+(draw==='half'?'':'display:none')+'"><label class="f" for="e-drawday2">'+esc(t('drawDate2'))+'</label>'+
  '<input class="input" id="e-drawday2" type="number" min="1" max="31" value="'+esc(k.drawDay2||secondDaySuggest(k.drawDay))+'" oninput="this.dataset.touched=1"></div></div>'+
  '<div class="grid2"><div class="field"><label class="f" for="e-amount">'+esc(t(freq==='daily'?'amountPerShareDaily':'amountPerShareMonthly'))+'</label>'+
  '<input class="input" id="e-amount" type="number" min="0" step="any" inputmode="decimal" value="'+esc(k.amount)+'"></div>'+
  '<div class="field"><label class="f" for="e-start">'+esc(t('startDate'))+'</label>'+
  '<input class="input" id="e-start" type="date" value="'+esc(String(k.startDate||'').slice(0,10))+'"></div></div></div>';
}
function toggleManageDay2(){
  const freq=($('#e-freq')||{}).value,draw=($('#e-drawperiod')||{}).value;
  const cw=$('#e-collday2-wrap');if(cw)cw.style.display=freq==='half'?'':'none';
  const dw=$('#e-drawday2-wrap');if(dw)dw.style.display=draw==='half'?'':'none';
  const cl=$('#e-collday-label');if(cl)cl.textContent=t(freq==='half'?'collectionDate1':'collectionDate');
  const dl=$('#e-drawday-label');if(dl)dl.textContent=t(draw==='half'?'drawDate1':'drawDate');
}
function renderManageTab(){
  const k=state.detail.kamyti;
  const row=(ic,label,value)=>'<div class="menu-row static"><span class="menu-ic">'+icon(ic,'sm')+'</span>'+
    '<span class="menu-label">'+esc(label)+'</span><span class="menu-value">'+value+'</span></div>';
  return '<div style="display:grid;gap:16px">'+
  '<section class="card anim"><h3 style="margin:0 0 8px">'+esc(t('committeeDetails'))+'</h3>'+
  row('edit',t('kamytiName'),esc(k.name))+
  row('list',t('note'),esc(k.note||'—'))+
  row('chart',t('status'),statusPill(k.status))+
  (k.committeeCode?row('qr',t('committeeId'),'<b class="committee-code" style="margin:0">'+esc(k.committeeCode)+'</b>'):'')+
  '</section>'+
  '<section class="card anim anim-1"><h3 style="margin:0 0 8px">'+esc(t('sharingTools'))+'</h3>'+
  '<div class="menu-row static"><span class="menu-ic">'+icon('link','sm')+'</span>'+
  '<span class="menu-label">'+esc(t('shareReadOnly'))+'<small class="muted" style="display:block;font-weight:600">'+esc(t('shareText'))+'</small></span>'+
  '<button class="switch'+(k.shareToken?' on':'')+'" role="switch" aria-checked="'+!!k.shareToken+'" aria-label="'+esc(t('shareReadOnly'))+'" onclick="toggleShare('+(!k.shareToken)+')"></button></div>'+
  (k.shareToken?'<div class="flex" style="margin:10px 0"><input class="input" style="flex:1;min-width:200px" readonly value="'+esc(shareUrl(k.shareToken))+'" onclick="this.select()">'+
   '<button class="btn btn-primary btn-sm" onclick="copyShare()">'+icon('copy','sm')+esc(t('copyLink'))+'</button></div>':'')+
  '<button class="menu-row" onclick="exportCsv()"><span class="menu-ic">'+icon('download','sm')+'</span>'+
  '<span class="menu-label">'+esc(t('exportCsv'))+'<small class="muted" style="display:block;font-weight:600">'+esc(t('exportCsvText'))+'</small></span>'+icon('chevR','sm flip')+'</button>'+
  '<button class="menu-row" onclick="window.print()"><span class="menu-ic">'+icon('printer','sm')+'</span>'+
  '<span class="menu-label">'+esc(t('printSummary'))+'<small class="muted" style="display:block;font-weight:600">'+esc(t('printSummaryText'))+'</small></span>'+icon('chevR','sm flip')+'</button>'+
  '<button class="menu-row" onclick="openAgreement()"><span class="menu-ic">'+icon('printer','sm')+'</span>'+
  '<span class="menu-label">'+esc(t('agreementPdf'))+'<small class="muted" style="display:block;font-weight:600">'+esc(t('agreementPdfText'))+'</small></span>'+icon('chevR','sm flip')+'</button>'+
  '</section>'+
  '<section class="card anim anim-2"><h3 style="margin:0 0 14px" class="flex">'+icon('edit')+esc(t('editKamyti'))+'</h3>'+
  '<div class="field"><label class="f" for="e-name">'+esc(t('kamytiName'))+'</label><input class="input" id="e-name" value="'+esc(k.name)+'"></div>'+
  '<div class="field"><label class="f" for="e-note">'+esc(t('note'))+'</label><textarea class="input" id="e-note">'+esc(k.note||'')+'</textarea></div>'+
  '<div class="field"><label class="f" for="e-status">'+esc(t('status'))+'</label><select class="input" id="e-status">'+
  ['open','active','completed','archived'].map(s=>'<option value="'+s+'"'+(k.status===s?' selected':'')+'>'+esc(t(s))+'</option>').join('')+'</select></div>'+
  (k.status==='open'?manageSettingsHtml(k)
    :'<div class="field"><label class="f">'+esc(t('collectionSettings'))+'</label>'+
     '<div class="muted small bold">'+esc(settingsText(k))+'</div>'+
     '<div class="hint">'+esc(t('settingsLockedNote'))+'</div></div>')+
  '<div class="grid2"><div class="field"><label class="f" for="e-latefee">'+esc(t('lateFeeAmount'))+'</label>'+
  '<input class="input" id="e-latefee" type="number" min="0" step="any" inputmode="decimal" value="'+num(k.lateFeeAmount)+'">'+
  '<div class="hint">'+esc(t('lateFeeText'))+' '+esc(t('lateFeeGoingForward'))+'</div></div>'+
  '<div class="field"><label class="f" for="e-lategrace">'+esc(t('lateFeeGrace'))+'</label>'+
  '<input class="input" id="e-lategrace" type="number" min="0" max="60" value="'+num(k.lateFeeGraceDays)+'"></div></div>'+
  '<button class="btn btn-primary btn-sm" onclick="saveKamytiEdit()">'+icon('check','sm')+esc(t('save'))+'</button></section>'+
  '<section class="card anim anim-3 danger-zone"><h3 style="margin:0 0 4px;color:var(--danger)">'+esc(t('dangerZone'))+'</h3>'+
  '<button class="menu-row danger-row" onclick="confirmDelete()"><span class="menu-ic danger-ic">'+icon('trash','sm')+'</span>'+
  '<span class="menu-label" style="color:var(--danger)">'+esc(t('deleteKamyti'))+
  '<small class="muted" style="display:block;font-weight:600">'+esc(t('deleteWarn'))+'</small></span>'+icon('chevR','sm flip')+'</button></section></div>';
}
function printSummaryHtml(){
  const {k,payments,cycles,members,collected,expected}=detailCalcs();
  const memberById={};members.forEach(m=>memberById[m.id]=m);
  const rows=cycles.map(c=>{
    const ps=payments.filter(p=>String(p.cycleId)===String(c.id));
    const pool=poolInfo(c);
    const col=pool.collected;
    const exp=pool.expected;
    return '<tr><td>'+esc(c.cycleNo)+'</td><td>'+esc(fmtDate(c.dueDate))+'</td><td>'+esc(c.turnName||'')+'</td>'+
    '<td>'+esc(fmtMoney(col,k.currency))+' / '+esc(fmtMoney(exp,k.currency))+'</td>'+
    '<td>'+esc(payoutState(c)==='confirmed'?t('payoutConfirmed'):payoutState(c)==='given'?t('waitingConfirm'):t('payoutPending'))+'</td></tr>';
  }).join('');
  return '<section class="print-only"><h1>'+esc(t('summaryFor'))+': '+esc(k.name)+'</h1>'+
  '<p>'+esc(t('pot'))+': '+esc(fmtMoney(k.pot,k.currency))+' · '+esc(t('perShare'))+': '+esc(fmtMoney(k.amount,k.currency))+
  ' · '+esc(t('collected'))+': '+esc(fmtMoney(collected,k.currency))+' / '+esc(fmtMoney(expected,k.currency))+'</p>'+
  '<table><thead><tr><th>'+esc(t('cycle'))+'</th><th>'+esc(t('dueDate'))+'</th><th>'+esc(t('turn'))+'</th><th>'+esc(t('collected'))+'</th><th>'+esc(t('payout'))+'</th></tr></thead><tbody>'+rows+'</tbody></table>'+
  '<p class="small">'+esc(t('generatedOn'))+' '+esc(fmtDate(todayISO(),true))+' · Kamyti</p></section>';
}
/* ---------------- Modals & actions ---------------- */
function openModal(html,kind,wide){
  if(state.modalKind==='day'&&kind!=='day')state._returnDay=true;
  state.modalKind=kind||'other';
  $('#modal-root').innerHTML='<div class="modal-back" onclick="if(event.target===this)closeModal()">'+
  '<div class="modal'+(wide?' wide':'')+(kind?' '+kind+'-modal':'')+'" role="dialog" aria-modal="true">'+html+'</div></div>';
}
function closeModal(force){
  if(state.modalKind==='pushPrompt')pushPromptDismissed=true;
  stopScanner();stopPayQrSession();
  if(!force&&state._returnDay&&state.dayView){
    state._returnDay=false;renderDayPopup(true);return;
  }
  state._returnDay=false;state.modalKind=null;$('#modal-root').innerHTML='';
}
function confirmModal(title,body,confirmLabel,danger,onConfirm){
  window._confirmCb=onConfirm;
  openModal('<h3>'+esc(title)+'</h3><p class="muted" style="margin:0 0 20px">'+esc(body)+'</p>'+
  '<div class="flex" style="justify-content:flex-end"><button class="btn btn-ghost btn-sm" onclick="closeModal()">'+esc(t('cancel'))+'</button>'+
  '<button class="btn '+(danger?'btn-danger':'btn-primary')+' btn-sm" onclick="closeModal();window._confirmCb&&window._confirmCb()">'+esc(confirmLabel)+'</button></div>');
}
function methodSelect(id,current){
  const opts=[['Cash','cash'],['Bank transfer','bank'],['Card','card'],['Other','other']];
  return '<select class="input" id="'+id+'">'+opts.map(o=>
    '<option value="'+o[0]+'"'+(String(current||'').toLowerCase()===o[0].toLowerCase()?' selected':'')+'>'+esc(t(o[1]))+'</option>').join('')+'</select>';
}
function findPayment(id){
  const pools=[(state.detail&&state.detail.payments)||[],
    (state.dayView&&state.dayView.data&&state.dayView.data.payments)||[],
    state.myPayments.items||[]];
  for(const pool of pools){
    const hit=pool.find(x=>String(x.id)===String(id));
    if(hit)return hit;
  }
  return null;
}
async function togglePayment(id){
  const p=findPayment(id);if(!p)return;
  if(payStatus(p)==='paid')return;
  const btn=document.getElementById('pay-btn-'+id);btnBusy(btn,true);
  try{
    await api('/payments/'+encodeURIComponent(id),{method:'POST',body:{
      paidAmount:num(p.dueAmount),method:p.method||'Cash',note:p.note||''}});
    toast(t('paymentUpdated'));await reloadDetail();
  }catch(e){toast(e.message,'error');btnBusy(btn,false);}
}
function editPaymentModal(id){
  const p=findPayment(id);if(!p)return;
  const k=state.detail.kamyti;
  const m=(state.detail.members||[]).find(x=>String(x.id)===String(p.memberId))||{};
  openModal('<h3>'+esc(t('editPayment'))+' — '+esc(m.name||'')+'</h3>'+
  '<p class="muted small" style="margin:0 0 10px">'+esc(t('due'))+': '+esc(fmtMoney(p.dueAmount,k.currency))+
  (p.collectionDate?' · '+esc(fmtDate(p.collectionDate,true)):'')+'</p>'+
  '<div class="err-box" style="background:var(--amber-bg);color:var(--amber);border-color:#fedf89">'+icon('alert','sm')+'<span>'+esc(t('editWarn'))+'</span></div>'+
  '<div class="field"><label class="f" for="p-amount">'+esc(t('paidAmount'))+' ('+esc(k.currency)+')</label>'+
  '<input class="input" id="p-amount" type="number" min="0" step="any" inputmode="decimal" value="'+esc(p.paidAmount)+'"></div>'+
  '<div class="field"><label class="f" for="p-method">'+esc(t('method'))+'</label>'+methodSelect('p-method',p.method)+'</div>'+
  '<div class="field"><label class="f" for="p-note">'+esc(t('note'))+'</label>'+
  '<input class="input" id="p-note" value="'+esc(p.note||'')+'"></div>'+
  '<div class="flex" style="justify-content:flex-end"><button class="btn btn-ghost btn-sm" onclick="closeModal()">'+esc(t('cancel'))+'</button>'+
  '<button class="btn btn-primary btn-sm" id="p-save" onclick="savePayment(\''+esc(id)+'\')">'+icon('check','sm')+esc(t('save'))+'</button></div>');
}
async function savePayment(id){
  const btn=$('#p-save');btn.disabled=true;btn.innerHTML='<span class="spinner"></span>'+esc(t('pleaseWait'));
  try{
    await api('/payments/'+encodeURIComponent(id),{method:'POST',body:{
      paidAmount:Math.max(0,num($('#p-amount').value)),method:$('#p-method').value,note:$('#p-note').value.trim()}});
    closeModal();toast(t('paymentUpdated'));await reloadDetail();
  }catch(e){toast(e.message,'error');btn.disabled=false;btn.innerHTML=icon('check','sm')+esc(t('save'));}
}
function payoutState(c){
  if(!c)return 'pending';
  if(c.payoutStatus==='given'||c.payoutStatus==='confirmed')return c.payoutStatus;
  return c.payoutPaid?'confirmed':'pending';
}
function payoutPill(c){
  const st=payoutState(c);
  if(st==='confirmed')return '<span class="pill confirmed">'+icon('check','sm')+esc(t('payoutConfirmed'))+
    ((c.payoutConfirmedAt||c.payoutAt)?' · '+esc(fmtDate(c.payoutConfirmedAt||c.payoutAt)):'')+'</span>';
  if(st==='given')return '<span class="pill given">'+icon('clock','sm')+esc(t('waitingConfirm'))+'</span>';
  return '<span class="pill pending">'+esc(t('payoutPending'))+'</span>';
}
async function confirmPayout(cycleId,btn){
  btnBusy(btn,true);
  try{
    await api('/cycles/'+encodeURIComponent(cycleId)+'/payout/confirm',{method:'POST',body:{}});
    toast(t('payoutConfirmedToast'));await reloadDetail();
  }catch(e){toast(e.message,'error');btnBusy(btn,false);}
}
function myPayoutBannerHtml(){
  const {k,cycles}=detailCalcs();const me=myMember();
  if(!me||state.readOnly)return '';
  const mine=cycles.filter(c=>(c.isMyTurn||String(c.turnMemberId)===String(me.id))&&payoutState(c)==='given');
  if(!mine.length)return '';
  return mine.map(c=>'<section class="banner done-b anim"><span style="color:var(--amber)">'+icon('coins','lg')+'</span>'+
    '<div class="grow"><b style="font-size:17px">'+esc(t('hostMarkedPayout'))+'</b>'+
    '<div class="muted small">'+esc(t('hostMarkedPayoutText')(fmtMoney(c.payoutAmount||k.pot,k.currency)))+
    ' · '+esc(t('cycle'))+' '+esc(c.cycleNo)+'</div></div>'+
    '<button class="btn btn-primary btn-sm" onclick="confirmPayout(\''+esc(c.id)+'\',this)">'+icon('check','sm')+esc(t('confirmReceived'))+'</button></section>').join('');
}
function payoutModal(cycleId){
  const c=(state.detail.cycles||[]).find(x=>String(x.id)===String(cycleId));if(!c)return;
  const k=state.detail.kamyti;const pool=poolInfo(c);
  if(!pool.complete){
    toast(t('collectPoolFirst')(fmtMoney(pool.collected,k.currency),fmtMoney(pool.expected,k.currency),pool.missing),'error');
    return;
  }
  openModal('<h3>'+esc(t('markPayoutGiven'))+'</h3>'+
  '<p class="muted" style="margin:0 0 6px">'+esc(c.turnName||'')+' '+esc(t('getsPot'))+' <b>'+esc(fmtMoney(c.payoutAmount||k.pot,k.currency))+'</b></p>'+
  '<p class="muted small" style="margin:0 0 16px">'+esc(t('payoutGivenNote'))+'</p>'+
  '<div class="field"><label class="f" for="po-method">'+esc(t('method'))+'</label>'+methodSelect('po-method',c.payoutMethod)+'</div>'+
  '<div class="field"><label class="f" for="po-note">'+esc(t('note'))+'</label><input class="input" id="po-note" value=""></div>'+
  '<div class="flex" style="justify-content:flex-end"><button class="btn btn-ghost btn-sm" onclick="closeModal()">'+esc(t('cancel'))+'</button>'+
  '<button class="btn btn-gold btn-sm" id="po-save" onclick="savePayout(\''+esc(cycleId)+'\')">'+icon('coins','sm')+esc(t('markPayoutGiven'))+'</button></div>');
}
async function savePayout(cycleId){
  const btn=$('#po-save');btn.disabled=true;btn.innerHTML='<span class="spinner dark"></span>'+esc(t('pleaseWait'));
  try{
    await api('/cycles/'+encodeURIComponent(cycleId)+'/payout',{method:'POST',body:{
      paid:true,method:$('#po-method').value,note:$('#po-note').value.trim()}});
    closeModal();toast(t('payoutUpdated'));await reloadDetail();
  }catch(e){toast(e.message,'error');btn.disabled=false;}
}
function undoPayout(cycleId){
  confirmModal(t('areYouSure'),t('confirmUndoPayout'),t('yes'),false,async()=>{
    try{
      await api('/cycles/'+encodeURIComponent(cycleId)+'/payout',{method:'POST',body:{paid:false,method:'',note:''}});
      toast(t('payoutUpdated'));await reloadDetail();
    }catch(e){toast(e.message,'error');}
  });
}
function editMemberModal(id){
  const m=(state.detail.members||[]).find(x=>String(x.id)===String(id));if(!m)return;
  const preStart=state.detail.kamyti.status==='open';
  state.editShares=num(m.shares)||1;
  openModal('<h3>'+esc(t('editMember'))+'</h3><div style="height:10px"></div>'+
  '<div class="field"><label class="f" for="m-name">'+esc(t('memberName'))+'</label><input class="input" id="m-name" value="'+esc(m.name)+'"></div>'+
  '<div class="field"><label class="f" for="m-phone">'+esc(t('phone'))+'</label><input class="input" id="m-phone" type="tel" value="'+esc(m.phone||'')+'"></div>'+
  (preStart?'<div class="field"><label class="f">'+esc(t('sharesLabel'))+'</label><span class="stepper">'+
    '<button type="button" onclick="stepEditShares(-1)" aria-label="-">−</button><b id="m-shares-v">'+state.editShares+'</b>'+
    '<button type="button" onclick="stepEditShares(1)" aria-label="+">+</button></span></div>':'')+
  '<div class="flex" style="justify-content:flex-end"><button class="btn btn-ghost btn-sm" onclick="closeModal()">'+esc(t('cancel'))+'</button>'+
  '<button class="btn btn-primary btn-sm" id="m-save" onclick="saveMember(\''+esc(id)+'\')">'+icon('check','sm')+esc(t('save'))+'</button></div>');
}
function stepEditShares(d){state.editShares=Math.max(1,Math.min(20,state.editShares+d));
  const el=$('#m-shares-v');if(el)el.textContent=state.editShares;}
async function saveMember(id){
  const name=$('#m-name').value.trim();
  if(!name){toast(t('errMembers'),'error');return;}
  const btn=$('#m-save');btn.disabled=true;btn.innerHTML='<span class="spinner"></span>'+esc(t('pleaseWait'));
  const body={name,phone:$('#m-phone').value.trim()};
  if(state.detail.kamyti.status==='open')body.shares=state.editShares;
  try{
    await api('/members/'+encodeURIComponent(id),{method:'PATCH',body});
    closeModal();toast(t('saved'));await reloadDetail();
  }catch(e){toast(e.message,'error');btn.disabled=false;}
}
async function saveKamytiEdit(){
  const name=$('#e-name').value.trim();
  if(!name){toast(t('errName'),'error');return;}
  const k=state.detail.kamyti;
  const body={name,note:$('#e-note').value.trim(),status:$('#e-status').value,
    lateFeeAmount:Math.max(0,num(($('#e-latefee')||{}).value)),
    lateFeeGraceDays:Math.max(0,Math.min(60,parseInt(($('#e-lategrace')||{}).value,10)||0))};
  if(k.status==='open'&&$('#e-freq')){
    const freq=$('#e-freq').value,draw=$('#e-drawperiod').value;
    const collDay=parseInt(($('#e-collday')||{}).value,10);
    const collDay2=parseInt(($('#e-collday2')||{}).value,10);
    const drawDay=parseInt(($('#e-drawday')||{}).value,10);
    const drawDay2=parseInt(($('#e-drawday2')||{}).value,10);
    if(!(collDay>=1&&collDay<=31)||!(drawDay>=1&&drawDay<=31)){toast(t('errDueDay'),'error');return;}
    if(freq==='half'&&(!(collDay2>=1&&collDay2<=31)||collDay2===collDay)){toast(t('errTwoDates'),'error');return;}
    if(draw==='half'&&(!(drawDay2>=1&&drawDay2<=31)||drawDay2===drawDay)){toast(t('errTwoDates'),'error');return;}
    body.collectionFreq=freq;body.collectionDay=collDay;
    body.collectionDay2=freq==='half'?collDay2:null;
    body.drawPeriod=draw;body.drawDay=drawDay;
    body.drawDay2=draw==='half'?drawDay2:null;
    body.amount=num(($('#e-amount')||{}).value);
    body.startDate=($('#e-start')||{}).value||k.startDate;
  }
  try{
    await api('/kamytis/'+encodeURIComponent(k.id),{method:'PATCH',body});
    toast(t('saved'));await reloadDetail();
  }catch(e){toast(e.message,'error');}
}
function confirmDelete(){
  confirmModal(t('deleteKamyti'),t('deleteWarn'),t('deleteConfirm'),true,async()=>{
    try{
      await api('/kamytis/'+encodeURIComponent(state.detail.kamyti.id),{method:'DELETE'});
      state.detail=null;toast(t('deleted'));goHome();
    }catch(e){toast(e.message,'error');}
  });
}
function csvCell(v){const s=String(v==null?'':v);return /[",\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s;}
async function exportCsv(){
  const {k,cycles,members}=detailCalcs();
  let payments=(state.detail.payments||[]).slice();
  if(state.paymentsHasMore){
    toast(t('loading'));
    try{
      const seen={};payments.forEach(p=>seen[p.id]=1);
      let page=1,hasMore=true;
      while(hasMore&&page<=40){
        const data=await api('/kamytis/'+encodeURIComponent(k.id)+
          '?paymentsPage='+page+'&paymentsLimit=500&activityPage=1&activityLimit=1');
        (data.payments||[]).forEach(p=>{if(!seen[p.id]){seen[p.id]=1;payments.push(p);}});
        hasMore=!!data.paymentsHasMore;page++;
      }
    }catch(e){toast(e.message,'error');}
  }
  const memberById={},cycleById={};
  members.forEach(m=>memberById[m.id]=m);cycles.forEach(c=>cycleById[c.id]=c);
  const head=['Cycle','Due date','Collection date','Turn','Member','Phone','Shares','Due','Paid','Remaining','Status','Method','Paid on','Note'];
  const lines=[head.join(',')];
  payments.slice().sort((a,b)=>{
    const ca=cycleById[a.cycleId]||{},cb=cycleById[b.cycleId]||{};
    return (ca.cycleNo||0)-(cb.cycleNo||0)||String(a.collectionDate||'').localeCompare(String(b.collectionDate||''));
  }).forEach(p=>{
    const c=cycleById[p.cycleId]||{},m=memberById[p.memberId]||{};
    lines.push([c.cycleNo,c.dueDate,p.collectionDate||c.dueDate||'',c.turnName,m.name,m.phone||'',m.shares,p.dueAmount,p.paidAmount,
      Math.max(0,num(p.dueAmount)-num(p.paidAmount)),payStatus(p),p.method||'',p.paidAt||'',p.note||'']
      .map(csvCell).join(','));
  });
  const blob=new Blob(['\ufeff'+lines.join('\n')],{type:'text/csv;charset=utf-8'});
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);
  a.download=String(k.name||'kamyti').replace(/[^\w\- ]+/g,'').trim().replace(/\s+/g,'-').toLowerCase()+'-payments.csv';
  document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),2000);
}
/* ---------------- v2 actions: username, invites, QR, join ---------------- */
function usernameModal(){
  openModal('<h3>'+esc(t('setUsernameTitle'))+'</h3>'+
  '<p class="muted small" style="margin:0 0 16px">'+esc(t('setUsernameText'))+'</p>'+
  '<div class="field"><label class="f" for="u-username">'+esc(t('username'))+'</label>'+
  '<input class="input" id="u-username" placeholder="'+esc(t('usernamePh'))+'" autocomplete="username" oninput="this.value=this.value.toLowerCase()">'+
  '<div class="hint">'+esc(t('usernameHint'))+'</div></div>'+
  '<div class="flex" style="justify-content:flex-end"><button class="btn btn-ghost btn-sm" onclick="closeModal()">'+esc(t('cancel'))+'</button>'+
  '<button class="btn btn-primary btn-sm" id="u-save" onclick="saveUsername()">'+icon('check','sm')+esc(t('setUsernameBtn'))+'</button></div>');
  const el=$('#u-username');if(el)el.focus();
}
async function saveUsername(){
  const username=($('#u-username').value||'').trim().toLowerCase();
  if(!USERNAME_RE.test(username)){toast(t('errUsername'),'error');return;}
  const btn=$('#u-save');btn.disabled=true;btn.innerHTML='<span class="spinner"></span>'+esc(t('pleaseWait'));
  try{
    const data=await api('/me',{method:'PATCH',body:{username}});
    if(data.user)state.user=data.user;else state.user.username=username;
    closeModal();toast(t('usernameSaved'));render();
  }catch(e){toast(e.message,'error');btn.disabled=false;btn.innerHTML=icon('check','sm')+esc(t('setUsernameBtn'));}
}
function startCommittee(){
  confirmModal(t('startConfirmTitle'),t('startConfirmText'),t('startCommittee'),false,async()=>{
    try{
      await api('/kamytis/'+encodeURIComponent(state.detail.kamyti.id)+'/start',{method:'POST',body:{}});
      toast(t('started'));await reloadDetail();
    }catch(e){toast(e.message,'error');}
  });
}
function stepInviteShares(d){state.inviteShares=Math.max(1,Math.min(20,state.inviteShares+d));
  const el=$('#invite-shares-v');if(el)el.textContent=state.inviteShares;}
let inviteSearchTimer=null;
function inviteSearch(q){
  clearTimeout(inviteSearchTimer);
  const box=$('#invite-ac');if(!box)return;
  q=String(q||'').trim().replace(/^@/,'');
  if(q.length<2){box.innerHTML='';return;}
  inviteSearchTimer=setTimeout(async()=>{
    try{
      const data=await api('/users/search?q='+encodeURIComponent(q));
      const users=data.users||[];const b=$('#invite-ac');if(!b)return;
      b.innerHTML=users.length?'<div class="ac-list">'+users.map(u=>
        '<div class="person-row" style="padding:8px 12px"><button type="button" style="flex:1;min-width:0;padding:4px" onclick="pickInviteUser(\''+esc(u.username)+'\')">'+avatar(u.name||u.username,0,38,photoOf(u))+
        '<span style="text-align:start">@'+esc(u.username)+'<span class="muted small" style="display:block;font-weight:600">'+esc(u.name||'')+'</span></span></button>'+
        '<a class="mini-btn" href="'+esc(pageUrl('profile.html',{user:u.username}))+'">'+esc(t('viewProfile'))+'</a>'+
        friendBtnHtml(u)+'</div>').join('')+'</div>':'';
    }catch(e){}
  },260);
}
function pickInviteUser(username){
  const input=$('#invite-username');if(input)input.value=username;
  const box=$('#invite-ac');if(box)box.innerHTML='';
}
async function inviteByUsername(){
  const username=(($('#invite-username')||{}).value||'').trim().replace(/^@/,'').toLowerCase();
  if(!username){fieldError('invite-username',t('errUsername'));toast(t('errUsername'),'error');return;}
  const btn=$('#invite-send-btn');btnBusy(btn,true);
  try{
    const data=await api('/kamytis/'+encodeURIComponent(state.detail.kamyti.id)+'/invite-username',
      {method:'POST',body:{username,shares:state.inviteShares}});
    toast(data&&data.autoAccepted?t('autoAcceptedToast'):t('inviteSent'));await reloadDetail();
  }catch(e){toast(e.message,'error');btnBusy(btn,false);}
}
async function regenerateInvite(kind){
  try{
    const data=await api('/kamytis/'+encodeURIComponent(state.detail.kamyti.id)+'/invite/regenerate',
      {method:'POST',body:{kind}});
    if(data.inviteToken)state.detail.kamyti.inviteToken=data.inviteToken;
    if(data.joinQrToken)state.detail.kamyti.joinQrToken=data.joinQrToken;
    toast(t('regenDone'));render();
  }catch(e){toast(e.message,'error');}
}
function addMemberModal(){
  state.addShares=1;
  const memberNames={};(state.detail.members||[]).forEach(m=>{if(m.username)memberNames[m.username]=m;});
  const friendRows=state.friends.length?'<div class="field"><label class="f">'+esc(t('inviteFriends'))+'</label>'+
    state.friends.map(f=>{
      const m=memberNames[f.username];
      const already=m&&(m.status==='joined'||m.status==='manual');
      const invited=m&&m.status==='invited';
      return '<div class="friend-invite-row">'+avatarOf(f,42)+
      '<div class="person-main"><div class="pay-name">'+esc(f.name||f.username)+'</div><span class="username-tag">@'+esc(f.username)+'</span></div>'+
      (already?'<span class="pill paid">'+icon('check','sm')+esc(t('alreadyMember'))+'</span>'
       :invited?'<span class="pill pending">'+icon('clock','sm')+esc(t('inviteSent'))+'</span>'
       :'<button type="button" class="btn btn-primary btn-sm" onclick="inviteFriend(\''+esc(f.username)+'\',1,true,this)">'+icon('send','sm')+esc(t('invite'))+'</button>')+
      '</div>';}).join('')+'</div>'
    :'<div class="friend-hint" style="margin-bottom:14px">'+icon('users','sm')+'<span>'+esc(t('noFriendsInviteHint'))+'</span></div>';
  openModal('<h3>'+esc(t('addMember'))+'</h3>'+friendRows+
  '<h3 style="margin-top:18px">'+esc(t('addMemberManual'))+'</h3>'+
  '<p class="muted small" style="margin:0 0 16px">'+esc(t('addMemberText'))+'</p>'+
  '<div class="field"><label class="f" for="a-name">'+esc(t('memberName'))+'</label><input class="input" id="a-name" placeholder="'+esc(t('memberName'))+'"></div>'+
  '<div class="field"><label class="f" for="a-phone">'+esc(t('phone'))+'</label><input class="input" id="a-phone" type="tel" placeholder="'+esc(t('phonePh'))+'"></div>'+
  '<div class="field"><label class="f">'+esc(t('sharesLabel'))+'</label><span class="stepper">'+
  '<button type="button" onclick="stepAddShares(-1)" aria-label="-">−</button><b id="a-shares-v">1</b>'+
  '<button type="button" onclick="stepAddShares(1)" aria-label="+">+</button></span></div>'+
  '<div class="flex" style="justify-content:flex-end"><button class="btn btn-ghost btn-sm" onclick="closeModal()">'+esc(t('cancel'))+'</button>'+
  '<button class="btn btn-primary btn-sm" id="a-save" onclick="saveAddMember()">'+icon('plus','sm')+esc(t('addMember'))+'</button></div>');
  const el=$('#a-name');if(el)el.focus();
}
function stepAddShares(d){state.addShares=Math.max(1,Math.min(20,state.addShares+d));
  const el=$('#a-shares-v');if(el)el.textContent=state.addShares;}
async function saveAddMember(){
  const name=$('#a-name').value.trim();
  if(!name){toast(t('errMembers'),'error');return;}
  const btn=$('#a-save');btn.disabled=true;btn.innerHTML='<span class="spinner"></span>'+esc(t('pleaseWait'));
  try{
    await api('/kamytis/'+encodeURIComponent(state.detail.kamyti.id)+'/members',
      {method:'POST',body:{name,phone:$('#a-phone').value.trim(),shares:state.addShares}});
    closeModal();toast(t('memberAdded'));await reloadDetail();
  }catch(e){toast(e.message,'error');btn.disabled=false;}
}
function removeMember(id,name,isInvite){
  confirmModal(isInvite?t('cancelInvite'):t('removeMember'),t('removeConfirm')(name),
    isInvite?t('cancelInvite'):t('removeMember'),true,async()=>{
    try{
      await api('/members/'+encodeURIComponent(id),{method:'DELETE'});
      toast(t('memberRemoved'));await reloadDetail();
    }catch(e){toast(e.message,'error');}
  });
}

/* ---- Universal payment QR: amount first, auto-allocate, auto-close on scan ---- */
function allocCounts(allocations){
  const a=allocations||[];
  return {full:a.filter(x=>x.status==='paid').length,
    partial:a.filter(x=>x.status==='partial').length,total:a.length};
}
function stopPayQrSession(){
  const sess=state.payQrSession;
  if(sess){if(sess.timer)clearInterval(sess.timer);if(sess.countTimer)clearInterval(sess.countTimer);}
  state.payQrSession=null;
}
function universalPayQrModal(prefill){
  if(committeeFullyCollected()){toast(t('fullyCollectedText'),'info');return;}
  const k=state.detail.kamyti;const share=num(k.amount);
  const val=prefill!==undefined?prefill:share;
  openModal('<h3 class="flex">'+icon('qr')+esc(t('universalPayQr'))+'</h3>'+
  '<p class="muted small" style="margin:0 0 16px">'+esc(t('universalPayQrText'))+'</p>'+
  '<div class="field"><label class="f" for="uq-amount">'+esc(t('enterPayAmount'))+' ('+esc(k.currency)+')</label>'+
  '<input class="input" id="uq-amount" type="number" min="0" step="any" inputmode="decimal" value="'+esc(val)+'">'+
  '<div class="hint">'+esc(t('shareAmount')(fmtMoney(share,k.currency)))+'</div><div id="uq-err"></div>'+
  '<div class="amt-chips">'+[1,2,3].map(n=>'<button type="button" class="amt-chip" onclick="setUniversalAmount('+(share*n)+')">'+n+'× · '+esc(fmtMoney(share*n,k.currency))+'</button>').join('')+'</div></div>'+
  '<div class="flex" style="justify-content:flex-end"><button class="btn btn-ghost btn-sm" onclick="closeModal()">'+esc(t('cancel'))+'</button>'+
  '<button class="btn btn-primary btn-sm" id="uq-gen" onclick="generateUniversalQr()">'+icon('qr','sm')+esc(t('generateQr'))+'</button></div>');
  const el=$('#uq-amount');if(el){el.focus();el.select();}
}
function setUniversalAmount(v){const el=$('#uq-amount');if(el){el.value=v;el.focus();}}
async function generateUniversalQr(){
  const k=state.detail.kamyti;
  const amount=num(($('#uq-amount')||{}).value);
  if(!(amount>0)){fieldError('uq-amount',t('amountInvalid'));toast(t('amountInvalid'),'error');return;}
  const btn=$('#uq-gen');if(btn){btn.disabled=true;btn.innerHTML='<span class="spinner"></span>'+esc(t('pleaseWait'));}
  try{
    const data=await api('/kamytis/'+encodeURIComponent(k.id)+'/payment-qr',
      {method:'POST',body:{amount}});
    showUniversalQr(data,amount);
  }catch(e){
    const msg=qrErrorMessage(e);
    const box=$('#uq-err');
    if(box)box.innerHTML='<div class="err-box" style="margin-top:10px">'+icon('alert','sm')+'<span>'+esc(msg)+'</span></div>';
    toast(msg,'error');
    if(btn){btn.disabled=false;btn.innerHTML=icon('qr','sm')+esc(t('generateQr'));}
  }
}
function showUniversalQr(data,amount){
  const k=state.detail.kamyti;
  const currency=data.currency||k.currency;
  const amt=data.amount!==undefined?num(data.amount):amount;
  stopPayQrSession();
  const sess={id:data.sessionId,kamytiId:k.id,amount:amt,currency,
    expiresAt:data.expiresAt?new Date(data.expiresAt).getTime():Date.now()+120000,
    timer:null,countTimer:null,done:false};
  state.payQrSession=sess;
  openModal('<div class="pay-qr-card">'+
  '<div class="pay-qr-logo">'+logoMark(52)+'</div>'+
  '<h3 class="pay-qr-name">'+esc(k.name)+'</h3>'+
  '<p class="muted small bold" style="margin:0;text-align:center">'+esc(t('universalPayQr'))+'</p>'+
  '<div class="qr-chips"><span class="qr-chip">'+icon('coins','sm')+'<span><small>'+esc(t('amountLabel'))+'</small><b>'+esc(fmtMoney(amt,currency))+'</b></span></span></div>'+
  '<div style="text-align:center"><div class="qr-box big" id="uq-qr-box"><span class="spinner dark"></span></div>'+
  '<div class="qr-code" style="margin:8px auto 0">'+esc(data.payload||'')+'</div></div>'+
  '<div class="mint-info">'+icon('info','sm')+'<span><b>'+esc(t('scanToPay'))+'</b><small>'+esc(t('universalPayQrText'))+'</small></span></div>'+
  '<p class="waiting-scan" style="margin:14px 0 4px"><span class="live-dot"></span>'+esc(t('waitingScan'))+'</p>'+
  '<p class="muted small bold" id="uq-countdown" style="text-align:center;margin:0"></p>'+
  '<button class="btn btn-ghost btn-block" style="margin-top:14px" onclick="closeModal()">'+esc(t('cancel'))+'</button>'+
  '<div class="amber-note">'+icon('info','sm')+'<span>'+esc(t('verifyPaymentNote'))+'</span></div>'+
  '</div>');
  const el=$('#uq-qr-box');if(el&&data.payload)renderQrInto(el,data.payload);
  const tickCount=()=>{
    const cd=$('#uq-countdown');if(!cd)return;
    const left=Math.max(0,Math.round((sess.expiresAt-Date.now())/1000));
    cd.textContent=t('qrExpiresIn')(left);
  };
  tickCount();sess.countTimer=setInterval(tickCount,1000);
  sess.timer=setInterval(()=>pollUniversalQr(sess),2000);
}
async function pollUniversalQr(sess){
  if(state.payQrSession!==sess||sess.done)return;
  let data;
  try{
    data=await api('/kamytis/'+encodeURIComponent(sess.kamytiId)+
      '/payment-qr/'+encodeURIComponent(sess.id));
  }catch(e){return;}
  if(state.payQrSession!==sess||sess.done)return;
  if(data.status==='used'){
    sess.done=true;
    const counts=allocCounts(data.allocations);
    const name=data.usedByMemberName||'';
    const amt=fmtMoney(data.amount!==undefined?data.amount:sess.amount,sess.currency);
    let msg=t('qrUsedToast')(name,amt,counts.total);
    if(counts.partial)msg+=' ('+t('allocSummary')(counts.full,counts.partial)+')';
    if(num(data.leftover)>0)msg+=' · '+t('leftoverNote')(fmtMoney(data.leftover,sess.currency));
    closeModal(true); // auto-close on host phone after successful scan
    toast(msg);
    if(state.detail&&String(state.detail.kamyti.id)===String(sess.kamytiId))await reloadDetail();
  }else if(data.status==='expired'||Date.now()>sess.expiresAt+4000){
    sess.done=true;stopPayQrSession();
    openModal('<h3 class="flex">'+icon('qr')+esc(t('universalPayQr'))+'</h3>'+
    '<p class="muted" style="margin:0 0 18px">'+esc(t('qrExpired'))+'</p>'+
    '<div class="flex" style="justify-content:flex-end"><button class="btn btn-ghost btn-sm" onclick="closeModal()">'+esc(t('close'))+'</button>'+
    '<button class="btn btn-primary btn-sm" onclick="universalPayQrModal('+sess.amount+')">'+icon('refresh','sm')+esc(t('regenerateQr'))+'</button></div>');
  }
}


function payQrModal(cycleId,date){
  let c=(state.detail.cycles||[]).find(x=>String(x.id)===String(cycleId));
  if((!c||!c.payQrToken)&&state.dayView&&state.dayView.data&&state.dayView.data.cycle)
    c=Object.assign({},c||{},state.dayView.data.cycle);
  if(!c||!c.payQrToken)return;
  const k=state.detail.kamyti;
  const ready=(date&&state.dayView&&state.dayView.data&&state.dayView.data.cycle&&
    String(state.dayView.data.cycle.id)===String(cycleId))?
    state.dayView.data.cycle.payQrPayload:null;
  const payload=ready||('KAMYTI-PAY:'+c.payQrToken+(date?':'+date:''));
  const monthly=k.collectionFreq==='monthly';
  const periodLabel=date?blockLabel({date:date},monthly):fmtDate(c.dueDate);
  openModal('<div class="pay-qr-card">'+
  '<div class="pay-qr-logo">'+logoMark(52)+'</div>'+
  '<h3 class="pay-qr-name">'+esc(k.name)+'</h3>'+
  '<p class="muted small bold" style="margin:0;text-align:center">'+esc(monthly?t('monthlyContribution'):k.collectionFreq==='half'?t('halfContribution'):t('dailyContribution'))+'</p>'+
  '<div class="qr-chips"><span class="qr-chip">'+icon('calendar','sm')+'<span><small>'+esc(monthly?t('month'):t('dayLabel'))+'</small><b>'+esc(periodLabel)+'</b></span></span>'+
  '<span class="qr-chip">'+icon('coins','sm')+'<span><small>'+esc(t('amountLabel'))+'</small><b>'+esc(fmtMoney(k.amount,k.currency))+'</b></span></span></div>'+
  '<div style="text-align:center"><div class="qr-box big" id="pay-qr-box"><span class="spinner dark"></span></div>'+
  '<div class="qr-code" style="margin:8px auto 0">'+esc(payload)+'</div></div>'+
  '<div class="mint-info">'+icon('info','sm')+'<span><b>'+esc(t('scanToPay'))+'</b><small>'+
    esc(date?(monthly?t('payQrMonthText')(periodLabel):t('payQrDayText')(fmtDate(date,true))):t('payQrText'))+'</small></span></div>'+
  '<button class="btn btn-primary btn-block" onclick="closeModal();reloadDetail()">'+icon('check','sm')+esc(t('done'))+'</button>'+
  '<div class="amber-note">'+icon('info','sm')+'<span>'+esc(t('verifyPaymentNote'))+'</span></div>'+
  '</div>');
  const el=$('#pay-qr-box');if(el)renderQrInto(el,payload);
}
const _scriptCache={};
function loadScriptOnce(src){
  if(_scriptCache[src])return _scriptCache[src];
  _scriptCache[src]=new Promise((resolve,reject)=>{
    const sc=document.createElement('script');sc.src=src;sc.async=true;
    sc.onload=resolve;sc.onerror=()=>{delete _scriptCache[src];reject(new Error(src));};
    document.head.appendChild(sc);
  });
  return _scriptCache[src];
}
async function renderQrInto(el,payload){
  try{
    await loadScriptOnce('https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.min.js');
    const qr=qrcode(0,'M');qr.addData(payload);qr.make();
    el.innerHTML=qr.createSvgTag({cellSize:8,margin:12,scalable:true});
  }catch(e){
    el.innerHTML='<span class="qr-code" style="font-size:13px">'+esc(payload)+'</span>';
  }
}
/* ---- QR scanner (in-app only) ---- */
let scanState={stream:null,raf:0,detector:null,active:false,lastUnknown:0,busy:false,processing:false,lastPayload:'',lastAt:0};
function stopScanner(){
  scanState.active=false;
  if(scanState.raf)cancelAnimationFrame(scanState.raf);
  scanState.raf=0;
  if(scanState.stream){scanState.stream.getTracks().forEach(tr=>{try{tr.stop();}catch(e){}});scanState.stream=null;}
}

function setScanTab(tab){state.scanTab=tab;
  document.querySelectorAll('.scan-tabs button').forEach(b=>b.classList.toggle('on',b.dataset.v===tab));}
function scanFeedback(kind,msg){
  const box=$('#scan-err');if(!box)return;
  const ic=kind==='success'?'check':kind==='info'?'info':'alert';
  box.innerHTML='<div class="scan-feedback '+kind+'" role="'+(kind==='error'?'alert':'status')+'">'+
    icon(ic,'sm')+'<span>'+esc(msg)+'</span>'+
    (kind==='error'?'<button type="button" class="mini-btn" onclick="clearScanFeedback()">'+esc(t('tryAgain'))+'</button>':'')+
    '</div>';
  if(kind==='error'&&navigator.vibrate)try{navigator.vibrate([60,40,60]);}catch(e){}
  if(kind==='success'&&navigator.vibrate)try{navigator.vibrate(40);}catch(e){}
}
function clearScanFeedback(){const box=$('#scan-err');if(box)box.innerHTML='';
  scanState.lastPayload='';scanState.lastAt=0;
  const inp=$('#scan-manual');if(inp){inp.value='';inp.focus();}}
function qrErrorMessage(e){
  const code=(e&&e.code)||'';
  const map={
    ALREADY_FULLY_PAID:'qrAlreadyFullyPaid',FULLY_COLLECTED:'qrFullyCollected',
    QR_EXPIRED:'qrExpiredErr',EXPIRED:'qrExpiredErr',
    QR_USED:'qrAlreadyUsed',ALREADY_USED:'qrAlreadyUsed',USED:'qrAlreadyUsed',
    NOT_MEMBER:'qrNotMember',NOT_A_MEMBER:'qrNotMember',
    INVALID_QR:'qrInvalid',INVALID:'qrInvalid',NOT_FOUND:'qrInvalid',
    NETWORK:'networkError'
  };
  if(map[code])return t(map[code]);
  const m=String((e&&e.message)||'').toLowerCase();
  if(m.includes('fully paid')||m.includes('already paid in full'))return t('qrAlreadyFullyPaid');
  if(m.includes('fully collected'))return t('qrFullyCollected');
  if(m.includes('expired'))return t('qrExpiredErr');
  if(m.includes('already used')||m.includes('already been used'))return t('qrAlreadyUsed');
  if(m.includes('not a member')||m.includes('not member'))return t('qrNotMember');
  if(m.includes('invalid')||m.includes('not found')||m.includes('unknown'))return t('qrInvalid');
  return (e&&e.message)||t('qrInvalid');
}
function openScanner(tab){
  if(tab)state.scanTab=tab;
  const cur=state.scanTab||'join';
  scanState.lastPayload='';scanState.lastAt=0;scanState.processing=false;
  openModal('<h3 class="flex sheet-head scan-head">'+icon('scan')+esc(t('qrScanner'))+'</h3>'+
  '<div class="seg scan-tabs" role="tablist">'+
  '<button data-v="join" class="'+(cur==='join'?'on':'')+'" onclick="setScanTab(\'join\')">'+icon('users','sm')+' '+esc(t('scanJoin'))+'</button>'+
  '<button data-v="pay" class="'+(cur==='pay'?'on':'')+'" onclick="setScanTab(\'pay\')">'+icon('wallet','sm')+' '+esc(t('confirmPayment'))+'</button></div>'+
  '<div class="scan-wrap"><video id="scan-video" playsinline muted></video>'+
  '<div class="scan-corners"><span class="sc tl"></span><span class="sc tr"></span><span class="sc bl"></span><span class="sc br"></span><span class="scan-line"></span></div></div>'+
  '<canvas id="scan-canvas" style="display:none"></canvas>'+
  '<div id="scan-err" style="margin-top:12px" aria-live="polite"></div>'+
  '<div class="scan-instruct">'+icon('scan')+'<span><b>'+esc(t('scanAKamytiQr'))+'</b>'+
  '<small>'+esc(t('scanText'))+'</small></span></div>'+
  '<div class="field" style="margin-top:12px"><label class="f" for="scan-manual">'+esc(t('scanManual'))+'</label>'+
  '<div class="flex"><input class="input" id="scan-manual" style="flex:1;min-width:170px" placeholder="KAMYTI-JOIN:… / KAMYTI-PAY:… / KAMYTI-PAYAMT:…" onkeydown="if(event.key===\'Enter\'){event.preventDefault();submitManualCode();}">'+
  '<button class="btn btn-primary btn-sm" id="scan-manual-btn" onclick="submitManualCode()">'+esc(t('scanManualBtn'))+'</button></div></div>'+
  '<div class="flex" style="justify-content:flex-end"><button class="btn btn-ghost btn-sm" onclick="closeModal()">'+esc(t('cancel'))+'</button></div>','scan');
  startScanner();
}
async function startScanner(){
  const video=$('#scan-video');if(!video)return;
  try{
    if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia)throw new Error('no camera');
    scanState.stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:'environment'},audio:false});
    video.srcObject=scanState.stream;await video.play();
  }catch(e){
    scanFeedback('error',t('cameraError'));
    return;
  }
  scanState.detector=null;
  if('BarcodeDetector' in window){
    try{scanState.detector=new BarcodeDetector({formats:['qr_code']});}catch(e){scanState.detector=null;}
  }
  if(!scanState.detector){
    try{await loadScriptOnce('https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.js');}catch(e){}
  }
  scanState.active=true;scanState.busy=false;
  let last=0;
  const loop=async(ts)=>{
    if(!scanState.active)return;
    if(ts-last>220&&!scanState.busy&&!scanState.processing&&video.readyState>=2){
      last=ts;scanState.busy=true;
      try{
        let text='';
        if(scanState.detector){
          const codes=await scanState.detector.detect(video);
          if(codes&&codes.length)text=codes[0].rawValue||'';
        }else if(window.jsQR){
          const canvas=$('#scan-canvas');
          if(canvas){
            const w=Math.min(640,video.videoWidth||640);
            const h=Math.round(w*(video.videoHeight||480)/(video.videoWidth||640));
            canvas.width=w;canvas.height=h;
            const ctx=canvas.getContext('2d',{willReadFrequently:true});
            ctx.drawImage(video,0,0,w,h);
            const img=ctx.getImageData(0,0,w,h);
            const code=window.jsQR(img.data,w,h,{inversionAttempts:'dontInvert'});
            if(code)text=code.data||'';
          }
        }
        if(text)handleQrPayload(text,false);
      }catch(e){}
      scanState.busy=false;
    }
    if(scanState.active)scanState.raf=requestAnimationFrame(loop);
  };
  scanState.raf=requestAnimationFrame(loop);
}
function submitManualCode(){
  const inp=$('#scan-manual');
  const v=((inp||{}).value||'').trim();
  if(!v){fieldError('scan-manual',t('qrInvalid'));scanFeedback('error',t('qrInvalid'));return;}
  handleQrPayload(v,true);
}
async function handleQrPayload(text,manual){
  text=String(text||'').trim();
  const now=Date.now();
  if(scanState.processing)return;
  if(!manual&&text===scanState.lastPayload&&now-scanState.lastAt<3500)return;
  scanState.lastPayload=text;scanState.lastAt=now;
  const isJoin=text.indexOf('KAMYTI-JOIN:')===0;
  const isPayAmt=text.indexOf('KAMYTI-PAYAMT:')===0;
  const isPay=!isPayAmt&&text.indexOf('KAMYTI-PAY:')===0;
  if(!isJoin&&!isPay&&!isPayAmt){
    scanFeedback('error',t('qrInvalid'));
    return;
  }
  const tab=state.scanTab||'join';
  if(tab==='join'&&!isJoin){scanFeedback('error',t('qrWrongTypePay'));return;}
  if(tab==='pay'&&isJoin){scanFeedback('error',t('qrWrongTypeJoin'));return;}
  const token=(isPayAmt?text.slice(14):text.slice(isJoin?12:11)).trim().replace(/\s+/g,'');
  if(!token){scanFeedback('error',t('qrInvalid'));return;}
  scanState.processing=true;
  const btn=$('#scan-manual-btn');btnBusy(btn,true);
  scanFeedback('info',t('pleaseWait'));
  try{
    let msg='',go=null;
    if(isJoin){
      const data=await api('/qr/join',{method:'POST',body:{token:text}});
      msg=data.alreadyMember?t('qrAlreadyMember'):t('qrJoined');
      go=()=>{if(data.kamytiId)goDetail(data.kamytiId);else goHome();};
    }else{
      const data=await api('/qr/pay',{method:'POST',body:{token:text}});
      if(isPayAmt&&data.allocations){
        const counts=allocCounts(data.allocations);
        msg=t('paidAllocToast')(fmtMoney(data.amount,data.currency),counts.full,counts.partial);
        if(num(data.leftover)>0)msg+=' · '+t('leftoverNote')(fmtMoney(data.leftover,data.currency));
      }else if(data.alreadyPaid){
        msg=t('qrAlreadyPaid');
      }else{
        msg=t('qrPaid');
        if(data.collectionDate)msg+=' '+t('qrPaidOn')(fmtDate(data.collectionDate,true));
        const remMiss=(data.missingCount!==undefined?num(data.missingCount):num(data.remainingUnpaidInCycle));
        if(remMiss>0)msg+=' '+t('qrRemainingMissing')(remMiss,fmtMoney(data.missingAmount||0,data.currency));
      }
      go=async()=>{
        if(data.kamytiId){
          if(state.detail&&String(state.detail.kamyti.id)===String(data.kamytiId)&&state.view==='detail')await reloadDetail();
          else goDetail(data.kamytiId);
        }else goHome();
      };
    }
    scanFeedback('success',msg);
    stopScanner();
    setTimeout(async()=>{closeModal();toast(msg);if(go)await go();},950);
  }catch(e){
    // Keep the modal + camera running so the user can try again.
    scanFeedback('error',qrErrorMessage(e));
    scanState.lastAt=Date.now();
  }finally{
    scanState.processing=false;btnBusy(btn,false);
  }
}
/* ---- Join link flow ---- */
function clearJoinParam(){
  state.pendingJoin=null;
  try{sessionStorage.removeItem('kamyti_join');}catch(e){}
  try{
    const url=new URL(location.href);url.searchParams.delete('join');
    history.replaceState(null,'',url.pathname+(url.search||'')+(url.hash||''));
  }catch(e){}
}
async function showJoinPrompt(){
  const token=state.pendingJoin;if(!token)return;
  let data;
  try{data=await api('/invite/'+encodeURIComponent(token));}
  catch(e){toast(e.message,'error');clearJoinParam();return;}
  const k=data.kamyti||{};state.joinShares=1;
  const settings=(k.collectionFreq?settingsText(k):'');
  openModal('<h3 class="flex">'+icon('users')+esc(t('joinPromptTitle'))+'</h3>'+
  '<div class="card" style="box-shadow:none;margin:12px 0"><div class="pay-name" style="font-size:19px">'+esc(k.name||'')+
  '<span class="pill '+esc(k.status||'open')+'">'+esc(t(k.status||'open'))+'</span></div>'+
  '<div class="meta-row">'+
  (k.hostName?'<span>'+icon('shield','sm')+esc(t('hostedBy')(k.hostName))+'</span>':'')+
  '<span>'+icon('wallet','sm')+esc(fmtMoney(k.amount,k.currency))+' / '+esc(t('share'))+'</span>'+
  '<span>'+icon('users','sm')+esc(t('membersCount')(k.memberCount||0))+'</span>'+
  (settings?'<span>'+icon('calendar','sm')+esc(settings)+'</span>':'')+
  '</div></div>'+
  (data.isHost?'<p class="muted">'+esc(t('youHostText'))+'</p>'
    :data.alreadyMember?'<p class="muted">'+esc(t('alreadyMemberText'))+'</p>'
    :'<div class="field"><label class="f">'+esc(t('sharesLabel'))+'</label><span class="stepper">'+
     '<button type="button" onclick="stepJoinShares(-1)" aria-label="-">−</button><b id="join-shares-v">1</b>'+
     '<button type="button" onclick="stepJoinShares(1)" aria-label="+">+</button></span></div>')+
  '<div class="flex" style="justify-content:flex-end">'+
  ((data.isHost||data.alreadyMember)
    ?'<button class="btn btn-ghost btn-sm" onclick="clearJoinParam();closeModal()">'+esc(t('close'))+'</button>'+
     '<button class="btn btn-primary btn-sm" onclick="clearJoinParam();closeModal();goDetail(\''+esc(k.id)+'\')">'+esc(t('openCommittee'))+'</button>'
    :'<button class="btn btn-ghost btn-sm" onclick="rejectJoinLink()">'+esc(t('rejectBtn'))+'</button>'+
     '<button class="btn btn-primary btn-sm" id="join-btn" onclick="acceptJoinLink()">'+icon('check','sm')+esc(t('joinBtn'))+'</button>')+
  '</div>');
}
function stepJoinShares(d){state.joinShares=Math.max(1,Math.min(20,state.joinShares+d));
  const el=$('#join-shares-v');if(el)el.textContent=state.joinShares;}
async function acceptJoinLink(){
  const token=state.pendingJoin;if(!token)return;
  const btn=$('#join-btn');if(btn){btn.disabled=true;btn.innerHTML='<span class="spinner"></span>'+esc(t('pleaseWait'));}
  try{
    const data=await api('/invite/'+encodeURIComponent(token)+'/join',{method:'POST',body:{shares:state.joinShares}});
    clearJoinParam();closeModal();toast(t('joinedCommittee'));
    const id=(data.kamyti&&data.kamyti.id)||data.kamytiId;
    if(id)goDetail(id);else goHome();
  }catch(e){toast(e.message,'error');if(btn)btn.disabled=false;}
}
async function rejectJoinLink(){
  const token=state.pendingJoin;
  try{if(token)await api('/invite/'+encodeURIComponent(token)+'/reject',{method:'POST',body:{}});}catch(e){}
  clearJoinParam();closeModal();toast(t('joinRejected'));
}
/* ---------------- Share view ---------------- */
async function loadShare(token){
  state.view='loading';state.readOnly=true;render();
  try{
    state.detail=normalizeDetail(await api('/share/'+encodeURIComponent(token),{noAuth:true}));
    pickDefaultCycle();state.tab='payments';state.view='detail';render();
  }catch(e){
    $('#app').innerHTML=topbar()+'<main class="wrap" style="max-width:560px"><section class="card empty" style="margin-top:40px">'+
    '<div class="art">'+icon('alert','lg')+'</div><h3 style="margin:0 0 6px">'+esc(t('notFound'))+'</h3>'+
    '<p class="muted">'+esc(e.message)+'</p>'+
    '<button class="btn btn-primary" onclick="goHome()">'+esc(t('goHome'))+'</button></section></main>';
  }
}
/* ---------------- Render / init ---------------- */
function render(){
  applyLang();
  if(typeof schedulePushPrompt==='function')schedulePushPrompt();
  if(state.view==='auth')return renderAuth();
  if(state.view==='dashboard')return renderDashboard();
  if(state.view==='create')return renderCreate();
  if(state.view==='detail'&&state.detail)return renderDetail();
  if(state.view==='profile')return renderProfile();
  if(state.view==='admin')return renderAdmin();
  $('#app').innerHTML=topbar()+'<main class="wrap"><div class="skel" style="height:170px;margin-top:22px"></div>'+
  '<div class="stats">'+'<div class="skel" style="height:110px"></div>'.repeat(4)+'</div>'+skeletonCards(3)+
  '<p class="muted bold" style="text-align:center">'+esc(t('loading'))+'</p></main>';
}
async function checkHealth(){
  try{
    const data=await api('/health',{noAuth:true});
    state.health=data&&data.ok?t('connected'):t('offline');
  }catch(e){state.health=t('offline');}
  const el=$('#health-line');if(el)el.textContent=state.health;
}
async function init(){
  applyLang();
  const params=new URLSearchParams(location.search);
  if(PAGE==='home'&&location.hash==='#committees')state.homeView='committees';
  const wantAdmin=PAGE==='home'&&location.hash==='#admin';
  const share=params.get('share');
  const joinParam=params.get('join');
  if(share&&PAGE!=='kamyti'){location.replace(pageUrl('kamyti.html',{share:share}));return;}
  if(joinParam&&PAGE!=='home'){location.replace(pageUrl('index.html',{join:joinParam}));return;}
  if(share){loadShare(share);return;}
  let join=joinParam;
  if(!join&&PAGE==='home'){try{join=sessionStorage.getItem('kamyti_join');}catch(e){}}
  if(join){state.pendingJoin=join;try{sessionStorage.setItem('kamyti_join',join);}catch(e){}}
  checkHealth();
  if(await finishSoftqira(params))return;
  if(!state.token){
    if(PAGE!=='home'){location.href=pageUrl('index.html');return;}
    state.view='auth';render();if(location.origin===SSO_ORIGIN&&sessionStorage.getItem('kamyti_sso_signedout')!=='1'&&Date.now()-Number(sessionStorage.getItem('kamyti_sso_probe')||0)>900000){sessionStorage.setItem('kamyti_sso_probe',String(Date.now()));void startSoftqira(true)}return;
  }
  state.view='loading';render();
  try{
    const data=await api('/me');state.user=data.user;
    if(PAGE==='kamyti'){
      const id=params.get('id');
      if(!id){location.href=pageUrl('index.html');return;}
      await loadFriends();
      await openDetail(id);startPolling();loadUnreadCount();
    }else if(PAGE==='profile'){
      state.profileSection=profileSectionFromHash();
      await loadFriends();
      await loadProfilePage(params.get('user')||'');
      loadUnreadCount();startPolling();checkPushSubscription();
    }else{
      await loadKamytis();
      if(wantAdmin&&isAdminUser())openAdmin();
      if(state.pendingJoin)showJoinPrompt();
    }
  }catch(e){
    if(PAGE!=='home'&&!state.token){location.href=pageUrl('index.html');return;}
    state.view='auth';state.authError='';render();
  }
}

/* ---------------- v8: pages, profile, friends ---------------- */
Object.assign(I18N.en,{
profile:'Profile',myProfile:'My profile',viewProfile:'View profile',memberSince:'Member since',
hostedCount:'Hosted',joinedCount:'Joined',friends:'Friends',friendsCount:'Friends',
addFriend:'Add friend',removeFriend:'Remove friend',friendAdded:'Friend added',friendRemoved:'Friend removed',
noFriends:'No friends yet. Send a friend request — once they accept, you can invite them to a kamyti in one tap.',
findPeople:'Find people',findPeoplePh:'Search by name or @username…',
quickInviteFriends:'Quick invite friends',quickInviteText:'Tap a friend to invite them with the shares selected below.',
inviteFriendSent:'Invite sent',autoAcceptedToast:'Auto-accepted — they joined the kamyti straight away',
autoAcceptTitle:'Auto-accept kamyti requests',
autoAcceptFrom:'Auto-accept kamyti requests from this user',
autoAcceptText:'If this user invites you to a kamyti, you will be added automatically — no need to accept.',
autoAcceptOn:'Auto-accept is on for this user',autoAcceptOff:'Auto-accept turned off',
autoAcceptList:'Auto-accept list',noAutoAccept:'Nobody yet. Visit a user profile to turn on auto-accept for them.',
personalDetails:'Personal details',security:'Security',changePassword:'Change password',
currentPassword:'Current password',newPassword:'New password',confirmPassword:'Confirm new password',
passwordChanged:'Password changed',errPasswordMatch:'New passwords do not match.',
errPasswordShort:'New password must be at least 6 characters.',
uploadPhoto:'Upload photo',changePhoto:'Change photo',removePhoto:'Remove photo',
photoHint:'Square photo works best — it is resized automatically.',
profileSaved:'Profile saved',saveProfile:'Save profile',phoneLabel:'Phone',
userNotFound:'This user could not be found.',backHome:'Back to home',
yourStats:'Your kamyti stats',peopleResults:'People',noPeople:'No people found.',
friendInviteNote:'They will get an invitation to accept.',
friendRequests:'Friend requests',friendRequestSent:'Friend request sent',requestSent:'Request sent',
cancelRequest:'Cancel request',requestCancelled:'Friend request cancelled',
friendRequestAccepted:'You are now friends',friendRequestRejected:'Friend request rejected',
incomingRequests:'Requests for you',outgoingRequests:'Requests you sent',
wantsToBeFriends:'wants to be your friend',waitingAccept:'Waiting for them to accept',
noFriendRequests:'No friend requests right now.'
});
Object.assign(I18N.ur,{
profile:'پروفائل',myProfile:'میری پروفائل',viewProfile:'پروفائل دیکھیں',memberSince:'رکن از',
hostedCount:'میزبان',joinedCount:'شامل',friends:'دوست',friendsCount:'دوست',
addFriend:'دوست شامل کریں',removeFriend:'دوست حذف کریں',friendAdded:'دوست شامل ہو گیا',friendRemoved:'دوست حذف ہو گیا',
noFriends:'ابھی کوئی دوست نہیں۔ دوستی کی درخواست بھیجیں — قبول ہونے پر ایک ٹیپ سے کمیٹی میں دعوت دے سکیں گے۔',
findPeople:'لوگ تلاش کریں',findPeoplePh:'نام یا @username سے تلاش کریں…',
quickInviteFriends:'دوستوں کو فوری دعوت',quickInviteText:'دوست پر ٹیپ کریں، نیچے منتخب حصوں کے ساتھ دعوت چلی جائے گی۔',
inviteFriendSent:'دعوت بھیج دی گئی',autoAcceptedToast:'خودکار قبول — وہ فوراً کمیٹی میں شامل ہو گئے',
autoAcceptTitle:'کمیٹی درخواست خودکار قبول',
autoAcceptFrom:'اس صارف کی کمیٹی درخواستیں خودکار قبول کریں',
autoAcceptText:'اگر یہ صارف آپ کو کمیٹی میں دعوت دے تو آپ خودکار طور پر شامل ہو جائیں گے — قبول کرنے کی ضرورت نہیں۔',
autoAcceptOn:'اس صارف کے لیے خودکار قبول آن ہے',autoAcceptOff:'خودکار قبول بند ہو گیا',
autoAcceptList:'خودکار قبول کی فہرست',noAutoAccept:'ابھی کوئی نہیں۔ کسی صارف کی پروفائل پر جا کر اس کے لیے خودکار قبول آن کریں۔',
personalDetails:'ذاتی تفصیلات',security:'حفاظت',changePassword:'پاس ورڈ تبدیل کریں',
currentPassword:'موجودہ پاس ورڈ',newPassword:'نیا پاس ورڈ',confirmPassword:'نیا پاس ورڈ دوبارہ لکھیں',
passwordChanged:'پاس ورڈ تبدیل ہو گیا',errPasswordMatch:'نئے پاس ورڈ آپس میں نہیں ملتے۔',
errPasswordShort:'نیا پاس ورڈ کم از کم 6 حروف کا ہونا چاہیے۔',
uploadPhoto:'تصویر لگائیں',changePhoto:'تصویر تبدیل کریں',removePhoto:'تصویر حذف کریں',
photoHint:'مربع تصویر بہتر رہتی ہے — سائز خودکار طور پر درست ہو جاتا ہے۔',
profileSaved:'پروفائل محفوظ ہو گئی',saveProfile:'پروفائل محفوظ کریں',phoneLabel:'فون',
userNotFound:'یہ صارف نہیں ملا۔',backHome:'ہوم پر واپس جائیں',
yourStats:'آپ کی کمیٹیوں کا حساب',peopleResults:'لوگ',noPeople:'کوئی صارف نہیں ملا۔',
friendInviteNote:'انہیں قبول کرنے کے لیے دعوت ملے گی۔',
friendRequests:'دوستی کی درخواستیں',friendRequestSent:'دوستی کی درخواست بھیج دی گئی',requestSent:'درخواست بھیج دی گئی',
cancelRequest:'درخواست منسوخ کریں',requestCancelled:'دوستی کی درخواست منسوخ ہو گئی',
friendRequestAccepted:'اب آپ دوست ہیں',friendRequestRejected:'دوستی کی درخواست رد کر دی گئی',
incomingRequests:'آپ کے لیے درخواستیں',outgoingRequests:'آپ کی بھیجی درخواستیں',
wantsToBeFriends:'آپ کا دوست بننا چاہتا ہے',waitingAccept:'ان کے قبول کرنے کا انتظار ہے',
noFriendRequests:'اس وقت کوئی دوستی کی درخواست نہیں۔'
});
function pageDir(){return location.pathname.replace(/[^/]*$/,'');}
function pageUrl(page,params){
  let u=pageDir()+page;const qs=[];
  if(params)Object.keys(params).forEach(k=>{if(params[k])qs.push(k+'='+encodeURIComponent(params[k]));});
  return u+(qs.length?'?'+qs.join('&'):'');
}
function goDetail(id){location.href=pageUrl('kamyti.html',{id:id});}
function goProfile(username){location.href=username?pageUrl('profile.html',{user:username}):pageUrl('profile.html');}
function photoOf(o){if(!o)return '';const p=o.avatar||o.photo||o.photoUrl||o.profilePhoto||'';return safePhoto(p);}
function safePhoto(p){p=String(p||'');return /^(data:image\/|https:\/\/)/.test(p)?p:'';}
function avatarOf(o,size){o=o||{};return avatar(o.name||o.username||'?',0,size,photoOf(o));}
function friendKey(f){return String((f&&(f.userId||f.id))||'');}
function isFriendUser(u){
  if(!u)return false;
  return state.friends.some(f=>(u.username&&f.username===u.username)||
    (friendKey(f)&&friendKey(f)===String(u.userId||u.id||'')));
}
function friendStatusOf(u){
  if(!u)return 'none';
  if(u.friendStatus)return u.friendStatus;
  if(u.isFriend||isFriendUser(u))return 'friends';
  const match=x=>(u.username&&x.username===u.username)||
    (friendKey(x)&&friendKey(x)===String(u.userId||u.id||''));
  if((state.friendRequests.outgoing||[]).some(match))return 'pending_outgoing';
  if((state.friendRequests.incoming||[]).some(match))return 'pending_incoming';
  return 'none';
}
async function loadFriendRequests(){
  if(!state.token){state.friendRequests={incoming:[],outgoing:[]};return;}
  try{const d=await api('/friend-requests');
    state.friendRequests={incoming:d.incoming||[],outgoing:d.outgoing||[]};}
  catch(e){/* keep previous */}
}
async function loadFriends(){
  if(!state.token){state.friends=[];state.friendRequests={incoming:[],outgoing:[]};return;}
  try{const d=await api('/friends');state.friends=d.friends||d.users||[];}
  catch(e){state.friends=state.friends||[];}
  await loadFriendRequests();
}
function syncProfileFriendStatus(username,status){
  if(state.profileUser&&username&&state.profileUser.username===username){
    state.profileUser.friendStatus=status;
    state.profileUser.isFriend=status==='friends';
  }
}
async function addFriend(username,userId,btn){
  btnBusy(btn,true);
  try{
    const body=userId?{userId:userId,username:username}:{username:username};
    const d=await api('/friends',{method:'POST',body:body});
    const status=d.friendStatus||(d.friend&&d.friend.friendStatus)||'pending_outgoing';
    syncProfileFriendStatus(username,status);
    await loadFriends();
    toast(status==='friends'?t('friendRequestAccepted'):t('friendRequestSent'));
    render();
    refreshPeopleSearch();
  }catch(e){toast(e.message,'error');btnBusy(btn,false);}
}
async function cancelFriendRequest(userId,username,btn){
  btnBusy(btn,true);
  try{
    const id=userId||username;
    await api('/friends/'+encodeURIComponent(id),{method:'DELETE'});
    syncProfileFriendStatus(username,'none');
    await loadFriends();
    toast(t('requestCancelled'));render();
    refreshPeopleSearch();
  }catch(e){toast(e.message,'error');}
}
async function respondFriendRequest(userId,accept,username,btn){
  btnBusy(btn,true);
  try{
    await api('/friend-requests/'+encodeURIComponent(userId)+'/'+(accept?'accept':'reject'),
      {method:'POST',body:{}});
    syncProfileFriendStatus(username,accept?'friends':'none');
    await loadFriends();
    toast(accept?t('friendRequestAccepted'):t('friendRequestRejected'));
    render();
    refreshPeopleSearch();
  }catch(e){toast(e.message,'error');btnBusy(btn,false);}
}
async function removeFriend(userId,username,btn){
  btnBusy(btn,true);
  const f=state.friends.find(x=>friendKey(x)===String(userId||'')||(username&&x.username===username));
  const id=userId||friendKey(f);
  try{
    if(id)await api('/friends/'+encodeURIComponent(id),{method:'DELETE'});
    else if(username)await api('/friends/'+encodeURIComponent(username),{method:'DELETE'});
    syncProfileFriendStatus(username,'none');
    await loadFriends();
    toast(t('friendRemoved'));render();
    refreshPeopleSearch();
  }catch(e){toast(e.message,'error');}
}
function friendBtnHtml(u,big){
  if(!u||!u.username||state.readOnly)return '';
  if(state.user&&u.username===state.user.username)return '';
  const id=esc(u.userId||u.id||''),un=esc(u.username);
  const cls=big?'btn btn-sm':'mini-btn';
  const status=friendStatusOf(u);
  if(status==='friends')
    return '<span class="row-actions"><span class="'+cls+'" aria-disabled="true">'+icon('check','sm')+esc(t('friends'))+'</span>'+
    '<button class="'+cls+'" style="color:var(--danger)" onclick="removeFriend(\''+id+'\',\''+un+'\',this)">'+esc(t('removeFriend'))+'</button></span>';
  if(status==='pending_outgoing')
    return '<span class="row-actions"><span class="'+cls+'" aria-disabled="true">'+icon('clock','sm')+esc(t('requestSent'))+'</span>'+
    '<button class="'+cls+'" onclick="cancelFriendRequest(\''+id+'\',\''+un+'\',this)">'+esc(t('cancelRequest'))+'</button></span>';
  if(status==='pending_incoming')
    return '<span class="row-actions"><button class="'+cls+(big?' btn-primary':' solid')+'" onclick="respondFriendRequest(\''+id+'\',true,\''+un+'\',this)">'+icon('check','sm')+esc(t('accept'))+'</button>'+
    '<button class="'+cls+'" onclick="respondFriendRequest(\''+id+'\',false,\''+un+'\',this)">'+icon('x','sm')+esc(t('reject'))+'</button></span>';
  return '<button class="'+cls+(big?' btn-primary':'')+'" onclick="addFriend(\''+un+'\',\''+id+'\',this)">'+icon('userPlus','sm')+esc(t('addFriend'))+'</button>';
}
function friendRequestsHtml(alwaysShow){
  const inc=state.friendRequests.incoming||[],out=state.friendRequests.outgoing||[];
  if(!inc.length&&!out.length){
    if(!alwaysShow)return '';
    return '<section class="card anim" style="margin:16px 0"><h3 style="margin:0 0 4px" class="flex">'+icon('userPlus')+esc(t('friendRequests'))+'</h3>'+
    '<p class="muted" style="margin:8px 0 0">'+esc(t('noFriendRequests'))+'</p></section>';
  }
  return '<section class="card anim" style="margin-top:16px;border-color:#e8d9ae;background:linear-gradient(180deg,#fffdf4,#fff)">'+
  '<h3 style="margin:0 0 12px" class="flex">'+icon('userPlus')+esc(t('friendRequests'))+
  (inc.length?'<span class="pill gold">'+inc.length+'</span>':'')+'</h3>'+
  (inc.length?'<div class="muted small bold" style="margin-bottom:4px">'+esc(t('incomingRequests'))+'</div>'+
    inc.map(u=>personRowHtml(u,'<span class="row-actions">'+
      '<button class="mini-btn solid" onclick="respondFriendRequest(\''+esc(friendKey(u))+'\',true,\''+esc(u.username||'')+'\')">'+icon('check','sm')+esc(t('accept'))+'</button>'+
      '<button class="mini-btn" onclick="respondFriendRequest(\''+esc(friendKey(u))+'\',false,\''+esc(u.username||'')+'\')">'+icon('x','sm')+esc(t('reject'))+'</button></span>')).join(''):'')+
  (out.length?'<div class="muted small bold" style="margin:10px 0 4px">'+esc(t('outgoingRequests'))+'</div>'+
    out.map(u=>personRowHtml(u,'<span class="row-actions"><span class="muted small">'+esc(t('waitingAccept'))+'</span>'+
      '<button class="mini-btn" onclick="cancelFriendRequest(\''+esc(friendKey(u))+'\',\''+esc(u.username||'')+'\')">'+esc(t('cancelRequest'))+'</button></span>')).join(''):'')+
  '</section>';
}

function friendsInviteHtml(){return '';} /* replaced by prominent card below */
function stepFriendInviteShares(username,d){
  const v=Math.max(1,Math.min(20,(state.friendInviteShares[username]||state.inviteShares||1)+d));
  state.friendInviteShares[username]=v;
  const el=document.getElementById('fis-'+username);if(el)el.textContent=v;
}
function friendsInviteCardHtml(){
  const k=state.detail.kamyti;
  if(!isHost()||(k.status!=='open'&&k.status!=='active'))return '';
  const memberByUsername={};
  (state.detail.members||[]).forEach(m=>{if(m.username)memberByUsername[m.username]=m;});
  let body='';
  if(!state.friends.length){
    body='<div class="friend-hint">'+icon('users','sm')+'<span>'+esc(t('noFriendsInviteHint'))+
    ' <a href="#" onclick="event.preventDefault();openFindFriends()"><b>'+esc(t('findFriends'))+'</b></a></span></div>';
  }else{
    body=state.friends.map(f=>{
      const m=memberByUsername[f.username];
      const already=m&&(m.status==='joined'||m.status==='manual');
      const invited=m&&m.status==='invited';
      const shares=state.friendInviteShares[f.username]||state.inviteShares||1;
      return '<div class="friend-invite-row">'+avatarOf(f,46)+
      '<div class="person-main"><div class="pay-name">'+esc(f.name||f.username)+'</div>'+
      '<a class="username-tag" style="text-decoration:none" href="'+esc(pageUrl('profile.html',{user:f.username}))+'">@'+esc(f.username)+'</a></div>'+
      (already?'<span class="pill paid">'+icon('check','sm')+esc(t('alreadyMember'))+'</span>'
       :invited?'<span class="pill pending">'+icon('clock','sm')+esc(t('inviteSent'))+'</span>'
       :'<span class="stepper small-stepper"><button type="button" onclick="stepFriendInviteShares(\''+esc(f.username)+'\',-1)" aria-label="-">−</button>'+
        '<b id="fis-'+esc(f.username)+'">'+shares+'</b>'+
        '<button type="button" onclick="stepFriendInviteShares(\''+esc(f.username)+'\',1)" aria-label="+">+</button></span>'+
        '<button type="button" class="btn btn-primary btn-sm" onclick="inviteFriend(\''+esc(f.username)+'\')">'+icon('send','sm')+esc(t('invite'))+'</button>')+
      '</div>';
    }).join('');
  }
  return '<section class="card anim friend-invite-card" style="margin:16px 0">'+
  '<h3 style="margin:0 0 4px" class="flex">'+icon('userPlus')+esc(t('inviteFriends'))+
  (state.friends.length?'<span class="pill gold">'+state.friends.length+'</span>':'')+'</h3>'+
  '<p class="muted small" style="margin:0 0 8px">'+esc(t('inviteFriendsText'))+'</p>'+body+'</section>';
}

async function inviteFriend(username,shares,fromModal,btn){btnBusy(btn,true);
  const useShares=shares||state.friendInviteShares[username]||state.inviteShares||1;
  try{
    const data=await api('/kamytis/'+encodeURIComponent(state.detail.kamyti.id)+'/invite-username',
      {method:'POST',body:{username:username,shares:useShares}});
    toast(data&&data.autoAccepted?t('autoAcceptedToast'):t('inviteSent'));
    if(fromModal)closeModal();
    await reloadDetail();
  }catch(e){toast(e.message,'error');btnBusy(btn,false);}
}
async function loadProfilePage(username){
  state.view='loading';render();
  try{
    if(username&&(!state.user||username!==state.user.username)){
      const d=await api('/users/'+encodeURIComponent(username)+'/profile');
      state.profileUser=d.user||d.profile||d;state.profile=null;
    }else{
      const d=await api('/me/profile').catch(()=>null);
      state.profile=d||{};
      const u=(d&&(d.user||d.profile))||state.user;
      if(u)state.user=Object.assign({},state.user,u);
      state.profileUser=null;state.profileDraftAvatar=undefined;
      const [fr,aa,ks]=await Promise.all([
        api('/friends').catch(()=>({friends:state.friends})),
        api('/me/auto-accept').catch(()=>({autoAccept:[]})),
        api('/kamytis?page=1&limit=50').catch(()=>({kamytis:state.kamytis})),
        loadFriendRequests()
      ]);
      state.kamytis=(ks.kamytis||[]).map(normalizeListItem);
      state.friends=fr.friends||fr.users||[];
      state.autoAcceptList=aa.autoAccept||aa.users||aa.list||[];
    }
    state.view='profile';render();window.scrollTo(0,0);
  }catch(e){
    $('#app').innerHTML=topbar(userChip())+'<main class="wrap" style="max-width:560px">'+
    '<section class="card empty" style="margin-top:40px"><div class="art">'+icon('alert','lg')+'</div>'+
    '<h3 style="margin:0 0 6px">'+esc(t('userNotFound'))+'</h3><p class="muted">'+esc(e.message)+'</p>'+
    '<button class="btn btn-primary" onclick="goHome()">'+esc(t('backHome'))+'</button></section></main>';
  }
}
function profileStatsHtml(p){
  const hosted=p.hostedCount!==undefined?p.hostedCount:(p.stats&&p.stats.hosted);
  const joined=p.joinedCount!==undefined?p.joinedCount:(p.stats&&p.stats.joined);
  if(hosted===undefined&&joined===undefined)return '';
  return '<section class="stats" style="grid-template-columns:repeat(2,1fr)">'+
  '<div class="stat gold"><span class="ic-wrap">'+icon('shield')+'</span><div class="v">'+esc(hosted||0)+'</div><div class="l">'+esc(t('hostedCount'))+'</div></div>'+
  '<div class="stat"><span class="ic-wrap">'+icon('users')+'</span><div class="v">'+esc(joined||0)+'</div><div class="l">'+esc(t('joinedCount'))+'</div></div></section>';
}
function personRowHtml(p,actions){
  return '<div class="person-row">'+
  (p.username?'<a class="avatar-link" href="'+esc(pageUrl('profile.html',{user:p.username}))+'">'+avatarOf(p,46)+'</a>':avatarOf(p,46))+
  '<div class="person-main"><div class="pay-name">'+esc(p.name||p.username||'')+'</div>'+
  (p.username?'<a class="username-tag" href="'+esc(pageUrl('profile.html',{user:p.username}))+'">@'+esc(p.username)+'</a>':'')+
  '</div>'+(actions||'')+'</div>';
}
function scrollToSection(id){const el=document.getElementById(id);
  if(el)el.scrollIntoView({behavior:'smooth',block:'start'});}
function renderProfile(){
  if(state.profileUser)return renderOtherProfile();
  const u=state.user||{};const p=state.profile||{};
  const sec=state.profileSection||'';
  const photo=photoOf(u);
  const inc=(state.friendRequests.incoming||[]).length;
  const menuRow=(key,ic,label,badge,value)=>'<button class="menu-row" onclick="openProfileSection(\''+key+'\')">'+
    '<span class="menu-ic">'+icon(ic,'sm')+'</span><span class="menu-label">'+esc(label)+'</span>'+
    (badge?'<span class="pill gold menu-badge">'+badge+'</span>':'')+
    (value?'<span class="menu-value">'+esc(value)+'</span>':'')+icon('chevR','sm flip')+'</button>';
  const menuHtml='<nav class="card profile-menu anim anim-1" style="margin:16px 0;padding:8px 14px" aria-label="'+esc(t('profile'))+'">'+
    menuRow('personal','user',t('personalDetails'))+
    menuRow('committees','users',t('myCommittees'),state.kamytis.length||'')+
    menuRow('friends','users',t('friends'),inc||'',state.friends.length?String(state.friends.length):'')+
    menuRow('find','search',t('findFriends'))+
    menuRow('auto','mail',t('autoAcceptList'),'',state.autoAcceptList.length?String(state.autoAcceptList.length):'')+
    menuRow('notifications','bell',t('notifications'),state.notifUnread||'')+
    menuRow('security','shield',t('security'))+
    (isAdminUser()?menuRow('admin','shield',t('adminPanel')):'')+
    menuRow('language','globe',t('language'),'',state.lang==='ur'?'اردو':'English')+
    '<button class="menu-row logout-row" onclick="logout()"><span class="menu-ic">'+icon('logout','sm')+'</span>'+
    '<span class="menu-label">'+esc(t('logout'))+'</span></button></nav>';
  const sectionHtml=sec?profileSectionHtml(sec):'';
  $('#app').innerHTML=topbar(userChip())+'<main class="wrap app-main profile-main">'+
  (sec?'':'<button class="mini-btn mt no-print" onclick="goHome()">'+icon('back','sm flip')+esc(t('back'))+'</button>')+
  '<div class="profile-grid"><div class="profile-side">'+
  '<section class="card profile-hero anim" style="margin-top:16px">'+
  '<div class="profile-photo-wrap">'+avatar(u.name,0,112,photo)+'</div>'+
  '<h1 class="profile-name">'+esc(u.name||'')+'</h1>'+
  (u.username?'<div class="username-tag">@'+esc(u.username)+'</div>':'')+
  '<div class="muted small bold" style="margin-top:4px">'+esc(u.email||'')+
  ((p.createdAt||u.createdAt)?' · '+esc(t('memberSince'))+' '+esc(fmtDate(p.createdAt||u.createdAt)):'')+'</div>'+
  '</section>'+
  profileStatsHtml(p)+
  '</div><div class="profile-sections">'+
  (sec?sectionHtml:menuHtml)+
  '</div></div></main>'+bottomNav('profile');
  if(sec==='notifications')checkPushSubscription();
}
function profileSectionHead(ic,title,sub){
  return '<div class="section-head"><button class="mini-btn no-print" onclick="openProfileSection(\'\')">'+icon('back','sm flip')+esc(t('profile'))+'</button>'+
  '<h2 class="flex" style="margin:10px 0 2px">'+icon(ic)+esc(title)+'</h2>'+
  (sub?'<p class="muted small" style="margin:0 0 6px">'+esc(sub)+'</p>':'')+'</div>';
}
function profileSectionHtml(sec){
  const u=state.user||{};const p=state.profile||{};
  if(sec==='personal'){
    const draft=state.profileDraftAvatar;
    const photo=draft!==undefined?draft:photoOf(u);
    return '<section class="card anim" style="margin:16px 0">'+profileSectionHead('user',t('personalDetails'),t('editPersonalInfo'))+
    '<div class="profile-photo-wrap" style="margin-top:14px">'+avatar(u.name,0,112,photo)+
    '<label class="photo-edit-btn" for="profile-photo-input" title="'+esc(t(photo?'changePhoto':'uploadPhoto'))+'" aria-label="'+esc(t('uploadPhoto'))+'">'+icon('camera')+'</label>'+
    '<input type="file" id="profile-photo-input" accept="image/*" hidden onchange="onProfilePhoto(this)"></div>'+
    '<div class="flex" style="justify-content:center;margin:6px 0 4px">'+
    '<label class="btn btn-primary btn-sm" for="profile-photo-input">'+icon('camera','sm')+esc(t(photo?'changePhoto':'uploadPhoto'))+'</label>'+
    (photo?'<button class="btn btn-ghost btn-sm" onclick="removeProfilePhoto()">'+icon('trash','sm')+esc(t('removePhoto'))+'</button>':'')+
    '</div><div class="hint" style="text-align:center;margin-bottom:14px">'+esc(t('photoHint'))+'</div>'+
    '<div class="grid2"><div class="field"><label class="f" for="p-name">'+esc(t('name'))+'</label>'+
    '<input class="input" id="p-name" value="'+esc(u.name||'')+'" autocomplete="name"></div>'+
    '<div class="field"><label class="f" for="p-username">'+esc(t('username'))+'</label>'+
    '<input class="input" id="p-username" value="'+esc(u.username||'')+'" autocomplete="username" oninput="this.value=this.value.toLowerCase()">'+
    '<div class="hint">'+esc(t('usernameHint'))+'</div></div></div>'+
    '<div class="grid2"><div class="field"><label class="f" for="p-phone">'+esc(t('phoneLabel'))+'</label>'+
    '<input class="input" id="p-phone" type="tel" value="'+esc(u.phone||p.phone||'')+'" placeholder="'+esc(t('phonePh'))+'" autocomplete="tel"></div>'+
    '<div class="field"><label class="f" for="p-email">'+esc(t('email'))+'</label>'+
    '<input class="input" id="p-email" value="'+esc(u.email||'')+'" readonly></div></div>'+
    '<button class="btn btn-primary btn-sm" id="p-save" onclick="saveProfile()">'+icon('check','sm')+esc(t('saveProfile'))+'</button></section>';
  }
  if(sec==='committees'){
    return '<section class="card anim" style="margin:16px 0">'+profileSectionHead('users',t('myCommittees'),t('committeesSub'))+
    '<div style="height:10px"></div>'+
    (state.kamytis.length?kamytiCards(state.kamytis)
      :'<p class="muted">'+esc(t('emptyTitle'))+'</p><button class="btn btn-primary btn-sm" onclick="location.href=pageUrl(\'index.html\')">'+icon('plus','sm')+esc(t('createFirst'))+'</button>')+
    '</section>';
  }
  if(sec==='friends'){
    return profileSectionHead('users',t('friends'),'')+friendRequestsHtml(true)+
    '<section class="card anim" style="margin:16px 0"><h3 style="margin:0 0 4px" class="flex">'+icon('users')+esc(t('friends'))+
    '<span class="pill gold">'+state.friends.length+'</span></h3>'+
    '<button class="btn btn-gold btn-sm" style="margin:10px 0" onclick="openProfileSection(\'find\')">'+icon('search','sm')+esc(t('findFriends'))+'</button>'+
    (state.friends.length?state.friends.map(f=>personRowHtml(f,
      '<span class="row-actions"><a class="mini-btn" href="'+esc(pageUrl('profile.html',{user:f.username}))+'">'+esc(t('viewProfile'))+'</a>'+
      '<button class="mini-btn" style="color:var(--danger)" onclick="removeFriend(\''+esc(friendKey(f))+'\',\''+esc(f.username||'')+'\',this)">'+esc(t('removeFriend'))+'</button></span>')).join('')
      :'<p class="muted" style="margin:8px 0 0">'+esc(t('noFriends'))+'</p>')+'</section>';
  }
  if(sec==='find'){
    return '<section class="card anim" style="margin:16px 0">'+profileSectionHead('search',t('findFriends'),t('findFriendsText'))+
    findFriendsHtml('people')+'</section>';
  }
  if(sec==='auto'){
    return '<section class="card anim" style="margin:16px 0">'+profileSectionHead('mail',t('autoAcceptList'),t('autoAcceptText'))+
    (state.autoAcceptList.length?state.autoAcceptList.map(a=>personRowHtml(a,
      '<button class="switch on" role="switch" aria-checked="true" aria-label="'+esc(t('autoAcceptFrom'))+'" onclick="toggleAutoAccept(\''+esc(a.username||'')+'\',false,this)"></button>')).join('')
      :'<p class="muted" style="margin:8px 0 0">'+esc(t('noAutoAccept'))+'</p>')+'</section>';
  }
  if(sec==='notifications')return pushSettingsHtml();
  if(sec==='admin')return isAdminUser()?adminSectionHtml():'';
  if(sec==='security'){
    return '<section class="card anim" style="margin:16px 0">'+profileSectionHead('shield',t('security'),'')+
    '<div style="height:10px"></div>'+
    '<div class="field"><label class="f" for="pw-current">'+esc(t('currentPassword'))+'</label>'+
    '<input class="input" id="pw-current" type="password" autocomplete="current-password"></div>'+
    '<div class="grid2"><div class="field"><label class="f" for="pw-new">'+esc(t('newPassword'))+'</label>'+
    '<input class="input" id="pw-new" type="password" autocomplete="new-password"><div class="hint">'+esc(t('passwordHint'))+'</div></div>'+
    '<div class="field"><label class="f" for="pw-confirm">'+esc(t('confirmPassword'))+'</label>'+
    '<input class="input" id="pw-confirm" type="password" autocomplete="new-password"></div></div>'+
    '<button class="btn btn-primary btn-sm" id="pw-save" onclick="changePassword()">'+icon('lock','sm')+esc(t('changePassword'))+'</button></section>';
  }
  if(sec==='language'){
    return '<section class="card anim" style="margin:16px 0">'+profileSectionHead('globe',t('language'),'')+
    '<div class="lang-pill" role="tablist" style="margin-top:14px">'+
    '<button type="button" class="'+(state.lang==='en'?'on':'')+'" onclick="setLang(\'en\')">English</button>'+
    '<button type="button" class="'+(state.lang==='ur'?'on':'')+'" onclick="setLang(\'ur\')">اردو</button></div></section>';
  }
  return '';
}
function renderOtherProfile(){
  const p=state.profileUser||{};
  const auto=!!p.autoAccept;
  $('#app').innerHTML=topbar(userChip())+'<main class="wrap app-main profile-main">'+
  '<button class="mini-btn mt no-print" onclick="history.length>1?history.back():goHome()">'+icon('back','sm flip')+esc(t('back'))+'</button>'+
  '<div class="profile-grid"><div class="profile-side">'+
  '<section class="card profile-hero anim" style="margin-top:16px">'+
  '<div class="profile-photo-wrap">'+avatar(p.name||p.username,0,112,photoOf(p))+'</div>'+
  '<h1 class="profile-name">'+esc(p.name||p.username||'')+'</h1>'+
  (p.username?'<div class="username-tag">@'+esc(p.username)+'</div>':'')+
  (p.createdAt?'<div class="muted small bold" style="margin-top:4px">'+esc(t('memberSince'))+' '+esc(fmtDate(p.createdAt))+'</div>':'')+
  '<div class="flex" style="justify-content:center;margin-top:16px">'+
  friendBtnHtml(p,true)+
  '</div></section>'+
  profileStatsHtml(p)+'</div><div class="profile-sections">'+
  '<section class="card anim anim-1" style="margin:16px 0"><h3 style="margin:0 0 4px" class="flex">'+icon('check')+esc(t('autoAcceptTitle'))+'</h3>'+
  '<div class="switch-row"><div class="person-main"><b>'+esc(t('autoAcceptFrom'))+'</b>'+
  '<div class="muted small">'+esc(t('autoAcceptText'))+'</div></div>'+
  '<button class="switch'+(auto?' on':'')+'" role="switch" aria-checked="'+auto+'" aria-label="'+esc(t('autoAcceptFrom'))+'" onclick="toggleAutoAccept(\''+esc(p.username||'')+'\','+(!auto)+',this)"></button></div>'+
  '<div class="mint-info">'+icon('info','sm')+'<span><small>'+esc(t('autoAcceptInfo')(p.name||p.username||''))+'</small></span></div></section>'+
  '</div></div></main>'+bottomNav('profile');
}
async function toggleAutoAccept(username,enabled,btn){
  if(!username)return;
  if(btn){btn.disabled=true;btn.setAttribute('aria-busy','true');}
  try{
    const d=await api('/users/'+encodeURIComponent(username)+'/auto-accept',
      {method:'POST',body:{enabled:!!enabled}});
    const on=d.autoAccept!==undefined?!!d.autoAccept:!!enabled;
    if(state.profileUser&&state.profileUser.username===username)state.profileUser.autoAccept=on;
    if(!on)state.autoAcceptList=state.autoAcceptList.filter(a=>a.username!==username);
    toast(on?t('autoAcceptOn'):t('autoAcceptOff'));render();
  }catch(e){toast(e.message,'error');if(btn){btn.disabled=false;btn.removeAttribute('aria-busy');}}
}
function onProfilePhoto(input){
  const file=input.files&&input.files[0];if(!file)return;
  const url=URL.createObjectURL(file);const img=new Image();
  img.onload=()=>{
    try{
      const size=256;const canvas=document.createElement('canvas');
      canvas.width=size;canvas.height=size;
      const ctx=canvas.getContext('2d');
      const side=Math.min(img.naturalWidth,img.naturalHeight);
      const sx=(img.naturalWidth-side)/2,sy=(img.naturalHeight-side)/2;
      ctx.fillStyle='#ffffff';ctx.fillRect(0,0,size,size);
      ctx.drawImage(img,sx,sy,side,side,0,0,size,size);
      state.profileDraftAvatar=canvas.toDataURL('image/jpeg',0.85);
      render();saveAvatar(state.profileDraftAvatar);
    }catch(e){toast(e.message,'error');}
    URL.revokeObjectURL(url);
  };
  img.onerror=()=>{URL.revokeObjectURL(url);toast(t('loadError'),'error');};
  img.src=url;
}
function removeProfilePhoto(){state.profileDraftAvatar='';render();saveAvatar('');}
async function saveAvatar(avatar){
  try{
    const d=await api('/me',{method:'PATCH',body:{avatar:avatar}});
    if(d.user)state.user=Object.assign({},state.user,d.user);
    else if(state.user)state.user.avatar=avatar;
    state.profileDraftAvatar=undefined;
    toast(t('profileSaved'));render();
  }catch(e){toast(e.message,'error');}
}
async function saveProfile(){
  const name=($('#p-name').value||'').trim();
  const username=($('#p-username').value||'').trim().toLowerCase();
  const phone=($('#p-phone').value||'').trim();
  if(!name){fieldError('p-name',t('errAuthFields'));toast(t('errAuthFields'),'error');return;}
  if(username&&!USERNAME_RE.test(username)){fieldError('p-username',t('errUsername'));toast(t('errUsername'),'error');return;}
  const body={name:name,phone:phone};
  if(username)body.username=username;
  if(state.profileDraftAvatar!==undefined)body.avatar=state.profileDraftAvatar;
  const btn=$('#p-save');btnBusy(btn,true);
  try{
    const d=await api('/me',{method:'PATCH',body:body});
    if(d.user)state.user=Object.assign({},state.user,d.user);
    else state.user=Object.assign({},state.user,body);
    state.profileDraftAvatar=undefined;
    toast(t('profileSaved'));render();
  }catch(e){toast(e.message,'error');btnBusy(btn,false);}
}
async function changePassword(){
  const current=$('#pw-current').value||'';
  const next=$('#pw-new').value||'';
  const confirm=$('#pw-confirm').value||'';
  if(!current){fieldError('pw-current',t('errAuthFields'));toast(t('errAuthFields'),'error');return;}
  if(next.length<6){fieldError('pw-new',t('errPasswordShort'));toast(t('errPasswordShort'),'error');return;}
  if(next!==confirm){fieldError('pw-confirm',t('errPasswordMatch'));toast(t('errPasswordMatch'),'error');return;}
  const btn=$('#pw-save');btnBusy(btn,true);
  try{
    await api('/me/change-password',{method:'POST',body:{currentPassword:current,newPassword:next}});
    toast(t('passwordChanged'));render();
  }catch(e){toast(e.message,'error');btnBusy(btn,false);}
}
let peopleSearchTimer=null;
function peopleSearch(q,boxId){
  clearTimeout(peopleSearchTimer);
  const box=document.getElementById(boxId||'people-results');if(!box)return;
  q=String(q||'').trim().replace(/^@/,'');
  if(q.length<2){box.innerHTML='';return;}
  peopleSearchTimer=setTimeout(async()=>{
    try{
      const d=await api('/users/search?q='+encodeURIComponent(q));
      const users=(d.users||[]).filter(u=>!state.user||u.username!==state.user.username);
      const b=document.getElementById(boxId||'people-results');if(!b)return;
      b.innerHTML=users.length?users.map(u=>personRowHtml(u,
        '<span class="row-actions"><a class="mini-btn" href="'+esc(pageUrl('profile.html',{user:u.username}))+'">'+esc(t('viewProfile'))+'</a>'+
        friendBtnHtml(u)+'</span>')).join('')
        :'<p class="muted small" style="margin:10px 0 0">'+esc(t('noPeople'))+'</p>';
    }catch(e){}
  },260);
}


/* ---------------- v10: redesign strings ---------------- */
Object.assign(I18N.en,{
navHome:'Home',navCommittees:'Committees',navScan:'Scan',
authTagline:'Your rotating community savings (committee) tracker',
signIn:'Sign In',helloName:(n)=>'Hello '+n+' 👋',
nextContribution:'Next Contribution',dueSoon:'Due Soon',
totalContributed:'Total Contributed',totalPotValue:'Total Pot Value',remainingPot:'Remaining Pot',
committeesSub:'View and manage your committees.',viewAllCommittees:'View all committees',
roundOf:(a,b)=>'Round '+a+' of '+b,nextDraw:'Next draw',
joinCommittee:'Join Committee',byCommitteeId:'By Committee ID',byQrCode:'By QR Code',
scanJoinQr:'Scan Join QR',committeePreview:'Committee Preview',
stepDetails:'Committee Details',stepMembersDraw:'Members & Draw',potPreview:'Pot Preview',
inviteFriends:'Invite friends',invite:'Invite',selected:'Selected',alreadyMember:'Already member',
inviteFriendsText:'Invite your accepted friends straight into this committee — pick shares and tap Invite.',
createFriendsText:'Tap friends to invite them when the committee is created. They get an invitation to accept (auto-accept friends join straight away).',
noFriendsInviteHint:'No friends yet — add friends from your profile to invite them quickly.',
friendInvitesSent:(n)=>n+' friend invite'+(n===1?'':'s')+' sent',
rotatingCommittee:'Rotating savings committee',committeePot:'Committee Pot',yourShare:'Your Share',
collectionProgress:'Collection Progress',nextPayout:'Next Payout',toMember:(n)=>'to '+n,
outstanding:'Outstanding',markAsPaid:'Mark as Paid',allPaid:'All payments are already paid.',
committeeDetails:'Committee Details',sharingTools:'Sharing & Tools',shareReadOnly:'Share Read-Only Link',
exportCsvText:'Download payments, members, and activity',printSummaryText:'Printable committee summary (PDF)',
dangerZone:'Danger Zone',qrScanner:'QR Scanner',scanJoin:'Join',confirmPayment:'Confirm payment',
scanAKamytiQr:'Scan a Kamyti QR code',monthlyContribution:'Monthly contribution',dailyContribution:'Daily contribution',
month:'Month',dayLabel:'Day',amountLabel:'Amount',scanToPay:'Scan to make your payment',done:'Done',
verifyPaymentNote:'Please verify your actual payment in your banking or wallet app.',
editPersonalInfo:'Edit personal info',language:'Language',
autoAcceptInfo:(n)=>'When on, '+n+' will automatically accept your invitations to join committees.'
});
Object.assign(I18N.ur,{
navHome:'ہوم',navCommittees:'کمیٹیاں',navScan:'اسکین',
authTagline:'آپ کی گردش کرتی کمیٹی بچت کا ٹریکر',
signIn:'سائن ان',helloName:(n)=>'السلام علیکم '+n+' 👋',
nextContribution:'اگلی ادائیگی',dueSoon:'جلد واجب',
totalContributed:'کل ادائیگی',totalPotValue:'کل رقم',remainingPot:'باقی رقم',
committeesSub:'اپنی کمیٹیاں دیکھیں اور سنبھالیں۔',viewAllCommittees:'تمام کمیٹیاں دیکھیں',
roundOf:(a,b)=>'دور '+a+' از '+b,nextDraw:'اگلا قرعہ',
joinCommittee:'کمیٹی میں شامل ہوں',byCommitteeId:'کمیٹی آئی ڈی سے',byQrCode:'QR کوڈ سے',
scanJoinQr:'جوائن QR اسکین کریں',committeePreview:'کمیٹی کا جائزہ',
stepDetails:'کمیٹی کی تفصیلات',stepMembersDraw:'اراکین اور قرعہ',potPreview:'رقم کا جائزہ',
inviteFriends:'دوستوں کو دعوت دیں',invite:'دعوت دیں',selected:'منتخب',alreadyMember:'پہلے سے رکن',
inviteFriendsText:'اپنے قبول شدہ دوستوں کو براہِ راست اس کمیٹی میں دعوت دیں — حصے منتخب کریں اور دعوت دبائیں۔',
createFriendsText:'دوستوں پر ٹیپ کریں، کمیٹی بنتے ہی انہیں دعوت چلی جائے گی۔ انہیں قبول کرنے کی دعوت ملے گی (خودکار قبول والے فوراً شامل ہو جائیں گے)۔',
noFriendsInviteHint:'ابھی کوئی دوست نہیں — پروفائل سے دوست شامل کریں تاکہ انہیں جلدی دعوت دے سکیں۔',
friendInvitesSent:(n)=>n+' دوستوں کو دعوت بھیج دی گئی',
rotatingCommittee:'گردش کرتی بچت کمیٹی',committeePot:'کمیٹی کی کل رقم',yourShare:'آپ کا حصہ',
collectionProgress:'وصولی کی پیش رفت',nextPayout:'اگلی ادائیگی',toMember:(n)=>n+' کو',
outstanding:'باقی واجب',markAsPaid:'ادا شدہ کریں',allPaid:'تمام ادائیگیاں پہلے سے ادا ہیں۔',
committeeDetails:'کمیٹی کی تفصیلات',sharingTools:'اشتراک اور اوزار',shareReadOnly:'صرف دیکھنے کا لنک',
exportCsvText:'ادائیگیاں، اراکین اور سرگرمی ڈاؤن لوڈ کریں',printSummaryText:'چھپنے کے قابل کمیٹی خلاصہ (PDF)',
dangerZone:'خطرے کا علاقہ',qrScanner:'QR اسکینر',scanJoin:'شامل ہوں',confirmPayment:'ادائیگی کی تصدیق',
scanAKamytiQr:'Kamyti QR کوڈ اسکین کریں',monthlyContribution:'ماہانہ ادائیگی',dailyContribution:'روزانہ ادائیگی',
month:'مہینہ',dayLabel:'دن',amountLabel:'رقم',scanToPay:'ادائیگی کے لیے اسکین کریں',done:'ہو گیا',
verifyPaymentNote:'براہ کرم اپنی اصل ادائیگی اپنے بینک یا والیٹ ایپ میں تصدیق کریں۔',
editPersonalInfo:'ذاتی معلومات تبدیل کریں',language:'زبان',
autoAcceptInfo:(n)=>'آن ہونے پر '+n+' آپ کی کمیٹی دعوتیں خودکار طور پر قبول کر لے گا۔'
});


/* ---------------- v11: due/advance, QR feedback strings ---------------- */
Object.assign(I18N.en,{
dueNow:'Due now',paidInAdvance:'Paid in advance',fullyPaid:'Fully paid ✓',
fullyCollected:'Fully collected',fullyCollectedText:'This committee is fully collected — payment QR is disabled.',
qrDisabledFullyPaid:'Payment QR disabled — this member has fully paid.',
qrInvalid:'That is not a valid Kamyti QR code. Check the code and try again.',
qrWrongTypePay:'This is a payment QR. Switch to the "Confirm payment" tab above, then scan again.',
qrWrongTypeJoin:'This is a join QR. Switch to the "Join" tab above, then scan again.',
qrExpiredErr:'This QR code has expired. Ask the host to generate a new one.',
qrAlreadyUsed:'This QR code has already been used. Ask the host for a new one.',
qrNotMember:'You are not a member of this committee, so this payment cannot be recorded for you.',
qrAlreadyFullyPaid:'You have already fully paid this committee — nothing is due.',
qrFullyCollected:'This committee is fully collected — no payment is needed.',
tryAgain:'Try again',
networkError:'No connection. Check your internet and try again.'
});
Object.assign(I18N.ur,{
dueNow:'ابھی واجب',paidInAdvance:'پیشگی ادا',fullyPaid:'مکمل ادا ✓',
fullyCollected:'مکمل وصول',fullyCollectedText:'یہ کمیٹی مکمل وصول ہو چکی ہے — ادائیگی QR بند ہے۔',
qrDisabledFullyPaid:'ادائیگی QR بند ہے — یہ رکن مکمل ادا کر چکا ہے۔',
qrInvalid:'یہ درست Kamyti QR کوڈ نہیں ہے۔ کوڈ جانچ کر دوبارہ کوشش کریں۔',
qrWrongTypePay:'یہ ادائیگی QR ہے۔ اوپر "ادائیگی کی تصدیق" ٹیب پر جائیں، پھر دوبارہ اسکین کریں۔',
qrWrongTypeJoin:'یہ شامل ہونے کا QR ہے۔ اوپر "شامل ہوں" ٹیب پر جائیں، پھر دوبارہ اسکین کریں۔',
qrExpiredErr:'اس QR کوڈ کی مدت ختم ہو گئی ہے۔ میزبان سے نیا کوڈ بنوائیں۔',
qrAlreadyUsed:'یہ QR کوڈ پہلے استعمال ہو چکا ہے۔ میزبان سے نیا کوڈ لیں۔',
qrNotMember:'آپ اس کمیٹی کے رکن نہیں ہیں، اس لیے یہ ادائیگی آپ کے نام درج نہیں ہو سکتی۔',
qrAlreadyFullyPaid:'آپ اس کمیٹی کی مکمل ادائیگی کر چکے ہیں — کچھ واجب نہیں۔',
qrFullyCollected:'یہ کمیٹی مکمل وصول ہو چکی ہے — ادائیگی کی ضرورت نہیں۔',
tryAgain:'دوبارہ کوشش کریں',
networkError:'رابطہ نہیں ہے۔ انٹرنیٹ جانچ کر دوبارہ کوشش کریں۔'
});


/* ---------------- v12: profile sections, find friends, notifications, push ---------------- */
Object.assign(I18N.en,{
findFriends:'Find friends',findFriendsText:'Search by name or @username and send a friend request.',
myCommittees:'My committees',notifications:'Notifications',noNotifications:'No notifications yet.',
notificationsText:'Invites, payments, payouts and reminders will show here.',
markAllRead:'Mark all read',unread:'Unread',openNotifications:'Open notifications',
pushTitle:'Push notifications',pushText:'Get notified for every action — invites, payments, payouts — plus automatic reminders before a collection is due.',
enablePush:'Enable notifications',disablePush:'Turn off notifications',pushEnabled:'Notifications are on for this device.',
pushBlocked:'Notifications are blocked in your browser settings. Allow notifications for Kamyti, then try again.',
pushUnsupported:'Push notifications are not supported on this browser.',
pushNotEnabled:'Notifications are not enabled on this device yet.',
pushOnToast:'Notifications enabled',pushOffToast:'Notifications turned off',
pushIosHint:'On iPhone/iPad: tap Share, then "Add to Home Screen", open Kamyti from the home screen, and enable notifications there.',
pushBannerTitle:'Turn on notifications',pushBannerText:'Never miss an invite, payment or reminder.',
sendTestPush:'Send test notification',testPushSent:'Test notification sent — check your notifications 🎉',testPushNoDevice:'No device is subscribed yet. Enable notifications first.',
pushIosSteps:'1) Tap Share  2) Add to Home Screen  3) Open Kamyti from the home screen  4) Enable notifications there.',
later:'Later',close:'Close',loadingNotifications:'Loading notifications…',
pushPopupTitle:'Turn on notifications 🔔',
pushPopupText:'Get instant alerts for committee invites, payments, payouts and automatic reminders — even when Kamyti is closed.',
notNow:'Not now',
pushDeniedSteps:'Notifications are blocked for Kamyti in this browser. To turn them on: in Chrome/Edge/Android tap the lock or tune icon in the address bar → Site settings → Notifications → Allow. In Safari on Mac: Safari Settings → Websites → Notifications → allow this site. Then tap the check button below.',
recheckPush:"I've allowed it — check again",
pushStillBlocked:'Notifications are still blocked. Allow them in your browser site settings, then check again.'
});
Object.assign(I18N.ur,{
findFriends:'دوست تلاش کریں',findFriendsText:'نام یا @username سے تلاش کریں اور دوستی کی درخواست بھیجیں۔',
myCommittees:'میری کمیٹیاں',notifications:'اطلاعات',noNotifications:'ابھی کوئی اطلاع نہیں۔',
notificationsText:'دعوتیں، ادائیگیاں، قرعے اور یاد دہانیاں یہاں نظر آئیں گی۔',
markAllRead:'سب پڑھی ہوئی کریں',unread:'نہ پڑھی ہوئی',openNotifications:'اطلاعات کھولیں',
pushTitle:'پش اطلاعات',pushText:'ہر عمل کی اطلاع پائیں — دعوتیں، ادائیگیاں، قرعے — اور وصولی سے پہلے خودکار یاد دہانیاں بھی۔',
enablePush:'اطلاعات آن کریں',disablePush:'اطلاعات بند کریں',pushEnabled:'اس ڈیوائس پر اطلاعات آن ہیں۔',
pushBlocked:'آپ کے براؤزر میں اطلاعات بند ہیں۔ Kamyti کے لیے اطلاعات کی اجازت دیں، پھر دوبارہ کوشش کریں۔',
pushUnsupported:'اس براؤزر میں پش اطلاعات ممکن نہیں۔',
pushNotEnabled:'اس ڈیوائس پر اطلاعات ابھی آن نہیں ہیں۔',
pushOnToast:'اطلاعات آن ہو گئیں',pushOffToast:'اطلاعات بند ہو گئیں',
pushIosHint:'iPhone/iPad پر: Share دبائیں، پھر "Add to Home Screen" منتخب کریں، ہوم اسکرین سے Kamyti کھولیں اور وہاں اطلاعات آن کریں۔',
pushBannerTitle:'اطلاعات آن کریں',pushBannerText:'کوئی دعوت، ادائیگی یا یاد دہانی نہ چھوٹے۔',
sendTestPush:'ٹیسٹ اطلاع بھیجیں',testPushSent:'ٹیسٹ اطلاع بھیج دی گئی — اپنی اطلاعات دیکھیں 🎉',testPushNoDevice:'ابھی کوئی ڈیوائس سبسکرائب نہیں۔ پہلے اطلاعات آن کریں۔',
pushIosSteps:'1) Share دبائیں  2) Add to Home Screen  3) ہوم اسکرین سے Kamyti کھولیں  4) وہاں اطلاعات آن کریں۔',
later:'بعد میں',close:'بند کریں',loadingNotifications:'اطلاعات لوڈ ہو رہی ہیں…',
pushPopupTitle:'اطلاعات آن کریں 🔔',
pushPopupText:'کمیٹی کی دعوتوں، ادائیگیوں، قرعوں اور خودکار یاد دہانیوں کی فوری اطلاع پائیں — Kamyti بند ہو تب بھی۔',
notNow:'ابھی نہیں',
pushDeniedSteps:'اس براؤزر میں Kamyti کی اطلاعات بند ہیں۔ آن کرنے کے لیے: Chrome/Edge/Android میں ایڈریس بار کے لاک یا ٹیون آئیکن پر دبائیں ← Site settings ← Notifications ← Allow۔ Mac پر Safari میں: Safari Settings ← Websites ← Notifications ← اس سائٹ کو اجازت دیں۔ پھر نیچے والا بٹن دبائیں۔',
recheckPush:'اجازت دے دی ہے — دوبارہ جانچیں',
pushStillBlocked:'اطلاعات ابھی بھی بند ہیں۔ براؤزر کی سائٹ سیٹنگز میں اجازت دیں، پھر دوبارہ جانچیں۔'
});
const PROFILE_SECTIONS=['personal','committees','friends','find','auto','notifications','security','language','admin'];
function profileSectionFromHash(){
  const h=String(location.hash||'').replace(/^#/,'');
  return PROFILE_SECTIONS.includes(h)?h:'';
}
function openProfileSection(sec){
  if(sec==='admin')loadAdmin();
  state.profileSection=PROFILE_SECTIONS.includes(sec)?sec:'';
  if(PAGE==='profile'){
    const url=location.pathname+location.search+(state.profileSection?'#'+state.profileSection:'');
    try{history.pushState(null,'',url);}catch(e){location.hash=state.profileSection;}
  }
  render();window.scrollTo(0,0);
}
window.addEventListener('hashchange',()=>{
  if(PAGE!=='profile'||state.view!=='profile'||state.profileUser)return;
  const sec=profileSectionFromHash();
  if(sec!==state.profileSection){state.profileSection=sec;render();window.scrollTo(0,0);}
});
/* ---- find friends (outside profile too) ---- */
function findFriendsHtml(prefix){
  const inputId=prefix+'-search',boxId=prefix+'-results';
  return '<div class="field" style="margin-top:12px"><label class="f" for="'+inputId+'">'+esc(t('findFriends'))+'</label>'+
  '<div class="search-box">'+icon('search','sm')+
  '<input class="input" id="'+inputId+'" placeholder="'+esc(t('findPeoplePh'))+'" autocomplete="off" oninput="peopleSearch(this.value,\''+boxId+'\')"></div>'+
  '<div id="'+boxId+'"></div></div>';
}
function openFindFriends(){
  if(!state.user)return;
  openModal('<div class="sheet-head"><h3 class="flex" style="margin:0">'+icon('userPlus')+esc(t('findFriends'))+'</h3>'+
  '<p class="muted small" style="margin:4px 0 0">'+esc(t('findFriendsText'))+'</p></div>'+
  findFriendsHtml('ff')+
  '<div class="flex" style="justify-content:flex-end;margin-top:16px"><button class="btn btn-ghost btn-sm" onclick="closeModal()">'+esc(t('close'))+'</button></div>','find');
  setTimeout(()=>{const el=document.getElementById('ff-search');if(el)el.focus();},60);
}
function refreshPeopleSearch(){
  [['ff-search','ff-results'],['people-search','people-results']].forEach(pair=>{
    const input=document.getElementById(pair[0]);
    if(input&&input.value)peopleSearch(input.value,pair[1]);
  });
}
/* ---- in-app notifications ---- */
function bellBtnHtml(){
  if(!state.user||state.readOnly)return '';
  return '<button class="icon-btn bell-btn" onclick="openNotifications()" title="'+esc(t('notifications'))+'" aria-label="'+esc(t('openNotifications'))+'">'+icon('bell')+
  '<span class="bell-dot notif-badge"'+(state.notifUnread?'':' style="display:none"')+'>'+(state.notifUnread||'')+'</span></button>';
}
function updateNotifBadges(){
  document.querySelectorAll('.notif-badge').forEach(el=>{
    el.textContent=state.notifUnread||'';
    el.style.display=state.notifUnread?'':'none';
  });
}
async function loadUnreadCount(){
  if(!state.token)return;
  try{const d=await api('/notifications/unread-count');
    state.notifUnread=num(d.unread);updateNotifBadges();}
  catch(e){/* backend may not have notifications yet */}
}
function notifIcon(type){
  const s=String(type||'').toLowerCase();
  if(s.includes('payout')||s.includes('draw')||s.includes('turn'))return 'gift';
  if(s.includes('pay'))return 'coins';
  if(s.includes('friend'))return 'userPlus';
  if(s.includes('invite')||s.includes('join'))return 'send';
  if(s.includes('remind')||s.includes('due')||s.includes('missing'))return 'clock';
  if(s.includes('remov')||s.includes('reject')||s.includes('alert'))return 'alert';
  if(s.includes('member')||s.includes('committee')||s.includes('kamyti'))return 'users';
  return 'bell';
}
function notifRowHtml(n){
  const unread=!n.readAt;
  return '<button class="notif-row'+(unread?' unread':'')+'" onclick="openNotification(\''+esc(n.id)+'\')">'+
  '<span class="menu-ic notif-ic">'+icon(notifIcon(n.type),'sm')+'</span>'+
  '<span class="notif-main"><span class="notif-title">'+esc(n.title||t('notifications'))+
  (unread?'<span class="notif-dot" aria-label="'+esc(t('unread'))+'"></span>':'')+'</span>'+
  (n.body?'<span class="notif-body">'+esc(n.body)+'</span>':'')+
  '<span class="notif-time">'+esc(fmtDateTime(n.createdAt))+'</span></span>'+icon('chevR','sm flip')+'</button>';
}
async function openNotifications(){
  if(!state.user)return;
  openModal('<div class="sheet-head"><h3 class="flex" style="margin:0">'+icon('bell')+esc(t('notifications'))+
  (state.notifUnread?'<span class="pill gold">'+state.notifUnread+'</span>':'')+'</h3>'+
  '<p class="muted small" style="margin:4px 0 0">'+esc(t('notificationsText'))+'</p></div>'+
  '<div id="notif-list"><p class="muted small" style="margin:14px 0">'+esc(t('loadingNotifications'))+'</p></div>'+
  '<div class="flex" style="justify-content:space-between;margin-top:16px">'+
  '<button class="btn btn-ghost btn-sm" id="notif-mark-all" onclick="markAllNotificationsRead(this)">'+icon('check','sm')+esc(t('markAllRead'))+'</button>'+
  '<button class="btn btn-ghost btn-sm" onclick="closeModal()">'+esc(t('close'))+'</button></div>','notifications');
  try{
    const d=await api('/notifications');
    state.notifications=d.notifications||[];
    state.notifUnread=d.unread!==undefined?num(d.unread):state.notifications.filter(n=>!n.readAt).length;
    state.notifLoaded=true;updateNotifBadges();
    const box=document.getElementById('notif-list');if(!box)return;
    box.innerHTML=state.notifications.length?state.notifications.map(notifRowHtml).join('')
      :'<div class="card empty" style="margin:14px 0"><div class="art">'+icon('bell','lg')+'</div><p class="muted" style="margin:0">'+esc(t('noNotifications'))+'</p></div>';
    const btn=document.getElementById('notif-mark-all');
    if(btn)btn.disabled=!state.notifUnread;
  }catch(e){
    const box=document.getElementById('notif-list');
    if(box)box.innerHTML='<div class="err-box" style="margin:14px 0">'+icon('alert','sm')+'<span>'+esc(e.message)+'</span></div>';
  }
}
async function markAllNotificationsRead(btn){
  btnBusy(btn,true);
  try{
    await api('/notifications/read',{method:'POST',body:{all:true}});
    state.notifications.forEach(n=>{if(!n.readAt)n.readAt=new Date().toISOString();});
    state.notifUnread=0;updateNotifBadges();
    const box=document.getElementById('notif-list');
    if(box)box.innerHTML=state.notifications.length?state.notifications.map(notifRowHtml).join('')
      :'<p class="muted small" style="margin:14px 0">'+esc(t('noNotifications'))+'</p>';
    btnBusy(btn,false);btn.disabled=true;
    if(state.view==='profile')render();
  }catch(e){toast(e.message,'error');btnBusy(btn,false);}
}
function safeNotifUrl(n){
  if(n.kamytiId)return pageUrl('kamyti.html',{id:n.kamytiId});
  const raw=String(n.url||'').trim();if(!raw)return '';
  try{
    const u=new URL(raw,location.href);
    if(u.origin!==location.origin)return '';
    return u.pathname+u.search+u.hash;
  }catch(e){return '';}
}
async function openNotification(id){
  const n=state.notifications.find(x=>String(x.id)===String(id));
  if(!n)return;
  if(!n.readAt){
    n.readAt=new Date().toISOString();
    state.notifUnread=Math.max(0,state.notifUnread-1);updateNotifBadges();
    api('/notifications/read',{method:'POST',body:{ids:[n.id]}}).catch(()=>{});
  }
  const url=safeNotifUrl(n);
  closeModal();
  if(url)location.href=url;
  else if(state.view==='profile')render();
}
/* ---- push notifications ---- */
function pushSupported(){
  return 'serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window;
}
function isIosDevice(){
  return /iphone|ipad|ipod/i.test(navigator.userAgent||'')||
    (navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
}
function isStandalonePwa(){
  return (window.matchMedia&&window.matchMedia('(display-mode: standalone)').matches)||
    navigator.standalone===true;
}
function urlBase64ToUint8Array(base64){
  const padding='='.repeat((4-base64.length%4)%4);
  const b64=(base64+padding).replace(/-/g,'+').replace(/_/g,'/');
  const raw=atob(b64);const out=new Uint8Array(raw.length);
  for(let i=0;i<raw.length;i++)out[i]=raw.charCodeAt(i);
  return out;
}
async function pushRegistration(){
  let reg=await navigator.serviceWorker.getRegistration();
  if(!reg)reg=await navigator.serviceWorker.register('sw.js');
  return navigator.serviceWorker.ready;
}
async function checkPushSubscription(){
  if(!pushSupported()){state.pushSubscribed=false;return false;}
  try{
    const reg=await navigator.serviceWorker.getRegistration();
    const sub=reg?await reg.pushManager.getSubscription():null;
    const was=state.pushSubscribed;
    state.pushSubscribed=!!sub;
    if(was!==state.pushSubscribed&&state.view==='profile'&&state.profileSection==='notifications'&&!inputFocused())render();
    return state.pushSubscribed;
  }catch(e){state.pushSubscribed=false;return false;}
}
function pushStatus(){
  if(!pushSupported())return 'unsupported';
  if(Notification.permission==='denied')return 'blocked';
  if(Notification.permission==='granted'&&state.pushSubscribed)return 'enabled';
  return 'default';
}
async function enablePush(btn){
  if(state.pushBusy)return false;
  if(!pushSupported()){toast(t('pushUnsupported'),'error');return false;}
  if(isIosDevice()&&!isStandalonePwa()){toast(t('pushIosHint'),'warning');return false;}
  state.pushBusy=true;btnBusy(btn,true);
  try{
    const perm=await Notification.requestPermission();
    if(perm!=='granted'){toast(t('pushBlocked'),'error');return false;}
    const reg=await pushRegistration();
    let sub=await reg.pushManager.getSubscription();
    if(!sub){
      const keyData=await api('/push/key');
      if(!keyData.publicKey)throw new Error(t('pushUnsupported'));
      sub=await reg.pushManager.subscribe({userVisibleOnly:true,
        applicationServerKey:urlBase64ToUint8Array(keyData.publicKey)});
    }
    await api('/push/subscribe',{method:'POST',body:{subscription:sub.toJSON()}});
    state.pushSubscribed=true;
    try{sessionStorage.removeItem('kamyti_push_dismissed');localStorage.removeItem('kamyti_push_dismissed');}catch(e){}
    toast(t('pushOnToast'));
    if(state.modalKind==='pushPrompt')closeModal();
    render();
    return true;
  }catch(e){toast(e.message,'error');return false;}
  finally{state.pushBusy=false;btnBusy(btn,false);}
}
async function disablePush(btn){
  if(state.pushBusy||!pushSupported())return;
  state.pushBusy=true;btnBusy(btn,true);
  try{
    const reg=await navigator.serviceWorker.getRegistration();
    const sub=reg?await reg.pushManager.getSubscription():null;
    if(sub){
      await api('/push/unsubscribe',{method:'POST',body:{endpoint:sub.endpoint}}).catch(()=>{});
      await sub.unsubscribe();
    }
    state.pushSubscribed=false;
    toast(t('pushOffToast'));render();
  }catch(e){toast(e.message,'error');}
  finally{state.pushBusy=false;btnBusy(btn,false);}
}
function dismissPushBanner(){
  try{sessionStorage.setItem('kamyti_push_dismissed','1');}catch(e){}
  render();
}
async function sendTestPush(btn){
  if(state.pushBusy||pushStatus()!=='enabled')return;
  state.pushBusy=true;btnBusy(btn,true);
  try{
    const r=await api('/push/test',{method:'POST',body:{}});
    if(r&&r.subscriptions>0)toast(t('testPushSent'));
    else toast(t('testPushNoDevice'),'warning');
    loadUnreadCount();
  }catch(e){toast(e.message,'error');}
  finally{state.pushBusy=false;btnBusy(btn,false);}
}
function pushBannerHtml(){
  if(!state.user)return '';
  let dismissed=false;
  try{dismissed=sessionStorage.getItem('kamyti_push_dismissed')==='1';}catch(e){}
  if(dismissed)return '';
  const iosHint=isIosDevice()&&!isStandalonePwa();
  if(!iosHint&&isAndroidOrDesktop())return ''; /* v12d: popup replaces banner here */
  if(!iosHint&&(!pushSupported()||state.pushSubscribed||
    !(Notification.permission==='default'||(Notification.permission==='granted'&&state.pushSubscribed===false))))return '';
  return '<section class="banner user-b push-banner anim" style="margin-top:16px"><span class="ic-wrap" style="width:48px;height:48px;border-radius:15px;background:var(--mint);color:var(--green-800);display:grid;place-items:center;flex:none">'+icon('bell','lg')+'</span>'+
  '<div class="grow"><b style="font-size:18px">'+esc(t('pushBannerTitle'))+'</b><div class="muted small">'+esc(iosHint?t('pushIosSteps'):t('pushBannerText'))+'</div></div>'+
  '<span class="flex">'+(iosHint?'':'<button class="btn btn-primary" onclick="enablePush(this)">'+icon('bell','sm')+esc(t('enablePush'))+'</button>')+
  '<button class="btn btn-ghost btn-sm" aria-label="'+esc(t('close'))+'" title="'+esc(t('close'))+'" onclick="dismissPushBanner()">'+icon('x','sm')+'</button></span></section>';
}

/* ---- v12d: every-visit push popup (Android + desktop, not iOS) ---- */
let pushPromptTimer=null,pushPromptShown=false,pushPromptDismissed=false;
function isAndroidOrDesktop(){
  if(isIosDevice())return false;
  return /android|windows|macintosh|mac os x|linux|cros/i.test(navigator.userAgent||'');
}
function pushPromptEligible(){
  return !!(state.user&&state.token&&!state.readOnly&&
    (state.view==='dashboard'||state.view==='detail'||state.view==='profile')&&
    isAndroidOrDesktop()&&pushSupported()&&!state.pushSubscribed);
}
function schedulePushPrompt(){
  if(pushPromptShown||pushPromptDismissed||pushPromptTimer)return;
  if(!pushPromptEligible())return;
  pushPromptTimer=setTimeout(()=>{pushPromptTimer=null;maybeShowPushPrompt();},800);
}
async function maybeShowPushPrompt(){
  if(pushPromptShown||pushPromptDismissed)return;
  if(!pushPromptEligible())return;
  if(modalOpen())return; /* retry on next navigation/render */
  await checkPushSubscription();
  if(pushPromptShown||pushPromptDismissed||!pushPromptEligible()||modalOpen())return;
  if(pushStatus()==='enabled')return;
  pushPromptShown=true;
  openPushPrompt();
}
function openPushPrompt(){
  const denied=pushStatus()==='blocked';
  openModal('<div class="push-prompt">'+
  '<span class="push-prompt-ic">'+icon('bell','lg')+'</span>'+
  '<h3>'+esc(t('pushPopupTitle'))+'</h3>'+
  '<p class="muted" style="margin:0 0 16px">'+esc(t('pushPopupText'))+'</p>'+
  (denied?'<div class="err-box" style="text-align:start">'+icon('alert','sm')+'<span>'+esc(t('pushDeniedSteps'))+'</span></div>':'')+
  (denied
    ?'<button class="btn btn-primary btn-block push-prompt-main" onclick="recheckPushPrompt(this)">'+icon('check','sm')+esc(t('recheckPush'))+'</button>'
    :'<button class="btn btn-primary btn-block push-prompt-main" onclick="enablePushFromPrompt(this)">'+icon('bell','sm')+esc(t('enablePush'))+'</button>')+
  '<button class="btn btn-ghost btn-block" style="margin-top:10px" onclick="closePushPrompt()">'+esc(t('notNow'))+'</button>'+
  '</div>','pushPrompt');
}
function closePushPrompt(){
  pushPromptDismissed=true; /* this page load only — next visit shows again */
  closeModal();
}
async function enablePushFromPrompt(btn){
  const okEnabled=await enablePush(btn);
  if(okEnabled)return; /* enablePush closed the popup + toasted */
  if(pushStatus()==='blocked'&&state.modalKind==='pushPrompt')openPushPrompt();
}
async function recheckPushPrompt(btn){
  btnBusy(btn,true);
  try{
    await checkPushSubscription();
    if(Notification.permission==='granted'&&!state.pushSubscribed){
      const okEnabled=await enablePush(btn);
      if(okEnabled)return;
    }
    if(pushStatus()==='enabled'){
      toast(t('pushOnToast'));closeModal();render();return;
    }
    if(Notification.permission==='default'){openPushPrompt();return;}
    toast(t('pushStillBlocked'),'warning');
  }finally{btnBusy(btn,false);}
}
function pushSettingsHtml(){
  const status=pushStatus();
  const iosHint=isIosDevice()&&!isStandalonePwa();
  const statusLine=status==='enabled'?'<span class="pill paid">'+icon('check','sm')+esc(t('pushEnabled'))+'</span>'
    :status==='blocked'?'<span class="pill missing">'+icon('alert','sm')+esc(t('pushBlocked'))+'</span>'
    :status==='unsupported'?'<span class="pill pending">'+icon('alert','sm')+esc(t('pushUnsupported'))+'</span>'
    :'<span class="pill pending">'+icon('bell','sm')+esc(t('pushNotEnabled'))+'</span>';
  return '<section class="card anim" style="margin:16px 0">'+profileSectionHead('bell',t('notifications'),t('notificationsText'))+
  '<div class="flex" style="margin:12px 0"><button class="btn btn-ghost btn-sm" onclick="openNotifications()">'+icon('bell','sm')+esc(t('openNotifications'))+
  (state.notifUnread?' <span class="pill gold">'+state.notifUnread+'</span>':'')+'</button></div>'+
  '<h3 style="margin:18px 0 4px" class="flex">'+icon('send')+esc(t('pushTitle'))+'</h3>'+
  '<p class="muted small" style="margin:0 0 12px">'+esc(t('pushText'))+'</p>'+
  '<div style="margin-bottom:14px">'+statusLine+'</div>'+
  (iosHint?'<div class="mint-info" style="margin-bottom:14px">'+icon('info','sm')+'<span><small>'+esc(t('pushIosHint'))+'</small></span></div>':'')+
  '<div class="flex" style="flex-wrap:wrap;gap:8px">'+
  (status==='enabled'
    ?'<button class="btn btn-ghost btn-sm" onclick="disablePush(this)">'+icon('x','sm')+esc(t('disablePush'))+'</button>'
    :status==='unsupported'||status==='blocked'?''
    :'<button class="btn btn-primary btn-sm" onclick="enablePush(this)">'+icon('bell','sm')+esc(t('enablePush'))+'</button>')+
  '<button class="btn btn-gold btn-sm" '+(status==='enabled'?'':'disabled title="'+esc(t('pushNotEnabled'))+'"')+' onclick="sendTestPush(this)">'+icon('send','sm')+esc(t('sendTestPush'))+'</button></div>'+
  '</section>';
}

if('serviceWorker' in navigator&&/^https?:$/.test(location.protocol)){
  window.addEventListener('load',()=>{navigator.serviceWorker.register('sw.js').catch(()=>{});});
}
init();

/* ---------------- v13: admin panel, late fee, turn swap, agreement ---------------- */
Object.assign(I18N.en,{
adminPanel:'Admin panel',adminPanelText:'All users, committees and totals — only you can see this.',
adminUsers:'Users',adminCommittees:'Committees',totalCollected:'Total collected',totalExpected:'Total expected',
pushDevices:'Push devices',notificationsCount:'Notifications',blockedUsers:'Blocked users',admins:'Admins',
openCommittees:'Open',block:'Block',unblock:'Unblock',makeAdmin:'Make admin',removeAdmin:'Remove admin',
deleteUser:'Delete user',blocked:'Blocked',adminBadge:'Admin',hostedJoined:(h,j)=>h+' hosted · '+j+' joined',
confirmBlock:(n)=>'Block '+n+'? They will be signed out and cannot log in.',
confirmUnblock:(n)=>'Unblock '+n+'? They will be able to log in again.',
confirmDeleteUser:(n)=>'Delete '+n+' permanently? Their account and every committee they host will be deleted.',
confirmDeleteCommittee:(n)=>'Delete committee "'+n+'" permanently with all its records?',
userBlocked:'User blocked',userUnblocked:'User unblocked',adminUpdated:'Admin access updated',
userDeleted:'User deleted',committeeDeleted:'Committee deleted',noUsers:'No users yet.',
lateFee:'Late fee',lateFeeAmount:'Late fee per late collection',lateFeeGrace:'Grace days',
lateFeeText:'Charged once per late collection (not per day). 0 = off.',
lateFeeOff:'No late fee',lateFeeDue:'Late fee due',totalToPay:'Total to pay',
lateFeeLine:(amt,n)=>'Late fee '+amt+' ('+n+' late)',
waiveLateFee:'Waive late fee',markLateFeePaid:'Mark late fee paid',
lateFeeWaived:'Late fee waived',lateFeePaidDone:'Late fee recorded',
confirmWaive:(amt,n)=>'Waive '+n+"'s late fee of "+amt+'?',
confirmLateFeePaid:(amt,n)=>'Record '+n+"'s late fee payment of "+amt+'?',
lateFeeGoingForward:'Changes apply going forward — waived/collected fees stay settled.',
act_late_fee_waived:'Late fee waived',act_late_fee_paid:'Late fee paid',
turnSwap:'Turn swap',requestSwap:'Request swap',swapWith:'Swap with which turn?',
swapText:'The other member accepts first, then the host approves. Both turns must not be paid out yet.',
swapRequestSent:'Swap request sent',swapDone:'Turns swapped',swapRejected:'Swap rejected',
swapCancelled:'Swap cancelled',swapApproved:'Swap approved — waiting for the other member',
swapAcceptedWaitingHost:'Accepted — waiting for host approval',
swapPanelTitle:'Turn swap requests',
swapPanelText:(a,ta,b,tb,k)=>a+' (turn '+ta+') wants to swap with '+b+' (turn '+tb+') in '+k+'.',
swapWaitingTarget:(n)=>'Waiting for '+n+' to accept',swapWaitingHost:'Waiting for host approval',
hostApprove:'Host approve',cancelSwap:'Cancel swap',
act_turn_swap_requested:'Turn swap requested',act_turn_swapped:'Turns swapped',
act_turn_swap_rejected:'Turn swap rejected',act_turn_swap_cancelled:'Turn swap cancelled',
agreementPdf:'Agreement PDF',agreementPdfText:'Open the committee agreement — download, share or print it.',
downloadPdf:'Download PDF',shareBtn:'Share',printBtn:'Print',agreementPreparing:'Preparing…',
agreementDownloaded:'Agreement downloaded',agreementShared:'Agreement shared',
agreementUrduNote:'Urdu agreement downloads as a file you can open and share. For a PDF, switch the app language to English.',
agreementFailed:'Could not prepare the agreement file. Try Print instead.',
agreementTitle:'Kamyti Agreement',agreementFor:'Committee agreement',
agreementIntro:'This agreement records the terms of the rotating savings committee (kamyti) below. Every member agrees to pay their share on time and to receive the full pot on their turn.',
agreementRules:'Rules',agreementSignatures:'Signatures',hostSignature:'Host signature',
memberSignature:'Member signature',dateLabel:'Date',turnDate:'Turn date',
rulePay:'Every member pays their share by each collection date.',
ruleLateFee:(amt,g)=>'A late fee of '+amt+' applies once per late collection after '+g+' grace day(s). The host may waive it.',
ruleNoLateFee:'No late fee is charged in this committee.',
rulePayout:'The host gives the full pot to the turn member, who confirms receiving it in the app.',
ruleSwap:'Members may swap upcoming turns only with the other member accepting and the host approving.',
ruleRemoval:'A member leaving after the start settles what they paid in against any pot already received, with member approval in the app.',
ruleRecords:'Committee records are deleted automatically 10 days after the committee ends.',
generatedBy:'Generated by Kamyti'
});
Object.assign(I18N.ur,{
adminPanel:'ایڈمن پینل',adminPanelText:'تمام صارفین، کمیٹیاں اور مجموعہ — یہ صرف آپ دیکھ سکتے ہیں۔',
adminUsers:'صارفین',adminCommittees:'کمیٹیاں',totalCollected:'کل وصول شدہ',totalExpected:'کل متوقع',
pushDevices:'پش ڈیوائسز',notificationsCount:'اطلاعات',blockedUsers:'بلاک صارفین',admins:'ایڈمنز',
openCommittees:'کھلی',block:'بلاک کریں',unblock:'بلاک ختم کریں',makeAdmin:'ایڈمن بنائیں',removeAdmin:'ایڈمن ختم کریں',
deleteUser:'صارف حذف کریں',blocked:'بلاک شدہ',adminBadge:'ایڈمن',hostedJoined:(h,j)=>h+' میزبان · '+j+' شامل',
confirmBlock:(n)=>n+' کو بلاک کریں؟ وہ سائن آؤٹ ہو جائیں گے اور لاگ ان نہیں کر سکیں گے۔',
confirmUnblock:(n)=>n+' کا بلاک ختم کریں؟ وہ دوبارہ لاگ ان کر سکیں گے۔',
confirmDeleteUser:(n)=>n+' کو مستقل حذف کریں؟ ان کا اکاؤنٹ اور ان کی تمام کمیٹیاں حذف ہو جائیں گی۔',
confirmDeleteCommittee:(n)=>'کمیٹی "'+n+'" تمام ریکارڈ سمیت مستقل حذف کریں؟',
userBlocked:'صارف بلاک ہو گیا',userUnblocked:'بلاک ختم ہو گیا',adminUpdated:'ایڈمن رسائی تازہ ہو گئی',
userDeleted:'صارف حذف ہو گیا',committeeDeleted:'کمیٹی حذف ہو گئی',noUsers:'ابھی کوئی صارف نہیں۔',
lateFee:'تاخیر فیس',lateFeeAmount:'فی تاخیر وصولی فیس',lateFeeGrace:'مہلت کے دن',
lateFeeText:'ہر تاخیر والی وصولی پر ایک بار لگتی ہے (روزانہ نہیں)۔ 0 = بند۔',
lateFeeOff:'کوئی تاخیر فیس نہیں',lateFeeDue:'تاخیر فیس واجب',totalToPay:'کل ادائیگی',
lateFeeLine:(amt,n)=>'تاخیر فیس '+amt+' ('+n+' تاخیر)',
waiveLateFee:'تاخیر فیس معاف کریں',markLateFeePaid:'تاخیر فیس ادا شدہ کریں',
lateFeeWaived:'تاخیر فیس معاف ہو گئی',lateFeePaidDone:'تاخیر فیس درج ہو گئی',
confirmWaive:(amt,n)=>n+' کی '+amt+' تاخیر فیس معاف کریں؟',
confirmLateFeePaid:(amt,n)=>n+' کی '+amt+' تاخیر فیس ادائیگی درج کریں؟',
lateFeeGoingForward:'تبدیلی آگے سے لاگو ہوگی — معاف/وصول شدہ فیس طے رہے گی۔',
act_late_fee_waived:'تاخیر فیس معاف ہوئی',act_late_fee_paid:'تاخیر فیس ادا ہوئی',
turnSwap:'باری تبدیلی',requestSwap:'تبدیلی کی درخواست',swapWith:'کس باری سے تبدیلی کریں؟',
swapText:'پہلے دوسرا رکن قبول کرے گا، پھر میزبان منظور کرے گا۔ دونوں باریوں کی رقم ابھی نہ ملی ہو۔',
swapRequestSent:'تبدیلی کی درخواست بھیج دی گئی',swapDone:'باریاں بدل گئیں',swapRejected:'تبدیلی رد ہو گئی',
swapCancelled:'تبدیلی منسوخ ہو گئی',swapApproved:'منظور ہو گئی — دوسرے رکن کا انتظار ہے',
swapAcceptedWaitingHost:'قبول ہو گئی — میزبان کی منظوری کا انتظار ہے',
swapPanelTitle:'باری تبدیلی کی درخواستیں',
swapPanelText:(a,ta,b,tb,k)=>a+' (باری '+ta+') '+k+' میں '+b+' (باری '+tb+') سے باری بدلنا چاہتا ہے۔',
swapWaitingTarget:(n)=>n+' کے قبول کرنے کا انتظار ہے',swapWaitingHost:'میزبان کی منظوری کا انتظار ہے',
hostApprove:'میزبان منظور کریں',cancelSwap:'تبدیلی منسوخ کریں',
act_turn_swap_requested:'باری تبدیلی کی درخواست',act_turn_swapped:'باریاں بدل گئیں',
act_turn_swap_rejected:'باری تبدیلی رد ہوئی',act_turn_swap_cancelled:'باری تبدیلی منسوخ ہوئی',
agreementPdf:'معاہدہ PDF',agreementPdfText:'کمیٹی معاہدہ کھولیں — ڈاؤن لوڈ، شیئر یا پرنٹ کریں۔',
downloadPdf:'PDF ڈاؤن لوڈ کریں',shareBtn:'شیئر کریں',printBtn:'پرنٹ کریں',agreementPreparing:'تیار ہو رہا ہے…',
agreementDownloaded:'معاہدہ ڈاؤن لوڈ ہو گیا',agreementShared:'معاہدہ شیئر ہو گیا',
agreementUrduNote:'اردو معاہدہ فائل کے طور پر ڈاؤن لوڈ ہوگا جسے کھول اور شیئر کر سکتے ہیں۔ PDF کے لیے ایپ کی زبان انگریزی کریں۔',
agreementFailed:'معاہدہ فائل تیار نہیں ہو سکی۔ پرنٹ آزمائیں۔',
agreementTitle:'کمیٹی معاہدہ',agreementFor:'کمیٹی کا معاہدہ',
agreementIntro:'یہ معاہدہ نیچے دی گئی کمیٹی (بچت گروپ) کی شرائط درج کرتا ہے۔ ہر رکن وقت پر اپنا حصہ ادا کرنے اور اپنی باری پر پوری رقم لینے پر متفق ہے۔',
agreementRules:'قواعد',agreementSignatures:'دستخط',hostSignature:'میزبان کے دستخط',
memberSignature:'رکن کے دستخط',dateLabel:'تاریخ',turnDate:'باری کی تاریخ',
rulePay:'ہر رکن ہر وصولی تاریخ تک اپنا حصہ ادا کرے گا۔',
ruleLateFee:(amt,g)=>g+' مہلت دن کے بعد ہر تاخیر والی وصولی پر '+amt+' تاخیر فیس لگے گی۔ میزبان اسے معاف کر سکتا ہے۔',
ruleNoLateFee:'اس کمیٹی میں کوئی تاخیر فیس نہیں ہے۔',
rulePayout:'میزبان پوری رقم باری والے رکن کو دے گا، جو ایپ میں وصولی کی تصدیق کرے گا۔',
ruleSwap:'اراکین آنے والی باریاں صرف دوسرے رکن کے قبول کرنے اور میزبان کی منظوری سے بدل سکتے ہیں۔',
ruleRemoval:'شروع ہونے کے بعد جانے والا رکن ادا شدہ رقم اور ملی ہوئی رقم کا حساب ایپ میں رکن کی منظوری سے طے کرے گا۔',
ruleRecords:'کمیٹی ختم ہونے کے 10 دن بعد ریکارڈ خودکار طور پر حذف ہو جاتا ہے۔',
generatedBy:'Kamyti سے تیار کردہ'
});
state.admin=null;state.adminLoading=false;state.turnSwaps=[];
function isAdminUser(){return !!(state.user&&(state.user.isAdmin||state.user.is_admin));}
async function loadTurnSwaps(){
  try{const d=await api('/turn-swaps');state.turnSwaps=d.swaps||[];}
  catch(e){state.turnSwaps=[];}
}
function swapActionsHtml(sw){
  const me=state.user||{};
  const isTarget=String(sw.toUserId||'')===String(me.id)||(!sw.toUserId&&String(sw.hostUserId||'')===String(me.id));
  const isHostUser=String(sw.hostUserId||'')===String(me.id);
  const isRequester=String(sw.requestedByUserId||'')===String(me.id);
  let h='<span class="row-actions">';
  if(isTarget&&sw.targetStatus==='pending')
    h+='<button class="mini-btn solid" onclick="respondSwap(\''+esc(sw.id)+'\',\'accept\',this)">'+icon('check','sm')+esc(t('accept'))+'</button>'+
       '<button class="mini-btn" onclick="respondSwap(\''+esc(sw.id)+'\',\'reject\',this)">'+icon('x','sm')+esc(t('reject'))+'</button>';
  if(isHostUser&&sw.hostStatus==='pending')
    h+='<button class="mini-btn solid" onclick="respondSwap(\''+esc(sw.id)+'\',\'host-approve\',this)">'+icon('shield','sm')+esc(t('hostApprove'))+'</button>'+
       '<button class="mini-btn" onclick="respondSwap(\''+esc(sw.id)+'\',\'host-reject\',this)">'+icon('x','sm')+esc(t('reject'))+'</button>';
  if(isRequester||isHostUser)
    h+='<button class="mini-btn" onclick="respondSwap(\''+esc(sw.id)+'\',\'cancel\',this)">'+icon('x','sm')+esc(t('cancelSwap'))+'</button>';
  return h+'</span>';
}
function swapRowHtml(sw){
  const waiting=sw.targetStatus==='pending'?t('swapWaitingTarget')(sw.toName||'')
    :sw.hostStatus==='pending'?t('swapWaitingHost'):'';
  return '<div class="member-row"><span class="k-ic">'+icon('shuffle')+'</span>'+
  '<div style="flex:1;min-width:200px"><div class="pay-name">'+esc(t('turnSwap'))+
  (sw.kamytiName?' · '+esc(sw.kamytiName):'')+'</div>'+
  '<div class="pay-sub">'+esc(t('swapPanelText')(sw.fromName||'',sw.fromTurn,sw.toName||'',sw.toTurn,sw.kamytiName||''))+'</div>'+
  (waiting?'<div class="pay-sub bold">'+icon('clock','sm')+' '+esc(waiting)+'</div>':'')+'</div>'+
  swapActionsHtml(sw)+'</div>';
}
function turnSwapsHtml(){
  if(!state.turnSwaps.length)return '';
  return '<section class="card anim" style="margin-top:16px;border-color:#bfe3d4;background:linear-gradient(180deg,#f4fbf7,#fff)">'+
  '<h3 style="margin:0 0 12px" class="flex">'+icon('shuffle')+esc(t('swapPanelTitle'))+
  '<span class="pill gold">'+state.turnSwaps.length+'</span></h3>'+
  state.turnSwaps.map(swapRowHtml).join('')+'</section>';
}
function detailSwapsHtml(){
  const swaps=(state.detail&&state.detail.turnSwaps)||[];
  if(!swaps.length||state.readOnly)return '';
  return '<section class="card anim" style="margin:16px 0;border-color:#bfe3d4;background:linear-gradient(180deg,#f4fbf7,#fff)">'+
  '<h3 style="margin:0 0 12px" class="flex">'+icon('shuffle')+esc(t('swapPanelTitle'))+
  '<span class="pill gold">'+swaps.length+'</span></h3>'+swaps.map(swapRowHtml).join('')+'</section>';
}
async function respondSwap(id,action,btn){
  btnBusy(btn,true);
  try{
    const d=await api('/turn-swaps/'+encodeURIComponent(id)+'/'+action,{method:'POST',body:{}});
    toast(d.swapped?t('swapDone'):action==='reject'||action==='host-reject'?t('swapRejected')
      :action==='cancel'?t('swapCancelled'):action==='accept'?t('swapAcceptedWaitingHost'):t('swapApproved'));
    await loadTurnSwaps();
    if(state.view==='detail'&&state.detail)await reloadDetail();else render();
  }catch(e){toast(e.message,'error');btnBusy(btn,false);}
}
function turnOptions(){
  const d=state.detail;if(!d)return [];
  const memberById={};(d.members||[]).forEach(m=>memberById[m.id]=m);
  if(d.kamyti.status==='open')
    return (d.plannedTurns||[]).map(pt=>({turn:pt.drawNo,memberId:pt.memberId,
      name:pt.memberName||(memberById[pt.memberId]||{}).name||'—',date:''}));
  return (d.cycles||[]).filter(c=>c.payoutStatus==='pending')
    .map(c=>({turn:c.cycleNo,memberId:c.turnMemberId,name:c.turnName||'—',
      date:c.payoutDate||c.dueDate||''}));
}
function requestSwapModal(fromTurn){
  const opts=turnOptions().filter(o=>o.turn!==fromTurn);
  const from=turnOptions().find(o=>o.turn===fromTurn);
  if(!from||!opts.length){toast(t('noResults'),'warning');return;}
  openModal('<h3 class="flex">'+icon('shuffle')+esc(t('requestSwap'))+'</h3>'+
  '<p class="muted small" style="margin:0 0 14px">'+esc(t('swapText'))+'</p>'+
  '<div class="field"><label class="f">'+esc(t('turn'))+' '+fromTurn+' · '+esc(from.name)+'</label></div>'+
  '<div class="field"><label class="f" for="swap-to">'+esc(t('swapWith'))+'</label>'+
  '<select class="input" id="swap-to">'+opts.map(o=>
    '<option value="'+o.turn+'">'+esc(t('turn'))+' '+o.turn+' · '+esc(o.name)+
    (o.date?' · '+esc(fmtDate(o.date)):'')+'</option>').join('')+'</select></div>'+
  '<div class="flex" style="justify-content:flex-end"><button class="btn btn-ghost btn-sm" onclick="closeModal()">'+esc(t('cancel'))+'</button>'+
  '<button class="btn btn-primary btn-sm" id="swap-send" onclick="submitSwap('+fromTurn+',this)">'+icon('send','sm')+esc(t('requestSwap'))+'</button></div>');
}
async function submitSwap(fromTurn,btn){
  const toTurn=parseInt(($('#swap-to')||{}).value,10);
  btnBusy(btn,true);
  try{
    const d=await api('/kamytis/'+encodeURIComponent(state.detail.kamyti.id)+'/turn-swaps',
      {method:'POST',body:{fromTurn:fromTurn,toTurn:toTurn}});
    closeModal();toast(d.swapped?t('swapDone'):t('swapRequestSent'));
    await loadTurnSwaps();await reloadDetail();
  }catch(e){toast(e.message,'error');btnBusy(btn,false);}
}
function swapBtnHtml(m){
  if(state.readOnly||!state.detail)return '';
  const k=state.detail.kamyti;
  if(k.status!=='open'&&k.status!=='active')return '';
  const host=isHost();const self=isSelfMember(m);
  if(!host&&!self)return '';
  const turns=turnOptions().filter(o=>String(o.memberId)===String(m.id));
  if(!turns.length)return '';
  return turns.map(o=>'<button class="mini-btn" onclick="requestSwapModal('+o.turn+')">'+
    icon('shuffle','sm')+esc(t('requestSwap'))+' · '+esc(t('turn'))+' '+o.turn+'</button>').join('');
}
async function lateFeeAction(memberId,kind,amount,name){
  const k=state.detail.kamyti;
  const amt=fmtMoney(amount,k.currency);
  confirmModal(kind==='waive'?t('waiveLateFee'):t('markLateFeePaid'),
    kind==='waive'?t('confirmWaive')(amt,name):t('confirmLateFeePaid')(amt,name),
    kind==='waive'?t('waiveLateFee'):t('markLateFeePaid'),false,async()=>{
      try{
        await api('/kamytis/'+encodeURIComponent(k.id)+'/members/'+
          encodeURIComponent(memberId)+'/late-fee/'+kind,{method:'POST',body:{}});
        toast(kind==='waive'?t('lateFeeWaived'):t('lateFeePaidDone'));
        await reloadDetail();
      }catch(e){toast(e.message,'error');}
    });
}
function lateFeePillHtml(fin,currency){
  if(!fin||!(fin.lateFeeDue>0))return '';
  return '<span class="pill missing">'+icon('alert','sm')+
    esc(t('lateFeeLine')(fmtMoney(fin.lateFeeDue,currency),fin.lateFeeCount||0))+'</span>';
}
/* ---- Admin ---- */
async function loadAdmin(){
  if(!isAdminUser())return;
  state.adminLoading=true;
  try{
    const [ov,us,ks]=await Promise.all([
      api('/admin/overview'),api('/admin/users'),api('/admin/kamytis')]);
    state.admin={overview:ov.overview||{},users:us.users||[],kamytis:ks.kamytis||[]};
  }catch(e){toast(e.message,'error');state.admin={overview:{},users:[],kamytis:[]};}
  state.adminLoading=false;
  if(state.view==='admin'||state.view==='profile')render();
}
function openAdmin(){
  if(PAGE==='kamyti'){location.href=pageUrl('index.html')+'#admin';return;}
  if(PAGE==='profile'){openProfileSection('admin');return;}
  state.view='admin';render();loadAdmin();window.scrollTo(0,0);
}
function adminHtml(){
  const a=state.admin;
  if(!a||state.adminLoading)
    return '<section class="card empty anim"><div class="art">'+icon('shield','lg')+'</div>'+
    '<p class="muted" style="margin:0">'+esc(t('loading'))+'</p></section>';
  const o=a.overview||{};
  const stats=[
    ['users',o.users||0,t('adminUsers')],['layers',o.committees||0,t('adminCommittees')],
    ['check',o.activeCommittees||0,t('active')],['clock',o.openCommittees||0,t('openCommittees')],
    ['coins',fmtMoney(o.totalCollected||0,'GBP'),t('totalCollected')],
    ['wallet',fmtMoney(o.totalExpected||0,'GBP'),t('totalExpected')],
    ['bell',o.pushSubscriptions||0,t('pushDevices')],['alert',o.blockedUsers||0,t('blockedUsers')]
  ];
  const userRows=(a.users||[]).map((u,i)=>{
    const name=u.name||u.username||'—';
    return '<div class="member-row">'+avatar(name,i,44)+
    '<div style="flex:1;min-width:200px"><div class="pay-name">'+esc(name)+
    (u.isAdmin?'<span class="pill hosted-me">'+icon('shield','sm')+esc(t('adminBadge'))+'</span>':'')+
    (u.blocked?'<span class="pill missing">'+esc(t('blocked'))+'</span>':'')+
    (u.username?'<span class="username-tag">@'+esc(u.username)+'</span>':'')+'</div>'+
    '<div class="pay-sub">'+esc(u.email||'')+' · '+esc(t('hostedJoined')(u.hostedCount||0,u.joinedCount||0))+
    (u.joinedAt?' · '+esc(fmtDate(u.joinedAt)):'')+'</div></div>'+
    (u.isMe?'':'<span class="row-actions">'+
      (u.blocked
        ?'<button class="mini-btn solid" onclick="adminUserAction(\''+esc(u.id)+'\',\'unblock\',\''+esc(String(name).replace(/'/g,''))+'\')">'+esc(t('unblock'))+'</button>'
        :'<button class="mini-btn" style="color:var(--danger)" onclick="adminUserAction(\''+esc(u.id)+'\',\'block\',\''+esc(String(name).replace(/'/g,''))+'\')">'+esc(t('block'))+'</button>')+
      '<button class="mini-btn" onclick="adminToggleAdmin(\''+esc(u.id)+'\','+(!u.isAdmin)+')">'+icon('shield','sm')+esc(u.isAdmin?t('removeAdmin'):t('makeAdmin'))+'</button>'+
      '<button class="mini-btn icon-only" style="color:var(--danger)" onclick="adminDeleteUser(\''+esc(u.id)+'\',\''+esc(String(name).replace(/'/g,''))+'\')" title="'+esc(t('deleteUser'))+'" aria-label="'+esc(t('deleteUser'))+'">'+icon('trash','sm')+'</button>'+
    '</span>')+'</div>';
  }).join('');
  const kRows=(a.kamytis||[]).map(k=>
    '<div class="member-row"><span class="k-ic">'+icon('users')+'</span>'+
    '<div style="flex:1;min-width:200px"><div class="pay-name">'+esc(k.name)+statusPill(k.status)+
    (k.committeeCode?'<span class="code-nowrap">'+esc(k.committeeCode)+'</span>':'')+'</div>'+
    '<div class="pay-sub">'+esc(k.hostName||'')+(k.hostUsername?' @'+esc(k.hostUsername):'')+
    ' · '+esc(k.memberCount||0)+' '+esc(t('members'))+' · '+esc(fmtMoney(k.amount,k.currency))+' / '+esc(t('share'))+
    ' · '+esc(fmtMoney(k.collected,k.currency))+' / '+esc(fmtMoney(k.expected,k.currency))+
    (k.createdAt?' · '+esc(fmtDate(k.createdAt)):'')+'</div></div>'+
    '<span class="row-actions"><button class="mini-btn" onclick="goDetail(\''+esc(k.id)+'\')">'+icon('eye','sm')+esc(t('viewProfile'))+'</button>'+
    '<button class="mini-btn icon-only" style="color:var(--danger)" onclick="adminDeleteKamyti(\''+esc(k.id)+'\',\''+esc(String(k.name).replace(/'/g,''))+'\')" title="'+esc(t('deleteKamyti'))+'" aria-label="'+esc(t('deleteKamyti'))+'">'+icon('trash','sm')+'</button></span></div>'
  ).join('');
  return '<section class="stats home-stats">'+stats.map((st,i)=>
    '<div class="stat anim anim-'+((i%4)+1)+'"><span class="ic-wrap">'+icon(st[0])+'</span><div class="v" style="font-size:19px">'+esc(st[1])+'</div><div class="l">'+esc(st[2])+'</div></div>').join('')+'</section>'+
  '<section class="card anim" style="padding:8px 20px;margin-top:16px"><h3 style="margin:14px 0 4px" class="flex">'+icon('users')+esc(t('adminUsers'))+
  '<span class="pill gold">'+(a.users||[]).length+'</span></h3>'+
  (userRows||'<p class="muted" style="padding:14px 0;margin:0">'+esc(t('noUsers'))+'</p>')+'</section>'+
  '<section class="card anim anim-1" style="padding:8px 20px;margin-top:16px"><h3 style="margin:14px 0 4px" class="flex">'+icon('layers')+esc(t('adminCommittees'))+
  '<span class="pill gold">'+(a.kamytis||[]).length+'</span></h3>'+
  (kRows||'<p class="muted" style="padding:14px 0;margin:0">'+esc(t('emptyTitle'))+'</p>')+'</section>';
}
function renderAdmin(){
  $('#app').innerHTML=topbar(userChip())+'<main class="wrap app-main">'+
  '<button class="mini-btn mt no-print" onclick="goHome()">'+icon('back','sm flip')+esc(t('back'))+'</button>'+
  '<h1 class="page-title anim" style="margin-top:14px">'+esc(t('adminPanel'))+'</h1>'+
  '<p class="muted anim anim-1" style="margin:0 0 6px">'+esc(t('adminPanelText'))+'</p>'+
  adminHtml()+'</main>'+bottomNav('admin');
}
function adminSectionHtml(){
  return profileSectionHead('shield',t('adminPanel'),t('adminPanelText'))+adminHtml();
}
function adminUserAction(id,action,name){
  confirmModal(action==='block'?t('block'):t('unblock'),
    action==='block'?t('confirmBlock')(name):t('confirmUnblock')(name),
    action==='block'?t('block'):t('unblock'),action==='block',async()=>{
      try{
        await api('/admin/users/'+encodeURIComponent(id)+'/'+action,{method:'POST',body:{}});
        toast(action==='block'?t('userBlocked'):t('userUnblocked'));await loadAdmin();
      }catch(e){toast(e.message,'error');}
    });
}
async function adminToggleAdmin(id,makeAdmin){
  try{
    await api('/admin/users/'+encodeURIComponent(id)+'/admin',
      {method:'POST',body:{isAdmin:!!makeAdmin}});
    toast(t('adminUpdated'));await loadAdmin();
  }catch(e){toast(e.message,'error');}
}
function adminDeleteUser(id,name){
  confirmModal(t('deleteUser'),t('confirmDeleteUser')(name),t('deleteUser'),true,async()=>{
    try{
      await api('/admin/users/'+encodeURIComponent(id),{method:'DELETE'});
      toast(t('userDeleted'));await loadAdmin();
    }catch(e){toast(e.message,'error');}
  });
}
function adminDeleteKamyti(id,name){
  confirmModal(t('deleteKamyti'),t('confirmDeleteCommittee')(name),t('deleteConfirm'),true,async()=>{
    try{
      await api('/admin/kamytis/'+encodeURIComponent(id),{method:'DELETE'});
      toast(t('committeeDeleted'));await loadAdmin();
    }catch(e){toast(e.message,'error');}
  });
}
/* ---- Agreement (v14: in-app modal + real PDF download/share) ---- */
function agreementData(){
  const d=state.detail;const {k,members,cycles}=detailCalcs();
  const hostMember=members.find(m=>m.isHostMember);
  const hostName=k.hostName||(hostMember&&hostMember.name)||(isHost()&&state.user?state.user.name:'')||'—';
  const parts=members.filter(m=>m.status==='joined'||m.status==='manual');
  const turnRows=[];
  if(cycles.length){
    cycles.forEach(c=>turnRows.push({turn:c.cycleNo,name:c.turnName||'—',
      date:c.payoutDate||c.dueDate||'',
      shares:(members.find(m=>String(m.id)===String(c.turnMemberId))||{}).shares||''}));
  }else{
    (d.plannedTurns||[]).forEach(pt=>turnRows.push({turn:pt.drawNo,
      name:pt.memberName||(members.find(m=>String(m.id)===String(pt.memberId))||{}).name||'—',
      date:'',shares:(members.find(m=>String(m.id)===String(pt.memberId))||{}).shares||''}));
  }
  const lateAmt=num(k.lateFeeAmount);
  const rules=[t('rulePay'),
    lateAmt>0?t('ruleLateFee')(fmtMoney(lateAmt,k.currency),num(k.lateFeeGraceDays)):t('ruleNoLateFee'),
    t('rulePayout'),t('ruleSwap'),t('ruleRemoval'),t('ruleRecords')];
  return {k,hostName,parts,turnRows,rules,lateAmt};
}
function agreementHtml(){
  const {k,hostName,parts,turnRows,rules,lateAmt}=agreementData();
  return '<section class="agreement" dir="'+(state.lang==='ur'?'rtl':'ltr')+'">'+
  '<div class="agreement-head"><div class="agreement-logo">'+logoMark(52)+
  '<span>Kamyti<small>'+esc(t('tagline'))+'</small></span></div>'+
  '<div class="agreement-head-meta"><b>'+esc(t('agreementTitle'))+'</b>'+
  '<span>'+esc(t('generatedOn'))+' '+esc(fmtDate(todayISO(),true))+'</span></div></div>'+
  '<h1>'+esc(k.name)+'</h1>'+
  (k.committeeCode?'<p class="agreement-code">'+esc(t('committeeId'))+': '+esc(k.committeeCode)+'</p>':'')+
  '<p>'+esc(t('agreementIntro'))+'</p>'+
  '<table class="agreement-table"><tbody>'+
  '<tr><th>'+esc(t('hostBadge'))+'</th><td>'+esc(hostName)+'</td>'+
  '<th>'+esc(t('startDate'))+'</th><td>'+esc(fmtDate(k.startDate,true))+'</td></tr>'+
  '<tr><th>'+esc(t('amountPerShareMonthly'))+'</th><td>'+esc(fmtMoney(k.amount,k.currency))+'</td>'+
  '<th>'+esc(t('pot'))+'</th><td>'+esc(fmtMoney(k.pot,k.currency))+'</td></tr>'+
  '<tr><th>'+esc(t('collectionSettings'))+'</th><td>'+esc(settingsText(k))+'</td>'+
  '<th>'+esc(t('lateFee'))+'</th><td>'+esc(lateAmt>0
    ?fmtMoney(lateAmt,k.currency)+' · '+num(k.lateFeeGraceDays)+' '+t('lateFeeGrace')
    :t('lateFeeOff'))+'</td></tr>'+
  '<tr><th>'+esc(t('totalShares'))+'</th><td>'+esc(k.totalShares||parts.reduce((a,m)=>a+num(m.shares),0))+'</td>'+
  '<th>'+esc(t('status'))+'</th><td>'+esc(t(k.status))+'</td></tr>'+
  '</tbody></table>'+
  '<h2>'+esc(t('membersTab'))+'</h2>'+
  '<table class="agreement-table"><thead><tr><th>#</th><th>'+esc(t('member'))+'</th>'+
  '<th>'+esc(t('shares'))+'</th><th>'+esc(t('turn'))+'</th></tr></thead><tbody>'+
  parts.map((m,i)=>'<tr><td>'+(i+1)+'</td><td>'+esc(m.name)+
    (m.username?' (@'+esc(m.username)+')':'')+'</td><td>'+esc(m.shares)+'</td><td>'+
    esc((m.drawNumbers||[]).join(', ')||'—')+'</td></tr>').join('')+
  '</tbody></table>'+
  '<h2>'+esc(t('turnOrder'))+'</h2>'+
  '<table class="agreement-table"><thead><tr><th>'+esc(t('turn'))+'</th><th>'+esc(t('member'))+'</th>'+
  '<th>'+esc(t('shares'))+'</th><th>'+esc(t('turnDate'))+'</th></tr></thead><tbody>'+
  (turnRows.length?turnRows.map(r=>'<tr><td>'+esc(r.turn)+'</td><td>'+esc(r.name)+
    '</td><td>'+esc(r.shares)+'</td><td>'+esc(r.date?fmtDate(r.date,true):'—')+'</td></tr>').join('')
    :'<tr><td colspan="4">—</td></tr>')+
  '</tbody></table>'+
  '<h2>'+esc(t('agreementRules'))+'</h2><ol class="agreement-rules">'+
  rules.map(r=>'<li>'+esc(r)+'</li>').join('')+'</ol>'+
  '<h2>'+esc(t('agreementSignatures'))+'</h2>'+
  '<div class="agreement-sigs"><div class="agreement-sig"><span>'+esc(t('hostSignature'))+
  ' — '+esc(hostName)+'</span><i></i><small>'+esc(t('dateLabel'))+': ____________</small></div>'+
  parts.map(m=>'<div class="agreement-sig"><span>'+esc(t('memberSignature'))+
    ' — '+esc(m.name)+'</span><i></i><small>'+esc(t('dateLabel'))+': ____________</small></div>').join('')+
  '</div><p class="agreement-foot">'+esc(t('generatedBy'))+' · '+esc(fmtDate(todayISO(),true))+'</p></section>';
}
// Phone/PWA-safe: the agreement opens inside the app as a full sheet
// (window.print alone does nothing visible in an installed PWA).
function openAgreement(){
  if(!state.detail)return;
  openModal('<div class="sheet-head agreement-actions">'+
  '<b class="flex">'+icon('printer','sm')+esc(t('agreementPdf'))+'</b>'+
  '<span class="flex" style="gap:8px;flex-wrap:wrap;justify-content:flex-end">'+
  '<button class="btn btn-primary btn-sm" id="agreement-download" onclick="downloadAgreement()">'+icon('download','sm')+esc(t('downloadPdf'))+'</button>'+
  '<button class="btn btn-ghost btn-sm" id="agreement-share" onclick="shareAgreement()">'+icon('share','sm')+esc(t('shareBtn'))+'</button>'+
  '<button class="btn btn-ghost btn-sm" onclick="printAgreement()">'+icon('printer','sm')+esc(t('printBtn'))+'</button>'+
  '<button class="mini-btn icon-only" onclick="closeModal()" aria-label="'+esc(t('close'))+'">'+icon('x','sm')+'</button>'+
  '</span></div>'+agreementHtml(),'agreement',true);
}
function printAgreement(){
  if(!state.detail)return;
  let root=document.getElementById('agreement-root');
  if(!root){root=document.createElement('div');root.id='agreement-root';document.body.appendChild(root);}
  root.innerHTML=agreementHtml();
  document.body.classList.add('print-agreement');
  const cleanup=()=>{document.body.classList.remove('print-agreement');
    root.innerHTML='';window.removeEventListener('afterprint',cleanup);};
  window.addEventListener('afterprint',cleanup);
  setTimeout(()=>window.print(),60);
}
function agreementFileName(ext){
  const {k}=agreementData();
  const slug=String(k.name||'kamyti').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'')||'kamyti';
  return 'kamyti-agreement-'+slug+'.'+ext;
}
// Standalone HTML agreement (Urdu, or PDF fallback): opens/shares anywhere.
function agreementHtmlFile(){
  const css='.agreement{font-family:system-ui,sans-serif;color:#14201b;max-width:820px;margin:0 auto;padding:28px}'
  +'.agreement-head{display:flex;justify-content:space-between;gap:16px;background:#0b4f3a;color:#fff;border-radius:16px;padding:20px 22px;margin-bottom:22px}'
  +'.agreement-logo{font-size:26px;font-weight:800}.agreement-logo small{display:block;font-size:12px;opacity:.85}'
  +'.agreement-head-meta{text-align:end;font-size:13px}.agreement h1{font-size:30px;margin:0 0 4px}'
  +'.agreement h2{font-size:19px;margin:26px 0 10px;color:#0b4f3a}.agreement-code{font-weight:800;color:#92600a}'
  +'.agreement-table{width:100%;border-collapse:collapse;margin:12px 0;font-size:14px}'
  +'.agreement-table th,.agreement-table td{border:1px solid #d9e6de;padding:9px 11px;text-align:start}'
  +'.agreement-table thead th{background:#dff3e8;color:#0b4f3a}.agreement-table tbody th{background:#f6fbf8;color:#0b4f3a;width:18%}'
  +'.agreement-rules{line-height:1.55}.agreement-sigs{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:26px 30px}'
  +'.agreement-sig i{display:block;border-bottom:2px solid #9db8ab;height:44px}.agreement-foot{color:#5b6b62;font-size:12.5px}';
  const html='<!doctype html><html lang="'+state.lang+'" dir="'+(state.lang==='ur'?'rtl':'ltr')
    +'"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
    +'<title>'+esc(t('agreementTitle'))+'</title><style>'+css+'</style></head><body>'
    +agreementHtml().replace(/<svg[\s\S]*?<\/svg>/g,'')+'</body></html>';
  return new Blob([html],{type:'text/html;charset=utf-8'});
}
// Real text PDF via vendored jsPDF (MIT, jspdf.umd.min.js). English
// only: jsPDF core fonts have no Urdu glyphs, so Urdu uses the HTML
// file above instead of producing broken text.
async function agreementPdfBlob(){
  await loadScriptOnce('jspdf.umd.min.js?v=14');
  const JsPDF=(window.jspdf&&window.jspdf.jsPDF)||window.jsPDF;
  if(!JsPDF)throw new Error('jspdf unavailable');
  const {k,hostName,parts,turnRows,rules,lateAmt}=agreementData();
  const doc=new JsPDF({unit:'mm',format:'a4'});
  const W=210,M=16;let y=0;
  const need=(h)=>{if(y+h>282){doc.addPage();y=16;}};
  const text=(str,x,yy,size,bold,color)=>{
    doc.setFont('helvetica',bold?'bold':'normal');doc.setFontSize(size||11);
    doc.setTextColor(...(color||[20,32,27]));doc.text(String(str),x,yy);};
  const wrap=(str,x,width,size,bold,lh)=>{
    doc.setFont('helvetica',bold?'bold':'normal');doc.setFontSize(size||11);
    doc.setTextColor(20,32,27);
    const lines=doc.splitTextToSize(String(str),width);
    lines.forEach(line=>{need(lh||5.5);doc.text(line,x,y);y+=(lh||5.5);});
  };
  // Header band
  doc.setFillColor(11,79,58);doc.roundedRect(M,12,W-2*M,24,3,3,'F');
  text('Kamyti',M+6,24,20,true,[255,255,255]);
  text(t('tagline'),M+6,30.5,9,false,[210,235,222]);
  text(t('agreementTitle'),W-M-6,22,12,true,[255,255,255]);
  doc.setFont('helvetica','normal');doc.setFontSize(9);doc.setTextColor(210,235,222);
  doc.text(t('generatedOn')+' '+fmtDate(todayISO(),true),W-M-6,28,{align:'right'});
  doc.setFont('helvetica','bold');doc.setFontSize(12);doc.setTextColor(255,255,255);
  doc.text(t('agreementTitle'),W-M-6,22,{align:'right'});
  y=46;
  wrap(k.name,M,W-2*M,20,true,8);
  if(k.committeeCode){text(t('committeeId')+': '+k.committeeCode,M,y+1,11,true,[146,96,10]);y+=7;}
  wrap(t('agreementIntro'),M,W-2*M,11,false,5.5);y+=3;
  const rows=[
    [t('hostBadge'),hostName,t('startDate'),fmtDate(k.startDate,true)],
    [t('amountPerShareMonthly'),fmtMoney(k.amount,k.currency),t('pot'),fmtMoney(k.pot,k.currency)],
    [t('collectionSettings'),settingsText(k),t('lateFee'),
      lateAmt>0?fmtMoney(lateAmt,k.currency)+' · '+num(k.lateFeeGraceDays)+' '+t('lateFeeGrace'):t('lateFeeOff')],
    [t('totalShares'),String(k.totalShares||parts.reduce((a,m)=>a+num(m.shares),0)),t('status'),t(k.status)],
  ];
  const colW=[34,55,34,55];
  rows.forEach(r=>{
    const cells=r.map((c,i)=>doc.splitTextToSize(String(c),colW[i]-4));
    const h=Math.max(...cells.map(c=>c.length))*5+4;need(h);
    let x=M;
    cells.forEach((lines,i)=>{
      doc.setDrawColor(217,230,222);
      if(i%2===0){doc.setFillColor(246,251,248);doc.rect(x,y,colW[i],h,'FD');}
      else doc.rect(x,y,colW[i],h,'D');
      doc.setFont('helvetica',i%2===0?'bold':'normal');doc.setFontSize(10);
      doc.setTextColor(...(i%2===0?[11,79,58]:[20,32,27]));
      lines.forEach((line,j)=>doc.text(line,x+2,y+5.5+j*5));
      x+=colW[i];
    });
    y+=h;
  });
  const table=(title,head,body,widths)=>{
    y+=6;need(16);text(title,M,y,14,true,[11,79,58]);y+=4;
    const drawRow=(cells,header)=>{
      const wrapped=cells.map((c,i)=>doc.splitTextToSize(String(c),widths[i]-4));
      const h=Math.max(...wrapped.map(c=>c.length))*5+4;need(h);
      let x=M;
      wrapped.forEach((lines,i)=>{
        doc.setDrawColor(217,230,222);
        if(header){doc.setFillColor(223,243,232);doc.rect(x,y,widths[i],h,'FD');}
        else doc.rect(x,y,widths[i],h,'D');
        doc.setFont('helvetica',header?'bold':'normal');doc.setFontSize(10);
        doc.setTextColor(...(header?[11,79,58]:[20,32,27]));
        lines.forEach((line,j)=>doc.text(line,x+2,y+5.5+j*5));
        x+=widths[i];
      });
      y+=h;
    };
    drawRow(head,true);
    (body.length?body:[['—']]).forEach(r=>drawRow(r,false));
  };
  table(t('membersTab'),['#',t('member'),t('shares'),t('turn')],
    parts.map((m,i)=>[i+1,m.name+(m.username?' (@'+m.username+')':''),m.shares,
      (m.drawNumbers||[]).join(', ')||'—']),[12,86,30,50]);
  table(t('turnOrder'),[t('turn'),t('member'),t('shares'),t('turnDate')],
    turnRows.map(r=>[r.turn,r.name,r.shares,r.date?fmtDate(r.date,true):'—']),
    [20,78,30,50]);
  y+=6;need(14);text(t('agreementRules'),M,y,14,true,[11,79,58]);y+=6;
  rules.forEach((r,i)=>wrap((i+1)+'. '+r,M,W-2*M,11,false,5.5));
  y+=4;need(14);text(t('agreementSignatures'),M,y,14,true,[11,79,58]);y+=8;
  const sigs=[[t('hostSignature'),hostName]]
    .concat(parts.map(m=>[t('memberSignature'),m.name]));
  sigs.forEach(([label,name])=>{
    need(24);text(label+' — '+name,M,y,11,true);y+=12;
    doc.setDrawColor(157,184,171);doc.setLineWidth(0.5);doc.line(M,y,M+80,y);y+=6;
    text(t('dateLabel')+': ____________',M,y,10,false,[91,107,98]);y+=10;
  });
  need(10);text(t('generatedBy')+' · '+fmtDate(todayISO(),true),M,y,9,true,[91,107,98]);
  return doc.output('blob');
}
async function agreementFile(){
  if(state.lang==='ur'){
    return {blob:agreementHtmlFile(),name:agreementFileName('html'),urdu:true};
  }
  try{
    return {blob:await agreementPdfBlob(),name:agreementFileName('pdf'),urdu:false};
  }catch(e){
    return {blob:agreementHtmlFile(),name:agreementFileName('html'),urdu:false,fallback:true};
  }
}
function saveBlob(blob,name){
  const url=URL.createObjectURL(blob);
  const a=document.createElement('a');a.href=url;a.download=name;
  document.body.appendChild(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),4000);
}
async function downloadAgreement(){
  const btn=$('#agreement-download');btnBusy(btn,true);
  try{
    const f=await agreementFile();
    saveBlob(f.blob,f.name);
    toast(f.urdu?t('agreementUrduNote'):t('agreementDownloaded'));
  }catch(e){toast(t('agreementFailed'),'error');}
  btnBusy(btn,false);
}
async function shareAgreement(){
  const btn=$('#agreement-share');btnBusy(btn,true);
  try{
    const f=await agreementFile();
    const file=new File([f.blob],f.name,{type:f.blob.type});
    if(navigator.share&&navigator.canShare&&navigator.canShare({files:[file]})){
      await navigator.share({files:[file],title:t('agreementTitle')});
      toast(t('agreementShared'));
    }else if(navigator.share){
      await navigator.share({title:t('agreementTitle'),
        text:t('agreementTitle')+' — '+agreementData().k.name});
    }else{
      saveBlob(f.blob,f.name);
      toast(f.urdu?t('agreementUrduNote'):t('agreementDownloaded'));
    }
  }catch(e){
    if(!e||e.name!=='AbortError')toast(t('agreementFailed'),'error');
  }
  btnBusy(btn,false);
}

