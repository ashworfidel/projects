import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempDisposableSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { TOTP } from '../server/vendor/otp.mjs';
import { openApplication } from '../server/app.mjs';
import { defaultDesign } from '../shared/designs.mjs';
import { visitOrigin } from '../server/insights.mjs';
import { searchPhrase } from '../shared/search.mjs';
import { newStudio } from '../shared/defaults.mjs';
import { fingerprint, freshToken } from '../server/identity.mjs';
import { clientPhoto } from '../server/customers.mjs';
const key = () => randomBytes(16).toString('hex');
const profile = {
  name: 'Test client',
  email: 'test@example.test',
  password: key(),
  phone: '0771234567',
  county: 'MO',
};
const start = Date.parse('2027-01-04T05:00:00Z');
const jpeg =
  'data:image/jpeg;base64,' +
  Buffer.from(
    '/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAMCAgICAgMCAgIDAwMDBAYEBAQEBAgGBgUGCQgKCgkICQkKDA8MCgsOCwkJDRENDg8QEBEQCgwSExIQEw8QEBD/wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAACf/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AVN//2Q==',
    'base64',
  ).toString('base64');
async function launch(t) {
  const temp = mkdtempDisposableSync(join(tmpdir(), 'nails-account-'));
  const app = {
    directory: temp.path,
    now: start,
    password: key(),
    advance: () => {
      app.now += 30000;
    },
  };
  app.start = async () => {
    const { server, store } = openApplication({
      directory: temp.path,
      bootstrap: app.password,
      clock: () => app.now,
    });
    app.store = store;
    app.server = server;
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    app.origin = 'http://127.0.0.1:' + server.address().port;
  };
  await app.start();
  app.stop = () => new Promise((resolve) => app.server.close(resolve));
  t.after(async () => {
    await app.stop();
    temp.remove();
  });
  app.call = async (path, body, token = '', extra = {}) => {
    const res = await fetch(app.origin + '/api/' + path, {
      method: body ? 'POST' : 'GET',
      headers: {
        origin: app.origin,
        'content-type': 'application/json',
        'x-studio-request': '1',
        cookie: token,
        ...extra,
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = res.headers.get('content-type').includes('json')
      ? await res.json()
      : Buffer.from(await res.arrayBuffer());
    return {
      status: res.status,
      data,
      cookie: res.headers.get('set-cookie')?.split(';')[0],
      cookieHeader: res.headers.get('set-cookie'),
    };
  };
  app.verify = (s, code, replace = false) =>
    app.call('auth/verify', { challenge: s.challenge, code, replace });
  app.auth = async (fields = profile) => {
    const first = await app.call(fields ? 'account/register' : 'login', fields || { password: app.password });
    assert.equal(first.status, 200);
    if (fields) {
      assert.deepEqual(first.data, { signedIn: true, role: 'customer' });
      assert.match(first.cookieHeader, /^studio_client=.+;.*HttpOnly/);
      return {
        token: first.cookie,
        call: async (path, body) => app.call(path, body, first.cookie),
      };
    }
    assert.ok(!first.cookie);
    const auth = new TOTP({ secret: first.data.setup.secret });
    const code = () => auth.generate({ timestamp: app.now });
    const v = await app.verify(first.data, code());
    assert.equal(v.status, 200);
    assert.equal(v.data.backup.length, 8);
    return {
      token: v.cookie,
      code,
      secret: first.data.setup.secret,
      backup: v.data.backup,
      call: async (path, body) => app.call(path, body, v.cookie),
    };
  };
  return app;
}
const booking = (overrides = {}) => ({
  serviceId: 'art',
  day: '2027-01-04',
  time: '10:00',
  kind: 'studio',
  member: true,
  revision: 1,
  key: key(),
  name: profile.name,
  phone: profile.phone,
  county: 'MO',
  ...overrides,
});
test('Liberia defaults, consent, vocabulary and trustworthy approximate region labels', () => {
  const cfg = newStudio();
  assert.equal(cfg.studio.country, 'Liberia');
  assert.equal(cfg.studio.timeZone, 'Africa/Monrovia');
  assert.equal(cfg.studio.currency, 'LRD');
  assert.equal(searchPhrase('  RED nails', cfg), 'red nails');
  assert.equal(searchPhrase('Call 0771234567', cfg), '');
  assert.equal(searchPhrase('somebody@domain.test', cfg), '');
  assert.equal(searchPhrase('Arbitrary personal words', cfg), '');
  const hdr = { 'x-vercel-ip-country': 'LR', 'x-vercel-ip-country-region': 'MO' };
  assert.deepEqual(visitOrigin(hdr, false), { country: 'Local test', place: 'Local test' });
  assert.deepEqual(visitOrigin(hdr, true), { country: 'Liberia', place: 'Montserrado, Liberia' });
  assert.equal(
    visitOrigin({ 'x-vercel-ip-country': 'BR', 'x-vercel-ip-city': 'S%C3%A3o%20Paulo' }, true).place,
    'São Paulo, Brazil',
  );
  assert.throws(() => clientPhoto('data:image/jpeg;base64,ZXJyb3I='));
  assert.ok(clientPhoto(jpeg));
});
test('A verified backup keeps accounts but cannot revive a session or a pending sign-in', async (t) => {
  const f = await launch(t);
  const customer = await f.auth();
  assert.equal((await f.call('login', { password: f.password })).status, 200);
  assert.equal(f.store.records('client-sessions').length, 1);
  assert.equal(f.store.records('challenge').length, 1);
  const remembered = await f.call('book', booking({ member: false, rememberGuest: true }));
  assert.ok(remembered.cookie);
  assert.equal(f.store.records('guest-reviews').length, 1);
  const folder = join(f.directory, 'backups');
  execFileSync(process.execPath, [fileURLToPath(new URL('../server/backup.mjs', import.meta.url))], {
    env: { ...process.env, DATA_DIR: f.directory, BACKUP_DIR: folder },
  });
  const files = readdirSync(folder);
  assert.equal(files.length, 1);
  assert.match(files[0], /\.sqlite$/);
  const copy = new DatabaseSync(join(folder, files[0]), { readOnly: true });
  try {
    const count = copy.prepare('SELECT COUNT(*) AS n FROM records WHERE bucket=?');
    assert.equal(count.get('accounts').n, 1);
    assert.equal(count.get('challenge').n, 0);
    assert.equal(count.get('client-sessions').n, 0);
    assert.equal(count.get('guest-reviews').n, 0);
  } finally {
    copy.close();
  }
  assert.equal(f.store.records('challenge').length, 1);
  assert.equal((await customer.call('account/home')).data.signedIn, true);
});
test('Version-one settings migrate once, keeping prices, branding and bookings intact', async (t) => {
  const f = await launch(t);
  const old = f.store.cfg();
  old.studio.name = 'Original';
  old.studio.timeZone = 'Africa/Kigali';
  old.studio.currency = 'USD';
  old.services[0].price = 12;
  delete old.designer;
  f.store.saveConfig(old);
  await f.stop();
  await f.start();
  const cfg = f.store.cfg();
  assert.equal(cfg.studio.name, 'Original');
  assert.equal(cfg.studio.currency, 'USD');
  assert.equal(cfg.services[0].price, 12);
  assert.equal(cfg.studio.timeZone, 'Africa/Monrovia');
  assert.ok(cfg.designer);
  await f.stop();
  await f.start();
  assert.equal(f.store.cfg().revision, cfg.revision);
});
test('Owner 2FA gates the dashboard, consumes codes once and survives a restart. Backup codes permit a new device.', async (t) => {
  const f = await launch(t);
  const owner = await f.auth(null),
    alice = await f.auth();
  const data = JSON.stringify(f.store.records('accounts')) + JSON.stringify(f.store.records('owner'));
  for (const secret of [owner.secret, owner.backup[0], profile.password]) assert.ok(!data.includes(secret));
  assert.equal((await alice.call('admin/dashboard')).status, 401);
  assert.equal((await owner.call('account/home')).data.signedIn, false);
  assert.equal((await f.call('account/register', profile)).status, 409);
  assert.equal((await f.call('account/login', { ...profile, password: 'wrong' })).status, 401);
  const login = await f.call('account/login', profile);
  assert.deepEqual(login.data, { signedIn: true, role: 'customer' });
  assert.ok(login.cookie && login.cookie !== alice.token);
  assert.equal((await f.call('admin/dashboard', undefined, login.cookie)).status, 401);
  assert.equal(f.store.records('challenge').length, 0);
  const second = await f.call('login', { password: f.password });
  assert.ok(!second.cookie && !second.data.setup);
  assert.equal((await f.verify(second.data, owner.code())).status, 401);
  f.advance();
  const both = await Promise.all([f.verify(second.data, owner.code()), f.verify(second.data, owner.code())]);
  assert.deepEqual(both.map((r) => r.status).sort(), [200, 401]);
  const challenge = (await f.call('login', { password: f.password })).data;
  assert.ok(!challenge.setup);
  const newDevice = await f.verify(challenge, owner.backup[0], true);
  assert.ok(newDevice.data.setup && !newDevice.cookie);
  const newOtp = new TOTP({ secret: newDevice.data.setup.secret });
  const rotated = await f.verify(newDevice.data, newOtp.generate({ timestamp: f.now }));
  assert.ok(rotated.cookie);
  assert.equal((await owner.call('admin/dashboard')).status, 401);
  await f.stop();
  await f.start();
  f.advance();
  const next = (await f.call('login', { password: f.password })).data;
  assert.equal((await f.verify(next, owner.backup[0])).status, 401);
  assert.equal((await f.verify(next, newOtp.generate({ timestamp: f.now }))).status, 200);
  assert.ok((await f.call('account/login', profile)).cookie);
});
test('Expired challenges and exhausted verification attempts do not establish sessions', async (t) => {
  const f = await launch(t);
  const step = (await f.call('login', { password: f.password })).data;
  for (let i = 0; i < 6; i++) assert.equal((await f.verify(step, 'INVALID')).status, 401);
  assert.equal(
    (await f.verify(step, new TOTP({ secret: step.setup.secret }).generate({ timestamp: f.now }))).status,
    401,
  );
  const fresh = (await f.call('login', { password: f.password })).data;
  f.now += 610000;
  assert.equal(
    (await f.verify(fresh, new TOTP({ secret: fresh.setup.secret }).generate({ timestamp: f.now }))).status,
    401,
  );
  assert.equal(f.store.records('accounts').length, 0);
});
test('Optional recovery keys require the password to issue and can only reset once', async (t) => {
  const f = await launch(t),
    a = await f.auth();
  const next = key();
  assert.equal((await a.call('account/home')).data.hasRecovery, false);
  assert.equal((await f.call('account/recovery', { current: profile.password })).status, 401);
  assert.equal((await a.call('account/recovery', { current: 'incorrect' })).status, 400);
  const create = async () => (await a.call('account/recovery', { current: profile.password })).data.key;
  const first = await create();
  const recovery = await create();
  assert.ok(recovery && recovery !== first);
  assert.ok(!JSON.stringify(f.store.records('accounts')).includes(recovery));
  assert.equal((await a.call('account/home')).data.hasRecovery, true);
  const reset = { email: profile.email, password: next, recovery };
  assert.equal((await f.call('account/reset', { ...reset, recovery: first })).status, 401);
  assert.equal((await f.call('account/reset', { ...reset, recovery: undefined })).status, 401);
  assert.equal((await f.call('account/reset', reset)).status, 200);
  assert.equal((await f.call('account/reset', reset)).status, 401);
  assert.equal((await a.call('account/home')).data.signedIn, false);
  assert.equal((await f.call('account/login', profile)).status, 401);
  const login = await f.call('account/login', { ...profile, password: next });
  assert.ok(login.cookie);
  const changed = await f.call('account/password', { current: next, password: key() }, login.cookie);
  assert.ok(changed.cookie);
  assert.equal((await f.call('account/home', undefined, login.cookie)).data.signedIn, false);
  await f.call('account/logout', {}, changed.cookie);
  assert.equal((await f.call('account/home', undefined, changed.cookie)).data.signedIn, false);
});
test('Existing customer keeps saved looks and can retire a prior pairing without affecting owner access', async (t) => {
  const f = await launch(t),
    owner = await f.auth(null),
    a = await f.auth();
  const [old] = f.store.records('accounts');
  const recovery = 'A1B2C3-ABC123-DEF456';
  old.factor = { sealed: 'previous', backup: [fingerprint(old.id + ':' + recovery.replaceAll('-', ''))] };
  old.saved = ['pearl'];
  f.store.put('accounts', old.id, old);
  const challenge = freshToken();
  f.store.put('challenge', fingerprint(challenge), {
    role: 'customer',
    subject: old.id,
    attempts: 0,
    expires: f.now + 60000,
  });
  assert.equal((await f.verify({ challenge }, recovery)).status, 401);
  assert.equal((await a.call('account/home')).data.hasRecovery, true);
  const login = await f.call('account/login', {
    email: profile.email.toUpperCase(),
    password: profile.password,
  });
  assert.ok(login.cookie && !login.data.challenge);
  assert.deepEqual((await f.call('account/home', undefined, login.cookie)).data.saved, ['pearl']);
  assert.equal(f.store.records('accounts')[0].factor, undefined);
  assert.equal(
    (await f.call('account/reset', { email: profile.email, recovery, password: key() })).status,
    200,
  );
  assert.equal((await owner.call('admin/dashboard')).status, 200);
});

test('Guests can privately request, reply, book and review without any account', async (t) => {
  const f = await launch(t),
    owner = await f.auth(null);
  const req = {
    key: key(),
    name: profile.name,
    phone: profile.phone,
    serviceId: 'art',
    note: 'Gold accents',
    image: jpeg,
  };
  assert.equal((await f.call('guest/request', { ...req, phone: '' })).status, 400);
  const sent = await f.call('guest/request', req);
  assert.equal(sent.status, 200);
  const received = f.now;
  assert.equal(sent.data.created, received);
  assert.ok(sent.data.guest && sent.data.hasPhoto && !sent.data.photo && !sent.cookie);
  const id = sent.data.id;
  assert.equal((await f.call('guest/request', req)).data.id, id);
  assert.equal((await f.call('guest/thread', { key: key() })).status, 404);
  const [saved] = f.store.records('requests');
  assert.ok(!JSON.stringify(saved).includes(req.key));
  assert.equal((await owner.call('inspiration/' + saved.photo)).status, 200);
  const question = { id, version: 1, action: 'question', message: 'Which finger?' };
  f.advance();
  const askedAt = f.now;
  assert.equal((await owner.call('admin/reply', question)).status, 200);
  f.advance();
  const repliedAt = f.now;
  const answer = { id, key: req.key, version: 2, action: 'message', message: 'Ring finger', at: 0 };
  assert.equal((await f.call('guest/reply', { ...answer, key: key() })).status, 404);
  assert.equal((await f.call('guest/reply', answer)).data.status, 'new');
  f.advance();
  assert.equal(
    (await owner.call('admin/reply', { id, version: 3, action: 'quote', amount: 950, serviceId: 'art' }))
      .status,
    200,
  );
  const quote = (await f.call('guest/thread', { key: req.key })).data;
  assert.equal(quote.quote.amount, 950);
  const [ownerView] = (await owner.call('admin/dashboard')).data.requests;
  for (const thread of [quote, ownerView]) {
    assert.equal(thread.created, received);
    assert.deepEqual(thread.messages.map((entry) => entry.at), [askedAt, repliedAt, f.now]);
  }
  const input = booking({
    member: false,
    requestId: id,
    requestVersion: 4,
    guestRequestKey: req.key,
    rememberGuest: true,
    price: 1,
  });
  assert.equal((await f.call('book', { ...input, guestRequestKey: key() })).status, 404);
  assert.equal((await f.call('book', { ...input, member: true })).status, 400);
  const booked = await f.call('book', input);
  assert.equal(booked.status, 201);
  assert.equal(booked.data.price, 950);
  assert.match(booked.cookie, /^studio_guest_reviews=/);
  assert.equal((await f.call('book', { ...input, key: key() })).status, 409);
  assert.equal((await f.call('guest/thread', { key: req.key })).data.status, 'booked');
  assert.equal(
    (await owner.call('admin/visit', { id: booked.data.id, action: 'complete', version: 1 })).status,
    200,
  );
  assert.ok((await f.call('confirmation', { key: input.key })).data.reviewKey);
  assert.equal(f.store.records('accounts').length, 0);
});
test('Only the correct client or owner can see references, quote once and request changes. Fees and payments are server-controlled.', async (t) => {
  const f = await launch(t),
    a = await f.auth(),
    b = await f.auth({ ...profile, email: 'second@example.test' }),
    owner = await f.auth(null);
  const cfg = f.store.cfg();
  const design = defaultDesign(cfg, { finish: 'chrome' });
  const rates = Object.fromEntries(cfg.services.map((s) => [s.id, s.id === 'art' ? 1000 : null]));
  await owner.call('admin/config', { revision: 1, section: 'prices', data: rates });
  cfg.designer.options.finish.chrome.fee = 200;
  cfg.designer.options.shape.oval.active = false;
  const update = await owner.call('admin/config', { revision: 2, section: 'designer', data: cfg.designer });
  assert.equal(update.status, 200);
  assert.equal(
    (await a.call('account/update', { action: 'heart', save: true, id: 'pearl' })).data.saved[0],
    'pearl',
  );
  const saved = await a.call('account/update', { action: 'save', design });
  assert.equal(saved.data.designs[0].design.finish, 'chrome');
  assert.equal((await b.call('account/home')).data.designs.length, 0);
  assert.equal((await b.call('account/home')).data.saved.length, 0);
  assert.equal(
    (await a.call('book', booking({ revision: 3, design: { ...design, shape: 'oval' } }))).status,
    409,
  );
  const req = {
    key: key(),
    serviceId: 'art',
    note: 'I love gold petals',
    design,
    image: jpeg,
    reason: 'Nail art',
    occasion: 'Wedding',
  };
  const send = await a.call('account/request', req);
  assert.equal(send.status, 200);
  const r = send.data.requests[0];
  assert.equal(r.estimate, 1200);
  assert.equal(r.phone, '+231771234567');
  assert.equal((await a.call('account/request', req)).data.requests.length, 1);
  assert.equal((await b.call('account/home')).data.requests.length, 0);
  assert.equal((await f.call('inspiration/' + r.photo)).status, 401);
  assert.equal((await b.call('inspiration/' + r.photo)).status, 404);
  assert.equal((await owner.call('inspiration/' + r.photo)).status, 200);
  assert.equal((await a.call('inspiration/' + r.photo)).status, 200);
  const reply = {
    id: r.id,
    version: 1,
    action: 'quote',
    serviceId: 'art',
    amount: 1500,
    message: 'Yes, those are included.',
  };
  assert.equal((await b.call('account/reply', { ...reply, action: 'close' })).status, 404);
  assert.equal((await a.call('account/reply', reply)).status, 400);
  assert.equal(
    (await owner.call('admin/reply', { ...reply, action: 'question', message: 'Which finger?' })).status,
    200,
  );
  assert.equal(
    (await a.call('account/reply', { ...reply, version: 2, action: 'message', message: 'Ring finger' }))
      .status,
    200,
  );
  assert.equal((await owner.call('admin/reply', reply)).status, 409);
  const quoted = await owner.call('admin/reply', { ...reply, version: 3 });
  assert.equal(quoted.data.requests[0].status, 'quoted');
  const input = booking({ revision: 3, requestId: r.id, requestVersion: 4, price: 1 });
  assert.equal((await b.call('book', input)).status, 404);
  assert.equal((await f.call('book', input)).status, 401);
  const results = await Promise.all([
    a.call('book', input),
    a.call('book', { ...input, key: key(), time: '13:00' }),
  ]);
  assert.deepEqual(results.map((r) => r.status).sort(), [201, 409]);
  const visit = results.find((r) => r.status === 201).data;
  assert.equal(visit.price, 1500);
  assert.ok(!visit.photo && !visit.customerId);
  assert.equal((await a.call('account/home')).data.requests[0].status, 'booked');
  assert.equal((await b.call('account/home')).data.visits.length, 0);
  const ach = await owner.call('admin/visit', { id: visit.id, version: 1, action: 'complete', amount: 1450 });
  assert.equal(ach.status, 200);
  await owner.call('admin/visit', { id: visit.id, version: 2, action: 'note', note: 'owner eyes only' });
  const home = await a.call('account/home');
  assert.ok(home.data.visits[0].reviewKey);
  assert.ok(!JSON.stringify(home).includes('owner eyes only'));
  const standard = await a.call(
    'book',
    booking({ revision: 3, design, price: 1, day: '2027-01-05', image: jpeg }),
  );
  assert.equal(standard.data.price, 1200);
  const guest = await f.call(
    'book',
    booking({
      revision: 3,
      member: false,
      day: '2027-01-06',
      email: profile.email,
      image: jpeg,
      customerId: r.customerId,
    }),
  );
  assert.equal(guest.status, 201);
  assert.equal((await a.call('account/home')).data.visits.length, 2);
  const ins = (await owner.call('admin/insights')).data;
  assert.deepEqual(ins.membership, { total: 2, recent: 2 });
  assert.equal(ins.revenue[0].count, 1450);
  assert.equal(ins.completed, 1);
  assert.equal(ins.requests, 1);
  assert.equal(ins.bookings, 3);
  assert.equal(ins.motives[0].label, 'Nail art');
  assert.equal(ins.counties[0].label, 'Montserrado');
  for (const route of ['site', 'admin/insights']) {
    const result = route === 'site' ? await f.call(route) : await owner.call(route);
    for (const field of [profile.email, profile.name, profile.phone, r.photo, req.note, r.customerId])
      assert.ok(!JSON.stringify(result.data).includes(field));
  }
});
test('One reward can only be reserved once, cancellation returns it, disabling rewards prevents new discounts', async (t) => {
  const f = await launch(t),
    owner = await f.auth(null),
    a = await f.auth(),
    cfg = f.store.cfg();
  cfg.designer.loyalty = { enabled: true, goal: 1, percent: 20 };
  cfg.services.find((s) => s.id === 'art').price = 100.25;
  f.store.saveConfig(cfg);
  const initial = await a.call('book', booking());
  assert.equal((await a.call('book', booking({ redeem: true, time: '14:00' }))).status, 409);
  await owner.call('admin/visit', { id: initial.data.id, version: 1, action: 'complete' });
  assert.equal((await a.call('account/home')).data.loyalty.available, true);
  const results = await Promise.all(
    ['09:00', '13:00'].map((time) => a.call('book', booking({ time, day: '2027-01-05', redeem: true }))),
  );
  assert.deepEqual(results.map((r) => r.status).sort(), [201, 409]);
  const used = results.find((r) => r.status === 201);
  assert.equal(used.data.price, 80.2);
  assert.equal((await a.call('account/home')).data.loyalty.available, false);
  await owner.call('admin/visit', { id: used.data.id, version: 1, action: 'cancel' });
  assert.equal((await a.call('account/home')).data.loyalty.available, true);
  cfg.designer.loyalty.enabled = false;
  f.store.saveConfig(cfg);
  assert.equal(
    (await a.call('book', booking({ time: '13:00', day: '2027-01-05', redeem: true }))).status,
    409,
  );
});
test('Traffic counts consenting visits, filters searches, honours periods, ignores local location headers and expires old data', async (t) => {
  const f = await launch(t),
    owner = await f.auth(null);
  const event = { browser: key(), session: key(), action: 'page', channel: 'WhatsApp', consent: true };
  assert.equal((await f.call('metrics', { ...event, consent: false })).status, 400);
  assert.equal((await f.call('admin/insights')).status, 401);
  for (const data of [
    {},
    { action: 'view', id: 'pearl' },
    { action: 'save', id: 'pearl' },
    { action: 'custom-save', colour: 'rose', shape: 'oval' },
    { action: 'search', value: 'red nails' },
    { action: 'search', value: 'green press ons' },
    { action: 'search', value: profile.email },
    { action: 'search', value: profile.phone },
    { session: key() },
  ])
    assert.equal(
      (await f.call('metrics', { ...event, ...data }, '', { 'x-vercel-ip-country': 'US' })).status,
      200,
    );
  const ins = (await owner.call('admin/insights?days=7')).data;
  assert.equal(ins.visitors, 1);
  assert.equal(ins.sessions, 2);
  assert.equal(ins.pages, 2);
  assert.equal(ins.places[0].label, 'Local test');
  assert.equal(ins.sources[0].label, 'WhatsApp');
  assert.equal(ins.searches.length, 2);
  assert.equal(ins.misses[0].label, 'green press ons');
  assert.equal(ins.rankings[0].views, 1);
  assert.equal(ins.rankings[0].saves, 1);
  assert.equal(ins.rankings.find((row) => row.name === 'Custom · Rosewater oval').saves, 1);
  const stored = JSON.stringify(f.store.records('metrics'));
  for (const value of [profile.email, profile.phone, event.browser, event.session, '127.0.0.1'])
    assert.ok(!stored.includes(value));
  f.now += 92 * 86400000;
  await f.call('metrics', event);
  assert.equal(f.store.records('metrics').length, 1);
});

test('A home quote stays at home and updating the client profile requires opt-in', async (t) => {
  const f = await launch(t),
    client = await f.auth(),
    owner = await f.auth(null);
  const req = {
    key: key(),
    kind: 'home',
    serviceId: 'art',
    county: 'BG',
    phone: '0770000111',
    note: 'Roses and gold, please include travel.',
  };
  assert.equal((await client.call('account/request', { ...req, kind: 'other' })).status, 400);
  const idea = (await client.call('account/request', req)).data.requests[0];
  assert.equal(idea.kind, 'home');
  const price = { id: idea.id, version: 1, action: 'quote', amount: 2900, serviceId: 'art' };
  assert.equal((await owner.call('admin/reply', { ...price, kind: 'not available' })).status, 400);
  const replied = await owner.call('admin/reply', price);
  assert.equal(replied.data.requests[0].quote.kind, 'home');
  const input = booking({
    requestId: idea.id,
    requestVersion: 2,
    price: 1,
    rememberGuest: true,
    rememberContact: true,
    phone: req.phone,
    county: 'BG',
  });
  assert.equal((await client.call('book', input)).status, 409);
  assert.equal((await client.call('account/home')).data.profile.county, 'MO');
  assert.equal((await client.call('book', { ...input, kind: 'home' })).status, 400);
  const home = await client.call('book', { ...input, kind: 'home', address: 'Example street, Monrovia' });
  assert.equal(home.status, 201);
  assert.equal(home.data.price, 2900);
  assert.equal(home.data.kind, 'home');
  assert.ok(!home.cookie);
  let account = (await client.call('account/home')).data;
  assert.equal(account.profile.county, 'BG');
  assert.equal(account.profile.phone, '+231770000111');
  assert.ok(!account.visits[0].reviewKey);
  const next = await client.call('book', booking({ time: '14:00', phone: '0771111111', county: 'MO' }));
  assert.equal(next.status, 201);
  assert.deepEqual((await client.call('account/home')).data.profile, account.profile);
  const complete = await owner.call('admin/visit', { id: home.data.id, version: 1, action: 'complete' });
  assert.equal(complete.status, 200);
  const visits = (await client.call('account/home')).data.visits;
  const invite = visits.find((v) => v.id === home.data.id).reviewKey;
  assert.ok(invite);
  assert.equal(
    (await client.call('review', { key: invite, consent: true, rating: 4, text: 'Example client review.' }))
      .status,
    200,
  );
  const rated = (await client.call('account/home')).data.visits.find((v) => v.id === home.data.id);
  assert.equal(rated.reviewed, true);
  assert.ok(!rated.reviewKey);
});
test('The client can clear a suggested number or county and can decline to share a county at booking', async (t) => {
  const f = await launch(t),
    client = await f.auth(),
    owner = await f.auth(null);
  const req = await client.call('account/request', {
    key: key(),
    serviceId: 'art',
    county: '',
    phone: '',
    note: 'Small gold flowers',
  });
  const r = req.data.requests[0];
  assert.equal(r.county, '');
  assert.equal(r.phone, '');
  const next = await client.call('account/request', {
    key: key(),
    serviceId: 'art',
    county: 'BG',
    note: 'A simple manicure',
  });
  const other = next.data.requests.find((x) => x.id !== r.id);
  await owner.call('admin/reply', {
    id: other.id,
    version: 1,
    action: 'quote',
    amount: 800,
    serviceId: 'art',
    kind: '',
  });
  const booked = await client.call('book', booking({ requestId: other.id, requestVersion: 2, county: '' }));
  assert.equal(booked.status, 201);
  assert.equal(f.store.byId(booked.data.id).county, '');
  assert.equal((await client.call('account/home')).data.profile.county, 'MO');
});
test('A guest can remember just the visits they choose, rate each finished visit once, then forget this browser', async (t) => {
  const f = await launch(t),
    owner = await f.auth(null);
  const guest = booking({ member: false, rememberGuest: true });
  const booked = await f.call('book', guest);
  assert.equal(booked.status, 201);
  assert.match(booked.cookie, /^studio_guest_reviews=[\w-]{43}$/);
  assert.match(booked.cookieHeader, /HttpOnly; Path=\/api\/; SameSite=Strict; Max-Age=10368000/);
  const saved = () => f.call('review/visits', undefined, booked.cookie);
  const retry = await f.call('book', guest, booked.cookie);
  assert.equal(retry.data.id, booked.data.id);
  assert.equal(retry.cookie, booked.cookie);
  assert.equal((await saved()).data.visits.length, 1);
  const ordinary = await f.call('book', booking({ member: false, time: '13:00' }), booked.cookie);
  assert.equal(ordinary.status, 201);
  assert.ok(!ordinary.cookie);
  assert.deepEqual((await f.call('review/visits')).data.visits, []);
  const pending = (await saved()).data.visits;
  assert.equal(pending.length, 1);
  assert.deepEqual(Object.keys(pending[0]).sort(), ['day', 'reviewed', 'service', 'status', 'time']);
  assert.equal(pending[0].status, 'confirmed');
  const complete = await owner.call('admin/visit', { id: booked.data.id, version: 1, action: 'complete' });
  assert.equal(complete.status, 200);
  const ready = (await saved()).data.visits[0];
  assert.equal(ready.status, 'completed');
  assert.match(ready.reviewKey, /^[\w-]{43}$/);
  const rating = { key: ready.reviewKey, rating: 5, text: 'Private sample review', consent: true };
  assert.equal((await f.call('review', { ...rating, consent: false })).status, 400);
  assert.deepEqual(
    (await Promise.all([f.call('review', rating), f.call('review', rating)])).map((x) => x.status).sort(),
    [200, 409],
  );
  const rated = (await saved()).data.visits[0];
  assert.equal(rated.reviewed, true);
  assert.ok(!rated.reviewKey);
  assert.ok(!JSON.stringify((await f.call('site')).data).includes(rating.text));
  const forget = await f.call('review/forget', {}, booked.cookie);
  assert.match(forget.cookieHeader, /Max-Age=0/);
  assert.deepEqual((await saved()).data.visits, []);
  assert.equal(f.store.byId(booked.data.id).review.name, 'Anonymous');
  const privateLink = await f.call('confirmation', { key: guest.key });
  assert.equal(privateLink.data.reviewed, true);
  assert.ok(!privateLink.data.reviewKey);
});
test('Remembered guest access expires separately and cancelled appointments stay out of the review list', async (t) => {
  const f = await launch(t),
    owner = await f.auth(null);
  const first = await f.call('book', booking({ member: false, rememberGuest: true }));
  const saved = async () => (await f.call('review/visits', undefined, first.cookie)).data.visits;
  f.now += 3600000;
  const next = await f.call(
    'book',
    booking({ member: false, time: '13:00', rememberGuest: true }),
    first.cookie,
  );
  assert.equal(first.cookie, next.cookie);
  const cancelled = await f.call(
    'book',
    booking({ member: false, day: '2027-01-05', rememberGuest: true }),
    first.cookie,
  );
  assert.equal((await saved()).length, 3);
  assert.equal(
    (await owner.call('admin/visit', { action: 'cancel', version: 1, id: cancelled.data.id })).status,
    200,
  );
  assert.equal((await saved()).length, 2);
  f.now = start + 120 * 86400000;
  assert.deepEqual(
    (await saved()).map((v) => v.time),
    ['13:00'],
  );
  f.now += 3600001;
  assert.deepEqual(await saved(), []);
});

const websiteBrief = (changes = {}) => ({
  name: 'Sample client',
  type: 'shop',
  phone: '0771234567',
  brief: 'A catalogue of handmade bags with a WhatsApp order button.',
  key: key(),
  ...changes,
});
test('Steward accepts one public enquiry per submission, while only the dashboard owner can read or change briefs', async (t) => {
  const f = await launch(t),
    client = await f.auth(),
    owner = await f.auth(null);
  const brief = websiteBrief();
  assert.deepEqual((await f.call('website-contact')).data, { phone: '' });
  const results = await Promise.all([f.call('website-enquiry', brief), f.call('website-enquiry', brief)]);
  assert.equal(results[0].status, 201);
  assert.deepEqual(results[0].data, results[1].data);
  assert.deepEqual(Object.keys(results[0].data).sort(), ['received', 'reference']);
  assert.match(results[0].data.reference, /^[A-F0-9]{8}$/);
  const current = await owner.call('admin/dashboard');
  assert.equal(current.data.visits.length, 0);
  assert.equal(current.data.requests.length, 0);
  const { messages } = current.data.web;
  assert.equal(messages.length, 1);
  const item = messages[0];
  assert.equal(item.reference, results[0].data.reference);
  assert.equal(item.status, 'new');
  assert.equal(item.timing, 'Flexible');
  assert.equal(item.phone, '+231771234567');
  assert.equal(item.brief, brief.brief);
  const change = { id: item.id, version: 1, action: 'status', status: 'contacted' };
  assert.equal((await f.call('admin/website', change)).status, 401);
  assert.equal((await client.call('admin/website', change)).status, 401);
  assert.equal((await client.call('admin/dashboard')).status, 401);
  for (const path of ['site', 'website-contact', 'account/home']) {
    assert.ok(!JSON.stringify((await client.call(path)).data).includes(brief.brief));
  }
  for (const url of ['/', '/steward', '/admin']) {
    const html = await (await fetch(f.origin + url)).text();
    assert.ok(!html.includes(brief.brief) && !html.includes(item.phone));
    if (url === '/steward') assert.match(html, /<title>Steward/);
  }
  assert.equal((await owner.call('admin/website', { ...change, status: 'unknown' })).status, 400);
  const contacted = await owner.call('admin/website', change);
  assert.equal(contacted.data.web.messages[0].status, 'contacted');
  assert.equal((await owner.call('admin/website', change)).status, 409);
  const archived = await owner.call('admin/website', { ...change, status: 'archived', version: 2 });
  assert.equal(archived.data.web.messages[0].status, 'archived');
  const restored = await owner.call('admin/website', { ...change, status: 'new', version: 3 });
  assert.equal(restored.data.web.messages[0].status, 'new');
  assert.equal(restored.data.web.messages[0].brief, brief.brief);
  f.now += 180 * 86400000;
  const { websiteInbox } = await import('../server/projects.mjs');
  assert.deepEqual((await websiteInbox(f.store, f.now)).messages, []);
});
test('Steward contact is editable, versioned and separate from the salon, even after restarting', async (t) => {
  const f = await launch(t),
    owner = await f.auth(null);
  const salon = (await f.call('site')).data.studio;
  const save = { action: 'contact', phone: '077 123 4567', version: 0 };
  assert.equal((await f.call('admin/website', save)).status, 401);
  assert.equal((await owner.call('admin/website', { ...save, phone: 'wrong' })).status, 400);
  assert.equal((await owner.call('admin/website', save)).status, 200);
  assert.equal((await owner.call('admin/website', save)).status, 409);
  assert.deepEqual((await f.call('website-contact')).data, { phone: '+231771234567' });
  assert.deepEqual((await f.call('site')).data.studio, salon);
  const plain = await (await fetch(f.origin + '/')).text();
  const page = await (await fetch(f.origin + '/steward')).text();
  assert.ok(!plain.includes('+231771234567'));
  assert.ok(page.includes('+231771234567'));
  await f.stop();
  await f.start();
  assert.deepEqual((await f.call('website-contact')).data, { phone: '+231771234567' });
  f.advance();
  const challenge = await f.call('login', { password: f.password });
  const session = await f.verify(challenge.data, owner.code());
  assert.equal(session.status, 200);
  const hidden = await f.call('admin/website', { ...save, phone: '', version: 1 }, session.cookie);
  assert.equal(hidden.status, 200);
  assert.deepEqual((await f.call('website-contact')).data, { phone: '' });
  assert.equal((await f.call('website-enquiry', websiteBrief())).status, 201);
});
test('Invalid contact details, empty descriptions, unsupported options and automated enquiries are rejected', async (t) => {
  const f = await launch(t);
  for (const edit of [
    { phone: '' },
    { brief: '  ' },
    { type: 'unknown' },
    { timing: 'other' },
    { companyLink: 'link' },
  ]) {
    assert.equal((await f.call('website-enquiry', websiteBrief(edit))).status, 400);
  }
  assert.equal(f.store.records('web-enquiries').length, 0);
  assert.equal((await f.call('website-enquiry', websiteBrief())).status, 429);
  f.now += 61000;
  assert.equal((await f.call('website-enquiry', websiteBrief())).status, 201);
});

test('Steward can publish one email, preserve it on older clients and clear it without changing the salon', async (t) => {
  const f = await launch(t),
    owner = await f.auth(null);
  const salon = (await f.call('site')).data.studio;
  const email = 'hello+web@example.test';
  const update = { action: 'contact', version: 0, email };
  assert.equal((await f.call('admin/website', update)).status, 401);
  for (const invalid of ['hello', 'mailto:hello@example.test', 'test@example.test?cc=other', 'a,b@example.test', 'a%0ab@example.test']) {
    assert.equal((await owner.call('admin/website', { ...update, email: invalid })).status, 400);
  }
  const result = await owner.call('admin/website', update);
  assert.equal(result.status, 200);
  assert.equal(result.data.web.profile.email, email);
  assert.deepEqual((await f.call('website-contact')).data, { phone: '', email });
  assert.ok(!(await (await fetch(f.origin + '/')).text()).includes(email));
  assert.ok((await (await fetch(f.origin + '/steward')).text()).includes(email));
  const phone = '+231771234567';
  assert.equal((await owner.call('admin/website', { action: 'contact', version: 1, phone })).status, 200);
  assert.deepEqual((await f.call('website-contact')).data, { phone, email });
  assert.equal((await owner.call('admin/website', { ...update, email: '', version: 2 })).status, 200);
  assert.deepEqual((await f.call('website-contact')).data, { phone });
  assert.deepEqual((await f.call('site')).data.studio, salon);
  assert.equal((await f.call('website-enquiry', websiteBrief())).status, 201);
});

test('Steward’s Facebook link is separate from the salon, validates page URLs and can be cleared', async (t) => {
  const f = await launch(t),
    owner = await f.auth(null);
  const salon = (await f.call('site')).data.studio;
  const facebook = 'https://www.facebook.com/StewardExample';
  const update = { action: 'contact', version: 0, phone: '', facebook };
  for (const invalid of [
    'https://facebook.com/',
    'https://facebook.com.example.test/page',
    'https://other.test@facebook.com/page',
    'http://facebook.com/page',
    'https://l.facebook.com/l.php?u=example',
  ]) {
    assert.equal((await owner.call('admin/website', { ...update, facebook: invalid })).status, 400);
  }
  assert.equal((await owner.call('admin/website', update)).status, 200);
  assert.deepEqual((await f.call('website-contact')).data, { phone: '', facebook });
  assert.deepEqual((await f.call('site')).data.studio, salon);
  assert.ok(!(await (await fetch(f.origin + '/')).text()).includes(facebook));
  assert.ok((await (await fetch(f.origin + '/steward')).text()).includes(facebook));
  const phone = '+231771234567';
  assert.equal((await owner.call('admin/website', { action: 'contact', version: 1, phone })).status, 200);
  assert.deepEqual((await f.call('website-contact')).data, { phone, facebook });
  assert.equal(
    (await owner.call('admin/website', { ...update, phone, version: 2, facebook: '' })).status,
    200,
  );
  assert.deepEqual((await f.call('website-contact')).data, { phone });
});

test('Steward can add leads, schedule work and privately capture a one-use response', async (t) => {
  const f = await launch(t);
  const owner = await f.auth(null);
  const update = (data) => owner.call('admin/website', data);
  const incoming = websiteBrief({ action: 'add', source: 'WhatsApp' });
  assert.equal((await f.call('admin/website', incoming)).status, 401);
  const result = await update(incoming);
  assert.equal(result.status, 200);
  const [record] = result.data.web.messages;
  const { id, reference } = record;
  assert.equal(record.tracking.source, 'WhatsApp');
  assert.equal((await update(incoming)).data.web.messages.length, 1);
  const plan = { action:'plan', id, version:1, stage:'quoted', followUp:'2027-01-05',
    quote:'260.75', currency:'USD', nextStep:'Confirm a time' };
  for(const invalid of [{quote:'-1'}, {quote:'1.0001'}, {currency:'???'}, {followUp:'2027-02-30'}, {stage:'bogus'}])
    assert.equal((await update({...plan,...invalid})).status,400);
  assert.equal((await update(plan)).status,200);
  assert.equal((await update(plan)).status,409);
  const text = 'Only Steward can see this note.';
  assert.equal((await update({action:'entry',kind:'note',id,version:2,text})).status,200);
  const save = {action:'entry',kind:'sent',channel:'WhatsApp',id,version:3,text:'Can we talk tomorrow?'};
  const sent = await update(save);
  assert.equal(sent.data.web.messages[0].tracking.firstContact,f.now);
  const invitation = await update({ action:'invite', id, version:4 });
  const token = invitation.data.replyToken;
  assert.match(token,/^[A-Za-z0-9_-]{43}$/);
  assert.ok(!JSON.stringify(f.store.record('web-enquiries',id)).includes(token));
  assert.ok(!Object.hasOwn(invitation.data.web.messages[0].tracking,'invite'));
  const reply = { token, reference, choice:'Request a call', text:'Tomorrow works for me.' };
  const submit = (extra = {}) => f.call('website-response',{...reply,...extra});
  assert.equal((await submit({token:undefined})).status,400);
  assert.equal((await submit({token:freshToken()})).status,404);
  assert.equal((await submit({choice:'Not a real choice'})).status,400);
  assert.equal((await submit({text:'  '})).status,400);
  f.advance();
  const responses=await Promise.all([submit(),submit()]);
  assert.deepEqual(responses.map(r=>r.status).sort(),[201,404]);
  assert.deepEqual(responses.find(r=>r.status===201).data,{received:true});
  const inbox=(await owner.call('admin/dashboard')).data.web;
  const info=inbox.messages[0].tracking;
  assert.equal(info.pending,true);
  assert.equal(info.events.length,4);
  assert.equal(info.events.at(-1).channel,'Website');
  assert.equal(info.events.at(-1).choice,reply.choice);
  assert.equal(info.followUp,plan.followUp);
  assert.equal(info.quote,260.75);
  assert.equal((await update({...save,version:5})).status,409);
  for(const route of ['website-contact','site']){
    const data = JSON.stringify((await f.call(route)).data);
    for(const secret of [text,token,reply.text,plan.nextStep]) assert.ok(!data.includes(secret));
  }
  const done = await update({...plan,stage:'won',version:6});
  assert.equal(done.status,200);
  assert.equal(done.data.web.messages[0].tracking.followUp,undefined);
  assert.equal(done.data.web.messages[0].tracking.pending,false);
  await f.stop();
  await f.start();
  assert.equal(f.store.record('web-enquiries',id).tracking.stage,'won');
  assert.equal(f.store.record('web-enquiries',id).tracking.events[1].text,text);
});
test('A reply link can be replaced, revoked, archived or expired without granting public read access', async (t) => {
  const f=await launch(t),owner=await f.auth(null);
  const publicForm=await f.call('website-enquiry',websiteBrief({tracking:{stage:'won'},source:'Phone'}));
  const [row]=(await owner.call('admin/dashboard')).data.web.messages;
  assert.deepEqual(row.tracking,{source:'Website'});
  let version=1;
  const change=async (action,status)=>{
    const res=await owner.call('admin/website',{id:row.id,version:version++,action,status});
    assert.equal(res.status,200);
    return res.data.replyToken;
  };
  const verify=async token=>{
    const result=await f.call('website-response',{reference:publicForm.data.reference,token,choice:'Interested',text:'Yes'});
    assert.equal(result.status,404);
  };
  const first=await change('invite'),second=await change('invite');
  await verify(first);
  await change('revoke');
  await verify(second);
  const third=await change('invite');
  await change('status','archived');
  await change('status','restore');
  await verify(third);
  const fourth=await change('invite');
  f.now+=14*86400000;
  await verify(fourth);
});
