// Shared by the hosted API, local studio and offline preview. Keep client briefs immutable.
import { clean } from './actions.mjs';
import { check, clockAt, plusDays, validDay } from './calendar.mjs';

export const projectStages = {
  new: 'New',
  contacted: 'Contacted',
  quoted: 'Quoted',
  won: 'Won',
  closed: 'Closed',
  archived: 'Archived',
};
export const leadSources = ['WhatsApp', 'Email', 'Facebook', 'Instagram', 'Phone', 'Referral', 'Other'];
export const answerTypes = ['Interested', 'Request a call', 'Ask a question', 'Not now'];
export const enquiryLifetime = 180 * 86400000;
export const projectStage = (item) =>
  item.status === 'archived' ? 'archived' : item.tracking?.stage || item.status;
export const activeProject = (item) => ['new', 'contacted', 'quoted'].includes(projectStage(item));
export const needsWebReply = (item) =>
  activeProject(item) && (item.status === 'new' || item.tracking?.pending === true);
export const scheduledProject = (item) => activeProject(item) && !!item.tracking?.followUp;
export const projectDue = (item, today) => scheduledProject(item) && item.tracking.followUp <= today;
export const projectSource = (item) => item.tracking?.source || 'Website';
export function manualSource(source) {
  check(leadSources.includes(source), 'Choose how the client contacted you.');
  return source;
}

function recordHistory(info, event) {
  info.events = [...(info.events || []), event];
}
function clearNextStep(info) {
  delete info.followUp;
  delete info.nextStep;
  delete info.invite;
  delete info.inviteUntil;
  info.pending = false;
}
function setStage(item, stage, now, restoring = false) {
  check(typeof stage === 'string' && Object.hasOwn(projectStages, stage), 'Choose a project stage.');
  const t = item.tracking;
  if (stage === 'archived') {
    t.previous = projectStage(item);
    item.status = 'archived';
    delete t.invite;
    delete t.inviteUntil;
    return;
  }
  item.status = stage === 'new' ? 'new' : 'contacted';
  if (['quoted', 'won', 'closed'].includes(stage)) t.stage = stage;
  else delete t.stage;
  if (stage === 'closed' || stage === 'won') clearNextStep(t);
  if (stage === 'contacted' && !restoring) {
    t.firstContact ||= now;
    t.pending = false;
  }
}

function logEntry(item, body, now, viaSite = false) {
  const kind = viaSite ? 'received' : body.kind;
  check(['sent', 'received', 'note'].includes(kind), 'Choose a type of update.');
  const event = { at: now, kind, text: clean(body.text, 1200, 'Message', true) };
  const t = item.tracking;
  if (kind !== 'note') {
    check(activeProject(item), 'Reopen this enquiry before logging a message.');
    event.channel = viaSite ? 'Website' : manualSource(body.channel);
    if (kind === 'sent') {
      if (item.status === 'new') item.status = 'contacted';
      t.firstContact ||= now;
      t.pending = false;
    } else {
      if (viaSite || body.choice) {
        check(answerTypes.includes(body.choice), 'Choose a response.');
        event.choice = body.choice;
      }
      t.lastResponse = now;
      t.pending = true;
    }
  }
  recordHistory(t, event);
}

function savePlan(item, body, now) {
  const t = item.tracking;
  const before = projectStage(item);
  const stage = body.stage;
  check(stage !== 'archived' && Object.hasOwn(projectStages, stage), 'Choose a project stage.');
  const changes = [];
  if (before !== stage) {
    setStage(item, stage, now);
    changes.push('Stage · ' + projectStages[stage]);
  }
  const date = body.followUp || '';
  const step = clean(body.nextStep, 180, 'Next step');
  if (activeProject(item)) {
    check(!date || validDay(date), 'Choose a valid follow-up date.');
    if (date) {
      const expires = item.expires || item.created + enquiryLifetime;
      check(date < new Date(expires).toISOString().slice(0, 10), 'Choose a date before the enquiry expires.');
    }
    if ((t.followUp || '') !== date) changes.push(date ? 'Follow up · ' + date : 'Follow-up removed');
    if ((t.nextStep || '') !== step) changes.push(step || 'Next step cleared');
    t.followUp = date;
    t.nextStep = step;
  }
  const amount = clean(body.quote, 14, 'Quote');
  if (amount) {
    check(
      /^\d{1,10}(\.\d{1,2})?$/.test(amount) && Number(amount) > 0,
      'Enter a positive quote with up to two decimal places.',
    );
    check(['USD', 'LRD'].includes(body.currency), 'Choose USD or LRD.');
    if (t.quote !== Number(amount) || t.currency !== body.currency)
      changes.push('Quote · ' + body.currency + ' ' + Number(amount).toFixed(2));
    t.quote = Number(amount);
    t.currency = body.currency;
  } else if (t.quote != null) {
    changes.push('Quote cleared');
    delete t.quote;
    delete t.currency;
  }
  check(changes.length, 'There are no changes to save.');
  recordHistory(t, { at: now, kind: 'update', text: changes.join(' · ') });
}

