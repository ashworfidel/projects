import { createHandler } from './handler.mjs';

// A rewrite may arrive as the original path or as the function's destination with a route parameter.
export function requestRoute(req) {
  const url = new URL(req.url, 'https://studio.invalid');
  if (url.pathname === '/api/studio') {
    const route = url.searchParams.get('_studio') || req.query?._studio || '';
    if (
      typeof route !== 'string' ||
      !/^\/(?:admin\/?|steward\/?|index\.html|look\/[a-z0-9-]+|media\/upload-[a-f0-9]+|api\/[a-z0-9/-]+)?$/.test(
        route,
      )
    )
      return '/unknown';
    url.pathname = route;
  }
  url.searchParams.delete('_studio');
  return url.pathname + url.search;
}

export function publicHosts(env) {
  const hosts = new Map();
  const allow = (address) => {
    if (!address) return;
    const origin = address.startsWith('https://') ? address : 'https://' + address;
    if (!/^https:\/\/[a-z0-9.-]+(:\d+)?\/?$/i.test(origin)) throw new Error('Invalid site origin.');
    const url = new URL(origin);
    hosts.set(url.host, url.origin);
  };
  // Never enable a production address on a preview build.
  if (env.VERCEL_ENV !== 'preview') {
    allow(env.PUBLIC_ORIGIN);
    allow(env.VERCEL_PROJECT_PRODUCTION_URL);
  }
  // Serve the backup directly so visitors never need a second DNS lookup on the main name.
  if (env.VERCEL_ENV === 'production') allow(env.PUBLIC_BACKUP_ORIGIN);
  allow(env.VERCEL_URL);
  allow(env.VERCEL_BRANCH_URL);
  return hosts;
}

export function hostedHandler(store, env = process.env, clock = Date.now, webStore = store) {
  const handlers = new Map();
  for (const [host, origin] of publicHosts(env)) {
    handlers.set(
      host,
      createHandler(store, {
        publicOrigin: origin,
        webStore,
        trustProxy: true,
        managedCompression: true,
        clock,
        mfaKey: env.STUDIO_MFA_KEY,
        trustedGeo: env.VERCEL === '1',
      }),
    );
  }
  return async (req, res) => {
    const handler = handlers.get((req.headers.host || '').toLowerCase());
    if (!handler) {
      res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' });
      return res.end('Use the configured studio address.');
    }
    req.url = requestRoute(req);
    return handler(req, res);
  };
}
