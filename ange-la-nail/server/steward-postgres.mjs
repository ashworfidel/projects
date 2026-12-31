// The design inbox has its own pool, login and schema. Never route a failed write to the salon.
import { openPool } from './postgres.mjs';
import { readDeliveries, storeDelivery } from './delivery-postgres.mjs';

function stewardQueries(db) {
  const run = (sql, params = []) => db.query(sql, params);
  const convert = (row) => {
    if (!row) return undefined;
    const { website_type, created_at, expires_at, ...rest } = row;
    return { ...rest, type: website_type, created: created_at.getTime(), expires: expires_at.getTime() };
  };
  const checkInbox = (bucket) => {
    if (bucket !== 'web-enquiries') throw new Error('Unknown website record.');
  };
  return {
    putDelivery: (previous, entry) => storeDelivery(run, previous, entry),
    async record(bucket, id) {
      if (bucket === 'web-projects') return (await readDeliveries(run, id))[0];
      if (bucket === 'web-settings' && id === 'contact') {
        const row = (await run('SELECT phone, email, facebook, version FROM steward.contact WHERE id = 1')).rows[0];
        if (!row) throw new Error('Steward contact is missing.');
        return row;
      }
      checkInbox(bucket);
      return convert((await run('SELECT * FROM steward.enquiries WHERE id = $1', [id])).rows[0]);
    },
    async records(bucket) {
      if (bucket === 'web-projects') return readDeliveries(run);
      checkInbox(bucket);
      return (await run('SELECT * FROM steward.enquiries')).rows.map(convert);
    },
    async projectByReference(reference) {
      return convert((await run('SELECT * FROM steward.enquiries WHERE reference=$1', [reference])).rows[0]);
    },
    async put(bucket, id, entry) {
      if (bucket === 'web-settings' && id === 'contact') {
        await run('UPDATE steward.contact SET phone=$1, facebook=$2, email=$3, version=$4 WHERE id=1', [
          entry.phone,
          entry.facebook,
          entry.email,
          entry.version,
        ]);
        return;
      }
      checkInbox(bucket);
      await run(
        `INSERT INTO steward.enquiries
          (id, reference, name, phone, business, website_type, timing, brief, status, version, created_at, expires_at, tracking)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
         ON CONFLICT (id) DO UPDATE SET status=EXCLUDED.status, version=EXCLUDED.version, tracking=EXCLUDED.tracking`,
        [
          id,
          entry.reference,
          entry.name,
          entry.phone,
          entry.business,
          entry.type,
          entry.timing,
          entry.brief,
          entry.status,
          entry.version,
          new Date(entry.created),
          new Date(entry.expires),
          entry.tracking || {},
        ],
      );
    },
    expire: (now) => run('DELETE FROM steward.enquiries WHERE expires_at <= $1', [new Date(now)]),
  };
}

export function openStewardPostgres({
  url = process.env.STEWARD_DATABASE_URL,
  ca = process.env.STEWARD_DB_CA || process.env.STUDIO_DB_CA,
} = {}) {
  const { pool, transaction, close } = openPool(url, ca, 4500);
  return {
    ...stewardQueries(pool),
    transaction,
    write: (operation) =>
      transaction(async (conn) => {
        const lock = await conn.query('SELECT id FROM steward.contact WHERE id=1 FOR UPDATE');
        if (!lock.rowCount) throw new Error('Set up Steward’s database first.');
        return operation(stewardQueries(conn));
      }),
    close,
  };
}