export function changeProject(previous, body, now, inviteDigest = '') {
  check(previous.version === body.version, 'This enquiry changed. Refresh it before saving.', 409);
  const item = { ...previous, tracking: { ...previous.tracking }, version: previous.version + 1 };
  const t = item.tracking;
  if (body.action === 'status') {
    check(['new', 'contacted', 'archived', 'restore'].includes(body.status), 'Choose an enquiry status.');
    if (body.status === 'restore') check(item.status === 'archived', 'That enquiry is already open.');
    const stage = body.status === 'restore' ? t.previous || 'new' : body.status;
    check(
      stage !== projectStage(item) || (stage === 'contacted' && t.pending),
      'This status is already set.',
    );
    setStage(item, stage, now, body.status === 'restore');
    if (stage !== 'archived') delete t.previous;
    recordHistory(t, {
      at: now,
      kind: 'update',
      text: (body.status === 'restore' ? 'Restored · ' : '') + projectStages[stage],
    });
    return item;
  }
  check(previous.status !== 'archived', 'Restore this enquiry before editing it.');
  if (body.action === 'entry') logEntry(item, body, now);
  else if (body.action === 'plan') savePlan(item, body, now);
  else if (body.action === 'invite') {
    check(activeProject(item) && inviteDigest, 'Reopen this enquiry before requesting a reply.');
    t.invite = inviteDigest;
    t.inviteUntil = Math.min(now + 14 * 86400000, item.expires || item.created + enquiryLifetime);
  } else if (body.action === 'revoke') {
    delete t.invite;
    delete t.inviteUntil;
  } else check(false, 'Choose a website enquiry action.');
  return item;
}

// One-use, write-only response. Knowing a reference alone never grants access to a project.
export function acceptWebsiteResponse(previous, data, digest, now) {
  const info = previous?.tracking;
  check(
    previous &&
      activeProject(previous) &&
      info?.invite &&
      info.invite === digest &&
      info.inviteUntil > now &&
      (previous.expires || previous.created + enquiryLifetime) > now,
    'This link has expired or was already used. Ask Steward for a new one.',
    404,
  );
  const item = { ...previous, version: previous.version + 1, tracking: { ...info } };
  delete item.tracking.invite;
  delete item.tracking.inviteUntil;
  logEntry(item, data, now, true);
  return item;
}

export function projectReport(records, today, zone, period = 0) {
  const since = period ? plusDays(today, 1 - period) : '';
  const rows = records.filter((m) => !since || clockAt(zone, m.created).day >= since);
  const stages = {},
    sources = {},
    types = {},
    timing = {},
    answers = {},
    values = {};
  let replies = 0,
    contacted = 0,
    answered = 0,
    won = 0,
    replyMinutes = 0,
    decisionCount = 0;
  const increment = (group, key) => (group[key] = (group[key] || 0) + 1);
  for (const row of rows) {
    const t = row.tracking || {};
    const stage = projectStage(row);
    increment(stages, stage);
    increment(sources, projectSource(row));
    increment(types, row.type);
    increment(timing, row.timing);
    if (t.firstContact) {
      replyMinutes += Math.max(0, t.firstContact - row.created) / 60000;
      contacted++;
    }
    if (t.lastResponse) replies++;
    if (t.firstContact && t.lastResponse >= t.firstContact) answered++;
    for (const event of t.events || [])
      if (event.kind === 'received' && event.choice) increment(answers, event.choice);
    if (stage === 'won' || (stage === 'archived' && t.previous === 'won')) {
      won++;
      if (t.quote) values[t.currency] = (values[t.currency] || 0) + Math.round(t.quote * 100);
    }
    if (stage === 'closed' || (stage === 'archived' && t.previous === 'closed')) decisionCount++;
  }
  return {
    rows,
    stages,
    sources,
    types,
    timing,
    answers,
    values,
    replies,
    contacted,
    answered,
    won,
    closed: decisionCount,
    averageMinutes: contacted ? Math.round(replyMinutes / contacted) : null,
  };
}
