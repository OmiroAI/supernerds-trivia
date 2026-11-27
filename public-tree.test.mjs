import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
const check=entries=>spawnSync(process.execPath,['scripts/check-public-tree.mjs','--stdin'],{input:entries.map(([path,mode='100644'])=>mode+' example\t'+path+'\0').join(''),encoding:'utf8'});
test('publication guard permits only the six named demo screenshots',()=>{
 const allowed=['lobby','question','reveal','leaderboard','phone-vote','phone-result'].map(n=>['docs/screenshots/'+n+'.png']);assert.equal(check(allowed).status,0);
 for(const path of ['docs/screenshots/event.png','docs/screenshots/lobby.jpg','public/images/lobby.png','local/game.json','data/game.sqlite','exports/registrations.csv','.env'])assert.equal(check([[path]]).status,1,path);
});
test('approved screenshot names do not permit symlinks or hide blocked history',()=>{
 assert.equal(check([['docs/screenshots/lobby.png','120000']]).status,1);
 assert.equal(check([['docs/screenshots/lobby.png'],['data/game.sqlite','100644 history']]).status,1);
});
