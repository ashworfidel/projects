import { DatabaseSync } from 'node:sqlite';
import { randomBytes } from 'node:crypto';
import { passwordRecord, validPassword } from './identity.mjs';
import { mkdirSync, writeFileSync, existsSync, unlinkSync, chmodSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { newStudio } from '../shared/defaults.mjs';
import { check } from '../shared/calendar.mjs';
import { isWonEnquiry, newDelivery } from '../shared/delivery.mjs';

export function openStore(directory, bootstrap, zone) {
  mkdirSync(directory, { recursive: true, mode: 0o700 });
  const file = join(directory, 'studio.sqlite');
  const firstLogin = join(directory, 'FIRST-LOGIN.txt');
  const db = new DatabaseSync(file);
  chmodSync(file, 0o600);
  db.exec(`
    PRAGMA journal_mode=WAL;
    PRAGMA busy_timeout=5000;
    PRAGMA synchronous=FULL;
    CREATE TABLE IF NOT EXISTS settings(id INTEGER PRIMARY KEY CHECK(id=1), config TEXT NOT NULL, password TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS visits(id TEXT PRIMARY KEY, request_id TEXT UNIQUE NOT NULL, day TEXT NOT NULL, payload TEXT NOT NULL);
    CREATE INDEX IF NOT EXISTS visit_day ON visits(day);
    CREATE INDEX IF NOT EXISTS visit_account ON visits(json_extract(payload,'$.customerId'));
    CREATE TABLE IF NOT EXISTS records(bucket TEXT NOT NULL,id TEXT NOT NULL,owner TEXT NOT NULL,payload TEXT NOT NULL,
      expires INTEGER,PRIMARY KEY(bucket,id));
    CREATE INDEX IF NOT EXISTS record_owner ON records(bucket,owner);
    CREATE INDEX IF NOT EXISTS record_expiry ON records(expires) WHERE expires IS NOT NULL;
    CREATE TABLE IF NOT EXISTS photos(id TEXT PRIMARY KEY, content BLOB NOT NULL, created INTEGER NOT NULL);
  `);
  const transaction = (fn) => {
    db.exec('BEGIN IMMEDIATE');
    try {
      const result = fn();
      db.exec('COMMIT');
      return result;
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
  };
  function initializePassword(custom) {
    const pass = custom || randomBytes(18).toString('base64url');
    check(pass.length >= 12 && pass.length <= 256, 'Use a password of 12 to 256 characters.');
    if (!custom) {
      writeFileSync(
        firstLogin,
        'PRIVATE — Studio owner access\n\nOpen the website and select “Studio login” in the footer.\nUse this password with your authenticator app. Save the backup codes, then change your password in Settings.\n\n' +
          pass +
          '\n\nThis file is removed when you change the password. Keep it private.\n',
        { mode: 0o600 },
      );
    }
    return passwordRecord(pass);
  }
  transaction(() => {
    if (!db.prepare('SELECT id FROM settings').get()) {
      const cfg = newStudio(zone);
      new Intl.DateTimeFormat('en', { timeZone: cfg.studio.timeZone });
      db.prepare('INSERT INTO settings VALUES(1,?,?)').run(
        JSON.stringify(cfg),
        initializePassword(bootstrap),
      );
    }
  });
  const cfg = () => JSON.parse(db.prepare('SELECT config FROM settings WHERE id=1').get().config);
  // Upgrade v1 in place once. Keep existing appointments, prices, and any configured hours.
  transaction(() => {
    const current = cfg();
    if (!current.designer) {
      const defaults = newStudio();
      current.designer = defaults.designer;
      current.studio.country = 'Liberia';
      if (
        !db.prepare("SELECT id FROM visits WHERE json_extract(payload,'$.status')='confirmed' LIMIT 1").get()
      )
        current.studio.timeZone = defaults.studio.timeZone;
      if (!current.services.some((s) => s.price != null)) current.studio.currency = defaults.studio.currency;
      current.revision++;
      db.prepare('UPDATE settings SET config=? WHERE id=1').run(JSON.stringify(current));
    }
  });
  // Keep the encryption key outside database snapshots and site exports.
  const keyFile = join(directory, 'AUTHENTICATOR.key');
  if (!existsSync(keyFile)) {
    if (db.prepare("SELECT 1 AS found FROM records WHERE bucket IN ('owner','accounts') LIMIT 1").get())
      throw Error('Restore AUTHENTICATOR.key from your private backup before starting the studio.');
    writeFileSync(keyFile, randomBytes(32).toString('hex'), { mode: 0o600, flag: 'wx' });
  }
  const mfaKey = readFileSync(keyFile, 'utf8').trim();
  check(/^[0-9a-f]{64}$/.test(mfaKey), 'Restore the studio authenticator key from a private backup.');
  const credentials = () => db.prepare('SELECT password FROM settings WHERE id=1').get().password;
  const parseVisit = (row) => row && JSON.parse(row.payload);
  // A transaction may await database operations. Queue writers on this one SQLite connection.
  let lastWrite = Promise.resolve();
  const sqlStore = {
    db,
    mfaKey,
    firstLogin,
    record: (bucket, id) =>
      parseVisit(db.prepare('SELECT payload FROM records WHERE bucket=? AND id=?').get(bucket, id)),
    records: (bucket, owner) =>
      (owner === undefined
        ? db.prepare('SELECT payload FROM records WHERE bucket=?').all(bucket)
        : db.prepare('SELECT payload FROM records WHERE bucket=? AND owner=?').all(bucket, owner)
      ).map(parseVisit),
    put: (bucket, id, payload, owner = '', expires = null) =>
      db
        .prepare(
          'INSERT INTO records VALUES(?,?,?,?,?) ON CONFLICT(bucket,id) DO UPDATE SET payload=excluded.payload,owner=excluded.owner,expires=excluded.expires',
        )
        .run(bucket, id, owner, JSON.stringify(payload), expires),
    forget: (bucket, id) => db.prepare('DELETE FROM records WHERE bucket=? AND id=?').run(bucket, id),
    expire: (now) => db.prepare('DELETE FROM records WHERE expires<=?').run(now),
    membershipSince: (since) =>
      db
        .prepare(
          "SELECT COUNT(*) AS total, COUNT(CASE WHEN json_extract(payload,'$.created')>=? THEN 1 END) AS recent FROM records WHERE bucket='accounts'",
        )
        .get(since),
    customerVisits: (id) =>
      db
        .prepare("SELECT payload FROM visits WHERE json_extract(payload,'$.customerId')=? ORDER BY day DESC")
        .all(id)
        .map(parseVisit),
    transaction,
    write(operation) {
      const work = lastWrite.then(async () => {
        db.exec('BEGIN IMMEDIATE');
        try {
          const value = await operation(sqlStore);
          db.exec('COMMIT');
          return value;
        } catch (err) {
          db.exec('ROLLBACK');
          throw err;
        }
      });
      lastWrite = work.catch(() => {});
      return work;
    },
    cfg,
    authVersion: () => credentials().split(':')[0] + '.' + sqlStore.record('owner', 'studio')?.version,
    verify: (password) => validPassword(credentials(), password),
    credential: credentials,
    setPassword(pass) {
      const value = initializePassword(pass);
      db.prepare('UPDATE settings SET password=? WHERE id=1').run(value);
      if (pass && existsSync(firstLogin)) unlinkSync(firstLogin);
    },
    saveConfig: (config) => db.prepare('UPDATE settings SET config=? WHERE id=1').run(JSON.stringify(config)),
    byId: (id) => parseVisit(db.prepare('SELECT payload FROM visits WHERE id=?').get(id)),
    byRequest: (key) => parseVisit(db.prepare('SELECT payload FROM visits WHERE request_id=?').get(key)),
    byReview: (key) =>
      parseVisit(
        db.prepare("SELECT payload FROM visits WHERE json_extract(payload,'$.reviewKey')=?").get(key),
      ),
    visits: () => db.prepare('SELECT payload FROM visits ORDER BY day').all().map(parseVisit),
    between: (first, last) =>
      db.prepare('SELECT payload FROM visits WHERE day BETWEEN ? AND ?').all(first, last).map(parseVisit),
    approved: () =>
      db
        .prepare("SELECT payload FROM visits WHERE json_extract(payload,'$.review.visible')=1")
        .all()
        .map(parseVisit),
    insert: (v, key) =>
      db.prepare('INSERT INTO visits VALUES(?,?,?,?)').run(v.id, key, v.day, JSON.stringify(v)),
    update: (v) =>
      db.prepare('UPDATE visits SET day=?,payload=? WHERE id=?').run(v.day, JSON.stringify(v), v.id),
    upload: (key, bytes) => db.prepare('INSERT INTO photos VALUES(?,?,?)').run(key, bytes, Date.now()),
    photo: (key) => db.prepare('SELECT content FROM photos WHERE id=?').get(key)?.content,
    photoKeys: () =>
      new Set(
        db
          .prepare('SELECT id FROM photos')
          .all()
          .map((row) => row.id),
      ),
    removePhoto: (key) => db.prepare('DELETE FROM photos WHERE id=?').run(key),
    clearOrphans: (keys) => {
      const rows = db.prepare('SELECT id FROM photos WHERE created < ?').all(Date.now() - 86400000);
      for (const row of rows) if (!keys.has(row.id)) db.prepare('DELETE FROM photos WHERE id=?').run(row.id);
    },
    close: () => db.close(),
  };
  // Migrate wins created by previous Mac builds before ordinary expiry removes their brief.
  transaction(() => {
    for (const m of sqlStore.records('web-enquiries'))
      if (m.expires > Date.now() && isWonEnquiry(m) && !sqlStore.record('web-projects', m.id))
        sqlStore.put('web-projects', m.id, newDelivery(m, m.tracking?.events?.at(-1)?.at || m.created));
  });
  return sqlStore;
}
