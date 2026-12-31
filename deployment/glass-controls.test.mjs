import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFile} from 'node:fs/promises';

test('glass picker keeps select values and native change/input events', async()=>{
  const source=await readFile('assets/glass-controls.js','utf8');
  assert.match(source,/select\.classList\.add\('sq-glass-select-native'\)/);
  assert.match(source,/select\.selectedIndex=index/);
  assert.match(source,/select\.dispatchEvent\(new Event\('input',\{bubbles:true\}\)\)/);
  assert.match(source,/select\.dispatchEvent\(new Event\('change',\{bubbles:true\}\)\)/);
  assert.match(source,/select\.addEventListener\('invalid'/);
  assert.match(source,/optionDisabled\(option\)/);
  assert.match(source,/trigger\.setAttribute\('role', 'combobox'\)/);
  assert.match(source,/list\.setAttribute\('role', 'listbox'\)/);
  assert.doesNotMatch(source,/window\.(?:alert|confirm|prompt)\s*=/);
});

test('central auth error paths use branded alerts and remain awaited', async()=>{
  for(const path of ['shared/auth/platform.js','assets/platform.js']){
    const source=await readFile(path,'utf8');
    assert.match(source,/await platformAlert\(e\.message\)/);
    assert.match(source,/await platformAlert\(e\.message\|\|'Central sign-in failed/);
    assert.match(source,/await platformAlert\(e\.message\|\|'Saving unavailable/);
    assert.doesNotMatch(source,/(?:^|[;{}\s])(?:window\.)?alert\(e\.message/);
  }
});
