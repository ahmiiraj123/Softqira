import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
import {loadInbox,markInboxRead} from './inbox.mjs';
import {onOrAfter,nextOccurrence} from './recurring.mjs';
const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
test('cross-circle inbox isolates participants, tracks decisions and retains pending after read',async()=>{
 const db=new PGlite();
 try{
 await db.exec(`CREATE SCHEMA hisab;
 CREATE TABLE hisab.families(id uuid PRIMARY KEY,name text,archived_at timestamptz);
 CREATE TABLE hisab.members(id uuid PRIMARY KEY,family uuid,name text,account_identity uuid,created_at timestamptz,left_at timestamptz);
 CREATE TABLE hisab.entries(id uuid PRIMARY KEY,family uuid,sender uuid,recipient uuid,creator uuid,currency text,amount integer,status text,recurring_id uuid,created_at timestamptz,decided_at timestamptz);
 CREATE TABLE hisab.recurring_payments(id uuid PRIMARY KEY,family uuid,creator uuid,approver uuid,currency text,amount integer,status text,created_at timestamptz,decided_at timestamptz,stopped_by uuid);`);
 await db.exec(await readFile(new URL('./inbox-migration.sql',import.meta.url),'utf8'));
 const f1=id(1),f2=id(2),f3=id(3),a=id(10),b=id(11),a2=id(12),b2=id(13),c=id(14),d=id(15),outsider=id(16);
 for(const [f,n] of [[f1,'Family one'],[f2,'Family two'],[f3,'Private']])await db.query('INSERT INTO hisab.families(id,name) VALUES($1,$2)',[f,n]);
 for(const [i,f,n,root] of [[a,f1,'A',null],[b,f1,'B',null],[a2,f2,'A',a],[b2,f2,'B',b],[c,f3,'C',null],[d,f3,'D',null]])await db.query("INSERT INTO hisab.members(id,family,name,account_identity,created_at) VALUES($1,$2,$3,$4,date_trunc('day',now())-interval '2 days')",[i,f,n,root]);
 await db.query("UPDATE hisab.members SET created_at=date_trunc('day',now())-interval '1 day' WHERE id=$1",[b2]);
 for(const [i,f,s,r,creator,status,rec] of [[id(21),f1,b,a,b,'pending',null],[id(22),f2,b2,a2,b2,'pending',null],[id(23),f3,c,d,c,'pending',null],[id(24),f1,a,b,a,'confirmed',null],[id(25),f1,b,a,b,'confirmed',id(50)],[id(26),f1,a,b,b,'confirmed',null],[id(27),f2,b2,a2,b2,'cancelled',null]])await db.query("INSERT INTO hisab.entries VALUES($1,$2,$3,$4,$5,'GBP',1000,$6,$7,now()-interval '1 day',CASE WHEN $6='pending' THEN NULL ELSE now()-interval '1 hour' END)",[i,f,s,r,creator,status,rec]);
 await db.query("INSERT INTO hisab.recurring_payments(id,family,creator,approver,currency,amount,status,created_at) VALUES($1,$2,$3,$4,'PKR',1000,'pending',now())",[id(50),f2,b2,a2]);
 let inbox=await loadInbox(db,a);
 assert.equal(inbox.pending,3);assert.equal(inbox.unread,5);assert.ok(inbox.items.some(x=>x.kind==='member_joined'));
 assert.equal(inbox.items.filter(x=>x.actionable).length,3);assert.ok(inbox.items.every(x=>x.circle_id!==f3));assert.ok(inbox.items.some(x=>x.kind==='recurring_recorded'));
 assert.equal((await loadInbox(db,outsider)).items.length,0);
 assert.equal((await loadInbox(db,b)).pending,0);
 const snapshot=new Date(inbox.snapshotAt).toISOString();
 inbox=await markInboxRead(db,a,snapshot);assert.equal(inbox.pending,3);assert.equal(inbox.unread,0);
 await db.query("UPDATE hisab.entries SET status='confirmed',decided_at=now() WHERE id=$1",[id(21)]);
 assert.equal((await loadInbox(db,a)).pending,2);
 assert.ok((await loadInbox(db,b)).items.some(x=>x.kind==='payment_confirmed'&&x.target===id(21)));
 await assert.rejects(markInboxRead(db,a,'not-a-date'),/Refresh notifications/);
 }finally{await db.close()}
});
test('monthly calendar anchors survive shorter months; approval skips past occurrences',()=>{
 assert.equal(nextOccurrence('2026-01-31','monthly','2026-01-31'),'2026-02-28');
 assert.equal(nextOccurrence('2026-01-31','monthly','2026-02-28'),'2026-03-31');
 assert.equal(onOrAfter('2026-01-01','monthly','2026-03-04'),'2026-04-01');
});
