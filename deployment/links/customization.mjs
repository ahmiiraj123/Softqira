const PALETTES=[['#385b8e','#14223a'],['#d6e6fc','#e8eef8'],['#457d6d','#122a2c'],['#b96d6f','#37223d'],['#464b55','#121318'],['#544a90','#35335b']];
const FONTS={system:'-apple-system,BlinkMacSystemFont,"Segoe UI",system-ui,sans-serif',rounded:'ui-rounded,"Arial Rounded MT Bold",system-ui,sans-serif',modern:'Arial,Helvetica,sans-serif',editorial:'Georgia,"Times New Roman",serif',mono:'ui-monospace,Menlo,monospace',classic:'Verdana,Arial,sans-serif'};
const ALIGN=['left','center','right'];
const BG=['gradient','solid','image'];
const PATTERNS=['none','dots','grid','diagonal','waves','rings','grain'];
const STRUCTURES=['classic','editorial','gallery','minimal','banner','creator'];
const AVATAR=['circle','rounded','square','squircle'];
function defaults(options={}){const theme=Number.isInteger(options.theme)&&PALETTES[options.theme]?options.theme:1;const p=PALETTES[theme],light=theme===1;return {version:1,structure:'classic',backgroundMode:'gradient',color1:p[0],color2:p[1],angle:145,image:'',imageBlur:0,pattern:'none',patternStrength:14,font:'system',textColor:light?'#24334b':'#ffffff',nameColor:light?'#24334b':'#ffffff',bioColor:light?'#52647b':'#ffffff',linksColor:light?'#24334b':'#ffffff',cardColor:'#ffffff',avatarShape:'circle',avatarSize:92,avatarAlign:'center',identityAlign:'center',bioAlign:'center',socialAlign:'center',linkAlign:'center',iconPlacement:'left',avatarOrder:1,nameOrder:2,handleOrder:3,bioOrder:4,socialOrder:5,linksOrder:6,columns:1,width:480,nameSize:29,bioSize:16,linkSize:16,weight:650,gap:12,padding:22,cardRadius:Number.isFinite(options.radius)?Math.max(0,Math.min(42,options.radius)):18,cardHeight:58,cardOpacity:Number.isFinite(options.opacity)?Math.max(0,Math.min(95,Math.round(options.opacity/1.7))):32,glassBlur:7,refraction:0,edgeBrightness:45,cardShadow:20};}
function numeric(v,d,min,max){return typeof v==='number'&&Number.isFinite(v)?Math.min(max,Math.max(min,Math.round(v))):d}
function choice(v,d,allowed){return allowed.includes(v)?v:d}
function col(v,d){return typeof v==='string'&&/^#[a-fA-F0-9]{6}$/.test(v)?v.toLowerCase():d}
function imageOK(v){if(typeof v!=='string'||v.length>180000||!/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(v))return false;try{const [type,base]=v.split(',');const b=Uint8Array.from(atob(base),c=>c.charCodeAt(0));const be=(i)=>(b[i]<<8)|b[i+1],be32=i=>((b[i]*16777216)+(b[i+1]<<16)+(b[i+2]<<8)+b[i+3]),le24=i=>b[i]+(b[i+1]<<8)+(b[i+2]<<16);let w=0,h=0;if(type.startsWith('data:image/png')){if(b.length<33||b[0]!==137||b[1]!==80||b[2]!==78||b[3]!==71||String.fromCharCode(...b.slice(12,16))!=='IHDR')return false;w=be32(16);h=be32(20)}else if(type.startsWith('data:image/jpeg')){if(b[0]!==255||b[1]!==216)return false;let i=2;while(i+8<b.length){if(b[i++]!==255)return false;while(b[i]===255)i++;const m=b[i++];if(m===0xda||m===0xd9)break;if(m>=0xc0&&m<=0xcf&&![0xc4,0xc8,0xcc].includes(m)){h=be(i+3);w=be(i+5);break}const len=be(i);if(len<2||i+len>b.length)return false;i+=len}}else{if(b.length<31||String.fromCharCode(...b.slice(0,4))!=='RIFF'||String.fromCharCode(...b.slice(8,12))!=='WEBP')return false;let m=String.fromCharCode(...b.slice(12,16));if(m==='VP8X'){w=1+le24(24);h=1+le24(27)}else if(m==='VP8L'&&b[20]===47){w=1+(b[21]|((b[22]&63)<<8));h=1+((b[22]>>6)|(b[23]<<2)|((b[24]&15)<<10))}else if(m==='VP8 '&&b[23]===157&&b[24]===1&&b[25]===42){w=(b[26]|(b[27]<<8))&16383;h=(b[28]|(b[29]<<8))&16383}}return Number.isInteger(w)&&Number.isInteger(h)&&w>0&&h>0&&w<=1600&&h<=1600&&w*h<=2560000}catch{return false}}
export function normalizeDesign(input,options={}){if(input==null)return null;if(typeof input!=='object'||Array.isArray(input))return null;const d=defaults(options);let x={...d};for(const k of ['color1','color2','textColor','nameColor','bioColor','linksColor','cardColor'])x[k]=col(input[k],d[k]);for(const k of ['avatarAlign','identityAlign','bioAlign','socialAlign','linkAlign'])x[k]=choice(input[k],d[k],ALIGN);for(const [k,a] of Object.entries({structure:STRUCTURES,backgroundMode:BG,pattern:PATTERNS,font:Object.keys(FONTS),avatarShape:AVATAR,iconPlacement:['left','right','hidden']}))x[k]=choice(input[k],d[k],a);const ranges={angle:[0,360],imageBlur:[0,30],patternStrength:[0,50],avatarSize:[48,160],avatarOrder:[1,6],nameOrder:[1,6],handleOrder:[1,6],bioOrder:[1,6],socialOrder:[1,6],linksOrder:[1,6],columns:[1,2],width:[300,720],nameSize:[18,48],bioSize:[12,24],linkSize:[12,24],weight:[400,800],gap:[5,32],padding:[12,45],cardRadius:[0,42],cardHeight:[44,92],cardOpacity:[0,95],glassBlur:[0,24],refraction:[0,100],edgeBrightness:[0,100],cardShadow:[0,70]};for(const [k,[min,max]] of Object.entries(ranges))x[k]=numeric(input[k],d[k],min,max);x.image=imageOK(input.image)?input.image:'';if(x.backgroundMode==='image'&&!x.image)x.backgroundMode='gradient';return x}
function alpha(hex,a){return `rgba(${parseInt(hex.slice(1,3),16)},${parseInt(hex.slice(3,5),16)},${parseInt(hex.slice(5,7),16)},${a})`}
function patternCSS(d){const ink=`rgba(255,255,255,${d.patternStrength/100})`;return {none:['none','auto'],dots:[`radial-gradient(${ink} 1px,transparent 1.6px)`,'18px 18px'],grid:[`linear-gradient(${ink} 1px,transparent 1px),linear-gradient(90deg,${ink} 1px,transparent 1px)`,'32px 32px'],diagonal:[`repeating-linear-gradient(45deg,${ink} 0 1px,transparent 1px 20px)`,'auto'],waves:[`radial-gradient(ellipse at 50% 100%,transparent 62%,${ink} 64% 66%,transparent 68%)`,'48px 23px'],rings:[`repeating-radial-gradient(circle at 25% 10%,transparent 0 24px,${ink} 26px 27px,transparent 28px 50px)`,'auto'],grain:[`radial-gradient(${ink} .5px,transparent 1px)`,'5px 7px']}[d.pattern]}
function gradient(d){return d.backgroundMode==='solid'?d.color1:`linear-gradient(${d.angle}deg,${d.color1},${d.color2})`}
function flexAlign(a){return a==='left'?'flex-start':a==='right'?'flex-end':'center'}
function avatarRadius(shape){return {circle:'50%',rounded:'23%',square:'3%',squircle:'33%'}[shape]}
// Layout presets are actual profile compositions, not visual filters.
export const structurePresets={
 classic:{avatarShape:'circle',avatarSize:90,avatarAlign:'center',identityAlign:'center',bioAlign:'center',socialAlign:'center',linkAlign:'center',columns:1,cardRadius:18,cardHeight:56,gap:12,cardOpacity:37,glassBlur:7,edgeBrightness:48,refraction:0},
 editorial:{avatarShape:'rounded',avatarSize:80,avatarAlign:'left',identityAlign:'left',bioAlign:'left',socialAlign:'left',linkAlign:'left',font:'editorial',nameSize:30,columns:1,cardRadius:10,cardHeight:58,gap:9,cardOpacity:45,glassBlur:4,edgeBrightness:34,refraction:0},
 gallery:{avatarShape:'squircle',avatarSize:87,avatarAlign:'center',identityAlign:'center',bioAlign:'center',socialAlign:'center',linkAlign:'center',font:'modern',columns:2,cardRadius:22,cardHeight:92,gap:12,cardOpacity:50,glassBlur:6,edgeBrightness:40,refraction:0},
 minimal:{avatarShape:'circle',avatarSize:58,avatarAlign:'center',identityAlign:'center',bioAlign:'center',socialAlign:'center',linkAlign:'left',font:'system',nameSize:23,columns:1,cardRadius:8,cardHeight:44,gap:4,cardOpacity:10,glassBlur:0,edgeBrightness:9,cardShadow:0,refraction:0},
 banner:{avatarShape:'circle',avatarSize:95,avatarAlign:'center',identityAlign:'center',bioAlign:'center',socialAlign:'center',linkAlign:'center',nameSize:32,columns:1,cardRadius:17,cardHeight:66,gap:13,cardOpacity:45,glassBlur:7,edgeBrightness:45,refraction:0},
 creator:{avatarShape:'rounded',avatarSize:78,avatarAlign:'right',identityAlign:'left',bioAlign:'left',socialAlign:'left',linkAlign:'left',font:'rounded',nameSize:31,columns:2,cardHeight:88,cardRadius:18,cardOpacity:43,glassBlur:5,edgeBrightness:44,refraction:0}
};
// Coordinated palettes keep the text readable over both the background and tinted cards.
export const themePalettes=[
 {name:'Midnight',colors:['#283c64','#111927'],text:'#ffffff',card:'#6382b0'},
 {name:'Pearl',colors:['#e8effb','#cfdeef'],text:'#20354f',card:'#ffffff'},
 {name:'Forest',colors:['#285c4b','#102f2d'],text:'#ffffff',card:'#51876e'},
 {name:'Rose',colors:['#76394e','#3d253d'],text:'#ffffff',card:'#bf7d91'},
 {name:'Sand',colors:['#f4e8d2','#e1c4aa'],text:'#493528',card:'#fffaf3'},
 {name:'Amethyst',colors:['#514474','#251e43'],text:'#ffffff',card:'#927bb4'},
 {name:'Ocean',colors:['#204d68','#143547'],text:'#ffffff',card:'#5d9bb5'},
 {name:'Sage',colors:['#e7efdf','#c4d6c3'],text:'#2b4436',card:'#f4fbef'},
 {name:'Graphite',colors:['#343b45','#171a21'],text:'#ffffff',card:'#78818d'}
];
export function applyThemePalette(d,p){return normalizeDesign({...d,backgroundMode:'gradient',color1:p.colors[0],color2:p.colors[1],textColor:p.text,nameColor:p.text,bioColor:p.text,linksColor:p.text,cardColor:p.card})}
export function smartTheme(current,random=Math.random){
 const d=normalizeDesign(current)||defaults();
 const pick=a=>a[Math.min(a.length-1,Math.max(0,Math.floor(random()*a.length)))];
 const p=pick(themePalettes.filter(x=>x.colors[0]!==d.color1||x.colors[1]!==d.color2));
 const structure=pick(STRUCTURES.filter(x=>x!==d.structure));
 const pattern=pick(['none','dots','grid','waves','diagonal','grain']);
 const light=p.text!=='#ffffff';
 return applyThemePalette({...defaults(),...structurePresets[structure],structure,font:pick(['system','rounded','modern','editorial']),angle:pick([135,180,90,225]),pattern,patternStrength:pattern==='none'?0:light?10:14,cardOpacity:light?55:30,edgeBrightness:light?35:48,refraction:0,image:d.image,imageBlur:d.imageBlur},p);
}
export function designCSS(input,{preview=false}={}){
const d=normalizeDesign(input);if(!d)return '';
const R=preview?'#preview.sq-custom-layout':'body.sq-custom-layout',M=preview?R:R+' > main',I=M+' > .sq-profile-identity';
const scope=(a,b)=>I+' > '+a+','+M+' > '+b;
const A=preview?scope('#preview-avatar','#preview-avatar'):scope('.avatar','.avatar'),N=preview?scope('#preview-name','#preview-name'):scope('h1','h1'),H=preview?scope('#preview-handle','#preview-handle'):scope('.handle','.handle'),B=preview?scope('#preview-bio','#preview-bio'):scope('p','p'),S=I+' > .socials,'+M+' > .socials',L=preview?M+' > #preview-links':M+' > nav[aria-label="Profile links"]',C=preview?L+' > .preview-link':L+' a';
const avatarSel=preview?I+' > #preview-avatar':I+' > .avatar',nameSel=preview?I+' > #preview-name':I+' > h1',handleSel=preview?I+' > #preview-handle':I+' > .handle',bioSel=preview?I+' > #preview-bio':I+' > p';
let [pat,patSize]=patternCSS(d);let bg=gradient(d);if(d.backgroundMode==='image')bg=`url("${d.image}") center/cover no-repeat`;const background=`${pat==='none'?'':pat+', '}${bg}`;const unit=preview?.78:1,avatar=d.avatarSize*unit,cardPad=preview?14:19,bodyPad=preview?Math.max(9,d.padding*.55):d.padding,cardGap=preview?Math.max(7,d.gap*.65):d.gap,linkIconOrder=d.iconPlacement==='right'?3:0,isMinimal=d.structure==='minimal';
const panelFill=alpha(d.cardColor,Math.max(.06,d.cardOpacity/170));
const layout=`
${I}{box-sizing:border-box;isolation:isolate;display:flex;flex-direction:column;align-items:stretch;position:relative;overflow:hidden;min-width:0;width:100%;order:${d.linksOrder<=Math.min(d.avatarOrder,d.nameOrder,d.handleOrder,d.bioOrder,d.socialOrder)?2:1};padding:${cardPad}px;gap:0;border-radius:${isMinimal?8:Math.max(16,d.cardRadius+5)}px;background:${isMinimal?'transparent':panelFill};border:1px solid ${isMinimal?'transparent':'rgba(255,255,255,.36)'};box-shadow:${isMinimal?'none':'0 5px 18px rgba(15,35,56,.08),inset 0 1px 0 rgba(255,255,255,.25)'};margin:0 0 ${cardGap+5}px;}
${I} > *{position:relative;min-width:0}
${A}{order:${d.avatarOrder};width:${avatar}px!important;height:${avatar}px!important;display:grid;place-items:center;align-self:${flexAlign(d.avatarAlign)};border-radius:${avatarRadius(d.avatarShape)}!important;overflow:hidden;margin:4px 0 9px!important;flex-shrink:0}
:is(${A}) img{border-radius:inherit!important;width:100%;height:100%;object-fit:cover;object-position:center}
${N}{order:${d.nameOrder};font-size:${d.nameSize*unit}px!important;text-align:${d.identityAlign};color:${d.nameColor}!important;font-weight:${d.weight};line-height:1.2;letter-spacing:-.025em;overflow-wrap:anywhere;min-width:0;margin:1px 0 3px!important}
${H}{order:${d.handleOrder};text-align:${d.identityAlign};color:${d.textColor}!important;font-size:${preview?11:13}px!important;opacity:.8;overflow-wrap:anywhere;margin:0!important}
${B}{order:${d.bioOrder};text-align:${d.bioAlign};color:${d.bioColor}!important;font-size:${d.bioSize*unit}px!important;white-space:pre-wrap;overflow-wrap:anywhere;margin:${preview?9:12}px 0 1px!important;line-height:1.45}
${S}{order:${d.socialOrder};display:flex;flex-wrap:wrap;justify-content:${flexAlign(d.socialAlign)}!important;margin:9px 0 0!important;gap:${preview?10:16}px}.sq-profile-identity .socials:empty{display:none!important}
${L}{order:${d.linksOrder<=Math.min(d.avatarOrder,d.nameOrder,d.handleOrder,d.bioOrder,d.socialOrder)?1:2};display:grid!important;grid-template-columns:repeat(${d.columns},minmax(0,1fr))!important;gap:${cardGap}px!important;width:100%;min-width:0;align-content:start}
${L}>.public-link-row{min-width:0;width:100%;display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:stretch;gap:5px;position:relative}
${L}>.public-link-row>a{min-width:0;width:100%}
${L}>.public-link-row>.share-more{align-self:stretch;min-width:32px;flex:none;padding:4px}
${C}{box-sizing:border-box!important;display:flex;align-items:center;gap:${preview?6:9}px!important;min-height:${d.cardHeight*unit}px!important;min-width:0;padding:${preview?'7px 8px':'10px 12px'}!important;overflow:hidden;text-decoration:none!important;font-family:${FONTS[d.font]};font-size:${Math.min(d.linkSize*unit,preview?17:24)}px!important;font-weight:${d.weight};color:${d.linksColor}!important;background:${alpha(d.cardColor,d.cardOpacity/100)}!important;border-radius:${d.cardRadius*unit}px!important;border:1px solid rgba(255,255,255,${.10+d.edgeBrightness/155})!important;box-shadow:inset 0 1px 1px rgba(255,255,255,${d.edgeBrightness/170}),0 4px 12px rgba(14,25,45,${d.cardShadow/1000})!important;backdrop-filter:blur(${d.glassBlur}px);-webkit-backdrop-filter:blur(${d.glassBlur}px);margin:0!important;text-align:${d.linkAlign};line-height:1.35}
${C}>span:nth-child(1){order:${linkIconOrder};${d.iconPlacement==='hidden'?'display:none!important;':''}flex-shrink:0;min-width:0;display:grid;place-items:center}
${C}>span:nth-child(1) img{max-width:100%;height:auto}
${C}>span:nth-child(2){flex:1;text-align:${d.linkAlign};min-width:0;overflow-wrap:anywhere}
${C}>span:nth-child(3){order:4;flex-shrink:0;${d.iconPlacement==='right'?'display:none;':''}}
${M}>.public-actions,${M}>.sq-community-public{order:0;flex-shrink:0}
${M}>footer,${M}>.sq-public-footer,${M}>.small{order:20;color:${d.textColor};text-align:center}
${M}>.small{margin-top:auto;padding-top:16px}
`;
let variant='';
if(d.structure==='editorial'||d.structure==='creator'){
const left=d.avatarAlign!=='right',first=left?'1':'2',second=left?'2':'1';
variant=`${I}{display:grid;grid-template-columns:${left?'auto minmax(0,1fr)':'minmax(0,1fr) auto'};grid-template-rows:auto auto auto auto;column-gap:${preview?10:15}px;row-gap:0;align-content:start;align-items:center;}
${avatarSel}{grid-column:${first};grid-row:1/3;align-self:center;justify-self:${flexAlign(d.avatarAlign)};margin:0!important}
${nameSel}{grid-column:${second};grid-row:1;align-self:end;}
${handleSel}{grid-column:${second};grid-row:2;align-self:start}
${bioSel}{grid-column:1/-1;grid-row:3}
${I}>.socials{grid-column:1/-1;grid-row:4}`;
if(d.structure==='creator')variant+=`${I}{border-left:3px solid ${alpha(d.nameColor,.55)};padding-top:${cardPad+3}px;padding-bottom:${cardPad+3}px}${L}>:first-child{grid-column:1/-1}${L}>:first-child a,${L}>.preview-link:first-child{min-height:${d.cardHeight*unit+13}px!important;background:${alpha(d.cardColor,Math.min(.83,d.cardOpacity/100+.17))}!important;font-size:${Math.min(22,d.linkSize*unit+2)}px!important}
${L}>.public-link-row:not(:first-child){display:block}
${L}>.public-link-row:not(:first-child)>a,${L}>.preview-link:not(:first-child){flex-direction:column;justify-content:center;gap:6px!important;text-align:center;padding:12px 7px!important;min-height:${Math.max(70,d.cardHeight*unit)}px!important}
${L}>.public-link-row:not(:first-child)>a>span:nth-child(1),${L}>.preview-link:not(:first-child)>span:nth-child(1){order:0}
${L}>.public-link-row:not(:first-child)>a>span:nth-child(2),${L}>.preview-link:not(:first-child)>span:nth-child(2){flex:0;text-align:center;overflow-wrap:break-word}
${L}>.public-link-row:not(:first-child)>a>span:nth-child(3){display:none}
${L}>.public-link-row:not(:first-child)>.share-more{position:absolute;right:3px;top:3px;width:28px!important;height:28px!important;min-width:28px!important;min-height:28px!important;border-radius:9px;z-index:1;padding:3px}`;
}
if(d.structure==='gallery')variant=`${I}{padding:${cardPad+5}px ${cardPad}px;border-radius:24px}
${C}{flex-direction:column;justify-content:center;gap:7px!important;text-align:center;min-height:${Math.max(76,d.cardHeight*unit)}px!important;padding:${preview?'10px 6px':'15px 7px'}!important}
${C}>span:nth-child(1){order:0;min-height:${preview?24:30}px}${C}>span:nth-child(2){flex:0;text-align:${d.linkAlign}}${C}>span:nth-child(3){display:none}
${L}>.public-link-row{display:block}${L}>.public-link-row>.share-more{position:absolute;right:3px;top:3px;width:28px!important;height:28px!important;min-width:28px!important;min-height:28px!important;border-radius:9px;z-index:1;padding:3px}
`;
if(d.structure==='minimal')variant=`${I}{border:none;background:transparent;box-shadow:none;padding:5px ${cardPad}px;margin-bottom:6px}
${C}{background:${alpha(d.cardColor,d.cardOpacity/100)}!important;border-width:0 0 1px!important;border-radius:${d.cardRadius}px!important;box-shadow:none!important;backdrop-filter:none;-webkit-backdrop-filter:none}
`;
if(d.structure==='banner')variant=`${I}{padding-top:${Math.round(70*unit)}px;overflow:hidden}
${I}:before{content:"";position:absolute;inset:0 0 auto;height:${Math.round(118*unit)}px;background:linear-gradient(${d.angle}deg,${alpha(d.color1,.92)},${alpha(d.color2,.68)});z-index:0;border-radius:0;border-bottom:1px solid rgba(255,255,255,.5);pointer-events:none}
${avatarSel}{border:3px solid ${alpha(d.cardColor,.9)}!important;box-shadow:0 3px 12px rgba(0,0,0,.18);z-index:1;}
`;
return `${R}{position:relative!important;isolation:isolate;overflow:${preview?'hidden':'visible'};background:${background}!important;background-size:${pat==='none'?(d.backgroundMode==='image'?'cover':'auto'):patSize+', '+(d.backgroundMode==='image'?'cover':'auto')};background-attachment:${preview?'scroll':'fixed'};font-family:${FONTS[d.font]}!important;color:${d.textColor}!important;}
${R}>.sq-wallpaper{position:${preview?'absolute':'fixed'};inset:0;width:100%;height:${preview?'100%':'100dvh'};z-index:-1;pointer-events:none;display:block;border-radius:inherit}
${M}{display:flex!important;flex-direction:column;align-items:stretch;min-width:0;gap:0;padding:${preview?14:22}px ${bodyPad}px ${preview?16:22}px!important;${preview?'':'width:min(100%, '+d.width+'px)!important;min-height:100svh;box-sizing:border-box;'} }
${layout}${variant}
@media(max-width:360px){${C}{font-size:${Math.min(14,d.linkSize)}px!important;gap:5px!important;padding:8px 6px!important}${C} svg{width:17px;height:17px}}
@media(prefers-reduced-transparency:reduce){${C}{backdrop-filter:none;-webkit-backdrop-filter:none;background:${alpha(d.cardColor,Math.max(.88,d.cardOpacity/100))}!important}}
`;
}
const escAttr=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function designAttributes(input){const d=normalizeDesign(input);return d?'data-custom-design="'+escAttr(JSON.stringify(d))+'"':''}
export function designClass(input){return normalizeDesign(input)?'sq-custom-layout':''}
export function designDefaults(options={}){return defaults(options)}
export const sharedDesignSource=[`const PALETTES=${JSON.stringify(PALETTES)},FONTS=${JSON.stringify(FONTS)},ALIGN=${JSON.stringify(ALIGN)},BG=${JSON.stringify(BG)},PATTERNS=${JSON.stringify(PATTERNS)},STRUCTURES=${JSON.stringify(STRUCTURES)},AVATAR=${JSON.stringify(AVATAR)},structurePresets=${JSON.stringify(structurePresets)},themePalettes=${JSON.stringify(themePalettes)};`,...([defaults,numeric,choice,col,imageOK,normalizeDesign,alpha,patternCSS,gradient,flexAlign,avatarRadius,applyThemePalette,smartTheme,designCSS].map(f=>f.toString()))].join('\n');
