import { resolve } from 'node:path';
import { existsSync } from 'node:fs';
import { localDirectory } from './local-data.mjs';
import { openStore } from './store.mjs';

const dir = localDirectory();
if (!existsSync(resolve(dir, 'studio.sqlite')))
  throw new Error('Start the studio once before resetting its password.');
const store = openStore(dir);
store.transaction(() => {
  store.setPassword();
  if (process.argv.includes('--new-device')) store.forget('owner', 'studio');
});
store.close();
if (process.argv.includes('--new-device'))
  console.log('Previous owner authenticator disconnected. Link an authenticator app on the next login.');
console.log('Owner password reset. The new password is in', store.firstLogin);
