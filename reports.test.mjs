import {test} from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import {mkdtempSync,mkdirSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {mountReports,grantReportSession} from './reports.mjs';

test('report pages and every export require a valid host session',async()=>{
 const root=mkdtempSync(join(tmpdir(),'private-report-')),event='example-event',token='a'.repeat(64),login=join(root,'login.html');
 mkdirSync(join(root,event));writeFileSync(login,'Host PIN login only');
 writeFileSync(join(root,event,'REPORT.html'),'<header>Private report</header>Participant details');
 writeFileSync(join(root,event,'event.json'),'PRIVATE EXPORT');
 const app=express();let valid=true;
 mountReports(app,{has:t=>valid&&t===token},{root,login});
 app.post('/fixture-session',(req,res)=>{grantReportSession(res,token);res.sendStatus(204)});
 const server=app.listen(0,'127.0.0.1');await new Promise(resolve=>server.once('listening',resolve));
 const origin='http://127.0.0.1:'+server.address().port;
 const request=(path,options={})=>fetch(origin+path,{redirect:'manual',...options});
 try{
  const page=await request('/reports/'+event+'/');assert.equal(await page.text(),'Host PIN login only');
  assert.match(page.headers.get('cache-control'),/no-store/);
  assert.match(page.headers.get('content-security-policy'),/frame-ancestors 'none'/);
  for(const file of ['event.json','analysis.json','players.csv','answers.csv','registrations.csv','questions.csv','OVERVIEW.png','SUMMARY.txt','METHOD.txt','ARCHIVE.txt','MANIFEST.json']){
   const res=await request('/reports/'+event+'/'+file);assert.equal(res.status,401,file);assert.doesNotMatch(await res.text(),/PRIVATE EXPORT|Participant details/);
  }
  assert.equal((await request('/reports/'+event+'/event.json',{headers:{Cookie:'trivia_report_session='+'b'.repeat(64)}})).status,401);
  const session=await request('/fixture-session',{method:'POST'}),cookie=session.headers.get('set-cookie');
  for(const value of ['HttpOnly','Path=/reports','SameSite=Lax'])assert.ok(cookie.includes(value));
  const headers={Cookie:'trivia_report_session='+token};
  assert.equal((await request('/reports/'+event,{headers})).headers.get('location'),'/reports/'+event+'/');
  const report=await request('/reports/'+event+'/',{headers});assert.match(await report.text(),/Participant details/);
  const data=await request('/reports/'+event+'/event.json',{headers});assert.equal(await data.text(),'PRIVATE EXPORT');assert.match(data.headers.get('cache-control'),/no-store/);
  assert.equal((await request('/reports/'+event+'/game.sqlite',{headers})).status,404);
  assert.equal((await request('/reports/'+event+'%2F..%2F../event.json',{headers})).status,404);
  const logout=await request('/reports/sign-out',{method:'POST',headers});assert.equal(logout.status,303);assert.match(logout.headers.get('set-cookie'),/Expires=Thu, 01 Jan 1970/);
  valid=false;assert.equal((await request('/reports/'+event+'/event.json',{headers})).status,401);
 }finally{await new Promise(resolve=>server.close(resolve));rmSync(root,{recursive:true})}
});
