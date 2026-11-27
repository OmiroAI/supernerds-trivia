import {DatabaseSync} from 'node:sqlite';
import {mkdirSync,chmodSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
process.umask(0o077);
const source=resolve(process.env.DB_PATH||'data/game.sqlite'),destination=resolve(process.argv[2]||'data/backup-'+Date.now()+'.sqlite');
if(source===destination)throw Error('Choose a different backup filename');
mkdirSync(dirname(destination),{recursive:true});const db=new DatabaseSync(source,{readOnly:true});
db.prepare('VACUUM INTO ?').run(destination);db.close();chmodSync(destination,0o600);console.log('Backup created: '+destination);
