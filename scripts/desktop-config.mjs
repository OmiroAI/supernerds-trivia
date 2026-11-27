import {desktopConfig,saveDemoUrl} from './desktop-settings.mjs';
try{
 const [command,value]=process.argv.slice(2);
 if(command==='demo-url')console.log(saveDemoUrl(process.cwd(),value));
 else{const config=desktopConfig(process.cwd());if(!['mode','url','port','project'].includes(command))throw Error('Unknown launcher command');console.log(config[command])}
}catch(error){console.error(error.message);process.exitCode=1}
