import { TOTP } from '../server/vendor/otp.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer, request } from 'node:http';
import { randomBytes } from 'node:crypto';
import { join } from 'node:path';
import { once } from 'node:events';
import { temporaryPostgres } from './temporary-postgres.mjs';
import { openPostgres, poolOptions } from '../server/postgres.mjs';
import { openStore } from '../server/store.mjs';
import { localMenu } from '../server/seed.mjs';
import { initializeDatabase, initializeSteward } from '../server/initialize.mjs';
import { openStewardPostgres } from '../server/steward-postgres.mjs';
import { readFileSync } from 'node:fs';
import { hostedHandler, publicHosts } from '../server/hosted.mjs';
import { makeVisit } from '../shared/actions.mjs';

const token = () => randomBytes(16).toString('hex');
const now = Date.parse('2027-01-04T05:00:00Z');
const host = 'salon.example';
const backup = 'backup.salon.example';
const config = {
  STUDIO_MFA_KEY: token() + token(),
  VERCEL: '1',
  VERCEL_ENV: 'production',
  PUBLIC_ORIGIN: 'https://' + host,
  PUBLIC_BACKUP_ORIGIN: 'https://' + backup,
};
const input = {
  name: 'Test visitor',
  kind: 'studio',
  serviceId: 'gel',
  lookId: 'pearl',
  day: '2027-01-04',
  time: '11:00',
  phone: '+15550101555',
  notes: 'Private test notes',
  revision: 1,
};
async function instance(store, web = store) {
  const server = createServer(hostedHandler(store, config, () => now, web));
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const target = server.address().port;
  return {
    async close() {
      if (!server.listening) return;
      const closed = once(server, 'close');
      server.close();
      await closed;
    },
    async call(route, body, cookie = '', options = {}) {
      return new Promise((resolve, reject) => {
        const req = request(
          {
            method: body ? 'POST' : 'GET',
            host: '127.0.0.1',
            port: target,
            path: route,
            headers: {
              Host: host,
              Origin: 'https://' + host,
              'X-Real-IP': '192.0.2.19',
              'X-Studio-Request': '1',
              'Content-Type': 'application/json',
              Cookie: cookie,
              ...options,
            },
          },
          (res) => {
            const parts = [];
            res.on('data', (b) => parts.push(b));
            res.on('end', () => {
              const raw = Buffer.concat(parts);
              const data = res.headers['content-type']?.includes('application/json')
                ? JSON.parse(raw.toString())
                : raw.toString();
              resolve({
                status: res.statusCode,
                data,
                bytes: raw,
                cookie: res.headers['set-cookie']?.[0].split(';')[0],
                headers: res.headers,
              });
            });
          },
        );
        req.once('error', reject);
        req.end(body ? JSON.stringify(body) : undefined);
      });
    },
  };
}

test('Serverless settings select TLS for hosted databases and scope preview origins', () => {
  assert.equal(
    poolOptions('postgres://test:password@example.test:6543/postgres?sslmode=disable').ssl.rejectUnauthorized,
    true,
  );
  assert.equal(poolOptions('postgres://test:password@example.test:6543/postgres').max, 1);
  const hosts = publicHosts({ ...config, VERCEL_ENV: 'preview', VERCEL_URL: 'build.example' });
  assert.deepEqual([...hosts.keys()], ['build.example']);
  assert.deepEqual([...publicHosts(config).keys()], [host, backup]);
  assert.throws(() => publicHosts({ ...config, PUBLIC_BACKUP_ORIGIN: 'https://*.example' }), /Invalid/);
  assert.throws(() => publicHosts({ ...config, PUBLIC_BACKUP_ORIGIN: 'https://backup.example/path' }), /Invalid/);
});

