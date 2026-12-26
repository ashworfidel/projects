import { DatabaseSync, backup } from 'node:sqlite';
import { mkdirSync, existsSync, chmodSync, renameSync } from 'node:fs';
import { localDirectory } from './local-data.mjs';
import { resolve, join } from 'node:path';
process.umask(0o077);
const dir = localDirectory();
const source = join(dir, 'studio.sqlite');
if (!existsSync(source)) throw new Error('Start the studio first to create its database.');
const outDir = resolve(process.env.BACKUP_DIR || join(dir, 'backups'));
mkdirSync(outDir, { recursive: true, mode: 0o700 });
const file = join(outDir, 'studio-' + new Date().toISOString().replace(/[.:]/g, '-') + '.sqlite');
const pending = file + '.incomplete';
const db = new DatabaseSync(source, { readOnly: true });
try {
  await backup(db, pending);
  chmodSync(pending, 0o600);
  const check = new DatabaseSync(pending);
  try {
    // Only sanitize the copy. A restore must never revive a session or unfinished login.
    check.exec('PRAGMA journal_mode=DELETE; PRAGMA secure_delete=ON;');
    if (check.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='records'").get())
      check.exec("DELETE FROM records WHERE bucket IN ('client-sessions', 'challenge', 'guest-reviews')");
    if (check.prepare('PRAGMA integrity_check').get().integrity_check !== 'ok')
      throw new Error('The backup failed its integrity check.');
  } finally {
    check.close();
  }
  renameSync(pending, file);
  console.log(
    'Private studio backup saved and verified. Store a copy away from this computer. Also keep a separate private backup of AUTHENTICATOR.key when present.\n' +
      file,
  );
} finally {
  db.close();
}
