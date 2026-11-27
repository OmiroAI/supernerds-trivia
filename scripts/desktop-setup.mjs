import {createInterface} from 'node:readline/promises';
import {Writable} from 'node:stream';
import {existsSync} from 'node:fs';
import {configure,readEnv} from './desktop-settings.mjs';

let hidden=false;
const output=new Writable({write(chunk,encoding,done){if(!hidden)process.stdout.write(chunk,encoding);done()}});
output.columns=process.stdout.columns;
const rl=createInterface({input:process.stdin,output,terminal:!!process.stdin.isTTY});
const ask=async(prompt,fallback='')=>(await rl.question(prompt)).trim()||fallback;
try{
 console.log('\nSUPERNERDS — SETUP\nQuestions and saved games are kept. Existing PINs stay unless you choose a new one. No DNS or router settings are changed.\n');
 if(existsSync('.env')&&(await ask('An installation already exists. Update its settings? [y/N] ')).toLowerCase()!=='y'){
  console.log('No settings changed.');
 }else{
  const old=readEnv('.env');
  console.log('1  Only this computer (private preview)\n2  Same Wi-Fi / LAN (opens port 8080 on this computer)\n3  Internet, with your own domain (Cloudflare Tunnel)\n4  Internet demo, no domain (temporary public URL; not for a large event)\n');
  const defaultChoice=({local:'1',lan:'2',tunnel:'3',demo:'4'})[old.DESKTOP_MODE]||'1';
  const choice=await ask('Choose 1–4 ['+defaultChoice+']: ',defaultChoice),mode=({'1':'local','2':'lan','3':'tunnel','4':'demo'})[choice];
  if(!mode)throw Error('Choose a number from 1 to 4 and run Setup again');
  const options={mode};
  options.appPort=await ask('Local app port ['+(old.PORT||'3100')+']: ',old.PORT||'3100');
  process.stdout.write('Six-digit host PIN (Enter '+(old.HOST_PIN?'keeps the existing PIN':'generates one')+'): ');
  let selectedPin;
  hidden=true;try{selectedPin=await ask('')}finally{hidden=false;process.stdout.write('\n')}
  if(selectedPin)options.hostPin=selectedPin;
  if(mode==='lan'){
   console.log('Use this computer’s IPv4 address from its Wi-Fi/network settings, not a Docker or WSL address.');
   const hint=process.env.TRIVIA_HOST_IP||'';
   options.ip=await ask('Computer IPv4 address'+(hint?' ['+hint+']':'')+': ',hint);
   options.lanPort=await ask('Wi-Fi port ['+(old.LAN_PORT||'8080')+']: ',old.LAN_PORT||'8080');
  }
  if(mode==='tunnel'){
   console.log('\nIn Cloudflare: create a remotely managed tunnel and a public hostname.\nSet its service/origin to http://trivia:3100. Keep your existing website unchanged.\nSee docs/DEPLOYMENT.md for the steps. The connector token stays only in .tunnel.env.\n');
   options.url=await ask('Public HTTPS address (for example https://quiz.example.com): ',old.DESKTOP_MODE==='tunnel'?old.PUBLIC_URL:'');
   const reuse=!!readEnv('.tunnel.env').TUNNEL_TOKEN;
   process.stdout.write('Connector token'+(reuse?' (Enter keeps the existing token)':'')+': ');
   hidden=true;try{options.token=await ask('')}finally{hidden=false;process.stdout.write('\n')}
  }
  if(mode==='demo')console.log('Start Trivia will create a public, temporary address. It changes on every start. Use a named tunnel for a real internet event.');
  const result=configure(process.cwd(),options);
  console.log('\nSetup saved. '+(result.newPin?'Your host PIN: '+result.newPin:'Your existing host PIN was kept (in .env).'));
  console.log('Questions: local/game.json\nImages: local/media/\nNext: run ./trivia start on Linux, or double-click Start Trivia on Windows/Mac.');
 }
}catch(error){console.error('\nSetup was not completed: '+error.message);process.exitCode=1}
finally{rl.close()}
