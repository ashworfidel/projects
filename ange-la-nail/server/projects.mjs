import { clean } from '../shared/actions.mjs';
import { parseProject, parseWebContact } from '../shared/projects.mjs';
import { acceptWebsiteResponse, changeProject, enquiryLifetime, manualSource } from '../shared/tracking.mjs';
import { check } from '../shared/calendar.mjs';
import { freshToken, newId, fingerprint } from './identity.mjs';

const bucket = 'web-enquiries';
export const websiteProfile = async (store) =>
  (await store.record('web-settings', 'contact')) || { phone: '', version: 0 };
export async function publicWebsiteContact(store) {
  const contact = await websiteProfile(store);
  return {
    phone: contact.phone,
    ...(contact.email ? { email: contact.email } : {}),
    ...(contact.facebook ? { facebook: contact.facebook } : {}),
  };
}
export async function websiteInbox(store, now) {
  const messages = (await store.records(bucket))
    .filter((m) => m.expires > now)
    .map((m) => {
      const { invite, ...tracking } = m.tracking || {};
      return { ...m, tracking };
    });
  return { profile: await websiteProfile(store), messages: messages.sort((a, b) => b.created - a.created) };
}

export async function sendProject(tx, body, now, source = '') {
  check(!clean(body.companyLink, 256), 'Please leave the extra field empty.');
  check(
    typeof body.key === 'string' && /^[a-f0-9]{32}$/.test(body.key),
    'Reload the enquiry form and try again.',
  );
  const project = parseProject(body);
  const id = fingerprint((source ? 'manual-project:' : 'project:') + body.key);
  const prior = await tx.record(bucket, id);
  if (prior && prior.expires > now) return { received: true, reference: prior.reference };
  const expires = now + enquiryLifetime;
  const item = {
    ...project,
    id,
    reference: newId().slice(0, 8).toUpperCase(),
    created: now,
    expires,
    status: 'new',
    tracking: { source: source || 'Website' },
    version: 1,
  };
  await tx.expire(now);
  await tx.put(bucket, id, item, '', expires);
  return { received: true, reference: item.reference };
}

const replyDigest = (token) => fingerprint('steward-reply:' + token);
export async function receiveProjectReply(tx, body, now) {
  check(
    typeof body.reference === 'string' &&
      /^[A-F0-9]{8}$/.test(body.reference) &&
      typeof body.token === 'string' &&
      /^[a-zA-Z0-9_-]{43}$/.test(body.token),
    'Use the complete link from Steward.',
    400,
  );
  const existing = tx.projectByReference
    ? await tx.projectByReference(body.reference)
    : (await tx.records(bucket)).find((m) => m.reference === body.reference);
  const updated = acceptWebsiteResponse(existing, body, replyDigest(body.token), now);
  await tx.put(bucket, updated.id, updated, '', updated.expires);
  return { received: true };
}

export async function editWebsite(tx, body, now) {
  if (body.action === 'contact') {
    const previous = await websiteProfile(tx);
    check(body.version === previous.version, 'Contact details changed. Refresh and try again.', 409);
    await tx.put('web-settings', 'contact', {
      ...parseWebContact(body, previous),
      version: previous.version + 1,
    });
    return;
  }
  if (body.action === 'add') return sendProject(tx, body, now, manualSource(body.source));
  check(typeof body.id === 'string' && /^[a-f0-9]{64}$/.test(body.id), 'Choose a website enquiry.');
  const existing = await tx.record(bucket, body.id);
  check(existing && existing.expires > now, 'This enquiry is no longer available.', 404);
  const token = body.action === 'invite' ? freshToken() : '';
  const item = changeProject(existing, body, now, token && replyDigest(token));
  await tx.put(bucket, item.id, item, '', item.expires);
  if (token) return { replyToken: token };
}
