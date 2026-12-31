import {
  rememberGuestVisit,
  guestReviewSeconds,
  guestReviewVisits,
  forgetGuestVisits,
} from './guest-reviews.mjs';
import { recordEvent, studioInsights } from './insights.mjs';
import {
  ownerRequests,
  checkPhotoAccess,
  customerHome,
  updateCustomer,
  createRequest,
  guestThread,
  replyToRequest,
  confirmationFields,
  bookVisit,
} from './customers.mjs';
import { randomBytes } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { check, calendarBounds, getAvailability, plusDays, validDay } from '../shared/calendar.mjs';
import { editConfiguration, changeVisit, createReview, publicData } from '../shared/actions.mjs';
import { newId, freshToken, validPassword } from './identity.mjs';
import {
  beginOwnerAuth,
  finishOwnerAuth,
  signInCustomer,
  issueRecoveryKey,
  findCustomer,
  clientLife,
  changeCustomerPassword,
  resetCustomerPassword,
} from './auth.mjs';
import { fingerprint } from './identity.mjs';
import { sendProject, receiveProjectReply, editWebsite, websiteInbox, publicWebsiteContact } from './projects.mjs';
import { renderSite } from '../build.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const imageDir = join(root, 'public', 'images');
const images = new Set(
  readdirSync(imageDir)
    .filter((file) => file.endsWith('.webp'))
    .map((file) => file.slice(0, -5)),
);
const imageRefs = (cfg) =>
  new Set(
    [
      cfg.studio.artistPhoto,
      ...cfg.gallery.flatMap((g) => [g.image, ...g.stages]),
      ...cfg.services.map((s) => s.image),
    ].filter((k) => k?.startsWith('upload-')),
  );
function json(res, obj, status = 200) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(obj));
}
async function readBody(req, limit) {
  check(req.headers['content-type']?.split(';')[0] === 'application/json', 'JSON required.', 415);
  // A Node hosting adapter may already have parsed the JSON body.
  if (req.readableEnded && req.body !== undefined) {
    let parsed;
    try {
      parsed =
        typeof req.body === 'string' || Buffer.isBuffer(req.body) ? JSON.parse(String(req.body)) : req.body;
    } catch {
      check(false, 'Please send a valid request.');
    }
    check(parsed && typeof parsed === 'object' && !Array.isArray(parsed), 'Invalid request.');
    check(Buffer.byteLength(JSON.stringify(parsed)) <= limit, 'The upload is too large.', 413);
    return parsed;
  }
  let size = 0;
  const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    check(size <= limit, 'The upload is too large.', 413);
    chunks.push(chunk);
  }
  let data;
  try {
    data = JSON.parse(Buffer.concat(chunks).toString());
  } catch {
    check(false, 'Please send a valid request.');
  }
  check(data && typeof data === 'object' && !Array.isArray(data), 'Invalid request.');
  return data;
}
function apiLimiter(clock) {
  const buckets = new Map();
  return (ip, group, limit) => {
    const key = ip + ':' + group,
      now = clock();
    if (buckets.size > 1000) for (const [k, b] of buckets) if (now > b.expiry) buckets.delete(k);
    const value = buckets.get(key);
    const item = !value || value.expiry <= now ? { count: 0, expiry: now + 60000 } : value;
    item.count++;
    buckets.set(key, item);
    check(item.count <= limit, 'Too many attempts. Please try again in a minute.', 429);
  };
}
const publicConfirmation = confirmationFields;

