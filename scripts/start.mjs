// The container starts as root only to prepare its named volume, then drops privileges.
import {mkdirSync,chownSync,chmodSync} from 'node:fs';
if(process.getuid?.()===0){
 const uid=Number(process.env.APP_UID||1000),gid=Number(process.env.APP_GID||1000);
 if(!Number.isInteger(uid)||uid<1||!Number.isInteger(gid)||gid<1)throw Error('APP_UID and APP_GID must be positive non-root IDs');
 mkdirSync('data',{recursive:true});chownSync('data',uid,gid);chmodSync('data',0o700);
 process.setgroups([]);process.setgid(gid);process.setuid(uid);
}
process.umask(0o077);
await import('../server.mjs');
