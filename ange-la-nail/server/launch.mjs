// Double-click launcher for the local Mac installation. The standard server entry point is server/start.mjs.
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { localDirectory } from './local-data.mjs';
import { spawn } from 'node:child_process';
import { openApplication } from './app.mjs';

process.umask(0o077);
const host = '127.0.0.1',
  port = Number(process.env.STUDIO_LOCAL_PORT || 4173);
const base = 'http://' + host + ':' + port;
const access = join(localDirectory(), 'FIRST-LOGIN.txt');
function showLinks() {
  console.log('\nYour local studio is ready.\n');
  console.log('Website      ' + base + '/');
  console.log('Dashboard    ' + base + '/admin');
  if (existsSync(access))
    console.log('\nOpen the private file below for the initial owner password.\n' + access);
  if (process.platform === 'darwin' && !process.env.STUDIO_NO_BROWSER) {
    const open = (target) => spawn('/usr/bin/open', [target], { stdio: 'ignore' }).unref();
    open(base + '/');
    open(base + '/admin');
    if (existsSync(access)) open(access);
  }
}
async function alreadyRunning() {
  try {
    const res = await fetch(base + '/api/session', { signal: AbortSignal.timeout(1500), redirect: 'error' });
    return (await res.json()).application === 'nail-studio';
  } catch {
    return false;
  }
}
if (await alreadyRunning()) showLinks();
else {
  const { server } = openApplication();
  server.once('error', (err) => {
    console.error(
      err.code === 'EADDRINUSE'
        ? 'This port is already in use. Choose another with STUDIO_LOCAL_PORT.'
        : err.message,
    );
    process.exitCode = 1;
  });
  server.listen(port, host, () => {
    showLinks();
    console.log('\nLeave this window open. Press Control+C to stop the studio.');
  });
  for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => server.close());
}
