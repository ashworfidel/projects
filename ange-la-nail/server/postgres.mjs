// Hosted storage uses a private PostgreSQL schema. The browser only talks to our application routes.
import pg from 'pg';
import { check } from '../shared/calendar.mjs';
import { fingerprint, passwordRecord } from './identity.mjs';

export function poolOptions(connectionString, ca) {
  if (!connectionString) throw new Error('Set DATABASE_URL to the private studio database.');
  let url;
  try {
    url = new URL(connectionString);
  } catch {
    throw new Error('Check the PostgreSQL connection URL.');
  }
  if (
    !['postgresql:', 'postgres:'].includes(url.protocol) ||
    !url.hostname ||
    !url.username ||
    url.pathname.length < 2
  )
    throw new Error('Use a complete PostgreSQL connection URL.');
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
  // Construct explicit options. Query-string SSL options must not override certificate verification.
  return {
    host: url.hostname.replace(/^\[|\]$/g, ''),
    port: Number(url.port || 5432),
    user: decodeURIComponent(url.username),
    password: decodeURIComponent(url.password),
    database: decodeURIComponent(url.pathname.slice(1)),
    ssl: local ? false : { rejectUnauthorized: true, ...(ca ? { ca: ca.replaceAll('\\n', '\n') } : {}) },
    max: 1,
    connectionTimeoutMillis: 10000,
    idleTimeoutMillis: 10000,
    allowExitOnIdle: true,
  };
}

