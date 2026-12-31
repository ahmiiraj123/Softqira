import test from 'node:test';
import assert from 'node:assert/strict';
import {smartTheme,themePalettes,applyThemePalette,normalizeDesign,designDefaults} from './customization.mjs';
import {communityPublicHTML} from './community.mjs';
import {customizationClient} from './customization-client.mjs';
test('smart theme combines curated palettes and meaningful layouts, does not repeat palette',()=>{
 let d=designDefaults();const seen=new Set(),rng=()=>0.4;
 for(let i=0;i<30;i++){const next=smartTheme(d,rng);assert.notDeepEqual([next.color1,next.color2],[d.color1,d.color2]);assert.equal(next.backgroundMode,'gradient');assert.deepEqual(next,normalizeDesign(next));assert.equal(next.refraction,0);seen.add(next.color1);d=next}assert.ok(seen.size>1);
});
test('basic palette applies readable coordinated colors without changing geometry',()=>{for(const p of themePalettes){const d=applyThemePalette({...designDefaults(),cardRadius:31,columns:2},p);assert.equal(d.cardRadius,31);assert.equal(d.columns,2);assert.equal(d.textColor,p.text);assert.equal(d.linksColor,p.text);assert.equal(d.color1,p.colors[0]);assert.equal(d.color2,p.colors[1])}});
test('public actions contain share, message and subscribe in one row with decorative SVG icons',()=>{const markup=communityPublicHTML('alice',true,'<button data-share>Share</button>');assert.match(markup,/class="sq-public-action-row"/);assert.match(markup,/data-share>Share<\/button>.*data-community-action="message".*<svg.*<span>Message<\/span>.*data-community-action="subscribe".*<svg.*<span>Subscribe<\/span>/);assert.doesNotMatch(communityPublicHTML('alice',false),/data-community-action="message"/)});
test('appearance offers smart theme and hides all advanced groups initially',()=>{assert.match(customizationClient,/Smart Theme/);assert.match(customizationClient,/Advanced settings/);assert.doesNotMatch(customizationClient,/background\.parentElement\.open=true/)});
