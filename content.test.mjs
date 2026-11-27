import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readQuiz,validateQuiz} from './content.mjs';
const sample=()=>readQuiz('examples/game.json');
test('letter answers, timer defaults and inferred IDs normalize for the server',()=>{const q=sample();assert.equal(q.questions.length,6);assert.equal(q.questions[0].correctIndex,1);assert.equal(q.questions[0].points,0);assert.equal(q.questions[4].timerSeconds,45);assert.deepEqual(q.questions.map(q=>q.id),[0,1,2,3,4,5]);});
test('invalid answer, timer, image path and ranking break produce useful errors',()=>{
 for(const mutate of [q=>q.questions[1].correctIndex=9,q=>q.questions[1].timerSeconds=0,q=>q.questions[1].questionImage='/media/../secret',q=>q.leaderboardAfter=[99],q=>q.questions[1].options=['Same','Same']]){const q=sample();mutate(q);assert.throws(()=>validateQuiz(q),/Quiz:/)}
});
