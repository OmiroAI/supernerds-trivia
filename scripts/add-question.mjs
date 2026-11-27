import {createInterface} from 'node:readline/promises';
import {stdin,stdout} from 'node:process';
import {readFileSync,writeFileSync,copyFileSync} from 'node:fs';
import {validateQuiz} from '../content.mjs';
const path=process.argv[2]||'local/game.json',quiz=JSON.parse(readFileSync(path,'utf8')),rl=createInterface({input:stdin,output:stdout});
try{
 const prompt=await rl.question('Question: '),options=[];
 for(const letter of 'ABCD')options.push(await rl.question('Option '+letter+': '));
 const answer=(await rl.question('Correct answer (A/B/C/D): ')).trim().toUpperCase();
 const revealFact=await rl.question('Short reveal explanation: ');
 const timerSeconds=Number(await rl.question('Seconds ['+(quiz.defaultTimerSeconds||30)+']: ')||quiz.defaultTimerSeconds||30);
 const points=Number(await rl.question('Points [1]: ')||1);
 quiz.questions.push({prompt,options,answer,revealFact,timerSeconds,points});validateQuiz(quiz);
 process.umask(0o077);copyFileSync(path,path+'.bak');writeFileSync(path,JSON.stringify(quiz,null,2)+'\n');
 console.log('Question added. Run npm run quiz:check before starting.');
}finally{rl.close()}
