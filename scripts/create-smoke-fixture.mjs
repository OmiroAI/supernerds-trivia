import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
process.umask(0o077);
const quiz=JSON.parse(readFileSync('examples/game.json','utf8'));quiz.id='smoke-demo';quiz.defaultTimerSeconds=10;
for(const q of quiz.questions)q.timerSeconds=10;
mkdirSync('local/smoke/media',{recursive:true});writeFileSync('local/smoke/game.json',JSON.stringify(quiz,null,2)+'\n',{flag:'wx'});
console.log('Isolated demo created at local/smoke/game.json; existing fixtures are never overwritten.');
