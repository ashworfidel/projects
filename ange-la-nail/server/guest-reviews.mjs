import { fingerprint, freshToken } from './identity.mjs';

// A guest can choose to remember review access in this browser. Never link by phone, name or public reference.
export const guestReviewSeconds = 120 * 24 * 60 * 60;
const bucket = 'guest-reviews';
const digest = (token) => fingerprint('guest-review:' + token);
const current = async (store, token, now) => {
  if (!token) return [];
  const pass = await store.record(bucket, digest(token));
  return (pass?.entries || []).filter((entry) => entry.until > now);
};

export async function rememberGuestVisit(tx, token, visit, now) {
  if (visit.customerId || visit.status !== 'confirmed') return '';
  const entries = await current(tx, token, now);
  const next = entries.length ? token : freshToken();
  const until = now + guestReviewSeconds * 1000;
  const updated = [{ id: visit.id, until }, ...entries.filter((entry) => entry.id !== visit.id)].slice(0, 12);
  await tx.expire(now);
  await tx.put(bucket, digest(next), { entries: updated }, '', until);
  return next;
}

export async function guestReviewVisits(store, token, now) {
  const entries = await current(store, token, now);
  const visits = await Promise.all(entries.map((entry) => store.byId(entry.id)));
  return visits
    .filter((v) => v && !v.customerId && v.status !== 'cancelled')
    .map((v) => ({
      service: v.service,
      day: v.day,
      time: v.time,
      status: v.status,
      reviewed: !!v.review,
      reviewKey: v.status === 'completed' && !v.review ? v.reviewKey : undefined,
    }));
}
export async function forgetGuestVisits(tx, token) {
  if (token) await tx.forget(bucket, digest(token));
}
