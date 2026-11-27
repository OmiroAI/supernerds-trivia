// Check the Git index AND every reachable revision, including accidentally merged history.
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
let input;
if(process.argv.includes('--stdin'))input=readFileSync(0,'utf8');
else{
 input=execFileSync('git',['ls-files','--stage','-z'],{encoding:'utf8'});
 const history=execFileSync('git',['log','--all','--format=','--name-only'],{encoding:'utf8'}).split('\n').filter(Boolean);
 input+=history.map(path=>'100644 history\t'+path+'\0').join('');
}
// Only reviewed, reproducible synthetic demo captures may be public raster assets.
const demoScreenshots=new Set(['lobby','question','reveal','leaderboard','phone-vote','phone-result'].map(name=>'docs/screenshots/'+name+'.png'));
const entries=input.split('\0').filter(Boolean),blocked=new Set(),paths=new Set();
for(const entry of entries){
 const [meta,path]=entry.split('\t');paths.add(path);
 if(meta.startsWith('120000')||/^(local|data|backups|reports|private-archives|content)\//.test(path)||/(^|\/)(\.env(?:\..*)?|\.tunnel\.env|\.cloudflare-token)$/.test(path)&&path!=='.env.example'||(/\.(sqlite.*|db|csv|bundle|zip|tgz|tar(?:\.gz)?|png|jpe?g|gif|webp|woff2?|ttf)$/i.test(path)&&!demoScreenshots.has(path))||path.endsWith('.json')&&!['package.json','package-lock.json','examples/game.json'].includes(path)||path.endsWith('.svg')&&path!=='public/images/supernerds-wordmark.svg')blocked.add(path);
}
if(blocked.size){console.error('Private or unapproved files in the index/history:\n'+[...blocked].join('\n'));process.exitCode=1}else console.log('Public source/history check passed: '+paths.size+' distinct paths. Still review diffs for secrets and personal data.');
