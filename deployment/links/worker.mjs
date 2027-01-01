import {injectDiscovery,discoveryClient,discoveryCSS,discoveryEndpoint} from './product-discovery.mjs';
import {homeTitle,homeDescription,homeStructuredData,homeGuides,seoHTML,sitemap} from "./seo.mjs";
import {ogMetadata,ogVersion,ogURL,renderOG} from "./og-card.mjs";
import {normalizeDesign,designCSS,designAttributes,designClass} from "./customization.mjs";
import {customizationClient} from "./customization-client.mjs";
import {communityRoute,communityGuestRoute,communityMessagingEnabled,communityPublicHTML,communityDashboardHTML,communityCSS,cleanup} from "./community.mjs";
import {communityClient} from "./community-client.mjs";
import {thumbnailHTML,shareButton,publicFooterHTML,publicDialogsHTML,publicExtrasCSS,shouldCount,qrResponse,privacyHTML} from "./public-extras.mjs";
import {publicClient} from "./public-client.mjs";
import {icons} from "./icons.mjs";
import {client} from "./client-source.mjs";
// ui.mjs
var title = homeTitle;
var desc = homeDescription;
var login = "https://accounts.softqira.com/login?return=links";
var head = (dashboard = false) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${dashboard ? "Dashboard \xB7 Softqira Links" : title}</title><meta name="description" content="${desc}"><meta name="robots" content="${dashboard ? "noindex,nofollow" : "index,follow"}"><link rel="canonical" href="https://links.softqira.com/${dashboard ? "dashboard" : ""}"><meta property="og:site_name" content="Softqira Links"><meta property="og:title" content="${title}"><meta property="og:description" content="${desc}"><meta property="og:url" content="https://links.softqira.com/"><meta property="og:type" content="website"><meta property="og:image" content="https://accounts.softqira.com/brand-logo.png"><meta name="twitter:card" content="summary"><meta name="twitter:title" content="${title}"><meta name="twitter:description" content="${desc}"><meta name="twitter:image" content="https://accounts.softqira.com/brand-logo.png">${dashboard?"":homeStructuredData()}<link rel="icon" href="https://accounts.softqira.com/brand-favicon.png"><link rel="stylesheet" href="/style.css"><script src="/app.js" defer><\/script></head>`;
var brand = '<a href="/" class="brand"><img src="https://accounts.softqira.com/brand-wordmark.png" alt="Softqira"><span>Links</span></a>';
var homeHTML = head() + `<body data-page="home"><header class="glass top">${brand}<nav><a href="#features">Features</a><a href="/learn/index">Guides</a><a href="https://www.softqira.com/">Softqira</a></nav><a class="button primary" href="${login}">Sign in</a></header><main class="home"><section class="hero"><div class="hero-copy"><h1>Everything you share.<br><em>One link.</em></h1><p>Build a beautiful link-in-bio page for your business, content and social profiles. One Softqira account, one place for your audience to find you.</p><a class="button primary large" href="${login}">Create your page <span aria-hidden="true">\u2197</span></a><p class="subtle small">Free to start. No separate account needed.</p></div><div class="hero-art" aria-hidden="true"><div class="mock glass"><div class="mock-top"><span></span><span></span><span></span></div><div class="mock-avatar">S</div><div class="mock-line wide"></div><div class="mock-line"></div><div class="mock-button"><span>\u2197</span><i></i></div><div class="mock-button"><span>\u25CE</span><i></i></div><div class="mock-button"><span>\u2709</span><i></i></div><div class="mock-footer">Softqira Links</div></div><div class="floating glass">\u2197 <span>Share anywhere</span></div></div></section><section id="features" class="features"><h2>Make your online presence simpler.</h2><div class="grid"><article class="glass feature"><div class="feature-icon">\u2197</div><h3>All your links</h3><p>Bring websites, social profiles, contact details and more together.</p></article><article class="glass feature"><div class="feature-icon">\u25C8</div><h3>Make it yours</h3><p>Choose a theme, add your bio and design a page that feels like you.</p></article><article class="glass feature"><div class="feature-icon">\u25A5</div><h3>Track engagement</h3><p>See how many people visit your page and click your links.</p></article></div></section><section class="glass cta"><h2>Your next connection starts here.</h2><a class="button primary" href="${login}">Get started</a></section>${homeGuides()}</main><footer><span>\xA9 Softqira</span><a href="https://www.softqira.com/">Softqira platform</a></footer></body></html>`;
var dashboardHTML = head(true) + `<body data-page="dashboard"><header class="glass top">${brand}<nav><a href="https://www.softqira.com/">Softqira</a><a href="/dashboard/settings">My account</a></nav><a class="button secondary" href="https://accounts.softqira.com/logout?return=links">Sign out</a></header><main class="dash"><section id="loading" class="glass status-card" role="status">Checking your Softqira account\u2026</section><div id="dashboard" hidden><div class="dashboard-heading"><div><h1>Your Links</h1><p id="welcome">Manage your link-in-bio page.</p></div><button class="button primary" id="publish">Publish page</button></div><div id="notice" role="status"></div><div class="dash-grid"><section class="editor"><article class="glass panel"><div class="account-row"><div id="avatar" class="avatar">S</div><div><h2 id="name"></h2><p id="handle"></p><p id="email" class="small"></p></div><span class="small">Shared account</span></div><div class="account-note">Manage your shared Softqira account here. A saved name or profile photo applies to all connected Softqira apps. Your username and email stay private and require the central verified account flow to change.</div><label>Account name<input id="account-name" maxlength="50" autocomplete="name"></label><label>Account profile photo<input id="account-photo" type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif"></label><div class="section-head"><button type="button" class="button secondary compact" id="account-remove-photo">Remove photo</button><button type="button" class="button primary compact" id="account-save">Save Softqira account</button></div><p class="small" id="account-save-status" role="status"></p><section hidden id="phone-profile-notice" class="phone-profile-notice" aria-live="polite"><strong id="phone-profile-title">Verify your number</strong><p id="phone-profile-number"></p><p id="phone-profile-copy">Your account is active. Verify your phone number using WhatsApp whenever you are ready.</p><button type="button" class="button secondary compact" id="phone-profile-send">Send verification code</button><div hidden id="phone-profile-code"><label>WhatsApp code<input id="phone-profile-otp" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="6-digit code"></label><button type="button" class="button primary compact" id="phone-profile-verify">Verify number</button></div><p id="phone-profile-status" role="status"></p></section><label>Links bio<textarea id="bio" maxlength="160" placeholder="Tell people a little about yourself"></textarea></label></article><article class="glass panel"><div class="section-head"><h2>Links</h2><button id="add" class="button primary compact">+ Add link</button></div><div id="links"></div></article><article class="glass panel"><h2>Appearance</h2><div hidden><label>Theme<select id="theme"><option value="0">Midnight blue</option><option value="1">Softqira light</option><option value="2">Forest</option><option value="3">Rose</option><option value="4">Graphite</option><option value="5">Violet</option></select></label><label>Button corner radius<input id="radius" type="range" min="0" max="30"></label><label>Button glass opacity<input id="opacity" type="range" min="0" max="85"></label></div></article></section><aside class="preview-side"><article class="glass panel"><div class="section-head"><h2>Live preview</h2><span class="small" id="published-status">Not published</span></div><div class="preview-fit"><div id="preview" class="preview"><section class="sq-profile-identity" aria-label="Profile preview"><div id="preview-avatar" class="avatar">S</div><h3 id="preview-name"></h3><p id="preview-handle"></p><p id="preview-bio"></p></section><div id="preview-links"></div><span class="small">Softqira Links</span></div></div><div class="action-row"><button class="button secondary" id="copy">Copy URL</button><button type="button" class="button secondary" id="expand-preview" hidden>Full preview</button><a class="button secondary" id="view" target="_blank" rel="noopener" hidden>View page \u2197</a></div><button class="text-button" id="unpublish" hidden>Unpublish page</button></article><article class="glass panel"><h2>Analytics</h2><p class="small">Web link redirects are counted. Phone, SMS and email open directly.</p><div class="stats"><div><strong id="views">0</strong><span>Page views</span></div><div><strong id="clicks">0</strong><span>Link clicks</span></div></div></article></aside></div></div></main><footer><span>\xA9 Softqira</span><a href="/dashboard/settings">Manage my account</a></footer></body></html>`;
const dashPages=["links","appearance","analytics","inbox","settings"];
function dashboardPage(page){
 const labels={links:"My links",appearance:"Appearance",analytics:"Analytics",inbox:"Community",settings:"Settings"};
 const nav='<nav class="glass dashboard-nav" aria-label="Dashboard">'+dashPages.map(id=>'<a data-dashboard-nav href="/dashboard/'+id+'" '+(id===page?'aria-current="page"':'')+'>'+labels[id]+'</a>').join('')+'</nav>';
 const dialog='<dialog id="link-dialog" class="glass link-dialog"><div class="section-head"><h2 id="dialog-title">Add link</h2><button class="button secondary compact" id="link-cancel" type="button" aria-label="Close">×</button></div><label>Link title<input id="link-title" maxlength="100"></label><label>Link type</label><details class="types-menu" id="types-menu"><summary id="type-caption">Website / URL</summary><div id="type-options" class="type-options"></div></details><select id="link-type" hidden aria-hidden="true"></select><label><span id="destination-label">Destination</span><input id="link-value" maxlength="2048"></label><label>Custom thumbnail (optional)<input type="file" id="link-thumbnail" accept="image/jpeg,image/png,image/webp,image/heic,image/heif"></label><div class="thumbnail-row"><img id="link-thumbnail-preview" width="58" height="58" alt="Custom thumbnail" hidden><button type="button" class="button secondary compact" id="remove-thumbnail">Remove thumbnail</button></div><div class="section-head"><strong>Choose icon</strong><span id="chosen-icon" class="link-glyph"></span></div><input id="icon-search" placeholder="Search 200+ icons (e.g. camera, WhatsApp)" aria-label="Search icons"><div id="icon-grid" class="icon-grid" role="group" aria-label="Available icons"></div><p id="link-error" role="alert"></p><button class="button primary" type="button" id="link-confirm">Save link</button></dialog>';
 return dashboardHTML
 .replace('<script src="/app.js" defer><\/script>','<script src="/customization.js" defer></script><script src="/community.js" defer></script><script src="/app.js" defer></script>')
 .replace('<body data-page="dashboard">','<body data-page="dashboard" data-section="'+page+'">')
 .replace('<div id="notice" role="status"></div>','<div class="save-row"><span id="save-status" role="status">Loading…</span><button id="retry-save" class="button secondary compact">Retry save</button></div>'+nav+'<div id="notice" role="status"></div>')
 .replace('<article class="glass panel"><div class="account-row">','<article class="glass panel section-settings"><div class="account-row">')
 .replace('<article class="glass panel"><div class="section-head"><h2>Links</h2>','<article class="glass panel section-links"><div class="section-head"><h2>Links</h2>')
 .replace('<article class="glass panel"><h2>Appearance</h2>',(page==="inbox"?communityDashboardHTML():"")+'<article class="glass panel section-appearance"><h2>Appearance</h2><div id="design-studio"></div>')
 .replace('<article class="glass panel"><h2>Analytics</h2>','<article class="glass panel section-analytics"><h2>Analytics</h2>')
 .replace('</body>',dialog+'<dialog id="full-preview-dialog" class="glass link-dialog full-preview-dialog" aria-label="Full draft preview"><div class="section-head"><h2>Full draft preview</h2><button id="close-full-preview" class="button secondary compact" type="button" aria-label="Close preview">×</button></div><div id="full-preview-content"></div></dialog></body>');
}
var css = String.raw`
*{box-sizing:border-box}html{scroll-behavior:smooth}body{margin:0;min-height:100svh;font:15px/1.55 -apple-system,BlinkMacSystemFont,"Segoe UI",system-ui,sans-serif;color:#182c48;background:radial-gradient(ellipse at 18% 0%,#d0e8fc 0,transparent 46%),radial-gradient(ellipse at 90% 45%,#e1e5f8 0,transparent 43%),linear-gradient(150deg,#f7faff,#e8f1f9 65%,#f1f5fb);background-attachment:fixed}a{color:inherit;text-decoration:none}button,input,select,textarea{font:inherit}button,a.button{cursor:pointer}button:disabled{opacity:.55;cursor:wait}[hidden]{display:none!important}.glass{background:linear-gradient(140deg,rgba(255,255,255,.77),rgba(255,255,255,.34));border:1px solid rgba(255,255,255,.93);box-shadow:0 8px 24px #53729b15,inset 0 1px 0 #fff,inset 0 -1px 1px #aac4df32;backdrop-filter:blur(18px) saturate(135%);border-radius:25px}.top{width:min(1100px,calc(100% - 32px));margin:16px auto;min-height:66px;display:flex;align-items:center;justify-content:space-between;padding:12px 19px;gap:15px;position:relative;z-index:4}.brand{display:flex;align-items:center;gap:9px;font-size:16px;font-weight:650}.brand img{width:112px;max-height:35px;object-fit:contain}.brand span{border-left:1px solid #a4b7cc;padding-left:10px}.top nav{display:flex;gap:24px;font-size:13px;font-weight:650;color:#4e617d}.button{border:1px solid #ffffffaf;display:inline-flex;align-items:center;justify-content:center;gap:12px;border-radius:100px;padding:11px 19px;font-weight:700;min-height:44px;white-space:nowrap;transition:transform .2s,box-shadow .2s;color:#213751}.button:active{transform:scale(.96)}.primary{background:linear-gradient(145deg,#5394dc,#3565ad);box-shadow:inset 0 1px 1px #ffffff80,0 5px 13px #3d6fa841;color:white}.secondary{background:#ffffff89;box-shadow:inset 0 1px 1px #fff,0 3px 8px #6583a217}.large{font-size:16px;padding:15px 24px}.compact{padding:8px 13px;font-size:13px;min-height:36px}.home,.dash{width:min(1100px,calc(100% - 40px));margin:auto}.hero{min-height:475px;display:grid;grid-template-columns:1.1fr .9fr;align-items:center;gap:30px; padding:55px 12px}.hero h1{font-size:clamp(44px,6vw,74px);line-height:1.03;letter-spacing:-.055em;margin:0 0 24px;font-weight:760}.hero h1 em{font-style:normal;color:#3979bd}.hero p{font-size:18px;color:#51647e;max-width:520px;margin:0 0 25px}.hero p.small{font-size:12px;margin-top:12px}.hero-art{min-height:370px;display:grid;place-items:center;position:relative}.mock{width:250px;min-height:358px;border-radius:36px;padding:16px 18px 25px;transform:rotate(5deg);box-shadow:0 25px 65px #547eae26,inset 0 1px 2px white;text-align:center}.mock-top{display:flex;gap:4px;margin-bottom:20px}.mock-top span{width:6px;height:6px;background:#aec5df;border-radius:50%}.mock-avatar,.avatar{display:grid;place-items:center;border-radius:50%;background:linear-gradient(135deg,#e0f0ff,#8fb5df);color:#214a7d;font-weight:750;overflow:hidden}.mock-avatar{width:70px;height:70px;font-size:32px;margin:0 auto 15px}.mock-line{width:52%;height:8px;margin:8px auto;border-radius:9px;background:#9cb4d1}.mock-line.wide{width:72%;height:12px;background:#456c9b}.mock-button{display:flex;align-items:center;gap:14px;padding:11px 15px;border-radius:16px;background:#ffffff7d;border:1px solid white;margin:15px 0;color:#5279ad}.mock-button i{width:70%;height:7px;border-radius:5px;background:#b2c5dc}.mock-footer{margin-top:19px;font-size:11px;color:#68809d}.floating{position:absolute;left:1%;bottom:30px;padding:14px 18px;display:flex;gap:12px;align-items:center;color:#3979bd;font-weight:700}.floating span{color:#284365;font-size:13px}.features h2,.cta h2{font-size:30px;letter-spacing:-.045em;margin:0 0 22px}.grid{display:grid;grid-template-columns:repeat(3,1fr);gap:16px}.feature{padding:23px}.feature-icon{display:grid;place-items:center;width:42px;height:42px;background:#d9eaff;border:1px solid white;border-radius:15px;font-size:25px;color:#3a77b9}.feature h3{margin:12px 0 5px}.feature p,.subtle{color:#61738c}.feature p{margin:0}.cta{display:flex;align-items:center;justify-content:space-between;gap:15px;padding:30px;margin:32px 0}.cta h2{margin:0}.small{font-size:12px;color:#61738c}footer{width:min(1100px,calc(100% - 40px));margin:28px auto;display:flex;justify-content:space-between;gap:10px;color:#687e98;font-size:12px}.dash{padding:16px 0 25px}.dashboard-heading{display:flex;align-items:center;justify-content:space-between;gap:12px;margin:12px 0 20px}.dashboard-heading h1{font-size:36px;letter-spacing:-.045em;line-height:1.1;margin:0}.dashboard-heading p{margin:6px 0 0;color:#5c718b}.dash-grid{display:grid;grid-template-columns:1fr 365px;gap:18px;align-items:start}.editor,.preview-side{display:grid;gap:16px}.panel{padding:20px}.panel h2{font-size:18px;margin:0 0 13px;letter-spacing:-.025em}.account-row{display:flex;gap:12px;align-items:center}.account-row .button{margin-left:auto}.account-row h2,.account-row p{margin:0}.avatar{width:64px;height:64px;flex:none;font-size:25px}.avatar img{width:100%;height:100%;object-fit:cover}.account-note{font-size:12px;color:#61738c;margin:14px 0}label{display:grid;gap:6px;font-size:13px;font-weight:650;margin:12px 0}input:not([type=range]),select,textarea{width:100%;background:#ffffffa0;border:1px solid #fff;border-radius:13px;padding:11px 13px;color:#1c3553;box-shadow:inset 0 1px 3px #5b7c9c13;min-height:44px;outline-offset:3px}textarea{resize:vertical;min-height:90px}.section-head{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:12px}.section-head h2{margin:0}.link-entry{padding:12px;border:1px solid #ffffff;border-radius:17px;background:#ffffff55;margin:10px 0}.link-entry input{margin:5px 0}.entry-actions{display:flex;align-items:center;justify-content:space-between;gap:7px;margin-top:7px}.entry-actions label{display:flex;align-items:center;margin:0}.entry-actions input{width:18px;min-height:0}.text-button{border:0;background:none;color:#9b3851;padding:10px;cursor:pointer}.preview{padding:26px 15px;text-align:center;border-radius:25px;min-height:350px;overflow-wrap:anywhere}.preview .avatar{margin:0 auto 12px}.preview h3{margin:0;font-size:21px}.preview p{margin:5px 0 13px;font-size:13px}.preview .preview-link{margin:8px 0;padding:11px;border:1px solid #ffffff65;font-weight:650}.preview .small{display:block;margin-top:20px;color:inherit;opacity:.7}.action-row{display:flex;gap:7px;margin-top:12px}.action-row>*{flex:1}.stats{display:grid;grid-template-columns:1fr 1fr;gap:12px}.stats>div{background:#ffffff60;border-radius:14px;padding:13px;display:grid}.stats strong{font-size:27px}.stats span{font-size:12px;color:#637a95}.status-card{padding:25px;text-align:center}.empty{padding:23px 8px;text-align:center;color:#637a95;font-size:14px}#notice:not(:empty){padding:10px 15px;margin:0 0 15px;border-radius:14px;background:#fff9;border:1px solid white}.button:focus-visible,a:focus-visible,input:focus-visible,select:focus-visible,textarea:focus-visible{outline:2px solid #3979bd;outline-offset:3px}@media(max-width:760px){.top{padding:9px 12px;width:calc(100% - 20px);margin:10px auto}.top nav{display:none}.brand img{width:95px}.home,.dash{width:calc(100% - 26px)}.hero{grid-template-columns:1fr;padding:40px 7px 18px;text-align:center;gap:0}.hero p{margin:0 auto 20px}.hero-art{min-height:370px}.grid,.dash-grid{grid-template-columns:1fr}.features h2{font-size:26px}.cta{flex-direction:column;text-align:center}.dashboard-heading h1{font-size:27px}.dashboard-heading p{font-size:12px}.panel{padding:15px}.account-row{flex-wrap:wrap}.account-row .button{margin-left:0}.account-row>div:nth-child(2){min-width:0;overflow-wrap:anywhere}.preview-side{position:static}.top .button{padding:9px 13px}.hero h1{font-size:49px}}@media(prefers-reduced-motion:reduce){*{scroll-behavior:auto!important;transition:none!important}}
`;
const stickyPreviewCSS=String.raw`
/* Keep the actual live preview visible as the editor scrolls, not a duplicate.
   Long profiles remain independently scrollable at their natural proportions. */
body:is([data-section=links],[data-section=appearance],[data-section=settings]) .preview-side{position:sticky;top:12px;align-self:start;z-index:3}
body:is([data-section=links],[data-section=appearance],[data-section=settings]) .preview-fit{max-height:calc(100dvh - 280px);overflow:clip;border-radius:25px;display:flow-root}
.preview-fit>#preview{transform-origin:top center}.preview-side .action-row{flex-wrap:wrap}.full-preview-dialog>.section-head{position:sticky;top:0;z-index:2;background:#e8f1f9;padding:5px;border-radius:12px}.full-preview-dialog #preview{transform:none!important}
@media(max-width:760px){body:is([data-section=links],[data-section=appearance],[data-section=settings]) .preview-side{order:-1;top:8px;min-width:0}body:is([data-section=links],[data-section=appearance],[data-section=settings]) .preview-fit{max-height:32dvh}body:is([data-section=links],[data-section=appearance],[data-section=settings]) .dash-grid{grid-template-columns:minmax(0,1fr)}body[data-section=settings] .section-settings .section-head{flex-wrap:wrap}body:is([data-section=links],[data-section=appearance],[data-section=settings]) .editor{min-width:0}body:is([data-section=links],[data-section=appearance],[data-section=settings]) .dashboard-nav{position:relative;top:auto}body:is([data-section=links],[data-section=appearance],[data-section=settings]) .preview-side>.panel{padding:10px 12px;background:linear-gradient(140deg,rgba(248,252,255,.94),rgba(226,237,248,.92))}body:is([data-section=links],[data-section=appearance],[data-section=settings]) .preview-side .section-head{margin-bottom:7px}body:is([data-section=links],[data-section=appearance],[data-section=settings]) .preview-side .action-row{margin-top:7px}body:is([data-section=links],[data-section=appearance],[data-section=settings]) .preview-side .action-row .button{min-height:36px;padding:6px 12px;font-size:12px}body:is([data-section=links],[data-section=appearance],[data-section=settings]) .preview-side #unpublish{padding:5px 9px;font-size:12px}}
@media(max-width:360px){body:is([data-section=links],[data-section=appearance],[data-section=settings]) .preview-side .action-row .button{min-width:0;padding:6px;font-size:11px;gap:4px}}
`;
const extraCSS=".phone-profile-notice{margin:18px 0;padding:16px;border:1px solid #fff9;border-radius:20px;background:#ffecc480;color:#714c1e}.phone-profile-notice p{margin:6px 0;font-size:13px}.phone-profile-notice strong{font-size:16px}.phone-profile-notice #phone-profile-code{margin:12px 0}.phone-profile-notice[data-verified=true]{background:#e2f5e1;color:#326344}\nbody[data-section=inbox] .dash-grid{display:block}body[data-section=inbox] .preview-side,body[data-section=inbox] #publish,body[data-section=inbox] .save-row{display:none!important}\n.thumbnail-row{display:flex;align-items:center;gap:10px;margin-bottom:12px}.thumbnail-row img,.entry-thumb{object-fit:cover;border-radius:10px}.preview-link .entry-thumb{width:42px;height:42px;margin-right:0}.account-note+label input{min-width:0}\n.types-menu{background:#fff9;border:1px solid white;border-radius:13px;padding:10px 13px;font-size:14px}.types-menu summary{cursor:pointer;font-weight:650}.type-options{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-top:8px;max-height:190px;overflow:auto}.type-options button{white-space:normal;text-align:left;justify-content:flex-start}.type-options button[aria-pressed=true]{background:#c2def5}\n\n.dashboard-nav{display:flex;gap:8px;padding:7px;margin:0 0 16px;overflow:auto;border-radius:18px}.dashboard-nav a{flex:1;text-align:center;padding:11px;border-radius:13px;font-weight:650;white-space:nowrap}.dashboard-nav a[aria-current=page]{background:#ffffffc9;box-shadow:0 2px 9px #53729b20}.save-row{display:flex;align-items:center;justify-content:space-between;gap:10px;margin:0 0 12px;color:#53708c;font-size:12px}.save-row button{font-size:11px;min-height:29px;padding:5px 11px}body[data-section] .section-settings,body[data-section] .section-links,body[data-section] .section-appearance,body[data-section] .section-analytics{display:none}body[data-section=settings] .section-settings,body[data-section=links] .section-links,body[data-section=appearance] .section-appearance,body[data-section=analytics] .section-analytics{display:block}body[data-section=analytics] .editor{display:none}body[data-section=analytics] .dash-grid{display:block}body[data-section=analytics] .preview-side{grid-template-columns:1fr 1fr}.link-dialog{position:fixed;inset:0;margin:auto;width:min(94vw,520px);max-height:88dvh;overflow:auto;padding:22px;color:#182c48;border:1px solid white;background:linear-gradient(140deg,#f5faffee,#dbe9f8ee);box-shadow:0 20px 70px #1e3f6235;overscroll-behavior:contain}.link-dialog::backdrop{background:#142c4860;backdrop-filter:blur(7px)}.link-dialog #link-confirm{width:100%;margin-top:8px}.icon-grid{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:7px;max-height:220px;overflow:auto;margin:10px 0;overscroll-behavior:contain}.icon-choice,.link-glyph{display:grid;place-items:center;min-width:36px;min-height:36px;border:1px solid #fff;background:#fff9;color:#34577b;border-radius:12px}.icon-choice[aria-pressed=true]{background:#b8d5f1;box-shadow:inset 0 0 0 1px #708cab}.icon-choice:focus-visible{outline:2px solid #536e8b}.entry-top{display:flex;align-items:center;gap:10px}.entry-top>div{min-width:0;flex:1;display:grid}.entry-top small{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:#61738c}.preview-link{display:flex;align-items:center;gap:10px}.preview-link span:last-child{flex:1;overflow-wrap:anywhere}.preview-link span:first-child{display:grid;place-items:center}#link-error{font-size:12px;color:#9b3851}.link-glyph{width:42px;height:42px;flex:none}.link-dialog select{min-height:44px}.section-links .entry-actions{flex-wrap:wrap}@media(max-width:760px){.dashboard-nav{position:sticky;top:8px;z-index:3}.dashboard-nav a{font-size:12px;padding:10px 7px}.icon-grid{grid-template-columns:repeat(6,minmax(0,1fr));max-height:185px}.link-dialog{padding:15px}body[data-section=analytics] .preview-side{grid-template-columns:1fr}}";

