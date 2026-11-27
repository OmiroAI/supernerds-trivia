import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {HostSessions} from './host-sessions.mjs';
test('host credential persists after database reopening and is revoked by PIN change',()=>{
 const dir=mkdtempSync(join(tmpdir(),'host-session-')),path=join(dir,'test.sqlite');
 let db=new DatabaseSync(path),sessions=new HostSessions(db,'123456');
 const token=sessions.create();assert.ok(sessions.has(token));assert.equal(sessions.has('wrong'),false);
 assert.notEqual(db.prepare('SELECT token_hash FROM host_sessions').get().token_hash,token);
 db.close();db=new DatabaseSync(path);sessions=new HostSessions(db,'123456');assert.ok(sessions.has(token));
 sessions=new HostSessions(db,'654321');assert.equal(sessions.has(token),false);
 db.close();rmSync(dir,{recursive:true});
});
