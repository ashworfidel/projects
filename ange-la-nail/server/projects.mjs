import { clean, publicLink, validPhone } from '../shared/actions.mjs';
import { parseProject } from '../shared/projects.mjs';
import { check } from '../shared/calendar.mjs';
import { newId, fingerprint } from './identity.mjs';

const bucket = 'web-enquiries';
export const websiteProfile = async (store) =>
  (await store.record('web-settings', 'contact')) || { phone: '', version: 0 };
export async function publicWebsiteContact(store) {
  const contact = await websiteProfile(store);
  return { phone: contact.phone, ...(contact.facebook ? { facebook: contact.facebook } : {}) };
}
export async function websiteInbox(store, now) {
  const messages = (await store.records(bucket)).filter((m) => m.expires > now);
  return { profile: await websiteProfile(store), messages: messages.sort((a, b) => b.created - a.created) };
}

export async function sendProject(tx, body, now) {
  check(!clean(body.companyLink, 256), 'Please leave the extra field empty.');
  check(
    typeof body.key === 'string' && /^[a-f0-9]{32}$/.test(body.key),
    'Reload the enquiry form and try again.',
  );
  const project = parseProject(body);
  const id = fingerprint('project:' + body.key);
  const prior = await tx.record(bucket, id);
  if (prior && prior.expires > now) return { received: true, reference: prior.reference };
  const expires = now + 180 * 86400000;
  const item = {
    ...project,
    id,
    reference: newId().slice(0, 8).toUpperCase(),
    created: now,
    expires,
    status: 'new',
    version: 1,
  };
  await tx.expire(now);
  await tx.put(bucket, id, item, '', expires);
  return { received: true, reference: item.reference };
}

export async function editWebsite(tx, body, now) {
  if (body.action === 'contact') {
    const previous = await websiteProfile(tx);
    check(body.version === previous.version, 'Contact details changed. Refresh and try again.', 409);
    await tx.put('web-settings', 'contact', {
      phone: validPhone(body.phone, false),
      facebook: publicLink(body.facebook ?? previous.facebook, 'facebook'),
      version: previous.version + 1,
    });
  } else {
    check(
      body.action === 'status' && ['new', 'contacted', 'archived'].includes(body.status),
      'Choose an enquiry status.',
    );
    check(typeof body.id === 'string' && /^[a-f0-9]{64}$/.test(body.id), 'Choose a website enquiry.');
    const existing = await tx.record(bucket, body.id);
    check(existing && existing.expires > now, 'This enquiry is no longer available.', 404);
    check(body.version === existing.version, 'This enquiry changed. Refresh and try again.', 409);
    await tx.put(
      bucket,
      existing.id,
      { ...existing, status: body.status, version: existing.version + 1 },
      '',
      existing.expires,
    );
  }
}
