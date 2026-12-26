import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { TOTP, Secret } from './vendor/otp.mjs';
import qrCode from './vendor/qr.mjs';
import { newId, freshToken, fingerprint, passwordRecord, validPassword } from './identity.mjs';
import { clean, validPhone, validEmail } from '../shared/actions.mjs';
import { check } from '../shared/calendar.mjs';
import { validCounty } from '../shared/designs.mjs';

export const clientLife = 7 * 24 * 3600;
const fail = 'Check your email and password.';
const restart = 'This sign-in has expired. Please start again.';
const codeError = 'Check the code and try again. If you just used it, wait for the next one.';
const loginId = (email) => fingerprint('account:' + email);
const challengeLife = 10 * 60000;
const factorKey = (master) => {
  check(
    typeof master === 'string' && /^[\da-f]{64}$/i.test(master),
    'Sign-in needs a studio security key. Contact the studio.',
    503,
  );
  return Buffer.from(master, 'hex');
};
function seal(secret, master, subject) {
  const nonce = randomBytes(12),
    cipher = createCipheriv('aes-256-gcm', factorKey(master), nonce);
  cipher.setAAD(Buffer.from(subject));
  return Buffer.concat([nonce, cipher.update(secret, 'utf8'), cipher.final(), cipher.getAuthTag()]).toString(
    'base64',
  );
}
function unseal(sealed, master, subject) {
  const data = Buffer.from(sealed, 'base64');
  const decipher = createDecipheriv('aes-256-gcm', factorKey(master), data.subarray(0, 12));
  decipher.setAAD(Buffer.from(subject));
  decipher.setAuthTag(data.subarray(-16));
  return Buffer.concat([decipher.update(data.subarray(12, -16)), decipher.final()]).toString('utf8');
}
function enrol(subject, issuer, label, master) {
  const generator = new TOTP({
    issuer: issuer.replaceAll(':', ' ').slice(0, 42),
    label: label.replaceAll(':', ' ').slice(0, 90),
    secret: new Secret({ size: 20 }),
  });
  const secret = generator.secret.base32;
  const qr = qrCode(0, 'M');
  qr.addData(generator.toString());
  qr.make();
  const svg = qr.createSvgTag({ cellSize: 5, margin: 20, scalable: true });
  return {
    factor: { sealed: seal(secret, master, subject), version: newId(), lastStep: -1 },
    setup: { secret, qr: 'data:image/svg+xml;base64,' + Buffer.from(svg).toString('base64') },
  };
}
function acceptOtp(factor, code, master, subject, now) {
  if (!/^\d{6}$/.test(code)) return false;
  const secret = unseal(factor.sealed, master, subject);
  const delta = new TOTP({ secret }).validate({ token: code, timestamp: now, window: 1 });
  const step = Math.floor(now / 30000) + delta;
  if (delta == null || step <= factor.lastStep) return false;
  factor.lastStep = step;
  return true;
}
const backupDigest = (subject, value) =>
  fingerprint(subject + ':' + value.toUpperCase().replace(/[\s-]/g, ''));
