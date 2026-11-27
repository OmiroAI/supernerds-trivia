// The operator must stop the server first; the existing activation script checks
// --server-stopped, validates content, backs up SQLite and archives the old game.
import {prepareDataDirectory} from './data-directory.mjs';
prepareDataDirectory();
process.argv=['node','activate','data/content/game.json',...process.argv.slice(2)];
await import('./activate-game.mjs');
