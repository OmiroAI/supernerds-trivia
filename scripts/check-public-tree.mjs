// Check staged/tracked files, not ignored local content. Run before every push.
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
const entries=(process.argv.includes('--stdin')?readFileSync(0,'utf8'):execFileSync('git',['ls-files','--stage','-z'],{encoding:'utf8'})).split('\0').filter(Boolean);
const blocked=[];
for(const entry of entries){
 const [meta,path]=entry.split('\t');
 if(meta.startsWith('120000')||/^(local|data|backups|reports|private-archives|content)\//.test(path)||/(^|\/)(\.env(?:\..*)?|\.tunnel\.env|\.cloudflare-token)$/.test(path)&&path!=='.env.example'||/\.(sqlite.*|db|csv|bundle|zip|tgz|tar(?:\.gz)?)$/i.test(path)||/^public\/images\//.test(path)&&path!=='public/images/supernerds-wordmark.svg')blocked.push(path);
}
if(blocked.length){console.error('Private or unapproved files in Git:\n'+blocked.join('\n'));process.exitCode=1}else console.log('Public tree check passed: '+entries.length+' tracked files. Still review diffs for secrets and personal data.');
