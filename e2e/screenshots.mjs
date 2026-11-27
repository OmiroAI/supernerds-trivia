// Capture only an isolated screenshot-demo game, never a live/official event.
import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
const base=process.env.TRIVIA_TEST_URL,pin=process.env.TRIVIA_TEST_PIN;
if(!base||!pin)throw Error('Set TRIVIA_TEST_URL and TRIVIA_TEST_PIN for an isolated screenshot-demo server');
const request=async(path,data,headers={})=>{
 const r=await fetch(base+path,{method:data?'POST':'GET',headers:{'Content-Type':'application/json',...headers},body:data?JSON.stringify(data):undefined});
 assert.ok(r.ok,path+' '+r.status);return r.json();
};
const initial=await request('/api/state');
if(initial.gameId!=='screenshot-demo'||initial.phase!=='lobby'||initial.playerCount)throw Error('Screenshots require an empty screenshot-demo fixture');
const auth=await request('/api/host',{pin}),headers={Authorization:'Bearer '+auth.token};
const command=async(action,payload)=>{const s=await request('/api/state');return request('/api/command',{action,version:s.version,payload},headers)};
const people=[];
for(const [i,name] of ['Byte Club','Space Cadets','Pixel Pioneers','Ctrl Alt Elite','The Debuggers'].entries())people.push(await request('/api/join',{name,avatar:i,email:'demo'+i+'@example.test',promise:true,updates:false}));
mkdirSync('docs/screenshots',{recursive:true});
const browser=await chromium.launch();
try{
 const screen=await browser.newPage({viewport:{width:1440,height:900},deviceScaleFactor:1});
 await screen.addInitScript(token=>localStorage.setItem('hostToken',token),auth.token);
 await screen.goto(base+'/screen');await screen.locator('#primary button').waitFor();
 const footer=screen.locator('.app-footer a');assert.equal(await footer.getAttribute('href'),'https://supernerds.club');assert.equal((await footer.innerText()).replace(/\s+/g,' '),'SuperNerds app ↗');
 await screen.screenshot({path:'docs/screenshots/lobby.png'});
 await command('next');await command('lock');await command('reveal');
 await screen.waitForFunction(()=>document.body.dataset.phase==='reveal');await command('next');
 await screen.waitForFunction(()=>document.body.dataset.phase==='open'&&document.body.dataset.question==='1');
 await screen.screenshot({path:'docs/screenshots/question.png'});
 const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1});
 await context.addInitScript(team=>localStorage.setItem('team',JSON.stringify(team)),people[0]);
 const phone=await context.newPage();await phone.goto(base+'/play');await phone.locator('[data-answer="0"]').click();await phone.waitForFunction(()=>document.querySelector('#vote-confirmation')?.textContent.includes('SAVED:'));
 await phone.screenshot({path:'docs/screenshots/phone-vote.png',fullPage:true});
 for(let i=1;i<people.length;i++)await request('/api/answer',{q:1,choice:i%3,requestId:'screenshot-answer-'+i},{'x-team-token':people[i].credential});
 await command('lock');await command('reveal');await screen.waitForFunction(()=>document.body.dataset.phase==='reveal');await phone.waitForFunction(()=>document.body.dataset.phase==='reveal');
 await screen.screenshot({path:'docs/screenshots/reveal.png'});await phone.screenshot({path:'docs/screenshots/phone-result.png',fullPage:true});
 // Verify narrow phones and landscape: no horizontal overflow; footer has a 44px target.
 for(const viewport of [{width:320,height:568},{width:360,height:800},{width:430,height:932},{width:844,height:390}]){
  await phone.setViewportSize(viewport);await phone.reload();await phone.waitForFunction(()=>document.body.dataset.phase==='reveal');
  assert.ok(await phone.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'overflow at '+viewport.width);
  const box=await phone.locator('.app-footer a').boundingBox();assert.ok(box.height>=44);
 }
 const bottom=await screen.locator('.app-footer').boundingBox(),toolbar=await screen.locator('#host').boundingBox();assert.ok(bottom.y+bottom.height<=toolbar.y,'footer must not overlap host controls');
 await command('next');await screen.waitForFunction(()=>document.body.dataset.phase==='leaderboard');await screen.screenshot({path:'docs/screenshots/leaderboard.png'});
 console.log('PASS: six demo screenshots, footer link/touch target, screen toolbar clearance and phone widths 320/360/390/430 plus landscape.');
}finally{await browser.close()}
