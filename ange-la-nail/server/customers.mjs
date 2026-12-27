import { clean, validPhone, makeVisit } from '../shared/actions.mjs';
import { check } from '../shared/calendar.mjs';
import {
  designMotives,
  occasions,
  choiceFrom,
  validCounty,
  rewardStatus,
  checkedDesign,
  designName,
  designEstimate,
  validateAmount,
  discounted,
} from '../shared/designs.mjs';
import { newId, freshToken, fingerprint } from './identity.mjs';
import { customerProfile, findCustomer } from './auth.mjs';

const visibleLook = (cfg, id) =>
  cfg.gallery.find((g) => g.id === id && (!g.sample || cfg.showSamples !== false));
const activeService = (cfg, id) => {
  const s = cfg.services.find((s) => s.id === id && s.active);
  check(s, 'Select an available service.');
  return s;
};
function requestLocation(value, cfg) {
  if (value === undefined || value === '') return '';
  check((value === 'studio' || value === 'home') && cfg.studio[value], 'Choose an available visit location.');
  return value;
}
const compareRecent = (a, b) => b.updated - a.updated;
export const ownerRequests = async (store) => (await store.records('requests')).sort(compareRecent);
export async function checkPhotoAccess(store, id, signedIn, token, now) {
  const client = signedIn ? null : await findCustomer(store, token, now, true);
  const saved = await store.record('inspiration', id);
  check(saved && (signedIn || saved.owner === client.id), 'Photo not found.', 404);
  return Buffer.from(saved.image, 'base64');
}
// Only accept bounded JPEGs produced by the photo picker. Discard embedded profiles, location and other metadata.
export function clientPhoto(image) {
  const error = 'Choose a JPEG, PNG, AVIF or WebP photo under 18 MB and try again.';
  check(typeof image === 'string' && /^data:image\/jpeg;base64,[\w+/]+=*$/.test(image), error);
  const bytes = Buffer.from(image.slice(23), 'base64');
  check(
    bytes.length <= 2400000 &&
      bytes.length >= 100 &&
      bytes.readUInt16BE(0) === 0xffd8 &&
      bytes.readUInt16BE(bytes.length - 2) === 0xffd9,
    error,
  );
  let pos = 2,
    sized = false;
  const parts = [bytes.subarray(0, 2)];
  while (pos + 4 < bytes.length) {
    const tag = bytes[pos + 1],
      size = bytes.readUInt16BE(pos + 2),
      end = pos + size + 2;
    check(bytes[pos] === 255 && size >= 2 && end <= bytes.length, error);
    if (tag === 0xda) {
      check(sized && end < bytes.length - 2, error);
      parts.push(bytes.subarray(pos));
      return Buffer.concat(parts).toString('base64');
    }
    if ([0xc0, 0xc1, 0xc2].includes(tag)) {
      check(size >= 8, error);
      const width = bytes.readUInt16BE(pos + 7),
        height = bytes.readUInt16BE(pos + 5);
      check(width > 0 && height > 0 && width <= 2000 && height <= 2000, error);
      sized = true;
    }
    if (!(tag >= 0xe0 && tag <= 0xef) && tag !== 0xfe) parts.push(bytes.subarray(pos, end));
    pos = end;
  }
  check(false, error);
}
async function attachment(tx, image, owner = '') {
  if (!image) return '';
  const id = freshToken().toLowerCase().replaceAll('_', '-');
  await tx.put('inspiration', id, { owner, image: clientPhoto(image) }, owner);
  return id;
}
export function confirmationFields(v) {
  return {
    id: v.id,
    day: v.day,
    time: v.time,
    service: v.service,
    serviceId: v.serviceId,
    kind: v.kind,
    minutes: v.minutes,
    currency: v.currency,
    price: v.price,
    look: v.look,
    lookId: v.lookId,
    design: v.design,
    zone: v.zone,
    studioName: v.studioName,
    startUtc: v.startUtc,
    status: v.status,
    reward: v.reward,
  };
}
export async function customerHome(store, token, now) {
  const user = await findCustomer(store, token, now);
  if (!user) return { signedIn: false };
  const config = await store.cfg();
  const visits = await store.customerVisits(user.id);
  const requests = await store.records('requests', user.id);
  return {
    signedIn: true,
    profile: { name: user.name, email: user.email, phone: user.phone, county: user.county },
    saved: user.saved.filter((id) => visibleLook(config, id)),
    designs: user.designs,
    hasRecovery: !!(user.recovery ?? user.factor?.backup)?.length,
    visits: visits
      .map((v) => ({
        ...confirmationFields(v),
        photo: v.photo,
        reviewKey: v.status === 'completed' && !v.review ? v.reviewKey : undefined,
        reviewed: !!v.review,
      }))
      .sort((a, b) => b.startUtc - a.startUtc),
    requests: requests.sort(compareRecent),
    loyalty: rewardStatus(config, visits),
  };
}
export async function updateCustomer(tx, user, body, cfg, now) {
  if (body.action === 'profile') {
    Object.assign(user, customerProfile(body));
  } else if (body.action === 'heart') {
    check(
      typeof body.id === 'string' && (!body.save || visibleLook(cfg, body.id)),
      'This look is no longer on the menu.',
    );
    user.saved = user.saved.filter((id) => id !== body.id);
    if (body.save === true) user.saved.unshift(body.id);
  } else if (body.action === 'import') {
    check(Array.isArray(body.ids) && body.ids.length <= 250, 'Choose up to 250 favourites.');
    user.saved = [...new Set([...body.ids.filter((v) => visibleLook(cfg, v)), ...user.saved])];
  } else if (body.action === 'save') {
    const design = checkedDesign(cfg, body.design);
    user.designs = user.designs.filter(
      (item) => !Object.keys(design).every((k) => item.design[k] === design[k]),
    );
    check(user.designs.length < 75, 'Your collection is full. Remove a design to make space.');
    user.designs.unshift({
      id: newId(),
      name: clean(body.name, 60, 'Set name') || designName(design),
      design,
      created: now,
    });
  } else if (body.action === 'remove') {
    user.designs = user.designs.filter((item) => item.id !== body.id);
  } else check(false, 'Choose what to change.');
  await tx.put('accounts', user.id, user);
}
const validKey = (key) => typeof key === 'string' && /^[a-f0-9]{32}$/.test(key);
// One unguessable link per thread. The secret is never saved with the request.
function guestSubject(key) {
  check(validKey(key), 'Check your private request link.', 404);
  return { id: 'guest:' + fingerprint('request:' + key), guest: true };
}
export async function guestThread(tx, body, action, now) {
  const guest = guestSubject(body.key);
  if (action === 'request') {
    guest.name = clean(body.name, 90, 'Your name', true);
    guest.phone = validPhone(body.phone, true);
    await createRequest(tx, guest, body, await tx.cfg(), now);
  } else if (action === 'reply') {
    await replyToRequest(tx, body, await tx.cfg(), guest, now);
  }
  const [entry] = await tx.records('requests', guest.id);
  check(entry?.guest, 'Check your private request link.', 404);
  // Guest photos are visible to the studio only after submission.
  const { customerId, key, photo, ...visible } = entry;
  return { ...visible, hasPhoto: !!photo };
}
export async function createRequest(tx, user, body, cfg, now) {
  check(validKey(body.key), 'Try sending the request again.');
  const key = user.guest ? user.id : body.key;
  const previous = await tx.records('requests', user.id);
  const duplicate = previous.find((r) => r.key === key);
  if (duplicate) return duplicate.id;
  check(
    previous.filter((r) => ['new', 'quoted', 'question'].includes(r.status)).length < 12,
    'Please finish or close a previous request first.',
  );
  const service = activeService(cfg, body.serviceId);
  const look = visibleLook(cfg, body.lookId);
  check(!body.lookId || look, 'Select a current design.');
  const design = body.design ? checkedDesign(cfg, body.design) : null;
  check(!design || (!look && design.serviceId === service.id), 'Choose the matching service.');
  const note = clean(body.note, 900, 'Your idea');
  check(look || design || body.image || note.length >= 3, 'Tell us your idea or attach a photo.');
  const phone = validPhone(body.phone ?? user.phone, false);
  const county = validCounty(body.county ?? user.county);
  const record = {
    id: newId(),
    key,
    ...(user.guest ? { guest: true } : {}),
    customerId: user.id,
    name: user.name,
    email: user.email,
    phone,
    county,
    note,
    kind: requestLocation(body.kind, cfg),
    serviceId: service.id,
    service: service.name,
    lookId: look?.id || '',
    look: design ? designName(design) : look?.name || '',
    design,
    estimate: design ? designEstimate(cfg, design).total : service.price,
    currency: cfg.studio.currency,
    occasion: choiceFrom(occasions, body.occasion),
    reason: choiceFrom(designMotives, body.reason),
    photo: await attachment(tx, body.image, user.id),
    created: now,
    updated: now,
    version: 1,
    status: 'new',
    messages: [],
  };
  await tx.put('requests', record.id, record, user.id);
  return record.id;
}
async function currentRequest(tx, id, version, user) {
  check(typeof id === 'string', 'Choose a request.');
  const r = await tx.record('requests', id);
  check(r && (!user || user.id === r.customerId), 'Request not found.', 404);
  check(r.version === version, 'This request has changed. Refresh to see the latest reply.', 409);
  return r;
}
async function persistReply(tx, r, now) {
  r.updated = now;
  r.version++;
  await tx.put('requests', r.id, r, r.customerId);
}
export async function replyToRequest(tx, body, cfg, user, now) {
  const r = await currentRequest(tx, body.id, body.version, user);
  check(['new', 'quoted', 'question'].includes(r.status), 'This request is closed.', 409);
  const message = clean(body.message, 800, 'Message', ['message', 'question'].includes(body.action));
  check(r.messages.length < 100 || body.action === 'close', 'Please start a new request.');
  if (body.action === 'close') {
    r.status = 'closed';
  } else if (!user && body.action === 'quote') {
    const svc = activeService(cfg, body.serviceId);
    const amount = validateAmount(body.amount, cfg.studio.currency);
    const kind = requestLocation(body.kind === undefined ? r.kind : body.kind, cfg);
    r.quote = {
      kind,
      serviceId: svc.id,
      service: svc.name,
      minutes: svc.minutes,
      currency: cfg.studio.currency,
      amount,
    };
    r.status = 'quoted';
  } else if (!user && body.action === 'question') {
    r.status = 'question';
  } else if (user && body.action === 'message') {
    r.status = 'new';
  } else check(false, 'Choose an available action.');
  if (r.status !== 'quoted') delete r.quote;
  r.messages.push({
    role: user ? 'client' : 'studio',
    at: now,
    message,
    action: body.action,
    quote: r.quote,
  });
  await persistReply(tx, r, now);
}
// The appointment, quote acceptance and loyalty reservation share the same database lock.
export async function bookVisit(tx, body, customerToken, now) {
  const cfg = await tx.cfg();
  const guest = body.guestRequestKey ? guestSubject(body.guestRequestKey) : null;
  check(!guest || (body.requestId && !body.member && !body.redeem), 'Open the private guest quote to book.');
  const linked =
    !guest && (body.member || body.redeem || body.requestId)
      ? await findCustomer(tx, customerToken, now, true)
      : null;
  let r = null;
  if (body.requestId) {
    r = await currentRequest(tx, body.requestId, body.requestVersion, guest || linked);
    check(
      r.status === 'quoted' && r.quote.serviceId === body.serviceId,
      'Please open the latest quote.',
      409,
    );
    check(
      !r.quote.kind || (r.quote.kind === body.kind && cfg.studio[body.kind]),
      'This price is for a different visit location. Reopen the quote or request a change.',
      409,
    );
    const service = activeService(cfg, r.quote.serviceId);
    check(
      r.quote.currency === cfg.studio.currency && r.quote.minutes === service.minutes,
      'Ask the studio to update this quote first.',
      409,
    );
  }
  const input = r ? { ...body, lookId: '', design: null } : body;
  const v = makeVisit(cfg, await tx.between(body.day, body.day), input, newId(), now);
  if (linked) v.customerId = linked.id;
  if (r) {
    Object.assign(v, {
      look: r.look,
      lookId: r.lookId,
      design: r.design,
      price: r.quote.amount,
      requestId: r.id,
      reason: r.reason,
      occasion: r.occasion,
      photo: r.photo,
      county: body.county === undefined ? r.county : v.county,
    });
    r.status = 'booked';
    r.visitId = v.id;
    await persistReply(tx, r, now);
  } else if (body.image) v.photo = await attachment(tx, body.image, linked?.id);
  if (body.redeem) {
    const reward = rewardStatus(cfg, await tx.customerVisits(linked.id));
    check(
      reward.available && v.price > 0,
      'This reward isn’t available. Check your account and try again.',
      409,
    );
    v.reward = { cost: reward.goal, percent: reward.percent, original: v.price };
    v.price = discounted(v.price, reward.percent, v.currency);
  }
  if (linked && body.rememberContact === true) {
    await updateCustomer(
      tx,
      linked,
      { action: 'profile', name: linked.name, phone: v.phone, county: v.county },
      cfg,
      now,
    );
  }
  await tx.insert(v, body.key);
  return confirmationFields(v);
}
