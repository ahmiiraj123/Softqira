// One canonical enquiry implementation. Render a dedicated public contact page
// from the built Portfolio's shared header, actual form and form controller.
import fs from 'node:fs/promises';
import path from 'node:path';

const cssLink='<link rel="stylesheet" href="/assets/liquid-contact.css?v=1">';
const url='https://www.softqira.com/contact/';
const title='Contact Softqira | Discuss Your Software Project';
const description='Tell our London software and design studio about your business, the project you need and the problem you want to solve.';

function contactStyles(html) {
 return html.includes(cssLink)?html:html.replace('</head>',cssLink+'</head>');
}
export function contactHTML(portfolio) {
 const enquiry=portfolio.match(/<section id="enquire" class="view"(?: hidden)?>([\s\S]*?)<\/section>/);
 const formController=portfolio.match(/const form=\$\('enquiry'\)[\s\S]*?\nshowStep\(0\);selected\(\);/);
 const script=portfolio.match(/<script>\s*'use strict';\s*const \$=id=>[\s\S]*?<\/script>/);
 const main=portfolio.match(/<main\b[^>]*id="main-content"[^>]*>[\s\S]*?<\/main>/);
 if(!enquiry||!formController||!main||!script||!formController[0].includes("Softqira.api('/enquiries'")||
    !enquiry[0].includes('id="enquiry-challenge"'))throw Error('Cannot generate contact: source enquiry markup/controller changed');
 const mainStart=main[0].match(/^<main\b[^>]*>/)[0];
 const body=enquiry[0].replace('class="view" hidden','class="view"');
 // Keep the actual code, including privacy, honeypot, validation, proof and
 // idempotent POST. Portfolio-only navigation and reveal/counter code excluded.
 const controller="<script>\n'use strict';\nconst $=id=>document.getElementById(id), q=(s,root=document)=>[...root.querySelectorAll(s)];\n"+formController[0]+"\n</script>";
 // All shared assets are rooted at the same canonical origin, not /contact/assets.
 let next=contactStyles(portfolio).replace(main[0],mainStart+body+'</main>').replace(script[0],controller)
  .replace(/\b(href|src)="(assets\/[^"]+)"/g,'$1="/$2"')
  .replace(/href="index\.html"/g,'href="/"')
  .replace(/href="#enquire"/g,'href="/contact/"')
  .replace(/<body\b([^>]*)>/i,(tag,attrs)=>tag.replace(/class="([^"]*)"/,'class="$1 sq-contact-page"'));
 // Keep first-paint directly on the enquiry, with distinct factual SEO.
 next=next.replace(/<title>[^<]*<\/title>/i,'<title>'+title+'</title>')
  .replace(/(<meta\b[^>]*(?:name="description"|property="og:description"|name="twitter:description")[^>]*content=")[^"]*(")/gi,'$1'+description+'$2')
  .replace(/(<meta\b[^>]*(?:property="og:title"|name="twitter:title")[^>]*content=")[^"]*(")/gi,'$1'+title+'$2')
  .replace(/(<link rel="canonical" href=")[^"]*(")/i,'$1'+url+'$2')
  .replace(/(<meta property="og:url" content=")[^"]*(")/i,'$1'+url+'$2')
  .replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/i,
   '<script type="application/ld+json">'+JSON.stringify({'@context':'https://schema.org','@graph':[{'@type':'ContactPage','@id':url+'#webpage',url,name:title,description,isPartOf:{'@id':'https://www.softqira.com/#website'},publisher:{'@id':'https://www.softqira.com/#organization'},inLanguage:'en-GB'}]})+'</script>');
 // The contact flow deliberately runs solely on the official www or apex host.
 next=next.replaceAll('https://www.softqira.com/portfolio#enquire',url);
 return next;
}

export async function applyContactPage(out) {
 const portfolioPath=path.join(out,'portfolio.html');
 const portfolio=await fs.readFile(portfolioPath,'utf8');
 const contact=contactHTML(portfolio);
 await fs.writeFile(portfolioPath,contactStyles(portfolio));
 const dest=path.join(out,'contact');
 await fs.mkdir(dest,{recursive:true});
 await fs.writeFile(path.join(dest,'index.html'),contact);
 const sitemap=path.join(out,'sitemap.xml');
 const sitemapXML=await fs.readFile(sitemap,'utf8');
 if(!sitemapXML.includes('<loc>'+url+'</loc>'))await fs.writeFile(sitemap,sitemapXML.replace('</urlset>','  <url><loc>'+url+'</loc></url>\n</urlset>'));
}
