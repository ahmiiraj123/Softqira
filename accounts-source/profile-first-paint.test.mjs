import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs/promises';import {profileMarkup} from './profile-template.mjs';
const load=name=>fs.readFile(new URL(name,import.meta.url),'utf8');
test('profile markup uses canonical header, preloads profile stylesheet, and waits before first reveal',async()=>{
 const [html,template,source,original]=await Promise.all([load('./index.html'),load('../shared/components/header.html'),load('./app-source.mjs'),load('../profile.html')]);
 assert.match(html,/href="\/brand-favicon\.png\?v=brand3"/);assert.match(html,/<link rel="preload" as="style" href="\/profile-layout\.css\?v=glass2"/);
 const markup=profileMarkup(original,template);
 assert.match(markup,/<header class="top sq-public-header">/);assert.match(markup,/src="\/brand-logo\.png"/);assert.match(markup,/id="profile-header-signout"/);assert.doesNotMatch(markup,/id="account"/);
 const start=source.indexOf('async function profileView('),end=source.indexOf('\nasync function revokeBroker',start);
 assert.ok(start>=0&&end>start);const fn=source.slice(start,end);
 assert.ok(fn.indexOf('await profileStylesReady()')>=0);assert.ok(fn.indexOf('await profileStylesReady()')<fn.indexOf("document.body.classList.add('account-profile-view'"));
});
