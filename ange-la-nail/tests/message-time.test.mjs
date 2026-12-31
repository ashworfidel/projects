import { test } from 'node:test';
import assert from 'node:assert/strict';
import { messageMoment, lastClientMessage, lastEnquiryReply } from '../shared/message-time.mjs';
import { changeProject, acceptWebsiteResponse } from '../shared/tracking.mjs';

const zone = 'Africa/Monrovia';
const created = Date.parse('2026-12-31T23:59:58Z');
const replyAt = Date.parse('2027-01-01T00:02:04Z');

test('Receipt dates use the studio clock and keep the correct year, meridiem and seconds', () => {
  assert.deepEqual(messageMoment(created, zone), {
    iso: '2026-12-31T23:59:58.000Z',
    date: 'Dec 31, 2026',
    time: '11:59 PM',
    precise: '11:59:58 PM',
  });
  assert.deepEqual(messageMoment(replyAt, zone), {
    iso: '2027-01-01T00:02:04.000Z',
    date: 'Jan 1, 2027',
    time: '12:02 AM',
    precise: '12:02:04 AM',
  });
  assert.equal(messageMoment(replyAt, 'America/New_York').date, 'Dec 31, 2026');
  assert.equal(messageMoment(replyAt, 'America/New_York').time, '7:02 PM');
  assert.equal(messageMoment(replyAt + 12 * 3600000, zone).precise, '12:02:04 PM');
  for (const value of [null, undefined, NaN, Infinity, 9e15]) assert.equal(messageMoment(value, zone), null);
});

test('A later salon answer or status change never replaces a client message time', () => {
  const request = { created, updated: replyAt + 4000, messages: [] };
  assert.equal(lastClientMessage(request), undefined);
  request.messages.push(
    { role: 'client', action: 'message', at: created + 25000 },
    { role: 'client', action: 'message', at: replyAt },
    { role: 'studio', action: 'quote', at: replyAt + 1000 },
    { role: 'client', action: 'close', at: replyAt + 3000 },
  );
  assert.equal(lastClientMessage(request).at, replyAt);
  assert.equal(request.created, created);
});

test('A website reply keeps its own server time when the owner later adds a note or updates the plan', () => {
  const inquiry = {
    created,
    expires: created + 86400000,
    status: 'contacted',
    version: 1,
    tracking: { invite: 'example', inviteUntil: created + 3600000 },
  };
  assert.equal(lastEnquiryReply(inquiry), undefined);
  const response = acceptWebsiteResponse(
    inquiry,
    { text: 'How about a shop?', choice: 'Interested', at: 0 },
    'example',
    replyAt,
  );
  const noted = changeProject(
    response,
    { action: 'entry', kind: 'note', version: 2, text: 'Review scope' },
    replyAt + 600000,
  );
  const planned = changeProject(noted, { action: 'plan', version: 3, stage: 'won' }, replyAt + 900000);
  assert.equal(planned.created, created);
  assert.equal(lastEnquiryReply(planned).at, replyAt);
  assert.equal(lastEnquiryReply(planned).channel, 'Website');
  assert.equal(planned.tracking.events.at(-1).at, replyAt + 900000);
});
