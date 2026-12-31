// Runs only during explicit server setup, never from a request or a build.
import { readFileSync } from 'node:fs';
import { newStudio } from '../shared/defaults.mjs';
import { passwordRecord } from './identity.mjs';
import { check } from '../shared/calendar.mjs';
import { parseWebContact } from '../shared/projects.mjs';

export async function initializeDatabase(
  store,
  { password, config = newStudio(), photos = [], webContact = null },
) {
  check(
    typeof password === 'string' && password.trim().length >= 12 && password.length <= 256,
    'Choose a new hosted studio password between 12 and 256 characters.',
  );
  new Intl.DateTimeFormat('en', { timeZone: config.studio.timeZone });
  return store.transaction(async (conn) => {
    // A fresh, private namespace keeps appointments outside the public PostgREST schema.
    // Refuse to merge with, reset, or replace an existing studio.
    const prior = await conn.query("SELECT to_regnamespace('nail_studio') AS existing");
    check(!prior.rows[0].existing, 'The nail_studio schema already exists. No changes made.');
    await conn.query(readFileSync(new URL('../scripts/database/salon.sql', import.meta.url), 'utf8'));
    // Server-only access. A separate runtime role can be granted narrowly scoped table privileges after setup.
    await conn.query('INSERT INTO nail_studio.settings(id, config, password) VALUES(1,$1,$2)', [
      config,
      passwordRecord(password),
    ]);
    if (webContact?.phone || webContact?.facebook || webContact?.email) {
      await conn.query(
        "INSERT INTO nail_studio.records(bucket, id, owner, payload) VALUES('web-settings', 'contact', '', $1)",
        [{ ...parseWebContact(webContact), version: 1 }],
      );
    }
    for (const { id, content } of photos)
      await conn.query('INSERT INTO nail_studio.photos(id,content) VALUES($1,$2)', [id, content]);
  });
}

export async function initializeSteward(store, contact) {
  return store.transaction(async (conn) => {
    const prior = await conn.query("SELECT to_regnamespace('steward') AS existing");
    check(!prior.rows[0].existing, 'The steward schema already exists. No changes made.');
    await conn.query(readFileSync(new URL('../scripts/database/steward.sql', import.meta.url), 'utf8'));
    await conn.query(readFileSync(new URL('../scripts/database/steward-projects.sql', import.meta.url), 'utf8'));
    if (contact?.phone || contact?.facebook || contact?.email) {
      const profile = parseWebContact(contact);
      await conn.query('UPDATE steward.contact SET phone=$1, facebook=$2, email=$3, version=1 WHERE id=1', [
        profile.phone,
        profile.facebook,
        profile.email,
      ]);
    }
  });
}
