import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
const read=name=>fs.readFile(new URL(name,import.meta.url),'utf8');
test('Liquid Account material is bundled into both sign-in and profile styles before reveal',async()=>{
  const [html,worker,style]=await Promise.all([read('./index.html'),read('./preview.mjs'),read('./liquid-account.css')]);
  assert.match(worker,/import liquidCss from '\.\/liquid-account\.css'/);
  assert.match(worker,/profileCss[\s\S]*\+liquidCss/);
  assert.match(worker,/\[css\+'\\n'\+liquidCss\+'\\n'\+brandStyles,'text\/css'\]/);
  assert.match(html,/href="\/style\.css\?v=glass2"/);
  assert.match(html,/href="\/profile-layout\.css\?v=glass2"/);
  assert.match(style,/color-scheme:light/);
  assert.match(style,/prefers-reduced-transparency/);
  assert.match(style,/prefers-reduced-motion/);
});
test('Signed-out dock has five links, Categories and profile icon, never an uploaded image',async()=>{
  const html=await read('./index.html');
  const dock=html.match(/<nav class="mobile sq-public-nav"[^>]*>[\s\S]*?<\/nav>/)?.[0];
  assert.ok(dock);
  assert.equal((dock.match(/data-site-nav="/g)||[]).length,5);
  assert.match(dock,/data-site-nav="categories" href="https:\/\/www\.softqira\.com\/categories\/"/);
  assert.match(dock,/data-site-nav="profile"[^>]*>[\s\S]*?<svg/);
  assert.doesNotMatch(dock,/<img/);
  assert.match(html,/<main id="account-login" hidden>/);
});

test('Account editable and read-only fields have a rounded raised lens and fixed viewport artwork',async()=>{
  const style=await read('./liquid-account.css');
  assert.match(style,/body::before\{[^}]*position:fixed[^}]*data:image\/svg\+xml/);
  assert.match(style,/--sq-ac-lens:radial-gradient\(/);
  assert.match(style,/#account-login input:not\(\[type=file\]\)[\s\S]*?background:var\(--sq-ac-lens\);border:1px solid #fff;border-radius:23px/);
  assert.match(style,/\.profile-fields input\[readonly\],[\s\S]*?background:radial-gradient\(/);
  assert.match(style,/\.field input:not\(\[type=file\]\):focus,[\s\S]*?box-shadow:var\(--sq-ac-field-edge\),0 0 0 2px var\(--sq-ac-focus\)/);
  assert.match(style,/\.sq-header-signout\{width:44px;height:44px;min-width:44px;border-radius:50%/);
});
