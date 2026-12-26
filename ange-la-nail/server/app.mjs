// The standard local server stays dependency-free. Vercel uses the same HTTP handler with PostgreSQL.
import { createServer } from 'node:http';
import { localDirectory } from './local-data.mjs';
import { openStore } from './store.mjs';
import { createHandler } from './handler.mjs';

export function openApplication({ directory, bootstrap, zone, ...options } = {}) {
  const store = openStore(directory || localDirectory(), bootstrap, zone);
  const server = createServer(createHandler(store, options));
  server.requestTimeout = 30000;
  server.headersTimeout = 15000;
  server.on('close', () => store.close());
  return { server, store };
}
