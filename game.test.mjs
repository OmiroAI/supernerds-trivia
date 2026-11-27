import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,writeFileSync,readdirSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {spawnSync} from 'node:child_process';
import {Game,quiz} from './game.mjs';
const setup=t=>{const dir=mkdtempSync(join(tmpdir(),'trivia-test-'));let now=100000;const g=new Game(join(dir,'game.sqlite'),{now:()=>now});g.advance=n=>{now+=n;g.tick()};t.after(()=>{g.db.close();rmSync(dir,{recursive:true,force:true})});return g};
const cmd=(g,a,p={})=>g.command(a,g.read().version,p);
const register=(g,name='Player')=>g.join(name,0,{email:name+'@example.test',promise:true,updates:false});
test('registration validates email, duplicate names and consent without exposing personal data',t=>{
 const g=setup(t);assert.throws(()=>g.join('Bad',0,{}),/email/);assert.throws(()=>g.join('Bad',0,{email:'a@example.test'}),/promise/);
 const a=register(g);assert.throws(()=>register(g),/taken/);assert.throws(()=>g.join('Other',0,{email:'player@example.test',promise:true}),/already/);
 assert.equal(g.read().teams[0].updates,false);const view=JSON.stringify(g.view(a.credential));assert.ok(!view.includes('@example.test')&&!view.includes('consentAt'));
});
test('all questions play through configurable rankings, ties, corrections and final winner',t=>{
 const g=setup(t),a=register(g,'A'),b=register(g,'B');cmd(g,'next');
 for(let i=0;i<quiz.questions.length;i++){
  assert.equal(g.read().q,i);assert.equal(g.view(a.credential).question.correctIndex,undefined);
  g.answer(a.credential,i,quiz.questions[i].correctIndex);g.answer(b.credential,i,quiz.questions[i].correctIndex);
  g.advance(quiz.questions[i].timerSeconds*1000);assert.equal(g.read().phase,'reveal');cmd(g,'next');
  if(g.read().phase==='leaderboard'){assert.equal(i,2);cmd(g,'next')}
 }
 assert.equal(g.read().phase,'winner');assert.deepEqual(g.view(null,true).players.map(p=>[p.score,p.rank]),[[5,1],[5,1]]);
 cmd(g,'correct',{team:a.id,q:1,choice:1});assert.equal(g.view(a.credential).teams.find(p=>p.id===a.id).score,4);
 cmd(g,'reopen',{q:1});g.answer(a.credential,1,0);cmd(g,'lock');assert.throws(()=>g.answer(a.credential,1,1),/closed/);cmd(g,'next');g.advance(3000);
 assert.equal(g.view(a.credential).teams.find(p=>p.id===a.id).score,5);cmd(g,'points',{team:b.id,points:2});assert.equal(g.view(null,true).players[0].score,7);
});
test('changes, pause, timer expiry and double-tap transitions are idempotent',t=>{
 const g=setup(t),a=register(g);cmd(g,'timer',{q:0,seconds:45});const version=g.read().version;g.command('next',version);assert.equal(g.command('next',version).stale,true);
 g.answer(a.credential,0,0,'first-choice');g.answer(a.credential,0,1,'last-choice');cmd(g,'pause');g.advance(60000);assert.equal(g.read().phase,'open');assert.throws(()=>g.answer(a.credential,0,2));
 cmd(g,'pause');g.advance(44999);assert.equal(g.view(a.credential).question.correctIndex,undefined);g.advance(1);assert.equal(g.read().phase,'reveal');assert.equal(g.view(a.credential).teams[0].score,0);
 assert.equal(g.answer(a.credential,0,0,'first-choice').choice,1);assert.throws(()=>g.answer(a.credential,0,2,'late-choice'),/closed/);assert.equal(g.tick(),false);
});
test('recovery transfers access; repeated focus signals do not penalize a player',t=>{
 const g=setup(t),a=register(g);cmd(g,'next');g.focus(a.credential,0,'focus-12345');g.advance(1100);g.focus(a.credential,0,'focus-12345');
 assert.equal(g.view(null,true).focusCounts[0].count,1);g.answer(a.credential,0,1);const replacement=g.recover(a.code);
 assert.throws(()=>g.answer(a.credential,0,0),/expired/);assert.equal(g.view(replacement.credential).me.answer,1);
});
test('200 players retain bounded views and correct scoring through restart',t=>{
 const g=setup(t),players=Array.from({length:200},(_,i)=>register(g,'Player'+i));cmd(g,'reopen',{q:1});
 players.forEach((p,i)=>g.answer(p.credential,1,i%4,'receipt-'+i));const deadline=g.read().deadline;
 const restored=new Game(g.db.location(),{now:()=>deadline});t.after(()=>restored.db.close());
 const screen=restored.view(null,true,true);assert.equal(screen.phase,'reveal');assert.deepEqual(screen.question.distribution,[50,50,50,50]);assert.equal(screen.players.filter(p=>p.score===1).length,50);
 assert.equal(screen.teams.length,10);assert.equal(restored.view(players[199].credential).teams.length,1);assert.equal(restored.read().teams.length,200);
 assert.equal(restored.answer(players[0].credential,1,0,'receipt-0').replayed,true);
});
test('content remains frozen after people join and no reveal details leak while voting',t=>{
 const g=setup(t),a=register(g);cmd(g,'next');for(const q of quiz.questions){cmd(g,'reopen',{q:q.id});const visible=g.view(a.credential).question;for(const k of ['correctIndex','revealFact','revealMedia','hostNotes','sources','revealPresentation'])assert.equal(visible[k],undefined)}
 const saved=g.read(),other=new Game(g.db.location(),{now:g.now});assert.deepEqual(other.read(),saved);other.db.close();
});
test('optional promotion and no-warm-up numbering work for arbitrary quiz lengths',t=>{
 const g=setup(t);g.definition=structuredClone(quiz);g.definition.questions=g.definition.questions.slice(1,3).map((q,id)=>({...q,id}));g.definition.nextEvent={title:'Another event',url:'https://example.com/event'};
 cmd(g,'next');assert.equal(g.view().questionNumber,1);assert.equal(g.view().hasWarmup,false);cmd(g,'reopen',{q:1});g.advance(30000);cmd(g,'next');assert.equal(g.view().phase,'promotion');cmd(g,'next');assert.equal(g.view().phase,'winner');
});
test('new event activation backs up and archives answers, then starts an empty lobby',t=>{
 const g=setup(t),a=register(g);cmd(g,'next');g.answer(a.credential,0,1,'saved-receipt');const path=g.db.location(),dir=resolve(path,'..'),file=join(dir,'next.json');
 writeFileSync(file,JSON.stringify({...quiz,id:'next-example',title:'Next example'}));
 const refused=spawnSync(process.execPath,['scripts/activate-game.mjs',file],{encoding:'utf8',env:{...process.env,DB_PATH:path}});assert.notEqual(refused.status,0);
 const result=spawnSync(process.execPath,['scripts/activate-game.mjs',file,'--server-stopped'],{encoding:'utf8',env:{...process.env,DB_PATH:path}});assert.equal(result.status,0,result.stderr);
 const after=new Game(path);t.after(()=>after.db.close());assert.equal(after.read().phase,'lobby');assert.equal(after.read().teams.length,0);assert.equal(after.read().gameId,'next-example');
 assert.equal(after.archive(quiz.id).state.answers[a.id+':0'],1);assert.equal(after.db.prepare('SELECT count(*) AS n FROM answer_receipts').get().n,1);assert.ok(readdirSync(dir).some(n=>n.startsWith('before-new-game-')));
});
