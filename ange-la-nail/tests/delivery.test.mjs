import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempDisposableSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openStore } from '../server/store.mjs';
import { editWebsite, websiteInbox } from '../server/projects.mjs';
import {
  changeDelivery,
  deliveryBalance,
  deliverySteps,
  deliveryPercent,
  deliveryTotals,
  delivered,
  newDelivery,
  toProjectCents,
} from '../shared/delivery.mjs';

const now = Date.parse('2026-12-31T13:45:00Z');
const day = '2026-12-31';
const won = () =>
  newDelivery(
    {
      status: 'contacted',
      tracking: { stage: 'won', quote: 600, currency: 'LRD' },
      name: 'Sample client',
      id: 'f'.repeat(64),
      reference: 'AD9D53A2',
      business: 'Test shop',
      type: 'shop',
      phone: 'private',
      brief: 'private',
    },
    now,
  );
const edit = (p, operation, changes = {}) =>
  changeDelivery(p, { version: p.version, operation, ...changes }, now + p.version * 1000, day);
const details = { due: '2027-01-11', price: '500.00', currency: 'USD', demo: false };
const deposit = {
  day,
  method: 'Mobile money',
  receipt: 'TX-1',
  amount: '200.20',
  currency: 'USD',
  key: '1'.repeat(32),
};
const priced = () => edit(won(), 'details', details);
const error = (fn, status = 400) => assert.throws(fn, { status });

test('Only a win opens a project, without carrying over contact data, quotes or private messages', () => {
  error(() => newDelivery({ status: 'new' }, now));
  const p = won();
  assert.deepEqual(deliveryBalance(p), { paid: 0, due: null });
  for (const field of ['phone', 'brief', 'tracking']) assert.ok(!Object.hasOwn(p, field));
  error(() => edit(p, 'payment', deposit));
  error(() => edit(p, 'details', { ...details, due: '2027-02-30' }));
  error(() => edit(p, 'details', { ...details, currency: 'GBP' }));
  error(() => edit(p, 'details', { ...details, demo: 'true' }));
  error(() => edit(p, 'details', { ...details, version: 0 }), 409);
  assert.equal(p.version, 1);
});

test('Money uses hundredths, rejects bad amounts, limits the balance and protects receipts', () => {
  assert.equal(toProjectCents('0.10', 'Amount'), 10);
  assert.equal(toProjectCents('9999999999.99', 'Amount'), 999999999999);
  for (const amount of ['1.234', '-10', '0', '1e3', null, 2, '', '000.00', '10000000000', '1,234', '2.0.0'])
    error(() => toProjectCents(amount, 'Amount'));
  const p = priced();
  const first = edit(p, 'payment', deposit);
  assert.deepEqual(deliveryBalance(first), { paid: 20020, due: 29980 });
  assert.deepEqual(p.payments, []);
  const second = { ...deposit, amount: '299.80', receipt: 'TX-2', key: '2'.repeat(32) };
  for (const extra of [
    { currency: 'LRD' },
    { amount: '299.81' },
    { method: 'unknown' },
    { day: '2027-01-01' },
    { day: 'invalid' },
    { key: 'invalid' },
  ])
    error(() => edit(first, 'payment', { ...second, ...extra }));
  error(() => edit(first, 'payment', { ...second, key: deposit.key }), 409);
  error(() => edit(first, 'payment', { ...second, receipt: ' tx-1 ' }), 409);
  for (const extra of [{ currency: 'LRD' }, { price: '200.19' }, { price: '' }, { demo: true }])
    error(() => edit(first, 'details', { ...details, ...extra }));
  assert.equal(deliveryBalance(edit(first, 'payment', second)).due, 0);
  assert.equal(deliveryBalance(edit(first, 'details', { ...details, price: '550' })).due, 34980);
});

