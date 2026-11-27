import {existsSync,readFileSync,mkdirSync,copyFileSync,writeFileSync,renameSync,chmodSync} from 'node:fs';
import {join} from 'node:path';
import {randomInt,randomBytes} from 'node:crypto';
import {origin} from './desktop-settings.mjs';

export function readContainerSettings(directory){
 const file=join(directory,'settings.json');if(!existsSync(file))return null;
 const settings=JSON.parse(readFileSync(file,'utf8'));
 if(settings.version!==1||!/^\d{6}$/.test(settings.hostPin))throw Error('Invalid saved container configuration');
 return {version:1,hostPin:settings.hostPin,publicUrl:origin(settings.publicUrl)};
}
export function saveContainerSettings(directory,{hostPin,publicUrl},sample='examples/game.json'){
 const old=readContainerSettings(directory);
 const pin=hostPin??old?.hostPin??String(randomInt(100000,1000000));
 if(typeof pin!=='string'||!/^\d{6}$/.test(pin))throw Error('Choose a six-digit host PIN');
 const settings={version:1,hostPin:pin,publicUrl:origin(publicUrl??old?.publicUrl??'http://localhost:3100')};
 process.umask(0o077);mkdirSync(join(directory,'content/media'),{recursive:true});
 if(!existsSync(join(directory,'content/game.json')))copyFileSync(sample,join(directory,'content/game.json'));
 const file=join(directory,'settings.json'),tmp=file+'.'+randomBytes(6).toString('hex')+'.tmp';
 writeFileSync(tmp,JSON.stringify(settings,null,2)+'\n',{mode:0o600});chmodSync(tmp,0o600);renameSync(tmp,file);
 return settings;
}
export function applyContainerSettings(directory,env=process.env){
 const settings=readContainerSettings(directory);if(!settings)return false;
 env.HOST_PIN??=settings.hostPin;env.PUBLIC_URL??=settings.publicUrl;
 if(!env.QUIZ_PATH){env.QUIZ_PATH=join(directory,'content/game.json');env.MEDIA_PATH??=join(directory,'content/media')}
 return true;
}
