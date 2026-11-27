import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,copyFileSync,readFileSync,writeFileSync,rmSync,existsSync,readdirSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {configure,desktopConfig,readEnv,saveDemoUrl} from './scripts/desktop-settings.mjs';
function fixture(t){const root=mkdtempSync(join(tmpdir(),'trivia desktop '));mkdirSync(join(root,'examples'));copyFileSync('examples/game.json',join(root,'examples/game.json'));t.after(()=>rmSync(root,{recursive:true,force:true}));return root}
test('desktop setup generates private defaults, stable project identity and sample content',t=>{
 const root=fixture(t),result=configure(root,{mode:'local',uid:501,gid:20}),env=readEnv(join(root,'.env'));
 assert.match(env.HOST_PIN,/^\d{6}$/);assert.match(env.COMPOSE_PROJECT_NAME,/^supernerds-[a-f0-9]+$/);assert.equal(env.APP_UID,'501');assert.equal(env.APP_GID,'20');assert.equal(result.url,'http://localhost:3100');
 assert.deepEqual(JSON.parse(readFileSync(join(root,'local/game.json'))),JSON.parse(readFileSync('examples/game.json')));
 assert.equal(desktopConfig(root).project,env.COMPOSE_PROJECT_NAME);
});
test('reconfiguring keeps PIN, project, custom quiz and data; backs up settings',t=>{
 const root=fixture(t);configure(root,{mode:'local'});const original=readEnv(join(root,'.env'));
 writeFileSync(join(root,'local/game.json'),'my private quiz');mkdirSync(join(root,'data'));writeFileSync(join(root,'data/game.sqlite'),'saved results');
 configure(root,{mode:'lan',ip:'192.168.1.42',lanPort:8088});const env=readEnv(join(root,'.env'));
 assert.equal(env.PUBLIC_URL,'http://192.168.1.42:8088');assert.equal(env.HOST_PIN,original.HOST_PIN);assert.equal(env.COMPOSE_PROJECT_NAME,original.COMPOSE_PROJECT_NAME);assert.equal(env.BIND_ADDRESS,'127.0.0.1');
 assert.equal(readFileSync(join(root,'local/game.json'),'utf8'),'my private quiz');assert.equal(readFileSync(join(root,'data/game.sqlite'),'utf8'),'saved results');assert.equal(readdirSync(join(root,'backups')).length,1);
});
test('an existing manual project is not silently given a different volume name',t=>{
 const root=fixture(t);writeFileSync(join(root,'.env'),'# retained\nHOST_PIN=123456\nPORT=3105\nCUSTOM="keep me"\n');
 configure(root,{mode:'local'});const config=desktopConfig(root);assert.equal(config.project,'');assert.equal(config.port,'3105');assert.equal(config.url,'http://localhost:3105');assert.match(readFileSync(join(root,'.env'),'utf8'),/# retained/);assert.equal(readEnv(join(root,'.env')).CUSTOM,'keep me');
});
test('invalid network settings cannot partially overwrite a working configuration',t=>{
 const root=fixture(t);configure(root,{mode:'local'});const before=readFileSync(join(root,'.env'),'utf8');
 for(const options of [{mode:'lan',ip:'127.0.0.1'},{mode:'lan',ip:'192.168.1.4',lanPort:3100},{mode:'lan',ip:'192.168.1.4',lanPort:'8080\nHOST_PIN=111111'},{mode:'tunnel',url:'https://example.com/path',token:'a'.repeat(64)},{mode:'tunnel',url:'http://quiz.example.com',token:'a'.repeat(64)},{mode:'tunnel',url:'https://quiz.example.com',token:'not-a-token'}])assert.throws(()=>configure(root,options));
 assert.equal(readFileSync(join(root,'.env'),'utf8'),before);assert.equal(readdirSync(join(root,'backups')).length,0);assert.equal(existsSync(join(root,'.tunnel.env')),false);
});
test('connector tokens stay in their own local file and can be reused',t=>{
 const root=fixture(t),token='example-token-'.repeat(8);configure(root,{mode:'tunnel',url:'https://quiz.example.com',token});
 assert.equal(readEnv(join(root,'.tunnel.env')).TUNNEL_TOKEN,token);assert.ok(!readFileSync(join(root,'.env'),'utf8').includes(token));
 configure(root,{mode:'tunnel',url:'https://new.example.com'});assert.equal(readEnv(join(root,'.tunnel.env')).TUNNEL_TOKEN,token);assert.equal(desktopConfig(root).url,'https://new.example.com');
});
test('demo URL update preserves identity and rejects arbitrary destinations',t=>{
 const root=fixture(t);configure(root,{mode:'demo'});const before=readEnv(join(root,'.env'));
 for(const url of ['https://example.com','http://sample.trycloudflare.com','https://sample.trycloudflare.com.evil.test'])assert.throws(()=>saveDemoUrl(root,url));
 saveDemoUrl(root,'https://sample-demo.trycloudflare.com');const env=readEnv(join(root,'.env'));assert.equal(env.PUBLIC_URL,'https://sample-demo.trycloudflare.com');assert.equal(env.HOST_PIN,before.HOST_PIN);assert.equal(env.COMPOSE_PROJECT_NAME,before.COMPOSE_PROJECT_NAME);
 configure(root,{mode:'local'});assert.throws(()=>saveDemoUrl(root,'https://sample-demo.trycloudflare.com'));
});
test('desktop wizard refuses external content installations without changing them',t=>{
 const root=fixture(t),text='HOST_PIN=123456\nLOCAL_CONTENT_DIR=/private/event\n';writeFileSync(join(root,'.env'),text);
 assert.throws(()=>configure(root,{mode:'local'}),/external private content/);assert.equal(readFileSync(join(root,'.env'),'utf8'),text);assert.equal(existsSync(join(root,'local')),false);
});
test('setup can choose port and PIN without editing configuration files',t=>{
 const root=fixture(t);configure(root,{mode:'local',appPort:'3102',hostPin:'654321'});
 assert.equal(desktopConfig(root).url,'http://localhost:3102');assert.equal(readEnv(join(root,'.env')).HOST_PIN,'654321');
 const project=desktopConfig(root).project;
 configure(root,{mode:'lan',ip:'192.168.1.42',appPort:'3103',hostPin:'456789'});
 assert.equal(desktopConfig(root).port,'3103');assert.equal(desktopConfig(root).project,project);assert.equal(readEnv(join(root,'.env')).HOST_PIN,'456789');
});
test('invalid wizard PIN or app port cannot alter existing settings',t=>{
 const root=fixture(t);configure(root,{mode:'local'});const before=readFileSync(join(root,'.env'),'utf8');
 for(const options of [{hostPin:'123'},{hostPin:'abcdef'},{hostPin:'123456\nPORT=8080'},{appPort:'80'},{appPort:'invalid'},{mode:'lan',ip:'192.168.1.42',appPort:'8080',lanPort:'8080'}])assert.throws(()=>configure(root,{mode:'local',...options}));
 assert.equal(readFileSync(join(root,'.env'),'utf8'),before);assert.equal(readdirSync(join(root,'backups')).length,0);
});
