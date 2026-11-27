import {DatabaseSync} from 'node:sqlite';
import {randomBytes,createHash} from 'node:crypto';
import {configuredQuiz} from './content.mjs';
export const quiz=configuredQuiz();
export const promiseText='I promise not to cheat by searching the answers.';
export const updatesText='Yes, feed my inner nerd. Send me tech news and SuperNerds updates, not sales pitches.';
const hash=x=>createHash('sha256').update(x).digest('hex');
const token=()=>randomBytes(24).toString('hex');
export class Game {
 constructor(path,{now=()=>Date.now()}={}){this.now=now;this.db=new DatabaseSync(path);this.db.exec('PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS state(id INTEGER PRIMARY KEY, body TEXT);');if(!this.db.prepare('SELECT * FROM state').get())this.save({bankVersion:3,version:0,phase:'lobby',q:0,revealed:[],teams:[],answers:{},adjustments:{},audit:[],paused:false,deadline:null});this.migrateGames();this.migrateVotes();}
 migrateGames(){
 this.db.exec('CREATE TABLE IF NOT EXISTS games(id TEXT PRIMARY KEY,definition TEXT,archived_at INTEGER,snapshot TEXT); CREATE TABLE IF NOT EXISTS focus_events(id TEXT PRIMARY KEY,game_id TEXT,team_id TEXT,q INTEGER,at INTEGER); CREATE INDEX IF NOT EXISTS focus_player ON focus_events(game_id,team_id,at);');
 this.tx(s=>{
  if(s.gameId)return;
  if(s.teams.length||Object.keys(s.answers||{}).length)throw Error('Legacy data found. Restore with the archived application before migrating; refusing to replace results.');
  this.db.prepare('INSERT OR IGNORE INTO games VALUES(?,?,NULL,NULL)').run(quiz.id,JSON.stringify(quiz));
  Object.assign(s,{gameId:quiz.id,phase:'lobby',q:0,revealed:[],teams:[],answers:{},adjustments:{},audit:[],timers:{},paused:false,deadline:null,remaining:null,version:s.version+1});
 });
 const active=this.read();
 if(active.gameId===quiz.id&&active.phase==='lobby'&&!active.teams.length&&Object.keys(active.answers).length===0)this.db.prepare('UPDATE games SET definition=? WHERE id=? AND archived_at IS NULL').run(JSON.stringify(quiz),quiz.id);
 this.definition=JSON.parse(this.db.prepare('SELECT definition FROM games WHERE id=?').get(this.read().gameId).definition);
 }
 promotion(){return this.definition.nextEvent??(this.definition.id===quiz.id?quiz.nextEvent:null)}
 questionNumber(q){return this.definition.questions.slice(0,q+1).filter(q=>!q.warmup).length}
 rankingAfter(q){return (this.definition.leaderboardAfter??[5]).includes(this.questionNumber(q))}
 games(){return this.db.prepare('SELECT id,definition,archived_at FROM games').all().map(r=>({id:r.id,title:JSON.parse(r.definition).title,archivedAt:r.archived_at}))}
 archive(id){const r=this.db.prepare('SELECT * FROM games WHERE id=? AND archived_at IS NOT NULL').get(id);if(!r)throw Error('Archive not found');const state=JSON.parse(r.snapshot);return {definition:JSON.parse(r.definition),state:{phase:state.phase,q:state.q,revealed:state.revealed,answers:state.answers,adjustments:state.adjustments,audit:state.audit,teams:state.teams.map(({id,name,avatar})=>({id,name,avatar}))}}}
 open(s,q){const question=this.definition.questions[q];if(!question||question.draft||!question.prompt)throw Error('Question '+q+' has not been supplied yet');s.q=q;s.phase='open';s.paused=false;s.remaining=null;s.deadline=this.now()+(s.timers[q]??question.timerSeconds??30)*1000}
 focus(credential,q,id){
  const s=this.read(),t=this.team(s,credential);
  if(typeof id!=='string'||!/^[a-zA-Z0-9-]{8,80}$/.test(id)||!Number.isInteger(q))throw Error('Invalid event');
  if(s.phase!=='open'||s.paused||s.q!==q)return {recorded:false};
  const latest=this.db.prepare('SELECT at FROM focus_events WHERE game_id=? AND team_id=? ORDER BY at DESC LIMIT 1').get(s.gameId,t.id);
  if(latest&&this.now()-latest.at<1000)return {recorded:false};
  this.db.prepare('INSERT OR IGNORE INTO focus_events VALUES(?,?,?,?,?)').run(id,s.gameId,t.id,q,this.now());return {recorded:true};
 }
 migrateVotes(){
  this.db.exec('CREATE TABLE IF NOT EXISTS votes(game_id TEXT,team_id TEXT,q INTEGER,choice INTEGER,PRIMARY KEY(game_id,team_id,q)); CREATE TABLE IF NOT EXISTS answer_receipts(id TEXT PRIMARY KEY,game_id TEXT,team_id TEXT,q INTEGER,choice INTEGER);');
  const s=this.read();
  this.db.exec('BEGIN IMMEDIATE');
  try{
   this.externalAnswers=true;
   this.save(s);
   this.db.exec('COMMIT');this.cached=s;
  }catch(e){this.db.exec('ROLLBACK');this.cached=null;throw e}
 }
 state(){
  if(!this.cached){
   const s=JSON.parse(this.db.prepare('SELECT body FROM state WHERE id=1').get().body);
   if(s.answersExternal)s.answers=Object.fromEntries(this.db.prepare('SELECT team_id,q,choice FROM votes WHERE game_id=?').all(s.gameId).map(r=>[r.team_id+':'+r.q,r.choice]));
   this.cached=s;
  }
  return this.cached;
 }
 read(){return structuredClone(this.state())}
 save(s){
  if(this.externalAnswers||s.answersExternal){
   const previous=new Map(this.db.prepare('SELECT team_id,q,choice FROM votes WHERE game_id=?').all(s.gameId).map(r=>[r.team_id+':'+r.q,r]));
   const upsert=this.db.prepare('INSERT INTO votes VALUES(?,?,?,?) ON CONFLICT(game_id,team_id,q) DO UPDATE SET choice=excluded.choice');
   for(const [key,choice] of Object.entries(s.answers)){
    const pos=key.lastIndexOf(':'),team=key.slice(0,pos),q=Number(key.slice(pos+1));
    if(previous.get(key)?.choice!==choice)upsert.run(s.gameId,team,q,choice);previous.delete(key);
   }
   for(const r of previous.values())this.db.prepare('DELETE FROM votes WHERE game_id=? AND team_id=? AND q=?').run(s.gameId,r.team_id,r.q);
   const {answers,...metadata}=s;metadata.answersExternal=true;
   this.db.prepare('INSERT OR REPLACE INTO state VALUES(1,?)').run(JSON.stringify(metadata));s.answersExternal=true;
  }else this.db.prepare('INSERT OR REPLACE INTO state VALUES(1,?)').run(JSON.stringify(s));
  this.cached=null;this.rankCache=null;
 }
 tx(fn){this.db.exec('BEGIN IMMEDIATE');try{const s=this.read(),result=fn(s);this.save(s);this.db.exec('COMMIT');this.cached=s;return result}catch(e){this.db.exec('ROLLBACK');this.cached=null;this.rankCache=null;throw e}}
 join(name,avatar,registration={}){return this.tx(s=>{name=String(name||'').trim();if(!name||name.length>32||!Number.isInteger(avatar)||avatar<0||avatar>11)throw Error('Enter a team name and avatar');if(s.phase==='winner')throw Error('This game has ended; use recovery to view your result');if(s.teams.some(t=>t.name.toLowerCase()===name.toLowerCase()))throw Error('That team name is taken');const email=String(registration.email||'').trim().toLowerCase();
if(email.length>254||!/^\S+@[^\s@]+\.[^\s@]+$/.test(email))throw Error('Enter a valid email address');
if(registration.promise!==true)throw Error('Please accept the no-searching promise');
if(s.teams.some(t=>t.email===email))throw Error('Email already registered; use your recovery code');
if(s.teams.length>=250)throw Error('This game is full');
const credential=token(),code=randomBytes(5).toString('hex').toUpperCase();const t={id:token(),name,avatar,email,promise:true,updates:registration.updates===true,consentAt:this.now(),consentVersion:2,promiseText,updatesText,credential:hash(credential),recovery:hash(code)};s.teams.push(t);return {id:t.id,credential,code,gameId:s.gameId}})}
 team(s,credential){const digest=hash(String(credential||'')),t=s.teams.find(t=>t.credential===digest);if(!t)throw Error('Session expired. Recover your team.');return t}
 recover(code,id){return this.tx(s=>{const t=id?s.teams.find(t=>t.id===id):s.teams.find(t=>t.recovery===hash(String(code||'').trim().toUpperCase()));if(!t)throw Error('Recovery code not found');const credential=token(),nextCode=randomBytes(5).toString('hex').toUpperCase();t.credential=hash(credential);t.recovery=hash(nextCode);s.audit.push({at:this.now(),action:'recovery',team:t.id});return {id:t.id,credential,code:nextCode,gameId:s.gameId}})}
 tick(){const s=this.state();if(s.paused||!s.deadline||this.now()<s.deadline||!['open','countdown'].includes(s.phase))return false;return this.tx(s=>{s.phase='reveal';s.revealed=[...new Set([...s.revealed,s.q])];s.deadline=null;s.remaining=null;s.version++;return true})}
 answer(credential,q,choice,requestId){
  this.tick();const s=this.state(),t=this.team(s,credential);
  if(!Number.isInteger(q)||!Number.isInteger(choice)||!this.definition.questions[q]?.options[choice])throw Error('Invalid answer');
  if(requestId!==undefined&&(typeof requestId!=='string'||!/^[a-zA-Z0-9-]{8,80}$/.test(requestId)))throw Error('Invalid answer receipt');
  if(requestId){
   const receipt=this.db.prepare('SELECT * FROM answer_receipts WHERE id=?').get(requestId);
   if(receipt){
    if(receipt.game_id!==s.gameId||receipt.team_id!==t.id||receipt.q!==q||receipt.choice!==choice)throw Error('Answer receipt conflict');
    return {saved:true,choice:s.answers[t.id+':'+q],q,replayed:true};
   }
  }
  if(s.phase!=='open'||s.paused||q!==s.q)throw Error('Voting is closed');
  this.db.exec('BEGIN IMMEDIATE');
  try{
   this.db.prepare('INSERT INTO votes VALUES(?,?,?,?) ON CONFLICT(game_id,team_id,q) DO UPDATE SET choice=excluded.choice').run(s.gameId,t.id,q,choice);
   if(requestId)this.db.prepare('INSERT INTO answer_receipts VALUES(?,?,?,?,?)').run(requestId,s.gameId,t.id,q,choice);
   this.db.exec('COMMIT');
  }catch(e){this.db.exec('ROLLBACK');throw e}
  s.answers[t.id+':'+q]=choice;this.rankCache=null;
  return {saved:true,choice,q};
 }
 command(action,version,payload={}){this.tick();return this.tx(s=>{if(version!==s.version)return {stale:true};const q=s.q;
 if(action==='next'){
 if(s.phase==='lobby')this.open(s,0);
 else if(s.phase==='locked'){s.phase='countdown';s.deadline=this.now()+3000;s.paused=false}
 else if(s.phase==='reveal'){
  if(q===this.definition.questions.length-1){s.phase=this.promotion()?'promotion':'winner';s.deadline=null}
  else if(this.rankingAfter(q)){s.phase='leaderboard';s.deadline=null}
  else this.open(s,q+1);
 }
 else if(s.phase==='leaderboard')this.open(s,q+1);
 else if(s.phase==='promotion'){s.phase='winner';s.deadline=null}
 else throw Error('Lock and reveal before continuing');
 }else if(action==='lock'){if(s.phase!=='open')throw Error('Voting is not open');s.phase='locked';s.deadline=null;s.paused=false}
 else if(action==='reveal'){if(s.phase!=='locked')throw Error('Use Next for the delayed reveal round');s.phase='countdown';s.deadline=this.now()+3000;s.paused=false}
 else if(action==='leaderboard'){if(s.phase!=='reveal'||!(this.rankingAfter(q)||q===this.definition.questions.length-1))throw Error('Rankings follow configured milestones or the final question');s.phase=q===this.definition.questions.length-1?(this.promotion()?'promotion':'winner'):'leaderboard'}
 else if(action==='pause'){if(!['open','countdown'].includes(s.phase))throw Error('Nothing to pause');s.paused=!s.paused;if(s.paused)s.remaining=Math.max(0,s.deadline-this.now());else s.deadline=this.now()+(s.remaining||0)}
 else if(action==='previous'){if(q===0)throw Error('Already at first question');s.q--;s.phase=s.revealed.includes(s.q)?'reveal':'locked';s.deadline=null;s.paused=false}
 else if(action==='reopen'){if(!Number.isInteger(payload.q)||payload.q<0||payload.q>=this.definition.questions.length)throw Error('Invalid question');this.open(s,payload.q)}
 else if(action==='timer'){if(!Number.isInteger(payload.q)||!this.definition.questions[payload.q]||!Number.isInteger(payload.seconds)||payload.seconds<10||payload.seconds>600)throw Error('Choose a question and 10–600 seconds');if(['open','countdown'].includes(s.phase)&&payload.q===q)throw Error('Lock this question before changing its timer');s.timers[payload.q]=payload.seconds}
 else if(action==='correct'){if(!s.teams.some(t=>t.id===payload.team)||!Number.isInteger(payload.q)||!Number.isInteger(payload.choice)||!this.definition.questions[payload.q]?.options[payload.choice])throw Error('Invalid correction');s.answers[`${payload.team}:${payload.q}`]=payload.choice}
 else if(action==='points'){if(!s.teams.some(t=>t.id===payload.team)||!Number.isInteger(payload.points)||Math.abs(payload.points)>100)throw Error('Invalid points');s.adjustments[payload.team]=payload.points}
 else if(action==='reset'){if(payload.confirm!=='RESET')throw Error('Confirmation required');this.db.prepare('DELETE FROM focus_events WHERE game_id=?').run(s.gameId);this.db.prepare('DELETE FROM answer_receipts WHERE game_id=?').run(s.gameId);Object.assign(s,{phase:'lobby',q:0,revealed:[],teams:[],answers:{},adjustments:{},paused:false,deadline:null})}
 else throw Error('Unknown command');
 s.revealed=[...new Set(s.revealed)];s.version++;s.audit.push({at:this.now(),action,payload});s.audit=s.audit.slice(-500);return {ok:true};})}
 view(credential,host=false,screen=false){
 this.tick();const s=this.state(),def=this.definition,q=def.questions[s.q],revealed=s.revealed.includes(s.q),me=credential?this.team(s,credential):null;
 const ranks=this.rankCache??=s.teams.map(t=>({id:t.id,name:t.name,avatar:t.avatar,score:s.revealed.reduce((sum,i)=>sum+(s.answers[t.id+':'+i]===def.questions[i]?.correctIndex?(def.questions[i]?.points||0):0),s.adjustments[t.id]||0)})).sort((a,b)=>b.score-a.score);
 ranks.forEach((t,i)=>t.rank=i&&ranks[i-1].score===t.score?ranks[i-1].rank:i+1);
 let visible=screen?ranks.slice(0,s.phase==='lobby'?12:10):['leaderboard','winner'].includes(s.phase)?ranks.slice(0,10):[];
 const own=me?ranks.find(t=>t.id===me.id):null;if(own&&!visible.some(t=>t.id===me.id))visible.push(own);
 return {...(s.phase==='promotion'?{nextEvent:this.promotion()}:{}),version:s.version,gameId:s.gameId,title:def.title,phase:s.phase,q:s.q,questionCount:def.questions.length,questionNumber:this.questionNumber(s.q),hasWarmup:!!def.questions[0].warmup,hasPromotion:!!this.promotion(),leaderboardNext:this.rankingAfter(s.q),scoredCount:def.questions.filter(q=>!q.warmup).length,ready:!def.questions.some(q=>q.draft),paused:s.paused,deadline:s.deadline,remaining:s.remaining,serverTime:this.now(),playerCount:s.teams.length,answeredCount:s.teams.filter(t=>s.answers[t.id+':'+s.q]!==undefined).length,winnerCount:ranks.filter(t=>t.rank===1).length,
 question:{prompt:q.prompt,options:q.options,questionImage:q.questionImage,optionImages:q.optionImages,points:q.points,warmup:!!q.warmup,timerSeconds:s.timers[s.q]??q.timerSeconds??30,...(s.phase==='reveal'&&revealed?{correctIndex:q.correctIndex,revealFact:q.revealFact,revealImage:q.revealImage,revealMedia:q.revealMedia,revealPresentation:q.revealPresentation,distribution:q.options.map((_,i)=>s.teams.filter(t=>s.answers[t.id+':'+s.q]===i).length)}:{})},
 teams:visible,me:me?{id:me.id,name:me.name,answer:s.answers[me.id+':'+s.q]}:null,
 ...(host?{answers:s.answers,players:ranks,hostNotes:[q.hostNotes,...(q.sources||[])].filter(Boolean).join('\n'),games:this.games(),timers:def.questions.map((q,i)=>({q:i,label:q.warmup?'Warm-up':'Q'+this.questionNumber(i),seconds:s.timers[i]??q.timerSeconds??30,draft:!!q.draft})),focusCounts:this.db.prepare('SELECT team_id,count(*) AS count FROM focus_events WHERE game_id=? GROUP BY team_id').all(s.gameId)}:{})};
 }
}
