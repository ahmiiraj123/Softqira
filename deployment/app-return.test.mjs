import test from 'node:test';
import assert from 'node:assert/strict';
import * as helpers from './app-return.mjs';
import * as runtime from '../assets/app-return.js';
const registry={
 links:{name:'Softqira Links',routes:['/','/dashboard/settings']},
 games:{name:'Games',routes:['/','/city-driver/']},
 demo:{name:'Demo',routes:['/','/profile.html']}
};
const site='https://www.softqira.com/apps';
test('return context accepts only exact registered HTTPS apps and validated routes',()=>{
 assert.deepEqual(runtime.resolveReturn(new URL(site+'?sq_from=links&sq_path=%2Fdashboard%2Fsettings'),'',registry),{slug:'links',href:'https://links.softqira.com/dashboard/settings',name:'Softqira Links'});
 assert.equal(runtime.resolveReturn(new URL(site+'?sq_from=evil.example'),'',registry),null);
 assert.equal(runtime.resolveReturn(new URL(site+'?sq_from=demo&sq_path=%2F%2Fevil.example'),'',registry).href,'https://demo.softqira.com/');
 assert.equal(runtime.resolveReturn(new URL(site+'?sq_from=links&sq_path=%2Fdashboard%2Fsettings%3Ftoken%3Dsecret'),'',registry).href,'https://links.softqira.com/');
 assert.equal(runtime.resolveReturn(new URL(site),'https://links.softqira.com.evil.example/dashboard/settings',registry),null);
 assert.equal(runtime.resolveReturn(new URL(site),'http://links.softqira.com/dashboard/settings',registry),null);
 assert.equal(runtime.resolveReturn(new URL(site),'https://links.softqira.com/dashboard/settings?private=1#token',registry).href,'https://links.softqira.com/dashboard/settings');
 assert.equal(runtime.resolveReturn(new URL(site),'https://links.softqira.com/',registry).href,'https://links.softqira.com/');
 assert.equal(runtime.resolveReturn(new URL(site+'?sq_from=__proto__'),'',registry),null);
 assert.equal(runtime.resolveReturn(new URL(site+'?sq_from=links&sq_path=%2Falice'),'',registry).href,'https://links.softqira.com/alice');
});
test('outbound main anchor rewrites preserve href query and fragment without private source query',()=>{
 const html='<a href="https://www.softqira.com/apps?x=1#discover">Main</a><a href="https://accounts.softqira.com/login?return=links">Login</a><a href="https://softqira.com.evil.test/">Bad</a>';
 const out=helpers.addAppReturnLinks(html,'links','/dashboard/settings?secret=1');
 assert.match(out,/https:\/\/www\.softqira\.com\/apps\?x=1&amp;sq_from=links&amp;sq_path=%2Fdashboard%2Fsettings#discover/);
 assert.match(out,/href="https:\/\/accounts\.softqira\.com\/login\?return=links"/);
 assert.match(out,/href="https:\/\/softqira\.com\.evil\.test\/"/);
 assert.doesNotMatch(out,/secret/);
});
test('banner is hidden by default and placed inside main content without modifying header',()=>{
 const html='<html><head></head><body class="sq-liquid"><header class="top sq-public-header">Site</header><main class="shell"><h1>Home</h1></main></body></html>';
 const out=helpers.renderAppReturnBanner(html,registry);
 assert.match(out,/<header class="top sq-public-header">Site<\/header><main class="shell"><aside[^>]*hidden[^>]*>/);
 assert.match(out,/Cancel/);assert.match(out,/app-return\.js/);assert.match(out,/app-return\.css/);
 assert.equal(helpers.renderAppReturnBanner(out,registry),out);
});
