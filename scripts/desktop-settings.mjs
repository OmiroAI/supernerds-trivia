import {existsSync,readFileSync,writeFileSync,renameSync,mkdirSync,copyFileSync,chmodSync} from 'node:fs';
import {join} from 'node:path';
import {randomBytes,randomInt} from 'node:crypto';
import {isIP} from 'node:net';

export const modes=['local','lan','tunnel','demo'];
export function readEnv(file){
 const values={};if(!existsSync(file))return values;
 for(const line of readFileSync(file,'utf8').split(/\r?\n/)){
  const match=line.match(/^\s*([A-Z_][A-Z0-9_]*)\s*=\s*(.*?)\s*$/);if(!match)continue;
  let value=match[2];if(/^(['"]).*\1$/.test(value))value=value.slice(1,-1);
  values[match[1]]=value;
 }return values;
}
function writeEnv(file,updates){
 const before=existsSync(file)?readFileSync(file,'utf8'):'';
 const lines=before.split(/\r?\n/).filter(line=>!Object.keys(updates).some(k=>new RegExp('^\\s*'+k+'\\s*=').test(line)));
 while(lines.at(-1)==='')lines.pop();
 const text=[...lines,...Object.entries(updates).map(([k,v])=>k+'='+v),''].join('\n');
 const temp=file+'.desktop-tmp';writeFileSync(temp,text,{mode:0o600});chmodSync(temp,0o600);renameSync(temp,file);
}
export function port(value,label='Port'){
 if(!/^\d+$/.test(String(value))||Number(value)<1024||Number(value)>65535)throw Error(label+' must be 1024–65535');
 return String(Number(value));
}
export function origin(value){
 let url;try{url=new URL(value)}catch{throw Error('Enter a complete http:// or https:// address')}
 if(!['http:','https:'].includes(url.protocol)||url.username||url.password||url.search||url.hash||url.pathname!=='/')throw Error('Use only the address, without a path, credentials or query string');
 return url.origin;
}
export function lanAddress(value){
 if(isIP(value)!==4)throw Error('Enter the computer’s private IPv4 address, for example 192.168.1.50');
 const [a,b]=value.split('.').map(Number);
 if(!(a===10||a===192&&b===168||a===172&&b>=16&&b<=31))throw Error('Use the private Wi-Fi/LAN address (10.x, 172.16–31.x or 192.168.x)');
 return value;
}
export function configure(root,{mode,ip,lanPort=8080,url,token,hostPin,appPort:requestedPort,uid=process.getuid?.()||1000,gid=process.getgid?.()||1000}={}){
 if(!modes.includes(mode))throw Error('Choose a connection mode');
 const file=join(root,'.env'),fresh=!existsSync(file),old=readEnv(file);
 if(old.LOCAL_CONTENT_DIR&&!['local','./local'].includes(old.LOCAL_CONTENT_DIR))throw Error('This installation uses external private content. Keep using the manual deployment guide; the desktop wizard will not modify it.');
 if(old.HOST_PIN&&!/^\d{6}$/.test(old.HOST_PIN))throw Error('The existing HOST_PIN is invalid. Fix it in .env; it will not be replaced automatically.');
 if(hostPin!==undefined&&!/^\d{6}$/.test(hostPin))throw Error('The host PIN must contain exactly six digits');
 const appPort=port(requestedPort??old.PORT??3100),updates={DESKTOP_MODE:mode,BIND_ADDRESS:'127.0.0.1',PORT:appPort};
 if(hostPin!==undefined)updates.HOST_PIN=hostPin;
 else if(!old.HOST_PIN)updates.HOST_PIN=String(randomInt(100000,1000000));
 if(!old.APP_UID)updates.APP_UID=uid;
 if(!old.APP_GID)updates.APP_GID=gid;
 if(fresh)updates.COMPOSE_PROJECT_NAME='supernerds-'+randomBytes(5).toString('hex');
 let tunnelToken;
 if(mode==='lan'){
  const selectedPort=port(lanPort,'Wi-Fi port');if(selectedPort===appPort)throw Error('The Wi-Fi port must differ from the app port');
  updates.LAN_PORT=selectedPort;updates.PUBLIC_URL='http://'+lanAddress(ip)+':'+selectedPort;
 }else if(mode==='tunnel'){
  updates.PUBLIC_URL=origin(url);const host=new URL(updates.PUBLIC_URL).hostname;
  if(!updates.PUBLIC_URL.startsWith('https://')||isIP(host)||!host.includes('.')||host.endsWith('.trycloudflare.com'))throw Error('Use your own HTTPS hostname, for example https://quiz.example.com');
  tunnelToken=token||readEnv(join(root,'.tunnel.env')).TUNNEL_TOKEN;
  if(typeof tunnelToken!=='string'||!/^[-A-Za-z0-9._+/=]{32,4096}$/.test(tunnelToken))throw Error('A valid connector token is required. Paste only the token, not a Docker command.');
 }else updates.PUBLIC_URL='http://localhost:'+appPort;
 // Validate everything before changing any existing file.
 process.umask(0o077);mkdirSync(join(root,'local/media'),{recursive:true});mkdirSync(join(root,'backups'),{recursive:true});
 const quiz=join(root,'local/game.json');if(!existsSync(quiz))copyFileSync(join(root,'examples/game.json'),quiz);
 if(!fresh)copyFileSync(file,join(root,'backups','desktop-settings-'+Date.now()+'-'+randomBytes(3).toString('hex')+'.env'));
 if(mode==='tunnel')writeEnv(join(root,'.tunnel.env'),{TUNNEL_TOKEN:tunnelToken});
 writeEnv(file,updates);
 return {fresh,url:updates.PUBLIC_URL,newPin:updates.HOST_PIN,mode};
}
export function desktopConfig(root){
 const env=readEnv(join(root,'.env'));
 if(!modes.includes(env.DESKTOP_MODE))throw Error('Run Setup Trivia first. Existing manual installations are not changed by the launcher.');
 if(!/^\d{6}$/.test(env.HOST_PIN||''))throw Error('HOST_PIN must contain six digits in .env');
 if(env.COMPOSE_PROJECT_NAME&&!/^[a-z0-9][a-z0-9_-]*$/.test(env.COMPOSE_PROJECT_NAME))throw Error('Invalid COMPOSE_PROJECT_NAME in .env');
 return {mode:env.DESKTOP_MODE,url:origin(env.PUBLIC_URL),port:port(env.PORT||3100),project:env.COMPOSE_PROJECT_NAME||''};
}
export function saveDemoUrl(root,value){
 const config=desktopConfig(root),url=origin(value);
 if(config.mode!=='demo'||!/^https:\/\/[a-z0-9-]+\.trycloudflare\.com$/.test(url))throw Error('Only a Quick Tunnel HTTPS address can be used in demo mode');
 writeEnv(join(root,'.env'),{PUBLIC_URL:url});return url;
}
