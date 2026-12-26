import { openApplication } from './app.mjs';
import { existsSync } from 'node:fs';
const port = Number(process.env.PORT || 4173);
const host = process.env.HOST || '127.0.0.1';
const publicOrigin = process.env.PUBLIC_ORIGIN || '';
if (publicOrigin && !/^https:\/\/[a-zA-Z0-9.-]+(:\d+)?\/?$/.test(publicOrigin))
  throw new Error('Set PUBLIC_ORIGIN to your https website origin.');
if (!['127.0.0.1', '::1', 'localhost'].includes(host) && !publicOrigin)
  throw new Error('Set PUBLIC_ORIGIN before listening on a non-local address.');
process.umask(0o077);
const { server, store } = openApplication({
  directory: process.env.DATA_DIR,
  bootstrap: process.env.STUDIO_PASSWORD,
  zone: process.env.STUDIO_TIMEZONE,
  publicOrigin,
  trustProxy: process.env.TRUST_PROXY === '1',
});
server.listen(port, host, () => {
  const base = publicOrigin || 'http://' + (host === '::1' ? '[::1]' : host) + ':' + server.address().port;
  console.log('Nail studio ready at ' + base + '/');
  console.log('Owner dashboard at ' + base + '/admin');
  if (existsSync(store.firstLogin)) console.log('Private first sign-in password in ' + store.firstLogin);
});
for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => server.close());
