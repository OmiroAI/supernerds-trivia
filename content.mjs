import {readFileSync,existsSync} from 'node:fs';
import {resolve} from 'node:path';

export function validateQuiz(input){
 const fail=message=>{throw Error('Quiz: '+message)};
 if(!input||typeof input!=='object'||Array.isArray(input))fail('expected a JSON object');
 if(typeof input.id!=='string'||!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(input.id))fail('id must use lowercase letters, numbers and hyphens');
 if(typeof input.title!=='string'||!input.title.trim())fail('title is required');
 if(!Array.isArray(input.questions)||!input.questions.length||input.questions.length>100)fail('provide 1–100 questions');
 const seconds=input.defaultTimerSeconds??30;
 const validTimer=n=>Number.isInteger(n)&&n>=10&&n<=600;
 if(!validTimer(seconds))fail('defaultTimerSeconds must be 10–600');
 const questions=input.questions.map((q,i)=>{
  const error=message=>fail('question '+(i+1)+': '+message);
  if(!q||typeof q!=='object')error('expected an object');
  if(typeof q.prompt!=='string'||!q.prompt.trim())error('prompt is required');
  if(!Array.isArray(q.options)||q.options.length<2||q.options.length>4||q.options.some(x=>typeof x!=='string'||!x.trim()))error('provide 2–4 nonempty options');
  if(new Set(q.options.map(x=>x.trim().toLowerCase())).size!==q.options.length)error('options must be different');
  const correct=q.answer===undefined?q.correctIndex:'ABCD'.indexOf(q.answer);
  if(q.answer!==undefined&&(typeof q.answer!=='string'||!/^[ABCD]$/.test(q.answer)))error('answer must be A, B, C or D');
  if(!Number.isInteger(correct)||correct<0||correct>=q.options.length)error('answer must refer to an available option');
  if(q.answer!==undefined&&q.correctIndex!==undefined&&q.correctIndex!==correct)error('answer and correctIndex disagree');
  const points=q.points??(q.warmup?0:1),timerSeconds=q.timerSeconds??seconds;
  if(!Number.isInteger(points)||points<0||points>100)error('points must be 0–100');
  if(q.warmup&&(i!==0||points!==0))error('warm-up must be first and worth zero points');
  if(!validTimer(timerSeconds))error('timerSeconds must be 10–600');
  if(q.revealFact!==undefined&&typeof q.revealFact!=='string')error('revealFact must be text');
  if(!q.revealFact&&!q.revealMedia?.length&&!q.revealImage&&!q.revealPresentation)error('add revealFact or a reveal visual');
  for(const field of ['questionImage','revealImage'])if(q[field]!==undefined&&!localImage(q[field]))error(field+' must be a local /media/ or /images/ path');
  if(q.optionImages!==undefined&&(!Array.isArray(q.optionImages)||q.optionImages.length!==q.options.length||q.optionImages.some(x=>!localImage(x))))error('optionImages must have one local path per option');
  if(q.revealMedia!==undefined&&(!Array.isArray(q.revealMedia)||q.revealMedia.some(m=>!m||!localImage(m.src)||typeof m.alt!=='string')))error('revealMedia requires local src and alt text');
  if(q.sources!==undefined&&(!Array.isArray(q.sources)||q.sources.some(x=>typeof x!=='string'||!/^https?:\/\//.test(x))))error('sources must be HTTP(S) links');
  if(q.hostNotes!==undefined&&typeof q.hostNotes!=='string')error('hostNotes must be text');
  if(q.revealPresentation!==undefined){
   const p=q.revealPresentation;
   if(!p||!['statement','timeline','quote','tombstones','laws','highlight-options'].includes(p.type))error('unknown revealPresentation type');
   if(['statement','timeline','quote'].includes(p.type)&&typeof p.text!=='string')error('presentation text is required');
   if(p.type==='laws'&&(!Array.isArray(p.items)||p.items.some(x=>typeof x!=='string')))error('laws presentation needs text items');
   if(p.type==='tombstones'&&(!Array.isArray(p.cards)||p.cards.some(x=>!x||typeof x.title!=='string'||typeof x.text!=='string')))error('tombstones presentation needs title/text cards');
  }
  const {answer,...rest}=q;return {...rest,id:i,correctIndex:correct,points,timerSeconds,warmup:!!q.warmup,revealFact:q.revealFact||''};
 });
 const scored=questions.filter(q=>!q.warmup).length,leaderboardAfter=input.leaderboardAfter??[];
 if(!Array.isArray(leaderboardAfter)||leaderboardAfter.some(n=>!Number.isInteger(n)||n<1||n>=scored)||new Set(leaderboardAfter).size!==leaderboardAfter.length)fail('leaderboardAfter must list distinct scored-question numbers before the final question');
 if(input.nextEvent){const e=input.nextEvent;if(!e||typeof e.title!=='string'||typeof e.url!=='string'||!/^https?:\/\//.test(e.url))fail('nextEvent requires title and HTTP(S) url');if(e.image&&!localImage(e.image))fail('nextEvent.image must be local')}
 return {...input,defaultTimerSeconds:seconds,questions,leaderboardAfter};
}
function localImage(path){return typeof path==='string'&&/^\/(media|images)\/[a-zA-Z0-9_./-]+$/.test(path)&&!path.split('/').includes('..')}
export function readQuiz(path){try{return validateQuiz(JSON.parse(readFileSync(path,'utf8')))}catch(error){throw Error(path+': '+error.message)}}
export function configuredQuiz(){const path=process.env.QUIZ_PATH||'local/game.json';if(process.env.QUIZ_PATH||existsSync(path))return readQuiz(resolve(path));return readQuiz(new URL('./examples/game.json',import.meta.url))}
