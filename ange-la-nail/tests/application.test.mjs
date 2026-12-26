import { TOTP } from '../server/vendor/otp.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempDisposableSync, existsSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';
import { openApplication } from '../server/app.mjs';

const key = () => randomBytes(16).toString('hex');
const now = Date.parse('2026-05-04T05:00:00Z');
const service = { day: '2026-05-04', time: '10:00', kind: 'studio', serviceId: 'gel', revision: 1 };
const client = {
  ...service,
  lookId: 'pearl',
  name: 'Private visit',
  phone: '+15550101234',
  email: 'client@example.test',
  notes: 'Private request ' + key(),
};
async function harness(t) {
  const folder = mkdtempDisposableSync(join(tmpdir(), 'studio-test-'));
  const f = { password: key(), sid: '', now };
  f.start = async () => {
    const app = openApplication({
      directory: folder.path,
      bootstrap: f.password,
      zone: 'UTC',
      clock: () => f.now,
    });
    f.server = app.server;
    await new Promise((resolve, reject) => {
      f.server.once('error', reject);
      f.server.listen(0, '127.0.0.1', resolve);
    });
    f.url = 'http://127.0.0.1:' + f.server.address().port;
  };
  f.stop = async () => {
    if (f.server.listening) await new Promise((resolve) => f.server.close(resolve));
  };
  t.after(async () => {
    await f.stop();
    folder.remove();
  });
  f.call = async (path, body, auth = false, extra = {}) => {
    const headers = { origin: f.url };
    if (auth) headers.cookie = f.sid;
    if (body) Object.assign(headers, { 'Content-Type': 'application/json', 'X-Studio-Request': '1' });
    const r = await fetch(f.url + path, {
      method: body ? 'POST' : 'GET',
      headers: { ...headers, ...extra },
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = r.headers.get('content-type')?.includes('application/json')
      ? await r.json()
      : await r.text();
    return { data, status: r.status, session: r.headers.get('set-cookie'), headers: r.headers };
  };
  f.login = async (pass = f.password) => {
    const step = await f.call('/api/login', { password: pass });
    if (step.status !== 200) return step;
    assert.equal(step.session, null);
    if (step.data.setup) f.otp = new TOTP({ secret: step.data.setup.secret });
    else f.now += 30000;
    const res = await f.call('/api/auth/verify', {
      challenge: step.data.challenge,
      code: f.otp.generate({ timestamp: f.now }),
    });
    if (res.session) f.sid = res.session.split(';')[0];
    return res;
  };
  f.admin = async (path, body) => f.call('/api/admin/' + path, body, true);
  f.board = async () => {
    const result = await f.admin('dashboard');
    assert.equal(result.status, 200);
    return result.data;
  };
  await f.start();
  return f;
}

test('First-run owner credential is private, random and removable on password change', async (t) => {
  const folder = mkdtempDisposableSync(join(tmpdir(), 'studio-first-'));
  const app = openApplication({ directory: folder.path });
  t.after(() => {
    app.store.close();
    folder.remove();
  });
  const file = app.store.firstLogin;
  assert.ok(existsSync(file));
  const pass = readFileSync(file, 'utf8')
    .split('\n')
    .find((line) => /^[A-Za-z0-9_-]{24}$/.test(line));
  assert.ok(pass && app.store.verify(pass));
  const fresh = key();
  app.store.setPassword(fresh);
  assert.ok(!app.store.verify(pass) && app.store.verify(fresh));
  assert.ok(!existsSync(file));
});

test('Public routes omit owner data, reject unsigned edits and set session boundaries', async (t) => {
  const f = await harness(t);
  const result = await f.call('/');
  assert.equal(result.status, 200);
  assert.match(result.data, /<title>Ange La/);
  assert.ok(!result.data.includes(f.password));
  assert.match(result.headers.get('content-security-policy'), /script-src 'nonce-/);
  assert.equal((await f.call('/.studio-data/studio.sqlite')).status, 404);
  assert.equal((await f.call('/server/app.mjs')).status, 404);
  assert.equal((await f.call('/api/admin/dashboard')).status, 401);
  assert.equal((await f.call('/api/admin/config', {})).status, 401);
  assert.equal((await f.login('incorrect')).status, 401);
  const auth = await f.login();
  assert.match(auth.session, /HttpOnly/);
  assert.match(auth.session, /SameSite=Strict/);
  assert.equal((await f.board()).visits.length, 0);
  assert.equal((await f.call('/api/admin/config', {}, true, { origin: 'https://example.test' })).status, 403);
  f.now += 13 * 60 * 60 * 1000;
  assert.equal((await f.admin('dashboard')).status, 401);
});

test('Two simultaneous requests for the same time have one winner, with safe retries after restart', async (t) => {
  const f = await harness(t);
  const requests = [
    { ...client, key: key() },
    { ...client, key: key(), name: 'Another private visit' },
  ];
  const answers = await Promise.all(requests.map((r) => f.call('/api/book', r)));
  assert.deepEqual(answers.map((a) => a.status).sort(), [201, 409]);
  const winner = answers.findIndex((a) => a.status === 201);
  const chosen = requests[winner],
    receipt = answers[winner].data;
  assert.equal(receipt.look, 'Pearl Glaze');
  assert.equal(receipt.price, null);
  assert.equal(receipt.startUtc, Date.parse('2026-05-04T10:00:00Z'));
  for (const sensitive of ['phone', 'name', 'notes', 'address', 'email', 'reviewKey', 'key'])
    assert.ok(!(sensitive in receipt));
  const slots = await f.call('/api/slots?day=ignored&count=1&start=2026-05-04&kind=studio&serviceId=acrylic');
  assert.equal(slots.status, 200);
  assert.equal(slots.data.days[client.day][0], '11:00');
  assert.equal((await f.call('/api/confirmation', { key: key() })).status, 404);
  assert.ok(!(await f.call('/api/confirmation', { key: chosen.key })).data.reviewKey);
  await f.stop();
  await f.start();
  const retry = await f.call('/api/book', chosen);
  assert.equal(retry.data.id, receipt.id);
  await f.login();
  const board = await f.board();
  assert.equal(board.visits.length, 1);
  assert.equal(board.visits[0].phone, client.phone);
  assert.equal(board.visits[0].notes, client.notes);
  const html = (await f.call('/')).data,
    publicJson = JSON.stringify((await f.call('/api/site')).data);
  for (const secret of [client.phone, client.notes, chosen.name, client.email, receipt.id, chosen.key]) {
    assert.ok(!html.includes(secret));
    assert.ok(!publicJson.includes(secret));
  }
});

test('An assigned price survives edits, stale revisions are rejected, and changes reach social previews', async (t) => {
  const f = await harness(t);
  await f.login();
  const config = (await f.board()).config;
  const menu = Object.fromEntries(config.services.map((s) => [s.id, s.id === 'gel' ? 28.75 : null]));
  assert.equal((await f.admin('config', { section: 'prices', revision: 1, data: menu })).status, 200);
  assert.equal((await f.admin('config', { section: 'prices', revision: 1, data: menu })).status, 409);
  assert.equal((await f.call('/api/book', { ...client, key: key() })).status, 409);
  const receipt = await f.call('/api/book', { ...client, key: key(), revision: 2 });
  assert.equal(receipt.data.price, 28.75);
  const updated = {
    ...config.studio,
    name: 'Studio A & B',
    instagram: 'https://www.instagram.com/salonexample/',
    siteUrl: 'https://example.test',
  };
  assert.equal((await f.admin('config', { section: 'studio', revision: 2, data: updated })).status, 200);
  const card = (await f.call('/look/pearl')).data;
  assert.match(card, /Pearl Glaze · Studio A &amp; B/);
  assert.match(card, /og:url" content="https:\/\/example.test\/look\/pearl"/);
  assert.match(card, /og:image" content="https:\/\/example.test\/images\/pearl.webp"/);
  assert.equal(
    (await f.admin('config', { section: 'prices', revision: 3, data: { ...menu, gel: 33.5 } })).status,
    200,
  );
  assert.equal((await f.board()).visits[0].price, 28.75);
  assert.equal((await f.call('/api/site')).data.services[0].price, 33.5);
});

test('Only the booked client can use the private link, which follows rescheduling, completion and review publication', async (t) => {
  const f = await harness(t);
  await f.login();
  const access = key();
  const { id } = (await f.call('/api/book', { ...client, key: access })).data;
  const move = await f.admin('visit', {
    id,
    version: 1,
    action: 'reschedule',
    day: client.day,
    time: '12:00',
  });
  assert.equal(move.status, 200);
  const checkLink = async () => (await f.call('/api/confirmation', { key: access })).data;
  assert.equal((await checkLink()).time, '12:00');
  const a = await f.admin('visit', { id, version: 2, action: 'complete' });
  const reviewKey = a.data.visits[0].reviewKey;
  assert.ok(reviewKey);
  assert.equal((await checkLink()).reviewKey, reviewKey);
  const packet = { key: reviewKey, text: 'Lovely finish', name: 'A client', rating: 5, consent: true };
  assert.equal((await f.call('/api/review', packet)).status, 200);
  assert.equal((await f.call('/api/review', packet)).status, 409);
  assert.equal((await checkLink()).reviewed, true);
  assert.ok(!(await checkLink()).reviewKey);
  assert.equal((await f.call('/api/site')).data.reviews.length, 0);
  await f.admin('visit', { id, version: 4, action: 'moderate', visible: true });
  const publicReview = (await f.call('/api/site')).data.reviews[0];
  assert.equal(publicReview.text, packet.text);
  assert.equal(publicReview.name, 'A client');
  assert.ok(!JSON.stringify(publicReview).includes(client.name));
  await f.admin('visit', { id, version: 5, action: 'moderate', visible: false });
  assert.equal((await f.call('/api/site')).data.reviews.length, 0);
});

test('Cancelling reopens the appointment, signing out and changing credentials revoke access', async (t) => {
  const f = await harness(t);
  await f.login();
  const input = { ...client, key: key() };
  const { id } = (await f.call('/api/book', input)).data;
  await f.admin('visit', { id, version: 1, action: 'cancel' });
  assert.equal((await f.call('/api/confirmation', { key: input.key })).data.status, 'cancelled');
  assert.equal((await f.call('/api/book', { ...client, key: key() })).status, 201);
  const old = f.sid,
    newPass = key();
  const changed = await f.admin('password', { password: newPass, current: f.password });
  assert.equal(changed.status, 200);
  assert.equal((await f.call('/api/admin/dashboard', undefined, true, { cookie: old })).status, 401);
  assert.equal((await f.login()).status, 401);
  assert.equal((await f.login(newPass)).status, 200);
  await f.call('/api/logout', {}, true);
  assert.equal((await f.admin('dashboard')).status, 401);
});

test('An uploaded portfolio photo remains available when the example gallery is hidden', async (t) => {
  const f = await harness(t);
  await f.login();
  const bytes = Buffer.alloc(150, 1);
  bytes.writeUInt16BE(0xffd8, 0);
  bytes.writeUInt16BE(0xffd9, 148);
  const uploaded = await f.admin('upload', { image: 'data:image/jpeg;base64,' + bytes.toString('base64') });
  const image = uploaded.data.key;
  assert.equal((await f.call('/media/' + image)).status, 404);
  const item = {
    image,
    name: 'Original example',
    style: 'Abstract',
    service: 'art',
    shape: 'Oval',
    description: 'An owner upload.',
    stages: ['', '', ''],
  };
  const changed = await f.admin('config', { section: 'look', revision: 1, data: item });
  assert.equal(changed.status, 200);
  assert.equal((await f.call('/media/' + image)).headers.get('content-type'), 'image/jpeg');
  const id = changed.data.config.gallery[0].id;
  await f.admin('config', { section: 'feature', revision: 2, data: { id, featured: true } });
  await f.admin('config', { section: 'samples', revision: 3, data: { show: false } });
  const visible = (await f.call('/api/site')).data;
  assert.equal(visible.gallery.length, 1);
  assert.deepEqual(visible.features, [id]);
  assert.equal((await f.call('/media/' + image)).status, 200);
  assert.ok((await f.call('/look/' + id)).data.includes('/media/' + image));
  await f.admin('config', { section: 'look', revision: 4, data: { id, remove: true } });
  assert.equal((await f.call('/media/' + image)).status, 404);
  assert.equal((await f.call('/api/site')).data.gallery.length, 0);
});
test('An image used only by an inactive service remains private to the owner', async (t) => {
  const f = await harness(t);
  await f.login();
  const bytes = Buffer.alloc(144, 1);
  bytes.writeUInt16BE(0xffd8, 0);
  bytes.writeUInt16BE(0xffd9, 142);
  const image = (await f.admin('upload', { image: 'data:image/jpeg;base64,' + bytes.toString('base64') }))
    .data.key;
  const service = (await f.board()).config.services[0];
  const hidden = { ...service, active: false, image };
  assert.equal((await f.admin('config', { section: 'service', revision: 1, data: hidden })).status, 200);
  assert.equal((await f.call('/media/' + image)).status, 404);
  assert.equal((await f.call('/media/' + image, undefined, true)).status, 200);
  assert.equal(
    (await f.admin('config', { section: 'service', revision: 2, data: { ...hidden, active: true } })).status,
    200,
  );
  assert.equal((await f.call('/media/' + image)).status, 200);
});
