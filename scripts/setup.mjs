import {mkdirSync,existsSync,copyFileSync,writeFileSync} from 'node:fs';
import {randomInt} from 'node:crypto';
process.umask(0o077);mkdirSync('local/media',{recursive:true});mkdirSync('backups',{recursive:true});
if(!existsSync('local/game.json'))copyFileSync('examples/game.json','local/game.json');
if(!existsSync('.env'))writeFileSync('.env','HOST_PIN='+randomInt(100000,1000000)+'\nPUBLIC_URL=http://localhost:3100\nAPP_UID='+(process.getuid?.()||1000)+'\nAPP_GID='+(process.getgid?.()||1000)+'\n');
console.log('Ready. Your generated host PIN is in .env. Edit local/game.json to write your quiz. Existing files were kept.');
