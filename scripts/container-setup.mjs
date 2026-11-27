import {createInterface} from 'node:readline/promises';
import {Writable} from 'node:stream';
import {prepareDataDirectory} from './data-directory.mjs';
import {readContainerSettings,saveContainerSettings} from './container-settings.mjs';

prepareDataDirectory();
let hidden=false;
const output=new Writable({write(chunk,encoding,done){if(!hidden)process.stdout.write(chunk,encoding);done()}});
output.columns=process.stdout.columns;
const rl=createInterface({input:process.stdin,output,terminal:!!process.stdin.isTTY});
const ask=async(prompt,fallback='')=>(await rl.question(prompt)).trim()||fallback;
try{
 const old=readContainerSettings('data');
 console.log('\nSUPERNERDS — CONTAINER SETUP\nSettings, questions and progress stay in the mounted data volume.\n');
 if(old&&(await ask('Update settings? Existing questions and progress will be kept. [y/N] ')).toLowerCase()!=='y')console.log('No settings changed.');
 else{
  console.log('Enter the address players will reach.\nPrivate preview: http://localhost:3100\nSame trusted LAN: http://YOUR-LAN-IP:3100\nReverse proxy / tunnel: https://quiz.example.com\nThe wizard saves the joining URL; Docker port mapping and your proxy/tunnel are configured separately.\n');
  const publicUrl=await ask('Player-facing base URL ['+(old?.publicUrl||'http://localhost:3100')+']: ',old?.publicUrl||'http://localhost:3100');
  process.stdout.write('Six-digit host PIN (Enter '+(old?'keeps the current PIN':'generates one')+'): ');
  let hostPin;hidden=true;try{hostPin=await ask('')}finally{hidden=false;process.stdout.write('\n')}
  const saved=saveContainerSettings('data',{publicUrl,hostPin:hostPin||undefined});
  console.log('\nSetup saved. Your host PIN: '+saved.hostPin+'\nScreen: '+saved.publicUrl+'/screen\nPlayers: '+saved.publicUrl+'/play\nNow start (or restart) the app container with the same data volume.');
 }
}catch(error){console.error('Setup failed: '+error.message);process.exitCode=1}
finally{rl.close()}
