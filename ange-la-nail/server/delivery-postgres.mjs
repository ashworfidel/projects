import { check } from '../shared/calendar.mjs';

// One statement reads each project and its ledger at the same point in time.
const selectDelivery = `
  SELECT p.id, p.reference, p.client_name AS name, p.business, p.website_type AS type,
         p.created_at, p.updated_at, p.version, p.is_demo AS demo, p.price_cents, p.currency,
         COALESCE(to_char(p.due_on,'YYYY-MM-DD'),'') AS due, p.completed, p.history,
         COALESCE((
           SELECT jsonb_agg(jsonb_build_object(
             'key', payment_key, 'amount', amount_cents, 'currency', currency, 'method', method,
             'day', to_char(paid_on,'YYYY-MM-DD'), 'receipt', receipt, 'note', note,
             'created', floor(extract(epoch from created_at)*1000),
             'voided', floor(extract(epoch from voided_at)*1000), 'reason', void_reason
           ) ORDER BY created_at, payment_key)
           FROM steward.payments WHERE project_id=p.id
         ), '[]'::jsonb) AS payments
  FROM steward.projects p`;

export async function readDeliveries(run, id) {
  const { rows } = await run(selectDelivery + (id ? ' WHERE p.id=$1' : ''), id ? [id] : []);
  return rows.map(({ created_at, updated_at, price_cents, ...row }) => ({
    ...row,
    created: created_at.getTime(),
    updated: updated_at.getTime(),
    price: price_cents == null ? null : Number(price_cents),
  }));
}

// Called inside the same transaction and writer lock as the corresponding enquiry change.
export async function storeDelivery(run, previous, project) {
  const p = project;
  if (!previous) {
    await run(
      `INSERT INTO steward.projects
      (id,reference,client_name,business,website_type,created_at,updated_at)
      VALUES ($1,$2,$3,$4,$5,$6,$6)`,
      [p.id, p.reference, p.name, p.business, p.type, new Date(p.created)],
    );
    return;
  }
  const changed = await run(
    `UPDATE steward.projects SET updated_at=$2, version=$3, is_demo=$4, price_cents=$5, currency=$6,
      due_on=$7, completed=$8, history=$9 WHERE id=$1 AND version=$10`,
    [
      p.id,
      new Date(p.updated),
      p.version,
      p.demo,
      p.price,
      p.currency,
      p.due || null,
      JSON.stringify(p.completed),
      JSON.stringify(p.history),
      previous.version,
    ],
  );
  check(changed.rowCount === 1, 'Refresh Projects to see the latest changes.', 409);
  // New entries are appended. A correction only adds a time and reason to an existing entry.
  for (const [index, entry] of p.payments.entries()) {
    const prior = previous.payments[index];
    if (!prior) {
      await run(
        `INSERT INTO steward.payments
          (project_id,payment_key,amount_cents,currency,paid_on,method,receipt,note,created_at)
          VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
        [
          p.id,
          entry.key,
          entry.amount,
          entry.currency,
          entry.day,
          entry.method,
          entry.receipt,
          entry.note,
          new Date(entry.created),
        ],
      );
    } else if (!prior.voided && entry.voided) {
      const result = await run(
        'UPDATE steward.payments SET voided_at=$3, void_reason=$4 WHERE project_id=$1 AND payment_key=$2 AND voided_at IS NULL',
        [p.id, entry.key, new Date(entry.voided), entry.reason],
      );
      check(result.rowCount === 1, 'This payment has already changed.', 409);
    }
  }
}