function useRecovery(factor, code, subject) {
  if (!factor?.backup || !code) return false;
  const idx = factor.backup.indexOf(backupDigest(subject, code));
  if (idx < 0) return false;
  factor.backup.splice(idx, 1);
  return true;
}
function newRecovery(factor, subject) {
  const codes = Array.from({ length: 8 }, () =>
    randomBytes(9).toString('hex').toUpperCase().match(/.{6}/g).join('-'),
  );
  factor.backup = codes.map((value) => backupDigest(subject, value));
  return codes;
}
export function safePassword(value) {
  check(
    typeof value === 'string' && value.trim().length >= 12 && value.length <= 256,
    'Use a password of 12 to 256 characters.',
  );
  return value;
}
export function customerProfile(data) {
  return {
    name: clean(data.name, 90, 'Your name', true),
    phone: validPhone(data.phone, false),
    county: validCounty(data.county),
  };
}
function emailOf(body) {
  const email = validEmail(body.email).toLowerCase();
  check(email, 'Enter your email.');
  return email;
}
const saveAccount = (tx, user) => tx.put('accounts', user.id, user);
export async function findCustomer(tx, token, now, required = false) {
  const session = token?.length === 43 ? await tx.record('client-sessions', fingerprint(token)) : null;
  const user = session?.until > now ? await tx.record('accounts', session.id) : null;
  if (user && user.epoch === session.epoch) return user;
  check(!required, 'Sign in to your account to continue.', 401);
  return null;
}
async function newClientSession(tx, user, now, oldToken) {
  if (oldToken) await tx.forget('client-sessions', fingerprint(oldToken));
  const token = freshToken(),
    until = now + clientLife * 1000;
  await tx.put(
    'client-sessions',
    fingerprint(token),
    { id: user.id, epoch: user.epoch, until },
    user.id,
    until,
  );
  return token;
}
async function accountByEmail(tx, email) {
  const ref = await tx.record('logins', loginId(email));
  return ref ? await tx.record('accounts', ref.id) : null;
}
async function newChallenge(tx, state, master, now, needsSetup) {
  const challenge = freshToken(),
    expires = now + challengeLife;
  let setup;
  if (needsSetup) {
    const cfg = await tx.cfg();
    const pair = enrol(state.subject, cfg.studio.name, state.label, master);
    state.pending = pair.factor;
    setup = pair.setup;
  }
  await tx.expire(now);
  await tx.put(
    'challenge',
    fingerprint(challenge),
    { ...state, expires, attempts: 0 },
    state.subject,
    expires,
  );
  return { challenge, setup, role: state.role };
}
// Password verification only returns a short-lived challenge. An unverified sign-up never owns an email.
export async function beginAuth(tx, path, body, master, now) {
  factorKey(master);
  const owner = path === '/api/login';
  const registering = path === '/api/account/register';
  const email = owner ? '' : emailOf(body);
  let user = owner ? null : await accountByEmail(tx, email);
  let credential;
  if (registering) {
    check(!user, 'This email is already in use. Try signing in.', 409);
    credential = passwordRecord(safePassword(body.password));
    user = {
      id: newId(),
      email,
      ...customerProfile(body),
      created: now,
      password: credential,
      epoch: freshToken(),
      saved: [],
      designs: [],
    };
  } else {
    credential = owner ? await tx.credential() : user?.password;
    // Perform the same password hash even for unknown email addresses.
    const valid = validPassword(credential || (await tx.credential()), body.password);
    check(credential && valid, owner ? 'Incorrect studio password.' : fail, 401);
  }
  const factor = owner ? await tx.record('owner', 'studio') : user.factor;
  const state = {
    role: owner ? 'owner' : 'customer',
    subject: owner ? 'owner' : user.id,
    label: owner ? 'Studio owner' : email,
    proof: credential.split(':')[0],
    generation: factor?.version || null,
    ...(registering ? { registration: user } : {}),
  };
  return newChallenge(tx, state, master, now, !factor);
}
export async function finishAuth(tx, body, master, now, oldToken) {
  check(typeof body.challenge === 'string' && body.challenge.length === 43, restart, 401);
  const key = fingerprint(body.challenge),
    state = await tx.record('challenge', key);
  check(state?.expires > now && state.attempts < 6, restart, 401);
  const owner = state.role === 'owner',
    subject = state.subject;
  const user = owner ? null : state.registration || (await tx.record('accounts', subject));
  const credential = owner ? await tx.credential() : user?.password;
  const current = owner ? await tx.record('owner', 'studio') : user?.factor;
  check(
    credential?.split(':')[0] === state.proof && (current?.version || null) === state.generation,
    restart,
    401,
  );
  if (state.registration)
    check(
      !(await tx.record('logins', loginId(user.email))),
      'This account is ready. Sign in to continue.',
      409,
    );
  const code = clean(body.code, 40, 'Code', true).replace(/\s/g, '');
  const factor = state.pending || current;
  const validOtp = acceptOtp(factor, code, master, subject, now);
  const viaBackup = !state.pending && !validOtp && useRecovery(factor, code, subject);
  if (!validOtp && !viaBackup) {
    state.attempts++;
    await tx.put('challenge', key, state, subject, state.expires);
    // Return an error after the transaction commits so failed attempts are counted.
    return { error: state.attempts >= 6 ? restart : codeError };
  }
  await tx.forget('challenge', key);
  const backup = state.pending ? newRecovery(factor, subject) : undefined;
  if (owner) await tx.put('owner', 'studio', factor);
  else {
    user.factor = factor;
    if (state.pending) user.epoch = freshToken();
    await saveAccount(tx, user);
    if (state.registration) await tx.put('logins', loginId(user.email), { id: user.id });
  }
  if (!state.pending && body.replace === true) {
    const { pending, registration, expires, attempts, ...identity } = state;
    return { again: await newChallenge(tx, identity, master, now, true) };
  }
  return {
    role: state.role,
    version: state.proof + '.' + factor.version,
    backup,
    remaining: factor.backup.length,
    token: owner ? undefined : await newClientSession(tx, user, now, oldToken),
  };
}
export async function resetCustomerPassword(tx, body, master, now) {
  const user = await accountByEmail(tx, emailOf(body));
  const error = 'Check your email, authenticator code and backup code.';
  check(
    user &&
      acceptOtp(user.factor, clean(body.code, 10), master, user.id, now) &&
      useRecovery(user.factor, clean(body.backup, 32), user.id),
    error,
    401,
  );
  user.password = passwordRecord(safePassword(body.password));
  user.epoch = freshToken();
  await saveAccount(tx, user);
}
export async function changeCustomerPassword(tx, token, body, now) {
  const user = await findCustomer(tx, token, now, true);
  check(validPassword(user.password, body.current), 'Check your current password.');
  user.password = passwordRecord(safePassword(body.password));
  user.epoch = freshToken();
  await saveAccount(tx, user);
  return newClientSession(tx, user, now, token);
}
