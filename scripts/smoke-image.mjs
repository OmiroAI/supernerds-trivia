// Real, disposable image test. Never connects to an existing event or volume.
import {execFileSync,spawn} from 'node:child_process';
import {randomBytes} from 'node:crypto';
import assert from 'node:assert/strict';
import {setTimeout as delay} from 'node:timers/promises';
const image=process.env.TRIVIA_TEST_IMAGE;if(!image)throw Error('Set TRIVIA_TEST_IMAGE to a built test image');
const platform=process.env.TRIVIA_TEST_PLATFORM||'linux/amd64';
const name='trivia-image-check-'+randomBytes(6).toString('hex'),volume=name+'-data';
const docker=(...args)=>execFileSync('docker',args,{encoding:'utf8',stdio:['ignore','pipe','pipe'],timeout:60000}).trim();
const runArgs=['--platform',platform];
let base;
const updateAddress=()=>{base='http://127.0.0.1:'+docker('port',name,'3100/tcp').split('\n')[0].split(':').at(-1)};
async function request(path,data,headers={}){
 const r=await fetch(base+path,{method:data?'POST':'GET',headers:{'Content-Type':'application/json',...headers},body:data?JSON.stringify(data):undefined,signal:AbortSignal.timeout(5000)});
 assert.ok(r.ok,`${path} returned ${r.status}`);return r.json();
}
async function ready(){for(let i=0;i<80;i++){try{await request('/health');return}catch{}await delay(250)}throw Error('Image did not become healthy')}
async function setup(){
 await new Promise((resolve,reject)=>{
  const child=spawn('docker',['run','--rm','-i',...runArgs,'-v',volume+':/app/data',image,'node','scripts/container-setup.mjs'],{stdio:['pipe','pipe','pipe']});
  let output='',stderr='';const answers=[['Player-facing base URL','https://quiz.example.test\n'],['Six-digit host PIN','654321\n']];
  const timeout=setTimeout(()=>{child.kill();reject(Error('Container wizard timed out'))},45000);
  child.stdout.on('data',chunk=>{output+=chunk;if(answers.length&&output.includes(answers[0][0]))child.stdin.write(answers.shift()[1])});
  child.stderr.on('data',chunk=>{stderr+=chunk});child.on('error',reject);
  child.on('close',code=>{clearTimeout(timeout);if(code===0&&!answers.length&&output.includes('Setup saved'))resolve();else reject(Error('Container wizard failed: '+stderr))});
 });
}
try{
 docker('volume','create','--label','supernerds.test=true',volume);
 await setup();
 docker('run','-d',...runArgs,'--name',name,'-p','127.0.0.1::3100','-v',volume+':/app/data',image);
 updateAddress();
 await ready();assert.equal((await fetch(base+'/screen')).status,200);
 const host=await request('/api/host',{pin:'654321'}),headers={Authorization:'Bearer '+host.token};
 const team=await request('/api/join',{name:'Image smoke player',avatar:0,email:'image@example.test',promise:true,updates:false});
 let state=await request('/api/state');assert.equal(state.playerCount,1);
 await request('/api/command',{action:'next',version:state.version},headers);
 await request('/api/answer',{q:0,choice:1,requestId:'image-smoke-vote'},{'x-team-token':team.credential});
 state=await request('/api/state');await request('/api/command',{action:'pause',version:state.version},headers);
 docker('restart',name);updateAddress();await ready();
 state=await request('/api/state',undefined,{...headers,'x-team-token':team.credential});
 assert.ok(state.paused);assert.equal(state.phase,'open');assert.equal(state.q,0);assert.equal(state.playerCount,1);assert.equal(state.me.answer,1);assert.ok(state.answers);
 const uid=docker('exec',name,'node','-e',"console.log(require('node:fs').readFileSync('/proc/1/status','utf8').match(/^Uid:\\s+(\\d+)/m)[1])");assert.equal(uid,'1000');
 docker('exec',name,'node','--input-type=module','-e',`import assert from 'node:assert/strict';import QRCode from 'qrcode';assert.equal(await fetch('http://localhost:3100/qr').then(r=>r.text()),await QRCode.toString('https://quiz.example.test/play',{type:'svg'}))`);
 // Run the unmounted image separately: configuration and participants must not be baked in.
 docker('run','--rm',...runArgs,image,'node','--input-type=module','-e',`import assert from 'node:assert/strict';import{existsSync,readdirSync}from'node:fs';for(const p of ['.git','.env','local','backups','data/settings.json','data/game.sqlite'])assert.equal(existsSync(p),false,p);assert.deepEqual(readdirSync('examples'),['game.json']);`);
 console.log('PASS '+platform+': interactive setup, HTTP, vote, restart recovery, host session, QR, non-root process and image-data isolation.');
}finally{
 try{docker('rm','-f',name)}catch{}
 try{docker('volume','rm',volume)}catch{}
}
