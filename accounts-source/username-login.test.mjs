import test from 'node:test';
import assert from 'node:assert/strict';
import {hashPassword} from '@better-auth/utils/password';
import {createUsernameLogin} from './username-login.mjs';
test('username login checks real provider password format, does not expose email for bad credentials',async()=>{
 const password='test-fixture-strong-pass';const hash=await hashPassword(password);
 let allowed=true;
 const pool={async query(sql,args){if(sql.startsWith('INSERT INTO sq_rate'))return {rowCount:allowed?1:0};assert.ok(sql.includes('n."emailVerified"'));return {rows:args[0]==='fixture'?[{email:'fixture@example.invalid',password:hash}]:[]}}};
 const login=createUsernameLogin(pool,'https://provider.test');
 assert.deepEqual(await login('@Fixture',password),{email:'fixture@example.invalid'});
 assert.equal(await login('fixture','incorrect'),null);
 assert.equal(await login('missing',password),null);
 assert.equal(await login('https://example.invalid',password),null);
 allowed=false;assert.deepEqual(await login('fixture',password),{limited:true})
});
