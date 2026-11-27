// Against an isolated server with a quiz whose id is smoke-demo; never an official event.
import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
const base=process.env.TRIVIA_TEST_URL,pin=process.env.TRIVIA_TEST_PIN;
if(!base||!pin)throw Error('Set TRIVIA_TEST_URL and TRIVIA_TEST_PIN for an isolated smoke-demo server');
const state=await fetch(base+'/api/state').then(r=>r.json());
if(state.gameId!=='smoke-demo'||state.phase!=='lobby'||state.playerCount)throw Error('Refusing to touch any game except an empty smoke-demo fixture');
const browser=await chromium.launch();
try{
 const screen=await browser.newPage({viewport:{width:1920,height:1080}});await screen.goto(base+'/screen');
 await screen.locator('#panel summary').first().click();await screen.locator('#login input').fill(pin);await screen.locator('#login button').click();await screen.locator('#login').waitFor({state:'hidden'});
 await screen.locator('#panel summary').first().click();
 const clickHost=async selector=>{await screen.waitForTimeout(750);await screen.locator(selector).click()};
 const phones=[];
 for(let i=0;i<5;i++){
  const context=await browser.newContext({viewport:{width:i%2?360:390,height:844},isMobile:true,hasTouch:true});const page=await context.newPage();await page.goto(base+'/play');
  await page.locator('[name=name]').fill('Demo '+i);await page.locator('[name=email]').fill('demo'+i+'@example.test');await page.locator('[name=promise]').check();await page.locator('#join .primary').click();await page.locator('#join').waitFor({state:'detached'});phones.push(page);
 }
 const key=[1,0,1,2,3,0];
 await clickHost('#primary button');
 for(let q=0;q<6;q++){
  await Promise.all(phones.map(async page=>{await page.locator('[data-answer="'+key[q]+'"]').waitFor();await page.locator('[data-answer="'+key[q]+'"]').click();await page.waitForFunction(()=>document.querySelector('#vote-confirmation')?.textContent.includes('SAVED:'));}));
  if(q===0){await phones[0].reload();await phones[0].locator('.option.selected').waitFor();}
  else{await clickHost('[data-action=lock]');await clickHost('#primary button');}
  await screen.waitForFunction(()=>document.body.dataset.phase==='reveal');
  await Promise.all(phones.map(page=>page.waitForFunction(()=>document.body.dataset.phase==='reveal')));
  if(q===1){await screen.reload();await screen.waitForFunction(()=>document.body.dataset.phase==='reveal');}
  await clickHost('#primary button');
  if(q===2){await screen.waitForFunction(()=>document.body.dataset.phase==='leaderboard');await clickHost('#primary button');}
  if(q<5)await screen.waitForFunction(expected=>document.body.dataset.phase==='open'&&Number(document.body.dataset.question)===expected,q+1);
 }
 await screen.waitForFunction(()=>document.body.dataset.phase==='winner');
 for(const phone of phones){await phone.waitForFunction(()=>document.body.dataset.phase==='winner');assert.match(await phone.locator('.team-score').innerText(),/5 pts/i)}
 const unavailable=await screen.request.get(base+'/local/game.json');assert.equal(unavailable.status(),404);
 console.log('PASS: screen + five phones, full demo, concurrent answers, automatic reveal, mid-question refresh, reveal refresh, rankings and five tied winners.');
}finally{await browser.close()}
