// Reuse the canonical Accounts page shell rather than copying the design into a second template.
export function renderSignupPage(accountHTML,formHTML){
 if(!accountHTML.includes('<main id="account-login" hidden>')||!accountHTML.includes('<div id="content" aria-live="polite"></div>'))throw Error('Accounts shell changed; review signup layout.');
 return accountHTML
  .replace('<title>Softqira Account</title>','<title>Create your Softqira account</title>')
  .replace(/<link rel="preload" as="style" href="\/profile-layout\.css[^"]*">/,'')
  .replace(/<link rel="stylesheet" id="original-profile-css"[^>]*>/,'')
  .replace(/<section id="account-bootstrap"[\s\S]*?<main id="account-login" hidden>/,'<main id="account-login">')
  .replace('aria-labelledby="title"','aria-labelledby="heading"')
  .replace('<h1 id="title">Welcome back</h1>','<h1 id="heading">Create your account</h1>')
  .replace('<p id="description">Sign in securely to your Softqira account.</p>','<p id="subtitle">One verified account for all your Softqira apps.</p>')
  .replace('<div id="content" aria-live="polite"></div>', '<div id="content" aria-live="polite">'+formHTML+'</div>')
  .replace(/src="\/app\.js\?v=[^"]*"/,'src="/app.js?v=signup-glass1"')
  .replace('</head>','<link rel="stylesheet" href="/signup-extra.css?v=1"></head>');
}
