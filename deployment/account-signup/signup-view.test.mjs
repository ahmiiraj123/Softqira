import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {renderSignupPage} from './signup-view.mjs';
test('signup uses exact Accounts shell, logo, dock and liquid styles, with every field retained',()=>{const shell=readFileSync(new URL('../../accounts-source/index.html',import.meta.url),'utf8'),form=readFileSync(new URL('./signup.html',import.meta.url),'utf8'),html=renderSignupPage(shell,form);
 assert.match(html,/<main id="account-login">/);assert.doesNotMatch(html,/id="account-bootstrap"/);assert.match(html,/class="account-layout"/);assert.match(html,/class="account-header"/);assert.match(html,/class="account-intro"/);assert.match(html,/class="card" aria-labelledby="heading"/);assert.match(html,/class="mobile sq-public-nav"/);assert.match(html,/liquid-optics\.js/);assert.match(html,/\/style\.css/);for(const field of ['name','username','email','phone','password'])assert.match(html,new RegExp('name="'+field+'"'));for(const id of ['verify-email','profile-view','phone-reminder','deferred-verify','continue-account','status'])assert.match(html,new RegExp('id="'+id+'"'));assert.doesNotMatch(html,/<style>/);
});
