import express from 'express';
import {readFile,readdir} from 'node:fs/promises';
import {resolve} from 'node:path';

const cookieName='trivia_report_session';
const cookieOptions=()=>({path:'/reports',httpOnly:true,sameSite:'lax',secure:process.env.PUBLIC_URL?.startsWith('https://')||false});
const files=new Set(['REPORT.html','OVERVIEW.png','SUMMARY.txt','METHOD.txt','ARCHIVE.txt','MANIFEST.json','event.json','analysis.json','registrations.csv','players.csv','questions.csv','answers.csv']);

export function grantReportSession(res,token){
 res.cookie(cookieName,token,{...cookieOptions(),maxAge:30*24*60*60*1000});
}

export function mountReports(app,sessions,{root=process.env.REPORTS_PATH||'data/reports',login=resolve('public/report-login.html')}={}){
 const router=express.Router(),directory=resolve(root);
 router.use((req,res,next)=>{
  res.set({'Cache-Control':'private, no-store, max-age=0','Pragma':'no-cache','X-Robots-Tag':'noindex, nofollow, noarchive','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'; form-action 'self'"});
  next();
 });
 router.post('/sign-out',(req,res)=>{res.clearCookie(cookieName,cookieOptions());res.redirect(303,'/reports/')});
 router.use((req,res,next)=>{
  const token=req.headers.cookie?.split(';').map(s=>s.trim()).find(s=>s.startsWith(cookieName+'='))?.slice(cookieName.length+1);
  if(token&&/^[a-f0-9]{64}$/.test(token)&&sessions.has(token))return next();
  if(req.method==='GET'&&(req.path==='/'||req.path.endsWith('/')||req.path.endsWith('/REPORT.html')))return res.sendFile(login);
  return res.status(401).json({error:'Host PIN required'});
 });
 router.get('/',async(req,res,next)=>{
  try{const events=(await readdir(directory,{withFileTypes:true})).filter(e=>e.isDirectory()&&/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(e.name)).map(e=>e.name).sort().reverse();
   res.type('html').send('<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><title>Private reports</title><main style="font:18px sans-serif;max-width:800px;margin:60px auto;padding:24px"><h1>Private event reports</h1>'+events.map(e=>'<p><a href="/reports/'+e+'/">'+e+'</a></p>').join('')+(!events.length?'<p>No reports installed.</p>':'')+'<form method="post" action="/reports/sign-out"><button>Lock reports</button></form></main>');
  }catch(error){if(error.code==='ENOENT')return res.type('html').send('<h1>No reports installed</h1>');next(error)}
 });
 async function serve(req,res,next){
  const event=req.params.event,file=req.params.file||'REPORT.html';
  if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(event)||!files.has(file))return res.sendStatus(404);
  if(!req.params.file&&!req.path.endsWith('/'))return res.redirect('/reports/'+event+'/');
  try{
   const path=resolve(directory,event,file);
   if(file==='REPORT.html'){
    const html=await readFile(path,'utf8');
    const lock='<form method="post" action="/reports/sign-out" style="margin-top:20px"><button type="submit">Lock report</button></form>';
    return res.type('html').send(html.replace('</header>',lock+'</header>'));
   }
   res.sendFile(path,{cacheControl:false,lastModified:false},error=>{if(error)next(error)});
  }catch(error){if(error.code==='ENOENT')return res.sendStatus(404);next(error)}
 }
 router.get('/:event/',serve);
 router.get('/:event/:file',serve);
 app.use('/reports',router);
}