test('Void keeps the original record, permits a replacement and excludes test amounts from currency totals', () => {
  const first = edit(priced(), 'payment', deposit);
  const fixing = { key: deposit.key, reason: 'Date correction' };
  error(() => edit(first, 'void-payment', { ...fixing, reason: ' ' }));
  const fixed = edit(first, 'void-payment', fixing);
  assert.equal(first.payments[0].voided, null);
  assert.equal(fixed.payments[0].reason, fixing.reason);
  assert.equal(fixed.payments[0].amount, 20020);
  error(() => edit(fixed, 'void-payment', fixing));
  const replacement = edit(fixed, 'payment', { ...deposit, amount: '100', key: 'a'.repeat(32) });
  const sample = edit(edit(won(), 'details', { ...details, demo: true }), 'payment', deposit);
  const other = edit(won(), 'details', { ...details, currency: 'LRD', price: '3200.50' });
  assert.deepEqual(deliveryTotals([won(), replacement, sample, other]), {
    USD: { price: 50000, paid: 10000, due: 40000 },
    LRD: { price: 320050, paid: 0, due: 320050 },
  });
});

test('Only confirmed handover completes delivery, with outstanding balances tracked independently', () => {
  let p = edit(priced(), 'payment', deposit);
  error(() => edit(p, 'milestone', { step: 'Design' }));
  error(() => edit(p, 'reopen-step'));
  error(() => edit(p, 'note', { note: '  ' }));
  p = edit(p, 'note', { note: 'Add a landmark field' });
  for (const [i, step] of deliverySteps.entries()) {
    assert.equal(delivered(p), false);
    if (i === 3) assert.equal(deliveryPercent(p), 50);
    if (i === 5) error(() => edit(p, 'milestone', { step }));
    p = edit(p, 'milestone', { step, confirmed: true, note: 'OK' });
  }
  assert.equal(delivered(p), true);
  assert.equal(deliveryPercent(p), 100);
  assert.equal(deliveryBalance(p).due, 29980);
  assert.equal(p.history[1].text, 'Add a landmark field');
  error(() => edit(p, 'milestone', { step: 'Delivery', confirmed: true }));
  const final = edit(p, 'payment', { ...deposit, key: '2'.repeat(32), receipt: '', amount: '299.80' });
  assert.equal(deliveryBalance(final).due, 0);
  const reopened = edit(final, 'reopen-step');
  assert.equal(delivered(reopened), false);
  assert.equal(reopened.completed.length, 5);
  assert.equal(deliveryBalance(reopened).paid, 50000);
});

test('Mac upgrades retain active and archived wins across restarts and expiry without copying messages', async () => {
  const tmp = mkdtempDisposableSync(join(tmpdir(), 'studio-legacy-wins-'));
  const created = Date.now();
  const expires = created + 86400000;
  let db;
  const open = () => openStore(tmp.path, 'Temporary studio test', 'Africa/Monrovia');
  try {
    db = open();
    for (const [i, stage] of ['won', 'archived', 'closed', 'expired'].entries()) {
      const id = String(i).repeat(64);
      const entry = {
        id,
        reference: id.slice(0, 8),
        name: 'Example',
        business: 'Florist',
        type: 'shop',
        status: stage === 'archived' ? 'archived' : 'contacted',
        tracking:
          stage === 'archived' ? { previous: 'won' } : { stage: stage === 'closed' ? 'closed' : 'won' },
        created,
        expires: stage === 'expired' ? created - 1 : expires,
        brief: 'Private conversation',
      };
      db.put('web-enquiries', id, entry, '', entry.expires);
    }
    db.close();
    db = open();
    const { projects } = await websiteInbox(db, created);
    assert.deepEqual(
      projects.map((p) => p.reference),
      ['00000000', '11111111'],
    );
    const id = projects[0].id;
    await db.write((tx) =>
      editWebsite(tx, { action: 'project', id, operation: 'details', version: 1, ...details }, created),
    );
    db.close();
    db = open();
    db.expire(expires);
    const saved = await websiteInbox(db, expires);
    assert.equal(saved.messages.length, 0);
    assert.equal(saved.projects.length, 2);
    assert.equal(saved.projects.find((p) => p.id === id).price, 50000);
    assert.ok(!JSON.stringify(saved).includes('Private conversation'));
  } finally {
    db?.close();
    tmp.remove();
  }
});
