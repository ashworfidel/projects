import { localDirectory } from '../server/local-data.mjs';
import { newStudio } from '../shared/defaults.mjs';
import { openPostgres } from '../server/postgres.mjs';
import { localMenu } from '../server/seed.mjs';
import { initializeDatabase, initializeSteward } from '../server/initialize.mjs';
import { openStewardPostgres } from '../server/steward-postgres.mjs';
import { check } from '../shared/calendar.mjs';

async function setup() {
  const args = process.argv.slice(2);
  const steward = args[0] === '--steward';
  if (steward) args.shift();
  check(
    !args.length || (args.length === 1 && args[0] === '--use-local-settings'),
    'Expected no options or --use-local-settings.',
  );
  const seed = args.length
    ? localMenu(localDirectory())
    : { config: newStudio(process.env.STUDIO_TIMEZONE || 'Africa/Monrovia'), photos: [] };
  if (steward) {
    check(!!process.env.STEWARD_DATABASE_URL, 'Provide STEWARD_DATABASE_URL for the separate inbox.');
    const web = openStewardPostgres();
    try {
      await initializeSteward(web, seed.webContact);
      await web.record('web-settings', 'contact');
      console.log('Verified Steward’s inbox. No local enquiries were copied.');
    } finally {
      await web.close();
    }
    return;
  }
  const store = openPostgres();
  try {
    const webContact =
      process.env.STEWARD_USE_SALON_DB === '1' && !process.env.STEWARD_DATABASE_URL ? seed.webContact : null;
    await initializeDatabase(store, { ...seed, webContact, password: process.env.STUDIO_PASSWORD });
    const saved = await store.cfg();
    check(saved.studio.name === seed.config.studio.name, 'Could not verify setup.');
    console.log('Verified new studio database. No local client details or bookings were copied.');
  } finally {
    await store.close();
  }
}
setup().catch((err) => {
  console.error(
    err.status
      ? err.message
      : 'Database setup failed. Check the connection, certificate, and private schema permissions.',
    err.code || '',
  );
  process.exitCode = 1;
});