test('Two independent Vercel handlers share real PostgreSQL state', async (t) => {
  const cluster = await temporaryPostgres();
  const first = openPostgres({ url: cluster.url }),
    second = openPostgres({ url: cluster.url });
  let a, b;
  t.after(async () => {
    await Promise.all([a?.close(), b?.close()]);
    await Promise.all([first.close(), second.close()]);
    cluster.stop();
  });
  const password = token(),
    temporary = token(),
    local = join(cluster.directory, 'local');
  const sqlite = openStore(local, temporary, 'UTC');
  const cfg = sqlite.cfg();
  cfg.studio.name = 'Hosted studio';
  cfg.services[0].price = 27.5;
  cfg.revision = 55;
  const photo = Buffer.alloc(200, 4);
  photo.writeUInt16BE(0xffd8, 0);
  photo.writeUInt16BE(0xffd9, 198);
  sqlite.upload('upload-deadbeef', photo);
  cfg.studio.artistPhoto = 'upload-deadbeef';
  sqlite.upload('upload-ffff', photo);
  sqlite.saveConfig(cfg);
  sqlite.put('web-settings', 'contact', {
    phone: '+12025550112',
    email: 'hello@example.test',
    facebook: 'https://www.facebook.com/WebExample',
    version: 12,
  });
  sqlite.put('web-enquiries', 'sample', { brief: 'Do not copy private enquiries.' });
  sqlite.insert(makeVisit(cfg, [], { ...input, revision: 55 }, token(), now), token());
  sqlite.close();

  await t.test('Starting from salon settings omits clients, credentials and unused images', async () => {
    const seed = localMenu(local);
    assert.equal(seed.photos.length, 1);
    assert.equal(seed.config.revision, 1);
    assert.ok(!JSON.stringify(seed).includes(temporary));
    assert.ok(!JSON.stringify(seed).includes(input.phone));
    await initializeDatabase(first, { ...seed, password });
    assert.equal((await second.cfg()).studio.name, cfg.studio.name);
    assert.equal((await second.visits()).length, 0);
    assert.equal((await second.photoKeys()).size, 1);
    assert.deepEqual(await second.record('web-settings', 'contact'), {
      phone: '+12025550112',
      email: 'hello@example.test',
      facebook: 'https://www.facebook.com/WebExample',
      version: 1,
    });
    assert.equal((await second.records('web-enquiries')).length, 0);
    await assert.rejects(() => initializeDatabase(second, { password: token() }), /already exists/);
    const security = await first.transaction(async (db) =>
      db.query(`SELECT relname,relrowsecurity
      FROM pg_class WHERE relnamespace='nail_studio'::regnamespace AND relkind='r'`),
    );
    assert.equal(security.rowCount, 6);
    assert.ok(security.rows.every((row) => row.relrowsecurity));
  });
  a = await instance(first);
  b = await instance(second);
  await t.test('The backup serves the same salon directly, with its own origin checks and owner login', async () => {
    const headers = { Host: backup, Origin: 'https://' + backup };
    const page = await b.call('/', undefined, '', headers);
    assert.equal(page.status, 200);
    assert.ok(page.data.includes('Hosted studio'));
    assert.ok(page.data.includes('https://' + backup + '/'));
    const menu = await a.call('/api/site');
    assert.deepEqual((await b.call('/api/site', undefined, '', headers)).data, menu.data);
    assert.equal((await b.call('/api/admin/dashboard', undefined, '', headers)).status, 401);
    assert.equal((await b.call('/api/admin/website', {}, '', { Host: backup })).status, 403);
    assert.equal((await b.call('/api/admin/website', {}, '', headers)).status, 401);
  });
  let owner;
  await t.test('Routes, uploads and sign-in work across separate instances', async () => {
    for (const route of ['/', '/admin', '/look/pearl', '/api/studio?_studio=%2Flook%2Fpearl']) {
      const res = await a.call(route);
      assert.equal(res.status, 200);
      assert.ok(res.data.includes('Hosted studio'));
      if (route.includes('pearl')) assert.ok(res.data.includes('https://salon.example/look/pearl'));
    }
    assert.equal((await a.call('/api/session', undefined, '', { Host: 'unexpected.example' })).status, 403);
    assert.equal((await a.call('/api/admin/dashboard')).status, 401);
    assert.equal((await a.call('/api/login', { password: temporary })).status, 401);
    const step = await a.call('/api/login', { password });
    assert.equal(step.cookie, undefined);
    const login = await b.call('/api/auth/verify', {
      challenge: step.data.challenge,
      code: new TOTP({ secret: step.data.setup.secret }).generate({ timestamp: now }),
    });
    assert.equal(login.status, 200);
    assert.match(login.headers['set-cookie'][0], /; Secure/);
    owner = login.cookie;
    assert.equal((await b.call('/api/admin/dashboard', undefined, owner)).status, 200);
    assert.deepEqual((await b.call('/media/upload-deadbeef')).bytes, photo);
    const up = await b.call(
      '/api/admin/upload',
      { image: 'data:image/jpeg;base64,' + photo.toString('base64') },
      owner,
    );
    assert.equal(up.status, 200);
    const hidden = '/media/' + up.data.key;
    assert.equal((await a.call(hidden)).status, 404);
    const updated = await a.call(
      '/api/admin/config',
      {
        revision: 1,
        section: 'look',
        data: {
          name: 'Original',
          style: 'Chrome',
          service: 'gel',
          description: 'Example work',
          image: up.data.key,
          stages: ['', '', ''],
        },
      },
      owner,
    );
    assert.equal(updated.status, 200);
    assert.deepEqual((await b.call(hidden)).bytes, photo);
    const cleaned = await b.call(
      '/api/admin/config',
      { revision: 2, section: 'look', data: { id: updated.data.config.gallery[0].id, remove: true } },
      owner,
    );
    assert.equal(cleaned.status, 200);
    assert.equal((await a.call(hidden)).status, 404);
  });
  const keys = [token(), token()];
  let visit, key, review;
  await t.test('One slot, two concurrent servers, one appointment and a safe retry', async () => {
    const bookings = await Promise.all(
      [a, b].map((app, i) => app.call('/api/book', { ...input, revision: 3, key: keys[i] })),
    );
    assert.deepEqual(bookings.map((r) => r.status).sort(), [201, 409]);
    const winner = bookings.findIndex((r) => r.status === 201);
    key = keys[winner];
    visit = bookings[winner].data;
    assert.equal(visit.price, 27.5);
    assert.equal((await b.call('/api/book', { ...input, key, revision: 3 })).data.id, visit.id);
    const slots = await b.call(
      '/api/studio?_studio=%2Fapi%2Fslots&kind=studio&start=2027-01-04&count=1&serviceId=gel',
    );
    assert.equal(slots.status, 200);
    assert.ok(!slots.data.days['2027-01-04'].includes('11:00'));
    assert.equal((await first.visits()).length, 1);
    assert.ok(!(await b.call('/')).data.includes(input.phone));
  });
  await t.test('Rescheduling, one-use reviews and moderation are shared', async () => {
    const change = (app, data) => app.call('/api/admin/visit', { id: visit.id, ...data }, owner);
    const moved = await change(b, { action: 'reschedule', day: '2027-01-04', time: '14:00', version: 1 });
    assert.equal(moved.status, 200);
    assert.equal((await a.call('/api/confirmation', { key })).data.time, '14:00');
    const done = await change(a, { action: 'complete', version: 2 });
    assert.equal(done.status, 200);
    review = done.data.visits[0].reviewKey;
    const votes = await Promise.all(
      [a, b].map((app) =>
        app.call('/api/review', {
          key: review,
          rating: 5,
          name: 'Fictional',
          text: 'Review used in tests',
          consent: true,
        }),
      ),
    );
    assert.deepEqual(votes.map((r) => r.status).sort(), [200, 409]);
    assert.equal((await b.call('/api/site')).data.reviews.length, 0);
    assert.equal((await change(b, { action: 'moderate', version: 4, visible: true })).status, 200);
    const pub = await a.call('/api/site');
    assert.equal(pub.data.reviews.length, 1);
    for (const secret of [input.phone, key, review, input.notes])
      assert.ok(!JSON.stringify(pub.data).includes(secret));
  });
  await t.test(
    'Cross-instance customer sign-in, quote handling, traffic and preference reporting',
    async () => {
      const person = {
        name: 'Fictional customer',
        email: 'hosted@example.test',
        password: token(),
        county: 'MO',
      };
      const registrations = await Promise.all([a, b].map((app) => app.call('/api/account/register', person)));
      assert.deepEqual(registrations.map((r) => r.status).sort(), [200, 409]);
      const registered = registrations.find((r) => r.status === 200);
      assert.deepEqual(registered.data, { signedIn: true, role: 'customer' });
      assert.match(registered.headers['set-cookie'][0], /; Secure/);
      assert.ok((await b.call('/api/account/home', undefined, registered.cookie)).data.signedIn);
      const login = await b.call('/api/account/login', { email: person.email, password: person.password });
      assert.deepEqual(login.data, { signedIn: true, role: 'customer' });
      const clientSession = login.cookie;
      assert.ok((await a.call('/api/account/home', undefined, clientSession)).data.signedIn);
      assert.equal((await b.call('/api/admin/dashboard', undefined, clientSession)).status, 401);
      const idea = await b.call(
        '/api/account/request',
        { key: token(), serviceId: 'gel', note: 'Pearl nails for a wedding', reason: 'Colour', county: 'MO' },
        clientSession,
      );
      const id = idea.data.requestId;
      const sent = await a.call(
        '/api/admin/reply',
        { id, serviceId: 'gel', amount: 120, version: 1, action: 'quote' },
        owner,
      );
      assert.equal(sent.status, 200);
      const reply = (await b.call('/api/account/home', undefined, clientSession)).data.requests[0];
      assert.equal(reply.quote.amount, 120);
      const events = {
        browser: token(),
        session: token(),
        consent: true,
        action: 'search',
        value: 'red nails',
        channel: 'Facebook',
      };
      const headers = { 'X-Vercel-IP-Country': 'LR', 'X-Vercel-IP-Country-Region': 'MO' };
      const tracked = await a.call('/api/metrics', events, '', headers);
      assert.equal(tracked.status, 200);
      const insight = (await b.call('/api/admin/insights?days=7', undefined, owner)).data;
      assert.deepEqual(insight.membership, { total: 1, recent: 1 });
      assert.equal(insight.requests, 1);
      assert.equal(insight.places[0].label, 'Montserrado, Liberia');
      assert.equal(insight.searches[0].label, 'red nails');
      assert.ok(!JSON.stringify(insight).includes(person.email));
      await b.call('/api/account/logout', {}, clientSession);
      assert.equal((await a.call('/api/account/home', undefined, clientSession)).data.signedIn, false);
    },
  );
  await t.test('Website enquiries, public contact and guest feedback work across instances', async () => {
    const brief = {
      key: token(),
      type: 'booking',
      brief: 'A short test project to add bookings',
      name: 'Example',
      phone: '0771234567',
    };
    const sent = await Promise.all([a, b].map((app) => app.call('/api/website-enquiry', brief)));
    assert.equal(sent[0].status, 201);
    assert.deepEqual(sent[0].data, sent[1].data);
    const saved = (await b.call('/api/admin/dashboard', undefined, owner)).data.web;
    assert.equal(saved.messages.length, 1);
    assert.equal(saved.messages[0].reference, sent[0].data.reference);
    assert.equal(
      (
        await a.call(
          '/api/admin/website',
          {
            action: 'contact',
            version: 1,
            phone: '+12025550148',
            email: 'studio+web@example.test',
            facebook: 'https://www.facebook.com/NewPage',
          },
          owner,
        )
      ).status,
      200,
    );
    assert.deepEqual((await b.call('/api/website-contact')).data, {
      phone: '+12025550148',
      email: 'studio+web@example.test',
      facebook: 'https://www.facebook.com/NewPage',
    });
    const page = await b.call('/steward');
    assert.equal(page.status, 200);
    assert.match(page.data, /<title>Steward/);
    assert.ok(!page.data.includes(brief.brief));
    const guest = await a.call('/api/book', {
      ...input,
      day: '2027-01-06',
      key: token(),
      revision: 3,
      rememberGuest: true,
    });
    assert.equal(guest.status, 201);
    assert.match(guest.headers['set-cookie'][0], /; Secure/);
    const list = async () => (await b.call('/api/review/visits', undefined, guest.cookie)).data.visits;
    assert.equal((await list()).length, 1);
    assert.equal((await list())[0].reviewKey, undefined);
    const complete = await a.call(
      '/api/admin/visit',
      { id: guest.data.id, version: 1, action: 'complete' },
      owner,
    );
    assert.equal(complete.status, 200);
    const pass = (await list())[0].reviewKey;
    assert.ok(pass);
    assert.equal(
      (await a.call('/api/review', { key: pass, rating: 5, text: 'Example feedback', consent: true })).status,
      200,
    );
    assert.equal((await list())[0].reviewed, true);
    await a.call('/api/review/forget', {}, guest.cookie);
    assert.equal((await list()).length, 0);
  });
  await t.test('Password rotation and sign-out apply on every instance', async () => {
    const change = await a.call('/api/admin/password', { current: password, password: token() }, owner);
    assert.equal(change.status, 200);
    assert.equal((await b.call('/api/admin/dashboard', undefined, owner)).status, 401);
    assert.equal((await b.call('/api/admin/dashboard', undefined, change.cookie)).status, 200);
    await b.call('/api/logout', {}, change.cookie);
    assert.equal((await a.call('/api/session', undefined, change.cookie)).data.signedIn, false);
  });
  await t.test('Throttling is enforced across separate processes', async () => {
    for (let i = 0; i < 8; i++) await (i % 2 ? first : second).limit('192.0.2.18', 'auth', 8);
    await assert.rejects(
      () => first.limit('192.0.2.18', 'auth', 8),
      (err) => err.status === 429,
    );
  });
});