function statements(connection) {
  // Parameterized, unnamed queries also work with a transaction-mode pooler.
  const run = (sql, params = []) => connection.query(sql, params);
  const first = async (sql, params) => (await run(sql, params)).rows[0];
  const visit = async (sql, params) => (await first(sql, params))?.payload;
  const visits = async (sql, params) => (await run(sql, params)).rows.map((r) => r.payload);
  return {
    record: (bucket, id) =>
      visit('SELECT payload FROM nail_studio.records WHERE bucket=$1 AND id=$2', [bucket, id]),
    records: (bucket, owner) =>
      owner === undefined
        ? visits('SELECT payload FROM nail_studio.records WHERE bucket=$1', [bucket])
        : visits('SELECT payload FROM nail_studio.records WHERE bucket=$1 AND owner=$2', [bucket, owner]),
    put: (bucket, id, payload, owner = '', expires = null) =>
      run(
        'INSERT INTO nail_studio.records(bucket,id,owner,payload,expires) VALUES($1,$2,$3,$4,$5) ON CONFLICT(bucket,id) DO UPDATE SET payload=EXCLUDED.payload,owner=EXCLUDED.owner,expires=EXCLUDED.expires',
        [bucket, id, owner, payload, expires],
      ),
    forget: (bucket, id) => run('DELETE FROM nail_studio.records WHERE bucket=$1 AND id=$2', [bucket, id]),
    expire: (now) => run('DELETE FROM nail_studio.records WHERE expires<=$1', [now]),
    membershipSince: (since) =>
      first(
        "SELECT COUNT(*)::int AS total, (COUNT(*) FILTER (WHERE (payload->>'created')::bigint>=$1))::int AS recent FROM nail_studio.records WHERE bucket='accounts'",
        [since],
      ),
    customerVisits: (id) =>
      visits(
        "SELECT payload FROM nail_studio.visits WHERE payload ? 'customerId' AND payload->>'customerId'=$1 ORDER BY day DESC",
        [id],
      ),
    cfg: async () => (await first('SELECT config FROM nail_studio.settings WHERE id=1')).config,
    credential: async () => (await first('SELECT password FROM nail_studio.settings WHERE id=1')).password,
    async setPassword(password) {
      await run('UPDATE nail_studio.settings SET password=$1 WHERE id=1', [passwordRecord(password)]);
      await run('DELETE FROM nail_studio.sessions');
    },
    saveConfig: (value) => run('UPDATE nail_studio.settings SET config=$1 WHERE id=1', [value]),
    byId: (id) => visit('SELECT payload FROM nail_studio.visits WHERE id=$1', [id]),
    byRequest: (key) => visit('SELECT payload FROM nail_studio.visits WHERE request_id=$1', [key]),
    byReview: (key) => visit("SELECT payload FROM nail_studio.visits WHERE payload->>'reviewKey'=$1", [key]),
    visits: () => visits('SELECT payload FROM nail_studio.visits ORDER BY day'),
    between: (firstDay, lastDay) =>
      visits('SELECT payload FROM nail_studio.visits WHERE day BETWEEN $1 AND $2', [firstDay, lastDay]),
    approved: () =>
      visits("SELECT payload FROM nail_studio.visits WHERE payload->'review'->>'visible'='true'"),
    insert: (v, key) =>
      run('INSERT INTO nail_studio.visits(id,request_id,day,payload) VALUES($1,$2,$3,$4)', [
        v.id,
        key,
        v.day,
        v,
      ]),
    update: (v) => run('UPDATE nail_studio.visits SET day=$1,payload=$2 WHERE id=$3', [v.day, v, v.id]),
    upload: (key, bytes) => run('INSERT INTO nail_studio.photos(id,content) VALUES($1,$2)', [key, bytes]),
    photo: async (key) => (await first('SELECT content FROM nail_studio.photos WHERE id=$1', [key]))?.content,
    photoKeys: async () => new Set((await run('SELECT id FROM nail_studio.photos')).rows.map((r) => r.id)),
    removePhoto: (key) => run('DELETE FROM nail_studio.photos WHERE id=$1', [key]),
    clearOrphans: (keys) =>
      run(
        "DELETE FROM nail_studio.photos WHERE created < now()-interval '1 day' AND NOT (id=ANY($1::text[]))",
        [[...keys]],
      ),
    async addSession(key, until, version) {
      await run('DELETE FROM nail_studio.sessions WHERE expires_ms<$1', [Date.now()]);
      await run('INSERT INTO nail_studio.sessions(digest,expires_ms,version) VALUES($1,$2,$3)', [
        fingerprint(key),
        until,
        version,
      ]);
    },
    async hasSession(key, now) {
      return !!(await first(
        `SELECT 1 FROM nail_studio.sessions AS s
        JOIN nail_studio.settings AS a ON a.id=1
        JOIN nail_studio.records AS r ON r.bucket='owner' AND r.id='studio'
         AND (split_part(a.password,':',1)||'.'||(r.payload->>'version'))=s.version
        WHERE s.digest=$1 AND s.expires_ms>$2`,
        [fingerprint(key), now],
      ));
    },
    removeSession: (key) => run('DELETE FROM nail_studio.sessions WHERE digest=$1', [fingerprint(key)]),
    async limit(ip, group, max) {
      // Counters are shared by concurrent functions. Only a digest of the address is stored.
      const bucket = fingerprint(ip + '|' + group);
      const row = await first(
        `INSERT INTO nail_studio.counters AS c(digest,hits,expires)
        VALUES ($1,1,now()+interval '1 minute')
        ON CONFLICT(digest) DO UPDATE SET
         hits=CASE WHEN c.expires<=now() THEN 1 ELSE c.hits+1 END,
         expires=CASE WHEN c.expires<=now() THEN now()+interval '1 minute' ELSE c.expires END
        RETURNING hits`,
        [bucket],
      );
      if (Math.random() < 0.02)
        await run("DELETE FROM nail_studio.counters WHERE expires < now()-interval '5 minutes'");
      check(row.hits <= max, 'Too many attempts. Please try again in a minute.', 429);
    },
  };
}

export function openPool(url, ca, timeout = 10000) {
  const pool = new pg.Pool({ ...poolOptions(url, ca), connectionTimeoutMillis: timeout });
  pool.on('error', (err) => console.error('Idle database connection closed', err.code || err.name));
  async function transaction(fn) {
    const conn = await pool.connect();
    let discard = false;
    try {
      await conn.query('BEGIN');
      const result = await fn(conn);
      await conn.query('COMMIT');
      return result;
    } catch (err) {
      try {
        await conn.query('ROLLBACK');
      } catch {
        discard = true;
      }
      throw err;
    } finally {
      conn.release(discard);
    }
  }
  return { pool, transaction, close: () => pool.end() };
}

export function openPostgres({ url = process.env.DATABASE_URL, ca = process.env.STUDIO_DB_CA } = {}) {
  const { pool, transaction, close } = openPool(url, ca);
  return {
    ...statements(pool),
    transaction,
    write: (operation) =>
      transaction(async (conn) => {
        // A single technician has a single calendar. All writers acquire the same database row
        // before reading slots. Two independent Vercel instances cannot confirm overlapping visits.
        const lock = await conn.query('SELECT id FROM nail_studio.settings WHERE id=1 FOR UPDATE');
        if (!lock.rowCount) throw new Error('The studio database needs setup.');
        return operation(statements(conn));
      }),
    close,
  };
}
