import test from 'node:test';
import assert from 'node:assert/strict';
import {
  acceptWebsiteResponse,
  activeProject,
  changeProject,
  enquiryLifetime,
  needsWebReply,
  projectDue,
  projectReport,
  projectStage,
  scheduledProject,
} from '../shared/tracking.mjs';

const now = Date.parse('2026-12-28T15:00:00Z');
const create = (data = {}) => ({
  status: 'new',
  type: 'shop',
  created: now,
  timing: 'Flexible',
  version: 1,
  ...data,
});
const edit = (row, body, minutes = 1) =>
  changeProject(row, { version: row.version, ...body }, now + minutes * 60000);
const plan = {
  action: 'plan',
  stage: 'quoted',
  currency: 'USD',
  quote: '49.95',
  followUp: '2026-12-29',
  nextStep: 'Send a quote',
};
const send = { action: 'entry', kind: 'sent', channel: 'WhatsApp', text: 'Can we schedule a call?' };
const receive = {
  action: 'entry',
  kind: 'received',
  channel: 'Phone',
  text: 'Tuesday please',
  choice: 'Request a call',
};
const archive = { action: 'status', status: 'archived' };
const restore = { action: 'status', status: 'restore' };

test('Unanswered replies, reminders and the original stage survive an archive without a new contact time', () => {
  const contacted = edit(create(), send, 4);
  const due = edit(contacted, plan, 5);
  assert.equal(needsWebReply(due), false);
  assert.equal(projectDue(due, '2026-12-28'), false);
  assert.equal(projectDue(due, '2026-12-29'), true);
  assert.equal(projectDue(due, '2026-12-30'), true);
  const answered = edit(due, receive, 10);
  assert.equal(needsWebReply(answered), true);
  const archived = edit(answered, archive, 11);
  assert.equal(scheduledProject(archived), false);
  assert.equal(needsWebReply(archived), false);
  assert.equal(projectStage(archived), 'archived');
  const restored = edit(archived, restore, 12);
  assert.equal(projectStage(restored), 'quoted');
  assert.equal(scheduledProject(restored), true);
  assert.equal(needsWebReply(restored), true);
  const handled = edit(restored, send, 15);
  assert.equal(needsWebReply(handled), false);
  assert.equal(handled.tracking.firstContact, now + 4 * 60000);
  assert.equal(handled.tracking.lastResponse, now + 10 * 60000);
  assert.equal(handled.tracking.events.length, 6);
  const legacy = edit(edit(create({ status: 'contacted' }), archive), restore);
  assert.equal(legacy.tracking.firstContact, undefined);
  assert.equal(legacy.status, 'contacted');
});

test('Closing a project removes its reminder and reply link and leaves private notes accessible to the owner', () => {
  const quoted = edit(edit(create(), plan), receive);
  const invited = changeProject(quoted, { action: 'invite', version: quoted.version }, now, 'digest');
  for (const stage of ['won', 'closed']) {
    const resolved = edit(invited, { ...plan, stage });
    assert.equal(projectStage(resolved), stage);
    assert.equal(activeProject(resolved), false);
    assert.equal(resolved.tracking.pending, false);
    for (const key of ['invite', 'inviteUntil', 'followUp', 'nextStep'])
      assert.equal(resolved.tracking[key], undefined);
    assert.throws(() => acceptWebsiteResponse(resolved, receive, 'digest', now + 180000), { status: 404 });
    assert.throws(() => edit(resolved, receive), { status: 400 });
    assert.equal(
      edit(resolved, { action: 'entry', kind: 'note', text: 'Owner note' }).tracking.events.at(-1).kind,
      'note',
    );
    const reopened = edit(resolved, { ...plan, stage: 'contacted' });
    assert.equal(activeProject(reopened), true);
  }
  assert.equal(projectStage(invited), 'quoted');
  assert.equal(invited.tracking.invite, 'digest');
});

test('Owner reports count answers by choice, keep USD and LRD separate, and include archived decisions exactly once', () => {
  const one = edit(edit(edit(create(), send, 4), receive, 10), { ...plan, stage: 'won' }, 30);
  const two = edit(
    edit(create({ type: 'portfolio', tracking: { source: 'Instagram' } }), send, 8),
    { ...plan, stage: 'won', currency: 'LRD', quote: '892.56' },
    19,
  );
  const three = edit(edit(create(), { ...receive, choice: 'Interested' }, 1), send, 3);
  const four = edit(create(), { action: 'plan', stage: 'closed' });
  const results = projectReport([edit(one, archive), two, three, four], '2026-12-28', 'Africa/Monrovia', 7);
  assert.equal(results.averageMinutes, 5);
  assert.equal(results.contacted, 3);
  assert.equal(results.replies, 2);
  assert.equal(results.answered, 1);
  assert.equal(results.won, 2);
  assert.equal(results.closed, 1);
  assert.deepEqual(results.values, { USD: 4995, LRD: 89256 });
  assert.deepEqual(results.sources, { Website: 3, Instagram: 1 });
  assert.deepEqual(results.answers, { 'Request a call': 1, Interested: 1 });
  assert.deepEqual(results.types, { shop: 3, portfolio: 1 });
  assert.deepEqual(results.stages, { archived: 1, won: 1, contacted: 1, closed: 1 });
  assert.deepEqual(results.timing, { Flexible: 4 });
});

test('The reporting window starts at midnight in the selected time zone and includes the current day', () => {
  const localStart = Date.parse('2026-12-22T05:00:00Z');
  const rows = [create({ created: localStart - 1 }), create({ created: localStart }), create()];
  const report = (zone) => projectReport(rows, '2026-12-28', zone, 7);
  assert.equal(report('America/New_York').rows.length, 2);
  assert.equal(report('Africa/Monrovia').rows.length, 3);
  assert.equal(report('Africa/Monrovia').averageMinutes, null);
  assert.equal(projectReport([], '2026-12-28', 'UTC').won, 0);
});

test('No link outlives a brief, and saving an invalid stage, amount or follow-up leaves it intact', () => {
  const expiry = now + enquiryLifetime;
  const initial = create({ expires: expiry });
  const invited = changeProject(initial, { action: 'invite', version: 1 }, expiry - 1000, 'digest');
  assert.equal(invited.tracking.inviteUntil, expiry);
  assert.throws(() => acceptWebsiteResponse(invited, receive, 'digest', expiry), { status: 404 });
  for (const extra of [
    { stage: ['won'] },
    { stage: 'archived' },
    { quote: '0.00' },
    { followUp: new Date(expiry).toISOString().slice(0, 10) },
  ]) {
    assert.throws(() => edit(initial, { ...plan, ...extra }), { status: 400 });
  }
  assert.equal(initial.version, 1);
  assert.equal(initial.tracking, undefined);
});
