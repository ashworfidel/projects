import { DatabaseSync } from 'node:sqlite';
import { join } from 'node:path';
import { existsSync } from 'node:fs';
import { check } from '../shared/calendar.mjs';
import { publicLink, validPhone } from '../shared/actions.mjs';

// Optional first launch from this computer. Never query clients, bookings, reviews, sessions or the local password.
export function localMenu(directory) {
  const path = join(directory, 'studio.sqlite');
  check(existsSync(path), 'Start the local studio and save your settings first.');
  const db = new DatabaseSync(path, { readOnly: true });
  try {
    db.exec('BEGIN');
    const config = JSON.parse(db.prepare('SELECT config FROM settings WHERE id=1').get().config);
    config.revision = 1;
    const keys = new Set([
      config.studio.artistPhoto,
      ...config.services.map((s) => s.image),
      ...config.gallery.flatMap((g) => [g.image, ...g.stages]),
    ]);
    const photos = [];
    const statement = db.prepare('SELECT id, content FROM photos WHERE id=?');
    for (const key of keys) {
      if (!key?.startsWith('upload-')) continue;
      const photo = statement.get(key);
      check(photo, 'A local portfolio photo could not be read.');
      photos.push({ id: photo.id, content: Buffer.from(photo.content) });
    }
    // Include only the public website contact, never the enquiry inbox or account records.
    const contact = db
      .prepare("SELECT payload FROM records WHERE bucket='web-settings' AND id='contact'")
      .get();
    const profile = contact && JSON.parse(contact.payload);
    const webContact = profile
      ? { phone: validPhone(profile.phone, false), facebook: publicLink(profile.facebook, 'facebook') }
      : null;
    db.exec('COMMIT');
    return { config, photos, webContact };
  } finally {
    db.close();
  }
}
