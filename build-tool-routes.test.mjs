import test from 'node:test';import assert from 'node:assert/strict';import {generateRoutes} from './build-tool-routes.mjs';
test('clean URLs automatically generated from public files',()=>assert.deepEqual(generateRoutes([{file:'tools/qr-generator.html',html:'<title>QR</title>'},{file:'tools/letter/index.html',html:'<title>Letter</title>'},{file:'tools/letter/help.html',html:'helper'},{file:'tools/helper.html',html:'<meta name="softqira-tool" content="false">'}]),[]));
test('reserved and duplicate paths fail closed',()=>{assert.throws(()=>generateRoutes([{file:'tools/admin.html',html:''}]));assert.throws(()=>generateRoutes([{file:'tools/example.html',html:''},{file:'tools/example/index.html',html:''}]));});

test('catalogue and built-in reel are not generic tool aliases',()=>assert.deepEqual(generateRoutes([{file:'tools/index.html',html:''},{file:'tools/reel/index.html',html:''},{file:'tools/QR_Generator.html',html:''}]),['/tools/qr-generator /tools/QR_Generator.html 200']));
