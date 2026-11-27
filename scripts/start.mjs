import {prepareDataDirectory} from './data-directory.mjs';
import {applyContainerSettings} from './container-settings.mjs';
prepareDataDirectory();
applyContainerSettings('data');
if(!process.env.HOST_PIN)throw Error('Run container setup with the same data volume first, or supply HOST_PIN through the environment. See docs/CONTAINER.md.');
await import('../server.mjs');
