import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,writeFileSync,rmSync,statSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {readContainerSettings,saveContainerSettings,applyContainerSettings} from './scripts/container-settings.mjs';
function fixture(t){const path=mkdtempSync(join(tmpdir(),'trivia-container-'));t.after(()=>rmSync(path,{recursive:true,force:true}));return path}
test('container wizard saves private settings and seeds demo content once',t=>{
 const path=fixture(t);assert.equal(readContainerSettings(path),null);
 const saved=saveContainerSettings(path,{publicUrl:'https://quiz.example.com'});
 assert.match(saved.hostPin,/^\d{6}$/);assert.equal(statSync(join(path,'settings.json')).mode&0o777,0o600);
 assert.deepEqual(JSON.parse(readFileSync(join(path,'content/game.json'))),JSON.parse(readFileSync('examples/game.json')));
 writeFileSync(join(path,'content/game.json'),'private questions');writeFileSync(join(path,'game.sqlite'),'saved game');
 const again=saveContainerSettings(path,{publicUrl:'https://other.example.com'});
 assert.equal(again.hostPin,saved.hostPin);assert.equal(readFileSync(join(path,'content/game.json'),'utf8'),'private questions');assert.equal(readFileSync(join(path,'game.sqlite'),'utf8'),'saved game');
});
test('container settings supply runtime defaults without overriding manual installations',t=>{
 const path=fixture(t),empty={};assert.equal(applyContainerSettings(path,empty),false);assert.deepEqual(empty,{});
 saveContainerSettings(path,{publicUrl:'http://localhost:3100',hostPin:'654321'});
 assert.equal(applyContainerSettings(path,empty),true);assert.equal(empty.HOST_PIN,'654321');assert.equal(empty.QUIZ_PATH,join(path,'content/game.json'));assert.equal(empty.MEDIA_PATH,join(path,'content/media'));
 const env={HOST_PIN:'456789',PUBLIC_URL:'https://manual.example.com',QUIZ_PATH:'/private/game.json'};applyContainerSettings(path,env);
 assert.deepEqual(env,{HOST_PIN:'456789',PUBLIC_URL:'https://manual.example.com',QUIZ_PATH:'/private/game.json'});
});
test('invalid container settings do not create or overwrite configuration',t=>{
 const path=fixture(t);assert.throws(()=>saveContainerSettings(path,{publicUrl:'javascript:alert(1)'}));assert.equal(existsSync(join(path,'settings.json')),false);
 saveContainerSettings(path,{hostPin:'654321'});const before=readFileSync(join(path,'settings.json'),'utf8');
 for(const options of [{hostPin:'123'},{hostPin:'123456\nINVALID'},{publicUrl:'https://example.com/play'},{publicUrl:'https://name:secret@example.com'}])assert.throws(()=>saveContainerSettings(path,options));
 assert.equal(readFileSync(join(path,'settings.json'),'utf8'),before);
});
test('corrupt settings fail clearly instead of generating new credentials',t=>{
 const path=fixture(t);writeFileSync(join(path,'settings.json'),'{broken');assert.throws(()=>readContainerSettings(path));assert.throws(()=>saveContainerSettings(path,{}));assert.equal(readFileSync(join(path,'settings.json'),'utf8'),'{broken');
});