export function createHandler(
  store,
  {
    publicOrigin = '',
    trustProxy = false,
    clock = Date.now,
    managedCompression = false,
    mfaKey = store.mfaKey,
    webStore = store,
    trustedGeo = false,
  } = {},
) {
  const limit = store.limit || apiLimiter(clock);
  const sessions = new Map();
  const origin = publicOrigin ? new URL(publicOrigin).origin : '';
  const secure = origin.startsWith('https:');
  const cookie = '; HttpOnly; Path=/; SameSite=Strict' + (secure ? '; Secure' : '');
  const issueSession = async (res, version) => {
    const key = freshToken(),
      until = clock() + 43200000;
    if (store.addSession) await store.addSession(key, until, version);
    else {
      for (const [id, s] of sessions) if (s.until < clock()) sessions.delete(id);
      sessions.set(key, { until, version });
    }
    res.setHeader('Set-Cookie', 'studio_session=' + key + cookie + '; Max-Age=43200');
  };
  // A separate inbox outage must not prevent appointments or hide the salon dashboard.
  const readWebsite = async (inbox = false) => {
    try {
      if (webStore) return await (inbox ? websiteInbox(webStore, clock()) : publicWebsiteContact(webStore));
    } catch (error) {
      console.error('Website enquiry database unavailable', error.code || error.name);
    }
    return inbox
      ? { unavailable: true, messages: [], profile: { phone: '', version: 0 } }
      : { unavailable: true, phone: '' };
  };
  const writeWebsite = async (operation) => {
    try {
      if (webStore) return await webStore.write(operation);
    } catch (error) {
      if (error.status) throw error;
      console.error('Website enquiry save failed', error.code || error.name);
    }
    check(false, 'The website inbox is temporarily unavailable. Keep your brief and try again shortly.', 503);
  };
  const dashboard = async () => {
    const config = await store.cfg();
    return {
      config,
      visits: await store.visits(),
      requests: await ownerRequests(store),
      web: await readWebsite(true),
      backupRemaining: (await store.record('owner', 'studio'))?.backup?.length,
      ...calendarBounds(config, clock()),
    };
  };
  const page = renderSite(false);
  return async function handle(req, res) {
    try {
      const ip = trustProxy
        ? String(req.headers['x-real-ip'] || req.socket.remoteAddress)
        : req.socket.remoteAddress;
      const host = req.headers.host || '';
      check(/^[a-z0-9.\-:[\]]+$/i.test(host), 'Invalid host.', 400);
      if (origin) check(host.toLowerCase() === new URL(origin).host.toLowerCase(), 'Unknown host.', 403);
      else check(/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i.test(host), 'Use the local studio link.', 403);
      const base = origin || 'http://' + host;
      const url = new URL(req.url, base);
      const path = url.pathname;
      const isGet = req.method === 'GET' || req.method === 'HEAD';
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('X-Frame-Options', 'DENY');
      res.setHeader('Referrer-Policy', 'no-referrer');
      res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
      res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
      res.setHeader('Cache-Control', 'no-store');
      const nonce = randomBytes(16).toString('base64');
      res.setHeader(
        'Content-Security-Policy',
        `default-src 'self'; base-uri 'none'; object-src 'none'; script-src 'nonce-${nonce}'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; frame-ancestors 'none'; form-action 'self'; connect-src 'self'`,
      );
      if (secure) res.setHeader('Strict-Transport-Security', 'max-age=31536000');
      if (
        isGet &&
        (/^\/(index\.html|steward\/?|admin\/?)?$/.test(path) || /^\/look\/[a-z0-9-]+$/.test(path))
      ) {
        const cfg = await store.cfg();
        const data = publicData(cfg, await store.approved(), clock());
        const look = path.startsWith('/look/') ? data.gallery.find((g) => g.id === path.split('/')[2]) : null;
        const steward = /^\/steward\/?$/.test(path);
        if (steward) data.webContact = await readWebsite();
        const html = page({
          steward,
          data,
          nonce,
          origin: cfg.studio.siteUrl || base,
          look,
          admin: path.startsWith('/admin'),
        });
        const compress = !managedCompression && /\bgzip\b/i.test(req.headers['accept-encoding'] || '');
        res.writeHead(200, {
          'Content-Type': 'text/html; charset=utf-8',
          Vary: 'Accept-Encoding',
          ...(compress ? { 'Content-Encoding': 'gzip' } : {}),
        });
        return res.end(compress ? gzipSync(html, { level: 4 }) : html);
      }
      if (isGet && /^\/(images\/[a-z0-9-]+\.webp|fonts\/[a-z]+\.woff2|favicon\.svg)$/.test(path)) {
        let bytes;
        try {
          bytes = readFileSync(join(root, 'public', path));
        } catch {
          check(false, 'File not found.', 404);
        }
        const type = path.endsWith('.webp')
          ? 'image/webp'
          : path.endsWith('.svg')
            ? 'image/svg+xml'
            : 'font/woff2';
        res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'public, max-age=86400' });
        return res.end(bytes);
      }
      const sid = /(?:^|;\s*)studio_session=([A-Za-z0-9_-]+)/.exec(req.headers.cookie || '')?.[1];
      const customerToken = /(?:^|;\s*)studio_client=([A-Za-z0-9_-]{43})(?:;|$)/.exec(
        req.headers.cookie || '',
      )?.[1];
      const guestToken = /(?:^|;\s*)studio_guest_reviews=([A-Za-z0-9_-]{43})(?:;|$)/.exec(
        req.headers.cookie || '',
      )?.[1];
      const guestCookie = (token) =>
        res.setHeader(
          'Set-Cookie',
          'studio_guest_reviews=' +
            token +
            cookie.replace('Path=/', 'Path=/api/') +
            '; Max-Age=' +
            (token ? guestReviewSeconds : 0),
        );
      const clientCookie = (token) =>
        res.setHeader(
          'Set-Cookie',
          'studio_client=' + (token || '') + cookie + '; Max-Age=' + (token ? clientLife : 0),
        );
      const session = sessions.get(sid);
      const signedIn =
        !sid || sid.length !== 43
          ? false
          : store.hasSession
            ? await store.hasSession(sid, clock())
            : !!session && session.until > clock() && session.version === store.authVersion();
      if (isGet && /^\/media\/upload-[a-f0-9]+$/.test(path)) {
        const key = path.slice(7);
        const cfg = await store.cfg();
        if (!signedIn) {
          if (cfg.showSamples === false) cfg.gallery = cfg.gallery.filter((g) => !g.sample);
          cfg.services = cfg.services.filter((service) => service.active);
        }
        const photo = imageRefs(cfg).has(key) && (await store.photo(key));
        check(photo, 'Image not found.', 404);
        res.writeHead(200, { 'Content-Type': 'image/jpeg', 'Cache-Control': 'private, max-age=300' });
        return res.end(photo);
      }
      check(path.startsWith('/api/'), 'Page not found.', 404);
      check(isGet || req.method === 'POST', 'Unsupported method.', 405);
      if (!isGet) {
        check(!req.headers.origin || req.headers.origin === base, 'Invalid origin.', 403);
        check(req.headers['x-studio-request'] === '1', 'Invalid request.', 403);
      }
      if (path.startsWith('/api/admin/')) check(signedIn, 'Sign in to the studio to continue.', 401);
      if (isGet) {
        if (path === '/api/admin/insights')
          return json(res, await studioInsights(store, url.searchParams.get('days'), clock()));
        if (path === '/api/review/visits') {
          if (!guestToken) return json(res, { visits: [] });
          await limit(ip, 'reviewList', 60);
          return json(res, { visits: await guestReviewVisits(store, guestToken, clock()), canForget: true });
        }
        if (path === '/api/account/home') return json(res, await customerHome(store, customerToken, clock()));
        if (/^\/api\/inspiration\/[a-z0-9-]{43}$/.test(path)) {
          const photo = await checkPhotoAccess(
            store,
            path.split('/').at(-1),
            signedIn,
            customerToken,
            clock(),
          );
          res.writeHead(200, { 'Content-Type': 'image/jpeg', 'Cache-Control': 'private, no-store' });
          return res.end(photo);
        }
        if (path === '/api/website-contact') return json(res, await readWebsite());
        if (path === '/api/site')
          return json(res, publicData(await store.cfg(), await store.approved(), clock()));
        if (path === '/api/session') return json(res, { signedIn, application: 'nail-studio' });
        if (path === '/api/admin/dashboard') return json(res, await dashboard());
        if (path === '/api/slots' || path === '/api/admin/slots') {
          await limit(ip, 'availability', 160);
          const query = Object.fromEntries(url.searchParams);
          delete query.editing;
          if (path === '/api/admin/slots') {
            query.editing = await store.byId(query.id || '');
            check(query.editing?.status === 'confirmed', 'Visit not found.', 404);
            query.kind = query.editing.kind;
          }
          check(validDay(query.start), 'Choose a valid date.');
          const busy = await store.between(query.start, plusDays(query.start, 41));
          return json(res, getAvailability(await store.cfg(), busy, query, clock()));
        }
        check(false, 'Route not found.', 404);
      }
      await limit(ip, 'actions', 150);
      const body = await readBody(
        req,
        ['/api/admin/upload', '/api/book', '/api/account/request', '/api/guest/request'].includes(path)
          ? 3500000
          : 64000,
      );
      if (path === '/api/website-enquiry') {
        await limit(ip, 'web-enquiry', 5);
        const result = await writeWebsite((tx) => sendProject(tx, body, clock()));
        return json(res, result, 201);
      }
      if (path === '/api/website-response') {
        await limit(ip, 'web-response', 10);
        return json(res, await writeWebsite((tx) => receiveProjectReply(tx, body, clock())), 201);
      }
      if (path === '/api/admin/website') {
        const zone = body.action === 'project' ? (await store.cfg()).studio.timeZone : undefined;
        const result = await writeWebsite((tx) => editWebsite(tx, body, clock(), zone));
        return json(res, { ...(await dashboard()), ...result });
      }
      if (path === '/api/metrics') {
        await limit(ip, 'metrics', 90);
        check(mfaKey, 'Insights need a server key.', 503);
        await store.write((tx) => recordEvent(tx, body, req.headers, trustedGeo, clock(), mfaKey));
        return json(res, { ok: true });
      }
      if (['/api/guest/request', '/api/guest/reply', '/api/guest/thread'].includes(path)) {
        const action = path.split('/').at(-1);
        if (action === 'thread') {
          await limit(ip, 'guest-threads', 60);
          return json(res, await guestThread(store, body, action, clock()));
        }
        await limit(ip, 'ideas', 12);
        return json(res, await store.write((tx) => guestThread(tx, body, action, clock())));
      }
      if (path === '/api/account/register' || path === '/api/account/login') {
        await limit(ip, 'client-login', 10);
        const token = await store.write((tx) =>
          signInCustomer(tx, body, path === '/api/account/register', clock(), customerToken),
        );
        clientCookie(token);
        return json(res, { signedIn: true, role: 'customer' });
      }
      if (path === '/api/login') {
        await limit(ip, 'owner-login', 10);
        return json(res, await store.write((tx) => beginOwnerAuth(tx, body, mfaKey, clock())));
      }
      if (path === '/api/auth/verify') {
        await limit(ip, 'verification', 18);
        const result = await store.write((tx) => finishOwnerAuth(tx, body, mfaKey, clock()));
        check(!result.error, result.error, 401);
        if (result.again) return json(res, result.again);
        await issueSession(res, result.version);
        return json(res, {
          signedIn: true,
          role: result.role,
          backup: result.backup,
          remaining: result.remaining,
        });
      }
      if (path === '/api/account/logout') {
        if (customerToken)
          await store.write((tx) => tx.forget('client-sessions', fingerprint(customerToken)));
        clientCookie(null);
        return json(res, { signedIn: false });
      }
      if (path === '/api/account/recovery') {
        await limit(ip, 'pw-change', 6);
        return json(res, await store.write((tx) => issueRecoveryKey(tx, customerToken, body, clock())));
      }
      if (path === '/api/account/reset') {
        await limit(ip, 'pw-reset', 5);
        await store.write((tx) => resetCustomerPassword(tx, body));
        clientCookie(null);
        return json(res, { ok: true });
      }
      if (path === '/api/account/password') {
        await limit(ip, 'pw-change', 6);
        clientCookie(await store.write((tx) => changeCustomerPassword(tx, customerToken, body, clock())));
        return json(res, { ok: true });
      }
      if (
        ['/api/account/update', '/api/account/request', '/api/account/reply', '/api/admin/reply'].includes(
          path,
        )
      ) {
        if (path === '/api/account/request') await limit(ip, 'ideas', 12);
        const requestId = await store.write(async (tx) => {
          const user = path.startsWith('/api/admin/')
            ? null
            : await findCustomer(tx, customerToken, clock(), true);
          const cfg = await tx.cfg();
          if (path === '/api/account/update') return updateCustomer(tx, user, body, cfg, clock());
          if (path === '/api/account/request') return createRequest(tx, user, body, cfg, clock());
          return replyToRequest(tx, body, cfg, user, clock());
        });
        if (path === '/api/admin/reply') return json(res, await dashboard());
        return json(res, { ...(await customerHome(store, customerToken, clock())), requestId });
      }
      if (path === '/api/logout') {
        if (sid && store.removeSession) await store.removeSession(sid);
        sessions.delete(sid);
        res.setHeader('Set-Cookie', 'studio_session=' + cookie + '; Max-Age=0');
        return json(res, { signedIn: false });
      }
      if (path === '/api/admin/password') {
        await limit(ip, 'auth', 8);

        check(
          typeof body.password === 'string' &&
            body.password.trim().length >= 12 &&
            body.password.length <= 256,
          'Use 12 to 256 characters.',
        );
        const version = await store.write(async (tx) => {
          check(validPassword(await tx.credential(), body.current), 'Check your current password.', 400);
          await tx.setPassword(body.password);
          return (await tx.credential()).split(':')[0] + '.' + (await tx.record('owner', 'studio')).version;
        });
        sessions.clear();
        await issueSession(res, version);
        return json(res, { ok: true });
      }
      if (path === '/api/review/forget') {
        if (guestToken) await store.write((tx) => forgetGuestVisits(tx, guestToken));
        guestCookie('');
        return json(res, { ok: true });
      }
      if (path === '/api/confirmation') {
        await limit(ip, 'confirmation', 30);
        check(
          typeof body.key === 'string' && /^[a-f0-9]{32}$/.test(body.key),
          'This private booking link is invalid.',
          404,
        );
        const visit = await store.byRequest(body.key);
        check(visit, 'This private booking link is invalid.', 404);
        return json(res, {
          ...publicConfirmation(visit),
          reviewed: !!visit.review,
          reviewKey: visit.status === 'completed' && !visit.review ? visit.reviewKey : undefined,
        });
      }
      if (path === '/api/book') {
        await limit(ip, 'booking', 16);
        check(typeof body.key === 'string' && /^[a-f0-9]{32}$/.test(body.key), 'Invalid booking key.');
        let rememberToken = '';
        const receipt = await store.write(async (tx) => {
          const duplicate = await tx.byRequest(body.key);
          if (!duplicate) check(validDay(body.day), 'Select a date.');
          const result = duplicate
            ? publicConfirmation(duplicate)
            : await bookVisit(tx, body, customerToken, clock());
          if (
            body.rememberGuest === true &&
            !body.member &&
            (!body.requestId || body.guestRequestKey) &&
            !body.redeem
          ) {
            const visit = duplicate || (await tx.byId(result.id));
            rememberToken = await rememberGuestVisit(tx, guestToken, visit, clock());
          }
          return result;
        });
        if (rememberToken) guestCookie(rememberToken);
        return json(res, receipt, 201);
      }
      if (path === '/api/review/info' || path === '/api/review') {
        await limit(ip, 'reviews', 24);
        check(
          typeof body.key === 'string' && body.key.length === 43,
          'This review link is unavailable.',
          404,
        );
        const response = await store.write(async (tx) => {
          const visit = await tx.byReview(body.key);
          check(visit && visit.status === 'completed', 'This review link is unavailable.', 404);
          if (path === '/api/review/info') return { service: visit.service, used: !!visit.review };
          await tx.update(createReview(visit, body, clock()));
          return { received: true };
        });
        return json(res, response);
      }
      if (path === '/api/admin/upload') {
        check(
          typeof body.image === 'string' && body.image.startsWith('data:image/jpeg;base64,'),
          'Choose a photo.',
        );
        const bytes = Buffer.from(body.image.split(',')[1], 'base64');
        check(
          bytes.length <= 2400000 &&
            bytes.length > 100 &&
            bytes.readUInt16BE(0) === 0xffd8 &&
            bytes.readUInt16BE(bytes.length - 2) === 0xffd9,
          'Please upload a smaller JPEG photo.',
        );
        const key = 'upload-' + newId();
        await store.upload(key, bytes);
        return json(res, { key });
      }
      if (path === '/api/admin/config') {
        await store.write(async (tx) => {
          const previous = await tx.cfg();
          const uploaded = await tx.photoKeys();
          const cfg = editConfiguration(
            previous,
            body,
            await tx.visits(),
            newId(),
            (key) => typeof key === 'string' && (images.has(key) || uploaded.has(key)),
            clock(),
          );
          await tx.saveConfig(cfg);
          const refs = imageRefs(cfg);
          for (const k of imageRefs(previous)) if (!refs.has(k)) await tx.removePhoto(k);
          await tx.clearOrphans(refs);
        });
        return json(res, await dashboard());
      }
      if (path === '/api/admin/visit') {
        check(typeof body.id === 'string', 'Choose an appointment.');
        await store.write(async (tx) => {
          const visit = await tx.byId(body.id);
          if (body.action === 'moderate') {
            check(visit?.review && body.version === visit.version, 'Review not found or changed.', 409);
            visit.review.visible = body.visible === true;
            visit.version++;
            await tx.update(visit);
          } else {
            await tx.update(
              changeVisit(await tx.cfg(), await tx.visits(), visit, body, freshToken(), clock()),
            );
          }
        });
        return json(res, await dashboard());
      }
      check(false, 'Route not found.', 404);
    } catch (err) {
      if (!err.status) console.error('Studio request error', err.code || err.name);
      if (!res.headersSent)
        json(
          res,
          {
            message: err.status
              ? err.message
              : 'The studio could not process this request. Please try again.',
          },
          err.status || 500,
        );
      else res.end();
    }
  };
}
