import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
process.umask(0o077);
const quiz=JSON.parse(readFileSync('examples/game.json','utf8'));
Object.assign(quiz,{id:'screenshot-demo',title:'SUPERNERDS DEMO',defaultTimerSeconds:60,leaderboardAfter:[1]});
for(const q of quiz.questions)q.timerSeconds=60;
mkdirSync('local/screenshots/media',{recursive:true});
writeFileSync('local/screenshots/game.json',JSON.stringify(quiz,null,2)+'\n',{flag:'wx'});
console.log('Created local/screenshots/game.json. Existing fixtures are never overwritten.');
