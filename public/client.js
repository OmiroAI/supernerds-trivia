import {toggleSound,enableSound,audioState} from './audio.js';
const screen=location.pathname!='/play',avatars=['🤖','👾','🚀','🛸','🧠','🦖','🧙','⚡','🧪','🛰️','🎮','🐈'];
const $=id=>document.getElementById(id),esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let answerRevision=0;
let s,avatar=0,saving=false,busy=false,lastCommand=0,refreshing=false,refreshAgain=false,renderKey=null,clockOffset=0,clockRtt=Infinity,timerKey='',lastSeconds=Infinity,lastDeadlineRefresh=0,ws,lastAway=null;
let hostToken=screen?(localStorage.hostToken||sessionStorage.hostToken||''):'',team=null;
try{team=JSON.parse(localStorage.team||'null')}catch{localStorage.removeItem('team')}
// getRandomValues also works on a trusted LAN over plain HTTP.
function newRequestId(){const bytes=crypto.getRandomValues(new Uint8Array(16));return Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('')}
function notice(t){$('notice').textContent=t;$('notice').style.display='block';clearTimeout(notice.timeout);notice.timeout=setTimeout(()=>$('notice').style.display='none',7000)}
async function api(path,data){
 const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),path.startsWith('state')?3500:8000);
 try{
 const r=await fetch('/api/'+path,{method:data?'POST':'GET',headers:{'Content-Type':'application/json',...(screen&&hostToken?{Authorization:'Bearer '+hostToken}:{}),...(!screen&&team?{'X-Team-Token':team.credential}:{})},signal:controller.signal,body:data?JSON.stringify(data):undefined});
 const v=await r.json();if(!r.ok){const error=Error(v.error||'Request failed');error.status=r.status;throw error}return v;
 }finally{clearTimeout(timeout)}
}
async function saveAnswer(q,choice){
 const requestId=newRequestId();
 for(let attempt=0;attempt<3;attempt++){
  try{return await api('answer',{q,choice,requestId})}
  catch(e){if(e.status&&e.status<500)throw e;if(attempt===2)throw e;notice('Connection interrupted — checking your vote…');await new Promise(r=>setTimeout(r,300+attempt*400))}
 }
}
function remember(v){team=v;localStorage.team=JSON.stringify(v);renderKey=null;$('app').innerHTML='';notice('Keep your recovery code: '+v.code)}
async function refresh(){
 if(refreshing||saving){refreshAgain=true;return}refreshing=true;const revision=answerRevision;
 try{
 const sent=Date.now(),next=await api('state'+(screen?'?screen=1':'')),received=Date.now(),rtt=received-sent;
 if(rtt<=clockRtt){clockRtt=rtt;clockOffset=next.serverTime-(sent+received)/2}
 if(saving||revision!==answerRevision){refreshAgain=true;return}
 s=next;if(hostToken&&!s.answers){hostToken='';localStorage.removeItem('hostToken');sessionStorage.removeItem('hostToken')}
 $('connection').textContent='Connected';render();
 }catch(e){
 $('connection').textContent='Reconnecting…';
 if(e.message.includes('Session expired')){localStorage.removeItem('team');team=null;renderKey=null;$('app').innerHTML='';notice('This session ended. Register or recover your player.');refreshAgain=true}
 }finally{refreshing=false;if(refreshAgain&&!saving){refreshAgain=false;refresh()}}
}
function timerSeconds(){
 if(!s)return 0;
 const key=[s.q,s.phase,s.deadline,s.paused].join(':');
 let n=Math.ceil(Math.max(0,s.paused?s.remaining:s.deadline-Date.now()-clockOffset)/1000);
 if(key===timerKey)n=Math.min(lastSeconds,n);timerKey=key;lastSeconds=n;return n;
}
function revealPresentation(p){
 if(!p)return '';
 if(p.type==='quote')return '<blockquote class="source-quote">'+esc(p.text).replace(esc(p.highlight),'<mark>'+esc(p.highlight)+'</mark>')+'<cite>'+esc(p.credit)+'</cite></blockquote>';
 if(p.type==='statement'||p.type==='timeline')return '<div class="reveal-statement '+p.type+'">'+esc(p.text)+'</div>';
 if(p.type==='tombstones')return '<div class="tombstones">'+p.cards.map(c=>'<article><strong>'+esc(c.title)+'</strong><span>'+esc(c.text)+'</span></article>').join('')+'</div>';
 if(p.type==='laws')return '<section class="laws"><p>'+esc(p.intro)+'</p><ol>'+p.items.map((text,i)=>'<li class="'+(i===p.highlight?'first-law':'')+'">'+esc(text)+'</li>').join('')+'</ol></section>';
 return '';
}
function render(){
 const key=JSON.stringify([s.version,s.phase,s.q,s.paused,s.deadline,s.question,s.teams,s.me,s.playerCount,screen?s.answeredCount:null,!!hostToken,saving]);
 if(key===renderKey)return;renderKey=key;
 const q=s.question,phase=s.phase,oldScroll=scrollY,changed=document.body.dataset.question!==String(s.q)||document.body.dataset.phase!==phase;
 document.body.dataset.view=screen?'screen':'play';document.body.dataset.phase=phase;document.body.dataset.question=s.q;document.body.dataset.revealType=phase==='reveal'?q.revealPresentation?.type||'':'';document.body.dataset.game=s.gameId;
 if(!screen&&!team){
  if($('join'))return;
  $('app').innerHTML='<section class="join"><div class="label">'+esc(s.title)+'</div><h1>LET’S GET<br>NERDY.</h1><p class="intro-message">We know you’re good at using AI. Tonight, let’s see how good you are without it.</p><form id="join"><label>Display name<input name="name" maxlength="32" required autocomplete="nickname"></label><label>Email address<input name="email" type="email" maxlength="254" required autocomplete="email"></label><div class="avatars">'+avatars.map((a,i)=>'<button type="button" data-avatar="'+i+'" class="'+(avatar===i?'selected':'')+'" aria-label="Avatar '+(i+1)+'">'+a+'</button>').join('')+'</div><label class="consent"><input type="checkbox" name="promise" required><span>I promise not to cheat by searching the answers.</span></label><label class="consent"><input type="checkbox" name="updates" checked><span>Yes, feed my inner nerd. Send me tech news and SuperNerds updates, not sales pitches.</span></label><p class="privacy-note">Your email stays private. Updates are optional. Keep your recovery code — email alone cannot restore access. Leaving the game tab is recorded during voting and may show a reminder; it never disqualifies you.</p><button class="primary">Join the game →</button></form><details><summary>Recover your player</summary><form id="recover"><input name="code" placeholder="Recovery code" required><button>Resume on this phone</button></form></details></section>';
  return;
 }
 const mine=s.teams.find(t=>t.id===s.me?.id),warmup=q.warmup,label=phase==='promotion'?'NEXT EVENT':warmup?'WARM-UP · NO POINTS':'QUESTION '+s.questionNumber+' OF '+s.scoredCount;
 let html='<div class="label"><div>'+esc(phase==='lobby'?s.title:label)+(!screen&&mine?'<div class="score-strip team-score">TOTAL SCORE <strong>'+mine.score+' pts</strong>'+(['leaderboard','winner'].includes(phase)?' · #'+mine.rank:'')+'</div>':'')+'</div><span class="timer" id="timer">'+(phase==='open'?timerSeconds()+'s':phase==='locked'?'LOCKED':'')+'</span></div>';
 if(phase==='lobby'){
  html+='<div class="lobby"><section><h1>'+esc(s.title)+'</h1><p class="intro-message">We know you’re good at using AI. Tonight, let’s see how good you are without it.</p><p class="fact">'+(s.hasWarmup?'A warm-up. ':'')+s.scoredCount+' questions. '+s.playerCount+' players joined.</p>';
  if(screen)html+='<div class="teams">'+s.teams.map(t=>'<div class="card"><span class="avatar">'+avatars[t.avatar]+'</span> '+esc(t.name)+'</div>').join('')+'</div>'+(s.playerCount>s.teams.length?'<p>+ '+(s.playerCount-s.teams.length)+' more players ready</p>':'');
  html+='</section>'+(screen?'<div><img class="qr" src="/qr" alt="Scan to join"><p class="label">SCAN. JOIN. NERD OUT.</p></div>':'<p class="status">You’re in. Waiting for the host…</p>')+'</div>';
 }else if(phase==='promotion'){
  const event=s.nextEvent;
  html+='<h1>'+esc(event.heading||'Did you enjoy the game?')+'</h1><div class="event-promo">'+(event.image?'<img class="event-art" src="'+esc(event.image)+'" alt="'+esc(event.title)+' event poster">':'')+'<section><div class="label">JOIN US NEXT TIME</div><h2>'+esc(event.title)+'</h2><p>'+esc(event.details)+'</p>'+(screen?'<img class="event-qr" src="/qr/event" alt="Scan for the next AI trivia event"><p class="label">SCAN FOR THE NEXT EVENT</p>':'<a class="event-link" href="'+esc(event.url)+'" target="_blank" rel="noopener">See the next event →</a>')+'<p class="status">Final rankings are coming next…</p></section></div>';
 }else if(['leaderboard','winner'].includes(phase)){
  html+='<h1>'+(phase==='winner'?'NERD ROYALTY.':'THE LEADERBOARD.')+'</h1>'+(phase==='winner'?'<p class="fact">'+s.winnerCount+' player'+(s.winnerCount===1?'':'s')+' in first place 🏆</p>':'')+'<div class="ranking-list">'+s.teams.map(t=>'<div class="card rank"><span>#'+t.rank+' '+avatars[t.avatar]+' '+esc(t.name)+'</span><strong>'+t.score+' pts</strong></div>').join('')+'</div>';
  if(s.playerCount>10)html+='<p class="label">Top 10 displayed'+(!screen?' · Your position is always included':'')+'</p>';
 }else{
  const answered=s.me?.answer!==undefined;
  if(!screen)html+='<div id="vote-confirmation" role="status" aria-live="polite" class="vote-confirmation '+(answered?'saved':'')+'">'+(saving?'Saving your answer…':answered?'✓ SAVED: '+esc(q.options[s.me.answer]):phase==='open'?'Voting is open — choose your answer':'No answer saved')+'</div>';
  html+='<h1>'+esc(q.prompt)+'</h1>'+(q.questionImage&&phase!=='reveal'?'<img class="photo" src="'+esc(q.questionImage)+'" alt="Question image">':'')+'<div class="options">'+q.options.map((o,i)=>{
   const chosen=s.me?.answer===i,correct=phase==='reveal'&&q.correctIndex===i,wrong=phase==='reveal'&&Number.isInteger(q.correctIndex)&&chosen&&!correct;
   return '<button class="option '+(chosen?'selected ':'')+(correct?'correct ':'')+(wrong?'wrong-choice ':'')+(chosen&&['locked','countdown'].includes(phase)?'locked-choice ':'')+(phase==='reveal'&&q.revealPresentation?.type==='highlight-options'&&!correct?'dimmed':'')+'" data-answer="'+i+'" '+(screen||phase!=='open'||s.paused||saving?'disabled':'')+'><b>'+String.fromCharCode(65+i)+'</b>'+esc(o)+(chosen?'<small class="answer-result">'+(phase==='reveal'&&Number.isInteger(q.correctIndex)?(correct?'✓ CORRECT':'✕ INCORRECT'):'✓ YOUR SAVED ANSWER')+'</small>':'')+(q.optionImages?'<img src="'+esc(q.optionImages[i])+'" alt="'+esc(o)+'">':'')+(q.distribution?'<progress value="'+q.distribution[i]+'" max="'+Math.max(1,s.playerCount)+'"></progress><small>'+q.distribution[i]+' votes</small>':'')+'</button>';
  }).join('')+'</div>';
  if(phase==='reveal'){
   const hasCopy=!!(q.revealFact||q.revealPresentation);
   html+='<section class="reveal-detail '+(q.revealMedia?.length?'has-media ':'')+(!hasCopy?'media-only':'')+'">'+(hasCopy?'<div class="reveal-copy">'+revealPresentation(q.revealPresentation)+(q.revealFact?'<p class="fact">'+esc(q.revealFact)+'</p>':'')+'</div>':'')+(q.revealImage?'<img class="photo" src="'+esc(q.revealImage)+'" alt="Answer reveal">':'')+(q.revealMedia?.length?'<div class="reveal-media" data-count="'+q.revealMedia.length+'">'+q.revealMedia.map(m=>'<figure>'+(m.badge?'<span class="media-badge">'+esc(m.badge)+'</span>':'')+'<img src="'+esc(m.src)+'" alt="'+esc(m.alt)+'">'+(m.caption?'<figcaption>'+esc(m.caption)+'</figcaption>':'')+'</figure>').join('')+'</div>':'')+'</section>';
  }
  if(phase!=='reveal') html+='<p class="status">'+(s.paused?'Paused':phase==='countdown'?'<span class="reveal-countdown">Revealing in <strong id="reveal-count">'+(timerSeconds()||'…')+'</strong></span>':phase==='locked'?'🔒 Answers locked':screen?s.answeredCount+' / '+s.playerCount+' players answered':answered?'Your answer is saved. You can change it until locking.':'Tap an answer to save your vote.')+'</p>';
 }
 if(!screen)html+='<p class="label">'+esc(s.me?.name)+' · Recovery: '+esc(team?.code)+'</p>';
 $('app').innerHTML=html;
 if(!screen)requestAnimationFrame(()=>scrollTo(0,changed?0:oldScroll));
 if(screen){
 if(!$('join-code')){const code=document.createElement('div');code.id='join-code';code.innerHTML='<img src="/qr" alt="Scan to join or recover this game"><span>REJOIN THIS GAME</span>';document.body.append(code)}
 renderHost();
 }
}
function renderHost(){
 if(!$('panel')){
  $('host').innerHTML='<div id="primary"></div><div class="controls" id="host-actions">'+['lock','pause','previous'].map(a=>'<button data-action="'+a+'">'+({lock:'Lock',leaderboard:'Rankings',pause:'Pause / Resume',previous:'Previous'}[a])+'</button>').join('')+'</div><details id="panel"><summary>Host settings</summary><form id="login"><input name="pin" type="password" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" placeholder="Host PIN" required><button>Unlock host controls</button></form><div id="private-settings"><p id="content-status"></p><details><summary>Question notes & sources</summary><pre id="question-notes"></pre></details><h3>Question timers</h3><form id="timing"><select name="q" id="timer-question"></select><input name="seconds" aria-label="Seconds" type="number" min="10" max="600" value="30" required><button>Save timer</button></form><details><summary>Corrections & recovery</summary><form id="recovery-lookup"><label>Find player by email<input name="email" type="email" required></label><button>Find player</button></form><form id="correction"><select name="team" id="teamSelect"></select><label>Question index (0 = warm-up)<input name="q" type="number" min="0" value="0"></label><label>Answer (A=1, B=2…)<input name="choice" type="number" min="1" max="4" value="1"></label><label>Bonus / penalty points<input name="points" type="number" value="0"></label><div class="controls"><button name="action" value="correct">Correct answer</button><button name="action" value="points">Set adjustment</button><button name="action" value="reopen">Reopen</button><button name="action" value="recover">Transfer player</button></div></form><button id="show-answers">View answers and tab changes</button><pre id="answers"></pre></details><h3>Games</h3><div id="games"></div><button id="registrations">Download registrations</button><button data-action="reset">Reset current game</button></div></details>';
  const sound=document.createElement('button');sound.id='sound';sound.textContent='Sound off · tap to enable';document.querySelector('header').append(sound);
 }
 $('login').hidden=!!hostToken;$('private-settings').hidden=!hostToken;$('host-actions').hidden=!hostToken;
 $('primary').hidden=!hostToken||['open','countdown','winner'].includes(s.phase);
 $('primary').innerHTML='<button class="primary" data-action="next">'+(s.phase==='lobby'?(s.hasWarmup?'Start warm-up':'Start game'):s.phase==='locked'?'Reveal · 3…2…1':s.phase==='promotion'?'Reveal final rankings':s.phase==='reveal'&&s.q!==s.questionCount-1&&s.leaderboardNext?'Show rankings':s.phase==='reveal'&&s.q===s.questionCount-1?(s.hasPromotion?'Next event':'Final rankings'):'Next question')+'</button>';
 if(!hostToken)return;
 $('question-notes').textContent=s.hostNotes||'';
 $('content-status').textContent=s.ready?'All questions ready.':'Awaiting content: '+s.timers.filter(t=>t.draft).map(t=>t.label).join(', ')+'. Voting stops before an unfinished question.';
 const playerKey=JSON.stringify(s.players.map(p=>p.id));
 if($('teamSelect').dataset.key!==playerKey){const selected=$('teamSelect').value;$('teamSelect').innerHTML=s.players.map(t=>'<option value="'+t.id+'">'+esc(t.name)+'</option>').join('');$('teamSelect').dataset.key=playerKey;if(selected)$('teamSelect').value=selected}
 const timersKey=JSON.stringify(s.timers);
 if($('timer-question').dataset.key!==timersKey){const selected=$('timer-question').value;$('timer-question').innerHTML=s.timers.map(t=>'<option value="'+t.q+'">'+esc(t.label)+' · '+t.seconds+'s'+(t.draft?' · awaiting content':'')+'</option>').join('');$('timer-question').dataset.key=timersKey;if(selected)$('timer-question').value=selected}
 $('games').innerHTML=s.games.map(g=>'<p>'+esc(g.title)+(g.archivedAt?' <button data-archive="'+g.id+'">Download archive</button>':' · Current game')+'</p>').join('');
}
async function command(action,payload={}){
 if(busy||Date.now()-lastCommand<700)return;lastCommand=Date.now();busy=true;
 try{await api('command',{action,version:s.version,payload});await refresh()}catch(e){notice(e.message)}finally{busy=false}
}
function download(value,name){const url=URL.createObjectURL(new Blob([JSON.stringify(value,null,2)],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
document.addEventListener('click',async e=>{
 const b=e.target.closest('button');if(!b)return;
 try{
  if(b.id==='sound'){b.textContent=(await toggleSound())?'Sound on · tap to mute':'Sound off · tap to enable';return}
  if(b.dataset.avatar!==undefined){avatar=Number(b.dataset.avatar);document.querySelectorAll('[data-avatar]').forEach(x=>x.classList.toggle('selected',x===b))}
  if(b.dataset.answer!==undefined){
   if(saving)return;const q=s.q,choice=Number(b.dataset.answer);saving=true;render();
   try{const ack=await saveAnswer(q,choice);if(s.q===q&&ack.saved){answerRevision++;s.me.answer=ack.choice;navigator.vibrate?.(35)}}finally{saving=false;render();refresh()}
  }
  if(b.dataset.action){if(b.dataset.action==='reset'&&!confirm('Reset current game, deleting its registrations and answers? The archived game is retained.'))return;enableSound().then(on=>$('sound').textContent=on?'Sound on · tap to mute':'Sound off · tap to enable').catch(e=>notice(e.message));await command(b.dataset.action,{confirm:'RESET'})}
  if(b.dataset.archive)download(await api('games/'+b.dataset.archive),b.dataset.archive+'.json');
  if(b.id==='registrations')download(await api('registrations'),'registrations.json');
  if(b.id==='show-answers'){$('answers').textContent=s.players.map(t=>t.name+' — '+Array.from({length:s.questionCount},(_,i)=>(s.hasWarmup&&i===0?'Warm-up':'Q'+(i+(s.hasWarmup?0:1)))+': '+(s.answers[t.id+':'+i]!==undefined?String.fromCharCode(65+s.answers[t.id+':'+i]):'—')).join(' | ')+' | Tab changes: '+(s.focusCounts.find(f=>f.team_id===t.id)?.count||0)).join('\n')}
 }catch(e){notice(e.name==='AbortError'?'Unable to confirm the change. Your last saved answer remains selected; reconnect to check.':e.message)}
});
document.addEventListener('submit',async e=>{
 e.preventDefault();const f=Object.fromEntries(new FormData(e.target));
 try{
 if(e.target.id==='join')remember(await api('join',{name:f.name,email:f.email,promise:f.promise==='on',updates:f.updates==='on',avatar}));
 if(e.target.id==='recover')remember(await api('recover',{code:f.code}));
 if(e.target.id==='login'){hostToken=(await api('host',{pin:f.pin})).token;localStorage.hostToken=hostToken}
 if(e.target.id==='recovery-lookup'){const p=await api('recovery-lookup',{email:f.email});$('teamSelect').value=p.id;notice('Selected '+p.name+'. Verify the player, then use Transfer player below.')}
 if(e.target.id==='timing')await command('timer',{q:Number(f.q),seconds:Number(f.seconds)});
 if(e.target.id==='correction'){const action=e.submitter.value;if(action==='recover'){const r=await api('recover',{team:f.team});alert('New recovery code: '+r.code)}else await command(action,{team:f.team,q:Number(f.q),choice:Number(f.choice)-1,points:Number(f.points)})}
 await refresh();
 }catch(e){notice(e.message)}
});
document.addEventListener('keydown',e=>{if(screen&&e.key.toLowerCase()==='h'&&!['INPUT','SELECT'].includes(document.activeElement.tagName))$('host').hidden=!$('host').hidden});
function connect(){
 ws=new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host+'/ws'+(screen?'?screen=1':''));
 ws.onopen=refresh;ws.onmessage=()=>{if(!document.hidden)refresh()};
 ws.onclose=()=>{$('connection').textContent='Reconnecting…';setTimeout(connect,1000+Math.random()*2000)};ws.onerror=()=>ws.close();
}
document.addEventListener('visibilitychange',()=>{
 if(document.hidden&&!screen&&team&&s?.phase==='open'&&!s.paused){
  lastAway=Date.now();
  fetch('/api/focus',{method:'POST',keepalive:true,headers:{'Content-Type':'application/json','X-Team-Token':team.credential},body:JSON.stringify({q:s.q,id:newRequestId()})}).catch(()=>{});
 }else if(!document.hidden){refresh();if(lastAway){notice('Welcome back! Please keep the game open and avoid searching for answers. You can keep playing.');lastAway=null}}
});
setInterval(()=>{
 if(!s)return;const seconds=timerSeconds();
 if($('timer'))$('timer').textContent=s.phase==='open'?(s.paused?'PAUSED':seconds+'s'):s.phase==='locked'?'LOCKED':'';
 if($('reveal-count'))$('reveal-count').textContent=seconds||'…';
 if(['countdown','open'].includes(s.phase)&&!s.paused&&seconds===0&&Date.now()-lastDeadlineRefresh>500){lastDeadlineRefresh=Date.now();refresh()}
 if(screen)audioState(s,seconds);
},100);
setInterval(()=>{if(!document.hidden)refresh()},5000+Math.random()*1000);
refresh();connect();