// worker.mjs
var HOST = "https://links.softqira.com";
var MAIN = "https://www.softqira.com";
var EDITOR = HOST;
var ACCOUNTS = "https://accounts.softqira.com";
var ISSUER = "https://ep-spring-star-bhp21vck.neonauth.c-10.eu-central-1.aws.neon.tech/neondb/auth";
var allowed = new Set(["link", "globe", "instagram", "mail", "play", "briefcase", ...Object.keys(icons)]);
var reserved = /* @__PURE__ */ new Set(["api", "admin", "account", "accounts", "www", "login", "signin", "signup", "logout", "editor", "dashboard", "settings", "privacy", "contact", "support", "softqira", "robots", "favicon", "go", "og", "health"]);
var handleOK = (x) => typeof x === "string" && /^[a-z0-9][a-z0-9_-]{1,29}$/.test(x) && !reserved.has(x);
var idOK = (x) => typeof x === "string" && /^[0-9a-f-]{36}$/.test(x);
var esc = (x) => String(x ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
var themes = ["radial-gradient(ellipse at 0% 7%,#4a6c9c,transparent 47%),radial-gradient(ellipse at 100% 42%,#43659a,transparent 57%),linear-gradient(155deg,#162a47,#0e172b 72%)", "linear-gradient(140deg,#d6e6fc,#f0e9ee 60%,#b0c7df)", "radial-gradient(ellipse at 10% 0%,#457d6d,transparent 75%),#122a2c", "radial-gradient(ellipse at 10% 0%,#b96d6f,transparent 65%),#37223d", "linear-gradient(155deg,#464b55,#121318)", "linear-gradient(160deg,#544a90,#9673b0,#35335b)"];
var headers = { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", "Referrer-Policy": "no-referrer", "X-Frame-Options": "DENY", "Permissions-Policy": "camera=(), microphone=(), geolocation=()", "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; img-src data:; base-uri 'none'; frame-ancestors 'none'; form-action 'none'" };
var cors = { "Access-Control-Allow-Origin": HOST, "Access-Control-Allow-Methods": "GET, POST, OPTIONS", "Access-Control-Allow-Headers": "Authorization, Content-Type", "Vary": "Origin" };
function json(o, status = 200) {
  return Response.json(o, { status, headers: { ...headers, ...cors } });
}
function safeUrl(v) {
  if (typeof v !== "string" || v.length > 2048) return null;
  try {
    const u = new URL(v);
    if (!["https:", "http:", "mailto:", "tel:", "sms:"].includes(u.protocol) || u.username || u.password) return null;
    return u.href;
  } catch {
    return null;
  }
}
const linkTypes=new Set(["url","whatsapp","email","phone","sms","location","instagram","facebook","youtube","tiktok","linkedin","telegram","x","discord","spotify","shop","payment","booking"]);
var photoOK = (v) => typeof v === "string" && v.length <= 9e4 && /^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(v);
const uploadedJPEG=(v,max=90000)=>{if(typeof v!=="string"||v.length>max||!/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]*={0,2}$/.test(v))return false;try{const b=Uint8Array.from(atob(v.split(",")[1]),c=>c.charCodeAt(0)),be=i=>(b[i]<<8)|b[i+1];for(let i=2;i+8<b.length;){if(b[i++]!==255)return false;while(b[i]===255)i++;const m=b[i++];if(m===0xda||m===0xd9)return false;if(m>=0xc0&&m<=0xcf&&![0xc4,0xc8,0xcc].includes(m)){const h=be(i+3),w=be(i+5);return w>0&&h>0&&w<=640&&h<=640}const len=be(i);if(len<2||i+len>b.length)return false;i+=len}return false}catch{return false}};
function validate(x) {
  if (!x || typeof x !== "object" || !handleOK(x.handle) || typeof x.name !== "string" || !x.name.trim() || x.name.length > 60 || typeof x.bio !== "string" || x.bio.length > 160 || !Number.isInteger(x.theme) || x.theme < 0 || x.theme >= themes.length || !Number.isInteger(x.radius) || x.radius < 0 || x.radius > 30 || !Number.isInteger(x.opacity) || x.opacity < 0 || x.opacity > 85 || !Array.isArray(x.links) || x.links.length > 50) return null;
  if(x.displayName!=null&&(typeof x.displayName!=="string"||x.displayName.length>60))return null;
  if(x.displayPhoto!=null&&!uploadedJPEG(x.displayPhoto))return null;
  let ids = /* @__PURE__ */ new Set(), links = [];
  for (const l of x.links) {
    let url = safeUrl(l?.url);
    if (!l || !idOK(l.id) || ids.has(l.id) || typeof l.title !== "string" || !l.title.trim() || l.title.length > 100 || !url || !allowed.has(l.icon) || typeof l.active !== "boolean") return null;
    if(l.thumbnail!=null&&!uploadedJPEG(l.thumbnail,18000))return null;
    ids.add(l.id);
    links.push({ id: l.id, title: l.title.trim(), url, icon: l.icon, active: l.active, ...(linkTypes.has(l.type)?{type:l.type}:{}),...(l.thumbnail?{thumbnail:l.thumbnail}:{}) });
  }
  const displayName=x.displayName?.trim()||null,displayPhoto=x.displayPhoto||null,design=normalizeDesign(x.design,{theme:x.theme,radius:x.radius,opacity:x.opacity});
  return { handle: x.handle, name: displayName||x.name.trim(), photo: displayPhoto||(photoOK(x.photo) ? x.photo : null), ...(displayName?{displayName}:{}),...(displayPhoto?{displayPhoto}:{}),...(design?{design}:{}), bio: x.bio, theme: x.theme, radius: x.radius, opacity: x.opacity, links };
}
async function auth(req) {
  const h = req.headers.get("Authorization") || "";
  if (!/^Bearer [0-9a-f]{64}$/.test(h)) return null;
  let r = await fetch(ACCOUNTS + "/api/session/introspect", { method: "POST", headers: { Authorization: h }, redirect: "error", signal: AbortSignal.timeout(8e3) });
  if (!r.ok) return null;
  let g = await r.json();
  return g.active === true && g.issuer === ISSUER && g.audience === "links" && typeof g.subject === "string" && /^[0-9a-f-]{36}$/i.test(g.subject) && g.profile && typeof g.profile.username === "string" && typeof g.profile.name === "string" ? { owner: g.subject, profile: g.profile } : null;
}
async function projectAccess() {
  const cache = typeof caches !== "undefined" ? caches.default : null, key = new Request("https://links.softqira.com/_project_gate_cache");
  try {
    const cached = cache ? await cache.match(key) : null;
    if (cached) return (await cached.json()).locked === false;
    const r = await fetch("https://br-sweet-art-bhqxcw1e-platform.compute.c-10.eu-central-1.aws.neon.tech/api/project-access/links", { headers: { accept: "application/json" }, signal: AbortSignal.timeout(8e3), redirect: "error" });
    if (!r.ok) return false;
    const d = await r.json();
    if (typeof d.locked !== "boolean") return false;
    if (cache) {
      try {
        await cache.put(key, Response.json({ locked: d.locked }, { headers: { "cache-control": "public,max-age=5" } }));
      } catch {
      }
    }
    return !d.locked;
  } catch {
    return false;
  }
}
// Explicit return context for main-site navigation while preserving no-referrer.
function linksReturnURL(href,fromPath) {
  try {
    const destination=new URL(href);
    if(destination.protocol!=="https:"||!["www.softqira.com","softqira.com"].includes(destination.hostname)||destination.port||destination.username||destination.password)return href;
    const source=String(fromPath||"/");
    const safe=/^\/(?:dashboard\/(?:links|appearance|analytics|inbox|settings)|privacy|[a-z0-9][a-z0-9_-]{1,29})?\/?$/.test(source)&&!source.startsWith("//")?source:"/";
    destination.searchParams.set("sq_from","links");destination.searchParams.set("sq_path",safe);
    return destination.href;
  }catch{return href}
}
function linksReturnHTML(body,fromPath){
  return body.replace(/(<a\b[^>]*?\bhref\s*=\s*)(["'])(https:\/\/[^"'<>\s]+)\2/gi,(whole,lead,q,href)=>{
    const original=href.replaceAll("&amp;","&");
    const destination=linksReturnURL(original,fromPath);
    return destination===original?whole:lead+q+esc(destination)+q;
  });
}

function html(body, status = 200) {
  return new Response(body, { status, headers: { ...headers, "Content-Type": "text/html; charset=utf-8" } });
}
function errorPage() {
  return html('<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><title>Profile not found \xB7 Softqira Links</title><style>body{background:#101a2b;color:white;font:16px system-ui;display:grid;place-items:center;min-height:90vh;text-align:center}a{color:#c7e4ff}</style><main><h1>Profile not found</h1><p>This page is not available.</p><a href="' + EDITOR + '">Create your own Softqira Links page</a></main>', 404);
}
var paths = { link: '<path d="M10 13a4 4 0 0 0 6 .4l3-3a4 4 0 0 0-5.7-5.7L11 7"/><path d="M14 11a4 4 0 0 0-6-.4l-3 3a4 4 0 0 0 5.7 5.7L13 17"/>', palette: '<path d="M12 3a9 9 0 1 0 0 18h1.5a2 2 0 0 0 1-3.7 1.5 1.5 0 0 1 1-2.8H18a3 3 0 0 0 3-3c0-4.7-4-8.5-9-8.5Z"/><circle cx="7" cy="10" r=".8"/><circle cx="11" cy="7" r=".8"/><circle cx="16" cy="8" r=".8"/>', chart: '<path d="M4 19V5m0 14h16M9 15v-4m5 4V7m5 8v-6"/>', settings: '<circle cx="12" cy="12" r="3"/><path d="M10 3h4l.6 3 2 .9 2.6-1.3 2 3.5-2.1 2 .1 2.3 2 2-2 3.5-2.7-1.2-2 .9L14 21h-4l-.6-2.7-2-.9-2.6 1.2-2-3.5 2-2v-2.3l-2-2 2-3.5 2.6 1.3 2-.9z"/>', copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/>', edit: '<path d="m15 5 4 4M4 20l4-1 12-12-4-4L4 15z"/>', trash: '<path d="M4 6h16M9 6V3h6v3M6 6l1 14h10l1-14M10 10v6m4-6v6"/>', up: '<path d="m6 15 6-6 6 6"/>', down: '<path d="m6 9 6 6 6-6"/>', plus: '<path d="M12 5v14M5 12h14"/>', globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18 14 14 0 0 1 0-18"/>', instagram: '<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><path d="M17 7h.01"/>', mail: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="m3 7 9 6 9-6"/>', play: '<rect x="3" y="5" width="18" height="14" rx="4"/><path d="m10 9 5 3-5 3z"/>', briefcase: '<rect x="3" y="7" width="18" height="13" rx="3"/><path d="M8 7V4h8v3M3 12h18"/>', share: '<path d="M12 15V3m-4 4 4-4 4 4M6 10H4v11h16V10h-2"/>', external: '<path d="M8 16 18 6M8 6h10v10"/>', grip: '<path d="M9 5h.01M15 5h.01M9 12h.01M15 12h.01M9 19h.01M15 19h.01" stroke-width="3"/>' };
Object.assign(paths,icons);
var svg = (n) => '<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (paths[n] || paths.link) + "</svg>";
function linkHref(p,l){return /^(mailto:|tel:|sms:)/.test(l.url)?esc(l.url):"/go/"+esc(p.handle)+"/"+esc(l.id)}
function profileHTML(p,allowMessaging=false) {
  return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' + esc(p.name) + ' \xB7 Softqira Links</title><meta name="description" content="' + esc(p.bio) + '">' + ogMetadata(p) + '<style>*{box-sizing:border-box}body{margin:0;min-height:100svh;background:' + themes[p.theme] + ";background-attachment:fixed;color:" + (p.theme === 1 ? "#24334b" : "white") + ";font:16px/1.5 -apple-system,BlinkMacSystemFont,Segoe UI,system-ui,sans-serif;display:flex;justify-content:center}main{width:min(100%,480px);padding:42px 22px 30px;text-align:center}.avatar{width:92px;height:92px;display:grid;place-items:center;margin:12px auto 17px;border-radius:50%;background:linear-gradient(140deg,#e9f5ff,#83a6cf);border:1px solid #ffffff66;color:#1e375b;font-size:37px;font-weight:850;box-shadow:0 7px 28px #0003}h1{font-size:29px;margin:0;letter-spacing:-.7px}.handle{opacity:.7;font-size:14px}p{opacity:.88;white-space:pre-wrap;overflow-wrap:anywhere;margin:18px 0 25px}.socials{display:flex;justify-content:center;gap:21px;margin:0 0 22px}.socials a{color:inherit;display:grid;place-items:center;min-width:33px;min-height:33px}nav{display:grid;gap:12px}nav a{min-height:58px;padding:13px 18px;border:1px solid #ffffff44;background:rgba(255,255,255," + p.opacity / 170 + ");box-shadow:inset 0 1px #ffffff21,0 5px 12px #0001;border-radius:" + p.radius + 'px;display:flex;align-items:center;gap:12px;text-decoration:none;color:inherit;font-weight:650;overflow-wrap:anywhere}nav a span:nth-child(2){flex:1}nav a:hover{background:#ffffff42}nav a:focus-visible{outline:2px solid #a6d1ff;outline-offset:3px}footer{margin:32px 0 10px;font-size:12px;opacity:.75}footer a{color:inherit}' + publicExtrasCSS + communityCSS + designCSS(p.design) + 'body>main{min-height:100svh}body>main>.sq-public-footer{margin-top:auto!important;order:100!important}body.sq-custom-layout>main>.sq-community-public{order:0!important;margin-top:0;margin-bottom:12px}.sq-public-footer button:focus-visible,.sq-public-footer a:focus-visible{outline:2px solid #6d8296;outline-offset:4px;border-radius:6px}.sq-public-footer button:focus:not(:focus-visible),.sq-public-footer a:focus:not(:focus-visible){outline:none}.public-link-row a:focus-visible{outline:2px solid #6d8296;outline-offset:3px}.sq-community-public{margin:0 0 14px!important;display:block!important;order:0!important;container-type:inline-size}.sq-public-action-row{display:flex;justify-content:center;align-items:center;gap:6px;flex-wrap:wrap;width:100%}.sq-public-action-row>button{display:inline-flex;align-items:center;justify-content:center;gap:5px;font:inherit;font-size:13px;font-weight:650;min-height:44px;padding:8px 11px;border-radius:99px;background:#ffffff20;border:1px solid #ffffff55;box-shadow:inset 0 1px 1px #ffffff38;white-space:nowrap;backdrop-filter:blur(8px);color:inherit}.sq-public-action-row>button svg{width:17px;height:17px;flex-shrink:0}.sq-community-public>.sq-community-status:empty{display:none}.sq-community-public>.sq-community-status{margin:8px 0 0;text-align:center}.sq-public-action-row>button[hidden]{display:none!important}@container (max-width:330px){.sq-public-action-row{gap:4px}.sq-public-action-row>button{font-size:11px;padding:7px;gap:4px}.sq-public-action-row>button svg{width:15px;height:15px}}@container (max-width:250px){.sq-public-action-row>button{font-size:10px;padding:6px;gap:3px}.sq-public-action-row>button svg{width:13px;height:13px}}</style><script defer src="/customization.js"></script><script defer src="/community.js"></script><script defer src="/public.js"></script></head><body class="'+designClass(p.design)+'" '+designAttributes(p.design)+'><main>'+communityPublicHTML(p.handle,allowMessaging,shareButton(p))+'<section class="sq-profile-identity" aria-label="Profile"><div class="avatar">' + (p.photo ? '<img src="' + esc(p.photo) + '" alt="" style="width:100%;height:100%;border-radius:50%;object-fit:cover">' : esc(p.name[0].toUpperCase())) + "</div><h1>" + esc(p.name) + '</h1><div class="handle">@' + esc(p.handle) + "</div><p>" + esc(p.bio) + '</p><div class="socials">' + p.links.filter((l) => l.active && ["instagram", "mail"].includes(l.icon)).map((l) => '<a aria-label="' + esc(l.title) + '" href="' + linkHref(p,l) + '" rel="nofollow">' + svg(l.icon) + "</a>").join("") + '</div></section><nav aria-label="Profile links">' + p.links.filter((l) => l.active).map((l) => '<div class="public-link-row"><a href="' + linkHref(p,l) + '" rel="nofollow"><span aria-hidden="true">' + thumbnailHTML(l,svg) + '</span><span>' + esc(l.title) + '</span><span aria-hidden="true">\u2197</span></a></div>').join("") + '</nav>'+publicFooterHTML(p)+'</main>'+publicDialogsHTML(p,allowMessaging)+'</body></html>';
}
var worker_default = { async fetch(req, env) {
  const u = new URL(req.url), path = u.pathname, method = req.method;
  try {
    if (path.startsWith("/api/")) {
      if (req.headers.get("Origin") && req.headers.get("Origin") !== HOST) return json({ error: "Origin not allowed" }, 403);
      if (method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
      if (!await projectAccess()) return json({ error: "Softqira Links is temporarily unavailable." }, 503);
      if(/^\/api\/community\/guest-(status|subscribe|unsubscribe|lookup|updates)$/.test(path))return communityGuestRoute(req,env);
      const identity = await auth(req);
      if (!identity) return json({ error: "Please sign in to your Softqira account." }, 401);
      const { owner, profile: account } = identity;
      if(path.startsWith("/api/community/"))return communityRoute(req,env,identity);
      if (path === "/api/profile" && method === "GET") {
        const row2 = await env.DB.prepare("SELECT payload,published,views FROM profiles WHERE owner=?").bind(owner).first();
        const stats = await env.DB.prepare("SELECT link_id,count FROM clicks WHERE owner=?").bind(owner).all();
        const draft = await env.DB.prepare("SELECT payload FROM drafts WHERE owner=?").bind(owner).first();
        return json({ draft:draft?JSON.parse(draft.payload):null, accountId: owner, account: { name: account.name, username: account.username, email: account.email, photo: photoOK(account.photo) ? account.photo : null }, profile: row2 ? JSON.parse(row2.payload) : null, published: !!row2?.published, views: row2?.views || 0, clicks: stats.results || [] });
      }
      if(/^\/api\/phone\/(status|send|verify)$/.test(path)&&method==="POST"){
        let body;try{const raw=await req.text();if(raw.length>4000)return json({error:"Invalid request."},413);body=JSON.parse(raw)}catch{return json({error:"Invalid request."},400)}
        if(!body||typeof body!=="object"||Array.isArray(body))return json({error:"Invalid request."},400);
        const patch=path.endsWith("/status")?{}:path.endsWith("/send")?{consent:body.consent}:{token:body.token,otp:body.otp};
        const response=await fetch("https://signup.softqira.com"+path,{method:"POST",headers:{Authorization:req.headers.get("Authorization"),Origin:HOST,"Content-Type":"application/json"},body:JSON.stringify(patch),redirect:"error",signal:AbortSignal.timeout(35000)});
        let data;try{data=await response.json()}catch{return json({error:"Phone verification temporarily unavailable."},503)}
        return json(data,response.status);
      }
      if(path==="/api/account-profile"&&method==="POST"){
        let body;try{const raw=await req.text();if(raw.length>100000)return json({error:"Profile image too large."},413);body=JSON.parse(raw)}catch{return json({error:"Invalid profile."},400)}
        if(body?.expectedAccountId!==owner)return json({error:"Account changed. Reload the editor."},409);
        const patch={};if(Object.hasOwn(body,"name"))patch.name=body.name;if(Object.hasOwn(body,"photo"))patch.photo=body.photo;
        if(Object.keys(patch).length===0||Object.keys(body).some(k=>!["name","photo","expectedAccountId"].includes(k)))return json({error:"Invalid profile."},400);
        const response=await fetch("https://br-sweet-art-bhqxcw1e-linksprofile.compute.c-10.eu-central-1.aws.neon.tech/api/links-profile",{method:"PATCH",headers:{Authorization:req.headers.get("Authorization"),Origin:HOST,"Content-Type":"application/json"},body:JSON.stringify(patch),redirect:"error",signal:AbortSignal.timeout(15000)});
        let data;try{data=await response.json()}catch{return json({error:"Account service temporarily unavailable."},503)}
        if(!response.ok)return json({error:typeof data.error==="string"?data.error:"Could not save your Softqira account."},[400,401,403,409,429].includes(response.status)?response.status:503);
        if(!data.profile||typeof data.profile.name!=="string")return json({error:"Account response invalid."},503);
        return json({profile:{name:data.profile.name,photo:photoOK(data.profile.photo)?data.profile.photo:null,username:data.profile.username,email:data.profile.email}});
      }
      if(path==="/api/profile/sync"&&method==="POST"){
        let body;try{body=await req.json()}catch{}
        if(body?.expectedAccountId!==owner)return json({error:"Account changed. Reload the editor."},409);
        const row=await env.DB.prepare("SELECT payload FROM profiles WHERE owner=? AND published=1").bind(owner).first();
        if(!row)return json({synced:true,published:false});
        const parsed=JSON.parse(row.payload);
        const p=validate({...parsed,name:account.name,photo:account.photo,displayName:null,displayPhoto:null});
        if(!p)return json({error:"Could not synchronize profile. Publish again."},409);
        const r=await env.DB.prepare("UPDATE profiles SET payload=?,updated_at=CURRENT_TIMESTAMP WHERE owner=? AND published=1 AND payload=?").bind(JSON.stringify(p),owner,row.payload).run();
        if(!(r?.meta?.changes??r?.changes??0))return json({error:"Profile changed. Publish again."},409);
        return json({synced:true,published:true});
      }
      if (path === "/api/draft" && method === "POST") {
        if (!(req.headers.get("Content-Type")||"").startsWith("application/json")) return json({error:"Invalid request"},400);
        const raw=await req.text(); if(raw.length>1200000)return json({error:"Draft too large"},413);
        let body,p;try{body=JSON.parse(raw);p=validate({...body,displayName:null,displayPhoto:null,handle:account.username.toLowerCase(),name:account.name,photo:null})}catch{}
        if(body?.expectedAccountId!==owner)return json({error:"Account changed. Reload the editor."},409);
        if(!p)return json({error:"Check the draft details and link URLs."},400);
        const snapshot={bio:p.bio,theme:p.theme,radius:p.radius,opacity:p.opacity,links:p.links,design:p.design||null};
        await env.DB.prepare("INSERT INTO drafts(owner,payload) VALUES(?,?) ON CONFLICT(owner) DO UPDATE SET payload=excluded.payload,updated_at=CURRENT_TIMESTAMP").bind(owner,JSON.stringify(snapshot)).run();
        return json({saved:true});
      }
      if (path === "/api/publish" && method === "POST") {
        if (!(req.headers.get("Content-Type") || "").startsWith("application/json")) return json({ error: "Invalid request" }, 400);
        const raw = await req.text();
        if (raw.length > 1200000) return json({ error: "Profile too large" }, 413);
        let p2, body;
        try {
          body = JSON.parse(raw);
          p2 = validate({ ...body, displayName:null,displayPhoto:null,handle: account.username.toLowerCase(), name: account.name, photo: account.photo });
        } catch {
        }
        if (body?.expectedAccountId !== owner) return json({ error: "Account changed. Reload the editor." }, 409);
        if (!p2) return json({ error: "Check your profile details, username and link URLs." }, 400);
        const conflict = await env.DB.prepare("SELECT owner FROM profiles WHERE handle=?").bind(p2.handle).first();
        if (conflict && conflict.owner !== owner) return json({ error: "Username already in use." }, 409);
        try {
          const snapshot={bio:p2.bio,theme:p2.theme,radius:p2.radius,opacity:p2.opacity,links:p2.links,design:p2.design||null};
          await env.DB.batch([
            env.DB.prepare("INSERT INTO profiles(owner,handle,payload,published) VALUES(?,?,?,1) ON CONFLICT(owner) DO UPDATE SET handle=excluded.handle,payload=excluded.payload,published=1,updated_at=CURRENT_TIMESTAMP").bind(owner,p2.handle,JSON.stringify(p2)),
            env.DB.prepare("INSERT INTO drafts(owner,payload) VALUES(?,?) ON CONFLICT(owner) DO UPDATE SET payload=excluded.payload,updated_at=CURRENT_TIMESTAMP").bind(owner,JSON.stringify(snapshot))
          ]);
        } catch (e) {
          if (String(e).includes("UNIQUE")) return json({ error: "Username already in use." }, 409);
          throw e;
        }
        return json({ published: true, url: HOST + "/" + p2.handle });
      }
      if (path === "/api/unpublish" && method === "POST") {
        let body;
        try {
          body = await req.json();
        } catch {
        }
        if (body?.expectedAccountId !== owner) return json({ error: "Account changed. Reload the editor." }, 409);
        await env.DB.prepare("UPDATE profiles SET published=0 WHERE owner=?").bind(owner).run();
        return json({ published: false });
      }
      return json({ error: "Not found" }, 404);
    }
    if (method !== "GET" && method !== "HEAD") return html("Method not allowed", 405);
    if (path === "/health") return Response.json({ ok: true });
    if (!await projectAccess()) return html("<!doctype html><title>Softqira Links temporarily unavailable</title><p>Softqira Links is temporarily unavailable. Please try again shortly.</p>", 503);
    if(path==="/favicon.ico")return Response.redirect("https://accounts.softqira.com/brand-favicon.png",301);
    if(path.startsWith("/learn/")&&path!=="/learn/"){
      const canonical=path.endsWith("/")?path.slice(0,-1):path,body=seoHTML(canonical);
      if(body!==null){
        if(canonical!==path)return Response.redirect(HOST+canonical,301);
        return new Response(method==="HEAD"?"":body,{headers:{...headers,"Content-Type":"text/html; charset=utf-8","Content-Security-Policy":"default-src 'none'; style-src 'self' 'unsafe-inline'; img-src https://accounts.softqira.com; base-uri 'none'; frame-ancestors 'none'; form-action 'none'"}});
      }
      return errorPage();
    }
    if(path==="/community.js"||path==="/customization.js")return new Response(method==="HEAD"?"":path==="/community.js"?communityClient:customizationClient,{headers:{...headers,"Content-Type":"application/javascript; charset=utf-8"}});
    if(path==="/sq-discovery.js"||path==="/sq-discovery.css")return new Response(method==="HEAD"?"":path.endsWith(".js")?discoveryClient:discoveryCSS,{headers:{...headers,"Content-Type":path.endsWith(".js")?"application/javascript; charset=utf-8":"text/css; charset=utf-8"}});
    if(path==="/public.js")return new Response(method==="HEAD"?"":publicClient,{headers:{...headers,"Content-Type":"application/javascript; charset=utf-8"}});
    if(path==="/privacy")return html(method==="HEAD"?"":linksReturnHTML(privacyHTML(),"/privacy"));
    if(path.startsWith("/og/")){
      const match=/^\/og\/([a-z0-9_-]{2,30})\/(v1-[0-9a-f]{16})\.png$/.exec(path);
      if(!match||!handleOK(match[1]))return errorPage();
      const row=await env.DB.prepare("SELECT payload FROM profiles WHERE handle=? AND published=1").bind(match[1]).first();
      if(!row)return errorPage();
      const p=validate(JSON.parse(row.payload));
      if(!p||p.handle!==match[1])return errorPage();
      if(match[2]!==ogVersion(p))return new Response(null,{status:302,headers:{Location:ogURL(p),"Cache-Control":"no-store"}});
      const imageHeaders={"Content-Type":"image/png","Cache-Control":"no-store","X-Content-Type-Options":"nosniff","ETag":'"'+match[2]+'"'};
      if(method==="HEAD")return new Response(null,{headers:imageHeaders});
      // A private edge cache is only consulted after the project gate and the published-row lookup.
      const cache=typeof caches!=="undefined"?caches.default:null,key=new Request(ogURL(p));
      if(cache){try{const stored=await cache.match(key);if(stored)return new Response(stored.body,{headers:imageHeaders})}catch{}}
      const bytes=await renderOG(p),response=new Response(bytes,{headers:{...imageHeaders,"Content-Length":String(bytes.byteLength)}});
      if(cache){try{await cache.put(key,new Response(bytes,{headers:{"Content-Type":"image/png","Cache-Control":"public,max-age=86400","ETag":imageHeaders.ETag}}))}catch{}}
      return response;
    }
    if(path.startsWith("/qr/")){const qr=await qrResponse(path,env,method==="HEAD");if(qr)return qr;return errorPage()}
    if (path === "/editor" || path === "/dashboard" || path === "/dashboard/") return Response.redirect(HOST + "/dashboard/links", 302);
    const page=/^\/dashboard\/(links|appearance|analytics|inbox|settings)\/?$/.exec(path)?.[1];
    if (path === "/" || page) {
      return new Response(method === "HEAD" ? "" : linksReturnHTML(path === "/"||page==="settings"?injectDiscovery(path === "/" ? homeHTML : dashboardPage(page),"links"):dashboardPage(page),path), { headers: { ...headers, "Content-Type": "text/html; charset=utf-8", "Content-Security-Policy": "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src data: blob: 'self' https://accounts.softqira.com; connect-src 'self' https://accounts.softqira.com" + (path==="/"||page==="settings"?" "+discoveryEndpoint:"") + "; base-uri 'none'; frame-ancestors 'none'; form-action 'none'", ...page ? { "X-Robots-Tag": "noindex,nofollow" } : {} } });
    }
    if (path === "/style.css" || path === "/app.js") return new Response(path === "/style.css" ? css + extraCSS + communityCSS + stickyPreviewCSS : "const ICONS="+JSON.stringify({...paths,...icons})+";\n"+client, { headers: { ...headers, "Content-Type": path === "/style.css" ? "text/css; charset=utf-8" : "application/javascript; charset=utf-8" } });
    if (path === "/sitemap.xml") return new Response(method==="HEAD"?"":sitemap(), { headers: { "content-type": "application/xml; charset=utf-8" } });
    if (path === "/robots.txt") return new Response("User-agent: *\nDisallow: /api/\nDisallow: /go/\nDisallow: /dashboard\nSitemap: https://links.softqira.com/sitemap.xml\n", { headers: { "content-type": "text/plain" } });
    const go = /^\/go\/([a-z0-9_-]{2,30})\/([a-f0-9-]{36})$/.exec(path);
    const handle = go?.[1] || /^\/([a-z0-9_-]{2,30})\/?$/.exec(path)?.[1];
    if (!handle || !handleOK(handle)) return errorPage();
    const row = await env.DB.prepare("SELECT owner,payload FROM profiles WHERE handle=? AND published=1").bind(handle).first();
    if (!row) return errorPage();
    const p = validate(JSON.parse(row.payload));
    if (!p) return errorPage();
    if (go) {
      let l = p.links.find((l2) => l2.active && l2.id === go[2]);
      if (!l) return errorPage();
      if (method === "GET" && shouldCount(req)) await env.DB.prepare("INSERT INTO clicks(owner,link_id,count) VALUES(?,?,1) ON CONFLICT(owner,link_id) DO UPDATE SET count=count+1").bind(row.owner, l.id).run();
      return new Response(null, { status: 302, headers: { ...headers, Location: linksReturnURL(l.url,"/"+p.handle) } });
    }
    if (method === "GET" && shouldCount(req)) await env.DB.prepare("UPDATE profiles SET views=views+1 WHERE owner=?").bind(row.owner).run();
    return new Response(method==="HEAD"?"":linksReturnHTML(profileHTML(p,await communityMessagingEnabled(env,row.owner)),"/"+p.handle),{headers:{...headers,"Content-Type":"text/html; charset=utf-8","Content-Security-Policy":"default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; img-src data: 'self'; connect-src 'self' https://accounts.softqira.com; base-uri 'none'; frame-ancestors 'none'; form-action 'none'"}});
  } catch {
    return path.startsWith("/api/") ? json({ error: "Service unavailable. Please try again." }, 503) : html("Service temporarily unavailable.", 503);
  }
}, async scheduled(event,env,ctx){ctx.waitUntil(cleanup(env))} };
export {
  worker_default as default,
  handleOK,
  profileHTML,
  safeUrl,
  validate
};
