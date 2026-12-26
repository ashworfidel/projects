import { randomBytes, scryptSync, timingSafeEqual, createHash } from 'node:crypto';
export const freshToken = () => randomBytes(32).toString('base64url');
export const newId = () => randomBytes(9).toString('hex');
export function passwordRecord(password) {
  const salt = randomBytes(16).toString('hex');
  return salt + ':' + scryptSync(password, salt, 64, { N: 32768, maxmem: 64 * 1024 * 1024 }).toString('hex');
}

export function validPassword(record, password) {
  if (typeof password !== 'string' || password.length > 256) return false;
  const [salt, hash] = record.split(':');
  return timingSafeEqual(
    Buffer.from(hash, 'hex'),
    scryptSync(password, salt, 64, { N: 32768, maxmem: 64 * 1024 * 1024 }),
  );
}
// Only a digest of an opaque session identifier is stored in the shared database.
export const fingerprint = (value) => createHash('sha256').update(value).digest('hex');
