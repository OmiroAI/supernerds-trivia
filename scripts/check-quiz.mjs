import {readQuiz} from '../content.mjs';
import {existsSync} from 'node:fs';
import {join} from 'node:path';
const path=process.argv[2]||'local/game.json';
try{
 const quiz=readQuiz(path);
 const paths=quiz.questions.flatMap(q=>[q.questionImage,q.revealImage,...(q.optionImages||[]),...(q.revealMedia||[]).map(m=>m.src)]).concat(quiz.nextEvent?.image).filter(Boolean);
 for(const p of paths)if(!existsSync(join('local/media',p.replace(/^\/(media|images)\//,''))))throw Error('Missing image: '+p+' (put it in local/media)');
 console.log('OK: '+quiz.title+' — '+quiz.questions.length+' questions, '+quiz.questions.reduce((n,q)=>n+q.points,0)+' possible points.');
}catch(error){console.error(error.message);process.exitCode=1}