test('Separate salon and Steward projects use limited logins and never redirect a failed brief to the salon', async (t) => {
  const spa = await temporaryPostgres();
  t.after(() => spa.stop());
  const designer = await temporaryPostgres();
  t.after(() => designer.stop());
  const salonOwner = openPostgres({ url: spa.url });
  const webOwner = openStewardPostgres({ url: designer.url });
  const pass = token();
  const connect = async (db, connection, role, file) => {
    const url = new URL(connection);
    url.username = role;
    url.password = token();
    await db.transaction(async (conn) => {
      await conn.query(
        `CREATE ROLE ${role} LOGIN NOINHERIT NOCREATEDB NOCREATEROLE PASSWORD '${url.password}'`,
      );
      await conn.query(
        readFileSync(new URL('../scripts/database/' + file + '-access.sql', import.meta.url), 'utf8'),
      );
    });
    return url.href;
  };
  const links = {
    phone: '+12025550143',
    email: 'steward+web@example.test',
    facebook: 'https://www.facebook.com/StewardExample',
  };
  let salon, web, a, b, offline;
  try {
    await initializeDatabase(salonOwner, { password: pass });
    await initializeSteward(webOwner, links);
    await assert.rejects(() => initializeSteward(webOwner), /already exists/);
    salon = openPostgres({ url: await connect(salonOwner, spa.url, 'nail_studio_app', 'salon') });
    web = openStewardPostgres({ url: await connect(webOwner, designer.url, 'steward_app', 'steward') });
    const names = async (db) =>
      db.transaction(
        async (conn) =>
          (
            await conn.query(
              "select to_regnamespace('steward')::text as web, to_regnamespace('nail_studio')::text as salon",
            )
          ).rows[0],
      );
    assert.deepEqual(await names(salon), { web: null, salon: 'nail_studio' });
    assert.deepEqual(await names(web), { web: 'steward', salon: null });
    assert.equal((await web.record('web-settings', 'contact')).phone, links.phone);
    const restrictions = await web.transaction(
      async (db) =>
        (
          await db.query(
            "SELECT has_schema_privilege('steward','create') as create,has_table_privilege('steward.contact','delete') as delete, has_column_privilege('steward.enquiries','brief','update') as edit",
          )
        ).rows[0],
    );
    assert.deepEqual(restrictions, { create: false, delete: false, edit: false });
    a = await instance(salon, web);
    b = await instance(salon, web);
    const login = await a.call('/api/login', { password: pass });
    const auth = await b.call('/api/auth/verify', {
      challenge: login.data.challenge,
      code: new TOTP({ secret: login.data.setup.secret }).generate({ timestamp: now }),
    });
    assert.equal(auth.status, 200);
    const sent = {
      key: token(),
      type: 'portfolio',
      phone: '+12025550126',
      name: 'Example designer',
      brief: 'A website for my sample gallery.',
    };
    assert.deepEqual((await a.call('/api/website-contact')).data, links);
    const deliveries = await Promise.all([a, b].map((server) => server.call('/api/website-enquiry', sent)));
    assert.equal(deliveries[0].status, 201);
    assert.deepEqual(deliveries[0].data, deliveries[1].data);
    assert.equal((await web.records('web-enquiries')).length, 1);
    assert.equal((await salon.records('web-enquiries')).length, 0);
    assert.equal((await a.call('/api/admin/dashboard')).status, 401);
    const [message] = (await b.call('/api/admin/dashboard', undefined, auth.cookie)).data.web.messages;
    assert.equal(message.reference, deliveries[0].data.reference);
    assert.equal(message.brief, sent.brief);
    assert.equal(message.created, now);
    const edited = { action: 'status', id: message.id, status: 'contacted', version: 1 };
    assert.equal((await a.call('/api/admin/website', edited, auth.cookie)).status, 200);
    assert.equal((await b.call('/api/admin/website', edited, auth.cookie)).status, 409);
    assert.equal((await web.record('web-enquiries', message.id)).status, 'contacted');
    const step = await a.call('/api/admin/website', {
      action: 'plan', stage: 'quoted', id: message.id, version: 2, quote: '235.50', currency: 'USD',
      followUp: '2027-01-14', nextStep: 'Review site photos',
    }, auth.cookie);
    assert.equal(step.status, 200);
    const invite = await b.call('/api/admin/website', { action:'invite', id:message.id, version:3 }, auth.cookie);
    const answer = { reference:message.reference, token:invite.data.replyToken, choice:'Interested', text:'I have photos ready' };
    const replies = await Promise.all([a,b].map(app=>app.call('/api/website-response',answer)));
    assert.deepEqual(replies.map(r=>r.status).sort(),[201,404]);
    const stored = await web.record('web-enquiries', message.id);
    assert.equal(stored.tracking.quote,235.5);
    assert.equal(stored.tracking.followUp,'2027-01-14');
    assert.equal(stored.tracking.events.at(-1).text,answer.text);
    assert.equal(stored.tracking.events.at(-1).at, now);
    assert.equal(stored.created, message.created);
    assert.equal(stored.tracking.invite,undefined);
    assert.equal(stored.version,5);
    assert.equal((await salon.records('web-enquiries')).length,0);
    // Winning a lead creates exactly one private project, even with two owners' tabs open.
    const save = (server, body) =>
      server.call('/api/admin/website', { id: message.id, ...body }, auth.cookie);
    const win = { action: 'plan', version: 5, stage: 'won', quote: '235.50', currency: 'USD' };
    const wins = await Promise.all([a, b].map((server) => save(server, win)));
    assert.deepEqual(wins.map((r) => r.status).sort(), [200, 409]);
    const [project] = wins.find((r) => r.status === 200).data.web.projects;
    assert.equal(project.reference, message.reference);
    assert.equal(project.price, null);
    assert.equal(project.phone, undefined);
    assert.equal(project.brief, undefined);
    const details = {
      action: 'project',
      operation: 'details',
      version: 1,
      demo: true,
      price: '500.00',
      currency: 'USD',
      due: '2027-02-01',
    };
    assert.equal((await a.call('/api/admin/website', { ...details, id: message.id })).status, 401);
    assert.equal((await save(a, details)).status, 200);
    const payment = {
      action: 'project',
      operation: 'payment',
      version: 2,
      key: token(),
      amount: '200.10',
      currency: 'USD',
      method: 'Mobile money',
      receipt: 'private-receipt-01',
      day: '2027-01-04',
      note: 'Sample deposit',
    };
    const race = await Promise.all([a, b].map((server) => save(server, payment)));
    assert.deepEqual(race.map((x) => x.status).sort(), [200, 409]);
    const ledger = race.find((x) => x.status === 200).data.web.projects[0];
    assert.equal(ledger.price, 50000);
    assert.equal(ledger.due, '2027-02-01');
    assert.equal(ledger.payments.length, 1);
    assert.equal(ledger.payments[0].amount, 20010);
    assert.equal(ledger.payments[0].day, '2027-01-04');
    assert.equal(ledger.payments[0].voided, null);
    assert.equal(ledger.demo, true);
    assert.equal((await save(b, { ...payment, version: 3, key: token() })).status, 409);
    assert.equal(
      (await save(b, { ...payment, version: 3, key: token(), receipt: 'R2', amount: '300' })).status,
      400,
    );
    const corrected = await save(b, {
      action: 'project',
      operation: 'void-payment',
      version: 3,
      key: payment.key,
      reason: 'Wrong amount',
    });
    assert.equal(corrected.status, 200);
    assert.equal(corrected.data.web.projects[0].payments[0].reason, 'Wrong amount');
    assert.equal(corrected.data.web.projects[0].payments[0].voided, now);
    const replaced = await save(a, { ...payment, version: 4, key: token(), amount: '200' });
    assert.equal(replaced.status, 200);
    assert.equal(replaced.data.web.projects[0].payments.length, 2);
    const progress = await save(b, {
      action: 'project',
      version: 5,
      operation: 'milestone',
      step: 'Planning',
      note: 'Scope confirmed',
    });
    assert.equal(progress.status, 200);
    assert.deepEqual(progress.data.web.projects[0].completed, [now]);
    assert.equal(progress.data.web.projects[0].history.at(-1).text, 'Scope confirmed');
    assert.equal((await salon.records('web-projects')).length, 0);
    const perms = await web.transaction(
      async (conn) =>
        (
          await conn.query(
            "SELECT has_table_privilege('steward.payments','delete') AS remove,has_column_privilege('steward.payments','amount_cents','update') AS amount,has_table_privilege('steward.projects','delete') AS drop_project",
          )
        ).rows[0],
    );
    assert.deepEqual(perms, { remove: false, amount: false, drop_project: false });
    for (const route of ['/api/site', '/api/website-contact', '/steward', '/admin']) {
      const response = JSON.stringify((await a.call(route)).data);
      assert.ok(!response.includes(payment.receipt));
      assert.ok(!response.includes('Scope confirmed'));
    }
    assert.equal(
      (
        await a.call(
          '/api/admin/website',
          { action: 'contact', phone: '', email: '', facebook: '', version: 1 },
          auth.cookie,
        )
      ).status,
      200,
    );
    assert.deepEqual((await b.call('/api/website-contact')).data, { phone: '' });
    assert.equal((await a.call('/api/site')).data.studio.phone, '');
    offline = await instance(salon, null);
    assert.equal((await offline.call('/api/website-enquiry', { ...sent, key: token() })).status, 503);
    const board = (await offline.call('/api/admin/dashboard', undefined, auth.cookie)).data;
    assert.equal(board.web.unavailable, true);
    assert.equal((await offline.call('/api/book', { ...input, key: token() })).status, 201);
    assert.equal((await salon.visits()).length, 1);
    assert.equal((await salon.records('web-enquiries')).length, 0);
    await web.write((tx) => tx.expire(now + 181 * 86400000));
    assert.equal((await web.records('web-enquiries')).length, 0);
    const durable = (await b.call('/api/admin/dashboard', undefined, auth.cookie)).data.web;
    assert.equal(durable.messages.length, 0);
    assert.equal(durable.projects.length, 1);
    assert.equal(durable.projects[0].payments.length, 2);
    assert.equal(
      (await save(b, { action: 'project', version: 6, operation: 'note', note: 'After expiry' })).status,
      200,
    );
  } finally {
    await Promise.all([a?.close(), b?.close(), offline?.close()]);
    await Promise.all([salon?.close(), web?.close(), salonOwner.close(), webOwner.close()]);
  }
});
