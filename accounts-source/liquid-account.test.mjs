import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
const read=name=>fs.readFile(new URL(name,import.meta.url),'utf8');
test('Liquid Account material is bundled into both sign-in and profile styles before reveal',async()=>{
  const [html,worker,style]=await Promise.all([read('./index.html'),read('./preview.mjs'),read('./liquid-account.css')]);
  assert.match(worker,/import liquidCss from '\.\/liquid-account\.css'/);
  assert.match(worker,/profileCss[\s\S]*\+liquidCss/);
  assert.match(worker,/\[css\+'\\n'\+liquidCss,'text\/css'\]/);
  assert.match(html,/href="\/style\.css\?v=glass1"/);
  assert.match(html,/href="\/profile-layout\.css\?v=glass1"/);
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
