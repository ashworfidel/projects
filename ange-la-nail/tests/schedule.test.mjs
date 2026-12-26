import test from 'node:test';
import assert from 'node:assert/strict';
import { newStudio } from '../shared/defaults.mjs';
import {
  availableSlots,
  getAvailability,
  plusDays,
  clockAt,
  instantAt,
  validateWindows,
} from '../shared/calendar.mjs';
import { editConfiguration, makeVisit, changeVisit, createReview, publicData } from '../shared/actions.mjs';

const now = Date.parse('2026-05-04T06:00:00Z'); // Monday
const form = {
  day: '2026-05-04',
  time: '10:00',
  kind: 'studio',
  serviceId: 'gel',
  name: 'Test client',
  phone: '+15550103456',
  notes: 'Almond shape',
  revision: 1,
};
const slots = (cfg, visits = [], patch = {}) => availableSlots(cfg, visits, { ...form, ...patch }, now);
const reserve = (cfg, input = {}) => makeVisit(cfg, [], { ...form, ...input }, 'test-id', now);
const change = (cfg, section, data, visits = []) =>
  editConfiguration(cfg, { section, data, revision: cfg.revision }, visits, 'new-id', () => true, now);

test('Calendar respects service length, opening hours and closed days', () => {
  const cfg = newStudio('UTC');
  assert.equal(slots(cfg).at(0), '09:00');
  assert.equal(slots(cfg).at(-1), '17:00');
  assert.equal(slots(cfg, [], { serviceId: 'acrylic' }).at(-1), '16:00');
  assert.deepEqual(slots(cfg, [], { day: '2026-05-10' }), []);
  assert.throws(() => slots(cfg, [], { day: '2026-02-29' }));
  assert.throws(() => slots(cfg, [], { day: '2026-09-01' }));
  assert.throws(() => slots(cfg, [], { day: '2026-05-03' }));
  assert.equal(plusDays('2028-02-28', 1), '2028-02-29');
  assert.equal(plusDays('2026-12-31', 1), '2027-01-01');
});
test('A single technician is never allocated twice, including travel buffers', () => {
  const cfg = newStudio('UTC');
  const busy = reserve(cfg, { kind: 'home', address: '12 Example Lane' });
  assert.equal(busy.travel, 30);
  const studio = slots(cfg, [busy]);
  assert.ok(!studio.includes('09:00')); // service overlaps the trip out
  assert.ok(!studio.includes('11:00'));
  assert.equal(studio[0], '11:30');
  assert.equal(slots(cfg, [busy], { kind: 'home' })[0], '12:00');
  assert.equal(slots(cfg, [], { kind: 'home' }).at(-1), '16:30');
  assert.throws(
    () => makeVisit(cfg, [busy], form, 'other', now),
    (e) => e.status === 409,
  );
  const cancelled = changeVisit(cfg, [busy], busy, { version: 1, action: 'cancel' }, '', now);
  assert.ok(slots(cfg, [cancelled]).includes('10:00'));
});
test('Rescheduling ignores only its own reservation and keeps its original price', () => {
  let cfg = newStudio('UTC');
  cfg.services[0].price = 35;
  const visit = reserve(cfg);
  cfg = change(cfg, 'service', { ...cfg.services[0], price: 42, minutes: 90 });
  const other = reserve(cfg, { time: '12:00', revision: 2 });
  other.id = 'other';
  const move = (time) =>
    changeVisit(
      cfg,
      [visit, other],
      visit,
      { version: 1, action: 'reschedule', day: form.day, time },
      '',
      now,
    );
  const a = move('10:30');
  assert.equal(a.price, 35);
  assert.equal(a.minutes, 60);
  assert.throws(
    () => move('11:30'),
    (e) => e.status === 409,
  );
  assert.throws(
    () => changeVisit(cfg, [a], a, { version: 1, action: 'cancel' }, '', now),
    (e) => e.status === 409,
  );
  assert.throws(
    () => reserve(cfg),
    (e) => e.status === 409,
  );
});
test('Availability honors a midday break and per-date changes', () => {
  let cfg = newStudio('UTC');
  cfg.weekly[1] = [
    ['09:00', '12:00'],
    ['13:00', '16:00'],
  ];
  assert.ok(slots(cfg).includes('11:00'));
  assert.ok(!slots(cfg).includes('11:30'));
  cfg = change(cfg, 'override', { day: form.day, windows: [] });
  assert.deepEqual(slots(cfg), []);
  cfg = change(cfg, 'override', { day: form.day, windows: [['10:00', '11:00']] });
  assert.deepEqual(slots(cfg), ['10:00']);
  cfg = change(cfg, 'override', { day: form.day, reset: true });
  assert.ok(slots(cfg).includes('13:00'));
  assert.throws(() =>
    validateWindows([
      ['09:00', '13:00'],
      ['12:45', '15:00'],
    ]),
  );
  assert.throws(() => validateWindows([['10:00', '09:00']]));
  assert.throws(() => validateWindows([['11:00', '24:01']]));
});
test('The studio clock controls monthly rollovers, lead time and the booking window', () => {
  const cfg = newStudio('Africa/Kigali');
  const at = Date.parse('2026-05-04T08:05:00Z');
  assert.equal(availableSlots(cfg, [], form, at)[0], '11:30');
  const data = getAvailability(cfg, [], { ...form, start: form.day, count: 7 }, at);
  assert.equal(data.today, '2026-05-04');
  assert.equal(data.until, '2026-08-02');
  assert.equal(data.days[data.today].length, 12);
  assert.equal(clockAt('Africa/Kigali', Date.parse('2026-12-31T22:31:00Z')).day, '2027-01-01');
  assert.equal(instantAt('America/New_York', '2026-07-02', 600), Date.parse('2026-07-02T14:00:00Z'));
  assert.ok(Number.isNaN(instantAt('America/New_York', '2026-03-08', 150)));
});
test('Names, monetary amounts, supported locations and contacts are validated', () => {
  let cfg = newStudio('UTC');
  assert.throws(() => reserve(cfg, { phone: '++123' }));
  assert.throws(() => reserve(cfg, { name: '  ' }));
  assert.throws(() => reserve(cfg, { kind: 'home', address: '' }));
  assert.throws(() => reserve(cfg, { email: 'not-an-email' }));
  assert.throws(() => change(cfg, 'service', { ...cfg.services[0], price: -2 }));
  assert.throws(() => change(cfg, 'service', { ...cfg.services[0], price: 5.329 }));
  assert.throws(() => change(cfg, 'studio', { ...cfg.studio, home: false, studio: false }));
  assert.throws(() => change(cfg, 'studio', { ...cfg.studio, instagram: 'https://example.test/' }));
  cfg = change(cfg, 'studio', { ...cfg.studio, name: 'Example Studio', currency: 'RWF', home: false });
  assert.throws(() => change(cfg, 'service', { ...cfg.services[0], price: 100.25 }));
  assert.equal(cfg.studio.name, 'Example Studio');
  assert.throws(() => slots(cfg, [], { kind: 'home' }));
  const amounts = Object.fromEntries(cfg.services.map((s) => [s.id, 12000]));
  cfg = change(cfg, 'prices', amounts);
  assert.throws(() => change(cfg, 'studio', { ...cfg.studio, currency: 'USD' }));
  cfg = change(cfg, 'studio', { ...cfg.studio, currency: 'USD', resetPrices: true });
  assert.ok(cfg.services.every((s) => s.price === null));
});
test('A review is tied to a completed booking and only its chosen public fields can appear', () => {
  const cfg = newStudio('UTC'),
    a = reserve(cfg),
    input = { rating: 5, consent: true, text: 'Great service', key: 'key' };
  assert.throws(() => createReview(a, input, now));
  const closed = changeVisit(cfg, [a], a, { version: 1, action: 'complete' }, 'key', now);
  for (const patch of [{ rating: 0 }, { rating: 6 }, { key: 'other' }, { text: '' }, { consent: false }]) {
    assert.throws(() => createReview(closed, { ...input, ...patch }, now));
  }
  const reviewed = createReview(closed, input, now);
  assert.throws(
    () => createReview(reviewed, input, now),
    (e) => e.status === 409,
  );
  assert.deepEqual(publicData(cfg, [reviewed], now).reviews, []);
  reviewed.review.visible = true;
  const data = publicData(cfg, [reviewed], now);
  assert.equal(data.reviews[0].name, 'Anonymous');
  assert.equal(data.reviews[0].rating, 5);
  for (const value of [a.phone, a.name, a.notes, 'reviewKey', 'privateNote'])
    assert.ok(!JSON.stringify(data).includes(value));
});
