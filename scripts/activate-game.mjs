import {DatabaseSync} from 'node:sqlite';
import {existsSync,chmodSync} from 'node:fs';
import {resolve,dirname,join} from 'node:path';
import {readQuiz} from '../content.mjs';
if(!process.argv.includes('--server-stopped'))throw Error('Stop trivia first, then pass --server-stopped. Never switch a running server with cached state.');
const path=process.argv.slice(2).find(x=>!x.startsWith('--'))||process.env.QUIZ_PATH||'local/game.json';
const quiz=readQuiz(path),dbPath=resolve(process.env.DB_PATH||'data/game.sqlite');
if(!existsSync(dbPath))throw Error('No database yet. Start the application normally; it will use your quiz.');
const db=new DatabaseSync(dbPath),old=JSON.parse(db.prepare('SELECT body FROM state WHERE id=1').get().body);
if(quiz.id===old.gameId)throw Error('Give the new event a new id. To edit an empty lobby, restart instead.');
if(db.prepare('SELECT 1 FROM games WHERE id=?').get(quiz.id))throw Error('That game id already exists. Existing archives cannot be overwritten.');
process.umask(0o077);const backup=join(dirname(dbPath),'before-new-game-'+Date.now()+'.sqlite');
db.prepare('VACUUM INTO ?').run(backup);chmodSync(backup,0o600);
if(old.answersExternal)old.answers=Object.fromEntries(db.prepare('SELECT team_id,q,choice FROM votes WHERE game_id=?').all(old.gameId).map(v=>[v.team_id+':'+v.q,v.choice]));
const fresh={bankVersion:3,version:old.version+1,gameId:quiz.id,phase:'lobby',q:0,revealed:[],teams:[],adjustments:{},audit:[],timers:{},paused:false,deadline:null,remaining:null,answersExternal:true};
db.exec('BEGIN IMMEDIATE');
try{
 db.prepare('UPDATE games SET archived_at=?,snapshot=? WHERE id=?').run(Date.now(),JSON.stringify(old),old.gameId);
 db.prepare('INSERT INTO games VALUES(?,?,NULL,NULL)').run(quiz.id,JSON.stringify(quiz));
 db.prepare('UPDATE state SET body=? WHERE id=1').run(JSON.stringify(fresh));db.exec('COMMIT');
}catch(error){db.exec('ROLLBACK');throw error}finally{db.close()}
console.log('Previous event archived. Backup: '+backup+'. New empty lobby: '+quiz.title+'. Start with this quiz at QUIZ_PATH.');
